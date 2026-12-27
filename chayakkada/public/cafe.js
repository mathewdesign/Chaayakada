/* The café's rules. The live server and the in-page preview both run this file. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Cafe = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const TABLES = 5, PER_TABLE = 6, LOOKS = 10;
  const clean = (s, n) => String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, n);

  class Cafe {
    /* send(id, message) delivers one message to one visitor */
    constructor({ send, stay = 4 * 60 * 1000, now = Date.now }) {
      this.send = send; this.stay = stay; this.now = now;
      this.cap = TABLES * PER_TABLE;
      this.visitors = new Set();  // everyone connected, inside or not
      this.people = new Map();    // seated: id -> {id,name,look,seat,ends,last}
      this.queue = [];            // waiting outside, first come first served
    }
    connect(id) { this.visitors.add(id); this.send(id, this.state()); }
    disconnect(id) { this.visitors.delete(id); this.remove(id); }

    enter(id, name, look) {
      if (!this.visitors.has(id) || this.people.has(id) || this.queue.some(q => q.id === id)) return;
      name = clean(name, 18);
      if (!name) return this.send(id, { t: 'error', text: 'Please enter your name.' });
      look = Number.isInteger(look) && look >= 0 && look < LOOKS ? look : 0;
      const guest = { id, name, look };
      if (this.people.size >= this.cap || this.queue.length) { this.queue.push(guest); this.admit(); }
      else this.seat(guest);
      this.broadcast();
    }
    seat(g) {
      const p = { ...g, seat: this.pickSeat(), ends: this.now() + this.stay, last: 0 };
      this.people.set(p.id, p);
      this.send(p.id, { t: 'in', id: p.id, seat: p.seat, ends: p.ends, now: this.now() });
    }
    taken() { return new Set([...this.people.values()].map(p => p.seat)); }
    /* Company first: join the person sitting alone, then small tables, then an empty one. */
    pickSeat() {
      const taken = this.taken(); let best = null;
      for (let t = 0; t < TABLES; t++) {
        const free = [];
        for (let i = 0; i < PER_TABLE; i++) if (!taken.has(t * PER_TABLE + i)) free.push(t * PER_TABLE + i);
        const n = PER_TABLE - free.length;
        if (!free.length) continue;
        const score = n === 0 ? 99 : n;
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
      const table = Math.floor(p.seat / PER_TABLE);
      for (const v of this.visitors) {
        const o = this.people.get(v);
        if (!o) continue;
        const same = Math.floor(o.seat / PER_TABLE) === table;
        this.send(v, same ? { t: 'say', id, name: p.name, text } : { t: 'murmur', id });
      }
    }
    remove(id) {
      const had = this.people.delete(id), n = this.queue.length;
      this.queue = this.queue.filter(q => q.id !== id);
      if (had || n !== this.queue.length) { this.admit(); this.broadcast(); }
      return had;
    }
    leave(id) { if (this.remove(id)) this.send(id, { t: 'bye', why: 'left' }); }
    /* Call about once a second: sends out whoever has finished their time. */
    tick() {
      const now = this.now(); let changed = false;
      for (const p of [...this.people.values()]) if (p.ends <= now) {
        this.people.delete(p.id); changed = true;
        this.send(p.id, { t: 'bye', why: 'time' });
      }
      if (changed) { this.admit(); this.broadcast(); }
    }
    state() {
      return {
        t: 'state', cap: this.cap, now: this.now(), waiting: this.queue.length,
        people: [...this.people.values()].map(({ id, name, look, seat }) => ({ id, name, look, seat }))
      };
    }
    broadcast() {
      const s = this.state();
      for (const v of this.visitors) this.send(v, s);
      const ends = [...this.people.values()].map(p => p.ends).sort((a, b) => a - b);
      this.queue.forEach((q, i) => this.send(q.id, { t: 'wait', pos: i + 1, free: ends[i % ends.length] || this.now(), now: this.now() }));
    }
  }
  Object.assign(Cafe, { TABLES, PER_TABLE, LOOKS });
  return Cafe;
});
