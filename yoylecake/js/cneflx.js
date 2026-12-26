// Codename Engine ports: the Flixel classes its scripts use, FunkinSprite, shaders and the script packs.
import { W, H, view, parseColor, cssColor, getEase } from './util.js';
import { Sprite, Text, Group, Bar, Camera, Point, AnimCtl, Frame } from './gfx.js';
import * as hx from './hx.js';
import { RuntimeShader } from './shader.js';
import { prepare } from './cnehx.js';
import { A, image, atlas, hasAtlas, text, find, exists, clean, listFolder, urlOf, warnOnce } from './cneassets.js';

export const { ctx } = hx;
export const fpsLerp = (a, b, r) => a + (b - a) * (1 - Math.pow(1 - r, FG.elapsed * 60));
export const FG = { elapsed: 1 / 60 };

// ---------------------------------------------------------------- signals
// A FlxSignal that can also be called like the old finishCallback functions
export function signal() {
  let list = [];
  const s = (...a) => { for (const e of list.slice()) { if (e.once) list = list.filter(x => x !== e); try { e.fn(...a); } catch (er) { report('signal', er); } } };
  s.dispatch = s; s.add = fn => { if (fn && !s.has(fn)) list.push({ fn }); }; s.addOnce = fn => { list.push({ fn, once: true }); };
  s.remove = fn => { list = list.filter(e => e.fn !== fn); }; s.removeAll = () => { list = []; }; s.has = fn => list.some(e => e.fn === fn); s.destroy = s.removeAll;
  return s;
}
const reported = new Set();
export function report(where, e) { const m = where + ': ' + (e && (e.message || (e.toString && e.toString())) || e); if (!reported.has(m)) { reported.add(m); console.error('[cne script] ' + m, e && e.stack && !/hscript\.js/.test(e.stack.split('\n')[1] || '') ? e : ''); } }

// ---------------------------------------------------------------- maps
export class HMap {
  constructor(entries) { this.m = new Map(entries); }
  get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  set(k, v) { this.m.set(k, v); }
  exists(k) { return this.m.has(k); }
  remove(k) { return this.m.delete(k); }
  clear() { this.m.clear(); }
  copy() { return new HMap(this.m); }
  keys() { return iter([...this.m.keys()]); }
  iterator() { return iter([...this.m.values()]); }
  keyValueIterator() { return iter([...this.m].map(([key, value]) => ({ key, value }))); }
  toString() { return '{' + [...this.m].map(([k, v]) => k + ' => ' + v).join(', ') + '}'; }
}
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
export function initMaps() { HMap.prototype.__class__ = HMap; HMap.__interfaces__ = [hx.HX().mapInterface]; }

// ---------------------------------------------------------------- animation controller
export class CAnim extends AnimCtl {
  get onFinish() { return this._fin || (this._fin = signal()); } set onFinish(v) { }
  get onFinishEnd() { return this.onFinish; }
  get onFrameChange() { return this._chg || (this._chg = signal()); }
  get finishCallback() { return this._fcb || null; } set finishCallback(f) { if (this._fcb) this.onFinish.remove(this._fcb); this._fcb = f; if (f) this.onFinish.add(f); }
  get callback() { return this._ccb || null; } set callback(f) { if (this._ccb) this.onFrameChange.remove(this._ccb); this._ccb = f; if (f) this.onFrameChange.add(f); }
  add(name, list, fps = 24, loop = true, flipX = false, flipY = false) {
    if (list && typeof list[0] === 'number') { const all = this._frames(); list = list.map(i => all[i]).filter(Boolean); }
    return super.add(name, list || [], fps, loop, flipX, flipY);
  }
  addByPrefix(name, prefix, fps = 24, loop = true, flipX = false, flipY = false) { return prefix != null && super.addByPrefix(name, prefix, fps ?? 24, loop ?? true, flipX, flipY); }
  addByIndices(name, prefix, idx, postfix = '', fps = 24, loop = true, flipX = false, flipY = false) { const r = super.addByIndices(name, prefix, idx, postfix || '', fps ?? 24, loop ?? true); if (r) { this.anims[name].flipX = flipX; this.anims[name].flipY = flipY; } return r; }
  getByName(n) { return this.anims[n] ? this._wrap(this.anims[n]) : null; }
  getAnimationList() { return Object.values(this.anims).map(d => this._wrap(d)); }
  getNameList() { return Object.keys(this.anims); }
  exists(n) { return !!this.anims[n]; }
  has(n) { return !!this.anims[n]; }
  remove(n) { delete this.anims[n]; if (this.cur && this.cur.name === n) this.cur = null; }
  rename(a, b) { const d = this.anims[a]; if (d) { delete this.anims[a]; d.name = b; this.anims[b] = d; } }
  destroyAnimations() { this.anims = {}; this.cur = null; }
  copyFrom(o) { this.anims = { ...o.anims }; if (o.cur) { this.cur = { ...o.cur }; this._apply(); } return this; }
  play(name, force = false, reversed = false, frame = 0) {
    if (name == null) { this.stop(); return; }
    if (!this.anims[name]) { return; }
    if (frame < 0) frame = Math.floor(Math.random() * this.anims[name].frames.length);
    super.play(name, force, reversed, frame);
    const c = this.cur; if (this._chg && c) this._chg(c.name, c.frame, c.frame);
  }
  reset() { if (this.cur) { this.cur.frame = 0; this.cur.t = 0; this.cur.finished = false; this._apply(); } }
  finish() { if (this.cur) { this.cur.frame = this.cur.def.frames.length - 1; this.cur.finished = true; this._apply(); } }
  pause() { this.paused = true; } resume() { this.paused = false; }
  // The animation object scripts hold: reads and writes go to the live state while it is the current one
  _wrap(def) {
    if (def._w) return def._w;
    const ctl = this, on = () => ctl.cur && ctl.cur.def === def;
    const w = {
      get name() { return def.name; }, get numFrames() { return def.frames.length; }, get frames() { return def.frames; }, get parent() { return ctl; },
      get frameRate() { return def.fps; }, set frameRate(v) { def.fps = v; }, get looped() { return def.loop; }, set looped(v) { def.loop = v; }, get loop() { return def.loop; }, set loop(v) { def.loop = v; },
      get flipX() { return def.flipX; }, set flipX(v) { def.flipX = v; if (on()) ctl.spr.animFlipX = v; }, get flipY() { return def.flipY; }, set flipY(v) { def.flipY = v; if (on()) ctl.spr.animFlipY = v; },
      get finished() { return on() ? ctl.cur.finished : true; }, set finished(v) { if (on()) ctl.cur.finished = v; }, get paused() { return ctl.paused; }, set paused(v) { ctl.paused = v; }, get reversed() { return on() && !!ctl.cur.reversed; },
      get curFrame() { return on() ? ctl.cur.frame : 0; }, set curFrame(v) { if (on()) ctl.curFrame = v; }, get curIndex() { return this.curFrame; }, get duration() { return def.frames.length / (def.fps || 1); },
      play(f = false, r = false, fr = 0) { ctl.play(def.name, f, r, fr); }, stop() { if (on()) ctl.stop(); }, pause() { ctl.pause(); }, resume() { ctl.resume(); }, finish() { if (on()) ctl.finish(); }, reset() { if (on()) ctl.reset(); }, restart() { ctl.play(def.name, true); },
    };
    Object.defineProperty(def, '_w', { value: w, writable: true }); return w;
  }
  get curAnim() { return this.cur ? this._wrap(this.cur.def) : null; }
  set curAnim(v) { this.cur = null; }
  get name() { return this.cur ? this.cur.name : null; } set name(n) { this.play(n); }
  get frameIndex() { const f = this._frames(); return Math.max(0, f.indexOf(this.spr.frame)); }
  set frameIndex(i) { const f = this._frames()[i]; if (f) { this.cur = null; this.spr.setFrame(f); } }
  get frameName() { const f = this.spr.frame; return f && f.name ? f.name : ''; }
  set frameName(n) { const f = this._frames().find(x => x.name === n); if (f) { this.cur = null; this.spr.setFrame(f); } }
  update(dt) {
    const c = this.cur, f0 = c && c.frame; super.update(dt * (this.timeScale ?? 1));
    if (this._chg && this.cur === c && c && c.frame !== f0) this._chg(c.name, c.frame, c.frame);
  }
  destroy() { }
}

