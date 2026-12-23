// Pieces shared by the browser worker and the Node tools.
import { parseSymbols, recompile } from './recomp.mjs';

export function translateDol({ sections }, symbols, trace = false) {
  const addr = n => { const s = symbols.find(s => s.name === n); if (!s) throw new Error(`symbol ${n} not found`); return s.addr; };
  return recompile({ sections, functions: symbols, hooks: new Set(['OSReport', 'OSPanic'].map(addr)), loadContext: addr('OSLoadContext'), initContext: addr('OSInitContext'), relink: new Set(['OSLink', 'OSUnlink'].map(addr)), memcpy: addr('memcpy'), trace });
}

// Finds the function list for a loaded stage module. stage00D and stage01D share an id, so the code size tells them apart.
export function moduleFinder(disc, symbolText) {
  const rels = disc.files.filter(f => /^[^/]*\.rel$/.test(f.path)).map(f => {
    const h = new DataView(disc.read(f.offset, 0x40).buffer), n = h.getUint32(0xc), t = new DataView(disc.read(f.offset + h.getUint32(0x10), n * 8).buffer);
    let size = 0; for (let i = 0; i < n; i++) if (t.getUint32(i * 8) & 1) size = t.getUint32(i * 8 + 4);
    return { name: f.path.slice(0, -4), id: h.getUint32(0), size };
  });
  return (id, size, base) => {
    const r = rels.find(r => r.id === id && r.size === size); if (!r) throw new Error(`module ${id} (${size} bytes of code) is not on the disc`);
    return { name: r.name, functions: parseSymbols(symbolText(r.name), base) };
  };
}

export function printf(m) { // OSReport arguments, integers and strings only
  let i = 4; return m.cstr(m.reg(3)).replace(/%[-0-9.]*l*([dsxXup%c])/g, (_, k) => { if (k === '%') return '%'; const v = i <= 10 ? m.reg(i++) : 0; return k === 's' ? m.cstr(v) : k === 'd' ? v : k === 'c' ? String.fromCharCode(v) : (v >>> 0).toString(k === 'u' ? 10 : 16); });
}
