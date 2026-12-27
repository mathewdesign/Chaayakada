/* Live server: serves the page and runs one café of 30 seats for everyone who connects. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const Cafe = require('./public/cafe.js'), isBad = require('./filter.js');

const PORT = process.env.PORT || 3000;
const STAY = (Number(process.env.STAY_SECONDS) || 240) * 1000;
const pub = f => fs.readFileSync(path.join(__dirname, 'public', f), 'utf8');
const files = {
  '/': ['text/html; charset=utf-8', pub('index.html').replace('/*LIVE*/false', '/*LIVE*/true').replace('<script src="filter.js"></script>', '')],
  '/cafe.js': ['text/javascript; charset=utf-8', pub('cafe.js')]
};
const server = http.createServer((req, res) => {
  const f = files[req.url.split('?')[0]];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': f[0], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
  res.end(f[1]);
});

const sockets = new Map();
const cafe = new Cafe({
  stay: STAY,
  filter: isBad,
  log: (what, d) => console.log('[' + what.toUpperCase() + ']', JSON.stringify(d)), // reports show up in the host's logs
  send(id, msg) { const s = sockets.get(id); if (s && s.readyState === 1) s.send(JSON.stringify(msg)); }
});

// Tells reporters apart without keeping their address: a scrambled code that changes on every restart.
const salt = crypto.randomBytes(16);
const netCode = req => crypto.createHash('sha256').update(salt).update(String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0] + '|' + req.headers['user-agent']).digest('base64');

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', (ws, req) => {
  // Only pages served from this same address may connect.
  const o = req.headers.origin;
  if (o) { let h; try { h = new URL(o).host; } catch { h = ''; } if (h !== req.headers.host) return ws.close(); }
  if (sockets.size >= 1000) return ws.close();
  const id = crypto.randomUUID();
  let budget = 20;
  const refill = setInterval(() => { budget = Math.min(20, budget + 4); }, 1000);
  sockets.set(id, ws); ws.alive = true;
  cafe.connect(id, netCode(req));
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (--budget < 0) return ws.close();
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') cafe.identify(id, m.key);
    else if (m.t === 'enter') cafe.enter(id, m.name, m.look, m.adult);
    else if (m.t === 'say') cafe.say(id, m.text);
    else if (m.t === 'move') cafe.move(id, m.seat);
    else if (m.t === 'block' && typeof m.id === 'string') cafe.block(id, m.id);
    else if (m.t === 'unblock' && typeof m.id === 'string') cafe.unblock(id, m.id);
    else if (m.t === 'report' && typeof m.id === 'string') cafe.report(id, m.id, m.reason);
    else if (m.t === 'leave') cafe.leave(id);
  });
  ws.on('close', () => { clearInterval(refill); sockets.delete(id); cafe.disconnect(id); });
});
setInterval(() => cafe.tick(), 500);
// Free the seat of anyone whose phone dropped off the network.
setInterval(() => { for (const s of sockets.values()) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 10000);

server.listen(PORT, () => console.log('Chayakkada open on http://localhost:' + PORT));
