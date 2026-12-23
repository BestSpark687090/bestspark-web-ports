// Graphics command queue: the CPU's gather pipe writes to a ring in RAM, the GPU reads it, pausing at breakpoints.
const COMP = [1, 1, 2, 2, 4], COLOR = [2, 3, 4, 2, 3, 4];

export function vertexSize(lo, hi, a, b, c) {
  let n = 0;
  for (let i = 0; i < 9; i++) n += (lo >>> i) & 1; // matrix indices
  const attr = (kind, direct, indices = 1) => { n += kind === 0 ? 0 : kind === 1 ? direct : (kind - 1) * indices; };
  attr((lo >>> 9) & 3, (2 + (a & 1)) * COMP[(a >>> 1) & 7]);
  const nbt = (a >>> 9) & 1;
  attr((lo >>> 11) & 3, (nbt ? 9 : 3) * COMP[(a >>> 10) & 7], nbt && a >>> 31 ? 3 : 1);
  attr((lo >>> 13) & 3, COLOR[(a >>> 14) & 7]);
  attr((lo >>> 15) & 3, COLOR[(a >>> 18) & 7]);
  [a >>> 21, b, b >>> 9, b >>> 18, b >>> 27, c >>> 5, c >>> 14, c >>> 23].forEach((f, i) => attr((hi >>> (i * 2)) & 3, (1 + (f & 1)) * COMP[(f >>> 1) & 7]));
  return n;
}

// The CPU's side: gather pipe, ring pointers, breakpoints. `gpu` consumes the bytes, here or on another thread.
export class CommandQueue {
  constructor({ u8, onDone, onToken, gpu = new CommandParser({ u8, onDone, onToken }) }) {
    Object.assign(this, { u8, gpu });
    this.pipe = new Uint8Array(32); this.used = 0;                  // CPU gather pipe
    this.cpu = { base: 0, end: 0, w: 0 };                           // PI registers: where the pipe drains to
    this.reg = new Uint16Array(32);                                 // CP registers 0x00-0x3e
  }
  r32(i) { return ((this.reg[i + 1] << 16) | this.reg[i]) >>> 0; }
  s32(i, v) { this.reg[i] = v & 0xffff; this.reg[i + 1] = v >>> 16; }

  write(v, n) {
    for (let i = n - 1; i >= 0; i--) { this.pipe[this.used++] = v >>> (i * 8); if (this.used === 32) { this.used = 0; this.burst(this.pipe); } }
  }
  burst(b, n = 32) { // whole 32-byte blocks leave the CPU's gather pipe
    const c = this.cpu;
    for (let i = 0; i < n;) { // as much as fits before the ring wraps
      const k = Math.min(n - i, c.w <= c.end ? c.end + 32 - c.w : 32);
      this.u8.set(b.subarray(i, i + k), c.w); i += k;
      c.w = c.w + k === c.end + 32 ? c.base : c.w + k;
    }
    if (this.reg[1] & 0x10) { this.s32(26, c.w); this.s32(24, this.r32(24) + n); this.run(); } // linked to the GPU
  }
  // The registers hold what was handed to the GPU. What the game sees lags by the bytes the GPU has yet to finish.
  distance() { return this.r32(24) + this.gpu.behind(); }
  readAt() { const b = this.gpu.behind(), r = this.r32(28), base = this.r32(16), size = (this.r32(18) & ~31) + 32 - base; return b ? base + (((r - base - b) % size) + size) % size : r; }
  atBreak() { return (this.reg[1] & 2) !== 0 && this.r32(28) === this.r32(30) && !this.gpu.behind(); }
  status() { const d = this.distance(); return (d > this.r32(20) ? 1 : 0) | (d < this.r32(22) ? 2 : 0) | (this.gpu.behind() ? 0 : 0x0c) | (this.atBreak() ? 0x10 : 0); }
  interrupt() { const s = this.status(), c = this.reg[1]; return (s & 0x10 && c & 0x20) || (s & 1 && c & 4) || (s & 2 && c & 8) ? 1 : 0; }
  readReg(o) {
    const i = o >>> 1, half = v => i & 1 ? v >>> 16 : v & 0xffff;
    return i === 0 ? this.status() : i === 24 || i === 25 ? half(this.distance()) : i === 28 || i === 29 ? half(this.readAt()) : this.reg[i];
  }
  writeReg(o, v) { this.reg[o >>> 1] = v; if (o === 2 || o >= 0x20) this.run(); }