// ---------------------------------------------------------------- blend modes
const BLEND = ['lighter', null, 'darken', 'difference', null, 'hard-light', 'difference', null, 'lighten', 'multiply', null, 'overlay', 'screen', null, 'subtract'];
const BLEND_NAMES = { add: 'lighter', multiply: 'multiply', screen: 'screen', subtract: 'subtract', lighten: 'lighten', darken: 'darken', overlay: 'overlay', difference: 'difference', hardlight: 'hard-light', invert: 'difference' };
const CANVAS_OPS = new Set(Object.values(BLEND_NAMES));
export const blendOf = v => v == null ? null : typeof v === 'number' ? BLEND[v] || null : CANVAS_OPS.has(v) ? v : BLEND_NAMES[String(v).toLowerCase()] || null;

const RAD = Math.PI / 180;
const pointOf = (o, k, v, x = 0, y = 0) => { const p = o[k] || (o[k] = new Point(x, y)); if (v) { p.x = v.x ?? 0; p.y = v.y ?? 0; } return p; };

// ---------------------------------------------------------------- everything FlxSprite has beyond gfx.js Sprite
export const Cne = Base => class extends Base {
  get color() { return this._c32 ?? 0xFFFFFF; }
  set color(v) { v = v == null ? 0xFFFFFF : typeof v === 'string' ? parseColor(v) : v; this._c32 = v | 0; this._color = v & 0xFFFFFF; }
  get blend() { return this._blend || null; } set blend(v) { this._blend = blendOf(v); }
  get shader() { return this._shader || null; } set shader(v) { this._shader = v && v.idleShader ? null : v; }
  get velocity() { return super.velocity; } set velocity(p) { super.velocity = p; }
  get skew() { return pointOf(this, '_skew'); } set skew(v) { pointOf(this, '_skew', v); }
  get maxVelocity() { return pointOf(this, '_maxv', null, 10000, 10000); } set maxVelocity(v) { pointOf(this, '_maxv', v); }
  get drag() { return pointOf(this, '_drag'); } set drag(v) { pointOf(this, '_drag', v); }
  get graphic() { const f = this.frame, s = this; return this._gfx || (this._gfx = { get width() { const f = s.frame; return f && f.img ? f.img.width : s.frameWidth; }, get height() { const f = s.frame; return f && f.img ? f.img.height : s.frameHeight; }, get bitmap() { return s.frame && s.frame.img; }, get key() { return s.frame && s.frame.img ? s.frame.img.path : null; }, persist: false, destroyOnNoUse: false }); }
  set graphic(v) { }
  get pixels() { return this.frame && this.frame.img || this; } set pixels(v) { if (v) this.loadGraphic(v.c || v); }
  get colorTransform() {
    const s = this; if (this._ct) return this._ct;
    // Setting .color paints the whole picture in one colour, like OpenFL's ColorTransform
    return this._ct = { redMultiplier: 1, greenMultiplier: 1, blueMultiplier: 1, redOffset: 0, greenOffset: 0, blueOffset: 0, alphaOffset: 0, get alphaMultiplier() { return s.alpha; }, set alphaMultiplier(v) { s.alpha = v; }, get color() { return this._c || 0; }, set color(v) { this._c = v; this.redMultiplier = this.greenMultiplier = this.blueMultiplier = 0; this.redOffset = (v >> 16) & 255; this.greenOffset = (v >> 8) & 255; this.blueOffset = v & 255; } };
  }
  setColorTransform(r = 1, g = 1, b = 1, a = 1, ro = 0, go = 0, bo = 0, ao = 0) { const c = this.colorTransform; c.redMultiplier = r; c.greenMultiplier = g; c.blueMultiplier = b; c.redOffset = ro; c.greenOffset = go; c.blueOffset = bo; this.alpha = a; }
  get useDefaultAntialiasing() { return true; }
  updateColorTransform() { }
  kill() { this.exists = false; this.alive = false; }
  revive() { this.exists = true; this.alive = true; }
  reset(x, y) { this.x = x; this.y = y; if (this._velocity) this._velocity.set(0, 0); this.revive(); }
  setSize(w, h) { this.width = w; this.height = h; }
  getMidpoint(p) { return (p || new Point()).set(this.x + this.width / 2, this.y + this.height / 2); }
  getGraphicMidpoint(p) { return (p || new Point()).set(this.x + this.frameWidth / 2, this.y + this.frameHeight / 2); }
  getPosition(p) { return (p || new Point()).set(this.x, this.y); }
  setPosition(x = 0, y = 0) { this.x = x; this.y = y; return this; }
  getScreenPosition(p, cam) { cam = cam || (this.cameras && this.cameras[0]) || hx.FlxG.camera; return (p || new Point()).set(this.x - cam.scroll.x * this.scrollFactor.x, this.y - cam.scroll.y * this.scrollFactor.y); }
  getScreenBounds() { const p = this.getScreenPosition(); return new hx.FlxRect(p.x, p.y, this.width, this.height); }
  getHitbox() { return new hx.FlxRect(this.x, this.y, this.width, this.height); }
  isOnScreen() { return this.exists && this.visible; }
  overlaps(o) { return o && this.x < o.x + o.width && o.x < this.x + this.width && this.y < o.y + o.height && o.y < this.y + this.height; }
  overlapsPoint(p) { return p.x >= this.x && p.x < this.x + this.width && p.y >= this.y && p.y < this.y + this.height; }
  screenCenter(axes) {
    if (typeof axes === 'number') axes = ['', 'x', 'y', '', '', '', '', '', '', '', '', '', '', '', '', '', 'y', 'xy'][axes] ?? 'xy'; // FlxAxes X 0x01, Y 0x10, XY 0x11
    return super.screenCenter(axes ?? 'xy');
  }
  setGraphicSize(w = 0, h = 0) { super.setGraphicSize(w, h); return this; }
  centerOffsets(adjust = false) { super.centerOffsets(); if (adjust) { this.x += this.offset.x; this.y += this.offset.y; } }
  scaleOnce() { }
  update(dt) {
    if (this._drag && this._velocity) for (const k of ['x', 'y']) { const d = this._drag[k] * dt, v = this._velocity[k]; if (d && !(this._acceleration && this._acceleration[k])) this._velocity[k] = Math.abs(v) <= d ? 0 : v - Math.sign(v) * d; }
    if (this.angularAcceleration) this.angularVelocity = (this.angularVelocity || 0) + this.angularAcceleration * dt;
    super.update(dt);
  }
  applyTransform(c, cam) {
    const zf = this.zoomFactor ?? 1, af = this.angleFactor ?? 1;
    if (zf !== 1 || af !== 1) {
      const cx = cam.width / 2, cy = cam.height / 2, s = Math.max(0, (1 - zf) / (cam.zoom || 1) + zf);
      c.translate(cx, cy); if (af !== 1 && cam.angle) c.rotate(-cam.angle * (1 - af) * RAD); c.scale(s, s); c.translate(-cx, -cy);
    }
    const o = this.origin, k = this._skew, fo = this.frameOffset;
    c.translate(this.screenX(cam) + o.x, this.screenY(cam) + o.y);
    const fa = this.frameOffsetAngle;
    if (this.angle) c.rotate(this.angle * RAD);
    if (k && (k.x || k.y)) c.transform(1, Math.tan(k.y * RAD), Math.tan(k.x * RAD), 1, 0, 0);
    c.scale(this.scale.x * (this._mirror ? -1 : 1), this.scale.y);
    if (fo && (fo.x || fo.y)) c.translate(-fo.x, -fo.y);
    c.translate(-o.x, -o.y);
  }
  drawFrame(c, f) {
    const t = this._ct;
    if (t && (t.redMultiplier !== 1 || t.greenMultiplier !== 1 || t.blueMultiplier !== 1 || t.redOffset || t.greenOffset || t.blueOffset) && f && f.img) { const cv = transformed(f, t); if (cv) c.drawImage(cv, f.offX, f.offY, f.dw, f.dh); return; }
    super.drawFrame(c, f);
  }
  destroy() { this.exists = false; this.alive = false; }
};
const ctCache = new WeakMap();
function transformed(f, t) {
  const key = [t.redMultiplier, t.greenMultiplier, t.blueMultiplier, t.redOffset, t.greenOffset, t.blueOffset].join(); let e = ctCache.get(f);
  if (e && e.key === key) return e.c;
  if (f.img.lazy && !f.img.bmp) { f.img.load(); return null; }
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(f.dw)); c.height = Math.max(1, Math.ceil(f.dh)); const x = c.getContext('2d');
  const s = new Sprite(); s.setFrame({ ...f, offX: 0, offY: 0 });
  Sprite.prototype.drawFrame.call(s, x, s.frame);
  const b = (v) => Math.round(Math.max(0, Math.min(255, v)));
  if (t.redMultiplier !== 1 || t.greenMultiplier !== 1 || t.blueMultiplier !== 1) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 1; x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${b(t.redMultiplier * 255)},${b(t.greenMultiplier * 255)},${b(t.blueMultiplier * 255)})`; x.fillRect(0, 0, c.width, c.height); }
  if (t.redOffset > 0 || t.greenOffset > 0 || t.blueOffset > 0) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgb(${b(t.redOffset)},${b(t.greenOffset)},${b(t.blueOffset)})`; x.fillRect(0, 0, c.width, c.height); }
  x.globalCompositeOperation = 'destination-in'; Sprite.prototype.drawFrame.call(s, x, s.frame);
  ctCache.set(f, { key, c }); return c;
}

