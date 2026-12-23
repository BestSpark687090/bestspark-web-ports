// Audio thread: plays 32 kHz stereo from a ring shared with the game thread, keeping about 60 ms queued to ride out slow frames.
// line.at = [frames written, frames read], both only ever growing (wrapping at 32 bits).
registerProcessor('speaker', class extends AudioWorkletProcessor {
  constructor({ processorOptions: line }) { super(); Object.assign(this, line); this.play = false; }
  process(_, [[l, r = l]]) {
    const { ring, at } = this, mask = ring.length - 1, end = Atomics.load(at, 0); let p = at[1], n = (end - p) | 0;
    if (n > 6400) { p = (end - 1920) | 0; n = 1920; } // far behind: skip ahead
    if (this.play || n >= 1920) {
      this.play = n >= l.length;
      for (let i = 0, k = Math.min(n, l.length); i < k; i++, p++) { l[i] = ring[p * 2 & mask] / 32768; r[i] = ring[p * 2 + 1 & mask] / 32768; }
    }
    Atomics.store(at, 1, p | 0);
    return true;
  }
});
