/* The café's rules. The live server and the in-page preview both run this file. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Cafe = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const TABLES = 5, PER_TABLE = 6, LOOKS = 10;
  const clean = (s, n) => String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, n);

  const MIN = 60 * 1000, HOUR = 60 * MIN;
  const REASONS = ['Abusive or hateful language', 'Sexual messages', 'Harassment or threats', 'Seems to be under 18', 'Spam', 'Something else'];
  const RULES = {
    strikes: 3, strikeBan: 10 * MIN,   // blocked messages in an hour before being shown out, and for how long
    reports: 3, reportBan: 24 * HOUR,  // different people reporting someone in a day before being shown out, and for how long
    remember: 10 * MIN                 // how long someone can still be reported after leaving
  };

  class Cafe {
    /* send(id, message) delivers one message to one visitor */
    constructor({ send, stay = 4 * 60 * 1000, now = Date.now, filter = () => false, log = () => {} }) {
      this.send = send; this.stay = stay; this.now = now; this.filter = filter; this.log = log;
      this.cap = TABLES * PER_TABLE;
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
    connect(id, net = id) { this.visitors.add(id); this.keys.set(id, { key: id, net }); this.send(id, this.state()); }
    identify(id, key) {
      const k = this.keys.get(id);
      if (k && !this.people.has(id) && !this.queue.some(q => q.id === id) && typeof key === 'string' && /^[\w-]{16,64}$/.test(key)) k.key = key;
    }
    disconnect(id) { this.visitors.delete(id); this.remove(id); this.keys.delete(id); }
    keyOf(id) { return this.keys.get(id)?.key ?? this.recent.get(id)?.key ?? id; }
    apart(a, b) { a = this.keyOf(a); b = this.keyOf(b); return !!(this.blocks.get(a)?.has(b) || this.blocks.get(b)?.has(a)); }
    banned(key) { const u = this.bans.get(key); return u > this.now() ? u : 0; }
    showOut(key, ms, why) {
      this.bans.set(key, this.now() + ms);
      this.log('shown out', { why, minutes: ms / MIN });
      for (const id of [...this.keys.keys()]) if (this.keyOf(id) === key && (this.people.has(id) || this.queue.some(q => q.id === id))) {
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
      const together = p && q && Math.floor(p.seat / PER_TABLE) === Math.floor(q.seat / PER_TABLE);
      if (!r.heard.has(me.key) && !together) return;
      const list = (this.reports.get(r.key) || []).filter(x => now - x.at < 24 * HOUR);
      if (!list.some(x => x.by === me.key)) {
        list.push({ by: me.key, net: me.net, at: now }); this.reports.set(r.key, list);
        this.log('report', { name: r.name, reason: REASONS[reason] || REASONS[REASONS.length - 1], said: r.said, reportsToday: list.length });
      }
      if (p) this.block(id, target);
      this.send(id, { t: 'reported', id: target, name: r.name });
      const people = Math.min(new Set(list.map(x => x.by)).size, new Set(list.map(x => x.net)).size);
      if (people >= RULES.reports && !this.banned(r.key)) this.showOut(r.key, RULES.reportBan, 'reported by ' + people + ' people');
    }

    enter(id, name, look, adult) {
      if (!this.visitors.has(id) || this.people.has(id) || this.queue.some(q => q.id === id)) return;
      const until = this.banned(this.keyOf(id));
      if (until) return this.send(id, { t: 'bye', why: 'out', until, now: this.now() });
      if (adult !== true) return this.send(id, { t: 'error', text: 'This café is for adults. Please confirm that you are 18 or older.' });
      name = clean(name, 18);
      if (!name) return this.send(id, { t: 'error', text: 'Please enter your name.' });
      if (this.filter(name)) return this.send(id, { t: 'error', text: 'Please choose a different name.' });
      look = Number.isInteger(look) && look >= 0 && look < LOOKS ? look : 0;
      const guest = { id, name, look };
      if (this.people.size >= this.cap || this.queue.length) { this.queue.push(guest); this.admit(); }
      else this.seat(guest);
      this.broadcast();
    }
    seat(g) {
      const p = { ...g, seat: this.pickSeat(g.id), ends: this.now() + this.stay, last: 0 };
      this.people.set(p.id, p);
      this.recent.set(p.id, { key: this.keyOf(p.id), name: p.name, said: [], heard: new Set(), left: 0 });
      this.send(p.id, { t: 'in', id: p.id, seat: p.seat, ends: p.ends, now: this.now() });
    }
    taken() { return new Set([...this.people.values()].map(p => p.seat)); }
    /* Company first: join the person sitting alone, then small tables, then an empty one. */
    pickSeat(id) {
      const taken = this.taken(), people = [...this.people.values()]; let best = null;
      for (let t = 0; t < TABLES; t++) {
        const free = [];
        for (let i = 0; i < PER_TABLE; i++) if (!taken.has(t * PER_TABLE + i)) free.push(t * PER_TABLE + i);
        const n = PER_TABLE - free.length;
        if (!free.length) continue;
        const clash = people.some(p => Math.floor(p.seat / PER_TABLE) === t && this.apart(id, p.id));
        const score = (n === 0 ? 99 : n) + (clash ? 1000 : 0); // blocked pairs sit apart unless nothing else is free
        if (!best || score < best.score) best = { score, seat: free[0] };
      }
      return best.seat;
    }
    admit() {
      while (this.queue.length && this.people.size < this.cap) this.seat(this.queue.shift());
    }
    move(id, seat) {
      const p = this.people.get(id);
      if (!p || !Number.isInteger(seat) || seat < 0 || seat >= this.cap || this.taken().has(seat)) return;
      p.seat = seat; this.broadcast();
    }
    /* Words go only to your own table. Other tables just see that you are talking. */
    say(id, text) {
      const p = this.people.get(id), now = this.now();
      text = clean(text, 140);
      if (!p || !text || now - p.last < 600) return;
      p.last = now;
      if (this.filter(text)) {
        const key = this.keyOf(id), list = (this.strikes.get(key) || []).filter(t => now - t < HOUR); list.push(now); this.strikes.set(key, list);
        if (list.length >= RULES.strikes) { this.strikes.delete(key); return this.showOut(key, RULES.strikeBan, 'bad language'); }
        return this.send(id, { t: 'stopped', left: RULES.strikes - list.length });
      }
      const rec = this.recent.get(id); if (rec) { rec.said.push(text); if (rec.said.length > 5) rec.said.shift(); }
      const table = Math.floor(p.seat / PER_TABLE);
      for (const v of this.visitors) {
        const o = this.people.get(v);
        if (!o) continue;
        const same = Math.floor(o.seat / PER_TABLE) === table;
        if (this.apart(id, v)) continue;
        if (same && v !== id) rec?.heard.add(this.keyOf(v));
        this.send(v, same ? { t: 'say', id, name: p.name, text } : { t: 'murmur', id });
      }
    }
    remove(id) {
      if (this.people.has(id)) this.gone(id);
      const had = this.people.delete(id), n = this.queue.length;
      this.queue = this.queue.filter(q => q.id !== id);
      if (had || n !== this.queue.length) { this.admit(); this.broadcast(); }
      return had;
    }
    gone(id) { const r = this.recent.get(id); if (r) r.left = this.now(); }
    leave(id) { if (this.remove(id)) this.send(id, { t: 'bye', why: 'left' }); }
    /* Call about once a second: sends out whoever has finished their time. */
    tick() {
      const now = this.now(); let changed = false;
      for (const p of [...this.people.values()]) if (p.ends <= now) {
        this.gone(p.id); this.people.delete(p.id); changed = true;
        this.send(p.id, { t: 'bye', why: 'time' });
      }
      if (changed) { this.admit(); this.broadcast(); }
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
        t: 'state', cap: this.cap, now: this.now(), waiting: this.queue.length,
        people: [...this.people.values()].map(({ id, name, look, seat }) => ({ id, name, look, seat }))
      };
    }
    broadcast() {
      const s = this.state();
      for (const v of this.visitors) { this.send(v, s); if (this.people.has(v)) this.tellBlocked(v); }
      const ends = [...this.people.values()].map(p => p.ends).sort((a, b) => a - b);
      this.queue.forEach((q, i) => this.send(q.id, { t: 'wait', pos: i + 1, free: ends[i % ends.length] || this.now(), now: this.now() }));
    }
  }
  Object.assign(Cafe, { TABLES, PER_TABLE, LOOKS, REASONS, RULES });
  return Cafe;
});
