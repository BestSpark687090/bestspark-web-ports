// Flipper hardware as seen through 0xCC00xxxx registers. Times are milliseconds.
import { CommandQueue } from './gp.mjs';
import { Mixer } from './ax.mjs';
const FIELD = 1000 / 59.94;
const HOLD = 10; // ms
const hex = v => '0x' + (v >>> 0).toString(16);

export class Hardware {
  constructor({ now, readDisc, u8, gpu, card = null }) {
    Object.assign(this, { now, readDisc, u8, card }); // card: a Card in slot A
    this.m = new Map(); this.aram = new Uint8Array(1 << 24); this.mixer = new Mixer(u8, this.aram); this.onAudio = null; this.mail = []; this.dspPrev = 0; this.dspUp = false;
    const pe = bit => this.m.set(0xcc00100a, this.get(0xcc00100a) | bit);
    this.gp = new CommandQueue({ u8, gpu, onDone: () => pe(8), onToken: (v, irq) => { this.m.set(0xcc00100e, v); if (irq) pe(4); } });
    this.gpuSignals = gpu ? () => gpu.poll(() => pe(8), () => pe(4)) : () => {}; this.gpu = gpu;
    this.nextField = now() + FIELD; this.fields = 0; this.di = null; this.audioAt = null;
    if (card) this.m.set(0xcc006800, 0x1000);
    this.pads = [null, null, null, null]; // { buttons, sx, sy, cx, cy, l, r } for each plugged-in controller
  }
  get(a) { return this.m.get(a) ?? 0; }
  // Status bits in `flags` are cleared by writing 1, the rest are stored.
  w1c(a, v, flags) { this.m.set(a, ((v & ~flags) | (this.get(a) & flags & ~v)) >>> 0); }

  write(a, v, n) {
    if (a < 0xcc000040) { if (n === 4) { this.gp.writeReg(a & 63, v >>> 16); return this.gp.writeReg((a & 63) + 2, v & 0xffff); } return this.gp.writeReg(a & 63, v); }
    if (a === 0xcc00300c) this.gp.cpu.base = v & 0x3ffffe0;
    if (a === 0xcc003010) this.gp.cpu.end = v & 0x3ffffe0;
    if (a === 0xcc003014) this.gp.cpu.w = v & 0x3ffffe0;
    // The CPU may write two 16-bit registers at once.
    if (n === 4 && ((a >= 0xcc001000 && a < 0xcc003000) || (a >= 0xcc005000 && a < 0xcc005040))) { this.write(a, v >>> 16, 2); return this.write(a + 2, v & 0xffff, 2); }
    if (a === 0xcc00500a) { // DSP control: interrupt flags 0x08 audio DMA, 0x20 ARAM, 0x80 DSP
      if (v & 1) { this.mail = [0x8071feed]; this.dspUp = false; } // reset: the DSP boot ROM reports in
      return this.w1c(a, v, 0xa8);
    }
    if (a === 0xcc00100a) return this.w1c(a, v, 0x0c);
    if (a === 0xcc006000) return this.w1c(a, v, 0x54);
    if (a === 0xcc006004) return this.w1c(a, v, 0x04);
    if (a === 0xcc006434) {
      this.w1c(a, v & ~0x30000001, 0x80000000); // error and poll status are read-only, set fresh below
      if (v & 1) { // send a command to a controller port and store the reply
        const ch = (v >>> 1) & 3, pad = this.pads[ch], cmd = this.get(0xcc006480) >>> 24;
        this.m.set(a, (this.get(a) | 0x80000000) >>> 0);
        if (!pad) { this.m.set(a, (this.get(a) | 0x20000000) >>> 0); this.m.set(0xcc006438, (this.get(0xcc006438) | (0x08000000 >>> (8 * ch))) >>> 0); }
        else if (cmd === 0 || cmd === 0xff) this.m.set(0xcc006480, 0x09000000); // standard controller
        else if (cmd === 0x41 || cmd === 0x42) { this.m.set(0xcc006480, 0x00808080); this.m.set(0xcc006484, 0x80800000); this.m.set(0xcc006488, 0); } // resting position
        else this.m.set(0xcc006480, 0);
      }
      return;
    }
    if (a === 0xcc006438 && v & 0x80000000) return; // latch output commands (rumble)
    if (a === 0xcc006438) return this.w1c(a, v & 0x7fffffff, 0x0f0f0f0f);
    if (a >= 0xcc006800 && a < 0xcc00683c) {
      const ch = Math.floor((a - 0xcc006800) / 20), reg = (a - 0xcc006800) % 20, csr = 0xcc006800 + ch * 20;
      if (reg === 0) {
        const was = this.get(a) & 0x380, sel = v & 0x380; this.w1c(a, v & ~0x1000, 0x80a);
        if (ch || !this.card) return;
        this.m.set(a, this.get(a) | 0x1000); // something is plugged in
        if (was === 0x80 && sel !== 0x80 && this.card.deselect()) this.m.set(a, this.get(a) | 2);
        if (sel === 0x80 && was !== 0x80) this.card.select();
        return;
      }
      if (reg === 12 && v & 1) { this.serial(ch, csr, v); this.m.set(a, v & ~1); this.m.set(csr, this.get(csr) | 8); return; } // transfer done at once
    }
    const playing = this.get(0xcc005036) & 0x8000;
    this.m.set(a, v);
    if (a === 0xcc005002) this.dspReceive(((this.get(0xcc005000) << 16) | v) >>> 0);
    if (a === 0xcc00502a) this.aramCopy();
    if (a === 0xcc005036) { // rewriting the length while playing only affects the next block
      if (!(v & 0x8000)) this.audioAt = null; else if (!playing) this.playBlock(this.now());
    }
    if (a === 0xcc00601c && v & 1) this.di = { at: this.now() + 1 };
  }

