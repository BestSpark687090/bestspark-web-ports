// Static recompiler: GameCube PowerPC (DOL) -> WebAssembly. No dependencies.
// Guest registers are wasm globals. Functions where it pays keep them in locals and write them back
// before anything that can look at them: guest calls, returns and interrupt polls.
// shortcut: fmadd is not fused and overflow (OE/SO) is not tracked, revisit if physics drifts

export const RAM = 0x1800000;
export const PAGES = RAM / 65536 + 1; // one page past guest RAM holds the graphics pipe buffer
const I = 0x7f, D = 0x7c, L = 0x7e, V = 0x40;

const uleb = (n, o = []) => { do { let b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b); } while (n); return o; };
const sleb = (n, o = []) => { n |= 0; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && b & 64)) { o.push(b); return o; } o.push(b | 128); } };
const str = s => [...uleb(s.length), ...Buffer_from(s)];
const Buffer_from = s => [...new TextEncoder().encode(s)];
const f64b = v => [...new Uint8Array(new Float64Array([v]).buffer)];

export function parseDol(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), u = i => v.getUint32(i * 4);
  const sections = [];
  for (let i = 0; i < 18; i++) if (u(36 + i)) {
    if (u(i) + u(36 + i) > buf.length) throw new Error(`DOL section ${i} is truncated`);
    sections.push({ text: i < 7, addr: u(18 + i), data: buf.subarray(u(i), u(i) + u(36 + i)) });
  }
  return { sections, bss: u(54), bssSize: u(55), entry: u(56) };
}

// Function list from the decomp's symbols.txt: "name = .text:0x80012C9C; // type:function size:0x188 ..."
export function parseSymbols(text, base = 0) {
  const out = [];
  for (const m of text.matchAll(/^(\S+) = \S+:0x([0-9A-F]+); \/\/ type:function size:0x([0-9A-F]+)/gm))
    out.push({ name: m[1], addr: base + parseInt(m[2], 16), size: parseInt(m[3], 16) });
  // Labels are extra entry points inside functions, such as _savefpr_27. They carry no size.
  for (const m of text.matchAll(/^(\S+) = \.(?:text|init):0x([0-9A-F]+); \/\/ type:label/gm)) out.push({ name: m[1], addr: base + parseInt(m[2], 16), size: 0 });
  return out.sort((a, b) => a.addr - b.addr);
}

// Global indices: r0-31, f0-31 (ps0), p0-31 (ps1), cr0-7, then the specials.
export const G = { r: 0, f: 32, p: 64, cr: 96, lr: 104, ctr: 105, ca: 106, so: 107, msr: 108, fpscr: 109, pc: 110, gqr: 111, budget: 119 };
export const NG = 120; // globals saved per guest thread
export const MOD = { lo: 120, slots: 121, base: 122 }; // most recently used stage module, for fast indirect calls
export const PIPE = 123; // bytes waiting in the graphics pipe buffer
const PIPE_BATCH = 2048; // the host also drains it before any hardware access or interrupt
const ALL = 124;

class Code {
  constructor(nparams = 0, locals = []) { this.b = []; this.locals = locals; this.np = nparams; this.count = 0; this.syncs = 0; }
  o(...x) { for (const v of x) this.b.push(v); return this; }
  c(n) { this.b.push(0x41); sleb(n, this.b); return this; }
  d(v) { return this.o(0x44, ...f64b(v)); }
  gg(i) { this.uses?.add(i); this.count++; const l = this.map?.get(i); this.b.push(l === undefined ? 0x23 : 0x20); uleb(l ?? i, this.b); return this; }
  gs(i) { this.uses?.add(i); this.writes?.add(i); this.count++; const l = this.map?.get(i); this.b.push(l === undefined ? 0x24 : 0x21); uleb(l ?? i, this.b); return this; }
  flush() { this.syncs++; if (this.map) for (const [g, l] of this.map) if (this.dirty.has(g)) { this.lg(l); this.b.push(0x24); uleb(g, this.b); } return this; }
  reload() { if (this.map) for (const [g, l] of this.map) { this.b.push(0x23); uleb(g, this.b); this.ls(l); } return this; }
  lg(i) { this.b.push(0x20); uleb(i, this.b); return this; }
  ls(i) { this.b.push(0x21); uleb(i, this.b); return this; }
  lt(i) { this.b.push(0x22); uleb(i, this.b); return this; }
  call(i) { this.b.push(0x10); uleb(i, this.b); return this; }
  cmp(lt, gt) { // two values on the stack to a condition field
    this.ls(1).ls(6).lg(6).lg(1).o(lt).c(3).o(0x74).lg(6).lg(1).o(gt).c(2).o(0x74, 0x72).lg(6).lg(1).o(0x46).c(1).o(0x74, 0x72); this.b.push(0x23); uleb(G.so, this.b); return this.o(0x72);
  }
  body() {
    const l = [...uleb(this.locals.length)];
    for (const t of this.locals) l.push(1, t);
    const n = l.length + this.b.length + 1;
    return { head: [...uleb(n), ...l], b: this.b };
  }
}

const add = 0x6a, sub = 0x6b, mul = 0x6c, and = 0x71, or = 0x72, xor = 0x73, shl = 0x74, shrS = 0x75, shrU = 0x76, rotl = 0x77, eqz = 0x45;
const fadd = 0xa0, fsub = 0xa1, fmul = 0xa2, fdiv = 0xa3, fneg = 0x9a, fabs = 0x99;
const DEMOTE = 0xb6, PROMOTE = 0xbb;

