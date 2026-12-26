// Codename Engine ports: asset lookup, lazily decoded pictures, atlases and sound objects.
// Everything a script may ask for synchronously (texts, picture and video sizes, sound lengths) comes from
// bundle.bin, written by tools/build_codename.py. Pixels and samples load on demand.
import { parseSparrow } from './gfx.js';

export const A = {
  mod: null, audio: null, texts: new Map(), sizes: {}, vids: {}, durs: {},
  images: new Map(), atlases: new Map(), bufs: new Map(), sounds: new Set(), gen: 0, pending: new Set(), missing: new Set(),
};

const EXT = { png: 'webp', jpg: 'webp', wav: 'ogg', mp3: 'ogg', avi: 'mp4', mkv: 'mp4', webm: 'mp4', mov: 'mp4' };
export const clean = p => String(p).replace(/\\/g, '/').replace(/^(\.?\/)+/, '').replace(/^mods\/[^/]+\//, '').replace(/^assets\//, '').replace(/\/+/g, '/');
// Real path inside the mod folder for an original asset path, or null
export function find(p) {
  if (p == null) return null;
  const q = clean(p).toLowerCase();
  return A.mod.files.get(q) || A.mod.files.get(q.replace(/\.(\w+)$/, (m, e) => EXT[e] ? '.' + EXT[e] : m)) || null;
}
export const urlOf = real => A.mod.base + real.split('/').map(encodeURIComponent).join('/');
export function text(p) { const r = find(p); return r == null ? null : A.texts.get(r) ?? null; }
// Existing file or folder
export function exists(p) {
  if (p == null) return false;
  if (find(p)) return true;
  const q = clean(p).toLowerCase().replace(/\/?$/, '/');
  for (const k of A.mod.files.keys()) if (k.startsWith(q)) return true;
  return false;
}
export function listFolder(p, wantFolders = false) {
  const q = clean(p).toLowerCase().replace(/\/?$/, '/'), out = new Set();
  for (const [k, real] of A.mod.files) if (k.startsWith(q)) { const rest = real.slice(q.length).split('/'); if (wantFolders ? rest.length > 1 : rest.length === 1) out.add(rest[0]); }
  return [...out];
}
export function warnOnce(kind, what) { const k = kind + ':' + what; if (!A.missing.has(k)) { A.missing.add(k); console.warn('[cne] ' + kind, what); } }

export async function loadBundle(mod) {
  A.mod = mod;
  const r = await fetch(mod.base + 'bundle.bin'); if (!r.ok) throw new Error('bundle.bin missing: run tools/build_codename.py');
  const b = JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
  A.texts = new Map(Object.entries(b.texts)); A.sizes = b.sizes; A.stored = b.stored || {}; A.vids = b.vids; A.durs = b.durs;
}

function track(p) { A.pending.add(p); p.finally(() => A.pending.delete(p)); return p; }
// Waits until nothing is loading any more (loads started meanwhile included)
export async function settle() { startHeld(); while (A.pending.size) await Promise.allSettled([...A.pending]); }

// ---------------------------------------------------------------- pictures
// Decoding goes through a small queue: dozens of parallel decodes of big sheets need gigabytes at once
// While a state is being built its pictures only get listed; then their total size is known, and when it is over the
// budget the big ones are decoded smaller (frames keep their logical size).
const BUDGET = (navigator.deviceMemory || 8) >= 8 ? 1500e6 : 750e6, BIG = 8e6;
const held = []; let shrink = 1;
const bytes = im => { const [w, h] = A.stored[im.path] || [im.width, im.height]; return w * h * 4; };
export const shrinkFor = (total, big) => total <= BUDGET || !big ? 1 : Math.max(0.5, Math.sqrt(Math.max(0, big - (total - BUDGET)) / big));
function startHeld() {
  let big = 0, total = 0; for (const im of A.images.values()) if (im.bmp || im.wanted) { const b = bytes(im); total += b; if (b > BIG) big += b; }
  shrink = shrinkFor(total, big); for (const im of held.splice(0)) { const go = im.wanted; im.wanted = null; go(); }
}
let active = 0; const queue = [];
const slot = fn => new Promise((res, rej) => { queue.push(() => { active++; fn().then(res, rej).finally(() => { active--; const n = queue.shift(); if (n) n(); }); }); if (active < 4) queue.shift()(); });

export class LImg {
  constructor(real) { this.lazy = true; this.path = real; this.src = this.key = real; this.bmp = null; this.loading = null; [this.width, this.height] = A.sizes[real] || [1, 1]; this.gen = A.gen; }
  load() {
    if (this.bmp || this.loading || this.failed) return this.loading;
    const fetchIt = () => slot(() => fetch(urlOf(this.path)).then(r => r.blob()).then(b => { const [w, h] = A.stored[this.path] || [this.width, this.height]; return shrink < 1 && bytes(this) > BIG ? createImageBitmap(b, { resizeWidth: Math.round(w * shrink), resizeHeight: Math.round(h * shrink), resizeQuality: 'medium' }) : createImageBitmap(b); }));
    const p = A.hold ? new Promise(r => { this.wanted = r; held.push(this); }).then(fetchIt) : fetchIt();
    return this.loading = track(p.then(b => { this.bmp = b; this.loading = null; }, e => { this.loading = null; this.failed = true; console.warn('[cne] picture failed', this.path, e.message); }));
  }
  release() { if (this.bmp) { this.bmp.close(); this.bmp = null; } }
  get bitmap() { return this; }
  destroy() { } dispose() { }
}
export function imagePath(p) {
  if (p == null) return null;
  p = clean(p);
  return find(p) && /\.(png|jpg|webp)$/i.test(p) ? find(p) : find(p + '.png') || find('images/' + p + '.png') || find('images/' + p);
}
export function image(p) {
  if (p && p.lazy) { p.gen = A.gen; p.load(); return p; }
  const real = imagePath(p);
  if (!real || !A.sizes[real]) { warnOnce('missing picture', p); return null; }
  let im = A.images.get(real);
  if (!im) A.images.set(real, im = new LImg(real));
  im.gen = A.gen; im.load();
  return im;
}
const base = p => String(p).replace(/\.(png|xml|jpg|webp)$/i, '');
// Sheets split into numbered parts: <name>/1.png, <name>/2.png...
const parts = p => { const q = [p, 'images/' + p].find(d => find(d + '/1.xml') && find(d + '/1.png')), out = []; if (q) for (let i = 1; find(`${q}/${i}.xml`); i++) out.push(`${q}/${i}`); return out; };
export function hasAtlas(p) { p = base(clean(p)); return parts(p).length > 0 || !!(find(p + '.xml') || find('images/' + p + '.xml')) && !!imagePath(p); }
const named = (f, im) => (f.length > 3 && f.forEach(x => { x.animated = true; }), Object.defineProperties(f, { frames: { value: f }, parent: { value: im }, getByName: { value: n => f.find(x => x.name === n) || null } }));
// Sparrow frames of a sheet; the array is shared by every sprite that uses it
export function atlas(p) {
  if (Array.isArray(p)) return p;
  p = base(clean(p)); const many = parts(p);
  if (many.length) {
    const l = many.map(atlas).filter(Boolean); let f = A.atlases.get(p);
    if (!f || l.some((x, i) => x !== f.from[i])) A.atlases.set(p, f = named(l.flat(), l[0] && l[0].parent)), f.from = l;
    return f;
  }
  const xml = find(p + '.xml') || find('images/' + p + '.xml'), im = image(p);
  if (!im) return null;
  if (!xml) return null;
  let f = A.atlases.get(im.path);
  if (!f) {
    f = named(parseSparrow(im, A.texts.get(xml) || ''), im);
    A.atlases.set(im.path, f);
  }
  return f;
}
// After a state change: drop what the new state did not ask for
export function sweep() {
  for (const [k, im] of A.images) if (im.gen < A.gen && !im.loading) { im.release(); A.images.delete(k); A.atlases.delete(k); }
  const used = new Set([...A.sounds].map(s => s.real));
  for (const [k, b] of A.bufs) if (b.gen < A.gen && !used.has(k) && b.buf) A.bufs.delete(k);
}

// ---------------------------------------------------------------- sounds
export function soundPath(p, dirs = ['', 'sounds/', 'music/']) {
  if (p == null) return null;
  p = clean(p);
  for (const d of dirs) { const r = find(d + p + '.ogg') || (/\.(ogg|mp3|wav)$/i.test(p) ? find(d + p) : null); if (r) return r; }
  return null;
}
export function buffer(real) {
  let b = A.bufs.get(real);
  if (!b) {
    A.bufs.set(real, b = { buf: null, gen: A.gen });
    b.promise = track(fetch(urlOf(real)).then(r => r.arrayBuffer()).then(d => A.audio.ctx.decodeAudioData(d)).then(d => (b.buf = d), e => { console.warn('[cne] sound failed', real, e && e.message); return null; }));
  }
  b.gen = A.gen; return b;
}
export function preload(kind, p) { if (kind === 'image') image(p); else { const r = soundPath(p); if (r) buffer(r); } }

export class Snd {
  constructor(p, volume = 1, looped = false) {
    this._volume = 1; this._offset = 0; this._pitch = 1; this.playing = false; this.looped = false; this.onComplete = null; this.persist = false; this.exists = true; this.active = true; this.group = null; this.autoDestroy = false;
    this.real = null; this.length = 0; this.loopTime = 0; this._fade = null; this.assetPath = null; this.amplitude = 0; this.pan = 0; this.cameras = null;
    if (p != null) this.loadEmbedded(p, looped);
    this.volume = volume;
  }
  loadEmbedded(p, looped = false, autoDestroy = false, onComplete = null) {
    this.stop();
    this.assetPath = p instanceof Snd ? p.assetPath : p; this.real = p instanceof Snd ? p.real : soundPath(p); this.looped = !!looped; this.autoDestroy = autoDestroy; if (onComplete) this.onComplete = onComplete;
    if (!this.real) { if (p) warnOnce('missing sound', p); this.length = 0; return this; }
    this.length = (A.durs[this.real] || 0) * 1000; buffer(this.real);
    return this;
  }
  loadStream(p, looped, auto, cb) { return this.loadEmbedded(p, looped, auto, cb); }
  play(force = true, startTime = 0, endTime = null) {
    if (!this.exists || !this.real) return this;
    if (this.playing && !force) return this;
    this._halt(); this._offset = startTime || 0; this._begin();
    return this;
  }
  _begin(when = 0) {
    this.playing = true; A.sounds.add(this);
    const b = buffer(this.real);
    // A.hold: sounds asked for while a state loads start together with its first frame
    if (!b.buf || A.hold) { const id = this._wait = {}; Promise.all([b.promise, A.hold]).then(() => { if (this._wait === id && this.playing && b.buf) this._start(b.buf, 0); }); return; }
    this._start(b.buf, when);
  }
  _start(buf, when) {
    const c = A.audio.ctx, s = c.createBufferSource(), g = c.createGain();
    this._wait = null; this.length = buf.duration * 1000;
    s.buffer = buf; s.loop = this.looped; s.loopStart = this.loopTime / 1000; s.playbackRate.value = this._pitch; g.gain.value = this._gain();
    s.connect(g); g.connect(A.audio.master);
    when = Math.max(when, c.currentTime);
    s.start(when, Math.min(buf.duration, Math.max(0, this._offset / 1000)));
    this._t0 = when; this._src = s; this._g = g;
    s.onended = () => { if (this._src !== s) return; this._src = null; this.playing = false; this._offset = 0; A.sounds.delete(this); if (typeof this.onComplete === 'function') { try { this.onComplete(); } catch (e) { console.error('[cne] onComplete', e); } } };
  }
  _halt() { this._wait = null; const s = this._src; this._src = null; if (s) { s.onended = null; try { s.stop(); } catch (e) { } s.disconnect(); this._g.disconnect(); } this.playing = false; }
  _gain() { const v = Math.max(0, Math.min(1, this._volume)); return Number.isFinite(v) ? v : 1; }
  pause() { if (this.playing) { this._offset = this.time; this._halt(); this.paused = true; } return this; }
  resume() { if (this.paused && !this.playing && this.real) { this.paused = false; this._begin(); } return this; }
  stop() { this._halt(); this._offset = 0; this.paused = false; this._fade = null; A.sounds.delete(this); return this; }
  kill() { this.stop(); this.exists = false; } destroy() { this.kill(); }
  get time() {
    if (!this._src) return this._offset;
    const t = this._offset + Math.max(0, A.audio.ctx.currentTime - this._t0) * 1000 * this._pitch;
    return this.looped && this.length ? t % this.length : t;
  }
  set time(v) { v = +v || 0; const was = this.playing; if (was) this._halt(); this._offset = v; if (was) this._begin(); }
  get pitch() { return this._pitch; }
  set pitch(v) { if (this._src) { this._offset = this.time; this._t0 = Math.max(this._t0, A.audio.ctx.currentTime); this._src.playbackRate.value = v; } this._pitch = v; }
  get volume() { return this._volume; }
  set volume(v) { this._volume = +v; if (this._g) this._g.gain.value = this._gain(); }
  getActualVolume() { return this._volume; }
  fadeIn(d = 1, from = 0, to = 1, cb = null) { if (!this.playing) this.play(); return this._fadeTo(d, from, to, cb); }
  fadeOut(d = 1, to = 0, cb = null) { return this._fadeTo(d, this._volume, to, cb); }
  _fadeTo(d, from, to, cb) { this.volume = from; this._fade = { d: Math.max(d, 1e-4), t: 0, from, to, cb }; A.sounds.add(this); return this; }
  get fadeTween() { const s = this; return this._fade ? { cancel() { s._fade = null; }, active: true } : null; }
  set fadeTween(v) { if (!v) this._fade = null; }
  tick(dt) { const f = this._fade; if (!f) return; f.t += dt; const p = Math.min(1, f.t / f.d); this.volume = f.from + (f.to - f.from) * p; if (p >= 1) { this._fade = null; if (f.cb) f.cb(this); } }
}
// Starts several sounds on the same sample (instrumental and vocals)
export function playTogether(list, from = 0) {
  const when = A.audio.ctx.currentTime + 0.03;
  for (const s of list) if (s && s.real) { s._halt(); s._offset = from; s.paused = false; if (!s.length || from < s.length) s._begin(when); }
}
