// Note skins, strums, the note/sustain drawing layer and splashes.
import { Sprite, Frame, gridFrames, loadSparrow, drawRegion, shadedRegion, Basic, Point } from './gfx.js';
import { loadImage } from './util.js';

const DIRS = ['left', 'down', 'up', 'right'];
const COLORS = ['purple', 'blue', 'green', 'red'];
const ARROW = ['LEFT', 'DOWN', 'UP', 'RIGHT'];

// Psych 1.0 colours notes with an RGB palette shader: texture R/G/B channels pick the
// lane's three colours (ClientPrefs.arrowRGB defaults). Baked here into per-lane copies.
export const ARROW_RGB = [[0xC24B99, 0xFFFFFF, 0x3C1F56], [0x00FFFF, 0xFFFFFF, 0x1542B7], [0x12FA05, 0xFFFFFF, 0x0A4447], [0xF9393F, 0xFFFFFF, 0x651038]];
const rgbCache = new Map();
export function rgbRecolor(img, pal) {
  const key = img.src + '|' + pal.join(',');
  if (rgbCache.has(key)) return rgbCache.get(key);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const ch = pal.map(v => [(v >> 16) & 255, (v >> 8) & 255, v & 255]);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
    p[i] = Math.min(255, r * ch[0][0] + g * ch[1][0] + b * ch[2][0]);
    p[i + 1] = Math.min(255, r * ch[0][1] + g * ch[1][1] + b * ch[2][1]);
    p[i + 2] = Math.min(255, r * ch[0][2] + g * ch[1][2] + b * ch[2][2]);
  }
  x.putImageData(d, 0, 0);
  c.src = key;
  rgbCache.set(key, c);
  return c;
}
// Same frames, drawn from a recoloured copy of their atlas.
export function recolorFrames(frames, pal) {
  const imgs = new Map();
  return frames.map(f => {
    if (!imgs.has(f.img)) imgs.set(f.img, rgbRecolor(f.img, pal));
    const n = Object.assign(Object.create(Frame.prototype), f); n.img = imgs.get(f.img); return n;
  });
}

// A skin knows how to build strum animations and where to find note/hold frames.
export class NoteSkin {
  constructor() { this.scale = 0.7; this.pixel = false; this.antialiasing = true; }

  // Psych Engine NOTE_assets (sparrow)
  static async psych(paths, tex = 'noteSkins/NOTE_assets', rgb = false) {
    const s = new NoteSkin();
    const p = paths.first([tex, 'NOTE_assets', 'noteSkins/NOTE_assets']);
    const frames = await loadSparrow(paths.imageUrl(p), paths.xmlUrl(p));
    s.frames = frames;
    if (rgb) s.laneFrames = ARROW_RGB.map(pal => recolorFrames(frames, pal));
    const pick = (i, pre) => { const t = new Sprite(); t.setFrames(s.laneFrames ? s.laneFrames[i] : frames); return t.animation.framesByPrefix(pre)[0]; };
    s.note = COLORS.map((c, i) => pick(i, c + '0'));
    s.piece = COLORS.map((c, i) => pick(i, c + ' hold piece'));
    s.end = COLORS.map((c, i) => (pick(i, c + ' hold end') || (i === 0 ? pick(i, 'pruple end hold') : null)));
    s.strumDefs = i => [
      ['static', 'arrow' + ARROW[i], 24, false],
      ['pressed', DIRS[i] + ' press', 24, false],
      ['confirm', DIRS[i] + ' confirm', 24, false],
    ];
    return s;
  }

  // Psych pixel notes (grid textures)
  static async psychPixel(paths) {
    const s = new NoteSkin();
    s.pixel = true; s.scale = 6; s.antialiasing = false;
    const img = await loadImage(paths.imageUrl(paths.first(['pixelUI/noteSkins/NOTE_assets', 'pixelUI/NOTE_assets'])));
    const ends = await loadImage(paths.imageUrl(paths.first(['pixelUI/noteSkins/NOTE_assetsENDS', 'pixelUI/NOTE_assetsENDS'])));
    const g = gridFrames(img, img.width / 4, img.height / 5);
    const e = gridFrames(ends, ends.width / 4, ends.height / 2);
    s.frames = g;
    s.note = [0, 1, 2, 3].map(i => g[i + 4]);
    s.piece = [0, 1, 2, 3].map(i => e[i]);
    s.end = [0, 1, 2, 3].map(i => e[i + 4]);
    s.gridStrum = i => ({ static: [g[i]], pressed: [g[i + 4], g[i + 8]], confirm: [g[i + 12], g[i + 16]] });
    return s;
  }