export class FlxSprite extends Cne(Sprite) {
  constructor(x = 0, y = 0, g = null) { super(x ?? 0, y ?? 0); this.alive = true; this.ID = 0; this.moves = true; this.extra = new HMap(); this.animation = new CAnim(this); if (g != null) this.loadGraphic(g); }
  loadGraphic(g, animated = false, w = 0, h = 0) {
    if (g && g.img && !g.lazy) g = g.img;
    if (g && g.frame && g.frame.img) g = g.frame.img;
    const im = typeof g === 'string' || (g && g.lazy) ? image(g) : g;
    if (!im) return this;
    this.animation.anims = {}; this.animation.cur = null;
    this.solid = null; super.loadGraphic(im, animated, w, h);
    return this;
  }
  setFrames(v) {
    if (typeof v === 'string') v = atlas(v);
    this.animation && (this.animation.anims = {}, this.animation.cur = null);
    this.solid = null; return super.setFrames(v);
  }
  makeGraphic(w, h, color = 0xFFFFFFFF) { super.makeGraphic(Math.floor(w), Math.floor(h), color); this.fillAlpha = typeof color === 'number' ? ((color >>> 24) & 255) / 255 : 1; return this; }
  makeSolid(w, h, color = 0xFFFFFFFF) { this.makeGraphic(1, 1, color); this.scale.set(w, h); this.updateHitbox(); return this; }
  loadGraphicFromSprite(s) { this.setFrames(s.frames); this.animation.copyFrom(s.animation); return this; }
  clone() { return new FlxSprite().loadGraphicFromSprite(this); }
  get numFrames() { return this.frames ? this.frames.length : 0; }
  dirtyPixels() { } updateFramePixels() { } drawFrame2() { }
}
// A gradient picture (FlxGradient.createGradientFlxSprite, stage boxes)
export function gradientSprite(w, h, colors, chunk = 1, rotation = 90) {
  const s = new FlxSprite(), c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); const x = c.getContext('2d');
  const a = rotation * RAD, dx = Math.cos(a) * c.width / 2, dy = Math.sin(a) * c.height / 2, g = x.createLinearGradient(c.width / 2 - dx, c.height / 2 - dy, c.width / 2 + dx, c.height / 2 + dy);
  colors.forEach((k, i) => g.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, cssColor(k & 0xFFFFFF, ((k >>> 24) & 255) / 255)));
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); c.src = 'gradient' + w + ',' + h + colors.join();
  s.setFrames([new Frame(c, 'main', 0, 0, c.width, c.height)]); return s;
}

