// HScript support: source preprocessing, Flixel API shims for scripts, and helpers to run
// plain scripts or instantiate scripted classes (vendor/hscript.js, built from tools/hscript).
import { W, H, setView, getEase, Ease, parseColor, loadImage, lerp } from './util.js';
import { Sprite, Text, Group, Camera, Point, Frame, parseSparrow, gridFrames } from './gfx.js';

export const HX = () => window.HScript;

// ---------------------------------------------------------------- preprocessing
// Haxe string interpolation ('a $b ${c}') is not supported by hscript: rewrite to concatenation.
export function preprocess(code) {
  // `using X;` (static extensions): the interpreter already falls back to StringTools/Lambda methods
  code = code.replace(/^[ \t]*using [\w.]+;/gm, '');
  let out = '', i = 0;
  const n = code.length;
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === '/' && d === '/') { const e = code.indexOf('\n', i); const j = e < 0 ? n : e; out += code.slice(i, j); i = j; continue; }
    if (c === '/' && d === '*') { const e = code.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; out += code.slice(i, j); i = j; continue; }
    if (c === '"') { let j = i + 1; while (j < n && code[j] !== '"') j += code[j] === '\\' ? 2 : 1; out += code.slice(i, j + 1); i = j + 1; continue; }
    if (c === "'") {
      // skip ${...} blocks whole: they may hold quotes of their own
      let j = i + 1;
      while (j < n && code[j] !== "'") {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === '$' && code[j + 1] === '{') { let depth = 1; j += 2; while (j < n && depth) { if (code[j] === '{') depth++; else if (code[j] === '}') depth--; j++; } continue; }
        j++;
      }
      const body = code.slice(i + 1, j);
      out += body.includes('$') ? interp(body) : '"' + body.replace(/"/g, '\\"') + '"';
      i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}