// With `tableBase` set this makes a side module: it borrows the main module's helpers, registers and
// function table instead of defining them, and its functions land in the table from that slot on.
export function recompile({ sections, functions, hooks = new Set(), loadContext = null, initContext = null, relink = new Set(), memcpy = null, tableBase = null, trace = false }) {
  const side = tableBase !== null, text = sections.filter(s => s.text), stats = { unknown: new Map(), extra: 0 };
  const lo = Math.min(...text.map(s => s.addr)), hi = Math.max(...text.map(s => s.addr + s.data.length));
  const slots = (hi - lo) >>> 2;
  const secOf = a => text.find(s => a >= s.addr && a < s.addr + s.data.length);
  const word = a => { const s = secOf(a), i = a - s.addr, d = s.data; return ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0; };

  // Any aligned data word that points into text may be a jump-table target.
  const dataPtrs = new Set();
  for (const s of sections) if (!s.text) for (let i = 0; i + 3 < s.data.length; i += 4) {
    const w = ((s.data[i] << 24) | (s.data[i + 1] << 16) | (s.data[i + 2] << 8) | s.data[i + 3]) >>> 0;
    if (w >= lo && w < hi && !(w & 3)) dataPtrs.add(w);
  }

  const types = [], typeKeys = new Map();
  const type = (p, r) => { const k = p + '>' + r; if (!typeKeys.has(k)) { typeKeys.set(k, types.length); types.push([0x60, ...uleb(p.length), ...p, ...uleb(r.length), ...r]); } return typeKeys.get(k); };
  const T0 = type([], []);
  const imports = [], F = {};
  const imp = (n, p, r) => { F[n] = imports.length; imports.push([n, type(p, r)]); };
  for (const n of ['r8', 'r16', 'r32', 'getspr', 'tb', 'rfi', 'load']) imp(n, [I], [I]);
  for (const n of ['irq']) imp(n, [], [I]);
  for (const n of ['irqdone', 'relink', 'pipe']) imp(n, [], []);
  for (const n of ['w8', 'w16', 'w32', 'setspr', 'unk']) imp(n, [I, I], []);
  for (const n of ['hook', 'trace', 'newctx']) imp(n, [I], []);
  imp('lookup', [I], [I]);
  const helpers = [];
  const def = (n, p, r, locals, fn) => { if (side) return imp(n, p, r); F[n] = imports.length + helpers.length; const c = new Code(p.length, locals); helpers.push({ t: type(p, r), c }); fn(c); };

  // Writes to 0xCC008000 feed the graphics chip. They are frequent, so gather a batch before calling out.
  const gather = (c, n, store) => {
    c.lg(0).c(-32).o(and).c(0xcc008000).o(0x46, 0x04, V).gg(PIPE).lg(1); store(c);
    c.gg(PIPE).c(n).o(add).gs(PIPE).gg(PIPE).c(PIPE_BATCH).o(0x4f, 0x04, V).call(F.pipe).o(0x0b, 0x0f, 0x0b);
  };
  const pipeAt = [...uleb(RAM)];
  // Memory: RAM mirrors at 0x00000000/0x80000000/0xC0000000 go direct, everything else is MMIO in JS.
  const phys = (c, n) => c.lg(0).c(0x3fffffff).o(and).lt(n).c(RAM - 8).o(0x4d);
  def('bs', [I], [I], [], c => c.lg(0).c(8).o(rotl).c(0x00ff00ff).o(and).lg(0).c(24).o(rotl).c(0xff00ff00).o(and, or));
  def('l8', [I], [I], [I], c => phys(c, 1).o(0x04, I).lg(1).o(0x2d, 0, 0, 0x05).lg(0).call(F.r8).o(0x0b));
  def('l16', [I], [I], [I], c => phys(c, 1).o(0x04, I).lg(1).o(0x2f, 0, 0).call(F.bs).c(16).o(shrU, 0x05).lg(0).call(F.r16).o(0x0b));
  def('l32', [I], [I], [I], c => phys(c, 1).o(0x04, I).lg(1).o(0x28, 0, 0).call(F.bs).o(0x05).lg(0).call(F.r32).o(0x0b));
  def('s8', [I, I], [], [I], c => { phys(c, 2).o(0x04, V).lg(2).lg(1).o(0x3a, 0, 0, 0x05), gather(c, 1, c => c.o(0x3a, 0, ...pipeAt)), c.lg(0).lg(1).call(F.w8).o(0x0b); });
  def('s16', [I, I], [], [I], c => { phys(c, 2).o(0x04, V).lg(2).lg(1).call(F.bs).c(16).o(shrU, 0x3b, 0, 0, 0x05), gather(c, 2, c => c.call(F.bs).c(16).o(shrU, 0x3b, 0, ...pipeAt)), c.lg(0).lg(1).call(F.w16).o(0x0b); });
  def('s32', [I, I], [], [I], c => { phys(c, 2).o(0x04, V).lg(2).lg(1).call(F.bs).o(0x36, 0, 0, 0x05), gather(c, 4, c => c.call(F.bs).o(0x36, 0, ...pipeAt)), c.lg(0).lg(1).call(F.w32).o(0x0b); });
  def('ld', [I], [D], [], c => c.lg(0).call(F.l32).o(0xad, 0x42, 32, 0x86).lg(0).c(4).o(add).call(F.l32).o(0xad, 0x84, 0xbf));
  def('sd', [I, D], [], [L], c => c.lg(1).o(0xbd).ls(2).lg(0).lg(2).o(0x42, 32, 0x88, 0xa7).call(F.s32).lg(0).c(4).o(add).lg(2).o(0xa7).call(F.s32));
  def('lf', [I], [D], [], c => c.lg(0).call(F.l32).o(0xbe, PROMOTE));
  def('sf', [I, D], [], [], c => c.lg(0).lg(1).o(DEMOTE, 0xbc).call(F.s32));
  // Integer helpers.
  const sel = c => c.o(0x1b);
  def('fcmp', [D, D], [I], [], c => { c.c(8).c(4).c(2).c(1).lg(0).lg(1).o(0x61); sel(c); c.lg(0).lg(1).o(0x64); sel(c); c.lg(0).lg(1).o(0x63); sel(c); });
  def('adc', [I, I, I], [I], [L], c => c.lg(0).o(0xad).lg(1).o(0xad, 0x7c).lg(2).o(0xad, 0x7c).lt(3).o(0x42, 32, 0x88, 0xa7).gs(G.ca).lg(3).o(0xa7));
  def('sraw', [I, I], [I], [], c => {
    c.lg(1).c(63).o(and).ls(1);
    c.c(-1).c(1).lg(1).o(shl).c(1).o(sub).lg(1).c(31).o(0x4b); sel(c); // bits shifted out
    c.lg(0).o(and).c(0).o(0x47).lg(0).c(0).o(0x48, and).gs(G.ca);
    c.lg(0).c(31).lg(1).lg(1).c(31).o(0x4b); sel(c); c.o(shrS);
  });
  def('slw', [I, I], [I], [], c => { c.c(0).lg(0).lg(1).o(shl).lg(1).c(32).o(and); sel(c); });
  def('srw', [I, I], [I], [], c => { c.c(0).lg(0).lg(1).o(shrU).lg(1).c(32).o(and); sel(c); });
  def('divw', [I, I], [I], [], c => c.lg(1).o(eqz).lg(0).c(0x80000000).o(0x46).lg(1).c(-1).o(0x46, and, or, 0x04, I).lg(0).c(31).o(shrS, 0x05).lg(0).lg(1).o(0x6d, 0x0b));
  def('divwu', [I, I], [I], [], c => c.lg(1).o(0x04, I).lg(0).lg(1).o(0x6e, 0x05).c(0).o(0x0b));
  // Quantized load/store for paired singles. (ea, type, scale)
  const p2 = c => c.o(0xac, 0x42, 0xff, 7, 0x7c, 0x42, 52, 0x86, 0xbf); // i32 -> 2^i32
  const sx6 = c => c.c(26).o(shl).c(26).o(shrS);
  def('qsz', [I], [I], [], c => { c.c(4).c(2).c(1).lg(0).c(1).o(and); sel(c); c.lg(0).c(4).o(0x49); sel(c); });
  // Types: under 4 float, then bit 0 = 16 bits wide, bit 1 = signed.
  def('ql', [I, I, I], [D], [I], c => {
    c.lg(1).c(4).o(0x49, 0x04, D).lg(0).call(F.lf).o(0x05);
    c.lg(1).c(1).o(and, 0x04, I).lg(0).call(F.l16).lt(3).o(0xc1).lg(3).lg(1).c(2).o(and); sel(c);
    c.o(0x05).lg(0).call(F.l8).lt(3).o(0xc0).lg(3).lg(1).c(2).o(and); sel(c); c.o(0x0b, 0xb7);
    c.c(0).lg(2); sx6(c); c.o(sub); p2(c); c.o(fmul, 0x0b);
  });
  def('qs', [I, D, I, I], [], [], c => {
    const clamp = (u, s) => { c.d(-s - 1).d(0).lg(2).c(2).o(and); sel(c); c.o(0xa5).d(s).d(u).lg(2).c(2).o(and); sel(c); c.o(0xa4, 0xfc, 2); };
    c.lg(2).c(4).o(0x49, 0x04, V).lg(0).lg(1).call(F.sf).o(0x05);
    c.lg(1).lg(3); sx6(c); p2(c); c.o(fmul).ls(1);
    c.lg(2).c(1).o(and, 0x04, V).lg(0).lg(1); clamp(65535, 32767); c.call(F.s16).o(0x05).lg(0).lg(1); clamp(255, 127); c.call(F.s8).o(0x0b, 0x0b);
  });
  // Both halves of a pair at once. q is the quantization register, load half shifted down. Addresses outside RAM take the slow way.
  const v = (...x) => [0xfd, ...x], BSWAP = v(0x0d, 3, 2, 1, 0, 7, 6, 5, 4, 8, 9, 10, 11, 12, 13, 14, 15), V128 = 0x7b;
  const ints = c => c.lg(c.q).c(4).o(and), scale = (c, neg) => { if (neg) c.c(0); c.lg(c.q).c(8).o(shrU); sx6(c); if (neg) c.o(sub); p2(c); };
  const pairSlow = (c, one) => { const ty = () => c.lg(c.q).c(7).o(and), sc = () => c.lg(c.q).c(8).o(shrU).c(63).o(and); one(() => c.lg(0), ty, sc, 0); one(() => { c.lg(0); ty(); c.call(F.qsz).o(add); }, ty, sc, 1); };
  def('ld2', [I, I], [D, D], [I, I, D, D, D, V128], c => { // 2 address 3 raw 4 scale 5,6 results 7 vector
    c.q = 1; phys(c, 2).o(0x04, V);
    ints(c); c.o(eqz, 0x04, V).lg(2).o(...v(0x5d, 0, 0)).lt(7).lg(7).o(...BSWAP, ...v(0x5f)).lt(7).o(...v(0x21, 0)).lg(7).o(...v(0x21, 1), 0x0f, 0x0b);
    scale(c, true); c.ls(4);
    c.lg(1).c(1).o(and, 0x04, V).lg(2).o(0x28, 0, 0).call(F.bs).ls(3);
    c.lg(1).c(2).o(and, 0x04, V).lg(3).c(16).o(shrS, 0xb7).ls(5).lg(3).o(0xc1, 0xb7).ls(6).o(0x05).lg(3).c(16).o(shrU, 0xb7).ls(5).lg(3).c(65535).o(and, 0xb7).ls(6).o(0x0b);
    c.o(0x05).lg(2).o(0x2f, 0, 0).ls(3);
    c.lg(1).c(2).o(and, 0x04, V).lg(3).o(0xc0, 0xb7).ls(5).lg(3).c(8).o(shrU, 0xc0, 0xb7).ls(6).o(0x05).lg(3).c(255).o(and, 0xb7).ls(5).lg(3).c(8).o(shrU, 0xb7).ls(6).o(0x0b, 0x0b);
    c.lg(5).lg(4).o(fmul).lg(6).lg(4).o(fmul, 0x0f, 0x0b);
    pairSlow(c, (ea, ty, sc) => { ea(); ty(); sc(); c.call(F.ql); });
  });
  def('st2', [I, D, D, I], [], [I, V128], c => { // 4 address 5 vector
    c.q = 3; c.lg(1).o(...v(0x14)).lg(2).o(...v(0x22, 1)).ls(5);
    ints(c); c.o(0x04, V).lg(5); scale(c, false); c.o(...v(0x14), ...v(0xf2, 1), ...v(0xfc, 1)).ls(5); // to 32-bit integers, then narrow with saturation
    const narrow = (...x) => c.lg(5).lg(5).o(...v(...x)).ls(5);
    c.lg(3).c(1).o(and, 0x04, V).lg(3).c(2).o(and, 0x04, V); narrow(0x85, 1); c.o(0x05); narrow(0x86, 1); c.o(0x0b).lg(0).lg(5).o(...v(0x1b, 0)).c(16).o(rotl).call(F.s32);
    c.o(0x05); narrow(0x85, 1); c.lg(3).c(2).o(and, 0x04, V); narrow(0x65); c.o(0x05); narrow(0x66); c.o(0x0b).lg(0).lg(5).o(...v(0x19, 0)).call(F.bs).c(16).o(shrU).call(F.s16).o(0x0b, 0x0f, 0x0b);
    phys(c, 4).o(0x04, V).lg(4).lg(5).o(...v(0x5e)).lt(5).lg(5).o(...BSWAP, ...v(0x5b, 0, 0, 0), 0x0f, 0x0b);
    pairSlow(c, (ea, ty, sc, k) => { ea(); c.lg(1 + k); ty(); sc(); c.call(F.qs); });
  });
  def('icall', [I], [], [I], c => {
    const ci = () => c.o(0x11, ...uleb(T0), 0);
    c.lg(0).gs(G.pc).lg(0).c(lo).o(sub).c(2).o(shrU).lt(1).c(slots).o(0x49, 0x04, V).lg(1); ci();
    c.o(0x05).lg(0).gg(MOD.lo).o(sub).c(2).o(shrU).lt(1).gg(MOD.slots).o(0x49, 0x04, V).lg(1).gg(MOD.base).o(add); ci();
    c.o(0x05).lg(0).call(F.lookup); ci(); c.o(0x0b, 0x0b);
  });

  // Interrupts are taken at loop back-edges: irq() returns the guest handler to run, or 0.
  // Handlers leave through OSLoadContext, which throws tag 0 to unwind to here.
  def('poll', [], [], [I], c => {
    c.call(F.irq).lt(0).o(0x04, V, 0x02, V, 0x1f, V, 1, 0, 0, 0).lg(0).call(F.icall).o(0x0b, 0x0b).call(F.irqdone).o(0x0b);
  });
  // Runs a guest thread: its entry point, then the exit routine its context returns to.
  def('start', [I, I], [], [], c => c.lg(0).call(F.icall).lg(1).o(0x04, V).lg(1).call(F.icall).o(0x0b));

  // Function set: symbols first, then any branch target that is not a known start.
  const fns = [], at = new Map(), base = imports.length + helpers.length;
  const addFn = (addr, end, name) => { at.set(addr, base + fns.length); fns.push({ addr, end, name }); };
  for (const f of functions) if (f.size && secOf(f.addr) && !at.has(f.addr)) addFn(f.addr, f.addr + f.size, f.name);
  const known = fns.slice().sort((a, b) => a.addr - b.addr);
  const target = a => {
    if (at.has(a)) return at.get(a);
    if (!secOf(a)) return null;
    let l = 0, h = known.length;
    while (l < h) { const m = (l + h) >> 1; known[m].addr <= a ? l = m + 1 : h = m; }
    const p = known[l - 1], n = known[l];
    addFn(a, p && a < p.end ? p.end : Math.min(n ? n.addr : hi, secOf(a).addr + secOf(a).data.length), `sub_${a.toString(16)}`);
    stats.extra++;
    return at.get(a);
  };

  for (const f of functions) if (!f.size) target(f.addr); // labels

  // First pass with globals counts register traffic; a second pass uses locals if that is less work.
  const compile = f => {
    const c = emit(f, null); if (!c.uses) return c;
    const regs = [...c.uses].filter(i => i < G.ca), dirty = new Set([...c.writes].filter(i => i < G.ca)); // carry and overflow are touched by helpers
    return regs.length + c.syncs * dirty.size + c.calls * regs.length < c.count && !c.rfi ? emit(f, { regs, dirty }) : c;
  };
  const emit = (f, plan) => {
    const c = new Code(0, [I, I, D, D, D, D, I, ...(plan?.regs ?? []).map(i => i >= 32 && i < 96 ? D : I)]); // 0:block index 1:ea 2-5:float temps 6:int temp, then registers
    if (trace) c.c(f.addr).call(F.trace);
    if (relink.has(f.addr)) c.call(F.relink);
    if (f.addr === initContext) c.gg(3).call(F.newctx);
    if (f.addr === memcpy) { // bulk copy when both ends are in RAM, otherwise run the original
      const ph = r => c.gg(r).c(0x3fffffff).o(and), fits = r => { c.gg(5).c(RAM).o(0x4d); ph(r); c.c(RAM).gg(5).o(sub, 0x4d, and); };
      fits(3); fits(4); c.o(and, 0x04, V); ph(3); ph(4); c.gg(5).o(0xfc, 10, 0, 0, 0x0f, 0x0b);
    }
    if (f.addr === loadContext) return c.gg(3).call(F.load).o(0x04, V, 0x08, 0, 0x0b);
    if (hooks.has(f.addr)) return c.c(f.addr).call(F.hook);
    c.count = 0; c.calls = 0; c.uses = new Set(); c.writes = new Set();
    if (plan) { c.map = new Map(plan.regs.map((g, i) => [g, 7 + i])); c.dirty = plan.dirty; c.reload(); }
    const n = (f.end - f.addr) >> 2, lead = new Set([f.addr]), ins = [];
    let bctr = false;
    for (let i = 0; i < n; i++) {
      const pc = f.addr + i * 4, w = word(pc), op = w >>> 26; ins.push(w);
      let t = null;
      if (op === 18 && !(w & 1)) t = ((w & 2 ? 0 : pc) + ((w & 0x3fffffc) << 6 >> 6)) >>> 0;
      else if (op === 16 && !(w & 1)) t = ((w & 2 ? 0 : pc) + ((w & 0xfffc) << 16 >> 16)) >>> 0;
      if (t !== null && t >= f.addr && t < f.end) { lead.add(t); if (t <= pc) c.loop = true; }
      if (op === 19 && ((w >>> 1) & 1023) === 528 && !(w & 1)) bctr = true;
    }
    if (bctr) for (let a = f.addr; a < f.end; a += 4) if (dataPtrs.has(a)) lead.add(a);
    const leads = [...lead].sort((a, b) => a - b), idx = new Map(leads.map((a, i) => [a, i])), nb = leads.length;
    c.o(0x03, V);
    for (let i = 0; i < nb; i++) c.o(0x02, V);
    c.lg(0).o(0x0e, ...uleb(nb - 1)); for (let i = 0; i < nb; i++) uleb(i, c.b);
    let bi = -1, dead = false;
    const jump = (t, nest) => { // branch without link
      const k = idx.get(t);
      if (k === undefined) { const x = target(t); c.flush(); if (x === null) c.c(t).call(F.icall); else c.call(x); c.o(0x0f); }
      else if (k > bi) c.o(0x0c, ...uleb(k - bi - 1 + nest));
      else c.gg(G.budget).c(1).o(sub).gs(G.budget).gg(G.budget).c(0).o(0x48, 0x04, V).flush().call(F.poll).o(0x0b).c(k).ls(0).o(0x0c, ...uleb(nb - 1 - bi + nest));
    };
    for (let i = 0; i < n; i++) {
      const pc = f.addr + i * 4;
      if (idx.has(pc)) { c.o(0x0b); bi++; }
      insn(c, ins[i], pc, { jump, idx, bctr, loop: nest => nb - 1 - bi + nest });
    }
    // Fell off the end: continue in whatever follows.
    const last = ins[n - 1];
    const ends = last === 0x4e800020 || (last >>> 26 === 18 && !(last & 1)) || last === 0x4e800420 || last === 0x4c000064;
    if (!ends && secOf(f.end)) { const x = target(f.end); c.flush().call(x); }
    return c.o(0x0f, 0x0b);
  };

  const insn = (c, w, pc, ctx) => {
    const op = w >>> 26, d = (w >>> 21) & 31, a = (w >>> 16) & 31, b = (w >>> 11) & 31, C = (w >>> 6) & 31, rc = w & 1;
    const si = (w << 16) >> 16, ui = w & 0xffff, x10 = (w >>> 1) & 1023, x5 = (w >>> 1) & 31;
    const r = i => c.gg(i), wr = i => c.gs(i), a0 = () => a ? r(a) : c.c(0);
    const cr0 = i => { if (rc) c.gg(i).c(0).cmp(0x48, 0x4a).gs(G.cr); };
    const bit = n => c.gg(G.cr + (n >> 2)).c(3 - (n & 3)).o(shrU).c(1).o(and);
    const unk = () => { if (!c.map) stats.unknown.set(`${op}/${x10}`, (stats.unknown.get(`${op}/${x10}`) || 0) + 1); c.c(pc).c(w).call(F.unk); };
    const mask = (mb, me) => { const m = (0xffffffff >>> mb) & (me === 31 ? -1 : ~(0xffffffff >>> (me + 1))); const n = (0xffffffff >>> mb) | ~(0xffffffff >>> (me + 1)); return mb <= me ? m : n; };
    const ps0 = i => c.gg(G.f + i), ps1 = i => c.gg(G.p + i);
    const single = () => c.o(DEMOTE, PROMOTE);
    const setS = () => c.lt(2).gs(G.f + d).lg(2).gs(G.p + d);
    const cond = () => { // leaves i32 condition; returns false when always taken
      const bo = d, parts = [];
      if (!(bo & 4)) { c.gg(G.ctr).c(1).o(sub).gs(G.ctr); parts.push(() => { c.gg(G.ctr); if (bo & 2) c.o(eqz); else c.c(0).o(0x47); }); }
      if (!(bo & 16)) parts.push(() => { bit(a); if (!(bo & 8)) c.o(eqz); });
      parts.forEach((p, i) => { p(); if (i) c.o(and); });
      return parts.length > 0;
    };
    // Loads and stores share one shape: ea into local 1, optional update of rA.
    const mem = (ea, k, upd) => {
      ea(); c.ls(1);
      if (c.loop && k !== 'lfd' && k !== 'stfd') { inline(k); if (upd) c.lg(1).gs(a); return; }
      switch (k) {
        case 'lwz': c.lg(1).call(F.l32).gs(d); break;
        case 'lbz': c.lg(1).call(F.l8).gs(d); break;
        case 'lhz': c.lg(1).call(F.l16).gs(d); break;
        case 'lha': c.lg(1).call(F.l16).o(0xc1).gs(d); break;
        case 'stw': c.lg(1).gg(d).call(F.s32); break;
        case 'stb': c.lg(1).gg(d).call(F.s8); break;
        case 'sth': c.lg(1).gg(d).call(F.s16); break;
        case 'lfs': c.lg(1).call(F.lf); setS(); break;
        case 'lfd': c.lg(1).call(F.ld).gs(G.f + d); break;
        case 'stfs': c.lg(1); ps0(d).call(F.sf); break;
        case 'stfd': c.lg(1); ps0(d).call(F.sd); break;
      }
      if (upd) c.lg(1).gs(a);
    };
    // Inside loops the RAM case is spelled out in place.
    const inline = k => {
      const store = k[0] === 's', size = k.includes('w') || k.endsWith('fs') ? 32 : k[1] === 'b' || k === 'stb' ? 8 : 16, swap = () => size === 8 ? c : c.ls(6).lg(6).c(8).o(rotl).c(0x00ff00ff).o(and).lg(6).c(24).o(rotl).c(0xff00ff00).o(and, or);
      const value = () => { if (k === 'stfs') ps0(d).o(DEMOTE, 0xbc); else c.gg(d); };
      c.lg(1).c(0x3fffffff).o(and).c(RAM - 8).o(0x4d);
      const at = () => c.lg(1).c(0x3fffffff).o(and);
      if (store) {
        c.o(0x04, V); at(); value(); swap(); if (size === 16) c.c(16).o(shrU); c.o({ 8: 0x3a, 16: 0x3b, 32: 0x36 }[size], 0, 0, 0x05).lg(1); value(); c.call(F['s' + size]).o(0x0b); return;
      }
      c.o(0x04, I); at(); c.o({ 8: 0x2d, 16: 0x2f, 32: 0x28 }[size], 0, 0); swap(); if (size === 16) c.c(16).o(shrU); c.o(0x05).lg(1).call(F['r' + size]).o(0x0b);
      if (k === 'lha') c.o(0xc1);
      if (k === 'lfs') { c.o(0xbe, PROMOTE); setS(); } else c.gs(d);
    };
    const eaD = () => { a0(); if (si) c.c(si).o(add); }, eaX = () => { a0(); r(b).o(add); };
    const psq = (ea, i, one, store, upd) => {
      ea(); c.ls(1);
      const g = G.gqr + i, sh = store ? 0 : 16;
      const ty = () => c.gg(g).c(sh).o(shrU).c(7).o(and), sc = () => c.gg(g).c(sh + 8).o(shrU).c(63).o(and);
      if (one) { c.lg(1); if (store) { ps0(d); ty(); sc().call(F.qs); } else { ty(); sc().call(F.ql).gs(G.f + d).d(1).gs(G.p + d); } }
      else if (store) { c.lg(1); ps0(d); ps1(d).gg(g).call(F.st2); }
      else c.lg(1).gg(g).c(16).o(shrU).call(F.ld2).gs(G.p + d).gs(G.f + d);
      if (upd) c.lg(1).gs(a);
    };
    const D_OPS = { 32: 'lwz', 34: 'lbz', 40: 'lhz', 42: 'lha', 36: 'stw', 38: 'stb', 44: 'sth', 48: 'lfs', 50: 'lfd', 52: 'stfs', 54: 'stfd' };
    if (op >= 32 && op <= 55 && op !== 46 && op !== 47) return mem(eaD, D_OPS[op & ~1], op & 1);
    switch (op) {
      case 7: r(a).c(si).o(mul); return wr(d);
      case 8: r(a).c(-1).o(xor).c(si).c(1).call(F.adc); return wr(d);
      case 10: r(a).c(ui).cmp(0x49, 0x4b); return wr(G.cr + (d >> 2));
      case 11: r(a).c(si).cmp(0x48, 0x4a); return wr(G.cr + (d >> 2));
      case 12: case 13: r(a).c(si).c(0).call(F.adc); wr(d); if (op === 13) c.gg(d).c(0).cmp(0x48, 0x4a).gs(G.cr); return;
      case 14: eaD(); return wr(d);
      case 15: a0(); c.c(si << 16).o(add); return wr(d);
      case 17: return; // sc: only used to flush caches
      case 24: if (w === 0x60000000) return; r(d).c(ui).o(or); return wr(a);
      case 25: r(d).c(ui << 16).o(or); return wr(a);
      case 26: r(d).c(ui).o(xor); return wr(a);
      case 27: r(d).c(ui << 16).o(xor); return wr(a);
      case 28: case 29: r(d).c(op === 28 ? ui : ui << 16).o(and); wr(a); return c.gg(a).c(0).cmp(0x48, 0x4a).gs(G.cr);
      case 20: { const m = mask(C, x5); r(d).c(b).o(rotl).c(m).o(and); r(a).c(~m).o(and, or); wr(a); return cr0(a); }
      case 21: r(d); if (b) c.c(b).o(rotl); c.c(mask(C, x5)).o(and); wr(a); return cr0(a);
      case 23: r(d); r(b).o(rotl).c(mask(C, x5)).o(and); wr(a); return cr0(a);
      case 46: eaD(); c.ls(1); for (let i = d; i < 32; i++) c.lg(1).c((i - d) * 4).o(add).call(F.l32).gs(i); return;
      case 47: eaD(); c.ls(1); for (let i = d; i < 32; i++) c.lg(1).c((i - d) * 4).o(add).gg(i).call(F.s32); return;
      case 56: case 57: case 60: case 61: { const o = (w << 20) >> 20; return psq(() => a0().c(o).o(add), (w >>> 12) & 7, (w >>> 15) & 1, op >= 60, op & 1); }
      case 18: {
        const t = ((w & 2 ? 0 : pc) + ((w & 0x3fffffc) << 6 >> 6)) >>> 0;
        if (!rc) return ctx.jump(t, 0);
        c.c(pc + 4).gs(G.lr); const x = target(t); c.flush(); c.calls++; if (x === null) c.c(t).call(F.icall); else c.call(x); return c.reload();
      }
      case 16: {
        const t = ((w & 2 ? 0 : pc) + ((w & 0xfffc) << 16 >> 16)) >>> 0;
        const has = cond(); if (has) c.o(0x04, V);
        if (rc) { c.calls++; c.c(pc + 4).gs(G.lr).flush().call(target(t)).reload(); } else ctx.jump(t, has ? 1 : 0);
        if (has) c.o(0x0b); return;
      }
      case 19: {
        const y = x10;
        if (y === 16 || y === 528) {
          const has = cond(); if (has) c.o(0x04, V);
          if (rc) { c.calls++; c.gg(y === 16 ? G.lr : G.ctr).c(pc + 4).gs(G.lr).flush().call(F.icall).reload(); }
          else if (y === 16) c.flush().o(0x0f);
          else {
            for (const [t, k] of ctx.idx) if (ctx.bctr && dataPtrs.has(t)) c.gg(G.ctr).c(t).o(0x46, 0x04, V).c(k).ls(0).o(0x0c, ...uleb(ctx.loop(has ? 2 : 1)), 0x0b);
            c.flush().gg(G.ctr).call(F.icall).o(0x0f);
          }
          if (has) c.o(0x0b); return;
        }
        if (y === 150) return;
        if (y === 50) c.rfi = true;
        if (y === 50) return c.c(pc).call(F.rfi).lt(1).o(0x04, V).lg(1).call(F.icall).o(0x0b, 0x0f);
        if (y === 0) return c.gg(G.cr + (a >> 2)).gs(G.cr + (d >> 2));
        const f = { 257: [and], 129: [and, 'b'], 289: [xor, 'n'], 225: [and, 'n'], 33: [or, 'n'], 449: [or], 417: [or, 'b'], 193: [xor] }[y];
        if (!f) return unk();
        bit(a); bit(b); if (f[1] === 'b') c.o(eqz); c.o(f[0]); if (f[1] === 'n') c.o(eqz);
        const s = 3 - (d & 3), g = G.cr + (d >> 2);
        return c.c(s).o(shl).gg(g).c(15 & ~(1 << s)).o(and, or).gs(g);
      }
      case 31: {
        const x9 = x10 & 511;
        const X = { 23: 'lwz', 55: 'lwz', 87: 'lbz', 119: 'lbz', 279: 'lhz', 311: 'lhz', 343: 'lha', 375: 'lha', 151: 'stw', 183: 'stw', 215: 'stb', 247: 'stb', 407: 'sth', 439: 'sth', 535: 'lfs', 567: 'lfs', 599: 'lfd', 631: 'lfd', 663: 'stfs', 695: 'stfs', 727: 'stfd', 759: 'stfd', 20: 'lwz' };
        if (X[x10]) return mem(eaX, X[x10], x10 !== 20 && x10 & 32);
        const A = { 28: [and], 60: [and, 'c'], 444: [or], 412: [or, 'c'], 316: [xor], 476: [and, 'n'], 124: [or, 'n'], 284: [xor, 'n'] }[x10];
        if (A) { r(d); r(b); if (A[1] === 'c') c.c(-1).o(xor); c.o(A[0]); if (A[1] === 'n') c.c(-1).o(xor); wr(a); return cr0(a); }
        const not = i => r(i).c(-1).o(xor);
        switch (x10) {
          case 0: r(a); r(b).cmp(0x48, 0x4a); return wr(G.cr + (d >> 2));
          case 32: r(a); r(b).cmp(0x49, 0x4b); return wr(G.cr + (d >> 2));
          case 24: r(d); r(b).call(F.slw); wr(a); return cr0(a);
          case 536: r(d); r(b).call(F.srw); wr(a); return cr0(a);
          case 792: r(d); r(b).call(F.sraw); wr(a); return cr0(a);
          case 824: r(d).c(b).call(F.sraw); wr(a); return cr0(a);
          case 26: r(d).o(0x67); wr(a); return cr0(a);
          case 922: r(d).o(0xc1); wr(a); return cr0(a);
          case 954: r(d).o(0xc0); wr(a); return cr0(a);
          case 19: for (let i = 0; i < 8; i++) { c.gg(G.cr + i).c(28 - i * 4).o(shl); if (i) c.o(or); } return wr(d);
          case 144: for (let i = 0; i < 8; i++) if ((w >>> 12) & (128 >> i)) r(d).c(28 - i * 4).o(shrU).c(15).o(and).gs(G.cr + i); return;
          case 83: c.gg(G.msr); return wr(d);
          case 146: r(d); return wr(G.msr);
          case 339: case 371: {
            const s = a | (b << 5);
            if (s === 8) c.gg(G.lr); else if (s === 9) c.gg(G.ctr);
            else if (s === 1) c.gg(G.ca).c(29).o(shl).gg(G.so).c(31).o(shl, or);
            else if (s >= 912 && s < 920) c.gg(G.gqr + s - 912);
            else if (s === 268 || s === 269) c.c(s - 268).call(F.tb);
            else c.c(s).call(F.getspr);
            return wr(d);
          }
          case 467: {
            const s = a | (b << 5);
            if (s === 8) return r(d).gs(G.lr); if (s === 9) return r(d).gs(G.ctr);
            if (s === 1) return r(d).c(29).o(shrU).c(1).o(and).gs(G.ca), r(d).c(31).o(shrU).gs(G.so);
            if (s >= 912 && s < 920) return r(d).gs(G.gqr + s - 912);
            c.c(s); return r(d).call(F.setspr);
          }
          case 512: c.gg(G.so).c(3).o(shl).gg(G.ca).c(1).o(shl, or).gs(G.cr + (d >> 2)); return c.c(0).gs(G.so).c(0).gs(G.ca);
          case 595: case 659: c.c(0); return wr(d);
          case 210: case 242: case 306: case 566: return;
          case 54: case 86: case 246: case 278: case 470: case 598: case 854: case 982: return;
          case 1014: eaX(); c.c(-32).o(and).ls(1); for (let i = 0; i < 32; i += 4) c.lg(1).c(i).o(add).c(0).call(F.s32); return;
          case 150: eaX(); c.ls(1).lg(1); r(d).call(F.s32); return c.c(2).gs(G.cr);
          case 534: eaX(); c.call(F.l32).call(F.bs); return wr(d);
          case 662: eaX(); r(d).call(F.bs); return c.call(F.s32);
          case 790: eaX(); c.call(F.l16).call(F.bs).c(16).o(shrU); return wr(d);
          case 918: eaX(); r(d).call(F.bs).c(16).o(shrU); return c.call(F.s16);
          case 983: eaX(); ps0(d).o(0xbd, 0xa7); return c.call(F.s32);
          case 597: case 725: {
            const n = b || 32; a0(); c.ls(1);
            for (let i = 0; i < n; i++) {
              const g = (d + (i >> 2)) & 31, s = 24 - (i & 3) * 8;
              if (x10 === 597) { if (!(i & 3)) c.c(0).gs(g); c.gg(g).lg(1).c(i).o(add).call(F.l8).c(s).o(shl, or).gs(g); }
              else c.lg(1).c(i).o(add).gg(g).c(s).o(shrU).call(F.s8);
            } return;
          }
        }
        switch (x9) {
          case 266: r(a); r(b).o(add); break;
          case 40: r(b); r(a).o(sub); break;
          case 10: r(a); r(b).c(0).call(F.adc); break;
          case 8: not(a); r(b).c(1).call(F.adc); break;
          case 138: r(a); r(b).gg(G.ca).call(F.adc); break;
          case 136: not(a); r(b).gg(G.ca).call(F.adc); break;
          case 202: r(a).c(0).gg(G.ca).call(F.adc); break;
          case 200: not(a).c(0).gg(G.ca).call(F.adc); break;
          case 234: r(a).c(-1).gg(G.ca).call(F.adc); break;
          case 232: not(a).c(-1).gg(G.ca).call(F.adc); break;
          case 104: c.c(0); r(a).o(sub); break;
          case 235: r(a); r(b).o(mul); break;
          case 75: r(a).o(0xac); r(b).o(0xac, 0x7e, 0x42, 32, 0x87, 0xa7); break;
          case 11: r(a).o(0xad); r(b).o(0xad, 0x7e, 0x42, 32, 0x88, 0xa7); break;
          case 491: r(a); r(b).call(F.divw); break;
          case 459: r(a); r(b).call(F.divwu); break;
          default: return unk();
        }
        wr(d); return cr0(d);
      }
      case 59: case 63: {
        const s = op === 59, fin = () => { if (s) { single(); setS(); } else c.gs(G.f + d); };
        const arith = { 18: () => { ps0(a); ps0(b).o(fdiv); }, 20: () => { ps0(a); ps0(b).o(fsub); }, 21: () => { ps0(a); ps0(b).o(fadd); }, 25: () => { ps0(a); ps0(C).o(fmul); },
          28: () => { ps0(a); ps0(C).o(fmul); ps0(b).o(fsub); }, 29: () => { ps0(a); ps0(C).o(fmul); ps0(b).o(fadd); }, 30: () => { ps0(a); ps0(C).o(fmul); ps0(b).o(fsub, fneg); }, 31: () => { ps0(a); ps0(C).o(fmul); ps0(b).o(fadd, fneg); },
          24: () => { c.d(1); ps0(b).o(fdiv); }, 26: () => { c.d(1); ps0(b).o(0x9f, fdiv); }, 23: () => { ps0(C); ps0(b); ps0(a).d(0).o(0x66, 0x1b); } }[x5];
        if (arith && !(op === 63 && [12, 0, 14, 15].includes(x5))) { arith(); return fin(); }
        if (s) return unk();
        switch (x10) {
          case 0: case 32: ps0(a); ps0(b).call(F.fcmp); return wr(G.cr + (d >> 2));
          case 12: ps0(b); single(); return setS();
          case 14: ps0(b).o(0x9e, 0xfc, 2, 0xad, 0xbf); return c.gs(G.f + d);
          case 15: ps0(b).o(0xfc, 2, 0xad, 0xbf); return c.gs(G.f + d);
          case 40: ps0(b).o(fneg); return c.gs(G.f + d);
          case 72: ps0(b); return c.gs(G.f + d);
          case 136: ps0(b).o(fabs, fneg); return c.gs(G.f + d);
          case 264: ps0(b).o(fabs); return c.gs(G.f + d);
          case 583: c.gg(G.fpscr).o(0xad, 0xbf); return c.gs(G.f + d);
          case 711: ps0(b).o(0xbd, 0xa7); return wr(G.fpscr);
          case 38: case 70: case 134: return; // mtfsb1/mtfsb0/mtfsfi: rounding mode stays at nearest
        }
        return unk();
      }
      case 4: {
        const x6 = (w >>> 1) & 63;
        if (x6 === 6 || x6 === 7 || x6 === 38 || x6 === 39) return psq(eaX, (w >>> 7) & 7, (w >>> 10) & 1, x6 & 1, x6 & 32);
        const two = (f, g, s = true) => { f(); if (s) single(); c.ls(2); g(); if (s) single(); c.ls(3).lg(2).gs(G.f + d).lg(3).gs(G.p + d); };
        const both = (f, s) => two(() => f(ps0), () => f(ps1), s);
        const M = (P, x, o, n) => { P(a); x(); c.o(fmul); P(b).o(o); if (n) c.o(fneg); };
        switch (x5) {
          case 18: return both(P => { P(a); P(b).o(fdiv); });
          case 20: return both(P => { P(a); P(b).o(fsub); });
          case 21: return both(P => { P(a); P(b).o(fadd); });
          case 23: return both(P => { P(C); P(b); P(a).d(0).o(0x66, 0x1b); }, false);
          case 24: return both(P => { c.d(1); P(b).o(fdiv); });
          case 26: return both(P => { c.d(1); P(b).o(0x9f, fdiv); });
          case 25: return both(P => { P(a); P(C).o(fmul); });
          case 12: return both(P => { P(a); ps0(C).o(fmul); });
          case 13: return both(P => { P(a); ps1(C).o(fmul); });
          case 14: return both(P => M(P, () => ps0(C), fadd));
          case 15: return both(P => M(P, () => ps1(C), fadd));
          case 28: return both(P => M(P, () => P(C), fsub));
          case 29: return both(P => M(P, () => P(C), fadd));
          case 30: return both(P => M(P, () => P(C), fsub, 1));
          case 31: return both(P => M(P, () => P(C), fadd, 1));
          case 10: return two(() => { ps0(a); ps1(b).o(fadd); }, () => ps1(C));
          case 11: return two(() => ps0(C), () => { ps0(a); ps1(b).o(fadd); });
        }
        switch (x10) {
          case 0: case 32: ps0(a); ps0(b).call(F.fcmp); return wr(G.cr + (d >> 2));
          case 64: case 96: ps1(a); ps1(b).call(F.fcmp); return wr(G.cr + (d >> 2));
          case 40: return both(P => P(b).o(fneg), false);
          case 72: return both(P => P(b), false);
          case 136: return both(P => P(b).o(fabs, fneg), false);
          case 264: return both(P => P(b).o(fabs), false);
          case 528: return two(() => ps0(a), () => ps0(b), false);
          case 560: return two(() => ps0(a), () => ps1(b), false);
          case 592: return two(() => ps1(a), () => ps0(b), false);
          case 624: return two(() => ps1(a), () => ps1(b), false);
          case 1014: eaX(); c.c(-32).o(and).ls(1); for (let i = 0; i < 32; i += 4) c.lg(1).c(i).o(add).c(0).call(F.s32); return;
        }
        return unk();
      }
    }
    return unk();
  };

  const bodies = [];
  for (const h of helpers) bodies.push(h.c.body());
  for (let i = 0; i < fns.length; i++) bodies.push(compile(fns[i]).body()); // fns grows while compiling

  // Assemble the module.
  const parts = [], sec = (id, chunks) => { const n = chunks.reduce((s, x) => s + x.length, 0); parts.push([id, ...uleb(n)], ...chunks); };
  const vec = list => [uleb(list.length), ...list];
  sec(1, vec(types));
  const gt = i => i >= 32 && i < 96 ? D : I, env = (n, ...d) => [...str('env'), ...str(n), ...d];
  const gs = Array.from({ length: ALL }, (_, i) => i);
  sec(2, vec([...imports.map(([n, t]) => env(n, 0, ...uleb(t))), env('mem', 2, 3, ...uleb(PAGES), ...uleb(PAGES)),
    ...(side ? [env('tab', 1, 0x70, 0, 0), ...gs.map(i => env('g' + i, 3, gt(i), 1))] : [])]));
  sec(3, vec([...helpers.map(h => uleb(h.t)), ...fns.map(() => uleb(T0))]));
  if (!side) {
    sec(4, [[1, 0x70, 0, ...uleb(slots)]]);
    sec(13, [[1, 0, ...uleb(T0)]]);
    sec(6, vec(gs.map(i => gt(i) === D ? [D, 1, 0x44, 0, 0, 0, 0, 0, 0, 0, 0, 0x0b] : [I, 1, 0x41, 0, 0x0b])));
    sec(7, vec([[...str('tab'), 1, 0], ...gs.map(i => [...str('g' + i), 3, ...uleb(i)]), ...Object.entries(F).map(([n, i]) => [...str(n), 0, ...uleb(i)])]));
  }
  sec(9, vec(fns.map((f, i) => [0, 0x41, ...sleb((side ? tableBase : 0) + ((f.addr - lo) >>> 2)), 0x0b, 1, ...uleb(base + i)])));
  sec(10, [uleb(bodies.length), ...bodies.flatMap(b => [b.head, b.b, [0x0b]])]);
  { // function names, for profiles and stack traces
    const names = [...Object.entries(F).filter(([, i]) => i >= imports.length).map(([n, i]) => [i, n]), ...fns.map((f, i) => [base + i, f.name])];
    const map = names.map(([i, n]) => [...uleb(i), ...str(n)]), size = map.reduce((t, x) => t + x.length, 0) + uleb(names.length).length;
    sec(0, [str('name'), [1, ...uleb(size)], uleb(names.length), ...map]);
  }
  const all = [[0, 0x61, 0x73, 0x6d, 1, 0, 0, 0], ...parts], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let o = 0; for (const x of all) { out.set(x, o); o += x.length; }
  return { wasm: out, lo, slots, stats: { ...stats, functions: fns.length } };
}