export class FlxText extends Cne(hx.FlxText) {
  constructor(x = 0, y = 0, fw = 0, t = '', size = 8) {
    super(x ?? 0, y ?? 0, fw ?? 0, t, size); this.alive = true; this.ID = 0; this.color = 0xFFFFFFFF; this.extra = new HMap();
    const s = this; this.textField = { defaultTextFormat: { get leading() { return s.leading || 0; }, set leading(v) { s.leading = v; s._layout(); } }, setTextFormat() { }, get numLines() { return s.lines.length; } };
  }
  setFormat(font, size, color, align, bs, bc) {
    if (font) this.setFont(font);
    if (size) this.size = size; if (color != null) this.color = color;
    this.alignment = /^(left|center|right|justify)$/i.test(align || '') ? String(align).toLowerCase() : 'left';
    if (bs) this.borderStyle = String(bs).toLowerCase(); if (bc != null) this.borderColor = parseColor(bc);
    this._layout(); return this;
  }
  get borderColor() { return this._bc ?? 0; } set borderColor(v) { this._bc = typeof v === 'string' ? parseColor(v) : v & 0xFFFFFF; }
  get borderStyle() { return this._bs || 'none'; } set borderStyle(v) { this._bs = v == null ? 'none' : String(v).toLowerCase().replace('outline_fast', 'outline'); }
  get size() { return this._size; } set size(v) { this._size = v; if (this.lines) this._layout(); }
  get fieldWidth() { return this._fw || 0; } set fieldWidth(v) { this._fw = v; if (this.lines) this._layout(); }
  get alignment() { return this._al; } set alignment(v) { this._al = v == null ? 'left' : String(v).toLowerCase(); }
  get bold() { return false; } set bold(v) { } get italic() { return false; } set italic(v) { }
  _layout() {
    super._layout();
    // tighter/looser lines: TextFormat.leading
    if (this.leading) { this.lineHeight += this.leading; this.frameHeight += this.leading * this.lines.length; this.frame.fh = this.frameHeight; this.height = this.frameHeight * Math.abs(this.scale.y); this.centerOrigin(); }
  }
}
export class FunkinText extends FlxText {
  constructor(x = 0, y = 0, fw = 0, t = '', size = 16, border = true) { super(x, y, fw, t, size); this.setFont('vcr.ttf'); if (border) { this.borderStyle = 'outline'; this.borderSize = 1; this.borderColor = 0; } }
}
export class FlxBar extends Cne(Bar) {
  constructor(x = 0, y = 0, dir = 'LEFT_TO_RIGHT', w = 100, h = 10, parent = null, variable = '', min = 0, max = 100, border = false) {
    super(x, y, w, h); this.alive = true; this.direction = dir; this.min = min; this.max = max; this.parent = parent; this.parentVariable = variable; this._v = min; this.numDivisions = 100; this.extra = new HMap();
    this.emptyColors = [0xFF005100 | 0]; this.fillColors = [0xFF00F400 | 0];
  }
  get value() { const v = this.parent && this.parentVariable ? this.parent[this.parentVariable] : this._v; return Math.max(this.min, Math.min(this.max, +v || 0)); } set value(v) { this._v = v; }
  get percent() { return (this.value - this.min) / ((this.max - this.min) || 1) * 100; } set percent(p) { this._v = this.min + (this.max - this.min) * p / 100; }
  get fillDirection() { return this.direction; } set fillDirection(v) { this.direction = v; }
  get barWidth() { return this.barW; } get barHeight() { return this.barH; }
  updateValueFromParent() { } updateBar() { }
  setParent(p, v) { this.parent = p; this.parentVariable = v; } setRange(a, b) { this.min = a; this.max = b; }
  createFilledBar(e, f, border = false, bc = 0xFFFFFFFF) { this.emptyColors = [e]; this.fillColors = [f]; this.emptyImg = this.fillImg = null; this.border = border ? bc : null; return this; }
  createColoredEmptyBar(e) { this.emptyColors = [e]; return this; } createColoredFilledBar(f) { this.fillColors = [f]; return this; }
  createGradientBar(e, f) { this.emptyColors = e; this.fillColors = f; return this; }
  createImageBar(e, f, ec = 0xFF000000, fc = 0xFF00FF00) { this.emptyImg = e != null ? image(e) : null; this.fillImg = f != null ? image(f) : null; this.emptyColors = [ec]; this.fillColors = [fc]; const im = this.emptyImg || this.fillImg; if (im) { this.barW = im.width; this.barH = im.height; this.frame.fw = this.frameWidth = this.width = im.width; this.frame.fh = this.frameHeight = this.height = im.height; this.centerOrigin(); } return this; }
  updateBar() { } updateFilledBar() { } updateEmptyBar() { }
  drawFrame(c) {
    const p = this.percent / 100, w = this.barW, h = this.barH, d = String(this.direction);
    const part = (img, cols) => { if (img) { const b = img.bmp; if (b) c.drawImage(b, 0, 0, w, h); return; } c.fillStyle = this._grad(c, cols); c.fillRect(0, 0, w, h); };
    part(this.emptyImg, this.emptyColors);
    const r = d === 'RIGHT_TO_LEFT' ? [w * (1 - p), 0, w * p, h] : d === 'TOP_TO_BOTTOM' ? [0, 0, w, h * p] : d === 'BOTTOM_TO_TOP' ? [0, h * (1 - p), w, h * p] : d === 'HORIZONTAL_INSIDE_OUT' ? [w * (1 - p) / 2, 0, w * p, h] : [0, 0, w * p, h];
    c.save(); c.beginPath(); c.rect(...r); c.clip(); part(this.fillImg, this.fillColors); c.restore();
    if (this.border != null) { c.strokeStyle = cssColor(this.border & 0xFFFFFF); c.lineWidth = 1; c.strokeRect(0.5, 0.5, w - 1, h - 1); }
  }
  _grad(c, cols) { const a = k => ((k >>> 24) & 255) / 255; if (cols.length === 1) return cssColor(cols[0] & 0xFFFFFF, a(cols[0])); const g = c.createLinearGradient(0, 0, 0, this.barH); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), cssColor(k & 0xFFFFFF, a(k)))); return g; }
}
export const FlxBarFillDirection = Object.fromEntries(['LEFT_TO_RIGHT', 'RIGHT_TO_LEFT', 'TOP_TO_BOTTOM', 'BOTTOM_TO_TOP', 'HORIZONTAL_INSIDE_OUT'].map(k => [k, k]));

// ---------------------------------------------------------------- groups
export class FlxGroup extends Group {
  constructor(max = 0) { super(); this.maxSize = max | 0; this.alive = true; this.cameras = null; this.ID = 0; this.extra = new HMap(); this.persistentUpdate = false; }
  add(o) { if (!o) return null; if (!this.members.includes(o)) this.members.push(o); return o; }
  insert(i, o) { if (!o) return null; if (this.members.includes(o)) return o; this.members.splice(Math.max(0, Math.min(i | 0, this.members.length)), 0, o); return o; }
  remove(o, splice = false) { const i = this.members.indexOf(o); if (i >= 0) this.members.splice(i, 1); return o; }
  replace(a, b) { const i = this.members.indexOf(a); if (i >= 0) this.members[i] = b; return b; }
  clear() { this.members.length = 0; }
  kill() { this.exists = false; this.alive = false; } revive() { this.exists = true; this.alive = true; }
  forEach(fn) { for (const m of this.members.slice()) if (m) fn(m); }
  forEachAlive(fn) { for (const m of this.members.slice()) if (m && m.exists && m.alive !== false) fn(m); }
  forEachDead(fn) { for (const m of this.members.slice()) if (m && m.alive === false) fn(m); }
  forEachExists(fn) { this.forEachAlive(fn); } forEachOfType(t, fn) { for (const m of this.members.slice()) if (m instanceof t) fn(m); }
  countLiving() { return this.members.filter(m => m && m.exists && m.alive !== false).length; } countDead() { return this.members.length - this.countLiving(); }
  getFirstAlive() { return this.members.find(m => m && m.exists && m.alive !== false) || null; } getFirstAvailable() { return this.members.find(m => m && !m.exists) || null; } getFirstDead() { return this.members.find(m => m && m.alive === false) || null; }
  getRandom() { return this.members[Math.floor(Math.random() * this.members.length)] || null; }
  recycle(cls, make) { let o = this.members.find(m => m && !m.exists); if (o) { o.revive && o.revive(); return o; } o = make ? make() : cls ? new cls() : new FlxSprite(); return this.add(o); }
  sort(fn, order = -1) { this.members.sort((a, b) => fn(order, a, b)); }
  update(dt) { for (const m of this.members.slice()) if (m && m.exists && m.active !== false && m.update) m.update(dt); }
  destroy() { this.exists = false; for (const m of this.members.slice()) if (m && m.destroy) m.destroy(); this.members.length = 0; }
}
export class FlxSpriteGroup extends FlxGroup {
  constructor(x = 0, y = 0, max = 0) { super(max); this._x = x; this._y = y; this._ang = 0; this.scale = new Point(1, 1); this.offset = new Point(); this.origin = new Point(); }
  get group() { return this; }
  _pre(o) { if ('x' in o) { o.x += this.x; o.y += this.y; } if (o.scrollFactor && this._sf) { o.scrollFactor.x = this._sf.x; o.scrollFactor.y = this._sf.y; } if (this._cams) o.cameras = this._cams; }
  add(o) { if (o && !this.members.includes(o)) this._pre(o); return super.add(o); }
  insert(i, o) { if (o && !this.members.includes(o)) this._pre(o); return super.insert(i, o); }
  remove(o, splice) { if (o && this.members.includes(o) && 'x' in o) { o.x -= this.x; o.y -= this.y; } return super.remove(o, splice); }
  get cameras() { return this._cams || null; } set cameras(v) { this._cams = v; if (this.members) for (const m of this.members) if (m) m.cameras = v; }
  get scrollFactor() { if (!this._sf) { const g = this; this._sf = new Point(1, 1); this._sf.set = (x = 0, y = 0) => { g._sf.x = x; g._sf.y = y; for (const m of g.members) if (m && m.scrollFactor) { m.scrollFactor.x = x; m.scrollFactor.y = y; } return g._sf; }; } return this._sf; }
  set scrollFactor(v) { if (v && this.members) this.scrollFactor.set(v.x, v.y); }
  get angle() { return this._ang; } set angle(v) { const d = v - this._ang; this._ang = v; for (const m of this.members) if (m && 'angle' in m) m.angle += d; }
  get color() { return this._gc ?? 0xFFFFFF; } set color(v) { this._gc = v; for (const m of this.members) if (m) m.color = v; }
  set shader(v) { this._shader = v; for (const m of this.members) if (m) m.shader = v; } get shader() { return this._shader || null; }
  set antialiasing(v) { this._aa = v; for (const m of this.members) if (m) m.antialiasing = v; } get antialiasing() { return this._aa ?? true; }
  _box(k, s) { let a = Infinity, b = -Infinity; for (const m of this.members) if (m && m[s] != null) { a = Math.min(a, m[k]); b = Math.max(b, m[k] + m[s]); } return b > a ? b - a : 0; }
  get width() { return this._box('x', 'width'); } set width(v) { } get height() { return this._box('y', 'height'); } set height(v) { }
  setPosition(x = 0, y = 0) { this.x = x; this.y = y; }
  screenCenter(axes) { if (axes == null || axes === 0x11 || axes === 'xy' || axes === 'x' || axes === 1) this.x = (W - this.width) / 2; if (axes == null || axes === 0x11 || axes === 'xy' || axes === 'y' || axes === 16) this.y = (H - this.height) / 2; return this; }
  updateHitbox() { } centerOffsets() { } setGraphicSize() { }
  getMidpoint() { return new Point(this.x + this.width / 2, this.y + this.height / 2); }
}

