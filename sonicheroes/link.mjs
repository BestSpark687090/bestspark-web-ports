// Shared-memory line between the game thread and the graphics thread: a byte ring plus counters.
const RING = 1 << 22;
const WAKE = 0, SENT = 1, DONE = 2, FINISHED = 3, TOKEN = 4, TOKENS = 5; // slots in ctl; byte counts wrap at 32 bits
export const shared = () => ({ ctl: new Int32Array(new SharedArrayBuffer(64)), ring: new Uint8Array(new SharedArrayBuffer(RING)) });

export class GpuLink { // game side, takes the place of a CommandParser
  constructor({ ctl, ring }) { Object.assign(this, { ctl, ring }); this.sent = this.finished = this.tokens = this.seen = 0; this.slept = 0; this.reads = this.since = 0; }
  behind() { return (this.sent - Atomics.load(this.ctl, DONE)) | 0; }
  feed(from, at, n) {
    while (n) {
      const o = this.sent & (RING - 1), done = Atomics.load(this.ctl, DONE), k = Math.min(n, RING - o, RING - ((this.sent - done) | 0));
      if (!k) { this.go(); Atomics.wait(this.ctl, DONE, done, 1000); continue; } // ring full
      this.ring.set(from.subarray(at, at + k), o); this.sent = (this.sent + k) | 0; at += k; n -= k;
    }
  }
  go() { Atomics.store(this.ctl, SENT, this.sent); Atomics.notify(this.ctl, SENT); }
  poll(onDone, onToken) { // collect the GPU's signals
    const c = this.ctl; this.seen = Atomics.load(c, WAKE);
    const f = Atomics.load(c, FINISHED), t = Atomics.load(c, TOKENS);
    if (f !== this.finished) { this.finished = f; onDone(); }
    if (t !== this.tokens) { this.tokens = t; onToken(true); }
  }
  token() { // the game spins on this to wait for the GPU: 64 reads within 0.1 ms sleep until it changes
    if (++this.reads === 64) {
      this.reads = 0; const t = performance.now(), v = Atomics.load(this.ctl, TOKEN), spin = t - this.since < 0.1; this.since = t;
      if (spin && this.behind()) { Atomics.wait(this.ctl, TOKEN, v, 1); this.since = performance.now(); this.slept += this.since - t; }
    }
    return Atomics.load(this.ctl, TOKEN);
  }
  sleep(ms) { const t = performance.now(); Atomics.wait(this.ctl, WAKE, this.seen, ms); this.slept += performance.now() - t; } // until time passes or the GPU signals
}

export class GpuPort { // graphics side
  constructor({ ctl, ring }) { Object.assign(this, { ctl, ring }); this.done = 0; this.slept = 0; }
  wake() { Atomics.add(this.ctl, WAKE, 1); Atomics.notify(this.ctl, WAKE); }
  onDone() { Atomics.add(this.ctl, FINISHED, 1); this.wake(); }
  onToken(v, irq) { Atomics.store(this.ctl, TOKEN, v); Atomics.notify(this.ctl, TOKEN); if (irq) { Atomics.add(this.ctl, TOKENS, 1); this.wake(); } }
  // Runs the next stretch of commands. Returns false after `ms` without any.
  step(parser, ms) {
    const sent = Atomics.load(this.ctl, SENT), o = this.done & (RING - 1), n = Math.min((sent - this.done) | 0, RING - o, 1 << 15);
    if (!n) { const t = performance.now(); Atomics.wait(this.ctl, SENT, sent, ms); this.slept += performance.now() - t; return false; }
    parser.feed(this.ring, o, n); parser.go();
    this.done = (this.done + n) | 0; Atomics.store(this.ctl, DONE, this.done); Atomics.notify(this.ctl, DONE);
    if (this.done === Atomics.load(this.ctl, SENT)) this.wake();
    return true;
  }
}
