/* Razorpay payments. Switched on only when RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set on the host.
   Rule: every payment either adds time or is refunded. */
const crypto = require('crypto');
module.exports = function ({ key, secret, hook, log, api = 'https://api.razorpay.com/v1' }) {
  let cafe; const orders = new Map(), done = new Set(), used = new Map(); // used: order -> the payment it was served for
  const auth = 'Basic ' + Buffer.from(key + ':' + secret).toString('base64');
  async function call(method, path, body) {
    const r = await fetch(api + path, { method, headers: { authorization: auth, 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(method + ' ' + path + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return r.json();
  }
  const same = (text, k, given) => {
    const a = crypto.createHmac('sha256', k).update(text).digest(), b = Buffer.from(String(given || ''), 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  async function settle(order, payment) {
    if (done.has(payment)) return; done.add(payment);
    try {
      const no = orders.get(order);
      const extra = used.has(order); // a second payment for one order goes back
      if (no && !extra && cafe.paid(no)) {
        used.set(order, payment);
        log('paid', { payment, order });
        // Marked at Razorpay too, so a repeated notice after a restart is not refunded by mistake.
        return await call('PATCH', '/orders/' + order, { notes: { shop: 'chayakkada', served: payment } }).catch(e => log('note failed', { order, e: e.message }));
      }
      if (!no) { const o = await call('GET', '/orders/' + order); if (o.notes?.served === payment || o.notes?.shop !== 'chayakkada') return; }
      await call('POST', '/payments/' + payment + '/refund', {});
      log('refunded', { payment, order, why: extra ? 'paid twice' : 'the guest had already left' });
    } catch (e) { done.delete(payment); log('payment needs a look', { payment, order, error: e.message }); throw e; }
  }
  return {
    mode: key.startsWith('rzp_live_') ? 'live' : 'test',
    use(c) { cafe = c; },
    start(o, item, ready) {
      call('POST', '/orders', { amount: item.price * 100, currency: 'INR', receipt: o.no, payment_capture: 1, notes: { shop: 'chayakkada', item: item.id } })
        .then(r => { orders.set(r.id, o.no); if (orders.size > 5000) orders.delete(orders.keys().next().value); ready({ key, order: r.id, amount: item.price * 100 }); })
        .catch(e => { log('payment could not start', { error: e.message }); ready(null); });
    },
    // The buyer's browser says it paid. Believed only with Razorpay's signature.
    confirm(m) {
      if (typeof m.order === 'string' && typeof m.payment === 'string' && same(m.order + '|' + m.payment, secret, m.signature)) settle(m.order, m.payment).catch(() => {});
    },
    // Razorpay tells the server directly, which covers a buyer whose browser closed.
    webhook(req, res) {
      const parts = []; let size = 0;
      req.on('data', d => { size += d.length; if (size > 1e5) req.destroy(); else parts.push(d); });
      req.on('end', async () => {
        const raw = Buffer.concat(parts), end = c => { res.writeHead(c); res.end(); };
        if (!hook || !same(raw, hook, req.headers['x-razorpay-signature'])) return end(400);
        try {
          const e = JSON.parse(raw), p = e.payload?.payment?.entity;
          if (e.event === 'payment.captured' && p?.order_id) await settle(p.order_id, p.id);
          end(200);
        } catch { end(500); }
      });
    }
  };
};
