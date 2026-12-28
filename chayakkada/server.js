/* Live server: serves the page and runs one café of 30 seats for everyone who connects. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const Cafe = require('./public/cafe.js'), isBad = require('./filter.js'), makePay = require('./pay.js'), pages = require('./pages.js');

const PORT = process.env.PORT || 3000;
const STAY = (Number(process.env.STAY_SECONDS) || 240) * 1000;
const pub = f => fs.readFileSync(path.join(__dirname, 'public', f), 'utf8');
const files = {
  '/': ['text/html; charset=utf-8', pub('index.html').replace('/*LIVE*/false', '/*LIVE*/true').replace('<script src="filter.js"></script>', '')],
  '/cafe.js': ['text/javascript; charset=utf-8', pub('cafe.js')]
};
const env = process.env, pay = env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
  ? makePay({ key: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET, hook: env.RAZORPAY_WEBHOOK_SECRET, api: env.RAZORPAY_API, log: (...a) => log(...a) }) : null;
for (const p of pages.names(!!pay)) files['/' + p + '.html'] = files['/' + p] = ['text/html; charset=utf-8', pages.render(p, !!pay)];
const log = (what, d) => console.log('[' + what.toUpperCase() + ']', JSON.stringify(d)); // read these in the host's logs
const server = http.createServer((req, res) => {
  if (pay && req.method === 'POST' && req.url === '/razorpay') return pay.webhook(req, res);
  const f = files[req.url.split('?')[0]];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': f[0], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
  res.end(f[1]);
});

const sockets = new Map();
const cafe = new Cafe({
  stay: STAY,
  filter: isBad,
  log, pay: pay || { mode: 'free', start: o => cafe.paid(o.no) }, // no Razorpay keys: ordering is free and still adds time
  send(id, msg) { const s = sockets.get(id); if (s && s.readyState === 1) s.send(JSON.stringify(msg)); }
});

if (pay) { pay.use(cafe); console.log('Shop open, Razorpay ' + pay.mode + ' mode' + (env.RAZORPAY_WEBHOOK_SECRET ? '' : ' (no webhook secret set)')); }

// Tells reporters apart without keeping their address: a scrambled code that changes on every restart.
const salt = crypto.randomBytes(16);
const netCode = req => crypto.createHash('sha256').update(salt).update(String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0] + '|' + req.headers['user-agent']).digest('base64');

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', (ws, req) => {
  // Only pages served from this same address may connect.
  const o = req.headers.origin;
  if (o) { let h; try { h = new URL(o).host; } catch { h = ''; } if (h !== req.headers.host) return ws.close(); }
  if (sockets.size >= 1000) return ws.close();
  let id = crypto.randomUUID();
  let budget = 20;
  const refill = setInterval(() => { budget = Math.min(20, budget + 4); }, 1000);
  sockets.set(id, ws); ws.alive = true; ws.seen = Date.now();
  cafe.connect(id, netCode(req));
  ws.on('pong', () => { ws.alive = true; ws.seen = Date.now(); });
  ws.on('error', () => {});
  ws.on('message', raw => {
    ws.seen = Date.now(); ws.alive = true;
    if (--budget < 0) return ws.close();
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      cafe.identify(id, m.key);
      const old = cafe.resume(id, m.visit);
      if (old) { const stale = sockets.get(old); sockets.delete(id); cafe.disconnect(id); id = old; sockets.set(id, ws); if (stale) stale.terminate(); cafe.back(id); }
      else if (m.visit) ws.send('{"t":"gone"}');
    }
    else if (m.t === 'away') cafe.hide(id);
    else if (m.t === 'here') { cafe.here(id); cafe.replay(id); ws.send('{"t":"ok"}'); }
    else if (m.t === 'order') cafe.order(id, m.item, m.to);
    else if (m.t === 'answer') cafe.answer(id, m.no, m.yes === true);
    else if (m.t === 'cancel') cafe.cancel(id);
    else if (m.t === 'paid' && pay) pay.confirm(m);
    else if (m.t === 'enter') cafe.enter(id, m.name, m.look, m.adult);
    else if (m.t === 'say') cafe.say(id, m.text, typeof m.to === 'string' ? m.to : null);
    else if (m.t === 'sit') cafe.sit(id, { table: m.table, seat: m.seat });
    else if (m.t === 'move') cafe.move(id, m.seat);
    else if (m.t === 'block' && typeof m.id === 'string') cafe.block(id, m.id);
    else if (m.t === 'unblock' && typeof m.id === 'string') cafe.unblock(id, m.id);
    else if (m.t === 'report' && typeof m.id === 'string') cafe.report(id, m.id, m.reason);
    else if (m.t === 'leave') cafe.leave(id);
  });
  ws.on('close', () => { clearInterval(refill); if (sockets.get(id) !== ws) return; sockets.delete(id); cafe.disconnect(id, ws.seen); });
});
setInterval(() => cafe.tick(), 500);
// Free the seat of anyone whose phone dropped off the network.
setInterval(() => { for (const s of sockets.values()) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 10000);

server.listen(PORT, () => console.log('Chayakkada open on http://localhost:' + PORT));