  read(a, n) {
    if (n === 4 && ((a >= 0xcc001000 && a < 0xcc003000) || (a >= 0xcc005000 && a < 0xcc005040))) return ((this.read(a, 2) << 16) | this.read(a + 2, 2)) >>> 0;
    if (a < 0xcc000040) return n === 4 ? ((this.gp.readReg(a & 63) << 16) | this.gp.readReg((a & 63) + 2)) >>> 0 : this.gp.readReg(a & 63);
    switch (a) {
      case 0xcc003014: return this.gp.cpu.w;
      case 0xcc00100e: return this.gpu ? this.gpu.token() : this.get(a);
      case 0xcc006404: case 0xcc006410: case 0xcc00641c: case 0xcc006428:
      case 0xcc006408: case 0xcc006414: case 0xcc006420: case 0xcc00642c: {
        const ch = Math.floor((a - 0xcc006400) / 12), p = this.pads[ch]; this.m.set(0xcc006438, this.get(0xcc006438) & ~(0x20000000 >>> (8 * ch)));
        if (!p) return 0x80000000;
        return ((a - 0xcc006400) % 12 === 4 ? ((p.buttons | 0x80) << 16) | (p.sx << 8) | p.sy : (p.cx << 24) | (p.cy << 16) | (p.l << 8) | p.r) >>> 0;
      }
      case 0xcc006434: return (this.get(a) | (this.get(0xcc006438) & 0x20202020 ? 0x10000000 : 0)) >>> 0;
      case 0xcc003000: return (this.cause() | 0x10000) >>> 0; // 0x10000: reset button is up
      case 0xcc00302c: return 0x20000000;                 // Flipper revision
      case 0xcc005000: return this.get(a) & 0x7fff;       // the DSP has read our mail
      case 0xcc005004: return this.mailReady() ? this.mail[0] >>> 16 : 0;
      case 0xcc005006: return this.mailReady() ? this.mail.shift() & 0xffff : 0;
      case 0xcc00500a: return this.get(a) & ~0x401;       // reset and init finish at once
      case 0xcc005016: return 1;                          // ARAM ready
      case 0xcc00202c: return Math.floor(((this.now() - this.nextField + FIELD) / FIELD) * 262) % 262 + 1;
      case 0xcc006c08: return this.get(0xcc006c00) & 1 ? Math.floor(this.now() * (this.get(0xcc006c00) & 2 ? 48 : 32)) : 0;
    }
    return this.get(a);
  }

