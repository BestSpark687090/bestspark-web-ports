// Shared helpers: asset loading, easing, tweens, timers, colors.
export const W = 1280, H = 720;
// Visible area in game pixels. Mods that resize the window (Psych FlxG.resizeWindow) get the extra space Flixel's
// ratio scale mode would leave as bars: the 1280x720 game sits in the middle, cameras may draw outside it.
export const view = { w: W, h: H, ox: 0, oy: 0, onchange: null };
export function setView(winW = W, winH = H) {
  const s = Math.min(winW / W, winH / H), w = Math.round(winW / s), h = Math.round(winH / s);
  if (w === view.w && h === view.h) return;
  view.w = w; view.h = h; view.ox = (w - W) / 2; view.oy = (h - H) / 2;
  if (view.onchange) view.onchange();
}

// ---------------------------------------------------------------- assets
export class Mod {
  constructor(id, fallbacks = []) {
    this.id = id;
    this.base = `mods/${id}/`;
    this.fallbacks = fallbacks; // other Mod objects to search when a file is missing
    this.files = new Map();     // lowercase path -> real path
  }
  async init() {
    const list = await (await fetch(this.base + 'manifest.json')).json();
    for (const f of list) this.files.set(f.toLowerCase(), f);
    return this;
  }
  // Returns a URL for a mod-relative path, or null if it does not exist anywhere.
  url(path) {
    const key = path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/').toLowerCase();
    const real = this.files.get(key);
    if (real) return this.base + real.split('/').map(encodeURIComponent).join('/');
    for (const fb of this.fallbacks) { const u = fb.url(path); if (u) return u; }
    return null;
  }
  exists(path) { return this.url(path) != null; }
  first(paths) { for (const p of paths) if (this.exists(p)) return p; return null; }
}

const cache = new Map();
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn().catch(e => { cache.delete(key); throw e; }));
  return cache.get(key);
}
// Images are fully decoded at load time (browsers otherwise decode lazily on first draw,
// which caused a visible stall the first time e.g. the player's notes appeared).
export const loadedImages = new Set();
export function loadImage(url) {
  return cached('img:' + url, () => new Promise((res, rej) => {
    const im = new Image();
    im.onload = async () => {
      let out = im;
      try { if (window.createImageBitmap) out = await createImageBitmap(im); else await im.decode(); } catch (e) { out = im; }
      out.src = url;
      loadedImages.add(out);
      res(out);
    };
    im.onerror = () => rej(new Error('image failed: ' + url));
    im.src = url;
  }));
}
// Draws every loaded image once into each camera canvas so the GPU upload happens during loading.
export function prewarmImages(contexts) {
  for (const ctx of contexts) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    for (const im of loadedImages) { try { ctx.drawImage(im, 0, 0, 1, 1); } catch (e) { } }
    ctx.restore(); ctx.clearRect(0, 0, 2, 2);
  }
}
export function loadText(url) {
  return cached('txt:' + url, async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error('fetch failed: ' + url);
    let t = await r.text();
    if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    return t;
  });
}
export async function loadJSON(url) {
  const t = await loadText(url);
  return JSON.parse(t.replace(/^﻿/, ''));
}
export function clearCache() { cache.clear(); }

const fontLoads = new Map();
export async function loadFont(mod, file) {
  const name = file.replace(/\.[ot]tf$/i, '');
  const famKey = 'mf_' + name.replace(/[^a-z0-9]/gi, '_');
  if (fontLoads.has(famKey)) return fontLoads.get(famKey);
  const url = mod.url('fonts/' + file) || mod.url(file);
  const p = (async () => {
    if (!url) return 'sans-serif';
    try {
      const ff = new FontFace(famKey, `url("${url}")`);
      await ff.load();
      document.fonts.add(ff);
      return famKey;
    } catch (e) { console.warn('font', file, e); return 'sans-serif'; }
  })();
  fontLoads.set(famKey, p);
  return p;
}

