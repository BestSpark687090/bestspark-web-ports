// Loads the recompiled DOL and stands in for the CPU: memory, special registers, guest threads and interrupts.
// Every guest thread is its own wasm stack (JS Promise Integration). The game's own SDK scheduler decides who runs.
import { RAM, PAGES, G, NG, MOD, PIPE, recompile } from './recomp.mjs';
import { Hardware } from './hw.mjs';

const EE = 0x8000, POLL = 2000; // back-edges between interrupt checks
const hex = v => '0x' + (v >>> 0).toString(16);

export function boot(wasm, dol, disc, { onHook, onTrace = () => {}, log = () => {}, onSwitch = () => {}, onModule = () => {}, moduleSymbols = () => { throw new Error('no stage module support'); }, trace = false, gpu, card, now = () => performance.now(), sleep = ms => new Promise(r => setTimeout(r, ms)), nap = null }) {
  if (!WebAssembly.Suspending) throw new Error('this engine lacks WebAssembly JS Promise Integration');
  const memory = new WebAssembly.Memory({ initial: PAGES, maximum: PAGES, shared: true }); // the graphics thread reads it too
  const u8 = new Uint8Array(memory.buffer, 0, RAM), pipeBuf = new Uint8Array(memory.buffer, RAM, 65536), dv = new DataView(memory.buffer);
  const off = a => a & 0x3fffffff, spr = new Map();
  const cache = new DataView(new ArrayBuffer(0x4000)); // locked L1 at 0xE0000000
  const t0 = now(), hw = new Hardware({ now, readDisc: disc.read, u8, gpu: gpu?.(u8), card });
  const ticks = () => (now() - t0) * 40500; // time base: bus clock / 4 = 40.5 MHz
  let decAt = Infinity, fail, stats = { interrupts: 0, decrementer: 0, switches: 0, threads: 1 };
  const failed = new Promise((_, r) => { fail = r; });

  // Hand gathered graphics data to the queue, in whole 32-byte blocks as the hardware does.
  const drain = () => { const n = reg(PIPE), k = n & ~31; if (!k) return; pipeBuf.copyWithin(65504, k, n); hw.gp.burst(pipeBuf, k); pipeBuf.copyWithin(0, 65504, 65504 + n - k); set(PIPE, n - k); };
  const slow = (ea, n, v) => {
    ea >>>= 0;
    if (ea >= 0xe0000000 && ea + n <= 0xe0004000) {
      const o = ea - 0xe0000000, k = `Uint${n * 8}`;
      return v === undefined ? cache['get' + k](o) : cache['set' + k](o, v);
    }
    if (ea >>> 16 !== 0xcc00) throw new Error(`bad ${v === undefined ? 'read' : 'write'} at ${hex(ea)}, last indirect call ${hex(reg(G.pc))}`);
    drain();
    if (v !== undefined) { log('w', ea, v); return hw.write(ea, v, n); }
    const r = hw.read(ea, n); log('r', ea, r); return r;
  };

  // --- Threads ---
  const main = { ctx: null, irqs: [], snap: null, wake: null };
  const byCtx = new Map(); // guest OSContext address -> suspended or running thread
  let cur = main;
  const save = () => { const s = new Array(NG); for (let i = 0; i < NG; i++) s[i] = gl[i].value; return s; }, restore = s => { for (let i = 0; i < NG; i++) gl[i].value = s[i]; };
  const fromContext = c => { // registers of a thread that has never run
    const o = off(c), u = i => dv.getInt32(o + i);
    for (let i = 0; i < 32; i++) { set(i, u(i * 4)); set(G.f + i, dv.getFloat64(o + 0x90 + i * 8)); set(G.p + i, 0); }
    for (let i = 0; i < 8; i++) { set(G.cr + i, (u(0x80) >>> (28 - i * 4)) & 15); set(G.gqr + i, u(0x1a4 + i * 4)); }
    set(G.lr, u(0x84)); set(G.ctr, u(0x88)); set(G.ca, (u(0x8c) >>> 29) & 1); set(G.so, u(0x8c) >>> 31);
    set(G.msr, u(0x19c)); set(G.budget, POLL);
    return [u(0x198), u(0x84)];
  };
  const run = (entry, exit) => startP(entry | 0, exit | 0);
  // OSLoadContext. Returns 1 to unwind to the interrupted code, 0 to continue in SelectThread, or a promise while switched out.
  const load = c => {
    drain(); c >>>= 0;
    const o = off(c), top = cur.irqs.at(-1), fresh = created.has(c);
    if (!fresh) {
      dv.setUint16(o + 0x1a2, dv.getUint16(o + 0x1a2) & ~2);
      if (top) { if (top.ctx === c) return 1; if (cur.irqs.some(i => i.ctx === c)) throw new Error('interrupt frames unwound out of order'); }
      if (cur.ctx === c || (cur === main && main.ctx === null && !byCtx.has(c))) { cur.ctx = c; byCtx.set(c, cur); return 0; }
    }
    let next = byCtx.get(c);
    if (fresh) { created.delete(c); next = { ctx: c, irqs: [], snap: null, wake: null }; byCtx.set(c, next); stats.threads++; }
    else if (!next) { if (main.ctx !== null) throw new Error(`switch to unknown context ${hex(c)}`); next = main; main.ctx = c; byCtx.set(c, main); }
    const prev = cur;
    prev.snap = save(); stats.switches++; onSwitch(prev.ctx, c, fresh);
    const back = new Promise(r => { prev.wake = r; });
    cur = next;
    if (fresh) queueMicrotask(() => run(...fromContext(c)).then(() => { throw new Error(`thread ${hex(c)} ran past its exit`); }).catch(fail));
    else next.wake();
    return back.then(() => { restore(prev.snap); return prev.irqs.at(-1)?.ctx === prev.ctx ? 1 : 0; });
  };
  const created = new Set();

  // --- Interrupts ---
  const take = exc => { // what the exception vector stub does, then hand over to the guest handler
    const ctx = dv.getUint32(0xd4), o = off(ctx), w = (i, v) => dv.setInt32(o + i, v);
    cur.irqs.push({ ctx, snap: save() });
    w(0x0c, reg(3)); w(0x10, reg(4)); w(0x14, reg(5));
    dv.setUint16(o + 0x1a2, dv.getUint16(o + 0x1a2) | 2);
    let cr = 0; for (let i = 0; i < 8; i++) cr |= reg(G.cr + i) << (28 - i * 4);
    w(0x80, cr); w(0x84, reg(G.lr)); w(0x88, reg(G.ctr)); w(0x8c, (reg(G.ca) << 29) | (reg(G.so) << 31));
    w(0x198, reg(G.lr)); w(0x19c, reg(G.msr)); // the exact interrupted address is unknown, the caller's is close enough
    set(G.msr, reg(G.msr) & ~EE); set(3, exc); set(4, ctx | 0); set(G.budget, POLL);
    return dv.getInt32(0x3000 + exc * 4);
  };
  let yielded = now();
  const rest = ms => sleep(ms).then(() => { yielded = now(); return irq(); });
  const irq = () => {
    drain(); hw.update();
    const awake = now() - yielded;
    if (awake > 8) return rest(0); // busy scenes never idle: let the host show pictures and read input anyway
    if (!(reg(G.msr) & EE)) { set(G.budget, 50); return 0; }
    if (hw.pending()) { stats.interrupts++; return take(4); }
    if (ticks() >= decAt) { decAt = Infinity; stats.decrementer++; return take(8); }
    if (dv.getUint32(0xe4) !== 0) { set(G.budget, POLL); return 0; }
    // No current thread: SelectThread is spinning until an interrupt readies one. Sleep instead.
    hw.update(true); if (hw.pending()) { stats.interrupts++; return take(4); }
    set(G.budget, 0);
    const at = Math.min(hw.nextEvent(), t0 + decAt / 40500);
    const ms = Math.max(0, at - now());
    if (nap) { nap(Math.min(ms, 8 - awake)); return irq(); } // block in place, without a trip through the event loop
    return rest(ms);
  };

  // --- Stage modules (REL) ---
  // The game loads and relocates them itself; code is translated from guest memory on the first call into it.
  // `seen` keeps where each one was: the game still calls into a stage for a moment after unlinking it, and its code is still in memory.
  let regions = [], seen = []; const free = [];
  const within = (a, s) => s.text && a >= s.addr && a < s.addr + s.size;
  const lookup = a => {
    a >>>= 0;
    let r = regions.find(r => a >= r.lo && a < r.lo + r.slots * 4);
    if (!r) {
      for (let m = dv.getUint32(0x30c8); m && !r; m = dv.getUint32(off(m) + 4)) {
        const o = off(m), info = off(dv.getUint32(o + 0x10)), sections = [];
        for (let i = 0; i < dv.getUint32(o + 0xc); i++) {
          const at = dv.getUint32(info + i * 8), size = dv.getUint32(info + i * 8 + 4), addr = (at & ~1) >>> 0;
          if (at && size) sections.push({ text: !!(at & 1), addr, size });
        }
        if (sections.some(s => within(a, s))) r = translate(dv.getUint32(o), sections);
      }
      const old = !r && seen.find(m => m.sections.some(s => within(a, s))); if (old) r = translate(old.id, old.sections);
      if (!r) throw new Error(`call to ${hex(a)}, which is in neither main.dol nor a loaded module`);
    }
    set(MOD.lo, r.lo | 0); set(MOD.slots, r.slots); set(MOD.base, r.base);
    return r.base + ((a - r.lo) >>> 2);
  };
  const translate = (id, areas) => {
    seen = [{ id, sections: areas }, ...seen.filter(m => !m.sections.some(s => areas.some(x => x.addr < s.addr + s.size && s.addr < x.addr + x.size)))];
    const sections = areas.map(s => ({ ...s, data: u8.slice(off(s.addr), off(s.addr) + s.size) }));
    const t = now(), text = sections.filter(s => s.text);
    if (text.length !== 1) throw new Error(`module ${id} has ${text.length} code sections, expected 1`);
    const { name, functions } = moduleSymbols(id, text[0].data.length, text[0].addr), need = text[0].data.length >>> 2;
    const hole = free.findIndex(f => f.size >= need), slot = hole >= 0 ? free.splice(hole, 1)[0] : { base: x.tab.grow(need), size: need };
    const { wasm, lo, slots, stats: s } = recompile({ sections, functions, tableBase: slot.base, trace });
    new WebAssembly.Instance(new WebAssembly.Module(wasm), { env: x2 });
    const r = { name, lo, slots, ...slot }; regions.push(r);
    onModule({ name, lo, functions: s.functions, bytes: wasm.length, ms: now() - t, unknown: s.unknown });
    return r;
  };
  // OSLink/OSUnlink may rewrite any loaded module, so translate again on next use. Running code keeps its old copy.
  const relink = () => {
    for (const r of regions) { for (let i = 0; i < r.size; i++) x.tab.set(r.base + i, null); free.push({ base: r.base, size: r.size }); }
    regions = []; set(MOD.slots, 0);
  };

  const env = {
    lookup, relink,
    pipe: drain,
    mem: memory,
    r8: a => slow(a, 1), r16: a => slow(a, 2), r32: a => slow(a, 4),
    w8: (a, v) => slow(a, 1, v & 255), w16: (a, v) => slow(a, 2, v & 65535), w32: (a, v) => slow(a, 4, v >>> 0),
    getspr: n => n === 22 ? (decAt === Infinity ? -1 : decAt - ticks()) | 0 : spr.get(n) ?? 0,
    setspr: (n, v) => { if (n === 22) decAt = ticks() + Math.max(0, v); else spr.set(n, n === 923 ? v & ~2 : v); },
    tb: hi => { const t = Math.floor(ticks()); return hi ? Math.floor(t / 2 ** 32) | 0 : t | 0; },
    unk: (pc, w) => { throw new Error(`unsupported instruction ${hex(w)} at ${hex(pc)}`); },
    // rfi as a jump (RealMode, Config24MB): returns the address to call, or 0 to return to the caller.
    rfi: () => { const to = off(spr.get(26)) | 0x80000000, lr = off(reg(G.lr)) | 0x80000000; set(G.msr, spr.get(27)); return to === lr ? 0 : to; },
    load: new WebAssembly.Suspending(load), irq: new WebAssembly.Suspending(irq),
    newctx: c => { c >>>= 0; byCtx.delete(c); created.add(c); if (cur.ctx === c) cur.ctx = 0; }, // OSInitContext: next load starts it
    irqdone: () => { restore(cur.irqs.pop().snap); set(G.budget, 0); },
    hook: a => onHook(a >>> 0, api), trace: a => onTrace(a >>> 0, api),
  };
  const { exports: x } = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env });
  const x2 = { ...x, mem: memory };
  const gl = Array.from({ length: NG + 4 }, (_, i) => x['g' + i]), reg = i => gl[i].value, set = (i, v) => { gl[i].value = v; };
  const startP = WebAssembly.promising(x.start);
  const cstr = a => { let s = ''; for (let o = off(a); u8[o]; o++) s += String.fromCharCode(u8[o]); return s; };
  const api = {
    mem: dv, u8, off, reg, set, cstr, spr, hw, stats, fail,
    run: entry => Promise.race([run(entry, 0), failed]),
  };

  for (const s of dol.sections) u8.set(s.data, off(s.addr));
  // What the boot ROM and apploader leave behind.
  u8.set(disc.boot.subarray(0, 0x20), 0);
  const top = RAM - 0x2000 - ((disc.fst.length + 31) & ~31); // bi2 sits above the FST
  u8.set(disc.fst, top); u8.set(disc.bi2, RAM - 0x2000);
  const w = (a, v) => dv.setUint32(a, v);
  w(0x20, 0x0d15ea5e); w(0x24, 1); w(0x28, RAM); w(0x2c, 3);
  w(0x34, 0x80000000 + top); w(0x38, 0x80000000 + top); w(0x3c, disc.fst.length);
  w(0xec, 0x81800000); w(0xf0, RAM); w(0xf4, 0x80000000 + RAM - 0x2000);
  w(0xf8, 162000000); w(0xfc, 486000000);
  set(G.msr, 0x2032); set(G.budget, POLL);
  return api;
}