  // One transfer on the serial bus (EXI), from the immediate register or by DMA. Slot A and the console settings answer.
  serial(ch, csr, ctl) {
    if (ch) return;
    const dev = this.get(csr) & 0x380, dma = ctl & 2, out = (ctl >> 2) & 3, word = this.get(csr + 16), n = dma ? this.get(csr + 8) : ((ctl >> 4) & 3) + 1, at = this.get(csr + 4) & 0x3ffffff;
    if (dma && at + n > this.u8.length) throw new Error(`serial transfer outside memory: ${hex(at)}, ${n} bytes`);
    if (dev === 0x80 && this.card) {
      if (out) for (let i = 0; i < n; i++) this.card.put(dma ? this.u8[at + i] : (word >>> (24 - i * 8)) & 255);
      else { let r = 0; for (let i = 0; i < n; i++) { const b = this.card.get(); if (dma) this.u8[at + i] = b; else r |= b << (24 - i * 8); } if (!dma) this.m.set(csr + 16, r >>> 0); }
    } else if (dev === 0x100) {
      if (out && !dma) this.ipl = word;
      else if (!out && dma && this.ipl === 0x20000100) { // console settings: stereo, both flash IDs 0 with their checksums
        this.u8.fill(0, at, at + n); this.u8[at + 0x13] = 4; this.u8[at + 0x3a] = this.u8[at + 0x3b] = 255;
      }
    }
  }

  // 16 MB of auxiliary memory, reached only by block copies. The game parks sounds and models there.
  aramCopy() {
    const g = r => ((this.get(r) << 16) | this.get(r + 2)) >>> 0, ram = g(0xcc005020) & 0x3ffffff, ar = g(0xcc005024), c = g(0xcc005028), n = c & 0x7fffffff;
    if (ram + n > this.u8.length) throw new Error(`ARAM copy outside memory: ${hex(ram)}, ${n} bytes`);
    // Probing for expansion memory runs past the end: writes vanish and reads give zeros.
    if (c >>> 31) { this.u8.fill(0, ram, ram + n); if (ar < this.aram.length) this.u8.set(this.aram.subarray(ar, ar + n), ram); }
    else if (ar < this.aram.length) this.aram.set(this.u8.subarray(ram, ram + Math.min(n, this.aram.length - ar)), ar);
    this.m.set(0xcc00500a, this.get(0xcc00500a) | 0x20);
  }

  // Start sending one audio block to the speakers: 32-byte units, 32 kHz, right sample first.
  playBlock(at) {
    const n = (this.get(0xcc005036) & 0x7fff) * 32, from = ((this.get(0xcc005030) << 16) | this.get(0xcc005032)) & 0x1ffffff;
    this.audioAt = at + (n / 128 || 1);
    if (!this.onAudio || !n) return;
    const d = new DataView(this.u8.buffer, this.u8.byteOffset + from, n), pcm = new Int16Array(n / 2);
    for (let i = 0; i < pcm.length; i += 2) { pcm[i] = d.getInt16(i * 2 + 2); pcm[i + 1] = d.getInt16(i * 2); }
    this.onAudio(pcm);
  }

  // The DSP is audible to the CPU only while it is not halted (0x4).
  mailReady() { return this.mail.length > 0 && !(this.get(0xcc00500a) & 4); }
  dspReceive(mail) {
    const reply = m => { this.mail.push(m); this.m.set(0xcc00500a, this.get(0xcc00500a) | 0x80); };
    if (!this.dspUp) { if (this.dspPrev === 0x80f3d001) { this.dspUp = true; reply(0xdcd10000); } } // program started
    else if (this.dspPrev >>> 16 === 0xbabe) { this.mixer.run(mail); reply(0xdcd10002); } // command list done
    this.dspPrev = mail;
  }