  // V-Slice note style JSON
  static async vslice(paths, styleJson) {
    const s = new NoteSkin();
    const A = styleJson.assets || {};
    const strip = p => String(p || '').replace(/^[a-z]+:/, '');
    const noteP = strip(A.note && A.note.assetPath);
    const strumP = strip(A.noteStrumline && A.noteStrumline.assetPath);
    s.scale = (A.note && A.note.scale) || 0.7;
    s.strumScale = (A.noteStrumline && A.noteStrumline.scale) || 0.7;
    const nf = await loadSparrow(paths.imageUrl(noteP), paths.xmlUrl(noteP));
    const sf = strumP === noteP ? nf : await loadSparrow(paths.imageUrl(strumP), paths.xmlUrl(strumP));
    const tmp = new Sprite(); tmp.setFrames(nf);
    s.note = DIRS.map(d => tmp.animation.framesByPrefix(A.note.data[d].prefix)[0]);
    s.frames = sf;
    const sd = A.noteStrumline.data;
    s.strumDefs = i => [
      ['static', sd[DIRS[i] + 'Static'].prefix, 24, false],
      ['pressed', sd[DIRS[i] + 'Press'].prefix, 24, false],
      ['confirm', sd[DIRS[i] + 'Confirm'].prefix, 24, false],
    ];
    if (A.holdNote && A.holdNote.assetPath) {
      const hp = strip(A.holdNote.assetPath);
      const url = paths.imageUrl(hp);
      if (url) {
        const img = await loadImage(url);
        const cw = img.width / 8;
        s.piece = [0, 1, 2, 3].map(d => new Frame(img, 'p', cw * d * 2, 0, cw, img.height));
        s.end = [0, 1, 2, 3].map(d => new Frame(img, 'e', cw * (d * 2 + 1), 0, cw, img.height));
        s.holdScale = A.holdNote.scale || 0.7;
        s.vsHold = true;
      }
    }
    return s;
  }
}

// ---------------------------------------------------------------- strum receptor
export class Strum extends Sprite {
  constructor(skin, lane, player) {
    super(0, 0);
    this.lane = lane; this.player = player; this.resetAnim = 0; this.downScroll = false; this.direction = 90;
    this.noteScale = null; this.sustainScaleY = 1;
    this.applySkin(skin);
  }
  applySkin(skin) {
    this.skin = skin;
    const cur = this.animation.name || 'static';
    this.animation.anims = {};
    if (skin.gridStrum) {
      const g = skin.gridStrum(this.lane);
      this.frames = skin.frames;
      this.animation.add('static', g.static, 24, false);
      this.animation.add('pressed', g.pressed, 12, false);
      this.animation.add('confirm', g.confirm, 24, false);
    } else {
      this.setFrames(skin.frames);
      // Psych 1.0: the static receptor is drawn without the RGB shader, press/confirm with it
      for (const [n, pre, fps, loop] of skin.strumDefs(this.lane)) this.animation.addByPrefix(n, pre, fps, loop, false, false, skin.laneFrames && n !== 'static' ? skin.laneFrames[this.lane] : undefined);
    }
    this.antialiasing = skin.antialiasing;
    const sc = skin.strumScale || skin.scale;
    this.scale.x = this.scale.y = sc;
    this.playAnim('static');
    this.updateHitboxStatic();
    this.playAnim(cur === 'confirm' || cur === 'pressed' ? 'static' : cur);
  }
  // Psych: strum.texture = 'name' reloads the receptor's sheet
  get texture() { return this._texture || ''; }
  set texture(t) { this._texture = t = String(t ?? ''); const e = t && Note.textureSkin ? Note.textureSkin(t) : null; if (!e) return; if (e.skin) this.applySkin(e.skin); else e.promise.then(() => { if (e.skin && this._texture === t) this.applySkin(e.skin); }); }
  updateHitbox() { this.updateHitboxStatic(); this.playAnim(this.animation.name || 'static'); }
  updateHitboxStatic() {
    // width/height measured on the static frame (like Psych's updateHitbox after scaling)
    this.width = Math.abs(this.scale.x) * this.frameWidth; this.height = Math.abs(this.scale.y) * this.frameHeight;
    this.baseW = this.frameWidth; this.baseH = this.frameHeight;
  }
  playAnim(name, force = true) {
    this.animation.play(name, force);
    // centre the current frame on the hitbox (centerOffsets + centerOrigin)
    this.centerOrigin();
    if (Strum.fixedHitbox) { this.offset.x = (this.frameWidth - this.width) * 0.5; this.offset.y = (this.frameHeight - this.height) * 0.5; return; }
    this.offset.x = (this.frameWidth - (this.baseW || this.frameWidth) * Math.abs(this.scale.x)) * 0.5;
    this.offset.y = (this.frameHeight - (this.baseH || this.frameHeight) * Math.abs(this.scale.y)) * 0.5;
  }
  // fixedHitbox (Psych 0.6): like Flixel, changing scale leaves the hitbox alone until updateHitbox()
  get centerX() { if (Strum.fixedHitbox) return this.x + this.width * 0.5; return this.x + (this.baseW || this.frameWidth) * Math.abs(this.scale.x) * 0.5; }
  get centerY() { if (Strum.fixedHitbox) return this.y + this.height * 0.5; return this.y + (this.baseH || this.frameHeight) * Math.abs(this.scale.y) * 0.5; }
  update(dt) {
    super.update(dt);
    if (this.resetAnim > 0) { this.resetAnim -= dt; if (this.resetAnim <= 0) { this.playAnim('static'); this.resetAnim = 0; } }
    if (Strum.fixedHitbox) return;
    // keep hitbox in sync if scale changed by scripts
    this.width = Math.abs(this.scale.x) * (this.baseW || this.frameWidth);
    this.height = Math.abs(this.scale.y) * (this.baseH || this.frameHeight);
  }
}

