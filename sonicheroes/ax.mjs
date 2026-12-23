// The sound chip's AX program: mixes up to 64 voices from auxiliary memory into stereo, 160 samples (5 ms) per command list.
const N = 160, clamp = v => v > 32767 ? 32767 : v < -32768 ? -32768 : v;
// Buses: main, aux A, aux B, each left, right, surround. Offsets are 16-bit words inside a voice block.
const L = 0, R = 1, S = 2, AL = 3, AR = 4, AS = 5, BL = 6, BR = 7, BS = 8;
const ROUTES = [ // bus, volume word, depop word, enable bit, ramp bit
  [L, 9, 41, 1, 8], [R, 11, 44, 2, 8], [AL, 13, 42, 0x10, 0x40], [AR, 15, 45, 0x20, 0x40], [BL, 17, 43, 0x200, 0x800],
  [BR, 19, 46, 0x400, 0x800], [BS, 21, 49, 0x1000, 0x2000], [S, 23, 47, 4, 8], [AS, 25, 48, 0x80, 0x100]];

export class Mixer {
  constructor(u8, aram) {
    this.aram = aram; this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); this.voices = 0;
    this.bus = Array.from({ length: 9 }, () => new Int32Array(N)); this.samples = new Int32Array(32);
  }
  u16(a) { return this.dv.getUint16(a & 0x1ffffff); }
  s16(a) { return this.dv.getInt16(a & 0x1ffffff); }
  w16(a, v) { this.dv.setUint16(a & 0x1ffffff, v & 0xffff); }
  u32(a) { return this.dv.getUint32(a & 0x1ffffff); }
  load(a, b, add = true) { for (let i = 0; i < N; i++) { const v = this.dv.getInt32((a & 0x1ffffff) + i * 4); b[i] = add ? b[i] + v : v; } }
  store(a, b) { for (let i = 0; i < N; i++) this.dv.setInt32((a & 0x1ffffff) + i * 4, b[i]); }

  run(list) {
    const b = this.bus, next = () => { const v = this.u16(list); list += 2; return v; }, addr = () => ((next() << 16) | next()) >>> 0;
    let pbs = 0;
    for (;;) {
      const cmd = next();
      switch (cmd) {
        case 0x00: { // start values: fade out clicks left by stopped voices
          const a = addr(); b.forEach((x, k) => { let v = this.dv.getInt32((a & 0x1ffffff) + k * 6); const d = this.s16(a + k * 6 + 4); for (let i = 0; i < N; i++) { x[i] = v; v += d; } }); break;
        }
        case 0x02: pbs = addr(); break;
        case 0x03: this.voices = 0; for (let p = pbs, n = 0; p && n < 64; p = this.u32(p), n++) this.voice(p); break;
        case 0x04: case 0x05: { const k = cmd === 4 ? AL : BL, up = addr(), down = addr(); for (let i = 0; i < 3; i++) { this.store(up + i * N * 4, b[k + i]); this.load(down + i * N * 4, b[i]); } break; }
        case 0x07: case 0x11: { const a = addr(); this.load(a, b[L], false); b[R].set(b[L]); if (cmd === 0x11) for (let i = 0; i < N; i++) b[L][i] = -b[L][i]; b[S].fill(0); break; } // last frame's surround
        case 0x10: { const up = addr(), down = addr(); for (let i = 0; i < 2; i++) { this.store(up + i * N * 4, b[BL + i]); this.load(down + i * N * 4, b[i]); } break; }
        case 0x12: next(); next(); addr(); break; // shortcut: no compressor, loud passages clip instead
        case 0x13: {
          const a = addr(); for (let i = 0; i < 3; i++) this.store(a + i * N * 4, b[AL + i]);
          this.store(addr(), b[BS]); for (const k of [L, R, BL, BR]) this.load(addr(), b[k]); break;
        }
        case 0x0e: this.store(addr(), b[S]); { const a = addr(); for (let i = 0; i < N; i++) { this.w16(a + i * 4, clamp(b[R][i])); this.w16(a + i * 4 + 2, clamp(b[L][i])); } } break;
        case 0x0f: return;
        default: throw new Error(`unknown sound command 0x${cmd.toString(16)}`);
      }
    }
  }

  voice(p) {
    let updates = this.u32(p + 0x4e), ran = false;
    for (let ms = 0; ms < 5; ms++) {
      for (let n = this.u16(p + 0x44 + ms * 2); n > 0; n--, updates += 4) this.w16(p + this.u16(updates) * 2, this.u16(updates + 2));
      if (this.u16(p + 0x0e) === 1) { ran = true; this.slice(p, ms * 32); }
    }
    if (ran) this.voices++;
  }

  // Next source sample. Addresses count nibbles for ADPCM, samples for PCM.
  fetch(v) {
    if (!v.on) return 0;
    const m = this.aram, at = v.cur; let s;
    if (v.format === 0) {
      const k = v.p + 0x7e + ((v.scale >> 4) & 7) * 4, byte = m[at >>> 1] ?? 0, nib = (at & 1 ? byte << 28 : byte << 24) >> 28;
      s = clamp(nib * (1 << (v.scale & 15)) + ((0x400 + this.s16(k) * v.y1 + this.s16(k + 2) * v.y2) >> 11));
      v.y2 = v.y1; v.y1 = s;
      if ((++v.cur & 15) === 0) { v.scale = m[v.cur >>> 1] ?? 0; v.cur += 2; } // each 16 nibbles start with a header
    } else if (v.format === 10) { s = (((m[at * 2] ?? 0) << 24) >> 16) | (m[at * 2 + 1] ?? 0); v.cur++; }
    else if (v.format === 25) { s = ((m[at] ?? 0) << 24) >> 16; v.cur++; }
    else throw new Error(`unknown sample format ${v.format}`);
    if (at <= v.end && v.cur > v.end) {
      if (!this.u16(v.p + 0x6e)) { v.on = false; this.w16(v.p + 0x0e, 0); } else {
        v.cur = this.u32(v.p + 0x72);
        if (v.format === 0) { v.scale = this.u16(v.p + 0xb4); if (!this.u16(v.p + 0x10)) { v.y1 = this.s16(v.p + 0xb6); v.y2 = this.s16(v.p + 0xb8); } } // streams keep their history
      }
    }
    return s;
  }

  slice(p, at) { // one voice, 32 samples
    const out = this.samples, v = { p, on: true, format: this.u16(p + 0x70), end: this.u32(p + 0x76), cur: this.u32(p + 0x7a), scale: this.u16(p + 0xa0), y1: this.s16(p + 0xa2), y2: this.s16(p + 0xa4) };
    const h = [0, 1, 2, 3].map(i => this.s16(p + 0xac + i * 2));
    if (this.u16(p + 0x08) === 2) { for (let i = 0; i < 32; i++) out[i] = this.fetch(v); for (let i = 0; i < 4; i++) h[i] = out[28 + i]; }
    else { // shortcut: the 4-tap filters live in the chip's ROM, linear interpolation stands in for them
      const ratio = this.u32(p + 0xa6); let frac = this.u16(p + 0xaa);
      for (let i = 0; i < 32; i++) {
        for (frac += ratio; frac >= 65536; frac -= 65536) { h[0] = h[1]; h[1] = h[2]; h[2] = h[3]; h[3] = this.fetch(v); }
        out[i] = h[2] + Math.floor((h[3] - h[2]) * frac / 65536);
      }
      this.w16(p + 0xaa, frac);
    }
    h.forEach((x, i) => this.w16(p + 0xac + i * 2, x));
    this.dv.setUint32((p + 0x7a) & 0x1ffffff, v.cur); this.w16(p + 0xa0, v.scale); this.w16(p + 0xa2, v.y1); this.w16(p + 0xa4, v.y2);

    let vol = this.u16(p + 0x64); const dv = this.s16(p + 0x66);
    for (let i = 0; i < 32; i++) { out[i] = clamp(Math.floor(out[i] * vol / 32768)); vol = (vol + dv) & 0xffff; }
    this.w16(p + 0x64, vol);
    if (this.u16(p + 0xba)) { // low-pass
      let y = this.s16(p + 0xbc); const a = this.u16(p + 0xbe), b = this.u16(p + 0xc0);
      for (let i = 0; i < 32; i++) out[i] = y = clamp(Math.floor((a * out[i] + b * y) / 32768));
      this.w16(p + 0xbc, y);
    }
    const ctrl = this.u16(p + 0x0c); // shortcut: the per-ear delay (ITD) is ignored
    for (const [k, w, depop, on, ramp] of ROUTES) {
      if (!(ctrl & on)) continue;
      let g = this.u16(p + w * 2), s = 0; const d = ctrl & ramp ? this.s16(p + w * 2 + 2) : 0, bus = this.bus[k];
      for (let i = 0; i < 32; i++) { s = clamp(Math.floor(out[i] * g / 32768)); bus[at + i] += s; g = (g + d) & 0xffff; }
      this.w16(p + w * 2, g); this.w16(p + depop * 2, s);
    }
  }
}