  // Processor interface cause bits, from each device's status and mask bits.
  cause() {
    let c = 0;
    const di = this.get(0xcc006000), cvr = this.get(0xcc006004), si = this.get(0xcc006434), dsp = this.get(0xcc00500a), pe = this.get(0xcc00100a), ai = this.get(0xcc006c00);
    if (di & 0x54 & (di << 1) || cvr & 4 & (cvr << 1)) c |= 0x4;
    if (si & 0x80000000 && si & 0x40000000 || si & 0x08000000 && this.get(0xcc006438) & 0x20202020) c |= 0x8;
    for (const e of [0xcc006800, 0xcc006814, 0xcc006828]) { const x = this.get(e); if (x & 0x80a & (x << 1)) c |= 0x10; }
    if (ai & 8 && ai & 4) c |= 0x20;
    if (dsp & 0xa8 & (dsp >> 1)) c |= 0x40;
    for (const v of [0xcc002030, 0xcc002034, 0xcc002038, 0xcc00203c]) if ((this.get(v) & 0x9000) === 0x9000) c |= 0x100;
    if (this.gp.interrupt()) c |= 0x800;
    if (pe & 4 && pe & 1) c |= 0x200;
    if (pe & 8 && pe & 2) c |= 0x400;
    return c;
  }
  pending() { return (this.cause() & this.get(0xcc003004)) !== 0; }

  // Move devices forward to the current time. A screen refresh that falls due while the game still works on a frame waits
  // for it, up to HOLD ms: otherwise a frame that is 1 ms late would lose a whole refresh. Later refreshes stay on schedule.
  update(idle = false) {
    const t = this.now(); this.gpuSignals();
    if (t >= this.nextField + (idle && !this.gp.gpu.behind() ? 0 : HOLD)) {
      this.nextField += Math.ceil((t - this.nextField + 1e-9) / FIELD) * FIELD; this.fields++;
      for (let ch = 0; ch < 4; ch++) if (this.get(0xcc006430) & (0x80 >> ch)) this.m.set(0xcc006438, (this.get(0xcc006438) | (0x20000000 >>> (8 * ch))) >>> 0); // polled during blanking
      for (const v of [0xcc002030, 0xcc002034, 0xcc002038, 0xcc00203c]) if (this.get(v) & 0x1000) this.m.set(v, this.get(v) | 0x8000);
    }
    if (this.di && t >= this.di.at) { this.di = null; this.discCommand(); }
    if (this.audioAt !== null && t >= this.audioAt) {
      this.playBlock(t - this.audioAt > 60 ? t : this.audioAt); // catch up after short stalls, skip long ones
      this.m.set(0xcc00500a, this.get(0xcc00500a) | 8);
    }
  }
  nextEvent() { return Math.min(this.now() < this.nextField ? this.nextField : this.nextField + HOLD, this.di?.at ?? Infinity, this.audioAt ?? Infinity); }

  discCommand() {
    const cmd = this.get(0xcc006008) >>> 24, to = this.get(0xcc006014) & 0x3fffffff, len = this.get(0xcc006018);
    if (cmd === 0x12) { this.u8.fill(0, to, to + len); this.u8.set([0x20, 0x02, 0x04, 0x02], to + 4); } // drive date
    else if (cmd === 0xa8) {
      const data = this.readDisc(this.get(0xcc00600c) * 4, len);
      if (to + len > this.u8.length || data.length !== len) throw new Error(`bad disc read: ${len} bytes to ${hex(to)}`);
      this.u8.set(data, to);
    } else if (![0xab, 0xe0, 0xe1, 0xe2, 0xe3, 0xe4].includes(cmd)) throw new Error(`unknown disc command ${hex(cmd)}`);
    this.m.set(0xcc006020, 0); this.m.set(0xcc006018, 0);
    this.m.set(0xcc00601c, this.get(0xcc00601c) & ~1); this.m.set(0xcc006000, this.get(0xcc006000) | 0x10);
  }
}
