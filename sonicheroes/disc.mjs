// Random-access reader for RVZ disc images. `source.read(offset, length)` and `unzstd` are supplied by the host.
export class Disc {
  constructor(source, unzstd) {
    this.source = source; this.unzstd = unzstd; this.cache = new Map();
    const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength), u64 = (v, o) => Number(v.getBigUint64(o));
    const h = view(source.read(0, 0x48 + 0xdc));
    if (h.getUint32(0) !== 0x52565a01) throw new Error('not an RVZ image');
    const o = 0x48;
    if (h.getUint32(o) !== 1) throw new Error('not a GameCube disc');
    if (h.getUint32(o + 4) !== 5) throw new Error(`unsupported RVZ compression ${h.getUint32(o + 4)}, only zstd (5) is handled`);
    this.size = u64(h, 0x24); this.chunk = h.getUint32(o + 12);
    this.head = source.read(o + 0x10, 0x80); // the first 0x80 bytes of the disc live in the header
    const raw = view(unzstd(source.read(u64(h, o + 0xb8), h.getUint32(o + 0xc0))));
    this.areas = Array.from({ length: h.getUint32(o + 0xb4) }, (_, i) => {
      const start = u64(raw, i * 24), skip = start % 0x8000; // areas start on a sector boundary
      return { start: start - skip, end: start + u64(raw, i * 24 + 8), group: raw.getUint32(i * 24 + 16) };
    });
    this.groups = view(unzstd(source.read(u64(h, o + 0xc8), h.getUint32(o + 0xd0))));
    const boot = this.read(0, 0x440), b = view(boot);
    this.boot = boot; this.bi2 = this.read(0x440, 0x2000); this.dolAt = b.getUint32(0x420);
    this.fst = this.read(b.getUint32(0x424), b.getUint32(0x428));
    const f = view(this.fst), n = f.getUint32(8), dirs = [[n, '']];
    this.files = [];
    for (let i = 1; i < n; i++) {
      while (i >= dirs.at(-1)[0]) dirs.pop();
      let s = n * 12 + (f.getUint32(i * 12) & 0xffffff), name = '';
      for (; this.fst[s]; s++) name += String.fromCharCode(this.fst[s]);
      const path = dirs.at(-1)[1] + name;
      if (this.fst[i * 12]) dirs.push([f.getUint32(i * 12 + 8), path + '/']);
      else this.files.push({ path, offset: f.getUint32(i * 12 + 4), size: f.getUint32(i * 12 + 8) });
    }
  }
  file(path) { const f = this.files.find(f => f.path === path); if (!f) throw new Error(`${path} is not on the disc`); return this.read(f.offset, f.size); }
  fileAt(o) { return this.files.find(f => o >= f.offset && o < f.offset + f.size)?.path; }
  dol() {
    const v = new DataView(this.read(this.dolAt, 0x100).buffer); let end = 0x100;
    for (let i = 0; i < 18; i++) end = Math.max(end, v.getUint32(i * 4) + v.getUint32(0x90 + i * 4));
    return this.read(this.dolAt, end);
  }
  asInput() { return { boot: this.boot, bi2: this.bi2, fst: this.fst, read: (o, n) => this.read(o, n) }; }
  read(offset, length) {
    if (offset < 0 || offset + length > this.size) throw new Error(`disc read past the end: 0x${offset.toString(16)}`);
    const out = new Uint8Array(length);
    for (let p = 0; p < length;) {
      const at = offset + p, a = this.areas.find(a => at >= a.start && at < a.end);
      if (!a) throw new Error(`disc offset 0x${at.toString(16)} is not in the image`);
      const i = Math.floor((at - a.start) / this.chunk), base = a.start + i * this.chunk;
      const g = this.group(a.group + i, Math.min(this.chunk, a.end - base)), part = g.subarray(at - base, at - base + length - p);
      if (!part.length) throw new Error(`short RVZ group ${a.group + i}`);
      out.set(part, p); p += part.length;
    }
    if (offset < 0x80) out.set(this.head.subarray(offset, offset + length));
    return out;
  }
  group(n, size) {
    let g = this.cache.get(n);
    if (g) { this.cache.delete(n); this.cache.set(n, g); return g; }
    const at = this.groups.getUint32(n * 12) * 4, s = this.groups.getUint32(n * 12 + 4), packed = this.groups.getUint32(n * 12 + 8), len = s & 0x7fffffff;
    if (!len) g = new Uint8Array(size);
    else {
      g = this.source.read(at, len);
      if (s >>> 31) g = this.unzstd(g);
      if (packed) g = this.unpack(g.subarray(0, packed), size);
    }
    this.cache.set(n, g);
    if (this.cache.size > 64) this.cache.delete(this.cache.keys().next().value);
    return g;
  }
  // shortcut: generated padding between files reads as zeros, rebuild it from the seed if anything checks it
  unpack(b, size) {
    const out = new Uint8Array(size), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    for (let i = 0, o = 0; i < b.length;) {
      const n = v.getUint32(i), len = n & 0x7fffffff; i += 4;
      if (n >>> 31) i += 68; else { out.set(b.subarray(i, i + len), o); i += len; }
      o += len;
    }
    return out;
  }
}