  run() {
    if (!(this.reg[1] & 1)) return;
    let r = this.r32(28), d = this.r32(24) & ~31;
    const base = this.r32(16), end = this.r32(18) & ~31, stop = this.reg[1] & 2 ? this.r32(30) : -1;
    if (!d || r === stop) return;
    while (d && r !== stop) {
      const k = Math.min(d, r <= end ? end + 32 - r : 32, stop > r ? stop - r : Infinity);
      this.gpu.feed(this.u8, r, k); r = r + k === end + 32 ? base : r + k; d -= k;
    }
    this.s32(28, r); this.s32(24, d | (this.r32(24) & 31));
    this.gpu.go();
  }
}

// The GPU's side: splits the byte stream into commands. Set `sink` (a Renderer) to draw them.
export class CommandParser {
  constructor({ u8, onDone, onToken }) {
    Object.assign(this, { u8, onDone, onToken });
    this.dv = new DataView(u8.buffer); this.cp = new Uint32Array(256);
    this.buf = new Uint8Array(1 << 16); this.len = 0;               // read but not yet complete commands
    this.sink = null; this.sizes = new Int32Array(8).fill(-1);      // vertex size per format, -1 when stale
    this.count = { draws: 0, vertices: 0, lists: 0, frames: 0 };
  }
  behind() { return 0; }
  feed(from, at, n) {
    if (this.len + n > this.buf.length) { const b = new Uint8Array(Math.max(this.buf.length * 2, this.len + n)); b.set(this.buf); this.buf = b; }
    this.buf.set(from.subarray(at, at + n), this.len); this.len += n;
  }
  go() { const n = this.parse(this.buf, 0, this.len); this.buf.copyWithin(0, n, this.len); this.len -= n; }

  // Runs complete commands in b[p, end) and returns where it stopped.
  parse(b, p, end, inList = false) {
    const v = new DataView(b.buffer, b.byteOffset);
    while (p < end) {
      const op = b[p]; let n = 1;
      if (op === 0x08) n = 6; else if (op === 0x61) n = 5; else if (op === 0x40) n = 9;
      else if (op === 0x20 || op === 0x28 || op === 0x30 || op === 0x38) n = 5;
      else if (op === 0x10) { if (p + 3 > end) break; n = 5 + ((v.getUint16(p + 1) & 15) + 1) * 4; }
      else if (op >= 0x80 && op < 0xc0) {
        if (p + 3 > end) break;
        const f = op & 7, c = this.cp, k = v.getUint16(p + 1);
        if (this.sizes[f] < 0) this.sizes[f] = vertexSize(c[0x50], c[0x60], c[0x70 + f], c[0x80 + f], c[0x90 + f]);
        n = 3 + k * this.sizes[f];
        if (p + n <= end) { this.count.draws++; this.count.vertices += k; this.sink?.draw(op, k, v, p + 3); }
      } else if (op !== 0 && op !== 0x48) throw new Error(`unknown graphics command 0x${op.toString(16)}`);
      if (p + n > end) break;
      if (op === 0x08) { if (b[p + 1] < 0xa0) this.sizes.fill(-1); if (this.sink) this.sink.cpWrite(b[p + 1], v.getUint32(p + 2)); else this.cp[b[p + 1]] = v.getUint32(p + 2); }
      else if (op === 0x10) { if (this.sink) for (let i = 0, a = v.getUint16(p + 3); i * 4 + 5 < n; i++) this.sink.xfWrite(a + i, v.getUint32(p + 5 + i * 4)); }
      else if (op === 0x20 || op === 0x28 || op === 0x30 || op === 0x38) {
        if (this.sink) { // matrices and lights fetched from an array in memory
          const w = v.getUint32(p + 1), k = 12 + ((op - 0x20) >> 3), at = (this.cp[0xa0 + k] + (w >>> 16) * this.cp[0xb0 + k]) & 0x3ffffff;
          for (let i = 0; i <= ((w >> 12) & 15); i++) this.sink.xfWrite((w & 0xfff) + i, this.dv.getUint32(at + i * 4));
        }
      }
      else if (op === 0x40) {
        if (inList) throw new Error('nested display list');
        const at = v.getUint32(p + 1) & 0x3ffffff, size = v.getUint32(p + 5);
        if (at + size > this.u8.length) throw new Error('display list outside memory');
        this.count.lists++;
        if (this.parse(this.u8, at, at + size, true) !== at + size) throw new Error('display list ends inside a command');
      } else if (op === 0x61) {
        const w = v.getUint32(p + 1), r = w >>> 24;
        this.sink?.bpWrite(w);
        if (r === 0x52 && w & 0x4000) this.count.frames++; // copy to the display buffer
        if (r === 0x45 && w & 2) { this.sink?.flush(); this.onDone(); } // from here on the game may reuse textures
        else if (r === 0x47 || r === 0x48) { this.sink?.flush(); this.onToken(w & 0xffff, r === 0x48); }
      }
      p += n;
    }
    return p;
  }
}