// ---------------------------------------------------------------- cameras
export class CCamera extends Camera {
  constructor(x = 0, y = 0, w = 0, h = 0, zoom = 0) {
    super('cam'); this.x = x; this.y = y; this.width = w > 0 ? w : W; this.height = h > 0 ? h : H; this.zoom = zoom || 1; this.initialZoom = this.zoom; this.exists = true; this.active = true;
    this.scroll = new Point(); this.targetOffset = new Point(); this.bgColor = 0xFF000000 | 0; this.color = 0xFFFFFF; this.zoomMultiplier = 1; this.followEnabled = true; this.antialiasing = true; this.noFlip = []; this.pixelPerfectRender = false; this.flipY = false;
    this.host = null; this.style = 0; this.extra = new HMap();
  }
  get drawAlpha() { return this.alpha; }
  get filtersOn() { return this.filtersEnabled && !!this.filters && this.filters.some(f => { const s = f && (f.shader || f); return s && s.program && !(s.idle && s.idle()); }); }
  setFilters(f) { this.filters = f ? f.slice() : null; }
  get _filters() { return this.filters || (this.filters = []); } set _filters(v) { this.filters = v; }
  addShader(s) { if (s && !s.idleShader) this.filters = [...(this.filters || []), s]; return s; }
  removeShader(s) { const l = this.filters || [], i = l.indexOf(s); this.filters = l.filter(x => x !== s); return i >= 0; }
  follow(t, style = 0, lerp = 1) { this.target = t; this.followLerp = lerp ?? 1; this.style = style; }
  snapToTarget() { if (this.target) this.scroll.set(this._tx(), this._ty()); }
  _tx() { return this.target.x + (this.target.width || 0) / 2 + this.targetOffset.x - this.width / 2; } _ty() { return this.target.y + (this.target.height || 0) / 2 + this.targetOffset.y - this.height / 2; }
  focusOn(p) { this.scroll.set(p.x - this.width / 2, p.y - this.height / 2); }
  setPosition(x, y) { this.x = x; this.y = y; } setSize(w, h) { this.width = w; this.height = h; } setScale(x) { this.zoom = x; } setScrollBounds() { }
  shake(i = 0.05, d = 0.5, cb = null, force = true, axes = 'xy') { if (!force && this._shake) return; this._shake = { intensity: i, duration: d, axes: typeof axes === 'number' ? ['', 'x'][axes] ?? (axes === 16 ? 'y' : 'xy') : axes || 'xy', cb }; }
  flash(color = 0xFFFFFFFF, d = 1, cb = null, force = false) { if (!force && this._flash) return; this._flash = { color: parseColor(color), a: aOf(color), duration: Math.max(d, 1e-6), alpha: 1, cb }; }
  fade(color = 0xFF000000, d = 1, fadeIn = false, cb = null, force = false) { if (!force && this._fade && !this._fade.done) return; this._fade = { color: parseColor(color), a: aOf(color), duration: Math.max(d, 1e-6), fadeIn, alpha: fadeIn ? 0.999999 : 1e-6, cb }; }
  stopFX() { this._flash = this._fade = this._shake = null; } stopFade() { this._fade = null; } stopFlash() { this._flash = null; } stopShake() { this._shake = null; }
  get _fxFadeAlpha() { return this._fade ? this._fade.alpha : 0; } set _fxFadeAlpha(v) { if (v <= 0) this._fade = null; else if (this._fade) this._fade.alpha = v; }
  get _fxFlashAlpha() { return this._flash ? this._flash.alpha : 0; } set _fxFlashAlpha(v) { if (v <= 0) this._flash = null; else if (this._flash) this._flash.alpha = v; }
  fill(color) { }
  containsPoint(p) { return p.x >= 0 && p.x < this.width && p.y >= 0 && p.y < this.height; }
  update(dt) {
    if (this.target && this.followEnabled) {
      const t = this.followLerp >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, this.followLerp), dt * 60);
      this.scroll.x += (this._tx() - this.scroll.x) * t; this.scroll.y += (this._ty() - this.scroll.y) * t;
    }
    this.shakeX = this.shakeY = 0;
    const s = this._shake;
    if (s) { s.duration -= dt; if (s.duration <= 0) { this._shake = null; if (s.cb) s.cb(); } else { if (s.axes.includes('x')) this.shakeX = (Math.random() * 2 - 1) * s.intensity * this.width; if (s.axes.includes('y')) this.shakeY = (Math.random() * 2 - 1) * s.intensity * this.height; } }
    const f = this._flash; if (f) { f.alpha -= dt / f.duration; if (f.alpha <= 0) { if (this._flash === f) this._flash = null; if (f.cb) f.cb(); } }
    const d = this._fade;
    if (d && !d.done) { d.alpha += (d.fadeIn ? -1 : 1) * dt / d.duration; if (d.fadeIn ? d.alpha <= 0 : d.alpha >= 1) { d.alpha = d.fadeIn ? 0 : 1; d.done = true; if (d.cb) d.cb(); } }
  }
  // A camera with filters needs its own picture; the others are drawn straight on top of the one below, as Flixel does
  begin() {
    const c = this.host ? this.host.ctx : this.ctx; this._c = c;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (!this.host) { const el = this.el, r = this.res || 1, ew = Math.round(view.w * r), eh = Math.round(view.h * r); if (el.width !== ew || el.height !== eh) { el.width = ew; el.height = eh; } c.clearRect(0, 0, view.w, view.h); }
    c.save();
    c.translate(view.ox + this.x, view.oy + this.y);
    if (this.x || this.y || this.width !== W || this.height !== H) { c.beginPath(); c.rect(0, 0, this.width, this.height); c.clip(); }
    const bg = this.bgColor, a = bg == null ? 0 : aOf(bg) * this.alpha; if (!this.host) this.blank = true; if (a > 0) { (this.host || this).blank = false; c.fillStyle = cssColor(bg & 0xFFFFFF, a); c.fillRect(-view.ox, -view.oy, Math.max(this.width, view.w), Math.max(this.height, view.h)); }
    const cw = this.width / 2, ch = this.height / 2, z = this.zoom * this.zoomMultiplier;
    c.translate(cw + this.shakeX, ch + this.shakeY); if (this.angle) c.rotate(this.angle * RAD); c.scale(z, this.flipY ? -z : z); c.translate(-cw, -ch);
    return c;
  }
  end() {
    const c = this._c; c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (const f of [this._flash, this._fade]) if (f && f.alpha > 0) { (this.host || this).blank = false; c.fillStyle = cssColor(f.color, Math.min(1, f.alpha) * f.a * this.alpha); c.fillRect(0, 0, view.w, view.h); }
  }
  destroy() { this.exists = false; }
}
const aOf = c => typeof c === 'number' ? ((c >>> 24) & 255) / 255 : 1;
export class HudCamera extends CCamera { constructor(...a) { super(...a); this.downscroll = false; } }

