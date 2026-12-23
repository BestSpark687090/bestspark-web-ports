// GameCube texture formats to RGBA8. Textures are stored as small tiles, big-endian.
const TILE = { 0: [8, 8, 32], 1: [8, 4, 32], 2: [8, 4, 32], 3: [4, 4, 32], 4: [4, 4, 32], 5: [4, 4, 32], 6: [4, 4, 64], 8: [8, 8, 32], 9: [8, 4, 32], 10: [4, 4, 32], 14: [8, 8, 32] };
export const textureBytes = (fmt, w, h) => { const t = TILE[fmt]; if (!t) throw new Error(`unknown texture format ${fmt}`); return Math.ceil(w / t[0]) * Math.ceil(h / t[1]) * t[2]; };

const pack = (r, g, b, a) => (r | (g << 8) | (b << 16) | (a << 24)) >>> 0;
const x4 = v => v * 17, x5 = v => (v << 3) | (v >> 2), x6 = v => (v << 2) | (v >> 4), x3 = v => (v << 5) | (v << 2) | (v >> 1);
const rgb565 = v => pack(x5(v >> 11), x6((v >> 5) & 63), x5(v & 31), 255);
const rgb5a3 = v => v & 0x8000 ? pack(x5((v >> 10) & 31), x5((v >> 5) & 31), x5(v & 31), 255) : pack(x4((v >> 8) & 15), x4((v >> 4) & 15), x4(v & 15), x3((v >> 12) & 7));
const ia8 = v => { const i = v & 255; return pack(i, i, i, v >> 8); };
const PALETTE = [ia8, rgb565, rgb5a3];

export function decodeTexture(fmt, w, h, b, p, pal, palFmt) {
  const [tw, th] = TILE[fmt], out = new Uint32Array(w * h), u16 = i => (b[i] << 8) | b[i + 1];
  const put = (x, y, c) => { if (x < w && y < h) out[y * w + x] = c; };
  const look = i => PALETTE[palFmt]((pal[i * 2] << 8) | pal[i * 2 + 1]);
  const lut = fmt === 8 || fmt === 9 ? Uint32Array.from({ length: fmt === 8 ? 16 : 256 }, (_, i) => look(i)) : null;
  for (let ty = 0; ty < h; ty += th) for (let tx = 0; tx < w; tx += tw) {
    if (fmt === 14) {
      for (let s = 0; s < 4; s++, p += 8) {
        const c0 = u16(p), c1 = u16(p + 2), a = rgb565(c0), d = rgb565(c1), ch = (c, s) => (c >>> s) & 255;
        const mix = (m, n, q) => pack(...[0, 8, 16].map(s => Math.floor((ch(a, s) * m + ch(d, s) * n) / q)), 255);
        const c = c0 > c1 ? [a, d, mix(5, 3, 8), mix(3, 5, 8)] : [a, d, mix(1, 1, 2), mix(1, 1, 2) & 0xffffff];
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) put(tx + (s & 1) * 4 + x, ty + (s >> 1) * 4 + y, c[(b[p + 4 + y] >> (6 - x * 2)) & 3]);
      }
      continue;
    }
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const i = y * tw + x; let c, v;
      switch (fmt) {
        case 0: v = x4((b[p + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15); c = pack(v, v, v, v); break;
        case 1: v = b[p + i]; c = pack(v, v, v, v); break;
        case 2: v = x4(b[p + i] & 15); c = pack(v, v, v, x4(b[p + i] >> 4)); break;
        case 3: c = ia8(u16(p + i * 2)); break;
        case 4: c = rgb565(u16(p + i * 2)); break;
        case 5: c = rgb5a3(u16(p + i * 2)); break;
        case 6: c = pack(b[p + i * 2 + 1], b[p + 32 + i * 2], b[p + 33 + i * 2], b[p + i * 2]); break;
        case 8: c = lut[(b[p + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15]; break;
        case 9: c = lut[b[p + i]]; break;
        case 10: c = look(u16(p + i * 2) & 0x3fff); break;
      }
      put(tx + x, ty + y, c);
    }
    p += TILE[fmt][2];
  }
  return new Uint8Array(out.buffer);
}
