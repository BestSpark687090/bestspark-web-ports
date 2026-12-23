// Graphics thread: reads the command stream the game thread sends and draws it.
import { CommandParser } from './gp.mjs';
import { GpuPort } from './link.mjs';
import { Renderer } from './gx.mjs';
const post = (type, data) => self.postMessage({ type, data });
const { port1, port2 } = new MessageChannel(); let resume; port1.onmessage = () => resume();
const present = () => new Promise(r => { resume = r; port2.postMessage(0); }); // the canvas shows once this thread returns to its event loop

self.onmessage = async ({ data: { canvas, u8, line } }) => {
  try {
    const port = new GpuPort(line), parser = new CommandParser({ u8, onDone: () => port.onDone(), onToken: (v, irq) => port.onToken(v, irq) }), gx = parser.sink = new Renderer(canvas, u8, parser.cp, { scale: +(new URLSearchParams(self.location.search).get('scale') ?? 1) });
    let last = performance.now(), n = 0, shown = 0;
    gx.onFrame = () => {
      n++; const t = shown = performance.now(); if (t - last < 1000) return;
      post('stats', { fps: Math.round(n * 1000 / (t - last)), frame: gx.frame, calls: gx.stats.calls, programs: gx.programs.size, textures: gx.textures.size, errors: gx.stats.errors, drawBusy: Math.round(100 - port.slept / (t - last) * 100) }); port.slept = 0; gx.stats.calls = 0; n = 0; last = t;
    };
    for (;;) { // the game may be waiting for a marker right behind the picture: handle what has arrived first
      const more = port.step(parser, shown ? 0 : 50);
      if (shown && (!more || performance.now() - shown > 2)) { shown = 0; await present(); }
    }
  } catch (e) { post('error', `Graphics stopped: ${e.message}`); console.error(e); }
};