// ---------------------------------------------------------------- FunkinSprite
let animTypes = { none: 'NONE', beat: 'BEAT', onbeat: 'BEAT', loop: 'LOOP' };
export const animType = (s, d = 'NONE') => animTypes[String(s).toLowerCase()] || d;
export class FunkinSprite extends FlxSprite {
  constructor(x = 0, y = 0, g = null) {
    super(x, y); this.name = null; this.beatAnims = []; this.beatInterval = 2; this.beatOffset = 0; this.skipNegativeBeats = false; this.animOffsets = new HMap(); this.animDatas = new HMap(); this.spriteAnimType = 'NONE';
    this.lastAnimContext = 'DANCE'; this.zoomFactor = 1; this.angleFactor = 1; this.frameOffset = new Point(); this.debugMode = false; this._loopDone = null;
    if (g != null) { if (typeof g === 'string') this.loadSprite(g); else this.loadGraphic(g); }
  }
  loadSprite(p) { const f = hasAtlas(p) ? atlas(p) : null; if (f) this.frames = f; else this.loadGraphic(p); return this; }
  loadAnimatedGraphic(p) { if (hasAtlas(p)) { this.frames = atlas(p); this.animation.add('idle', this.frames.map((f, i) => i), 24, true); this.animation.play('idle'); } else this.loadGraphic(p); return this; }
  addAnim(name, prefix, fps = 24, loop, forced, indices, x = 0, y = 0, type) {
    addAnimToSprite(this, { name, anim: prefix, fps: fps ?? 24, loop: loop ?? (type || this.spriteAnimType) === 'LOOP', animType: type || 'NONE', x: x ?? 0, y: y ?? 0, indices: indices || [], forced }); }
  addOffset(name, x = 0, y = 0) { this.animOffsets.set(name, new Point(x, y)); }
  switchOffset(a, b) { const o = this.animOffsets, t = o.get(a); o.set(a, o.get(b)); o.set(b, t); }
  getAnimOffset(n) { return this.animOffsets.get(n) || new Point(); }
  hasAnim(n) { return this.animation.exists(n); } hasAnimation(n) { return this.hasAnim(n); }
  getAnimName() { return this.animation.name; } isAnimFinished() { return this.animation.finished; } isAnimReversed() { return !!(this.animation.cur && this.animation.cur.reversed); }
  getNameList() { return this.animation.getNameList(); } stopAnim() { this.animation.stop(); } removeAnim(n) { this.animation.remove(n); } isAnimAtEnd() { return this.animation.finished; }
  get globalCurFrame() { return this.animation.curFrame; } set globalCurFrame(v) { this.animation.curFrame = v; }
  playAnim(name, force, context = 'NONE', reversed = false, frame = 0) {
    if (name == null || !this.hasAnim(name)) return false;
    if (force == null) { const d = this.animDatas.get(name); force = !!(d && d.forced); }
    this.animation.play(name, force, !!reversed, frame || 0);
    const o = this.animOffsets.get(name); this.frameOffset.set(o ? o.x : 0, o ? o.y : 0);
    this.lastAnimContext = context || 'NONE'; this._loopDone = null;
    return true;
  }
  update(dt) {
    super.update(dt);
    const n = this.animation.name;
    if (n && this.animation.finished && this._loopDone !== n && !n.endsWith('-loop')) { this._loopDone = n; if (this.hasAnim(n + '-loop')) this.playAnim(n + '-loop', null, this.lastAnimContext); }
  }
  beatHit(b) {
    if (this.lastAnimContext === 'LOCK' || !this.beatAnims.length || (this.skipNegativeBeats && b < 0)) return;
    const k = b + this.beatOffset, i = this.beatInterval || 1; if (k % i !== 0) return;
    const n = this.beatAnims.length, a = this.beatAnims[((Math.floor(k / i) % n) + n) % n]; this.playAnim(a.name, a.forced);
  }
  stepHit() { } measureHit() { }
}
const startsAny = (n, l) => l.some(p => n.startsWith(p));
export function addAnimToSprite(s, d) {
  if (d.name == null) return false;
  if (!(d.fps > 0)) d.fps = 24;
  if (d.indices && d.indices.length) { if (d.anim == null) s.animation.add(d.name, d.indices, d.fps, d.loop); else s.animation.addByIndices(d.name, d.anim, d.indices, '', d.fps, d.loop); } else s.animation.addByPrefix(d.name, d.anim, d.fps, d.loop);
  if (s.addOffset) s.addOffset(d.name, d.x, d.y);
  if (s instanceof FunkinSprite) {
    const forced = d.forced ?? (s.isCharacter && startsAny(d.name, ['idle', 'danceLeft', 'danceRight']) ? false : s.spriteAnimType === 'BEAT');
    if (d.animType === 'BEAT') s.beatAnims.push({ name: d.name, forced }); else if (d.animType === 'LOOP') s.playAnim(d.name, forced);
    s.animDatas.set(d.name, d);
  }
  return true;
}