function interp(body) {
  const parts = []; let lit = '', i = 0;
  const flush = () => { if (lit) parts.push('"' + lit.replace(/"/g, '\\"') + '"'); lit = ''; };
  while (i < body.length) {
    const c = body[i];
    if (c === '\\') { lit += body.slice(i, i + 2); i += 2; continue; }
    if (c === '$' && body[i + 1] === '$') { lit += '$'; i += 2; continue; }
    if (c === '$' && body[i + 1] === '{') {
      let depth = 1, j = i + 2;
      while (j < body.length && depth) { if (body[j] === '{') depth++; else if (body[j] === '}') depth--; j++; }
      flush(); parts.push('Std.string(' + preprocess(body.slice(i + 2, j - 1)) + ')'); i = j; continue;
    }
    if (c === '$' && /[A-Za-z_]/.test(body[i + 1] || '')) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(body.slice(i + 1));
      flush(); parts.push('Std.string(' + m[0] + ')'); i += 1 + m[0].length; continue;
    }
    lit += c; i++;
  }
  flush();
  return parts.length ? '(' + parts.join(' + ') + ')' : '""';
}

// ---------------------------------------------------------------- runtime context
// The engine points these at the running state so static Flixel calls (FlxTween.tween...) work.
export const ctx = { tweens: null, timers: null, state: null, game: null, images: new Map(), fonts: new Map(), imageUrl: null, soundUrl: null, save: null };

// An image that may still be loading. Sprites accept it and fill in when it arrives.
export class LazyImage {
  constructor(key, url) {
    this.key = key; this.url = url; this.img = ctx.images.get(url) || null;
    this.promise = this.img ? Promise.resolve(this.img) : (url ? loadImage(url).then(i => { ctx.images.set(url, i); this.img = i; return i; }) : Promise.resolve(null));
  }
  get width() { return this.img ? this.img.width : 0; }
  get height() { return this.img ? this.img.height : 0; }
}
export function graphicFor(key) {
  const url = ctx.imageUrl ? ctx.imageUrl(key) : null;
  if (!url) { console.warn('[hx] missing image', key); return null; }
  const im = ctx.images.get(url);
  return im || new LazyImage(key, url);
}
const pend = p => { if (ctx.state) (ctx.state.pending = ctx.state.pending || []).push(p); };

// ---------------------------------------------------------------- Flixel classes
export class FlxSprite extends Sprite {
  constructor(x = 0, y = 0, graphic = null) { super(x, y); if (graphic) this.loadGraphic(graphic); }
  loadGraphic(g, animated = false, w = 0, h = 0) {
    if (g == null) return this;
    if (typeof g === 'string') g = graphicFor(g.replace(/^assets\/(shared\/)?images\//, '').replace(/\.png$/, ''));
    if (g instanceof LazyImage) {
      if (g.img) return super.loadGraphic(g.img, animated, w, h);
      this.makeGraphic(1, 1, 0); this.solid = null; this.frame = null;
      const p = g.promise.then(img => { if (img) { super.loadGraphic(img, animated, w, h); this._afterLoad(); } });
      pend(p); return this;
    }
    if (g.img && g.frames) g = g.img;
    return super.loadGraphic(g, animated, w, h);
  }
  _afterLoad() { const q = this._q; this._q = null; if (q) for (const f of q) f(this); }
  makeGraphic(w, h, color = 0xFFFFFFFF) { super.makeGraphic(w, h, color); this.solidAlpha = typeof color === 'number' ? ((color >>> 24) & 255) / 255 : 1; return this; }
  loadGraphicFromSprite(s) { this.setFrames(s.frames); return this; }
  setGraphicSize(w = 0, h = 0) { super.setGraphicSize(w, h); return this; }
  centerOffsets() { super.centerOffsets(); }
  makeSolid(w, h, color) { return this.makeGraphic(w, h, color); }
  kill() { this.exists = false; this.alive = false; }
  revive() { this.exists = true; this.alive = true; }
  isOnScreen() { return true; }
  getScreenPosition() { const c = this.cameras ? this.cameras[0] : (ctx.state && ctx.state.camGame); return new Point(this.x - (c ? c.scroll.x : 0) * this.scrollFactor.x, this.y - (c ? c.scroll.y : 0) * this.scrollFactor.y); }
  get animationName() { return this.animation.name; }
}
// FlxSprite.animation calls the Flixel way
Object.assign(Sprite.prototype, {
  updateFramePixels() { }, drawFrame2() { },
});

export class FlxText extends Text {
  constructor(x = 0, y = 0, fieldWidth = 0, text = '', size = 8, embed = true) { super(x, y, fieldWidth, text, size); this.font = 'vcr'; this.setFont('vcr.ttf'); }
  setFont(f) { const fam = fontFamily(f); if (fam) { this.font = fam; this._layout(); } }
  setFormat(font, size, color, align, borderStyle, borderColor) {
    if (font) this.setFont(font);
    return super.setFormat(null, size, color, align, borderStyle ? String(borderStyle).toLowerCase() : null, borderColor);
  }
  setBorderStyle(style, color = 0, size = 1) { this.borderStyle = String(style).toLowerCase(); this.borderColor = parseColor(color); this.borderSize = size; return this; }
  applyMarkup(t) { this.text = String(t).replace(/<[^>]*>|\$/g, ''); return this; }
}
function fontFamily(f) {
  if (!f) return null;
  const k = String(f).split('/').pop().toLowerCase();
  return ctx.fonts.get(k) || ctx.fonts.get(k.replace(/\.[ot]tf$/, '') + '.ttf') || null;
}
Object.defineProperty(Text.prototype, 'fontName', { get() { return this.font; }, set(v) { const f = fontFamily(v); if (f) this.font = f; this._layout(); }, configurable: true });

// FlxSpriteGroup: members follow the group's position, scroll factor, cameras and alpha
export class FlxSpriteGroup extends Group {
  constructor(x = 0, y = 0, max = 0) { super(x, y); this.scale = new Point(1, 1); this.angle = 0; this._visible = true; }
  add(o) { if (o && 'x' in o && !this.members.includes(o)) { o.x += this.x; o.y += this.y; if (o.scrollFactor && this._sfSet) o.scrollFactor = this.scrollFactor; } return super.add(o); }
  insert(i, o) { if (o && !this.members.includes(o)) { o.x += this.x; o.y += this.y; } return super.insert(i, o); }
  remove(o, splice = false) { return super.remove(o); }
  recycle(cls) { return cls ? new cls() : new FlxSprite(); }
  clear() { this.members.length = 0; }
  kill() { this.exists = false; }
  revive() { this.exists = true; }
  forEachAlive(fn) { for (const m of this.members.slice()) if (m && m.exists !== false) fn(m); }
  forEachOfType(t, fn) { this.forEachAlive(fn); }
  countLiving() { return this.members.filter(m => m && m.exists !== false).length; }
  getFirstAlive() { return this.members.find(m => m && m.exists !== false) || null; }
  get width() { let a = Infinity, b = -Infinity; for (const m of this.members) if (m && m.width != null) { a = Math.min(a, m.x); b = Math.max(b, m.x + m.width); } return b > a ? b - a : 0; }
  get height() { let a = Infinity, b = -Infinity; for (const m of this.members) if (m && m.height != null) { a = Math.min(a, m.y); b = Math.max(b, m.y + m.height); } return b > a ? b - a : 0; }
  setPosition(x = 0, y = 0) { this.x = x; this.y = y; }
  screenCenter(axes = 'xy') { axes = String(axes).toLowerCase(); if (axes.includes('x')) this.x = (W - this.width) / 2; if (axes.includes('y')) this.y = (H - this.height) / 2; return this; }
  updateHitbox() { }
  setGraphicSize() { }
  set color(v) { for (const m of this.members) if (m) m.color = v; }
  get color() { return 0xFFFFFF; }
  set antialiasing(v) { for (const m of this.members) if (m) m.antialiasing = v; }
  get antialiasing() { return true; }
}
Object.defineProperty(FlxSpriteGroup.prototype, 'scrollFactor', {
  get() { if (!this._sfp) { const g = this; this._sfp = new Point(1, 1); const set = this._sfp.set.bind(this._sfp); this._sfp.set = (x = 0, y = 0) => { set(x, y); g.scrollFactor = { x, y }; return g._sfp; }; } return this._sfp; },
  set(v) { const p = this.scrollFactor; p.x = v.x; p.y = v.y; this._sfSet = true; for (const m of this.members) if (m && m.scrollFactor) m.scrollFactor = v; },
});

// ---------------------------------------------------------------- tweens / timers
export const FlxEase = new Proxy({}, { get: (t, k) => typeof k === 'string' ? getEase(k) : undefined });
export const FlxTweenType = { PERSIST: 1, LOOPING: 2, PINGPONG: 4, ONESHOT: 8, BACKWARD: 16 };
function tweenOpts(o = {}) {
  o = o || {};
  return { ease: o.ease, startDelay: o.startDelay || 0, type: o.type, loopDelay: o.loopDelay || 0, onComplete: o.onComplete, onStart: o.onStart, onUpdate: o.onUpdate };
}
export const FlxTween = {
  tween(obj, props, dur = 1, opts) {
    const o = tweenOpts(opts), p = {};
    for (const k in props) p[k] = props[k];
    return ctx.tweens.tween(obj, p, dur, wrapCallbacks(o));
  },
  num(from, to, dur = 1, opts, fn) { const o = wrapCallbacks(tweenOpts(opts)); const user = o.onUpdate; o.onUpdate = t => { if (fn) fn(t.value); if (user) user(t); }; return ctx.tweens.num(from, to, dur, o); },
  color(spr, dur = 1, from, to, opts) { const o = wrapCallbacks(tweenOpts(opts)); if (spr) spr.color = from; return ctx.tweens.color(spr, 'color', parseColor(to), dur, o); },
  angle(spr, from, to, dur = 1, opts) { if (spr) spr.angle = from; return FlxTween.tween(spr, { angle: to }, dur, opts); },
  linearMotion(o, fx, fy, tx, ty, dur = 1, useDur = true, opts) { o.x = fx; o.y = fy; return FlxTween.tween(o, { x: tx, y: ty }, dur, opts); },
  cancelTweensOf(obj, fields) { ctx.tweens && ctx.tweens.cancelTweensOf(obj, fields); },
  completeTweensOf(obj) { if (ctx.tweens) for (const t of ctx.tweens.list) if (t.target === obj) t.update(1e9); },
  get globalManager() { return { cancelTweensOf: FlxTween.cancelTweensOf, clear: () => ctx.tweens.clear(), completeAll: () => { } }; },
};
function wrapCallbacks(o) {
  const done = o.onComplete, upd = o.onUpdate, start = o.onStart;
  return { ...o, onComplete: done ? (t => done(t)) : null, onUpdate: upd ? (t => upd(t)) : null, onStart: start };
}
export class FlxTimer {
  constructor(manager) { this.t = null; this.time = 0; this.loops = 1; this.finished = false; this.onComplete = null; }
  start(time = 1, cb = null, loops = 1) {
    if (this.t) this.t.cancel();
    this.time = time; this.loops = loops; this.finished = false; this.onComplete = cb;
    this.t = ctx.timers.start(time, (tm, left) => { if (left === 0) this.finished = true; if (this.onComplete) this.onComplete(this); }, loops);
    return this;
  }
  cancel() { if (this.t) this.t.cancel(); }
  reset(time = -1) { return this.start(time < 0 ? this.time : time, this.onComplete, this.loops); }
  destroy() { this.cancel(); }
  get active() { return !!(this.t && this.t.active); }
  set active(v) { if (this.t) this.t.active = v; }
  get elapsedLoops() { return this.t ? this.t.count : 0; }
  get loopsLeft() { return this.loops - this.elapsedLoops; }
  get timeLeft() { return this.t ? this.time - this.t.elapsed : 0; }
  get elapsedTime() { return this.t ? this.t.elapsed : 0; }
  get progress() { return this.t ? this.t.elapsed / this.time : 0; }
  static wait(time, cb) { return new FlxTimer().start(time, () => cb()); }
  static loop(time, cb, loops) { return new FlxTimer().start(time, t => cb(t.elapsedLoops), loops); }
}

// ---------------------------------------------------------------- FlxG & friends
const keyProxy = kind => new Proxy({}, {
  get: (t, k) => {
    if (typeof k !== 'string' || !ctx.game) return false;
    const inp = ctx.game.input;
    const codes = keyCodes(k);
    const f = kind === 'pressed' ? c => inp.pressed(c) : kind === 'justPressed' ? c => inp.justPressed(c) : c => inp.justReleased(c);
    if (k === 'ANY') return kind === 'pressed' ? inp.down.size > 0 : kind === 'justPressed' ? inp.just.size > 0 : inp.rel.size > 0;
    return codes.some(f);
  }
});
const KEYMAP = { ENTER: ['Enter', 'NumpadEnter'], SHIFT: ['ShiftLeft', 'ShiftRight'], SPACE: ['Space'], ESCAPE: ['Escape'], BACKSPACE: ['Backspace'], CONTROL: ['ControlLeft', 'ControlRight'], ALT: ['AltLeft', 'AltRight'], TAB: ['Tab'], LEFT: ['ArrowLeft'], RIGHT: ['ArrowRight'], UP: ['ArrowUp'], DOWN: ['ArrowDown'], SEVEN: ['Digit7'], EIGHT: ['Digit8'], NINE: ['Digit9'], ZERO: ['Digit0'], ONE: ['Digit1'], TWO: ['Digit2'], THREE: ['Digit3'], FOUR: ['Digit4'], FIVE: ['Digit5'], SIX: ['Digit6'], F1: ['F1'], F2: ['F2'], F3: ['F3'], F4: ['F4'], F5: ['F5'], F6: ['F6'], F7: ['F7'], F8: ['F8'], F9: ['F9'], F10: ['F10'], F11: ['F11'], F12: ['F12'], MINUS: ['Minus'], PLUS: ['Equal'], DELETE: ['Delete'], HOME: ['Home'], END: ['End'], PAGEUP: ['PageUp'], PAGEDOWN: ['PageDown'] };
export function keyCodes(name) {
  name = String(name).toUpperCase();
  if (KEYMAP[name]) return KEYMAP[name];
  if (/^[A-Z]$/.test(name)) return ['Key' + name];
  if (/^[0-9]$/.test(name)) return ['Digit' + name];
  return [name];
}
const rnd = {
  int: (a = 0, b = 2147483647, ex) => { let v; let n = 0; do { v = a + Math.floor(Math.random() * (b - a + 1)); } while (ex && ex.includes(v) && ++n < 100); return v; },
  float: (a = 0, b = 1) => a + Math.random() * (b - a),
  bool: (c = 50) => Math.random() * 100 < c,
  sign: (c = 50) => Math.random() * 100 < c ? 1 : -1,
  getObject: a => a && a.length ? a[Math.floor(Math.random() * a.length)] : null,
  shuffle: a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  color: () => Math.floor(Math.random() * 0xFFFFFF),
};
function playSnd(s, vol = 1, loop = false) {
  if (!ctx.game || !s) return { stop() { }, play() { }, pause() { }, resume() { }, fadeOut() { }, fadeIn() { }, volume: 1, time: 0, length: 0 };
  const url = typeof s === 'string' ? (/\.(ogg|mp3|wav)$/i.test(s) || s.includes('/') ? s : (ctx.soundUrl && ctx.soundUrl(s))) : s.url;
  const h = new SoundHandle(url, vol, loop);
  h.play();
  return h;
}
export class SoundHandle {
  constructor(url, vol = 1, loop = false) { this.url = url; this._vol = vol; this.looped = loop; this.src = null; this.onComplete = null; this.playing = false; this.length = 0; this._t0 = 0; }
  play(force = true) {
    if (!this.url || !ctx.game) return this;
    this.stop();
    const a = ctx.game.audio;
    this.playing = true;
    a.load(this.url).then(buf => {
      if (!this.playing) return;
      this.length = buf.duration * 1000;
      this.src = a.play(buf, this._vol, this.looped);
      this._t0 = performance.now();
      if (this.src && this.src.src) this.src.src.onended = () => { if (this.playing && !this.looped) { this.playing = false; if (typeof this.onComplete === 'function') this.onComplete(); } };
    }).catch(() => { });
    return this;
  }
  stop() { this.playing = false; if (this.src) { try { this.src.stop(); } catch (e) { } this.src = null; } return this; }
  pause() { this.stop(); } resume() { } destroy() { this.stop(); }
  fadeOut(d = 1, to = 0) { const s = this; ctx.tweens && ctx.tweens.tween(s, { volume: to }, d); return this; }
  fadeIn(d = 1, from = 0, to = 1) { this.volume = from; ctx.tweens && ctx.tweens.tween(this, { volume: to }, d); return this; }
  get volume() { return this._vol; }
  set volume(v) { this._vol = v; if (this.src && this.src.gain) this.src.gain.gain.value = v; }
  get time() { return this.playing ? performance.now() - this._t0 : 0; }
  set time(v) { }
}
const saveData = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem('fnfweb_flxsave') || '{}'); } catch (e) { } return d; })();
export const FlxG = {
  get width() { return W; }, get height() { return H; },
  get elapsed() { return (ctx.state && ctx.state.lastDt) || 1 / 60; },
  get state() { return ctx.state; },
  get camera() { return ctx.state && ctx.state.camGame; },
  get cameras() {
    const st = ctx.state;
    return {
      add(c, defaultDraw = true) { if (st && st.cameras && !st.cameras.includes(c)) st.cameras.push(c); return c; },
      remove(c) { if (st && st.cameras) { const i = st.cameras.indexOf(c); if (i >= 0) st.cameras.splice(i, 1); } },
      insert(c, i) { if (st && st.cameras && !st.cameras.includes(c)) st.cameras.splice(i, 0, c); return c; },
      get list() { return st ? st.cameras : []; },
      setDefaultDrawTarget() { }, reset() { },
    };
  },
  keys: { pressed: keyProxy('pressed'), justPressed: keyProxy('justPressed'), justReleased: keyProxy('justReleased'), anyJustPressed: a => a.some(k => keyProxy('justPressed')[k]), anyPressed: a => a.some(k => keyProxy('pressed')[k]), anyJustReleased: a => a.some(k => keyProxy('justReleased')[k]) },
  mouse: { x: 0, y: 0, screenX: 0, screenY: 0, justPressed: false, pressed: false, justReleased: false, wheel: 0, visible: false, overlaps: () => false, getScreenPosition: () => new Point() },
  random: rnd,
  sound: {
    play: (s, vol = 1, loop = false) => playSnd(s, vol, loop),
    load: (s, vol = 1, loop = false) => new SoundHandle(typeof s === 'string' ? s : null, vol, loop),
    get music() { return (ctx.state && ctx.state.musicHandle) || { time: ctx.state ? ctx.state.songPosition : 0, volume: 1, length: ctx.state ? ctx.state.songLength : 0, playing: true, stop() { }, pause() { }, resume() { }, play() { }, fadeOut() { }, fadeIn() { } }; },
    playMusic() { }, get volume() { return 1; }, set volume(v) { }, muted: false, list: { add() { } },
  },
  save: { data: saveData, flush() { try { localStorage.setItem('fnfweb_flxsave', JSON.stringify(saveData)); } catch (e) { } }, bind() { } },
  timeScale: 1, autoPause: false, fixedTimestep: false, updateFramerate: 60, drawFramerate: 60,
  log: { add: (...a) => console.log('[hx]', ...a) },
  signals: { preUpdate: { add() { }, remove() { } }, postUpdate: { add() { }, remove() { } }, preStateSwitch: { add() { }, remove() { } }, postStateSwitch: { add() { }, remove() { } }, preStateCreate: { add() { }, remove() { } } },
  resetState() { if (ctx.state && ctx.state.restartSong) ctx.state.restartSong(); },
  switchState() { }, openURL(u) { if (/^https:\/\//.test(u)) window.open(u, '_blank', 'noopener'); },
  resizeGame(w, h) { setView(w, h); }, resizeWindow(w, h) { setView(w, h); },
  scaleMode: { scale: { x: 1, y: 1 } },
  overlap: () => false, collide: () => false,
  game: { get focusLostFramerate() { return 60; } },
  stage: { window: { title: '' } },
  bitmap: { add: im => im },
  console: { registerFunction() { }, registerObject() { } },
  debugger: { visible: false },
  vcr: {},
  plugins: { add() { }, get() { return null; } },
};
export const FlxMath = {
  lerp: (a, b, r) => a + (b - a) * r,
  bound: (v, a, b) => Math.max(a ?? -Infinity, Math.min(b ?? Infinity, v)),
  roundDecimal: (v, p) => { const m = Math.pow(10, p); return Math.round(v * m) / m; },
  remapToRange: (v, a1, b1, a2, b2) => a2 + (v - a1) * (b2 - a2) / (b1 - a1),
  maxInt: (a, b) => Math.max(a, b), minInt: (a, b) => Math.min(a, b), absInt: a => Math.abs(a),
  fastSin: Math.sin, fastCos: Math.cos, isOdd: n => (n & 1) === 1, isEven: n => (n & 1) === 0,
  signOf: n => n < 0 ? -1 : 1, inBounds: (v, a, b) => v >= a && v <= b, wrap: (v, a, b) => { const r = b - a + 1; return a + ((((v - a) % r) + r) % r); },
  equal: (a, b, d = 0.0000001) => Math.abs(a - b) <= d, getDistance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  dotProduct: (ax, ay, bx, by) => ax * bx + ay * by, vectorLength: (x, y) => Math.hypot(x, y),
  MAX_VALUE_INT: 2147483647, MIN_VALUE_INT: -2147483648, MAX_VALUE_FLOAT: 1.79e308, EPSILON: 0.0000001,
};
const C = (r, g, b, a = 255) => ((a & 255) << 24 | (r & 255) << 16 | (g & 255) << 8 | (b & 255)) | 0;
export const FlxColor = {
  TRANSPARENT: 0, WHITE: 0xFFFFFFFF | 0, GRAY: 0xFF808080 | 0, BLACK: 0xFF000000 | 0, GREEN: 0xFF008000 | 0, LIME: 0xFF00FF00 | 0, YELLOW: 0xFFFFFF00 | 0,
  ORANGE: 0xFFFFA500 | 0, RED: 0xFFFF0000 | 0, PURPLE: 0xFF800080 | 0, BLUE: 0xFF0000FF | 0, BROWN: 0xFF8B4513 | 0, PINK: 0xFFFFC0CB | 0, MAGENTA: 0xFFFF00FF | 0, CYAN: 0xFF00FFFF | 0,
  fromRGB: (r, g, b, a = 255) => C(r, g, b, a),
  fromRGBFloat: (r, g, b, a = 1) => C(r * 255, g * 255, b * 255, a * 255),
  fromInt: v => v | 0,
  fromString: s => { const n = parseColor(s, -1); return n < 0 ? null : (0xFF000000 | n) | 0; },
  fromHSB: (h, s, b, a = 1) => { const c = b * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = b - c; const [r, g, bl] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return C((r + m) * 255, (g + m) * 255, (bl + m) * 255, a * 255); },
  interpolate: (a, b, t = 0.5) => C(lerp((a >> 16) & 255, (b >> 16) & 255, t), lerp((a >> 8) & 255, (b >> 8) & 255, t), lerp(a & 255, b & 255, t), lerp((a >>> 24) & 255, (b >>> 24) & 255, t)),
  getRed: c => (c >> 16) & 255, getGreen: c => (c >> 8) & 255, getBlue: c => c & 255, getAlpha: c => (c >>> 24) & 255,
};
export const FlxAxes = { X: 'x', Y: 'y', XY: 'xy', NONE: '' };
export const BlendMode = { ADD: 'lighter', MULTIPLY: 'multiply', SCREEN: 'screen', NORMAL: null, SUBTRACT: 'subtract', LIGHTEN: 'lighten', DARKEN: 'darken', OVERLAY: 'overlay', DIFFERENCE: 'difference', HARDLIGHT: 'hard-light', INVERT: 'difference', ALPHA: null, ERASE: 'destination-out', LAYER: null, SHADER: null };
export const FlxTextBorderStyle = { NONE: 'none', SHADOW: 'shadow', OUTLINE: 'outline', OUTLINE_FAST: 'outline' };
export const FlxTextAlign = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFY: 'left' };
export class FlxRect { constructor(x = 0, y = 0, w = 0, h = 0) { this.set(x, y, w, h); } set(x = 0, y = 0, w = 0, h = 0) { this.x = x; this.y = y; this.width = w; this.height = h; return this; } get w() { return this.width; } get h() { return this.height; } put() { } static get(x, y, w, h) { return new FlxRect(x, y, w, h); } }
// sprite.clipRect takes a FlxRect (Flixel) – the renderer reads {x, y, w, h}
export class FlxAtlasFrames {
  static fromSparrow(img, xml) {
    const im = img instanceof LazyImage ? img.img : img;
    if (!im || !xml) return [];
    return parseSparrow(im, xml);
  }
}

// Registers everything above (plus Math) with the interpreter.
export function registerFlixel(extra = {}) {
  const hs = HX();
  if (!hs) throw new Error('HScript runtime missing (vendor/hscript.js)');
  const M = Object.create(Math);
  Object.assign(M, { NaN: NaN, POSITIVE_INFINITY: Infinity, NEGATIVE_INFINITY: -Infinity, isNaN: x => Number.isNaN(x), isFinite: x => Number.isFinite(x), fround: Math.round, ffloor: Math.floor, fceil: Math.ceil });
  Object.assign(hs.classes, {
    Math: M, FlxSprite, FlxText, FlxSpriteGroup, FlxTypedSpriteGroup: FlxSpriteGroup, FlxGroup: FlxSpriteGroup, FlxTypedGroup: FlxSpriteGroup, FlxSpriteContainer: FlxSpriteGroup,
    FlxTween, FlxEase, FlxTweenType, FlxTimer, FlxG, FlxMath, FlxColor, FlxPoint: Point, FlxBasePoint: Point, FlxRect, FlxAxes, BlendMode, FlxTextBorderStyle, FlxTextAlign,
    FlxCamera: Camera, FlxAtlasFrames, FlxObject: FlxSprite, FlxBasic: FlxSprite, FlxSound: SoundHandle,
    ...extra,
  });
  hs.globals.trace = (...a) => console.log('[hx trace]', ...a);
  return hs;
}

// Runs a plain script. `env` holds extra names; `fallback(name)` resolves anything else (undefined = unknown).
export function makeInterp(env = {}, fallback = null, origin = 'hscript') {
  const hs = HX();
  const it = hs.create();
  it.origin = origin;
  for (const k in env) it.setGlobal(k, env[k]);
  if (fallback) it.fallback = fallback;
  return it;
}
// runHaxeCode often runs the same block on every note hit: parse each distinct string once
const parsedCode = new Map();
export function runCode(it, code, origin) {
  let e = parsedCode.get(code);
  if (!e) { e = it.parse(preprocess(code), origin); if (parsedCode.size > 500) parsedCode.clear(); parsedCode.set(code, e); }
  if (origin != null) it.origin = origin;
  return it.exec(e);
}

// Scripted classes: register by class name, instantiate with the JS base from `bases`.
export class ClassRegistry {
  constructor(bases = {}) { this.bases = bases; this.classes = new Map(); }
  load(code, origin) {
    const list = HX().parseClasses(preprocess(code), origin);
    for (const c of list) this.classes.set(c.name, c);
    return list;
  }
  has(name) { return this.classes.has(name); }
  create(name, args = [], baseArgs = []) {
    const info = this.classes.get(name);
    if (!info) throw new Error('no scripted class ' + name);
    let Base = this.bases[info.extend];
    if (!Base && this.classes.has(info.extend)) return HX().construct(info, this.create(info.extend, args, baseArgs), args);
    if (!Base) { if (info.extend) console.warn('[hx] unknown base class', info.extend, 'for', name); Base = Object; }
    const self = Base === Object ? {} : new Base(...baseArgs);
    return HX().construct(info, self, args);
  }
}
