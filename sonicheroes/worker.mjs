// Runs the whole game off the main thread: disc, CPU, hardware and sound. Drawing is in render.mjs.
import { decompress } from './fzstd.mjs';
import { Disc } from './disc.mjs';
import { parseDol, parseSymbols, G } from './recomp.mjs';
import { translateDol, moduleFinder, printf } from './host.mjs';
import { boot } from './runtime.mjs';
import { Card, newCard } from './card.mjs';
import { GpuLink, shared } from './link.mjs';
const post = (type, data) => self.postMessage({ type, data });
const text = name => { const x = new XMLHttpRequest(); x.open('GET', `symbols/${name || 'main'}.txt`, false); x.send(); if (x.status !== 200) throw new Error(`function list for ${name || 'main'} is missing`); return x.responseText; };
// Browser clocks tick in coarse steps, but the audio driver times single samples: creep forward between ticks.
let speed = +(new URLSearchParams(self.location.search).get('speed') ?? 1); // ?speed=2 on the page runs the clock faster, to reach a scene sooner when testing
let clock = 0, from = 0, at = 0; const now = () => clock = Math.max(from + (performance.now() - at) * speed, clock + 0.0002);
// setTimeout in a worker can oversleep by tens of milliseconds. Block precisely instead, then yield once for input.
const line = shared(), link = new GpuLink(line), { port1, port2 } = new MessageChannel(); let resume;
port1.onmessage = () => resume();
const sleep = ms => { if (ms > 0) link.sleep(Math.min(ms / speed, 20)); return new Promise(r => { resume = r; port2.postMessage(0); }); };
// Without a picked file the disc comes from serve.mjs, in pieces.
const reader = new FileReaderSync(), fromFile = file => (o, n) => new Uint8Array(reader.readAsArrayBuffer(file.slice(o, o + n)));
const fromServer = (o, n) => { const x = new XMLHttpRequest(); x.open('GET', 'disc', false); x.responseType = 'arraybuffer'; x.setRequestHeader('Range', `bytes=${o}-${o + n - 1}`); x.send(); if (x.status !== 206) throw new Error(`the server could not read the disc image (${x.status})`); return new Uint8Array(x.response); };
// The memory card is a file in the browser's private storage for this page. Every change is written at once.
async function openCard() {
  const dir = await navigator.storage.getDirectory(), f = await dir.getFileHandle('memory-card-a.raw', { create: true });
  let h; for (let i = 0; !h; i++) h = await f.createSyncAccessHandle().catch(async () => { // a reloaded page may still be letting go of it
    if (i < 20) return new Promise(r => setTimeout(r, 100)); throw new Error('the game is already open in another tab, and both would write to the same memory card. Close that tab and reload'); });
  let data = new Uint8Array(h.getSize()), timer = 0;
  if (data.length) h.read(data, { at: 0 }); else { data = newCard(); h.write(data, { at: 0 }); h.flush(); }
  return new Card(data, (at, n) => {
    if (h.write(data.subarray(at, at + n), { at }) !== n) throw new Error('the browser could not store the save');
    clearTimeout(timer); timer = setTimeout(() => { h.flush(); post('log', 'memory card saved'); }, 300);
  });
}
let game = null, pads = [null, null, null, null];

self.onmessage = async ({ data }) => {
  if (data.type === 'speed') { from = now(); at = performance.now(); speed = data.speed; return; }
  if (data.type === 'pads') { pads = data.pads; if (game) game.hw.pads = pads; return; }
  try {
    const { file, speaker: { ring, at } } = data;
    const card = await openCard(), source = file ? fromFile(file) : fromServer;
    const disc = new Disc({ read(o, n) { const b = source(o, n); if (b.length !== n) throw new Error('the file is truncated'); return b; } }, b => decompress(b));
    if (String.fromCharCode(...disc.boot.subarray(0, 6)) !== 'G9SE8P') throw new Error('this is not the North American GameCube version (G9SE8P)');
    post('status', 'Translating the game code');
    const dol = parseDol(disc.dol()), symbols = parseSymbols(text('')), report = symbols.find(s => s.name === 'OSReport').addr;
    const { wasm } = translateDol(dol, symbols);
    game = boot(wasm, dol, disc.asInput(), { now, sleep, card, nap: ms => link.sleep(ms / speed), gpu: u8 => { post('gpu', { u8, line }); return link; },
      moduleSymbols: moduleFinder(disc, text), onModule: m => post('log', `module ${m.name}: ${m.functions} functions, ${Math.round(m.ms)} ms`),
      onHook: (a, m) => { if (a === report) return post('log', printf(m).trim()); throw new Error(`OSPanic ${m.cstr(m.reg(3))}:${m.reg(4)} ${m.cstr(m.reg(5))}`); },
    });
    game.hw.pads = pads; let peak = 0, told = 0, real = 0;
    game.hw.onAudio = pcm => { for (const s of pcm) if (s > peak || -s > peak) peak = Math.abs(s); const w = at[0], o = w * 2 & (ring.length - 1), k = Math.min(pcm.length, ring.length - o); ring.set(pcm.subarray(0, k), o); ring.set(pcm.subarray(k)); Atomics.store(at, 0, (w + pcm.length / 2) | 0); if (now() - told > 1000) { told = now(); const t = performance.now(); post('stats', { voices: game.hw.mixer.voices, peak, gameBusy: Math.round(100 - link.slept / (t - real) * 100) }); peak = link.slept = 0; real = t; } };
    post('status', '');
    await game.run(dol.entry);
    post('error', 'The game exited.');
  } catch (e) { post('error', `${e.message}${game ? ` (at 0x${(game.reg(G.lr) >>> 0).toString(16)}, last indirect call 0x${(game.reg(G.pc) >>> 0).toString(16)})` : ''}`); console.error(e); }
};
