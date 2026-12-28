/* The café's rules. The live server and the in-page preview both run this file. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Cafe = make();
})(typeof self !== 'undefined' ? self : this, function () {
  // Chairs at each table, 30 in all. Seats are numbered straight through, table by table.
  const TABLES = [2, 4, 6, 4, 2, 2, 6, 4], LOOKS = 26;
  const START = TABLES.map((_, t) => TABLES.slice(0, t).reduce((a, b) => a + b, 0));
  const tableOf = seat => { let t = TABLES.length - 1; while (START[t] > seat) t--; return t; };
  const CHOOSE = 30 * 1000; // time to pick a table before we pick one
  const clean = (s, n) => String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, n);

  const MIN = 60 * 1000, HOUR = 60 * MIN;
  const REASONS = ['Abusive or hateful language', 'Sexual messages', 'Harassment or threats', 'Seems to be under 18', 'Spam', 'Something else'];
  const RULES = {
    strikes: 3, strikeBan: 10 * MIN,   // blocked messages in an hour before being shown out, and for how long
    reports: 3, reportBan: 24 * HOUR,  // different people reporting someone in a day before being shown out, and for how long
    perNetwork: 10,                    // places one internet connection can hold, so nobody fills the café alone
    remember: 10 * MIN                 // how long someone can still be reported after leaving
  };

  /* The menu. price in rupees, min = minutes added. A treat adds the minutes to both people for one price. */
  const MENU = [
    { id: 'chaya', name: 'Chaya', ml: 'ചായ', price: 12, min: 2.5 },
    { id: 'kattan', name: 'Kattan chaya', ml: 'കട്ടൻ ചായ', price: 10, min: 2 },
    { id: 'pazhampori', name: 'Pazhampori', ml: 'പഴംപൊരി', price: 12, min: 2.5 },
    { id: 'parippuvada', name: 'Parippuvada', ml: 'പരിപ്പുവട', price: 10, min: 2 },
    { id: 'puttu', name: 'Puttu kadala', ml: 'പുട്ട് കടല', price: 50, min: 10 }
  ];
  const SHOP = {
    most: 20 * MIN,       // nobody's glass can hold more than this at once, so the queue outside keeps moving
    offer: 45 * 1000,     // how long someone has to accept a treat
    hold: 3 * MIN,        // the seat is kept this long while a payment is being made
    holds: 2,             // unpaid attempts that get a held seat
    freeOrders: 3         // while ordering is free: orders per person per visit, so seats still come free
  };

  const AWAY = {
    notice: 8 * 1000,     // a page in the background this long counts as stepping away
    pause: 5 * MIN,       // the clock can stand still this long in one visit
    busy: MIN             // someone who lost their connection gets only this long when people are waiting outside
  };

  class Cafe {
    /* send(id, message) delivers one message to one visitor */
    constructor({ send, stay = 4 * 60 * 1000, now = Date.now, filter = () => false, log = () => {}, pay = null }) {
      this.pay = pay;              // {mode, start(order, item, ready)}; without it the shop is closed
      this.orders = new Map();     // no -> {no, by, to, item, state, at}
      this.serial = 0;
      this.send = send; this.stay = stay; this.now = now; this.filter = filter; this.log = log;
      this.cap = TABLES.reduce((a, b) => a + b, 0);
      this.choosing = new Map();  // inside, picking a table: id -> {id,name,look,until}
      this.visitors = new Set();  // everyone connected, inside or not
      this.people = new Map();    // seated: id -> {id,name,look,seat,ends,last}
      this.queue = [];            // waiting outside, first come first served
      // Safety. A "key" is a random code kept in the visitor's browser, so blocks and bans outlast one visit.
      this.keys = new Map();      // id -> {key, net}
      this.blocks = new Map();    // key -> Set of keys they blocked
      this.strikes = new Map();   // key -> times of blocked messages
      this.reports = new Map();   // key -> [{by, net, at}]
      this.bans = new Map();      // key -> until
      this.recent = new Map();    // id -> {key, name, said, heard, left}
    }
    connect(id, net = id, addr = id) { this.visitors.add(id); this.keys.set(id, { key: id, net, addr }); this.send(id, this.state()); this.send(id, { t: 'shop', mode: this.pay ? this.pay.mode : null }); }
    identify(id, key) {
      const k = this.keys.get(id);
      if (k && !this.people.has(id) && !this.choosing.has(id) && !this.queue.some(q => q.id === id) && typeof key === 'string' && /^[\w-]{16,64}$/.test(key)) k.key = key;
    }
    /* ----- Stepping away: a phone call, a UPI app, a lost signal -----
       The seat is kept and the clock is paused, up to AWAY.pause in one visit. */
    disconnect(id, seen = this.now()) {
      this.visitors.delete(id);
      const p = this.people.get(id);
      if (p) { p.off = true; this.step(p, p.hid || seen); return this.broadcast(); }
      this.remove(id); this.keys.delete(id);
    }
    hide(id) { const p = this.people.get(id); if (p && !p.hid) p.hid = this.now(); } // the page went to the background
    here(id) {
      const p = this.people.get(id); if (!p) return;
      p.hid = 0; if (!p.away) return;
      this.unpause(p); p.away = false;
      this.send(id, { t: 'time', ends: p.ends, now: this.now() });
      this.mates(p, p.name + ' is back.'); this.broadcast();
    }
    step(p, since) {
      if (p.away) return;
      p.away = true; p.left ??= AWAY.pause; p.awayAt = since; p.paused = p.left > 0;
      this.mates(p, p.name + ' stepped away. Their seat is kept for a few minutes.');
    }
    unpause(p) {
      if (!p.paused) return;
      const used = Math.min(this.now() - p.awayAt, p.left); p.ends += used; p.left -= used; p.paused = false;
    }
    mates(p, text) { for (const q of this.people.values()) if (q !== p && tableOf(q.seat) === tableOf(p.seat) && !this.apart(p.id, q.id)) this.tell(q.id, text); }
    /* Same browser and same visit on a new connection: find the seat it left. */
    resume(id, visit) {
      const k = this.keyOf(id);
      for (const p of this.people.values()) if (p.id !== id && this.keyOf(p.id) === k && (p.off || p.id === visit)) return p.id;
      return null;
    }
    back(id) {
      const p = this.people.get(id); if (!p) return;
      this.visitors.add(id); p.off = false; this.here(id); p.hid = 0;
      if (![...this.orders.values()].some(o => o.state === 'paying' && (o.by === id || o.to === id))) p.hold = 0;
      this.send(id, { t: 'in', back: true, id, name: p.name, look: p.look, seat: p.seat, ends: p.ends, now: this.now() });
      this.send(id, this.state()); this.tellBlocked(id); this.replay(id);
    }
    replay(id) { const p = this.people.get(id); if (p) this.send(id, { t: 'chat', list: p.chat.filter(e => e.id === id || !this.apart(id, e.id)) }); }

    /* ----- Ordering ----- */
    room(p, item) { return p.ends - this.now() + item.min * MIN <= SHOP.most; }
    tell(id, text) { this.send(id, { t: 'note', text }); }
    order(id, itemId, to) {
      const p = this.people.get(id), item = MENU.find(m => m.id === itemId);
      if (!this.pay || !p || !item) return;
      const no = s => this.send(id, { t: 'noorder', text: s }), free = this.pay.mode === 'free';
      if (free && (p.orders || 0) >= SHOP.freeOrders) return no('That was your last order for this visit. Someone at your table can still treat you.');
      for (const o of this.orders.values()) if (o.by === id && (o.state === 'offered' || o.state === 'paying')) this.drop(o);
      if (!this.room(p, item)) return no('Your glass is full. Drink some first, then order again.');
      const o = { no: 'o' + this.now().toString(36) + (this.serial++).toString(36), by: id, to: null, item, state: 'offered', at: this.now() };
      if (to == null || to === id) { this.orders.set(o.no, o); return this.charge(o); }
      const f = this.people.get(to);
      if (!f || tableOf(f.seat) !== tableOf(p.seat) || this.apart(id, to)) return no('They are not at your table any more.');
      if (f.away) return no(f.name + ' has stepped away. Try again when they are back.');
      if (f.refused?.has(this.keyOf(id))) return no(f.name + ' already said no thanks.');
      if (!this.room(f, item)) return no(f.name + "'s glass is full already.");
      if ([...this.orders.values()].some(x => x.state === 'offered' && x.to === to)) return no(f.name + ' is answering another offer. Try again in a moment.');
      o.to = to; this.orders.set(o.no, o);
      this.send(to, { t: 'offer', no: o.no, id, name: p.name, item: item.id });
      this.send(id, { t: 'asked', no: o.no, name: f.name, item: item.id });
    }
    answer(id, no, yes) {
      const o = this.orders.get(no); if (!o || o.to !== id || o.state !== 'offered') return;
      const f = this.people.get(id), p = this.people.get(o.by);
      if (yes && p && f && !this.apart(id, o.by)) return this.charge(o);
      o.state = 'over'; if (f) (f.refused ??= new Set()).add(this.keyOf(o.by));
      if (f) this.send(o.by, { t: 'noorder', text: f.name + ' said no thanks.' + this.uncharged() });
    }
    uncharged() { return this.pay && this.pay.mode === 'free' ? '' : ' Nothing was charged.'; }
    charge(o) {
      const p = this.people.get(o.by), now = this.now(); o.state = 'paying'; o.at = now;
      p.unpaid = (p.unpaid || 0) + 1;
      if (p.unpaid <= SHOP.holds) for (const q of [p, this.people.get(o.to)]) if (q) q.hold = now + SHOP.hold;
      if (o.to && this.pay.mode !== 'free') this.tell(o.to, p.name + ' is paying. Your seat is kept.');
      this.pay.start(o, o.item, info => {
        if (o.state !== 'paying') return;
        if (!info) { this.drop(o); return this.send(o.by, { t: 'noorder', text: "The payment couldn't be started. Nothing was charged." }); }
        this.send(o.by, { t: 'pay', no: o.no, item: o.item.id, mode: this.pay.mode, ...info });
      });
    }
    cancel(id) { for (const o of this.orders.values()) if (o.by === id && (o.state === 'offered' || o.state === 'paying')) this.drop(o); }
    drop(o) {
      if (o.to) this.send(o.to, { t: 'offerover', no: o.no, text: o.state === 'paying' ? "The treat didn't go through this time." : '' });
      for (const q of [this.people.get(o.by), this.people.get(o.to)]) if (q) q.hold = 0;
      o.state = 'over';
    }
    /* Money has arrived. true = served, false = give it back. */
    paid(no) {
      const o = this.orders.get(no), p = o && this.people.get(o.by), now = this.now();
      if (!o || o.state === 'served') return !!o;
      if (!p) { if (o.to && this.people.has(o.to)) this.drop(o); o.state = 'over'; return false; }
      const f = o.to && !this.apart(o.by, o.to) ? this.people.get(o.to) : null; o.state = 'served'; p.unpaid = 0; p.orders = (p.orders || 0) + 1;
      for (const q of [p, f]) if (q) {
        q.ends = Math.max(q.ends, q.paused ? q.awayAt : now) + o.item.min * MIN; q.ate = o.item.id; q.plates = (q.plates || 0) + 1; q.hold = q.off ? now + MIN : 0;
        this.send(q.id, { t: 'time', ends: q.ends, now });
      }
      const table = tableOf(p.seat);
      for (const v of this.visitors) { const q = this.people.get(v); if (q && tableOf(q.seat) === table && !this.apart(v, o.by)) this.send(v, { t: 'served', by: p.id, name: p.name, to: f?.id, toName: f?.name, item: o.item.id }); }
      this.broadcast(); return true;
    }
    keyOf(id) { return this.keys.get(id)?.key ?? this.recent.get(id)?.key ?? id; }
    apart(a, b) { a = this.keyOf(a); b = this.keyOf(b); return !!(this.blocks.get(a)?.has(b) || this.blocks.get(b)?.has(a)); }
    banned(key) { const u = this.bans.get(key); return u > this.now() ? u : 0; }
    showOut(key, ms, why) {
      this.bans.set(key, this.now() + ms);
      this.log('shown out', { why, minutes: ms / MIN });
      for (const id of [...this.keys.keys()]) if (this.keyOf(id) === key && (this.people.has(id) || this.choosing.has(id) || this.queue.some(q => q.id === id))) {
        this.remove(id); this.send(id, { t: 'bye', why: 'out', until: this.bans.get(key), now: this.now() });
      }
    }
    block(id, target) {
      const mine = this.keyOf(id), theirs = this.keyOf(target);
      if (!this.people.has(id) || (!this.people.has(target) && !this.recent.has(target)) || mine === theirs) return;
      if (!this.blocks.has(mine)) this.blocks.set(mine, new Set());
      const s = this.blocks.get(mine); if (s.size < 500) s.add(theirs);
      this.tellBlocked(id);
    }
    unblock(id, target) { this.blocks.get(this.keyOf(id))?.delete(this.keyOf(target)); this.tellBlocked(id); }
    tellBlocked(id) {
      const s = this.blocks.get(this.keyOf(id)); if (!s) return;
      this.send(id, { t: 'blocked', ids: [...this.people.keys()].filter(p => s.has(this.keyOf(p))) });
    }
    /* Only someone who heard this person, or shares their table, can report them, once a day each. */
    report(id, target, reason) {
      const me = this.keys.get(id), r = this.recent.get(target), now = this.now();
      if (!r) return this.send(id, { t: 'error', text: "That report couldn't be sent, because they left a while ago." });
      if (!me || me.key === r.key) return;
      const p = this.people.get(id), q = this.people.get(target);
      const together = p && q && tableOf(p.seat) === tableOf(q.seat);
      if (!r.heard.has(me.key) && !together) return;
      const list = (this.reports.get(r.key) || []).filter(x => now - x.at < 24 * HOUR);
      if (!list.some(x => x.by === me.key)) {
        list.push({ by: me.key, net: me.net, at: now }); this.reports.set(r.key, list);
        this.log('report', { name: r.name, reason: (Number.isInteger(reason) && REASONS[reason]) || REASONS[REASONS.length - 1], said: r.said, reportsToday: list.length });
      }
      if (p) this.block(id, target);
      this.send(id, { t: 'reported', id: target, name: r.name });
      const people = Math.min(new Set(list.map(x => x.by)).size, new Set(list.map(x => x.net)).size);
      if (people >= RULES.reports && !this.banned(r.key)) this.showOut(r.key, RULES.reportBan, 'reported by ' + people + ' people');
    }

    enter(id, name, look, adult) {
      if (!this.visitors.has(id) || this.people.has(id) || this.choosing.has(id) || this.queue.some(q => q.id === id)) return;
      const until = this.banned(this.keyOf(id));
      if (until) return this.send(id, { t: 'bye', why: 'out', until, now: this.now() });
      if (adult !== true) return this.send(id, { t: 'error', text: 'This café is for adults. Please confirm that you are 18 or older.' });
      name = clean(name, 18);
      if (!name) return this.send(id, { t: 'error', text: 'Please enter your name.' });
      if (this.filter(name)) return this.send(id, { t: 'error', text: 'Please choose a different name.' });
      look = Number.isInteger(look) && look >= 0 && look < LOOKS ? look : 0;
      const guest = { id, name, look };
      const addr = this.keys.get(id)?.addr, held = i => this.keys.get(i)?.addr === addr;
      if ([...this.people.keys(), ...this.choosing.keys(), ...this.queue.map(q => q.id)].filter(held).length >= RULES.perNetwork) return this.send(id, { t: 'error', text: 'Too many guests are here from your internet connection. Try again in a few minutes, or switch between Wi-Fi and mobile data.' });
      this.queue.push(guest); this.admit(); this.broadcast();
    }
    count() { return this.people.size + this.choosing.size; } // someone choosing already has a place kept
    welcome(g) {
      const until = this.now() + CHOOSE; this.choosing.set(g.id, { ...g, until });
      this.send(g.id, { t: 'choose', id: g.id, until, now: this.now() });
    }
    clash(id, t) { return [...this.people.values()].some(p => p.id !== id && tableOf(p.seat) === t && this.apart(id, p.id)); }
    /* Sit at a table, on one exact chair, or anywhere when neither is given. */
    sit(id, { table, seat } = {}) {
      const g = this.choosing.get(id); if (!g) return;
      const taken = this.taken();
      if (Number.isInteger(table) && table >= 0 && table < TABLES.length) seat = Array.from({ length: TABLES[table] }, (_, i) => START[table] + i).find(s => !taken.has(s)) ?? -1;
      if (seat != null) {
        if (!Number.isInteger(seat) || seat < 0 || seat >= this.cap || taken.has(seat)) return this.send(id, { t: 'seatno', text: 'That one was just taken. Pick another.' });
        if (this.clash(id, tableOf(seat))) return this.send(id, { t: 'seatno', text: "That table isn't open to you. Pick another." });
      } else seat = this.pickSeat(id);
      this.choosing.delete(id); this.seat(g, seat); this.broadcast();
    }
    seat({ id, name, look }, seat) {
      const p = { chat: [], id, name, look, seat, ends: this.now() + this.stay, last: 0 };
      this.people.set(p.id, p);
      this.recent.set(p.id, { key: this.keyOf(p.id), name: p.name, said: [], heard: new Set(), left: 0 });
      this.send(p.id, { t: 'in', id: p.id, seat: p.seat, ends: p.ends, now: this.now() });
    }
    taken() { return new Set([...this.people.values()].map(p => p.seat)); }
    /* Company first: join the person sitting alone, then small tables, then an empty one. */
    pickSeat(id) {
      const taken = this.taken(); let best = null;
      for (let t = 0; t < TABLES.length; t++) {
        const free = [];
        for (let i = START[t]; i < START[t] + TABLES[t]; i++) if (!taken.has(i)) free.push(i);
        const n = [...this.people.values()].filter(p => !p.away && tableOf(p.seat) === t).length; // company that is really there
        if (!free.length) continue;
        const score = (n === 0 ? 99 - free.length : n) + (this.clash(id, t) ? 1000 : 0); // blocked pairs sit apart unless nothing else is free
        if (!best || score < best.score) best = { score, seat: free[0] };
      }
      return best.seat;
    }
    admit() {
      while (this.queue.length && this.count() < this.cap) this.welcome(this.queue.shift());
    }
    move(id, seat) {
      const p = this.people.get(id);
      if (!p || !Number.isInteger(seat) || seat < 0 || seat >= this.cap || this.taken().has(seat)) return;
      if (this.clash(id, tableOf(seat))) return this.tell(id, "That table isn't open to you. Pick another.");
      p.seat = seat; this.broadcast();
    }
    /* Words go only to your own table. Other tables just see that you are talking. */
    say(id, text, to) {
      const p = this.people.get(id), now = this.now();
      text = clean(text, 140);
      if (!p || !text || now - p.last < 600) return;
      // A private message reaches that one person or nobody. It never falls back to the whole table.
      let f = null;
      if (to != null) {
        f = this.people.get(to);
        if (!f || f === p || tableOf(f.seat) !== tableOf(p.seat) || this.apart(id, to)) return this.send(id, { t: 'nosay', text });
      }
      p.last = now;
      if (this.filter(text)) {
        const key = this.keyOf(id), list = (this.strikes.get(key) || []).filter(t => now - t < HOUR); list.push(now); this.strikes.set(key, list);
        if (list.length >= RULES.strikes) { this.strikes.delete(key); return this.showOut(key, RULES.strikeBan, 'bad language'); }
        return this.send(id, { t: 'stopped', left: RULES.strikes - list.length });
      }
      const rec = this.recent.get(id); if (rec) { rec.said.push(f ? '(private) ' + text : text); if (rec.said.length > 5) rec.said.shift(); }
      const table = tableOf(p.seat), n = this.said = (this.said || 0) + 1;
      if (p.away) this.here(id);
      const mark = f ? { to: f.id, toName: f.name } : {};
      for (const o of f ? [p, f] : this.people.values()) {
        const v = o.id, same = tableOf(o.seat) === table;
        if (this.apart(id, v)) continue;
        if (same) { o.chat.push({ n, id, name: p.name, text, ...mark }); if (o.chat.length > 150) o.chat.shift(); } // kept until they leave, so a call doesn't lose the chat
        if (same && v !== id) rec?.heard.add(this.keyOf(v));
        if (this.visitors.has(v)) this.send(v, same ? { t: 'say', n, id, name: p.name, text, ...mark } : { t: 'murmur', id });
      }
    }
    remove(id) {
      if (this.people.has(id)) this.gone(id);
      const had = this.people.delete(id) | this.choosing.delete(id), n = this.queue.length;
      this.queue = this.queue.filter(q => q.id !== id);
      if (had || n !== this.queue.length) { this.admit(); this.broadcast(); }
      return had;
    }
    gone(id) { const r = this.recent.get(id); if (r) r.left = this.now(); }
    leave(id) { if (this.remove(id)) this.send(id, { t: 'bye', why: 'left' }); }
    /* Call about once a second: sends out whoever has finished their time. */
    tick() {
      const now = this.now(); let changed = false;
      for (const g of [...this.choosing.values()]) if (g.until <= now) this.sit(g.id);
      for (const p of [...this.people.values()]) {
        if (p.hid && !p.away && now - p.hid > AWAY.notice) { this.step(p, p.hid); changed = true; }
        if (p.paused && now - p.awayAt >= p.left) this.unpause(p);
        const waited = p.off && this.queue.length && now - p.awayAt > AWAY.busy;
        if (p.hold > now || !(waited || (!p.paused && (p.off || p.ends <= now)))) continue;
        for (const o of this.orders.values()) if (o.state === 'offered' && (o.by === p.id || o.to === p.id)) this.drop(o);
        this.gone(p.id); this.people.delete(p.id); changed = true;
        this.send(p.id, { t: 'bye', why: 'time' }); if (p.off) this.keys.delete(p.id);
      }
      if (changed) { this.admit(); this.broadcast(); }
      for (const o of this.orders.values()) {
        if (o.state === 'offered' && now - o.at > SHOP.offer) { this.drop(o); this.send(o.by, { t: 'noorder', text: "They didn't answer." + this.uncharged() }); }
        else if (o.state === 'paying' && now - o.at > SHOP.hold) this.drop(o);
        else if (now - o.at > 30 * MIN) this.orders.delete(o.no);
      }
      if (now - (this.swept || 0) > MIN) { // forget old records
        this.swept = now;
        for (const [k, r] of this.recent) if (r.left && now - r.left > RULES.remember) this.recent.delete(k);
        for (const [k, u] of this.bans) if (u <= now) this.bans.delete(k);
        for (const [k, l] of this.strikes) if (now - l[l.length - 1] > HOUR) this.strikes.delete(k);
        for (const [k, l] of this.reports) if (now - l[l.length - 1].at > 24 * HOUR) this.reports.delete(k);
      }
    }
    state() {
      return {
        t: 'state', cap: this.cap, choosing: this.choosing.size, now: this.now(), waiting: this.queue.length,
        people: [...this.people.values()].map(({ id, name, look, seat, ate, plates, away }) => ({ id, name, look, seat, ate, plates, away: !!away }))
      };
    }
    broadcast() {
      const s = this.state();
      for (const v of this.visitors) { this.send(v, s); if (this.people.has(v)) this.tellBlocked(v); }
      const ends = [...this.people.values()].map(p => p.ends).sort((a, b) => a - b);
      this.queue.forEach((q, i) => this.send(q.id, { t: 'wait', pos: i + 1, free: ends[i % ends.length] || this.now(), now: this.now() }));
    }
  }
  Object.assign(Cafe, { TABLES, START, tableOf, LOOKS, REASONS, RULES, MENU, SHOP, AWAY });
  return Cafe;
});