// ---------------------------------------------------------------- note data
export class Note {
  constructor(o) {
    this.strumTime = o.time; this.lane = o.lane; this.mustPress = o.player;
    this.sustainLength = o.length || 0; this.noteType = o.type || '';
    this.wasGoodHit = false; this.tooLate = false; this.canBeHit = false; this.spawned = false; this.missed = false;
    this.holding = false; this.holdDone = false; this.holdReleased = false;
    this.alpha = 1; this.visible = true; this.multSpeed = 1; this.multAlpha = 1; this.offsetX = 0; this.offsetY = 0;
    this.noAnimation = false; this.noMissAnimation = false; this.ignoreNote = false; this.hitCausesMiss = false;
    this.animSuffix = ''; this.gfNote = false; this.hitHealth = 0.023; this.missHealth = 0.0475;
    this.lowPriority = false; this.copyAlpha = true; this.scale = new Point(0.7, 0.7); this.colorLane = o.lane; this.shader = null; this.blockHit = false; this.noteSplashDisabled = false; this.offset = new Point(); this.scrollFactor = new Point(1, 1); this.cameras = null; this.kind = o.type || '';
    this.lastStep = -1; this.skin = null; this.y = 0; this.x = 0; this.hitTime = 0;
    this.extra = {}; this._texture = '';
  }
  // Psych: scripts set note.texture to swap the note's skin; it loads async, default skin meanwhile
  get skin() { return this._skin || (this._texSkin && this._texSkin.skin) || null; }
  set skin(v) { this._skin = v; }
  get texture() { return this._texture; }
  set texture(t) { this._texture = t = String(t ?? ''); this._texSkin = t && Note.textureSkin ? Note.textureSkin(t) : null; }
  get noteData() { return this.lane; }
  set noteData(v) { this.lane = v; } // the sprite keeps its original colour
  // Psych sets angle from the strum every frame; a script writing it afterwards wins
  get angle() { return this._angle ?? 0; } set angle(v) { this._angle = v; }
  get prevNote() { return null; }
  // Psych's note.distance: px from the strum line, positive = already past it on downscroll
  get distance() { const p = Note.play; return p ? (p.downscroll ? 1 : -1) * 0.45 * (p.songPosition - this.strumTime) * p.songSpeed * this.multSpeed : 0; }
  get animation() { return { name: ['purple', 'blue', 'green', 'red'][this.lane] + 'Scroll', curAnim: { name: ['purple', 'blue', 'green', 'red'][this.lane] + 'Scroll' } }; }
  get isSustainNote() { return false; }
  get endTime() { return this.strumTime + this.sustainLength; }
}

