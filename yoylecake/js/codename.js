// Codename Engine ports: boot, the names scripts can see (FlxG, Paths, Options...), menus the engine itself supplies.
import { W, H, view, loadFont, clamp } from './util.js';
import * as hx from './hx.js';
import { A, Snd, loadBundle, image, atlas, hasAtlas, find, exists, text, clean, listFolder, soundPath, settle, urlOf, warnOnce } from './cneassets.js';
import * as F from './cneflx.js';
import { ctx, FlxSprite, FlxText, FunkinText, FunkinSprite, FlxGroup, FlxSpriteGroup, FlxBar, CCamera, HudCamera, HMap, signal, report, ev, Script, ScriptPack, STATIC, CustomShader, gradientSprite, Point, fpsLerp } from './cneflx.js';
import { CState, SubState, ModState, ModSubState, Transition, Conductor, controls, host } from './cnestate.js';
import { PlayState, Character, HealthIcon, Stage, StageCharPos, Note, Strum, StrumLine, GameOverSubstate, songMeta, instPath, voicesPath } from './cneplay.js';

import { prepare as prep } from './cnehx.js';

let game = null;
const S = () => game.settings;

// ---------------------------------------------------------------- save data (own key: ports share one origin)
const KEY = 'cne_save_', saveKey = () => KEY + game.modDef.id;
const store = { data: {}, scores: {} };
function loadSave() { try { const d = JSON.parse(localStorage.getItem(saveKey()) || '{}'); store.data = d.data || {}; store.scores = d.scores || {}; } catch (e) { } }
function flush() { try { localStorage.setItem(saveKey(), JSON.stringify(store)); } catch (e) { } return true; }
const NOSCORE = { score: 0, accuracy: 0, misses: 0, hits: new HMap(), date: null };