// ---------------------------------------------------------------- XML
export function parseXML(src) {
  src = String(src).replace(/^\uFEFF/, '').replace(/<!DOCTYPE[^>]*>/i, '').trim();
  let doc = new DOMParser().parseFromString(src, 'text/xml');
  // Haxe's parser is lenient: bare ampersands and comments before the header are accepted
  if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(src.replace(/<\?xml[^>]*\?>/, '').replace(/&(?!\w+;|#)/g, '&amp;').trim(), 'text/xml');
  // ...and so are attributes with no space between them and a bare < inside a value
  if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(src.replace(/<\?xml[^>]*\?>/, '').replace(/&(?!\w+;|#)/g, '&amp;').replace(/(=\s*)"([^"]*)"(?=[A-Za-z_])/g, '$1"$2" ').replace(/="([^"]*)"/g, (m, v) => `="${v.replace(/</g, '&lt;')}"`).trim(), 'text/xml');
  if (doc.querySelector('parsererror')) { console.warn('[cne] unreadable XML', src.slice(0, 80)); return null; }
  return wrap(doc.documentElement);
}
const xmls = new WeakMap();
// The parts of Haxe's Access/Xml that scripts read: node.get('x'), node.exists('x'), node.att.x, node.has.x, node.name, node.elements
export function wrap(el) {
  if (!el) return null; let n = xmls.get(el); if (n) return n;
  n = { el, name: el.nodeName, nodeName: el.nodeName, get: k => el.getAttribute(k), exists: k => el.hasAttribute(k), set: (k, v) => el.setAttribute(k, v), remove: k => el.removeAttribute(k),
    att: new Proxy({}, { get: (t, k) => el.getAttribute(k), has: (t, k) => el.hasAttribute(k) }), has: new Proxy({}, { get: (t, k) => el.hasAttribute(k) }), attributes: () => iter([...el.attributes].map(a => a.name)), getAtt: k => el.getAttribute(k),
    get x() { return n; }, get kids() { return [...el.children].map(wrap); }, get innerData() { return el.textContent; }, toString: () => el.outerHTML };
  Object.defineProperty(n, 'elements', { value: Object.assign(() => iter(n.kids), { [Symbol.iterator]: () => n.kids[Symbol.iterator]() }) });
  xmls.set(el, n); return n;
}
const num = (n, k) => { const v = parseFloat(n.get(k)); return n.exists(k) && !isNaN(v) ? v : null; };
export { num as xmlNum };
export const colorOf = (s, d = null) => { if (s == null) return d; const m = hx.FlxColor[String(s).toUpperCase()]; if (typeof m === 'number') return m; s = String(s).trim().replace(/^#|^0x/i, ''); const v = parseInt(s, 16); return isNaN(v) ? d : s.length > 6 ? v | 0 : (v | 0xFF000000) | 0; };
export function parseRange(s) { const out = []; for (const p of String(s).split(',')) { const m = /^\s*(\d+)\s*(?:\.\.\.?|-|:)\s*(\d+)\s*$/.exec(p); if (m) { const a = +m[1], b = +m[2]; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(i); } else if (p.trim() !== '' && !isNaN(+p)) out.push(+p); } return out; }
export function applyProperty(o, p) {
  const n = p.get('name'), t = (p.get('type') || '').toLowerCase(), v = p.get('value'); if (n == null || v == null) return;
  const val = /^(f|float|number)$/.test(t) ? parseFloat(v) : /^(i|int|integer)$/.test(t) ? parseInt(v, 10) : /^(c|color)$/.test(t) ? colorOf(v) : /^(b|bool|boolean)$/.test(t) ? v.toLowerCase() === 'true' : v;
  const k = n.split('.'); while (k.length > 1) { o = o && o[k.shift()]; } if (o) try { o[k[0]] = val; } catch (e) { }
}
export function addXMLAnimation(s, a, loop = false) {
  addAnimToSprite(s, { name: a.get('name'), anim: a.get('anim'), fps: num(a, 'fps') ?? 24, loop: a.exists('loop') ? a.get('loop') === 'true' : loop, animType: a.exists('type') ? animType(a.get('type'), s.spriteAnimType) : s.spriteAnimType || 'NONE', x: num(a, 'x') ?? 0, y: num(a, 'y') ?? 0, indices: a.exists('indices') ? parseRange(a.get('indices')) : [], forced: a.exists('forced') ? a.get('forced') === 'true' : null });
}
export function loadSpriteFromXML(s, n, folder = '', def = 'BEAT', load = true) {
  s.name = n.get('name'); s.antialiasing = true;
  if (load) { const p = folder + (n.get('sprite') ?? s.name); s.loadSprite('images/' + p); }
  s.spriteAnimType = n.exists('type') ? animType(n.get('type'), def) : def;
  const set = (k, fn) => { const v = num(n, k); if (v != null) fn(v); };
  set('x', v => s.x = v); set('y', v => s.y = v); set('scroll', v => s.scrollFactor.set(v, v)); set('scrollx', v => s.scrollFactor.x = v); set('scrolly', v => s.scrollFactor.y = v);
  set('skewx', v => s.skew.x = v); set('skewy', v => s.skew.y = v); if (n.exists('antialiasing')) s.antialiasing = n.get('antialiasing') === 'true';
  set('width', v => s.width = v); set('height', v => s.height = v); set('scale', v => s.scale.set(v, v)); set('scalex', v => s.scale.x = v); set('scaley', v => s.scale.y = v);
  set('graphicSize', v => s.setGraphicSize(v, v)); set('graphicSizex', v => s.setGraphicSize(v)); set('graphicSizey', v => s.setGraphicSize(0, v));
  if (n.exists('flipX')) s.flipX = n.get('flipX') === 'true'; if (n.exists('flipY')) s.flipY = n.get('flipY') === 'true'; if (n.get('updateHitbox') === 'true') s.updateHitbox();
  set('zoomfactor', v => s.zoomFactor = v); set('anglefactor', v => s.angleFactor = v); set('alpha', v => s.alpha = v); if (n.exists('color')) s.color = colorOf(n.get('color'), -1); if (n.exists('blend')) s.blend = n.get('blend'); set('angle', v => s.angle = v);
  if (n.exists('playOnCountdown')) s.skipNegativeBeats = n.get('playOnCountdown') === 'true'; set('beatInterval', v => s.beatInterval = v | 0); set('interval', v => s.beatInterval = v | 0); set('beatOffset', v => s.beatOffset = v | 0);
  const anims = n.kids.filter(k => k.name === 'anim');
  if (anims.length) for (const a of anims) addXMLAnimation(s, a);
  else if (s.frames && s.frames.length) addAnimToSprite(s, { name: 'idle', anim: null, fps: 24, loop: s.spriteAnimType === 'LOOP', animType: s.spriteAnimType, x: 0, y: 0, indices: s.frames.map((f, i) => i) });
  return s;
}

// ---------------------------------------------------------------- shaders
class CneShader extends RuntimeShader {
  constructor(frag, name) { super(frag); this.name = name; }
  hset(k, v) { this.set(k, v); } hget(k) { return this.get(k); }
}
const shaderText = new Map();
export let shaderPatches = {}; // name -> (source) => source: cheaper versions of the heaviest shaders
export function CustomShader(name) {
  let src = shaderText.get(name);
  if (src === undefined) { src = text('shaders/' + name + '.frag'); if (src == null) warnOnce('missing shader', name); else if (shaderPatches[name]) src = shaderPatches[name](src); shaderText.set(name, src); }
  const s = new CneShader(src || 'void main() { gl_FragColor = texture2D(bitmap, openfl_TextureCoordv); }', name);
  if (src == null) s.idleShader = true;
  s.blankSafe = /^(bloom|saturation|isaacPixelate|fishEye|glitching|waterDistortion)$/.test(name); // draws nothing on an empty camera
  if (name === 'bloom' && src && src.includes('brightnessApply')) {
    s.idle = () => s.get('brightness') === 1 && !s.get('size');
    // blur loop at quarter size, picture itself at full size
    s.split = { soft: new RuntimeShader(src.replace(/gl_FragColor = color \+ [^;]*;/, 'gl_FragColor = (bloom * brightnessFactor) * brightnessApply;')), join: new RuntimeShader('uniform sampler2D soft;\nvoid main() { gl_FragColor = texture2D(bitmap, openfl_TextureCoordv) + texture2D(soft, openfl_TextureCoordv); }') };
  }
  return new Proxy(s, {
    get: (t, k) => k in t || typeof k === 'symbol' ? t[k] : uniform(t, k),
    has: () => true,
    set: (t, k, v) => { if (k in t && typeof k === 'string' && !t.values.has(k) && k !== 'time') t[k] = v; else t.set(k, v && v.frame && v.frame.img ? v.frame.img : v && v.lazy ? (v.load(), v) : v); return true; },
  });
}
// shader.x reads the number back; shader.x.value = [..] also works
const uniform = (t, k) => { const v = t.values.get(k); if (v !== undefined) return v; return null; };

// ---------------------------------------------------------------- scripts
export const STATIC = new Map();   // `static var` of every script, shared by the whole game
const parsed = new Map();
let registry = null;
export const setRegistry = r => { registry = r; };
const own = Object.prototype.hasOwnProperty;
const bound = new WeakMap();
const isClass = f => /^class\b/.test(Function.prototype.toString.call(f));
// What an unqualified name means inside a script: pack-wide public names, statics, then the parent's members
function scope(pack, parent) {
  return new Proxy(parent, {
    has: (t, k) => typeof k === 'string' && ((pack && pack.pub.has(k)) || STATIC.has(k) || k in t),
    get: (t, k) => {
      if (pack && pack.pub.has(k)) return pack.pub.get(k); if (STATIC.has(k)) return STATIC.get(k);
      const v = t[k]; if (typeof v !== 'function' || own.call(t, k) || v.__scripted || v.dispatch || isClass(v)) return v;
      let m = bound.get(t); if (!m) bound.set(t, m = new Map()); let b = m.get(k); if (!b || b.src !== v) { b = v.bind(t); b.src = v; b.__scripted = true; m.set(k, b); } return b;
    },
    set: (t, k, v) => { if (pack && pack.pub.has(k)) pack.pub.set(k, v); else if (STATIC.has(k)) STATIC.set(k, v); else t[k] = v; return true; },
  });
}
export class Script {
  constructor(path, code = null) { this.path = path; const f = String(path || 'code').split('/').pop(); this.fileName = f; this.name = f.replace(/\.\w+$/, ''); this.active = true; this.loaded = false; this.pack = null; this.parent = null; this.code = code ?? (path ? text(path) : null); this.preset = new Map(); this.publics = new Set(); }
  setParent(p) { this.parent = p; }
  load() {
    if (this.loaded || this.code == null) return this; this.loaded = true;
    const it = this.it = hx.HX().create(); it.origin = this.path || this.name; it.scriptMode = true;
    it.setGlobal('__script__', this); it.setGlobal('disableScript', () => { this.active = false; }); it.setGlobal('trace', (...a) => { if (window.DEBUG_CNE) console.log('[trace ' + this.name + ']', ...a); });
    it.setGlobal('importScript', p => { const s = Script.create(p); if (!s) return null; if (this.pack) this.pack.add(s); else s.setParent(this.parent); s.load(); return s; });
    for (const [k, v] of this.preset) it.setGlobal(k, v);
    let e = parsed.get(this.path);
    try {
      if (!e || e.code !== this.code) { const p = prepare(this.code, true); e = { code: this.code, ...p, src: p.code, classes: (p.classes || []).map(c => hx.HX().parseClasses(c, this.path)[0]) }; e.ast = it.parse(e.src, this.path); parsed.set(this.path, e); }
      if (registry) { for (const c of e.classes) registry.add(c); for (const i of e.imports) registry.importFile(i); }
      it.setGlobal('this', this.parent); it.thisObj = scope(this.pack, this.parent || {});
      it.exec(e.ast);
    } catch (er) { report(this.path, er); }
    if (e) {
      const vars = it.variables;
      const move = (names, map, keep) => { for (const n of names) if (it.hasGlobal(n)) { const v = it.getGlobal(n); vars.remove(n); if (!(keep && map.has(n) && typeof v !== 'function')) map.set(n, v); this.publics.add(n); } };
      move(e.stat, STATIC, true); if (this.pack) move(e.pub, this.pack.pub, false);
    }
    this.call('new', []);
    return this;
  }
  has(n) { return !!this.it && (this.it.hasGlobal(n) || this.publics.has(n)); }
  get(n) { return !this.it ? this.preset.get(n) ?? null : this.it.hasGlobal(n) ? this.it.getGlobal(n) : this.pack && this.pack.pub.has(n) ? this.pack.pub.get(n) : STATIC.has(n) ? STATIC.get(n) : null; }
  set(n, v) { if (!this.it) this.preset.set(n, v); else if (this.publics.has(n) && this.pack && this.pack.pub.has(n)) this.pack.pub.set(n, v); else this.it.setGlobal(n, v); }
  call(n, args = []) {
    if (!this.it || !this.active) return null; const f = this.it.hasGlobal(n) ? this.it.getGlobal(n) : this.publics.has(n) ? this.get(n) : null; if (typeof f !== 'function') return null;
    const it = this.it, depth = it.depth, locals = it.locals, declared = it.declared.length;
    try { return f(...args); } catch (e) { it.depth = depth; it.locals = locals; it.declared.length = declared; report(this.path + ' ' + n + '()', e); return null; }
  }
  destroy() { if (this.loaded) this.call('destroy'); this.active = false; }
  static create(p) { p = clean(p); const r = find(p) && /\.hx$/i.test(p) ? find(p) : find(p + '.hx') || find(p + '.hscript'); return r && A.texts.has(r) ? new Script(r) : null; }
}
export class ScriptPack {
  constructor(name, parent) { this.name = name; this.parent = parent; this.scripts = []; this.pub = new Map(); this.vars = new Map(); this.publicVariables = { exists: k => this.pub.has(k), get: k => this.pub.get(k), set: (k, v) => this.pub.set(k, v) }; this.loadedAll = false; }
  add(s) { if (!s) return null; s.pack = this; s.setParent(this.parent); for (const [k, v] of this.vars) s.set(k, v); this.scripts.push(s); return s; }
  insert(i, s) { this.add(s); this.scripts.splice(i, 0, this.scripts.pop()); return s; }
  remove(s) { this.scripts = this.scripts.filter(x => x !== s); }
  addPath(p) { if (this.contains(p)) return null; return this.add(Script.create(p)); }
  addFolder(p) { for (const f of listFolder(p).sort()) if (/\.hx$/i.test(f)) this.addPath(clean(p).replace(/\/?$/, '/') + f); }
  load() { this.loadedAll = true; for (const s of this.scripts.slice()) s.load(); }
  contains(p) { const r = find(clean(p)) || find(clean(p) + '.hx'); return !!r && this.scripts.some(s => s.path === r); }
  getByPath(p) { const r = find(clean(p)) || find(clean(p) + '.hx'); return this.scripts.find(s => s.path === r) || null; }
  getByName(n) { return this.scripts.find(s => s.fileName === n || s.name === n) || null; }
  get(k) { for (const s of this.scripts) { const v = s.get(k); if (v != null) return v; } return this.vars.get(k) ?? null; }
  set(k, v) { this.vars.set(k, v); for (const s of this.scripts) s.set(k, v); }
  call(n, args = []) { let r = null; for (const s of this.scripts.slice()) { const v = s.call(n, args); if (v != null) r = v; } return r; }
  event(n, ev) { for (const s of this.scripts.slice()) { if (!s.active) continue; s.call(n, [ev]); if (ev.cancelled && !ev.__continueCalls) break; } return ev; }
  destroy() { for (const s of this.scripts.slice()) s.destroy(); this.scripts = []; }
}
export class CancellableEvent {
  constructor(f = {}) { this.cancelled = false; this.data = {}; Object.assign(this, f); }
  cancel(c = false) { this.cancelled = true; this.__continueCalls = c; } preventDefault(c) { this.cancel(c); }
}
export const ev = f => new CancellableEvent(f);
export { Point, getEase, exists };