// ---------------------------------------------------------------- drawing layer
const tmpSpr = new Sprite();
export class NotesLayer extends Basic {
  constructor(play) { super(); this.play = play; this.multiCam = true; }
  // draws sustains + heads for every strum whose camera is `cam`
  drawCustom(ctx, cam, alpha, inherited) {
    const P = this.play;
    for (const n of P.notes) {
      if (!n.visible || n.holdDone) continue;
      const strum = P.strumFor(n);
      if (!strum || !strum.exists) continue;
      const scam = strum.cameras ? strum.cameras[0] : inherited;
      if (scam !== cam) continue;
      const skin = n.skin || strum.skin;
      const a = alpha * (n.copyAlpha ? strum.alpha * n.multAlpha : n.alpha);
      if (a <= 0 || !strum.visible) continue;
      const sc = n.noteScale || (strum.noteScale ?? strum.scale.x);
      const pos = P.notePos(n, strum);
      const rescaled = n.scale.x !== 0.7 || n.scale.y !== 0.7;
      if (n.sustainLength > 0 && skin.piece && skin.piece[n.colorLane]) {
        const sa = a * (P.fmt === 'psych' ? 0.6 : 1) * (n.missed ? 0.5 : 1);
        this.drawSustain(ctx, cam, n, strum, skin, pos, rescaled ? n.scale.x : sc, sa);
      }
      if (!n.wasGoodHit) {
        const f = skin.note[n.colorLane]; if (!f) continue;
        tmpSpr.frame = f; tmpSpr.frameWidth = f.fw; tmpSpr.frameHeight = f.fh;
        if (rescaled) tmpSpr.scale.set(n.scale.x, n.scale.y); else tmpSpr.scale.x = tmpSpr.scale.y = sc;
        tmpSpr.shader = n.shader;
        tmpSpr.origin.x = f.fw / 2; tmpSpr.origin.y = f.fh / 2;
        tmpSpr.offset.x = 0; tmpSpr.offset.y = 0;
        tmpSpr.x = pos.x - f.fw / 2 + n.offsetX; tmpSpr.y = pos.y - f.fh / 2 + n.offsetY;
        tmpSpr.scrollFactor = strum.scrollFactor; tmpSpr.alpha = a; tmpSpr.antialiasing = skin.antialiasing && n.antialiasing !== false;
        tmpSpr.angle = n._angle ?? (P.fmt === 'psych' ? strum.direction - 90 + strum.angle : 0); tmpSpr.flipX = tmpSpr.flipY = false; tmpSpr.color = 0xFFFFFF;
        tmpSpr.draw(ctx, cam, 1);
      }
    }
  }
  drawSustain(ctx, cam, n, strum, skin, pos, sc, a) {
    const P = this.play;
    const dir = strum.downScroll ? -1 : 1;
    const piece = unpad(skin.piece[n.colorLane]), end = unpad(skin.end[n.colorLane]);
    const put = f => { const r = { ...f, offX: 0, offY: 0 }; if (!n.shader || !shadedRegion(ctx, r, n.shader)) drawRegion(ctx, r); };
    const hs = skin.vsHold ? (skin.holdScale || 0.7) * (sc / 0.7) : (skin.pixel ? sc : sc);
    const w = piece.fw * hs;
    const pxPerMs = P.pxPerMs(n);
    // measured along the strum's direction, from the head's centre
    const head = (n.strumTime - P.songPosition) * pxPerMs * dir, turned = P.fmt === 'psych' && strum.direction !== 90;
    let startY = turned ? strum.centerY + head : pos.y;
    let len = n.sustainLength * pxPerMs;
    if (n.wasGoodHit || n.holding) {                      // clip at the strum line while held
      const cut = (strum.centerY + (pos.extraY || 0)) - startY;
      const c = Math.max(0, cut * dir);
      len -= c; startY += c * dir;
    }
    if (len <= 0) return;
    const endH = Math.min(len, end ? end.fh * hs * (skin.pixel ? 1 : (skin.vsHold ? 0.5 : 1)) : 0);
    const bodyLen = len - endH;
    const sx = strum.scrollFactor;
    const cx = (turned ? strum.centerX : pos.x) - cam.scroll.x * sx.x, cy = (turned ? strum.centerY : startY) - cam.scroll.y * sx.y;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.imageSmoothingEnabled = skin.antialiasing && n.antialiasing !== false;
    ctx.translate(cx, cy);
    if (turned) { ctx.rotate((strum.direction - 90) * Math.PI / 180); ctx.translate(0, startY - strum.centerY); }
    if (dir < 0) ctx.scale(1, -1);
    if (bodyLen > 0) {
      ctx.save();
      ctx.translate(-w / 2, 0);
      ctx.scale(w / piece.dw, bodyLen / piece.dh);
      put(piece);
      ctx.restore();
    }
    if (end && endH > 0) {
      ctx.save();
      ctx.translate(-w / 2, bodyLen);
      ctx.scale(w / end.dw, endH / end.dh);
      put(end);
      ctx.restore();
    }
    ctx.restore();
  }
}

// Some sheets give hold frames transparent space right and below that is not part of the frame's size (region 91x104, frame 51x64).
// Stretching the whole region would leave a gap before the end cap, so only the frame's own size is drawn.
const unpadded = new WeakMap();
function unpad(f) {
  if (!f || f.rotated || f.w <= f.fw || f.h <= f.fh || f.offX || f.offY) return f;
  let r = unpadded.get(f);
  if (!r) unpadded.set(f, r = { ...f, w: f.fw, h: f.fh, dw: f.fw, dh: f.fh });
  return r;
}

// ---------------------------------------------------------------- splashes
export class Splash extends Sprite {
  constructor() { super(); this.done = false; }
}