// ---------------------------------------------------------------- mouse
const mouse = {
  _x: -9999, _y: -9999, _d: false, _q: [], justPressed: false, pressed: false, justReleased: false, wheel: 0, _w: 0, justMoved: false, pressedRight: false, justPressedRight: false, enabled: true,
  init(el) {
    const at = e => { if (e.pointerType === 'mouse' && !e.movementX && !e.movementY && e.type !== 'pointerdown') return; const r = el.getBoundingClientRect(); this._x = (e.clientX - r.left) / r.width * view.w - view.ox; this._y = (e.clientY - r.top) / r.height * view.h - view.oy; this._m = true; };
    addEventListener('pointermove', at); el.addEventListener('pointerdown', e => { at(e); this._q.push(true); }); addEventListener('pointerup', e => { at(e); this._q.push(false); }); el.addEventListener('wheel', e => { this._w -= Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  },
  tick() { this.justPressed = this.justReleased = false; for (const d of this._q.splice(0)) { if (d) this.justPressed = true; else if (this.pressed) this.justReleased = true; this.pressed = d; } this.wheel = this._w; this._w = 0; this.justMoved = !!this._m; this._m = false; },
  end() { },
  get visible() { return this._v !== false; }, set visible(v) { this._v = v; const c = document.getElementById('view'); if (c) c.style.cursor = v ? 'default' : 'none'; },
  get screenX() { return this._x; }, get screenY() { return this._y; }, get viewX() { return this._x; }, get viewY() { return this._y; }, get x() { return this.getWorldPosition().x; }, get y() { return this.getWorldPosition().y; },
  _in(cam) { cam = cam || host.camera; const z = cam.zoom * cam.zoomMultiplier; return new Point((this._x - cam.x - cam.width / 2) / z + cam.width / 2, (this._y - cam.y - cam.height / 2) / z + cam.height / 2); },
  getScreenPosition(cam, p) { const q = this._in(cam); return p ? p.set(q.x, q.y) : q; }, getViewPosition(cam, p) { return this.getScreenPosition(cam, p); },
  getWorldPosition(cam, p) { cam = cam || host.camera; const q = cam ? this._in(cam) : new Point(this._x, this._y); if (cam) q.add(cam.scroll.x, cam.scroll.y); return p ? p.set(q.x, q.y) : q; }, getPosition(p) { return this.getWorldPosition(null, p); },
  overlaps(o, cam) { cam = cam || (o.cameras && o.cameras[0]) || host.camera; if (o.members) return o.members.some(m => m && this.overlaps(m, cam)); const p = this._in(cam), f = o.scrollFactor || { x: 1, y: 1 }, x = o.x - cam.scroll.x * f.x, y = o.y - cam.scroll.y * f.y; return p.x >= x && p.x < x + o.width && p.y >= y && p.y < y + o.height; },
};
host.mouse = mouse; host.image = image; host.saveScore = (n, d, s) => { const k = n.toLowerCase() + '/' + d, o = store.scores[k]; if (!o || s.score > o.score) store.scores[k] = { ...s, date: new Date().toString() }; flush(); };

// ---------------------------------------------------------------- FlxG
const define = (o, src) => Object.defineProperties(o, Object.getOwnPropertyDescriptors(src));
const asSound = p => typeof p === 'string' ? p : p && p.assetPath || p;
function installFlxG() {
  const rnd = hx.FlxG.random, sig = host.signals = Object.fromEntries(['preUpdate', 'postUpdate', 'preStateSwitch', 'postStateSwitch', 'preStateCreate', 'preDraw', 'postDraw', 'focusLost', 'focusGained', 'gameResized', 'preGameStart', 'postGameStart', 'preGameReset', 'postGameReset'].map(k => [k, signal()]));
  const cams = { get list() { return host.cameras; }, add: (c, d = true) => host.addCamera(c, d), remove: c => host.removeCamera(c), insert: (c, i, d = true) => host.insertCamera(c, i, d), reset: c => host.resetCameras(c), setDefaultDrawTarget(c, v) { host.defaults = host.defaults.filter(x => x !== c); if (v) host.defaults.push(c); }, get bgColor() { return host.camera.bgColor; }, set bgColor(v) { for (const c of host.cameras) c.bgColor = v; } };
  const sound = {
    play(p, vol = 1, loop = false, group = null, auto = true, done = null) { const s = new Snd(asSound(p), vol ?? 1, loop); if (done) s.onComplete = done; return s.play(); },
    load(p, vol = 1, loop = false, group = null, auto = false, play = false, url = null, done = null) { const s = new Snd(asSound(p), vol ?? 1, loop); if (done) s.onComplete = done; if (play) s.play(); return s; },
    playMusic(p, vol = 1, loop = true) { return host.playMusic(asSound(p), vol ?? 1, loop ?? true); },
    get music() { return host.music; }, set music(v) { if (host.music && host.music !== v) host.music.stop(); host.music = v; if (v) v.persist = true; },
    get volume() { return S().volume; }, set volume(v) { S().volume = clamp(v, 0, 1); game.saveSettings(); }, get muted() { return this._m || false; }, set muted(v) { this._m = v; game.audio.volume = v ? 0 : S().volume; },
    list: { add() { }, recycle: () => new Snd(), members: [] }, defaultMusicGroup: null, defaultSoundGroup: null, destroy() { for (const s of [...A.sounds]) if (!s.persist) s.stop(); }, pause() { for (const s of A.sounds) s.pause(); }, resume() { }, cache: p => { new Snd(p); }, stream: (...a) => sound.play(...a),
  };
  const g = {
    _requestedState: null, addShader(s) { (host.gameShaders = host.gameShaders || []).push(s); }, removeShader(s) { host.gameShaders = (host.gameShaders || []).filter(x => x !== s); }, setFilters(f) { host.gameShaders = f ? f.map(x => x.shader || x) : []; }, stage: { quality: 0, window: null, addEventListener() { }, removeEventListener() { } }, x: 0, y: 0, ticks: 0, focusLostFramerate: 60,
  };
  Object.defineProperty(g, '_requestedState', { get: () => host.requested, set: v => { host.requested = v; } }); Object.defineProperty(g, 'ticks', { get: () => performance.now() | 0 });
  define(hx.FlxG, {
    get elapsed() { return F.FG.elapsed; }, get state() { return host.state; }, get camera() { return host.camera; }, set camera(c) { if (c) host.cameras[0] = c; }, get cameras() { return cams; }, get width() { return W; }, get height() { return H; }, initialWidth: W, initialHeight: H,
    mouse, sound, signals: sig, game: g, stage: g.stage, random: { ...rnd, getObject: (a, w) => { if (!a || !a.length) return null; if (!w) return a[Math.floor(Math.random() * a.length)]; let r = Math.random() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < a.length; i++) if ((r -= w[i]) < 0) return a[i]; return a[a.length - 1]; }, floatNormal: (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()) },
    save: { get data() { return store.data; }, flush, bind: () => true, erase() { store.data = {}; store.scores = {}; flush(); return true; }, close: flush }, get timeScale() { return host.timeScale; }, set timeScale(v) { host.timeScale = v; }, autoPause: true, get fullscreen() { return !!document.fullscreenElement; }, set fullscreen(v) { try { const r = v ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen(); if (r && r.catch) r.catch(() => { }); } catch (e) { } },
    switchState: s => host.switchState(s), resetState() { const s = host.state; host.switchState(s instanceof ModState ? new ModState(s.scriptName, s.data) : new s.constructor()); }, resetGame() { host.switchState(new TitleState()); }, openURL: u => openURL(u), bitmap: { add: p => image(p), get: p => image(p), remove() { }, clearCache() { }, whitePixel: null }, resizeWindow() { }, resizeGame() { }, updateFramerate: 60, drawFramerate: 60,
  });
  const T = hx.FlxTween; Object.assign(T, hx.FlxTweenType, {
    color(s, d = 1, from, to, o) { const col = v => typeof v === 'string' ? F.colorOf(v) : v; from = col(from ?? (s ? s.color : -1)); to = col(to); if (((from >>> 24) & 255) === 0 && from <= 0xFFFFFF && from > 0) from |= 0; return T.num(0, 1, d, o, t => { const c = hx.FlxColor.interpolate(from, to, t); if (s) { s.color = c; if ('alpha' in s && s.borderColor === undefined) s.alpha = ((c >>> 24) & 255) / 255; else if ('alpha' in s) s.alpha = ((c >>> 24) & 255) / 255; } }); },
    cubicMotion(o, x0, y0, x1, y1, x2, y2, x3, y3, d = 1, opt) { return T.num(0, 1, d, opt, t => { const u = 1 - t; o.x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3; o.y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3; }); },
    quadMotion(o, x0, y0, x1, y1, x2, y2, d = 1, dur = true, opt) { return T.num(0, 1, d, opt, t => { const u = 1 - t; o.x = u * u * x0 + 2 * u * t * x1 + t * t * x2; o.y = u * u * y0 + 2 * u * t * y1 + t * t * y2; }); },
    shake(s, i = 0.05, d = 1, axes = 'xy', opt) { const x = s.offset.x, y = s.offset.y; return T.num(0, 1, d, opt, t => { s.offset.x = x + (t < 1 ? (Math.random() * 2 - 1) * i * s.width : 0); s.offset.y = y + (t < 1 ? (Math.random() * 2 - 1) * i * s.height : 0); }); },
    flicker(s, d = 1, p = 0.08, opt) { return T.num(0, 1, d, opt, t => { s.visible = t >= 1 || Math.floor(t * d / p) % 2 === 1; }); },
  });
  Object.defineProperty(T, 'globalManager', { configurable: true, value: { cancelTweensOf: T.cancelTweensOf, clear: () => ctx.tweens.clear(), completeTweensOf: T.completeTweensOf, completeAll() { }, forEach: f => ctx.tweens.list.slice().forEach(f), get active() { return true; }, set active(v) { } } });
}
function openURL(u) { if (/^https?:\/\//i.test(u)) window.open(u, '_blank', 'noopener'); }

// ---------------------------------------------------------------- Paths, Assets, Options...
const p = (dir, ext) => k => k == null ? null : `${dir}${k}${ext}`;
const Paths = {
  image: p('images/', '.png'), music: k => `music/${k}.ogg`, sound: k => `sounds/${k}.ogg`, soundRandom: (k, a, b) => `sounds/${k}${a + Math.floor(Math.random() * (b - a + 1))}.ogg`, video: (k, ext = 'mp4') => `videos/${k}.mp4`, font: k => 'fonts/' + k, txt: k => `data/${k}.txt`, json: k => `data/${k}.json`, xml: k => `data/${k}.xml`, ini: k => `data/${k}.ini`, file: k => k, getPath: k => k, script: k => find(k) ? k : k + '.hx', chart: (s, d = 'hard') => `songs/${s}/charts/${d}.json`,
  inst: (s, d) => instPath(s, d), voices: (s, d, x = '') => voicesPath(s, d, x), fragShader: k => `shaders/${k}.frag`, fragShaderPath: k => `shaders/${k}.frag`, getSparrowAtlas: k => atlas('images/' + k), getSparrowAtlasAlt: k => atlas(k), getPackerAtlas: k => atlas('images/' + k), getFrames: k => atlas(find(k) ? k : 'images/' + k), framesExists: k => hasAtlas(k), getFolderContent: (k, addPath = false) => listFolder(k).map(f => addPath ? clean(k).replace(/\/?$/, '/') + f : f), getFolderDirectories: (k, addPath = false) => listFolder(k, true).map(f => addPath ? clean(k).replace(/\/?$/, '/') + f : f), assetsTree: { existsSpecific: k => exists(k) },
};
const Assets = { exists: k => exists(k), getText: k => text(k) ?? '', getPath: k => k, getBytes: k => k, getBitmapData: k => image(k), getSound: k => k, getMusic: k => k, getFont: k => ({ fontName: k }), list: () => [...A.mod.files.values()], cache: { hasSound: () => true, hasBitmapData: () => true, clear() { } } };
const Options = { get gameplayShaders() { return S().shaders; }, get camZoomOnBeat() { return S().camZooms; }, get downscroll() { return S().downscroll; }, set downscroll(v) { S().downscroll = v; }, get ghostTapping() { return S().ghostTapping; }, get flashingMenu() { return S().flashing; }, get splashesEnabled() { return S().splashes; }, naughtyness: true, lowMemoryMode: false, colorHealthBar: true, week6PixelPerfect: true, antialiasing: true, framerate: 60, autoPause: true, hitWindow: 180, songOffset: 0, betaUpdates: false, streamedVocals: false, streamedMusic: false, quality: 1, get volumeMusic() { return 1; }, save() { game.saveSettings(); } };
const lines = t => (t || '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const CoolUtil = {
  coolTextFile: k => lines(text(k)), fpsLerp, numberArray: (n, m = 0) => Array.from({ length: Math.max(0, n - m) }, (_, i) => i + m), playMenuSFX: (t = 0, v = 1) => hx.FlxG.sound.play('sounds/menu/' + ({ SCROLL: 'scroll', CONFIRM: 'confirm', CANCEL: 'cancel', CHECKED: 'checkboxChecked', UNCHECKED: 'checkboxUnchecked', WARNING: 'warning' }[t] || ['scroll', 'confirm', 'cancel', 'checkboxChecked', 'checkboxUnchecked', 'warning'][t] || 'scroll') + '.ogg', v),
  playMusic: (k, persist = false, v = 1, loop = true, bpm = 102) => { const s = host.playMusic(k, v, loop), ini = text(clean(k).replace(/\.ogg$/, '.ini')), m = ini && /BPM\s*=\s*([\d.]+)/i.exec(ini); Conductor.changeBPM(m ? +m[1] : bpm); return s; }, playMenuSong: (fade = false) => { if (host.music && host.music.playing) return; const s = CoolUtil.playMusic('music/freakyMenu.ogg', true, fade ? 0 : 1); if (fade) s.fadeIn(4, 0, 0.7); },
  setGraphicSizeFloat(s, w = 0, h = 0) { s.setGraphicSize(w, h); }, setUnstretchedGraphicSize(s, w, h, fill = true, max = 0) { const k = Math[fill ? 'max' : 'min'](w / s.frameWidth, h / s.frameHeight); s.scale.set(max > 0 && k > max ? max : k, max > 0 && k > max ? max : k); s.updateHitbox(); }, quantize: (v, q) => Math.floor(v * q + 0.5) / q, bound: clamp, getDefault: (a, b) => a ?? b, addZeros: (s, n) => String(s).padStart(n, '0'), openURL, flxeaseFromString: (e, d) => hx.FlxEase[e + (e === 'linear' ? '' : d || '')], last: a => a[a.length - 1], maxInt: Math.max, getSizeString: n => n + 'B',
};
const inert = (name, own = {}) => new Proxy(Object.assign(function () { }, own), { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'prototype' ? t.prototype : k in t && k !== 'name' && k !== 'length' ? t[k] : () => null, set: () => true });
const win = { set title(v) { this._t = v; document.title = v; }, get title() { return this._t || document.title; }, x: 320, y: 180, width: W, height: H, maximized: false, get fullscreen() { return hx.FlxG.fullscreen; }, set fullscreen(v) { hx.FlxG.fullscreen = v; }, borderless: false, resizable: true, opacity: 1, frameRate: 60, setIcon() { }, resize(w, h) { this.width = w; this.height = h; }, move(x, y) { this.x = x; this.y = y; }, close() { }, focus() { }, alert: (m, t) => game.toast(String(m)), onClose: Object.assign(signal(), { cancel() { } }), onFocusIn: signal(), onFocusOut: signal(), onResize: signal(), onMove: signal(), get display() { return DISPLAY; } };
const DISPLAY = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1080 }, currentMode: { width: 1920, height: 1080, refreshRate: 60 }, name: 'Display' };
const WindowUtils = { get winTitle() { return win.title; }, set winTitle(v) { win.title = v; }, prefix: '', suffix: '', preventClosing: false, onClosing: null, resetTitle() { win.title = game.title; }, resetClosing() { } };
const songList = () => { const has = l => l.filter(n => find(`songs/${n}/meta.json`)); return ['data/config/freeplaySonglist.txt', 'data/freeplaySonglist.txt'].map(f => has(lines(text(f)))).find(l => l.length) || has(listFolder('songs', true)); }; // a list with none of the mod's songs is the base game's
const Freeplay = { get: () => ({ songs: songList().map(songMeta) }) };
const Week = { loadWeek(n) { const x = F.parseXML(text(`data/weeks/weeks/${n}.xml`) || ''); return x ? { id: n, name: x.get('name') || n, songs: x.kids.filter(k => k.name === 'song').map(k => ({ name: k.innerData.trim(), hide: false })), difficulties: x.kids.filter(k => k.name === 'difficulty').map(k => k.get('name')), chars: [], sprite: x.get('sprite') } : null; }, loadWeekList: () => lines(text('data/weeks/weeks.txt')) };
Week.get = Week.loadWeek;

// ---------------------------------------------------------------- video
const videos = new Set();
export class FlxVideoSprite extends FlxSprite {
  constructor(x = 0, y = 0) {
    super(x, y); const s = this, v = this.video = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; this.autoPause = true; this.autoVolumeHandle = true; this.frame = { solid: false, fw: W, fh: H, offX: 0, offY: 0 }; this.vw = W; this.vh = H; this._vol = 1;
    this.bitmap = { onFormatSetup: signal(), onEndReached: signal(), onOpening: signal(), onPlaying: signal(), onPaused: signal(), onStopped: signal(), onEncounteredError: signal(), bitmapData: null, get isPlaying() { return s.playing; }, get time() { return v.currentTime * 1000; }, set time(t) { v.currentTime = t / 1000; }, get length() { return v.duration * 1000; }, get rate() { return v.playbackRate; }, set rate(r) { v.playbackRate = r; }, get volume() { return s._vol * 100; }, set volume(q) { s._vol = q > 1 ? q / 100 : q; s._setVol(); }, get mute() { return v.muted; }, set mute(m) { v.muted = m; }, stop() { s.stop(); }, play() { s.play(); }, pause() { s.pause(); }, resume() { s.resume(); }, dispose() { s.destroy(); }, get width() { return s.vw; }, get height() { return s.vh; } };
    v.addEventListener('ended', () => { if (!this.playing) return; this.playing = false; this.bitmap.onEndReached(); });
  }
  load(p, opts = []) {
    const r = find(p) || find('videos/' + p + '.mp4'); if (!r) { warnOnce('missing video', p); return false; } const v = this.video, d = A.vids[r]; [this.vw, this.vh] = d || [W, H]; this.bitmap.bitmapData = { width: this.vw, height: this.vh };
    this.frame.fw = this.frameWidth = this.width = this.vw; this.frame.fh = this.frameHeight = this.height = this.vh; this.centerOrigin(); v.loop = (Array.isArray(opts) ? opts : []).some(o => /input-repeat=(?!0)/.test(o)); v.src = urlOf(r); v.load(); videos.add(this); this._setVol();
    const q = new Promise(res => { v.addEventListener('canplay', res, { once: true }); v.addEventListener('error', () => { warnOnce('video failed', r); res(); }, { once: true }); setTimeout(res, 6000); }); A.pending.add(q); q.then(() => A.pending.delete(q)); return true;
  }
  _setVol() { this.video.volume = clamp(this._vol * S().volume, 0, 1); }
  get volume() { return this._vol; } set volume(v) { this._vol = v; this._setVol(); }
  play() { if (!this.video.src) return false; this.playing = true; this.ended = false; this._setVol(); const go = () => { if (!this.playing) return; if (!this.fmt) { this.fmt = true; this.bitmap.onFormatSetup(); } this.bitmap.onPlaying(); const r = this.video.play(); if (r) r.catch(e => { if (e.name !== 'AbortError') console.warn('[cne] video', e.message); }); }; if (A.hold) A.hold.then(go); else go(); return true; }
  pause() { this.video.pause(); this.paused = true; } resume() { this.paused = false; if (this.playing) this.video.play().catch(() => { }); } togglePaused() { if (this.paused) this.resume(); else this.pause(); }
  stop() { this.playing = false; this.video.pause(); this.hasLast = false; }
  destroy() { super.destroy(); this.playing = false; videos.delete(this); this.video.pause(); this.video.removeAttribute('src'); this.video.load(); }
  drawFrame(c) {
    const v = this.video; if (!this.playing && !this.hasLast) return;
    if (this.shader || this.color !== 0xFFFFFF && (this.color & 0xFFFFFF) !== 0xFFFFFF) { /* drawn without tint or shader */ }
    // while seeking or buffering a video has no picture to give: keep the last one
    if (v.readyState >= 2 && !v.seeking) { if (!this.last) { this.last = document.createElement('canvas'); this.lc = this.last.getContext('2d'); } if (this.last.width !== v.videoWidth) { this.last.width = v.videoWidth || 1; this.last.height = v.videoHeight || 1; } if (v.currentTime !== this.lt) { this.lc.drawImage(v, 0, 0); this.lt = v.currentTime; this.hasLast = true; } }
    if (this.hasLast) c.drawImage(this.last, 0, 0, this.frameWidth, this.frameHeight);
  }
}
host.pauseVideos = on => { for (const v of videos) if (v.playing && !v.paused === on) { if (on) { v.video.pause(); v._held = true; } else if (v._held) { v._held = false; v.video.play().catch(() => { }); } } };

// ---------------------------------------------------------------- particles, trail, bitmap helpers
class Range { constructor(a = 0, b = a, c = a, d = b) { this.set(a, b, c, d); } set(a = 0, b = a, c = a, d = b) { this.a = a; this.b = b; this.c = c; this.d = d; return this; } pick() { return this.a + Math.random() * (this.b - this.a); } }
class FlxParticle extends FlxSprite { constructor() { super(); this.exists = false; this.lifespan = 0; this.age = 0; } update(dt) { this.age += dt; if (this.lifespan > 0 && this.age >= this.lifespan) { this.kill(); return; } super.update(dt); } onEmit() { } }
class FlxTypedEmitter extends FlxGroup {
  constructor(x = 0, y = 0, size = 0) { super(size); this.px = x; this.py = y; this.width = this.height = 0; this.launchMode = 'CIRCLE'; this.velocity = new Range(-100, -100, 100, 100); this.alpha_ = new Range(1); this.lifespan = new Range(3); this.angularVelocity = new Range(0); this.angle = new Range(0); this.scale = null; this.acceleration = new Range(0); this.emitting = false; this.frequency = 0.1; this._t = 0; this._left = 0; this._q = 0; const g = this; this.members = []; Object.defineProperty(this, 'alpha', { get: () => g._a, set: v => { if (v instanceof Range) g._a = v; } }); this._a = this.alpha_; }
  get x() { return this.px; } set x(v) { this.px = v; } get y() { return this.py; } set y(v) { this.py = v; } setPosition(x, y) { this.px = x; this.py = y; }
  start(explode = true, freq = 0.1, qty = 0) { this.exists = this.visible = true; this.emitting = true; this.frequency = freq; this._q = qty; this._n = 0; this._t = 0; if (explode) { const n = qty || this.members.length; for (let i = 0; i < n; i++) this.emitParticle(); this.emitting = false; } return this; }
  emitParticle() { const p = this.members.find(m => !m.exists); if (!p) return null; const v = this.velocity, sq = this.launchMode === 'SQUARE'; p.revive(); p.age = 0; p.lifespan = this.lifespan.pick(); p.setPosition(this.px + Math.random() * this.width - p.width / 2, this.py + Math.random() * this.height - p.height / 2); if (sq) p.velocity.set(v.a + Math.random() * (v.c - v.a), v.b + Math.random() * (v.d - v.b)); else { const a = Math.random() * Math.PI * 2, s = Math.hypot(v.c, v.d) * Math.random(); p.velocity.set(Math.cos(a) * s, Math.sin(a) * s); } p.angularVelocity = this.angularVelocity.pick(); p.alpha = this._a.pick(); if (this.scale) { const s = this.scale.pick(); p.scale.set(s, s); } p.onEmit(); return p; }
  makeParticles(w = 2, h = 2, c = -1, n = 50) { for (let i = 0; i < n; i++) { const p = new FlxParticle(); p.makeGraphic(w, h, c); this.add(p); } return this; }
  update(dt) { if (this.emitting) { this._t += dt; let k = 0; while (this._t >= this.frequency && k++ < 50) { this._t -= Math.max(this.frequency, 1e-3); this.emitParticle(); if (this._q && ++this._n >= this._q) { this.emitting = false; break; } } } super.update(dt); }
  // `alpha` is a range here, not the group's opacity
  drawSelf(r, c, cam, a, inh) { const mine = this.cameras || inh; r._drawList(this.members, c, cam, a, mine); }
}
class FlxTrail extends FlxSpriteGroup {
  constructor(t, g = null, len = 10, delay = 3, alpha = 0.4, diff = 0.05) { super(); this.target = t; this.delay = delay; this._n = 0; this.hist = []; for (let i = 0; i < len; i++) { const s = new FlxSprite(); s.alpha = Math.max(0, alpha - diff * i); s.exists = false; this.members.push(s); } }
  update() { if (++this._n < this.delay) return; this._n = 0; const t = this.target; this.hist.unshift({ x: t.x, y: t.y, f: t.frame, ox: t.offset.x + (t.frameOffset ? t.frameOffset.x * t.scale.x : 0), oy: t.offset.y + (t.frameOffset ? t.frameOffset.y * t.scale.y : 0), sx: t.scale.x, sy: t.scale.y, fx: t.flipX, a: t.angle }); this.hist.length = Math.min(this.hist.length, this.members.length); this.hist.forEach((h, i) => { const s = this.members[i]; if (!h.f) return; s.exists = true; s.setFrame(h.f); s.setPosition(h.x, h.y); s.offset.set(h.ox, h.oy); s.origin.set(t.origin.x, t.origin.y); s.scale.set(h.sx, h.sy); s.flipX = h.fx; s.angle = h.a; s.antialiasing = t.antialiasing; s.scrollFactor.set(t.scrollFactor.x, t.scrollFactor.y); }); }
}
class BitmapData {
  constructor(w, h) { const c = this.c = document.createElement('canvas'); c.width = this.width = w; c.height = this.height = h; }
  draw(o) { const f = o && o._ops; if (f) for (const op of f) op(this.c.getContext('2d')); }
  // drawn pixels already here act as the mask when the target is its own alpha source
  copyPixels(src, r, p, alpha) { const x = this.c.getContext('2d'), im = src.c || src.bmp || src; x.save(); if (alpha === this) x.globalCompositeOperation = 'source-in'; if (im.width) x.drawImage(im, r.x, r.y, r.width, r.height, p.x, p.y, r.width, r.height); x.restore(); }
  fillRect(r, c) { const x = this.c.getContext('2d'); x.fillStyle = '#' + ((c & 0xFFFFFF) >>> 0).toString(16).padStart(6, '0'); x.fillRect(r.x, r.y, r.width, r.height); } dispose() { } static fromFile(p) { return image(p); }
}
// Stands in for the player's Discord picture
function avatar() { const b = new BitmapData(256, 256), x = b.c.getContext('2d'); x.fillStyle = '#5865f2'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 100, 46, 0, 7); x.fill(); x.beginPath(); x.ellipse(128, 226, 84, 66, 0, 0, 7); x.fill(); return b; }
class HaxeDate extends Date { static now() { return new HaxeDate(); } static fromTime(t) { return new HaxeDate(t); } static fromString(s) { return new HaxeDate(s); } toString() { const p = n => String(n).padStart(2, '0'); return `${this.getFullYear()}-${p(this.getMonth() + 1)}-${p(this.getDate())} ${p(this.getHours())}:${p(this.getMinutes())}:${p(this.getSeconds())}`; } }
class DisplaySprite {
  constructor() { const n = () => { }, ops = this._ops = []; this.graphics = { beginFill: c => ops.push(x => { x.fillStyle = '#' + ((c & 0xFFFFFF) >>> 0).toString(16).padStart(6, '0'); }), drawCircle: (cx, cy, r) => ops.push(x => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }), drawRect: (a, b, w, h) => ops.push(x => x.fillRect(a, b, w, h)), endFill: n, clear: () => { ops.length = 0; }, lineStyle: n }; }
  addChild() { }
}

