// Memory card (59 blocks) as the game sees it: a flash chip on a serial bus. The game's own card library runs on top.
export const CARD_BYTES = 0x80000;
const SECTOR = 0x2000;

export class Card {
  constructor(data, onWrite = () => {}) { // onWrite(offset, length) after every change to `data`
    if (data.length !== CARD_BYTES) throw new Error(`a memory card is ${CARD_BYTES} bytes, this one has ${data.length}`);
    this.data = data; this.onWrite = onWrite; this.select();
  }
  select() { this.cmd = []; this.page = []; this.sent = 0; }
  put(b) { if (this.cmd.length < 5) this.cmd.push(b); else if (this.cmd[0] === 0xf2) this.page.push(b); }
  at() { const [, a, b, c, d] = this.cmd; return ((a & 0x7f) << 17 | b << 9 | (c & 3) << 7 | d & 0x7f) & (CARD_BYTES - 1); }
  get() {
    const n = this.sent++;
    switch (this.cmd[0]) {
      case 0x00: return n === 3 ? 4 : 0;   // identity: 4 megabits, 8 KB sectors
      case 0x83: return 0x41;              // ready, and already unlocked: skips the encrypted handshake
      case 0x52: return this.data[(this.at() + n) & (CARD_BYTES - 1)];
    }
    return 0;
  }
  // Erasing and writing start when the game lets go of the chip. Returns whether to report completion.
  deselect() {
    const { data, cmd, page } = this; let at, n;
    if (cmd[0] === 0xf2 && page.length) { at = this.at(); n = Math.min(page.length, CARD_BYTES - at); for (let i = 0; i < n; i++) data[at + i] &= page[i]; } // flash can only clear bits
    else if (cmd[0] === 0xf1 && cmd.length === 3) { at = ((cmd[1] & 0x7f) << 17 | cmd[2] << 9) & (CARD_BYTES - SECTOR); n = SECTOR; data.fill(255, at, at + n); }
    else if (cmd[0] === 0xf4 && cmd.length === 3) { at = 0; n = CARD_BYTES; data.fill(255); }
    this.select(); if (n) this.onWrite(at, n);
    return n > 0;
  }
}

// An empty card, formatted the way the game's library does it (__CARDFormatRegionAsync), for a console with flash ID 0.
export function newCard() {
  const data = new Uint8Array(CARD_BYTES).fill(255), v = new DataView(data.buffer);
  const sum = (from, n, to) => { let a = 0, b = 0; for (let i = 0; i < n; i += 2) { const x = v.getUint16(from + i); a += x; b += ~x; } a &= 0xffff; b &= 0xffff; v.setUint16(to, a === 0xffff ? 0 : a); v.setUint16(to + 2, b === 0xffff ? 0 : b); };
  data.fill(0, 0, 0x26); // time 0, no clock offset, English, ANSI
  let r = 0n; for (let i = 0; i < 12; i++) { r = (r * 1103515245n + 12345n) >> 16n; data[i] = Number(r & 255n); r = ((r * 1103515245n + 12345n) >> 16n) & 0x7fffn; }
  v.setUint16(0x22, 4); sum(0, 0x1fc, 0x1fc);
  for (let i = 0; i < 2; i++) {
    const dir = (1 + i) * SECTOR, fat = (3 + i) * SECTOR;
    v.setUint16(dir + 0x1ffa, i); sum(dir, 0x1ffc, dir + 0x1ffc);
    data.fill(0, fat, fat + SECTOR); v.setUint16(fat + 4, i); v.setUint16(fat + 6, CARD_BYTES / SECTOR - 5); v.setUint16(fat + 8, 4); sum(fat + 4, 0x1ffc, fat);
  }
  return data;
}