// ---------------------------------------------------------------- colors
export function parseColor(c, fallback = 0xFFFFFF) {
  if (typeof c === 'number') return c & 0xFFFFFF;
  if (c == null) return fallback;
  let s = String(c).trim().replace(/^#/, '').replace(/^0x/i, '');
  if (s.length === 8) s = s.slice(2);
  const n = parseInt(s, 16);
  return isNaN(n) ? fallback : n;
}
export function cssColor(n, a = 1) {
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function lerpColor(a, b, t) {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

// ---------------------------------------------------------------- easing (FlxEase)
const PI2 = Math.PI / 2;
const B1 = 1 / 2.75, B2 = 2 / 2.75, B3 = 1.5 / 2.75, B4 = 2.5 / 2.75, B5 = 2.25 / 2.75, B6 = 2.625 / 2.75;
const bounceOut = t => {
  if (t < B1) return 7.5625 * t * t;
  if (t < B2) return 7.5625 * (t - B3) * (t - B3) + .75;
  if (t < B4) return 7.5625 * (t - B5) * (t - B5) + .9375;
  return 7.5625 * (t - B6) * (t - B6) + .984375;
};
export const Ease = {
  linear: t => t,
  quadin: t => t * t, quadout: t => -t * (t - 2), quadinout: t => t <= .5 ? t * t * 2 : 1 - (--t) * t * 2,
  cubein: t => t * t * t, cubeout: t => 1 + (--t) * t * t, cubeinout: t => t <= .5 ? t * t * t * 4 : 1 + (--t) * t * t * 4,
  quartin: t => t * t * t * t, quartout: t => 1 - (t -= 1) * t * t * t, quartinout: t => t <= .5 ? t * t * t * t * 8 : (1 - (t = t * 2 - 2) * t * t * t) / 2 + .5,
  quintin: t => t * t * t * t * t, quintout: t => (t = t - 1) * t * t * t * t + 1, quintinout: t => ((t *= 2) < 1) ? (t * t * t * t * t) / 2 : ((t -= 2) * t * t * t * t + 2) / 2,
  sinein: t => -Math.cos(PI2 * t) + 1, sineout: t => Math.sin(PI2 * t), sineinout: t => -Math.cos(Math.PI * t) / 2 + .5,
  circin: t => -(Math.sqrt(1 - t * t) - 1), circout: t => Math.sqrt(1 - (t - 1) * (t - 1)), circinout: t => t <= .5 ? (Math.sqrt(1 - t * t * 4) - 1) / -2 : (Math.sqrt(1 - (t * 2 - 2) * (t * 2 - 2)) + 1) / 2,
  expoin: t => Math.pow(2, 10 * (t - 1)), expoout: t => -Math.pow(2, -10 * t) + 1, expoinout: t => t < .5 ? Math.pow(2, 10 * (t * 2 - 1)) / 2 : (-Math.pow(2, -10 * (t * 2 - 1)) + 2) / 2,
  backin: t => t * t * (2.70158 * t - 1.70158), backout: t => 1 - (--t) * (t) * (-2.70158 * t - 1.70158), backinout: t => { t *= 2; if (t < 1) return t * t * (2.70158 * t - 1.70158) / 2; t--; return (1 - (--t) * (t) * (-2.70158 * t - 1.70158)) / 2 + .5; },
  bouncein: t => 1 - bounceOut(1 - t), bounceout: bounceOut, bounceinout: t => t < .5 ? (1 - bounceOut(1 - t * 2)) / 2 : bounceOut(t * 2 - 1) / 2 + .5,
  elasticin: t => -(Math.pow(2, 10 * (t -= 1)) * Math.sin((t - (0.4 / (2 * Math.PI) * Math.asin(1))) * (2 * Math.PI) / 0.4)),
  elasticout: t => Math.pow(2, -10 * t) * Math.sin((t - (0.4 / (2 * Math.PI) * Math.asin(1))) * (2 * Math.PI) / 0.4) + 1,
  elasticinout: t => t < .5 ? -.5 * (Math.pow(2, 10 * (t -= .5)) * Math.sin((t - (0.4 / 4)) * (2 * Math.PI) / 0.4)) : Math.pow(2, -10 * (t -= .5)) * Math.sin((t - (0.4 / 4)) * (2 * Math.PI) / 0.4) * .5 + 1,
  smoothstepin: t => 2 * Ease.smoothstepinout(t / 2), smoothstepout: t => 2 * Ease.smoothstepinout(t / 2 + .5) - 1, smoothstepinout: t => t * t * (t * -2 + 3),
};
export function getEase(name) {
  if (typeof name === 'function') return name;
  if (!name) return Ease.linear;
  return Ease[String(name).toLowerCase().replace(/[^a-z]/g, '')] || Ease.linear;
}

// ---------------------------------------------------------------- property paths
export function getPath(obj, path) {
  const parts = path.split('.');
  let o = obj;
  for (const p of parts) { if (o == null) return undefined; o = o[p]; }
  return o;
}
export function setPath(obj, path, v) {
  const parts = path.split('.');
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) { if (o == null) return; o = o[parts[i]]; }
  if (o != null) o[parts[parts.length - 1]] = v;
}

// ---------------------------------------------------------------- tweens & timers
export class Tween {
  constructor(target, props, duration, opts = {}) {
    this.target = target;
    this.duration = Math.max(0, duration);
    this.ease = getEase(opts.ease);
    this.onComplete = opts.onComplete;
    this.onUpdate = opts.onUpdate;
    this.tag = opts.tag;
    this.startDelay = opts.startDelay || 0;
    this.time = 0;
    this.active = true;
    this.props = props;   // {path: endValue}
    this.from = null;
    this.color = !!opts.color;
    this.num = opts.num;  // {from, to} for FlxTween.num
    this.type = opts.type || 8; this.loopDelay = opts.loopDelay || 0; this.onStart = opts.onStart; // FlxTweenType
    this.backward = !!(this.type & 16); this.executions = 0;
    this.value = this.num ? this.num.from : 0;
  }
  start() {
    if (this.num) return;
    this.from = {};
    for (const k in this.props) { const v = getPath(this.target, k) ?? 0; this.from[k] = typeof v === 'string' ? +v || 0 : v; }
  }
  update(dt) {
    if (!this.active) return;
    if (this.startDelay > 0) { this.startDelay -= dt; if (this.startDelay > 0) return; dt = -this.startDelay; this.startDelay = 0; }
    if (!this.time && !this.started) { this.started = true; if (this.onStart) this.onStart(this); }
    if (!this.from && !this.num) this.start();
    this.time += dt;
    const p = this.duration <= 0 ? 1 : Math.min(1, this.time / this.duration);
    // PINGPONG turns round, LOOPING starts over; both run until cancelled
    const e = this.backward ? 1 - this.ease(p) : this.ease(p), end = p >= 1 && !this.backward;
    if (this.num) {
      this.value = this.num.from + (this.num.to - this.num.from) * (end ? 1 : e);
    } else {
      for (const k in this.props) {
        const a = this.from[k], b = this.props[k];
        let v;
        if (this.color) v = lerpColor(a, b, end ? 1 : e);
        else v = end ? b : a + (b - a) * e;
        setPath(this.target, k, v);
      }
    }
    if (this.onUpdate) this.onUpdate(this);
    if (p >= 1) {
      this.executions++;
      if (this.type & 6) { this.time = 0; this.startDelay = this.loopDelay; if (this.type & 4) this.backward = !this.backward; } else this.active = false;
      if (this.onComplete) this.onComplete(this);
    }
  }
  cancel() { this.active = false; }
  get finished() { return !this.active; }
  get percent() { return this.duration <= 0 ? 1 : Math.min(1, this.time / this.duration); }
}

export class TweenManager {
  constructor() { this.list = []; }
  tween(target, props, duration, opts) { const t = new Tween(target, props, duration, opts); this.list.push(t); return t; }
  num(from, to, duration, opts = {}) { const t = new Tween(null, null, duration, { ...opts, num: { from, to } }); this.list.push(t); return t; }
  color(target, path, to, duration, opts = {}) { const t = new Tween(target, { [path]: to }, duration, { ...opts, color: true }); this.list.push(t); return t; }
  cancelTweensOf(target, fields) { for (const t of this.list) if (t.target === target && (!fields || !fields.length || fields.some(f => f in t.props))) t.active = false; }
  update(dt) {
    const l = this.list;
    for (let i = 0; i < l.length; i++) l[i].update(dt);
    this.list = this.list.filter(t => t.active);
  }
  clear() { for (const t of this.list) t.active = false; this.list = []; }
}

export class Timer {
  constructor(time, cb, loops = 1) { this.time = time; this.cb = cb; this.loops = loops; this.elapsed = 0; this.count = 0; this.active = true; }
  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    while (this.active && this.elapsed >= this.time) {
      this.elapsed -= this.time;
      this.count++;
      const left = this.loops > 0 ? this.loops - this.count : -1;
      if (this.loops > 0 && this.count >= this.loops) this.active = false;
      this.cb(this, left);
      if (this.time <= 0) { this.active = false; break; }
    }
  }
  cancel() { this.active = false; }
}
export class TimerManager {
  constructor() { this.list = []; }
  start(time, cb, loops = 1) { const t = new Timer(time, cb, loops); this.list.push(t); return t; }
  update(dt) { const l = this.list.slice(); for (const t of l) t.update(dt); this.list = this.list.filter(t => t.active); }
  clear() { for (const t of this.list) t.active = false; this.list = []; }
}

// ---------------------------------------------------------------- misc
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function formatTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