// ---------------------------------------------------------------- states the engine supplies
export class TitleState extends CState { get className() { return 'TitleState'; } }
class MainMenuState extends CState { get className() { return 'MainMenuState'; } }
class StoryMenuState extends CState { get className() { return 'StoryMenuState'; } }
class FreeplayState extends CState { get className() { return 'FreeplayState'; } }
class PauseSubState extends SubState {
  constructor() { super(false); this.menuItems = ['Resume', 'Restart Song', 'Change Controls', 'Change Options', 'Exit to menu']; this.curSelected = 0; this.game = PlayState.instance; }
  create() {
    const s = this.script = PauseSubState.script ? Script.create(PauseSubState.script) : null; host.pauseVideos(true); if (s) { s.setParent(this); s.load(); } const e = ev({ music: 'breakfast', options: this.menuItems }); if (s) s.call('create', [e]); this.menuItems = e.options;
    if (soundPath('music/' + e.music)) { const m = this.pauseMusic = hx.FlxG.sound.load('music/' + e.music + '.ogg', 0, true); m.play(false, Math.random() * m.length / 2); } if (this.off = e.cancelled) return;
    this.cam = new CCamera(); this.cam.bgColor = 0x99000000 | 0; host.addCamera(this.cam, false); this.cameras = [this.cam]; this.items = this.menuItems.map((t, i) => this.add(new FunkinText(60, 200 + i * 70, 0, t, 48))); this.sel(0);
  }
  createPost() { if (this.script) this.script.call('postCreate'); }
  sel(d) { const n = this.menuItems.length; this.curSelected = (this.curSelected + d + n) % n; this.items.forEach((t, i) => t.alpha = i === this.curSelected ? 1 : 0.6); if (d) CoolUtil.playMenuSFX(0, 0.7); }
  update(dt) { super.update(dt); const m = this.pauseMusic; if (m && m.volume < 0.5) m.volume += 0.01 * dt; if (this.script) this.script.call('update', [dt]); if (this.off || this._closed) return; if (controls.UP_P) this.sel(-1); if (controls.DOWN_P) this.sel(1); if (controls.ACCEPT_P) this.selectOption(); }
  selectOption() {
    const e = ev({ name: this.menuItems[this.curSelected] }); if (this.script) this.script.call('onSelectOption', [e]); if (e.cancelled) return;
    switch (e.name) {
      case 'Resume': this.close(); break; case 'Restart Song': this.game.registerSmoothTransition(); hx.FlxG.switchState(new PlayState()); break;
      case 'Change Controls': this.persistentDraw = false; this.openSubState(new OptionsScreen(true)); break; case 'Change Options': hx.FlxG.switchState(new OptionsMenu(() => hx.FlxG.switchState(new PlayState()))); break;
      case 'Exit to menu': CoolUtil.playMenuSong(); hx.FlxG.switchState(PlayState.isStoryMode ? new StoryMenuState() : new FreeplayState()); break;
    }
  }
  close() { this._closed = true; super.close(); }
  destroy() { if (this.script) this.script.destroy(); if (this.pauseMusic) this.pauseMusic.destroy(); if (this.cam) host.removeCamera(this.cam); host.pauseVideos(false); super.destroy(); }
}
PauseSubState.script = '';
host.PauseSubState = PauseSubState;

// Settings: the page's own options plus the check boxes of data/config/options.xml
const DIR_NAMES = ['Left', 'Down', 'Up', 'Right'];
const keyLabel = c => c ? c.replace(/^(Key|Digit|Arrow)/, '') : '---';
class OptionsScreen extends SubState {
  constructor(keysOnly = false, exit = null) { super(false); this.keysOnly = keysOnly; this.exit = exit; }
  create() {
    this.cam = new CCamera(); this.cam.bgColor = 0xFF101820 | 0; host.addCamera(this.cam, false); this.cameras = [this.cam]; const bg = find('images/menus/menuBG.png') || find('images/menus/menuDesat.png'); if (bg) { const b = this.add(new FlxSprite(0, 0, bg)); b.setGraphicSize(W, H); b.updateHitbox(); b.color = 0xFF3F5F7F | 0; }
    const t = (n, k, d) => ({ n, d, get: () => S()[k] ? 'ON' : 'OFF', act: () => { S()[k] = !S()[k]; game.saveSettings(); } }), D = store.data, rows = [];
    if (!this.keysOnly) {
      rows.push({ head: 'GAMEPLAY' }, t('Downscroll', 'downscroll', 'Notes move down instead of up.'), t('Ghost Tapping', 'ghostTapping', 'Pressing a key with no note is not a miss.'), t('Botplay', 'botplay', 'The game plays by itself. Scores are not saved.'), t('Note Splashes', 'splashes', 'Splashes on "Sick!" hits.'), { head: 'APPEARANCE' }, t('Shaders', 'shaders', 'Screen effects. Turn off if the game is slow.'), t('Camera Zoom on Beat', 'camZooms', ''), t('Flashing Lights', 'flashing', 'Full-screen flashes.'), { n: 'Volume', d: 'Left/Right to change.', get: () => Math.round(S().volume * 100) + '%', act: d => { S().volume = clamp(Math.round((S().volume + (d || 1) * 0.1) * 10) / 10, 0, 1); game.saveSettings(); } });
      const x = F.parseXML('<r>' + (text('data/config/options.xml') || '') + '</r>'); if (x) for (const m of x.kids) if (m.name === 'menu') { rows.push({ head: m.get('name') }); for (const c of m.kids) if (c.name === 'checkbox') { const id = c.get('id'); rows.push({ n: c.get('name'), d: c.get('desc'), get: () => D[id] ? 'ON' : 'OFF', act: () => { D[id] = !D[id]; flush(); } }); } }
    }
    rows.push({ head: 'KEYS (Enter, then press the new key)' }); DIR_NAMES.forEach((n, i) => [0, 1].forEach(j => rows.push({ n: `Note ${n}${j ? ' (2)' : ''}`, d: '', get: () => this.wait === i * 2 + j ? 'press a key' : keyLabel(S().binds[i][j]), act: () => { this.wait = i * 2 + j; game.input.just.clear(); } })));
    this.rows = rows; this.texts = rows.map(r => { const a = this.add(new FunkinText(140, 0, 0, r.head || r.n, r.head ? 26 : 32)); if (r.head) a.color = 0xFFFFE066 | 0; const b = r.head ? null : this.add(new FunkinText(840, 0, 0, '', 32)); return [a, b]; }); const bar = this.add(new FlxSprite(0, H - 50).makeGraphic(W, 50, 0xB0000000 | 0)); this.desc = this.add(new FunkinText(20, H - 38, W - 40, '', 20)); this.desc.alignment = 'center'; this.cur = 1; this.y0 = 0; this.place(1);
  }
  place(k) { const ty = clamp(this.cur * 48 - 280, 0, Math.max(0, this.rows.length * 48 - 580)); this.y0 += (ty - this.y0) * k; this.texts.forEach(([a, b], i) => { const y = 50 + i * 48 - this.y0; a.y = y; a.visible = y > -40 && y < H - 60; a.alpha = this.rows[i].head || i === this.cur ? 1 : 0.55; if (b) { b.y = y; b.visible = a.visible; b.alpha = a.alpha; const v = this.rows[i].get(); if (b.text !== v) b.text = v; } }); const d = this.rows[this.cur].d || ''; if (this.desc.text !== d) this.desc.text = d; }
  move(d) { do this.cur = (this.cur + d + this.rows.length) % this.rows.length; while (this.rows[this.cur].head); CoolUtil.playMenuSFX(0, 0.7); }
  update(dt) {
    super.update(dt); if (this.wait != null) { const k = [...game.input.just][0]; if (k) { if (k !== 'Escape') { const b = S().binds.map(r => r.slice()); for (const r of b) for (let j = 0; j < 2; j++) if (r[j] === k) r[j] = null; b[this.wait >> 1][this.wait & 1] = k; S().customBinds = b; game.saveSettings(); } this.wait = null; } this.place(0.3); return; }
    const J = c => game.input.justPressed(c); if (J('ArrowUp')) this.move(-1); if (J('ArrowDown')) this.move(1); if (mouse.wheel) this.move(-mouse.wheel); const r = this.rows[this.cur]; if (J('ArrowLeft')) r.n === 'Volume' && r.act(-1); if (J('ArrowRight')) r.n === 'Volume' && r.act(1); if (J('Enter') || J('Space')) { r.act(); CoolUtil.playMenuSFX(1, 0.6); } if (J('Escape') || J('Backspace')) { CoolUtil.playMenuSFX(2, 0.7); if (this.exit) { const e = this.exit; this.exit = null; e(); } else this.close(); } this.place(1 - Math.pow(0.001, dt * 2));
  }
  destroy() { host.removeCamera(this.cam); super.destroy(); }
}
class OptionsMenu extends CState { constructor(exit) { super(true); this.exit = typeof exit === 'function' ? exit : () => hx.FlxG.switchState(new MainMenuState()); } get className() { return 'OptionsMenu'; } createPost() { super.createPost(); this._setSub(new OptionsScreen(false, () => this.exit(this))); this.persistentUpdate = true; } startTransition(n) { if (n) super.startTransition(n); } }
class Nothing extends SubState { create() { this.close(); } }

// ---------------------------------------------------------------- scripted classes
const bases = { FunkinSprite, FlxSprite, FlxSpriteGroup, FlxTypedGroup: FlxGroup, FlxGroup, CState };
const reg = new hx.ClassRegistry(bases), files = new Set();
const registry = {
  add(info) {
    reg.classes.set(info.name, info); const C = { __hsNew: (...a) => reg.create(info.name, a, a), className: info.name };
    // static fields read from outside the class (BaseFreeplay.v1List)
    let proto = null; const st = () => { if (!proto) try { const it = hx.HX().create(); it.origin = info.origin; proto = {}; for (const f of info.decl.fields) if (f.kind._hx_index === 1 || f.kind.expr !== undefined) { const v = f.kind.v || f.kind; if (v.expr) try { proto[f.name] = it.expr(v.expr); } catch (e) { } } } catch (e) { proto = {}; } return proto; };
    hx.HX().classes[info.name] = new Proxy(C, { get: (t, k) => k in t ? t[k] : typeof k === 'string' ? st()[k] ?? undefined : undefined });
  },
  importFile({ path }) { const f = 'source/' + path.replace(/\./g, '/') + '.hx', r = find(f); if (!r || files.has(r)) return; files.add(r); try { for (const c of hx.HX().parseClasses(prep(text(r)).code, r)) this.add(c); } catch (e) { report(r, e); } },
};
// ---------------------------------------------------------------- boot
export async function codenameBoot(g, mod) {
  game = g; ctx.game = g; ctx.save = store; await loadBundle(mod); loadSave(); g.title = g.modDef.title || document.title;
  installFlxG(); F.setRegistry(registry);
  for (const f of mod.files.values()) if (/^fonts\/.*\.(ttf|otf)$/i.test(f)) { const n = f.split('/').pop(); hx.ctx.fonts.set(n.toLowerCase(), await loadFont(mod, n)); }
  const C = hx.BlendMode, B = Object.fromEntries(['ADD', 'ALPHA', 'DARKEN', 'DIFFERENCE', 'ERASE', 'HARDLIGHT', 'INVERT', 'LAYER', 'LIGHTEN', 'MULTIPLY', 'NORMAL', 'OVERLAY', 'SCREEN', 'SHADER', 'SUBTRACT'].map((k, i) => [k, i]));
  const enumOf = l => Object.fromEntries(l.map(k => [k, k])), app = { window: win, meta: new HMap([['version', '1.0']]), current: null, onExit: signal(), onUpdate: signal() }; app.current = app; app.application = app;
  const cls = host.classes = {
    FlxSprite, FlxObject: FlxSprite, FlxBasic: FlxSprite, FlxText, FunkinText, FunkinSprite, FlxGroup, FlxTypedGroup: FlxGroup, FlxSpriteGroup, FlxTypedSpriteGroup: FlxSpriteGroup, FlxSpriteContainer: FlxSpriteGroup, FlxBar, FlxBarFillDirection: F.FlxBarFillDirection, FlxCamera: CCamera, HudCamera, FlxSound: Snd, FlxVideoSprite, FlxVideo: FlxVideoSprite, FlxTypedEmitter, FlxEmitter: FlxTypedEmitter, FlxParticle, FlxEmitterMode: enumOf(['CIRCLE', 'SQUARE']), FlxTrail, BlendMode: B, Map: HMap,
    PlayState, Character, Boyfriend: Character, HealthIcon, Stage, StageCharPos, Note, Strum, StrumLine, GameOverSubstate, PauseSubState, OptionsMenu, TitleState, BetaWarningState: TitleState, MainMenuState, StoryMenuState, FreeplayState, ModState, ModSubState, MusicBeatState: CState, MusicBeatSubstate: SubState, UIState: CState, FlxState: CState, FlxSubState: SubState, MusicBeatTransition: Transition, EditorPicker: Nothing, ModSwitchMenu: Nothing, KeybindsOptions: OptionsScreen,
    CustomShader, FunkinShader: CustomShader, FlxRuntimeShader: CustomShader, ShaderFilter: class { constructor(s) { this.shader = s; } }, Paths, Assets, OpenFlAssets: Assets, Options, CoolUtil, Conductor, WindowUtils, DiscordUtil: inert('DiscordUtil', { user: { globalName: 'Player', username: 'player', getAvatar: avatar } }), NdllUtil: inert('NdllUtil'), Handle: inert('Handle'), FreeplaySonglist: Freeplay, FreeplaySongList: Freeplay, FunkinSave: { getSongHighscore: (n, d) => store.scores[String(n).toLowerCase() + '/' + d] || NOSCORE, getWeekHighscore: () => NOSCORE, setSongHighscore: (n, d, v, s) => host.saveScore(n, d, s), flush }, Week, WeekData: Week, Script, ScriptPack, XMLUtil: { loadSpriteFromXML: F.loadSpriteFromXML, createSpriteFromXML: (n, f, t) => F.loadSpriteFromXML(new FunkinSprite(), n, f, t), addXMLAnimation: F.addXMLAnimation, applyXMLProperty: F.applyProperty, addAnimToSprite: F.addAnimToSprite },
    Point, Date: HaxeDate, Application: app, Lib: { application: app, current: { stage: hx.FlxG.stage, x: 0, y: 0, scaleX: 1, scaleY: 1 }, getURL: u => openURL(u.url || u), getTimer: () => performance.now() | 0 }, System: { getDisplay: () => DISPLAY, numDisplays: 1, openURL, exit() { }, totalMemory: 0, gc() { } }, Sys: { command: () => 0, getEnv: k => /^(USERNAME|USER)$/i.test(k) ? 'Player' : null, time: () => Date.now() / 1000, cpuTime: () => performance.now() / 1000, systemName: () => 'Web', sleep() { }, exit() { }, args: () => [], environment: () => new HMap(), println() { } }, Process: class { constructor() { this.stdout = { readAll: () => '', readLine: () => '' }; } close() { } exitCode() { return 0; } kill() { } }, FileSystem: { exists: k => exists(k), readDirectory: k => [...listFolder(k), ...listFolder(k, true)], isDirectory: k => !find(k) && exists(k) }, File: { getContent: k => text(k) ?? '', saveContent() { }, getBytes: k => k }, Image: { fromBytes: () => null, fromFile: () => null }, BitmapData, Bitmap: DisplaySprite, Sprite: DisplaySprite, Rectangle: hx.FlxRect,
    FlxGradient: { createGradientFlxSprite: (w, h, c, chunk = 1, rot = 90) => gradientSprite(w, h, c, chunk, rot), createGradientBitmapData: (w, h, c, chunk, rot = 90) => gradientSprite(w, h, c, 1, rot).frame.img }, FlxStringUtil: { formatTime: (s, ms = false) => { s = Math.max(0, s || 0); const q = Math.floor(s); return Math.floor(q / 60) + ':' + String(q % 60).padStart(2, '0') + (ms ? '.' + String(Math.floor(s * 100) % 100).padStart(2, '0') : ''); }, formatMoney: (n, d = true) => (+n).toLocaleString('en-US', { minimumFractionDigits: d ? 2 : 0, maximumFractionDigits: d ? 2 : 0 }), formatArray: a => a.join(', ') }, FlxAngle: { TO_RAD: Math.PI / 180, TO_DEG: 180 / Math.PI, asRadians: v => v * Math.PI / 180, asDegrees: v => v * 180 / Math.PI, angleBetween: (a, b, d) => { const r = Math.atan2(b.y - a.y, b.x - a.x); return d ? r * 180 / Math.PI : r; } }, FlxAtlasFrames: { fromSparrow: (i, x) => atlas(i && i.path || i), findFrame: () => null }, FlxGraphic: { fromBitmapData: b => b, fromAssetKey: k => image(k) }, FlxFlicker: { flicker: (s, d = 1, i = 0.04, end = true, force = true, done) => { new hx.FlxTimer().start(i, t => { s.visible = !s.visible; if (d > 0 && t.elapsedLoops * i >= d) { t.cancel(); s.visible = end; if (done) done(null); } }, 0); }, stopFlickering() { } }, FlxAxes: { X: 0x01, Y: 0x10, XY: 0x11, NONE: 0 }, FlxTransitionableState: { skipNextTransIn: false, skipNextTransOut: false }, FlxTextFormat: class { constructor(c) { this.color = c; } }, ParticleSystem: Nothing, AudioDisplay: Nothing, GlobalScript: { event: (n, e) => host.globalScript.event(n, e), call: (n, a) => host.globalScript.call(n, a) }, Flags: { SONGS_LIST_MOD_MODE: 'override', DEFAULT_CAM_ZOOM: 1.05, MOD_API_VERSION: 2 }, EventManager: { get: () => ({ recycle: () => ev() }) }, CancellableEvent: F.CancellableEvent, TextFormat: class { }, URLRequest: class { constructor(u) { this.url = u; } }, Alphabet: class extends FunkinText { constructor(x, y, t) { super(x, y, 0, t, 60); } }, Shader: CustomShader, FlxKey: {}, FlxDirectionFlags: {}, FlxCameraFollowStyle: { LOCKON: 0, PLATFORMER: 1, TOPDOWN: 2, NO_DEAD_ZONE: 5 }, FlxPointer: {},
  };
  hx.registerFlixel(cls); const HG = hx.HX().globals; F.initMaps(); HG.window = win;
  Object.defineProperty(CState, 'skipTransOut', { get: () => host.skipTransOut, set: v => { host.skipTransOut = v; } }); Object.defineProperty(CState, 'skipTransIn', { get: () => host.skipTransIn, set: v => { host.skipTransIn = v; } });
  Object.defineProperty(Transition, 'script', { get: () => host.transitionScript, set: v => { host.transitionScript = v; } });
  for (const k of ['SING', 'DANCE', 'MISS', 'LOCK', 'NONE']) HG[k] = k; Object.assign(HG, enumOf(['BEAT', 'STEP', 'MEASURE', 'LOOP']));
  F.FlxSprite.prototype.toString = function () { return 'FlxSprite'; }; mouse.init(document.getElementById('view')); mouse.visible = false;
}
export function codenameCatalogue() { return { songs: listFolder('songs', true).filter(n => find(`songs/${n}/meta.json`)).map(n => ({ id: n, name: songMeta(n).displayName })), weeks: [] }; }
export async function codenameStart(what) {
  A.audio = game.audio; host.resetCameras(); game.state = host; for (const el of document.querySelectorAll('.screen')) el.hidden = true;
  const gp = host.globalScript = new ScriptPack('global', {}); gp.addPath('data/global'); gp.addPath('data/discord'); gp.load(); host.signals.preStateSwitch.add(() => { });
  if (what && what.song) { const m = songMeta(what.song); PlayState.loadSong(what.song, (m.difficulties || [])[what.diff | 0] || 'hard'); host.skipTransIn = true; host.doSwitch(new PlayState()); return; }
  if (typeof what === 'string' && what) { host.doSwitch(what === 'Options' ? new OptionsMenu() : new ModState(what)); return; }
  host.requested = new TitleState(); gp.call('postGameStart'); const s = host.requested; host.doSwitch(s);
}
