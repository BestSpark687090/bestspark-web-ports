// Nightmare Vision Engine runtime: runs an NMV mod's own HScript states, substates, song scripts and modcharts.
import { W, H, view, loadImage, loadText, loadFont, loadedImages, prewarmImages, TweenManager, TimerManager, getEase, clamp, lerp, parseColor, cssColor } from './util.js';
import { Sprite, Group, Basic, Camera, Point, Text, parseSparrow } from './gfx.js';
import { Character, SING } from './character.js';
import { NoteSkin, ARROW_RGB, recolorFrames } from './notes.js';
import { PlayState } from './play.js';
import { SongPlayer } from './audio.js';
import { RuntimeShader } from './shader.js';
import { ctx as hx, registerFlixel, makeInterp, preprocess, graphicFor, FlxSprite, FlxText, FlxSpriteGroup, FlxG, FlxTimer, FlxTween, SoundHandle } from './hx.js';
import { DROP_SHADOW, BLOOM_B, HSL_SWAP, WIGGLE } from './nmvshaders.js';

const NMV = { game: null, mod: null, paths: null, music: null, texts: new Map(), next: null, skipIn: false, skipOut: false, redirects: {}, mouse: { x: 0, y: 0, down: false, just: false, up: false } };
const STOP = 'NMV_STOP';

// ================================================================ files
export function nmvPaths(mod) {
  const find = (dirs, exts) => k => { for (const d of dirs) for (const e of exts) { const u = mod.url(d + k + e); if (u) return u; } return null; };
  const snd = ['.ogg', '.mp3', '.wav', ''];
  const p = {
    imageUrl: find(['images/'], ['.png']), xmlUrl: find(['images/'], ['.xml']), soundUrl: find(['sounds/'], snd), musicUrl: find(['music/'], snd),
    charUrl: find(['data/characters/'], ['.json']),
    first: list => list.find(k => p.imageUrl(k)) || null,
  };
  return p;
}
export async function nmvCatalogue(mod) {
  const songs = [...mod.files.values()].map(f => /^songs\/([^/]+)\/data\/hard\.json$/i.exec(f)).filter(Boolean).map(m => ({ id: m[1], name: m[1], diffs: ['hard'] }));
  return { songs, weeks: [] };
}
const folderOf = song => String(song).toLowerCase().replace(/ /g, '-');
// Images, atlases, sounds and characters a script names in its string literals. Scripts use them synchronously, so they load first.
// A literal may be the start of a longer key ("ui/menus/freeplay/icon/" + name).
async function preload(code) {
  const mod = NMV.mod, jobs = [], seen = new Set();
  for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)) {
    const k = (m[1] ?? m[2]).toLowerCase(); if (k.length < 3 || seen.has(k)) continue; seen.add(k);
    const part = k.includes('/');
    for (const f of mod.files.keys()) {
      if (part ? f.startsWith('images/' + k) : f === `images/${k}.png` || f === `images/${k}.xml`) jobs.push(asset(mod.url(f)));
      else if (part ? f.startsWith('sounds/' + k) : f.startsWith(`sounds/${k}.`)) NMV.game.audio && NMV.game.audio.load(mod.url(f));
      else if (f.startsWith(`music/${k}.`)) NMV.game.audio && NMV.game.audio.load(mod.url(f));
      else if (f === `data/characters/${k}.json`) jobs.push(preloadCharacter(k));
    }
  }
  await Promise.all(jobs);
}
async function asset(url) {
  if (/\.png$/i.test(url)) hx.images.set(url, await loadImage(url)); else if (!/\.(ogg|mp3|wav)$/i.test(url)) NMV.texts.set(url, await loadText(url));
}
async function preloadCharacter(name) {
  const u = NMV.paths.charUrl(name); if (!u) return;
  await asset(u); const key = JSON.parse(NMV.texts.get(u)).image;
  await Promise.all([NMV.paths.imageUrl(key), NMV.paths.xmlUrl(key)].filter(Boolean).map(asset));
}
function atlasFrames(key) {
  const im = hx.images.get(NMV.paths.imageUrl(key)), xml = NMV.texts.get(NMV.paths.xmlUrl(key));
  if (!im || !xml) { console.warn('[nmv] atlas not loaded', key); return []; }
  return parseSparrow(im, xml);
}

// ================================================================ characters
// `x - char.animOffset` and `set(point)` appear in scripts: on the C++ target an object used as a number is 0.
class AnimOffset extends Point { set(x = 0, y = 0) { return super.set(typeof x === 'number' ? x : 0, typeof y === 'number' ? y : 0); } valueOf() { return 0; } }
class NmvCharacter extends Character {
  constructor(x = 0, y = 0, name = 'bf', isPlayer = false) {
    super(name, !!isPlayer, 'psych'); this.animOffset = new AnimOffset(); this.ghostsEnabled = false; this.camDisplacement = 0; this.displace = { x: 0, y: 0 };
    let u = NMV.paths.charUrl(name); if (!u || !NMV.texts.has(u)) { console.warn('[nmv] character not loaded', name); u = NMV.paths.charUrl('bf'); }
    const d = JSON.parse(NMV.texts.get(u)); this.data = d; this.imageFile = d.image;
    if (!d.healthbar_colors && d.healthbar_colour != null) { const c = d.healthbar_colour; d.healthbar_colors = [(c >> 16) & 255, (c >> 8) & 255, c & 255]; }
    this.applyPsychData(d, atlasFrames(d.image));
    this.danceEvery = d.dance_every || (this.danceIdle ? 1 : 2);
    this.x = x + this.positionArray[0]; this.y = y + this.positionArray[1];
  }
  applyOffsets(name) { const o = this.animOffsets[name] || [0, 0]; if (this.animOffset) { this.animOffset.x = o[0]; this.animOffset.y = o[1]; } }
  updateHitbox() { super.updateHitbox(); this.offset.set(0, 0); } // Psych-style data: the hitbox offset is never applied
  screenX(cam) { return super.screenX(cam) - this.animOffset.x; }
  screenY(cam) { return super.screenY(cam) - this.animOffset.y; }
  get cameraPosition_() { return this.cameraPosition; }
  onBeatHit(beat) { const b = typeof beat === 'number' ? beat : hx.state.curBeat; if (b % Math.max(1, this.danceEvery) === 0 && !this.getAnimationName().startsWith('sing')) this.dance(); }
  sing(dir, suffix, miss) { super.sing(dir, suffix, miss); const a = this.camDisplacement; this.displace = { x: [-a, 0, 0, a][dir], y: [0, a, -a, 0][dir] }; }
  dance(force) { this.displace = { x: 0, y: 0 }; super.dance(force); }
}

// ================================================================ shaders
class DropShadowShader extends RuntimeShader {
  constructor() { super(DROP_SHADOW); for (const [k, v] of [['str', 1], ['thr', 0.1], ['thr2', 0], ['angOffset', 0], ['AA_STAGES', 2], ['hue', 0], ['saturation', 0], ['brightness', 0], ['contrast', 0], ['useMask', 0]]) this.set(k, v); this.set('uFrameBounds', [0, 0, 1, 1]); this.color = 0; this.distance = 15; this.angle = 90; }
  set color(c) { this._c = c; this.set('dropColor', [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]); } get color() { return this._c; }
  set distance(v) { this.set('dist', v); } get distance() { return this.get('dist'); }
  set angle(v) { this._a = v; this.set('ang', v * Math.PI / 180); } get angle() { return this._a; }
  set strength(v) { this.set('str', v); } get strength() { return this.get('str'); }
  set threshold(v) { this.set('thr', v); } get threshold() { return this.get('thr'); }
  get uFrameBounds() { return this.data.uFrameBounds; }
}
class BloomShaderB extends RuntimeShader {
  constructor() {
    super(BLOOM_B); this.split = { soft: new RuntimeShader(BLOOM_B.replace(/vec4 bloom =.*;/, 'vec4 bloom = Color;').replace('d+=Pi/Directions', 'd+=Pi*2.0/Directions').replace('for(float i=1.0/Quality; i<=1.0; i+=1.0/Quality)', 'for(float i=2.0/Quality; i<=1.0; i+=2.0/Quality)').replace('- 15.0;', '- 15.0; Color *= 4.0;').replace('texture2D( bitmap, uv);', 'texture2D( bitmap, uv) * 0.25;')), join: new RuntimeShader('uniform float dim;\nuniform sampler2D soft;\nvoid main() { gl_FragColor = texture2D(bitmap, openfl_TextureCoordv) / dim + texture2D(soft, openfl_TextureCoordv); }') };
    this.set('dim', 1.8); this.set('Directions', 16); this.set('Quality', 8); this.set('Size', 8);
  }
  set Size(v) { this.set('Size', v); } get Size() { return this.get('Size'); }
}
class HSLColorSwap {
  constructor() { const s = this.shader = new RuntimeShader(HSL_SWAP); s.idle = () => !s.get('hue') && !s.get('saturation') && !s.get('lightness'); this.hue = this.saturation = this.lightness = 0; }
}
for (const k of ['hue', 'saturation', 'lightness']) Object.defineProperty(HSLColorSwap.prototype, k, { get() { return this.shader.get(k) ?? 0; }, set(v) { this.shader.set(k, v); } });
class WiggleEffect {
  constructor() { const s = this.shader = new RuntimeShader(WIGGLE); s.effectType = s.data.effectType; s.set('uTime', 0); s.idle = () => !s.get('uWaveAmplitude'); s.set('effectType', 0); this.waveSpeed = this.waveFrequency = this.waveAmplitude = 0; }
  update(dt) { this.shader.set('uTime', this.shader.get('uTime') + dt); }
}
for (const [k, u] of [['waveSpeed', 'uSpeed'], ['waveFrequency', 'uFrequency'], ['waveAmplitude', 'uWaveAmplitude']]) Object.defineProperty(WiggleEffect.prototype, k, { get() { return this.shader.get(u) ?? 0; }, set(v) { this.shader.set(u, v); } });

// ================================================================ sprites the engine adds to Flixel
class FlxBackdrop extends FlxSprite {
  constructor(graphic, axes = 'xy', sx = 0, sy = 0) { super(0, 0, graphic); this.axes = String(axes || 'xy'); this.spacing = new Point(sx, sy); }
  draw(ctx, cam, pa = 1) {
    const f = this.frame, tw = (this.frameWidth + this.spacing.x) * Math.abs(this.scale.x), th = (this.frameHeight + this.spacing.y) * Math.abs(this.scale.y);
    if (!f || tw < 2 || th < 2) return;
    // screen position of the scaled tile's corner, then every repeat that touches the camera's view
    const px = this.screenX(cam) + this.origin.x * (1 - this.scale.x), py = this.screenY(cam) + this.origin.y * (1 - this.scale.y);
    const hw = W / 2 / cam.zoom, hh = H / 2 / cam.zoom, ox = this.x, oy = this.y;
    const range = (on, p, t, c, h) => on ? [Math.floor((c - h - p) / t), Math.ceil((c + h - p) / t) - 1] : [0, 0];
    const [x0, x1] = range(this.axes.includes('x'), px, tw, W / 2, hw), [y0, y1] = range(this.axes.includes('y'), py, th, H / 2, hh);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { this.x = ox + i * tw; this.y = oy + j * th; super.draw(ctx, cam, pa); }
    this.x = ox; this.y = oy;
  }
}
// The song's waveform around the current position, drawn as one line.
class PolygonSpectogram extends FlxSprite {
  constructor(buf, color = 0xFFFFFF, length = 720, detail = 1) { super(); this.buf = buf; this.lineColor = parseColor(color); this.len = length; this.waveAmplitude = 100; this.thickness = 2; this.frame = { solid: false, fw: 1, fh: 1 }; }
  draw(ctx, cam, pa = 1) {
    const a = this.alpha * pa, d = this.data || (this.data = this.buf && this.buf.getChannelData ? this.buf.getChannelData(0) : null); if (!d || a <= 0) return;
    const at = Math.max(0, Math.floor(hx.state.songPosition / 1000 * this.buf.sampleRate)), n = 170, step = 12;
    ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.strokeStyle = cssColor(this.lineColor); ctx.lineWidth = this.thickness; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i <= n; i++) ctx.lineTo(this.x + this.len * i / n, this.y + (d[at + i * step] || 0) * this.waveAmplitude);
    ctx.stroke(); ctx.restore();
  }
}

// ================================================================ scripts
// `public var` is visible to every script of the state; imports and typedefs mean nothing here.
function prepare(code) {
  const pub = [];
  code = code.replace(/\r/g, '').replace(/^[ \t]*import [^;\n]+;/gm, '').replace(/^[ \t]*typedef\s+\w+\s*=\s*\{[^}]*\}/gm, '')
    .replace(/^([ \t]*)public\s+(?:static\s+)?(var|function)\s+(\w+)/gm, (m, i, kind, n) => { pub.push(n); return i + kind + ' ' + n; });
  return { code: preprocess(code), pub };
}
class Script {
  constructor(state, name, code) {
    this.name = name; this.fns = new Map();
    const { code: src, pub } = prepare(code), shared = state.shared, it = this.it = makeInterp({}, k => lookup(k), name), me = this;
    const value = k => { const v = state[k]; return typeof v === 'function' && !/^[A-Z]/.test(k) ? v.bind(state) : v; };
    const lookup = k => shared.has(k) ? shared.get(k).it.getGlobal(k) : k in state ? value(k) : undefined;
    for (const n of pub) shared.set(n, this);
    try { it.exec(it.parse(src, name)); } catch (e) { console.error(`[nmv ${name}]`, String(e && e.message || e)); }
    // from here on, unknown names read and write the shared variables and the state's fields
    it.thisObj = new Proxy({}, {
      has: (t, k) => typeof k === 'string' && ((shared.has(k) && shared.get(k) !== me) || k in state),
      get: (t, k) => typeof k === 'string' ? lookup(k) : undefined,
      set: (t, k, v) => { if (shared.has(k)) shared.get(k).it.setGlobal(k, v); else state[k] = v; return true; },
    });
  }
  call(fn, args) {
    let f = this.fns.get(fn); if (f === undefined) { f = this.it.hasGlobal(fn) ? this.it.getGlobal(fn) : null; this.fns.set(fn, f); }
    if (typeof f !== 'function') return;
    try { return f(...args); } catch (e) { const m = `[nmv ${this.name}] ${fn}: ${e && e.message || e}`; if (!NMV.seenErr) NMV.seenErr = new Set(); if (!NMV.seenErr.has(m)) { NMV.seenErr.add(m); console.error(m); } }
  }
}
const readText = path => { const u = NMV.mod.url(path); return u ? loadText(u) : null; };

// ================================================================ states
// What scripted states and PlayState have in common.
const stateMixin = {
  initNmv() { this.shared = new Map(); this.scripts = []; this.persistentUpdate = false; this.persistentDraw = true; this.sub = null; this.automatedDiscord = true; this.musicHandle = NMV.music; },
  activate() { Object.assign(hx, { tweens: (this.sub || this).tweens, timers: (this.sub || this).timers, state: this }); },
  callScripts(fn, ...args) { let stop = false; for (const s of this.scripts) if (s.call(fn, args) === STOP) stop = true; return stop; },
  refreshZ(g) { const m = (g || this.root).members, z = m.map((o, i) => [o, i]); z.sort((a, b) => (a[0].zIndex || 0) - (b[0].zIndex || 0) || a[1] - b[1]); m.splice(0, m.length, ...z.map(x => x[0])); },
  openSubState(d) { const s = d.make(this); if (this.sub) this.closeSubState(); this.sub = s; this.activate(); s.open(); },
  closeSubState() { if (!this.sub) return; const s = this.sub; this.sub = null; s.destroy(); this.activate(); this.onSubClosed && this.onSubClosed(); this.callScripts('onCloseSubState'); },
  drawAll(r) {
    if (this.fadeCam) this.fadeCam.update(0);
    r.render(this.sub ? { members: [...this.root.members, this.sub.root] } : this.root, this.fadeCam ? [...this.cameras, this.fadeCam] : this.cameras, this.camGame);
  },
  startFade(dir, dur) { const c = this.fadeCam = new Camera('fade'); c.fade(0, dur, dir === 'in'); this.fadeT = dur; this.fadeDir = dir; },
  tickFade(dt) { if (!this.fadeCam) return; this.fadeCam.update(dt); this.fadeT -= dt; if (this.fadeT <= 0 && this.fadeDir === 'in') this.fadeCam = null; },
};

class NmvState {
  constructor(game) {
    this.game = game; this.root = new Group(); this.tweens = new TweenManager(); this.timers = new TimerManager();
    this.camGame = new Camera('camGame'); this.camGame.bgColor = '#000'; this.cameras = [this.camGame];
    this.curBeat = 0; this.curStep = 0; this.lastDt = 1 / 60; this.initNmv();
  }
  get members() { return this.root.members; }
  get crotchet() { return 60000 / Conductor.bpm; }
  add(o) { return this.root.add(o); } insert(i, o) { return this.root.insert(i, o); } remove(o) { return this.root.remove(o); }
  async load(name) {
    const code = await readText(`scripts/states/${name}.hx`); if (code == null) throw new Error('no state script ' + name);
    await preload(code); this.activate();
    this.scripts = [new Script(this, name, code)];
    this.callScripts('onLoad'); this.callScripts('onCreate'); this.callScripts('onCreatePost');
    return this;
  }
  update(dt) {
    this.lastDt = dt; this.activate(); this.tickFade(dt);
    if (NMV.next) { runSwitch(this, dt); this.render2 = true; }
    const covered = !!this.sub; if (covered) this.sub.update(dt); // the key that closes a substate must not also reach the state
    if (!covered || this.persistentUpdate) {
      const m = NMV.music; if (m && m.playing) { const b = Math.floor(m.time / this.crotchet); if (b !== this.curBeat) { this.curBeat = b; this.curStep = b * 4; this.callScripts('onBeatHit'); } }
      this.activate(); if (!NMV.next) this.callScripts('onUpdate', dt);
      this.tweens.update(dt); this.timers.update(dt); this.root.update(dt);
      this.callScripts('onUpdatePost', dt);
    }
    for (const c of this.cameras) c.update(dt);
    NMV.mouse.just = NMV.mouse.up = false;
  }
  render(r) { this.drawAll(r); }
  destroy() { this.callScripts('onDestroy'); this.tweens.clear(); this.timers.clear(); }
}
Object.assign(NmvState.prototype, stateMixin);

class NmvSub {
  constructor(parent, name) { this.parent = parent; this.name = name; this.root = new Group(); this.tweens = new TweenManager(); this.timers = new TimerManager(); this.shared = new Map(); this.scripts = []; }
  get cameras() { return this.parent.cameras; } get camGame() { return this.parent.camGame; }
  add(o) { return this.root.add(o); } insert(i, o) { return this.root.insert(i, o); } remove(o) { return this.root.remove(o); }
  open() { const code = NMV.texts.get('sub:' + this.name.toLowerCase()); if (code == null) { console.warn('no substate', this.name); return; } this.scripts = [new Script(this, this.name, code)]; for (const f of ['onLoad', 'onCreate', 'onCreatePost']) this.scripts[0].call(f, []); }
  close() { if (this.parent.sub === this) this.parent.closeSubState(); }
  update(dt) { this.lastDt = dt; for (const s of this.scripts) s.call('onUpdate', [dt]); this.tweens.update(dt); this.timers.update(dt); this.root.update(dt); }
  destroy() { for (const s of this.scripts) s.call('onDestroy', []); this.tweens.clear(); this.timers.clear(); }
}

// ================================================================ switching
const redirect = n => NMV.redirects[n] || n;
const desc = (name, extra) => ({ nmv: name, ...extra });
const stateClass = (name, statics = {}) => Object.defineProperties({ __hsNew: a => desc(name === 'ScriptedState' ? a : name) }, Object.getOwnPropertyDescriptors(statics)); // keeps accessors
function switchState(f) {
  if (NMV.next) return;
  let d = f; if (typeof f === 'function') { try { d = f(); } catch (e) { return; } }
  if (!d || !d.nmv) return; // e.g. the chart editor
  NMV.next = d; NMV.wait = NMV.skipOut ? 0 : 0.35; NMV.started = false;
  if (!NMV.skipOut && hx.state && hx.state.startFade) hx.state.startFade('out', 0.35);
}
function runSwitch(from, dt) {
  NMV.wait -= dt; if (NMV.wait > 0 || NMV.started) return;
  NMV.started = true; const d = NMV.next, skipIn = NMV.skipIn; NMV.skipIn = NMV.skipOut = false;
  build(d).then(s => { if (NMV.game.state !== from) return; NMV.next = null; if (!skipIn && !(s instanceof NmvPlay)) s.startFade('in', 0.35); show(s); })
    .catch(e => { console.error(e); NMV.next = null; NMV.game.toast('Could not load: ' + e.message); document.getElementById('loading').hidden = true; if (d.nmv !== 'MainMenuState') switchState(() => desc('MainMenuState')); });
}
function show(s) { FlxG.save.flush(); const old = NMV.game.state; NMV.game.setState(s); if (old && old !== s && old.tweens) old.tweens.clear(); s.activate(); if (s.begin) s.begin(); }
async function build(d) {
  const g = NMV.game;
  if (d.nmv === 'PlayState') { document.getElementById('loadStatus').textContent = 'Loading…'; document.getElementById('loading').hidden = false; const p = new NmvPlay(g, await songConfig(d.song || Play.next)); await p.load(); return p; }
  if (d.nmv === 'OptionsState') { const o = new NmvOptions(g, NMV.optionsFromPlay); NMV.optionsFromPlay = false; return o; }
  const s = new NmvState(g);
  try { return await s.load(redirect(d.nmv)); } finally { g.state && g.state.activate && g.state.activate(); }
}

// ================================================================ modchart
const SWAG = 112;
class ModManager {
  constructor(play) { this.play = play; this.v = [{}, {}, {}]; this.future = []; this.active = []; this.scripted = []; }
  each(p, f) { if (p == null || p < 0) { f(0); f(1); f(2); } else if (p < 3) f(p); }
  setValue(n, val, p = -1) { this.each(p, i => { this.v[i][n] = +val || 0; this.stop(n, i); }); }
  stop(n, p) { for (const e of this.active) if (e.name === n && e.p === p) e.dead = true; }
  getValue(n, p = 0) { return this.v[p < 0 ? 0 : p][n] || 0; }
  push(e) { const f = this.future; let i = f.length; while (i > 0 && f[i - 1].start > e.start) i--; f.splice(i, 0, e); }
  queueSet(step, name, val, p = -1) { this.push({ start: step, set: true, name, val, p }); }
  queueEase(start, end, name, val, ease = 'linear', p = -1) { this.each(p, i => this.push({ start, end, name, val: +val || 0, ease: getEase(ease || 'linear'), p: i })); }
  queueEaseP(...a) { a[3] /= 100; this.queueEase(...a); }
  queueFunc(start, end, fn) { this.push({ start, end, fn }); }
  queueFuncOnce(step, fn) { this.push({ start: step, once: fn }); }
  run(e, step) {
    if (e.set) { this.setValue(e.name, e.val, e.p); return true; }
    if (e.once) { e.once(e, step); return true; }
    if (e.fn) { if (step >= e.end) return true; e.fn(e, step); return false; }
    if (e.from == null) { this.stop(e.name, e.p); e.dead = false; e.from = this.v[e.p][e.name] || 0; }
    const t = e.end > e.start ? clamp((step - e.start) / (e.end - e.start), 0, 1) : 1;
    this.v[e.p][e.name] = t >= 1 ? e.val : e.from + (e.val - e.from) * e.ease(t);
    return t >= 1;
  }
  update(step) {
    this.active = this.active.filter(e => !e.dead);
    const keep = []; for (const e of this.active) if (!e.dead && !this.guard(e, step)) keep.push(e);
    this.active = keep;
    while (this.future.length && this.future[0].start <= step) { const e = this.future.shift(); if (!this.guard(e, step)) this.active.push(e); }
  }
  guard(e, step) { try { return this.run(e, step); } catch (err) { console.error('[nmv modchart] step ' + e.start + ': ' + (err && err.message || err)); return true; } }
  baseX(p, d) { return W / 2 - SWAG - 54 + SWAG * d + (p === 0 ? W / 2 - SWAG * 2 - 100 : p === 1 ? -(W / 2 - SWAG * 2 - 100) : 0) - 56; }
  // Position of the centre of a note `vis` px from its receptor. Values follow the engine's modifier names; 1 = 100%.
  pos(p, d, vis, time) {
    const V = this.v[p], P = this.play, v = n => V[n] || 0, sec = P.songPosition / 1000;
    const field = this.baseX(p, 0) + SWAG * 2;
    let rev = v('reverse') + v('reverse' + d) + (d % 2 ? v('alternate') : 0) + (d > 1 ? v('split') : 0) + (d === 1 || d === 2 ? v('cross') : 0);
    rev = Math.abs(rev) % 2; if (rev > 1) rev = 2 - rev; if (P.downscroll) rev = 1 - rev;
    const o = { x: this.baseX(p, d) + SWAG / 2, y: 0, z: 0, sx: 1, sy: 1, angle: v('confusion') + v('confusion' + d), alpha: 1 };
    // acceleration
    let adj = 0;
    if (V.boost) adj += clamp(V.boost * (vis * 1.5 / ((vis + H / 1.2) / H) - vis), -400, 400);
    if (V.brake) adj += clamp(V.brake * (vis * vis / H - vis), -400, 400);
    if (V.wave) adj += V.wave * 20 * Math.sin(vis / 38);
    let y0 = 106 + (H - 200) * rev; y0 += (H / 2 - y0) * v('centered');
    o.y = y0 + (vis + adj) * (1 - 2 * rev);
    if (V.receptorScroll) { const move = P.crochet * 4, n = (P.songPosition + time) / move, back = Math.floor(n) % 2 === 0, f = ((n % 1) + 1) % 1, r = back ? 1 - f : f; o.y += (106 + (H - 200) * r - o.y) * V.receptorScroll; }
    // paths
    if (V.drunk) o.x += V.drunk * Math.cos(sec * (1 + v('drunkSpeed')) + d * (v('drunkOffset') * 0.2 + 0.2) + vis * (v('drunkPeriod') * 10 + 10) / H) * SWAG * 0.5;
    if (V.tipsy) o.y += V.tipsy * Math.cos(sec * (v('tipsySpeed') * 1.2 + 1.2) + d * (v('tipsyOffset') * 1.8 + 1.8)) * SWAG * 0.4;
    if (V.tipZ) o.z += V.tipZ * Math.cos(sec * (v('tipZSpeed') * 1.2 + 1.2) + d * (v('tipZOffset') * 3.2 + 3.2)) * 0.15;
    if (V.bumpy) o.z += V.bumpy * 0.15 * Math.sin((vis + 100 * v('bumpyOffset')) / (v('bumpyPeriod') * 16 + 16));
    if (V.beat) {
      let b = P.curDecBeat + 0.2; const even = Math.floor(b) % 2 !== 0; b = ((b % 1) + 1) % 1;
      if (b < 0.5) { const a = b < 0.2 ? (b / 0.2) ** 2 : 1 - ((b - 0.2) / 0.3) ** 2; o.x += V.beat * (even ? -1 : 1) * 40 * a * Math.sin(vis / 30 + Math.PI / 2); }
    }
    if (V.localrotateX || V.localrotateY || V.localrotateZ) rotate(o, field, H / 2, v('localrotateX'), v('localrotateY'), v('localrotateZ'));
    if (p < 2) o.x += (p === 0 ? -1 : 1) * (W / 2 - 8) * v('opponentSwap');
    if (V.centerrotateX || V.centerrotateY || V.centerrotateZ) rotate(o, W / 2, H / 2, v('centerrotateX'), v('centerrotateY'), v('centerrotateZ'));
    o.x += v('transformX') + v(`transform${d}X`); o.y += v('transformY') + v(`transform${d}Y`); o.z += v('transformZ') + v(`transform${d}Z`); // after every rotation, or a 180° flip would turn zoom-out into zoom-in
    for (const m of this.scripted) if (m.on(V)) m.getPos(time, vis, time, P.curDecBeat, o, d, p, null);
    // scale
    if (V.squish) { o.sx *= 1 + V.squish; o.sy *= 1 - 0.5 * V.squish; } if (V.stretch) { o.sx *= 1 - 0.5 * V.stretch; o.sy *= 1 + V.stretch; }
    o.sx *= 1 - v('miniX') - v('mini') * 0.5; o.sy *= 1 - v('miniY') - v('mini') * 0.5;
    // visibility
    if (V.stealth || V.alpha) o.alpha *= 1 - Math.min(1, v('stealth') + v('alpha'));
    if (V.sudden && vis > 0) { const end = H / 2 + H / 2 * v('suddenOffset') - 120; o.alpha *= clamp(1 - V.sudden * clamp((vis - end) / 120, 0, 1), 0, 1); }
    if (V.hidden && vis > 0) { const st = H / 2 + H / 2 * v('hiddenOffset'); o.alpha *= clamp(1 - V.hidden * clamp((st - vis) / 120, 0, 1), 0, 1); }
    // perspective around the middle of the screen
    if (o.z > 0.9) { o.alpha = 0; o.z = 0.9; }
    if (o.z) { const s = 1 / (1 - o.z); o.x = W / 2 + (o.x - W / 2) * s; o.y = H / 2 + (o.y - H / 2) * s; o.sx *= s; o.sy *= s; }
    return o;
  }
}
function rotate(o, cx, cy, ax, ay, az) {
  let x = o.x - cx, y = o.y - cy, z = o.z * H, c, s, t;
  if (az) { c = Math.cos(az); s = Math.sin(az); t = x * c - y * s; y = x * s + y * c; x = t; }
  if (ay) { c = Math.cos(ay); s = Math.sin(ay); t = x * c - z * s; z = x * s + z * c; x = t; }
  if (ax) { c = Math.cos(ax); s = Math.sin(ax); t = z * c - y * s; y = z * s + y * c; z = t; }
  o.x = cx + x; o.y = cy + y; o.z = z / H;
}
// scripts/modifiers/*.hx
class ScriptedModifier {
  constructor(mm, name, code) {
    this.shared = new Map(); this.NOTE_MOD = 0; this.MISC_MOD = 1;
    this.getValue = p => mm.getValue(this.id, p); this.getSubmodValue = (n, p) => mm.getValue(n, p);
    this.s = new Script(this, name, code); this.id = this.s.call('getName', []) || name;
    this.keys = [this.id, ...(this.s.call('getSubmods', []) || [])].filter(k => !/(Offset|Period|Speed)$/.test(k));
  }
  on(V) { for (const k of this.keys) if (V[k]) return true; return false; }
  getPos(...a) { this.s.call('getPos', a); }
}

// ================================================================ notes
class NmvNote {
  constructor([time, lane, length, type]) {
    this.strumTime = time; this.lane = Math.floor(lane / 4); this.noteData = lane % 4; this.sustainLength = Math.max(0, length || 0); this.noteType = type || '';
    this.hit = this.missed = this.done = this.holding = false; this.suffix = this.noteType === 'Alt Animation' ? '-alt' : ''; this.noAnimation = this.noteType === 'No Animation'; this.pal = null;
  }
  setCustomColor(c) { this.pal = c.map(v => v & 0xFFFFFF); }
  get wasGoodHit() { return this.hit; } get isSustainNote() { return false; } get alpha() { return this._a ?? 1; } set alpha(v) { this._a = v; }
}
class SkinSet { // the note sheet stores three-channel masks; one recoloured copy per palette
  constructor(frames, splash, hold) { this.raw = frames; this.splash = splash; this.hold = hold; this.map = new Map(); }
  get(pal) {
    const k = pal.join(); let s = this.map.get(k); if (s) return s;
    const fr = recolorFrames(this.raw, pal), sp = new Sprite(); sp.setFrames(fr); const one = p => sp.animation.framesByPrefix(p);
    const C = ['purple', 'blue', 'green', 'red'], D = ['left', 'down', 'up', 'right'];
    s = { note: C.map(c => one(c + '0')[0]), piece: C.map(c => one(c + ' hold piece')[0]), end: C.map(c => one(c + ' hold end')[0]), press: D.map(d => one(d + ' press')), confirm: D.map(d => one(d + ' confirm')), splash: recolorFrames(this.splash, pal), hold: recolorFrames(this.hold, pal) };
    this.map.set(k, s); return s;
  }
}
const NOTE_SCALE = 0.7, tmp = new Sprite();
function put(ctx, cam, f, o, x, y, sx, sy, a, angle) {
  if (!f || a <= 0) return;
  tmp.frame = f; tmp.frameWidth = f.fw; tmp.frameHeight = f.fh; tmp.origin.set(f.fw / 2, f.fh / 2); tmp.x = x - f.fw / 2; tmp.y = y - f.fh / 2; tmp.scale.set(sx, sy); tmp.angle = angle; tmp.alpha = a; tmp.antialiasing = true;
  tmp.scrollFactor = o.scrollFactor; tmp.draw(ctx, cam, 1);
}
class PlayField extends Basic {
  constructor(play, id) {
    super(); this.play = play; this.id = id; this.ID = id; this.alpha = 1; this.baseAlpha = 1; this.isPlayer = id === 0; this.playerControls = id === 0; this.autoPlayed = id !== 0;
    this.noteSplashes = id === 0; this.showSustainSplashes = true; this.singers = []; this.owner = null; this.notes = []; this.first = 0; this.fx = []; this.zIndex = 2;
    this.members = [0, 1, 2, 3].map(d => { const s = new Sprite(); s.frames = play.skin.raw; const A = s.animation, set = play.skin.get(ARROW_RGB[d]);
      A.addByPrefix('static', 'arrow' + ['LEFT', 'DOWN', 'UP', 'RIGHT'][d], 24, false); A.add('pressed', set.press[d], 24, false); A.add('confirm', set.confirm[d], 24, false); A.play('static'); s.noteData = d; s.reset = 0; return s; });
  }
  get length() { return this.members.length; }
  glow(d, time) { const r = this.members[d]; r.animation.play('confirm', true); r.reset = time; }
  update(dt) {
    for (const r of this.members) { r.animation.update(dt); if (r.reset > 0 && (r.reset -= dt) <= 0) r.animation.play('static'); }
    for (const f of this.fx) { f.s.animation.update(dt); if (f.hold) { if (!f.ending && !f.n.holding) { f.ending = true; f.s.animation.play('end', true); } else if (!f.ending && f.s.animation.name === 'start' && f.s.animation.finished) f.s.animation.play('loop'); } if (f.s.animation.finished && (!f.hold || f.ending)) f.gone = true; }
    this.fx = this.fx.filter(f => !f.gone);
  }
  splash(n, hold) {
    if (hold ? !this.showSustainSplashes : !this.noteSplashes || this.play.settings.splashes === false) return;
    const s = new Sprite(), set = this.play.skin.get(n.pal || ARROW_RGB[n.noteData]); s.frames = hold ? set.hold : set.splash;
    if (hold) { s.animation.addByPrefix('start', 'start', 24, false); s.animation.addByPrefix('loop', 'loop', 12, true); s.animation.addByPrefix('end', 'end', 24, false); s.animation.play('start'); }
    else { s.animation.addByPrefix('s', 'note splash', 24, false); s.animation.play('s'); }
    this.fx.push({ s, n, hold });
  }
  draw(ctx, cam, pa = 1) {
    const P = this.play, mm = P.modManager, now = P.songPosition, k = 0.45 * P.songSpeed, na = this.alpha * pa, ra = this.baseAlpha * pa;
    if (ra > 0) for (let d = 0; d < 4; d++) { const r = this.members[d], o = mm.pos(this.id, d, 0, 0); put(ctx, cam, r.frame, r, o.x, o.y, NOTE_SCALE * o.sx, NOTE_SCALE * o.sy, ra * r.alpha, o.angle); }
    if (na > 0) {
      const vis = [];
      for (let i = this.first; i < this.notes.length; i++) { const n = this.notes[i]; if ((n.strumTime - now) * k > 1500) break; if (!n.done) vis.push(n); }
      for (const n of vis) if (n.sustainLength > 0) this.drawHold(ctx, cam, n, now, k, na);
      for (const n of vis) if (!n.hit) { const t = n.strumTime - now, o = mm.pos(this.id, n.noteData, t * k, t); put(ctx, cam, P.skin.get(n.pal || ARROW_RGB[n.noteData]).note[n.noteData], this.members[n.noteData], o.x, o.y, NOTE_SCALE * o.sx, NOTE_SCALE * o.sy, na * o.alpha * n.alpha * (n.missed ? 0.4 : 1), o.angle); }
    }
    for (const f of this.fx) { const o = mm.pos(this.id, f.n.noteData, 0, 0); put(ctx, cam, f.s.frame, this.members[f.n.noteData], o.x, o.y, (f.hold ? 1 : 1.5) * NOTE_SCALE * o.sx, (f.hold ? 1 : 1.5) * NOTE_SCALE * o.sy, na * (f.hold ? 1 : 0.8), 0); }
  }
  // Follows the modchart's path: the sustain is cut into short strips, each between two points of the path.
  drawHold(ctx, cam, n, now, k, a) {
    const P = this.play, set = P.skin.get(n.pal || ARROW_RGB[n.noteData]), piece = set.piece[n.noteData], end = set.end[n.noteData]; if (!piece) return;
    const t0 = n.hit ? Math.max(n.strumTime, now) : n.strumTime, t1 = Math.min(n.strumTime + n.sustainLength, now + 1500 / k); if (t1 <= t0) return;
    const at = t => P.modManager.pos(this.id, n.noteData, (t - now) * k, t - now);
    const cap = Math.min((t1 - t0) * k, end ? end.fh * NOTE_SCALE : 0), body = (t1 - t0) * k - cap, segs = Math.max(1, Math.min(40, Math.ceil(body / 24)));
    const sf = this.members[n.noteData].scrollFactor, ox = -cam.scroll.x * sf.x, oy = -cam.scroll.y * sf.y, base = a * n.alpha * (n.missed ? 0.3 : 0.6);
    const strip = (f, p, q, extra) => {
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy); if (len < 0.05) return; const al = base * (p.alpha + q.alpha) / 2; if (al <= 0) return;
      const w = f.fw * NOTE_SCALE * (p.sx + q.sx) / 2; ctx.save(); ctx.globalAlpha = Math.min(1, al); ctx.translate(p.x + ox, p.y + oy); ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
      ctx.drawImage(f.img, f.x, f.y, f.w, f.h, -w / 2, 0, w, len + extra); ctx.restore();
    };
    let p = at(t0);
    if (body > 0) for (let i = 1; i <= segs; i++) { const q = at(t0 + body / k * i / segs); strip(piece, p, q, 0.4); p = q; }
    if (end && cap > 0) strip(end, p, at(t1), 0);
  }
}

// ================================================================ HUD
class HealthBar extends Sprite {
  constructor(play) { super(0, 0); this.play = play; this.zIndex = 0; this.frame = { fw: 1, fh: 1 }; this.barCenter = 0; this.left = 0xFF0000; this.right = 0x66FF33; const me = this; this.bg = new (class extends FlxSprite { get x() { return me.x; } set x(v) { } get y() { return me.y; } set y(v) { } })(); this.bg.scrollFactor.set(0, 0); this.flipped = false; }
  get width() { return this.bg ? this.bg.frameWidth : 0; } set width(v) { } get height() { return this.bg ? this.bg.frameHeight : 0; } set height(v) { }
  setBGOffset() { }
  draw(ctx, cam, pa = 1) {
    const a = this.alpha * pa; if (a <= 0) return;
    const w = this.width * this.scale.x, h = this.height * this.scale.y, x = this.x + (this.width - w) / 2, y = this.y + (this.height - h) / 2, pct = clamp(this.play.health / 2, 0, 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = cssColor(this.flipped ? this.right : this.left); ctx.fillRect(x, y, w, h);
    const f = w * pct; ctx.fillStyle = cssColor(this.flipped ? this.left : this.right); ctx.fillRect(this.flipped ? x : x + w - f, y, f, h); ctx.restore();
    this.bg.alpha = 1; this.bg.draw(ctx, cam, a);
  }
}
class HUD extends FlxSpriteGroup {
  constructor(play) {
    super(); this.play = play; this.cameras = [play.camHUD]; this.zIndex = 1; const down = play.downscroll;
    this.healthBar = new HealthBar(play); this.healthBar.y = H * (down ? 0.11 : 0.89); const im = NMV.paths.imageUrl('ui/healthBar'); if (im) this.healthBar.bg.loadGraphic(graphicFor('ui/healthBar'));
    this.healthBar.x = (W - this.healthBar.width) / 2; this.healthBar.left = rgb(play.dad.healthColorArray); this.healthBar.right = rgb(play.boyfriend.healthColorArray);
    this.iconP1 = icon(play.boyfriend.healthIcon, true); this.iconP2 = icon(play.dad.healthIcon, false); this.iconP1.y = this.iconP2.y = this.healthBar.y - 75;
    this.scoreTxt = new FlxText(0, this.healthBar.y + 40, W, '', 20); this.scoreTxt.setFormat('Deltarune.ttf', 20, 0xFFFFFF, 'center', 'outline', 0); this.scoreTxt.scrollFactor.set(0, 0);
    this.timeBar = new FlxSprite(); this.timeTxt = new FlxText(); this.ratingGraphic = new FlxSprite(); this.ratingNumGroup = new FlxSpriteGroup(); this.reverseIconAnimation = false; this.updateIconPos = this.updateIconScale = true;
    for (const o of [this.healthBar, this.iconP1, this.iconP2, this.scoreTxt]) this.add(o);
  }
  flipBar() { this.healthBar.flipped = !this.healthBar.flipped; }
  sync() {
    const p = this.play, low = p.health < 0.4, high = p.health > 1.6, r = this.reverseIconAnimation;
    this.iconP1.animation.curFrame = (r ? high : low) ? 1 : 0; this.iconP2.animation.curFrame = (r ? low : high) ? 1 : 0;
    const acc = p.totalPlayed ? Math.floor(p.ratingPercent * 10000) / 100 + `% [${p.ratingFC}]` : 'N/A', s = `Score: ${p.songScore} | Misses: ${p.songMisses} | Accuracy: ${acc}`;
    if (this.scoreTxt.text !== s) this.scoreTxt.text = s;
  }
}
const rgb = a => (a[0] << 16) | (a[1] << 8) | a[2];
function icon(name, flip) {
  const s = new FlxSprite(), im = hx.images.get(NMV.paths.imageUrl(NMV.paths.first(['ui/icons/icon-' + name, 'ui/icons/icon-face']))); s.scrollFactor.set(0, 0);
  if (im) { s.loadGraphic(im, true, im.width / 2, im.height); s.animation.add('icon', s.frames.slice(0, 2), 0, false); s.animation.play('icon'); } s.flipX = flip; return s;
}

// ================================================================ PlayState
async function songConfig(name) {
  const f = Play.next = folderOf(name), song = JSON.parse(await readText(`songs/${f}/data/hard.json`)).song, st = JSON.parse(await readText(`data/stages/${song.stage}/data.json`) || '{}');
  return { format: 'psych', mod: NMV.mod, paths: NMV.paths, song, folder: f, stageData: st };
}
class NmvPlay extends PlayState {
  constructor(game, cfg) {
    super(game, cfg); this.initNmv(); this.SONG = cfg.song; Play.SONG = cfg.song; Play.instance = this;
    this.downscroll = ClientPrefs.downScroll; this.followingCams = []; this.camCurTarget = null; this.modManager = new ModManager(this); this.holdSubdivisions = 4; this.curDecBeat = this.curDecStep = 0;
    this.canAccessEditors = true; this.inst = null; this.extra = []; this.playbackRate = 1; this.root.members = [];
  }
  get crotchet() { return this.crochet; } get members() { return this.scene.members; }
  get healthBar() { return this.playHUD && this.playHUD.healthBar; } get iconP1() { return this.playHUD && this.playHUD.iconP1; } get iconP2() { return this.playHUD && this.playHUD.iconP2; }
  get scoreTxt() { return this.playHUD && this.playHUD.scoreTxt; }
  call(name, ...a) { return this.callScripts(name, ...a) ? false : undefined; }
  getFieldFromID(i) { return this.fields[i]; }
  add(o) { return this.scene.add(o); }
  async load() {
    const { song, folder, stageData: sd } = this.cfg, mod = NMV.mod, files = [...mod.files.values()];
    // chart
    let bpm = song.bpm, t = 0; const changes = [{ time: 0, bpm }]; this.sections = [];
    for (const s of song.notes) { if (s.changeBPM && s.bpm && s.bpm !== bpm) { bpm = s.bpm; changes.push({ time: t, bpm }); } const beats = s.sectionBeats || 4; this.sections.push({ beats, mustHit: s.mustHitSection }); t += beats * 60000 / bpm; }
    this.buildConductor(changes); this.songSpeed = song.speed;
    this.events = []; for (const [time, list] of song.events || []) for (const e of list) this.events.push({ time, e }); this.events.sort((a, b) => a.time - b.time);
    // scripts, in the engine's order: stage, global, song
    const want = [`data/stages/${song.stage}/script.hx`, ...files.filter(f => /^scripts\/[^/]+\.hx$/i.test(f)).sort(), ...files.filter(f => f.toLowerCase().startsWith(`songs/${folder}/`) && /^songs\/[^/]+\/[^/]+\.hx$/i.test(f)).sort()];
    const codes = await Promise.all(want.map(readText)), subs = files.filter(f => /^scripts\/substates\/.*\.hx$/i.test(f)), mods = files.filter(f => /^scripts\/modifiers\/.*\.hx$/i.test(f));
    const subCodes = await Promise.all(subs.map(async f => { const c = await readText(f), n = f.split('/').pop().replace('.hx', '').toLowerCase(); NMV.texts.set('sub:' + n, c); return c; })), modCodes = await Promise.all(mods.map(readText));
    const A = this.game.audio, au = n => mod.url(`songs/${folder}/audio/${n}.ogg`), bufs = Promise.all([au('Inst'), au('Voices-player'), au('Voices-opp')].map(u => A.load(u)));
    await Promise.all([...codes, ...subCodes].map(c => preload(c || '')).concat([asset(mod.url(`songs/${folder}/data/meta.json`)), ...[song.player1, song.player2, 'bf-dead'].map(preloadCharacter), ...['UI/notes/NOTE_assets', 'UI/notes/noteSplashes', 'UI/notes/sustainHold'].flatMap(k => [asset(NMV.paths.imageUrl(k)), asset(NMV.paths.xmlUrl(k))]), ...files.filter(f => /^images\/ui\/(icons|countdown)\/.*png$|^images\/ui\/healthbar\.png$/i.test(f)).map(f => asset(mod.url(f)))]));
    const b = await bufs; this.song = new SongPlayer(A, b); this.vocalIdx = [b[1] ? 1 : -1, b[2] ? (b[1] ? 2 : 1) : -1];
    this.songLength = this.song.length; const st = this; this.audio = { inst: b[0], get volume() { return 1; }, set volume(v) { b.forEach((_, i) => st.song.setVolume(i, v)); }, stop: () => this.song.stop() };
    this.activate();
    // stage
    this.stage = { members: this.root.members }; this.stageData = sd; this.defaultCamZoom = this.camGame.zoom = sd.defaultZoom ?? 1; this.cameraSpeed = sd.camera_speed ?? 1;
    const grp = p => new FlxSpriteGroup(p[0], p[1]); const at = k => sd[k] || [0, 0];
    this.boyfriendGroup = grp(at('boyfriend')); this.dadGroup = grp(at('opponent')); this.gfGroup = grp(at('girlfriend')); this.gf = null;
    this.boyfriend = this.makeChar(song.player1, 0); this.dad = this.makeChar(song.player2, 1);
    this.boyfriendCameraOffset_ = at('camera_boyfriend'); this.opponentCameraOffset_ = at('camera_opponent');
    this.scripts = [new Script(this, want[0], codes[0] || '')]; this.stageScript = this.scripts[0]; this.scripts[0].call('onLoad', []);
    this.add(this.gfGroup); this.add(this.dadGroup); this.add(this.boyfriendGroup);
    this.skin = new SkinSet(atlasFrames('UI/notes/NOTE_assets'), atlasFrames('UI/notes/noteSplashes'), atlasFrames('UI/notes/sustainHold'));
    for (let i = 1; i < want.length; i++) this.scripts.push(new Script(this, want[i], codes[i] || ''));
    for (const s of this.scripts.slice(1)) s.call('onLoad', []);
    // fields and notes
    this.fields = []; for (let i = 0; i < Math.max(2, song.lanes || 2); i++) { const f = new PlayField(this, i); f.cameras = [this.camHUD]; this.fields.push(f); this.add(f); }
    this.playerStrums = this.fields[0]; this.opponentStrums = this.fields[1]; this.fields[0].singers = [this.boyfriend]; this.fields[1].singers = [this.dad]; this.fields[0].owner = this.boyfriend; this.fields[1].owner = this.dad;
    if (!ClientPrefs.opponentStrums) this.fields[1].baseAlpha = 0;
    if (this.cpuControlled) { this.fields[0].playerControls = false; this.fields[0].autoPlayed = true; }
    this.callScripts('preReceptorGeneration'); this.callScripts('postReceptorGeneration');
    this.modManager.scripted = mods.map((f, i) => new ScriptedModifier(this.modManager, f, modCodes[i]));
    for (const s of song.notes) for (const raw of s.sectionNotes) { const n = new NmvNote(raw), f = this.fields[n.lane]; if (!f || raw[1] < 0) continue; f.notes.push(n); this.callScripts('onSpawnNote', n); this.callScripts('onSpawnNotePost', n); if (n.pal) this.skin.get(n.pal); }
    for (const f of this.fields) f.notes.sort((x, y) => x.strumTime - y.strumTime);
    this.playHUD = new HUD(this); this.add(this.playHUD);
    this.camFollow = { x: 0, y: 0 }; this.aim(); this.camGame.follow(this.camFollow, 0); this.camGame.snapToTarget();
    this.callScripts('onCreate'); this.callScripts('onCreatePost');
    this.restack(); prewarmImages(this.cameras.map(c => c.ctx));
    this.countImgs = ['ready', 'set', 'go'].map(k => hx.images.get(NMV.paths.imageUrl('UI/countdown/' + k)));
  }
  makeChar(name, type) { const g = type === 0 ? this.boyfriendGroup : this.dadGroup, c = new NmvCharacter(g.x, g.y, name, type === 0); g.members.push(c); return c; }
  addCharacterToList() { } // preload() already fetched every character the scripts name
  changeCharacter(name, type) {
    const g = type === 0 ? this.boyfriendGroup : this.dadGroup, old = type === 0 ? this.boyfriend : this.dad; if (old.curCharacter === name) return;
    g.members.splice(g.members.indexOf(old), 1); const c = this.makeChar(name, type); c.alpha = old.alpha; c.shader = old.shader; c.color = old.color; c.ghostsEnabled = false;
    for (const f of this.fields) f.singers = f.singers.map(s => s === old ? c : s);
    if (type === 0) this.boyfriend = c; else this.dad = c;
  }
  // stable z sort; a cheap check first, since it runs every frame
  restack() { const m = this.root.members; for (let i = 1; i < m.length; i++) if ((m[i].zIndex || 0) < (m[i - 1].zIndex || 0)) return this.refreshZ(this.root); }
  begin() {
    if (NMV.music) NMV.music.stop(); this.restarted = false; this.musicHandle = { volume: 1, time: 0, stop() { }, pause() { }, play() { }, fadeOut() { } };
    if (this.callScripts('onStartCountdown')) return; this.countdownStarted = true;
    if (this.skipCountdown) { this.songPosition = 0; this.startSong(); } else { this.songPosition = -this.crochet * 5; this.countdownBeat = -1; }
  }
  getCharacterCameraPos(c) {
    const m = c.getMidpoint(), p = c.isPlayer, o = p ? this.boyfriendCameraOffset_ : this.opponentCameraOffset_;
    return new Point(m.x + (p ? -100 - c.cameraPosition[0] : 150 + c.cameraPosition[0]) + o[0], m.y - 100 + c.cameraPosition[1] + o[1]);
  }
  aim() { const s = this.sections[this.curSection] || this.sections[0], c = this.camCurTarget || (s && s.mustHit ? this.boyfriend : this.dad), p = this.getCharacterCameraPos(c); this.camFollow.x = p.x + c.displace.x; this.camFollow.y = p.y + c.displace.y; }
  snapCamToPos(x, y, force = false) { this.tweens.cancelTweensOf(this.camFollow); this.camFollow.x = x; this.camFollow.y = y; this.camGame.snapToTarget(); if (force) this.isCameraOnForcedPos = true; }
  triggerEventNote(...e) { this.triggerEvent({ e }); }
  triggerEvent({ e: [name, v1, v2] }) {
    if (name === 'Add Camera Zoom' && ClientPrefs.camZooms && this.camGame.zoom < 1.35) { this.camGame.zoom += isNaN(parseFloat(v1)) ? 0.015 : +v1; this.camHUD.zoom += isNaN(parseFloat(v2)) ? 0.03 : +v2; }
    this.callScripts('onEvent', name, v1, v2);
  }
  seek(ms) { // testing helper: everything before `ms` counts as played
    if (!this.startedSong) return; for (const f of this.fields) for (const n of f.notes) if (n.strumTime < ms) n.done = n.hit = true;
    this.playbackRate = 1; this.held = false; this.song.play(ms); this.songPosition = ms; this.camZooming = true;
  }
  update(dt) {
    if (this.stopped) return;
    this.lastDt = dt; this.activate(); this.tickFade(dt);
    if (NMV.next) { this.song.pause(); this.tweens.update(dt); for (const c of this.cameras) c.update(dt); runSwitch(this, dt); return; }
    if (this.death) return this.updateDeath(dt);
    if (this.sub) { this.sub.update(dt); for (const c of this.cameras) { c.target && (c.followLerp = 0); c.update(dt); } return; }
    // clock
    if (!this.startedSong && this.countdownStarted) {
      this.songPosition += dt * 1000; const b = Math.floor(this.songPosition / this.crochet);
      if (b !== this.countdownBeat && b >= -4 && b < 0) { this.countdownBeat = b; this.countdownTick(b + 4); this.bop(b + 4); } if (this.songPosition >= 0) this.startSong();
    } else if (this.startedSong && !this.endingSong) {
      if (!this.song.playing && !this.held) return this.finish();
      if (this.playbackRate <= 0) { if (this.song.playing) { this.song.pause(); this.held = true; } }
      else {
        if (this.held) { this.held = false; this.song.resume(); }
        const at = this.song.time; this.songPosition += dt * 1000; const off = Math.abs(at - this.songPosition); if (off > 60) this.songPosition = at; else if (off > 1) this.songPosition = lerp(this.songPosition, at, 0.2);
      }
    }
    this.advance();
    const inp = this.game.input;
    if (inp.justPressed('Enter') && this.canPause && this.startedSong && !this.endingSong) { if (!this.callScripts('onPause')) this.openSubState(desc('sub', { make: p => new NmvSub(p, 'PauseSubState') })); if (this.sub) { this.paused = true; this.song.pause(); } return; }
    if (this.startedSong) this.modManager.update(this.curDecStep);
    while (this.events.length && this.events[0].time <= this.songPosition) this.triggerEvent(this.events.shift());
    this.callScripts('onUpdate', dt); this.tweens.update(dt); this.timers.update(dt);
    if (NMV.next || this.stopped) return;
    this.playNotes(); this.input(inp);
    this.restack(); this.root.update(dt);
    for (const c of [this.boyfriend, this.dad]) if (c.isPlayer && c.holdTimer > this.stepCrochet * 0.0011 * c.singDuration && c.getAnimationName().startsWith('sing') && !this.keysHeld.some(Boolean)) { c.dance(); c.holdTimer = 0; }
    // cameras
    if (!this.isCameraOnForcedPos) this.aim();
    this.camGame.followLerp = 0.04 * this.cameraSpeed;
    if (this.camZooming) { const k = Math.exp(-dt * 3.125 * this.camZoomingDecay); this.camGame.zoom = lerp(this.defaultCamZoom, this.camGame.zoom, k); this.camHUD.zoom = lerp(1, this.camHUD.zoom, k); }
    this.playHUD.sync(); this.callScripts('onUpdatePost', dt);
    for (const c of this.cameras) c.update(dt);
    for (const c of this.followingCams) { c.zoom = this.camGame.zoom; c.scroll.x = this.camGame.scroll.x; c.scroll.y = this.camGame.scroll.y; }
    if (this.health > 2) this.health = 2; if (this.health <= 0 && !ClientPrefs.practice) this.die();
  }
  advance() {
    const ds = this.stepAt(this.songPosition); this.curDecStep = ds; this.curDecBeat = ds / 4; this.bpm = this.changeAt(this.songPosition).bpm; if (!this.startedSong) return;
    while (this.curStep < Math.floor(ds)) { const s = ++this.curStep; if (s % 4 === 0) this.curBeat = s / 4; const sec = this.sectionForStep(s), ch = sec !== this.curSection; this.curSection = sec; this.callScripts('onStepHit'); if (s % 4 === 0) { this.bop(this.curBeat); this.callScripts('onBeatHit'); } if (ch) { if (this.camZooming && ClientPrefs.camZooms && this.camGame.zoom < 1.35) { this.camGame.zoom += 0.015; this.camHUD.zoom += 0.03; } this.callScripts('onSectionHit'); } }
  }
  bop(b) { for (const c of [this.boyfriend, this.dad]) c.onBeatHit(b); }
  countdownTick(i) {
    this.playSound(['intro3', 'intro2', 'intro1', 'introGo'][i], 0.6); const im = i && this.countImgs[i - 1]; if (!im) return;
    const s = new FlxSprite(0, 0, im); s.screenCenter(); s.scrollFactor.set(0, 0); s.cameras = [this.camHUD]; s.zIndex = 9; this.add(s); this.tweens.tween(s, { alpha: 0 }, this.crochet / 1000, { ease: 'cubeInOut', onComplete: () => this.remove(s) });
  }
  startSong() { if (this.startedSong) return; this.startedSong = true; this.song.play(0); this.songPosition = 0; this.callScripts('onSongStart'); }
  // ---- notes
  sing(f, n, miss) { for (const c of f.singers) if (c && c.sing) c.sing(n.noteData, n.suffix, miss); }
  vocals(f, v) { const i = this.vocalIdx[f.id === 0 ? 0 : 1]; if (i > 0) this.song.setVolume(i, v); }
  playNotes() {
    const now = this.songPosition;
    for (const f of this.fields) {
      while (f.first < f.notes.length && (f.notes[f.first].done || now - f.notes[f.first].strumTime - f.notes[f.first].sustainLength > 1500)) f.first++;
      for (let i = f.first; i < f.notes.length; i++) {
        const n = f.notes[i]; if (n.strumTime - now > 200) break; if (n.done) continue;
        if (n.hit) {
          if (now >= n.strumTime + n.sustainLength) { n.done = true; n.holding = false; }
          else if (n.holding) { if (f.playerControls && !f.autoPlayed && !this.keysHeld[n.noteData]) { n.holding = false; if (n.strumTime + n.sustainLength - now > this.stepCrochet * 1.5) { n.missed = true; this.miss(f, n); } else n.done = true; } else { for (const c of f.singers) if (c) c.holdTimer = 0; if (f.playerControls) this.health += 0.12 * this.lastDt; const r = f.members[n.noteData]; if (r.animation.name !== 'confirm' || r.animation.finished) f.glow(n.noteData, 0.15); } }
        } else if (f.autoPlayed) { if (n.strumTime <= now) this.hit(f, n, 0); }
        else if (!n.missed && now - n.strumTime > 166) { n.missed = true; this.miss(f, n); }
      }
    }
  }
  hit(f, n, diff) {
    n.hit = true; n.holding = n.sustainLength > 0; if (!n.holding) n.done = true;
    const mine = f.playerControls || f.isPlayer; this.camZooming ||= !f.playerControls; this.vocals(f, 1); // not isPlayer: on a swapped side the AI plays that field, and zoom would never decay
    if (!n.noAnimation) this.sing(f, n, false);
    f.glow(n.noteData, f.autoPlayed ? 0.15 : 0); if (n.holding) f.splash(n, true);
    if (f.playerControls) { const r = this.judge(diff), k = { sick: [350, 1], good: [200, 0.67], bad: [100, 0.34], shit: [50, 0] }[r]; this.combo++; this.songScore += k[0]; this.totalPlayed++; this.totalNotesHit += k[1]; this.health += 0.023; this.rate(); if (r === 'sick') f.splash(n); }
    else if (f.isPlayer) { f.splash(n); }
    this.callScripts(mine ? 'goodNoteHit' : 'opponentNoteHit', n);
  }
  miss(f, n) {
    this.combo = 0; this.songMisses++; this.totalPlayed++; this.songScore -= 10; this.health -= 0.0475; this.rate(); this.vocals(f, 0); for (const c of f.singers) if (c && c.hasMissAnimations) c.sing(n.noteData, '', true);
    this.playSound('missnote' + (1 + Math.floor(Math.random() * 3)), 0.15); this.callScripts('noteMiss', n);
  }
  rate() { this.ratingPercent = this.totalPlayed ? clamp(this.totalNotesHit / this.totalPlayed, 0, 1) : 0; this.ratingFC = this.songMisses === 0 ? 'FC' : this.songMisses < 10 ? 'SDCB' : 'Clear'; }
  input(inp) {
    const B = this.game.settings.binds, held = B.map(b => b.some(k => k && inp.pressed(k))), just = B.map(b => b.some(k => k && inp.justPressed(k))), was = this.keysHeld; this.keysHeld = held; if (!this.startedSong) return;
    for (const f of this.fields) if (f.playerControls && !f.autoPlayed) for (let d = 0; d < 4; d++) {
      const r = f.members[d];
      if (just[d]) {
        let n = null; for (let i = f.first; i < f.notes.length; i++) { const c = f.notes[i]; if (c.strumTime - this.songPosition > 166) break; if (c.noteData === d && !c.hit && !c.missed) { n = c; break; } }
        if (n) this.hit(f, n, Math.abs(n.strumTime - this.songPosition)); else { r.animation.play('pressed', true); r.reset = 0; if (!ClientPrefs.ghostTapping) this.miss(f, { noteData: d, lane: f.id, noteType: '' }); }
      }
      if (!held[d] && was[d]) { r.animation.play('static'); r.reset = 0; }
    }
  }
  // ---- leaving
  onSubClosed() { this.paused = false; if (this.startedSong && !NMV.next && !this.held) { this.song.resume(); } }
  finish() { this.endingSong = true; this.song.stop(); this.callScripts('onEndSong'); if (!NMV.next) { playMusic(NMV.paths.musicUrl('freakyMenu'), 0.5); switchState(() => desc('FreeplayState')); } }
  finishSong() { this.finish(); }
  die() {
    if (this.callScripts('onGameOver') || NMV.next) { this.health = Math.max(this.health, 0.0001); return; }
    this.song.stop(); this.game.audio.stopShots(); this.tweens.clear(); this.timers.clear();
    const bf = this.boyfriend, d = this.death = { root: new Group(), t: 0, state: 'dying' }; const c = d.char = new NmvCharacter(0, 0, 'bf-dead', true); const m = bf.getMidpoint(); c.x = m.x - c.width / 2; c.y = m.y - c.height / 2;
    d.root.add(c); this.camGame.filters = null; this.camGame.angle = 0; d.follow = c.getMidpoint(); this.camGame.follow(d.follow, 0); c.playAnim('firstDeath', true); this.playSound('fnf_loss_sfx');
    this.sub = null; this.musicHandle = new Music(NMV.paths.musicUrl('gameOver'), 1, true);
  }
  updateDeath(dt) {
    const d = this.death, inp = this.game.input; d.t += dt; this.tweens.update(dt); this.timers.update(dt); d.root.update(dt); if (d.t > 0.5) this.camGame.followLerp = 0.02; this.camGame.update(dt);
    if (d.state === 'dying' && d.char.animation.finished) { d.state = 'loop'; d.char.playAnim('deathLoop', true); this.musicHandle.play(); this.callScripts('deathAnimStart'); }
    const back = inp.justPressed('Escape') || inp.justPressed('Backspace');
    if (d.state === 'confirm' || !(back || inp.justPressed('Enter') || inp.justPressed('Space'))) return;
    d.state = 'confirm'; this.callScripts('onGameOverCancel'); this.musicHandle.stop();
    if (back) { playMusic(NMV.paths.musicUrl('freakyMenu'), 0.5); switchState(() => desc('FreeplayState')); return; }
    d.char.playAnim('deathConfirm', true); this.game.audio.playUrl(NMV.paths.musicUrl('gameOverEnd'), 1); this.timers.start(0.7, () => this.camGame.fade(0, 2)); this.timers.start(2.7, () => { NMV.skipOut = true; switchState(() => desc('PlayState', { song: this.cfg.folder })); });
  }
  render(r) { if (this.death) r.render(this.death.root, [this.camGame, ...(this.fadeCam ? [this.fadeCam] : [])], this.camGame); else this.drawAll(r); }
  destroy() { if (this.destroyed) return; if (this.musicHandle && this.musicHandle !== NMV.music) this.musicHandle.stop(); super.destroy(); placeWindow(null); }
}
for (const k of Object.keys(stateMixin)) NmvPlay.prototype[k] = stateMixin[k];
const Play = stateClass('PlayState', { SONG: null, instance: null, isStoryMode: false, chartingMode: false, next: null, prepareForSong(name) { Play.next = folderOf(name); } });

// ================================================================ music, conductor, prefs
class Music extends SoundHandle { // survives state changes; its rate can be tweened
  constructor(...a) { super(...a); this._pitch = 1; this._pos = 0; }
  play() { super.play(); if (this === NMV.music) { const wait = () => { if (this.src) NMV.game.audio.menuMusic = this.src; else if (this.playing) setTimeout(wait, 30); }; Promise.resolve().then(wait); } this._pos = 0; this._at = performance.now(); return this; }
  get pitch() { return this._pitch; } set pitch(v) { this._pos = this.time; this._at = performance.now(); this._pitch = v; if (this.src && this.src.src) this.src.src.playbackRate.value = Math.max(0.05, v); }
  get time() { return this.playing && this.src ? (this._pos + (performance.now() - this._at) * this._pitch) % (this.length || 1e12) : 0; } set time(v) { }
}
function playMusic(url, vol = 1) { if (NMV.music) NMV.music.stop(); if (!url) return; NMV.music = new Music(url, vol, true); if (hx.state) hx.state.musicHandle = NMV.music; NMV.music.play(); }
const Conductor = { bpm: 125, songPosition: 0, get crotchet() { return 60000 / this.bpm; } };
const own = (() => { try { return JSON.parse(localStorage.getItem('fnfweb_nmv_prefs') || '{}'); } catch (e) { return {}; } })();
const ClientPrefs = { flush() { try { localStorage.setItem('fnfweb_nmv_prefs', JSON.stringify(own)); } catch (e) { } NMV.game.saveSettings(); }, inDevMode: false, quants: false, globalAntialiasing: true, middleScroll: false, getGameplaySetting(n, d) { return n === 'botplay' ? !!NMV.game.settings.botplay : n === 'practice' ? !!own.practice : d; } };
for (const [k, d] of Object.entries({ modcharts: true, scrollChanges: true, windowEffects: true, lowQuality: false, shaderIntensity: 'Heavy', noteColors: true, opponentStrums: true, practice: false })) Object.defineProperty(ClientPrefs, k, { get: () => own[k] ?? d, set: v => { own[k] = v; } });
for (const [k, s] of Object.entries({ downScroll: 'downscroll', ghostTapping: 'ghostTapping', flashing: 'flashing', shaders: 'shaders', camZooms: 'camZooms' })) Object.defineProperty(ClientPrefs, k, { get: () => NMV.game.settings[s] !== false, set: v => { NMV.game.settings[s] = !!v; } });

// ================================================================ options
const ROWS = [['Downscroll', 'downScroll'], ['Ghost Tapping', 'ghostTapping'], ['Modcharts', 'modcharts'], ['Scroll Speed Changes', 'scrollChanges'], ['Window Effects', 'windowEffects'], ['Opponent Notes', 'opponentStrums'], ['Coloured Notes', 'noteColors'], ['Flashing Lights', 'flashing'], ['Camera Zooms', 'camZooms'], ['Shaders', 'shaders'], ['Shader Intensity', 'shaderIntensity', ['Heavy', 'Light']], ['Low Quality', 'lowQuality']];
class OptionsList {
  constructor(short) {
    this.root = new Group(); this.sel = 0; const set = NMV.game.settings;
    const pref = ([label, k, vals]) => ({ label, get: () => vals ? ClientPrefs[k] : ClientPrefs[k] ? 'On' : 'Off', act: () => { ClientPrefs[k] = vals ? vals[(vals.indexOf(ClientPrefs[k]) + 1) % vals.length] : !ClientPrefs[k]; } });
    const bot = { label: 'Botplay', get: () => set.botplay ? 'On' : 'Off', act: () => { set.botplay = !set.botplay; } };
    this.items = short ? [bot, pref(['Practice Mode', 'practice'])] : [...['Left', 'Down', 'Up', 'Right'].map((n, i) => ({ label: `Key: ${n}`, get: () => set.binds[i].filter(Boolean).map(k => k.replace(/^Key|^Arrow/, '')).join(' / '), key: i })), ...ROWS.map(pref), bot, { label: 'Volume', get: () => Math.round(set.volume * 100) + '%', act: d => { set.volume = d ? clamp(Math.round((set.volume + d * 0.1) * 10) / 10, 0, 1) : set.volume; } }];
    const bg = new FlxSprite(0, 0).makeGraphic(W, H, 0xFF000000 | 0); bg.alpha = short ? 0.6 : 1; this.root.add(bg); this.rows = this.items.map((it, i) => { const mk = (x, al) => { const t = new FlxText(x, 0, 520, '', 32); t.setFormat('Deltarune.ttf', 32, 0xFFFFFF, al, 'outline', 0); t.borderSize = 2; this.root.add(t); return t; }; const y = short ? 300 + i * 50 : 50 + i * 34; const a = mk(130, 'left'), b = mk(630, 'right'); a.y = b.y = y; a.text = it.label; return [a, b]; });
    this.hint = new FlxText(0, 680, W, '', 22); this.hint.setFormat('Deltarune.ttf', 22, 0xAAAAAA, 'center'); this.root.add(this.hint); this.refresh();
  }
  refresh() { this.rows.forEach(([a, b], i) => { a.color = b.color = i === this.sel ? 0xFFFF00 : 0xFFFFFF; b.text = this.items[i].get(); }); this.hint.text = this.wait ? 'Press a key (Escape cancels)' : 'Up/Down: select   Enter: change   Escape: back'; }
  update() { // returns true when the player leaves
    const inp = NMV.game.input, it = this.items[this.sel], snd = k => NMV.game.audio.playUrl(NMV.paths.soundUrl(k), 0.6);
    if (this.wait) { const k = [...inp.just][0]; if (!k) return; this.wait = false; if (k !== 'Escape') { const b = NMV.game.settings.binds.map(r => r.map(x => x === k ? null : x)); b[it.key] = [k, b[it.key][0]]; NMV.game.settings.customBinds = b; NMV.game.applySettings(); } this.refresh(); return; }
    const d = inp.justPressed('ArrowUp') ? -1 : inp.justPressed('ArrowDown') ? 1 : 0, lr = inp.justPressed('ArrowLeft') ? -1 : inp.justPressed('ArrowRight') ? 1 : 0;
    if (d) { this.sel = (this.sel + d + this.items.length) % this.items.length; snd('scrollMenu'); this.refresh(); }
    if (inp.justPressed('Enter') || lr) { if (it.key != null) { if (!lr) this.wait = true; } else it.act(lr); ClientPrefs.flush(); snd('scrollMenu'); this.refresh(); }
    if (inp.justPressed('Escape') || inp.justPressed('Backspace')) { snd('cancelMenu'); return true; }
  }
}
class NmvOptions extends NmvState {
  constructor(game, fromPlay) { super(game); this.fromPlay = fromPlay; this.list = new OptionsList(false); this.add(this.list.root); }
  update(dt) { super.update(dt); if (!NMV.next && this.list.update()) switchState(() => desc(this.fromPlay ? 'PlayState' : 'MainMenuState')); }
}
class NmvChangers extends NmvSub { open() { this.root.cameras = [this.cam = new Camera('changers')]; this.parent.cameras.push(this.cam); this.list = new OptionsList(true); this.root.add(this.list.root); this.fresh = true; } update(dt) { if (this.fresh) { this.fresh = false; return; } if (this.list.update()) this.close(); } destroy() { const c = this.parent.cameras; c.splice(c.indexOf(this.cam), 1); } }

// ================================================================ the "window": Suki's song moves and resizes it. Here the browser page is the monitor.
const win = { on: false, x: 320, y: 180, width: 1280, height: 720, alpha: 1 };
function placeWindow(w) {
  const st = document.getElementById('stage').style;
  if (!w) { win.on = false; st.position = st.left = st.top = st.clipPath = st.opacity = st.transform = ''; if (view.onchange) view.onchange(); return; }
  win.on = true; const s = Math.min(innerWidth / 1920, innerHeight / 1080), ox = (innerWidth - 1920 * s) / 2, oy = (innerHeight - 1080 * s) / 2;
  const cx = w.x + w.width / 2, cy = w.y + w.height / 2, ix = Math.max(0, (W - w.width) / 2) * s, iy = Math.max(0, (H - w.height) / 2) * s;
  st.position = 'fixed'; st.transform = 'none'; st.width = W * s + 'px'; st.height = H * s + 'px'; st.left = ox + (cx - W / 2) * s + 'px'; st.top = oy + (cy - H / 2) * s + 'px'; st.clipPath = `inset(${iy}px ${ix}px)`; st.opacity = w.alpha;
}
const WindowUtil = {
  setTitle(t) { document.title = t; }, exit() { placeWindow(null); NMV.game.audio.stopShots(); switchState(() => desc('TitleState')); },
  resetWindow() { Object.assign(win, { x: 320, y: 180, width: 1280, height: 720, alpha: 1 }); placeWindow(null); }, get_windowX: () => win.x, get_windowY: () => win.y, get_windowWidth: () => win.width, get_windowHeight: () => win.height,
  get_monitorResolutionWidth: () => 1920, get_monitorResolutionHeight: () => 1080, get_maximized: () => false, set_maximized() { }, set_opacity(v) { win.alpha = v; }, setWindowPosition(x, y) { win.x = x; win.y = y; placeWindow(win); },
};

// ================================================================ boot
// Camera filters that change nothing while these inputs are 0: their full-screen pass is skipped.
const IDLE = { radial: ['blur'], warp: ['distortion'], chromaticabberationshader: ['rOffset', 'gOffset', 'bOffset'], glitching: ['AMT'], glitching2: ['glitchAmount'] };
function register(game) {
  const lazyShader = n => { const u = NMV.mod.url(`shaders/${n}.frag`), t = u && NMV.texts.get(u); if (!t) console.warn('[nmv] no shader', n);
    // glitching2: noise octaves 5-8 move the picture by under half a pixel but double the cost
    const s = new RuntimeShader(/glitching2/i.test(n) ? t.replace('i<9', 'i<5') : t || ''), zero = IDLE[n.toLowerCase()];
    if (zero) s.idle = () => zero.every(k => !(s.get(k) > 0 || s.get(k) < 0)); return s; };
  Object.assign(NmvState.prototype, { newShader: lazyShader }); NmvPlay.prototype.newShader = NmvSub.prototype.newShader = lazyShader;
  const P = NMV.paths, Paths = { image: k => graphicFor(k), sound: k => P.soundUrl(k), music: k => P.musicUrl(k), font: k => k, modFolders: k => k, getSparrowAtlas: k => atlasFrames(k), currentModDirectory: '' };
  const none = new Proxy({}, { get: (t, k) => typeof k === 'string' ? k : undefined });
  registerFlixel({
    Paths, ClientPrefs, Conductor, WindowUtil, FlxBackdrop, PolygonSpectogram, Character: NmvCharacter, BGSprite: FlxSprite, FlxSound: Music, FlxAngle: { TO_RAD: Math.PI / 180, TO_DEG: 180 / Math.PI },
    BloomShaderB, DropShadowShader, HSLColorSwap, WiggleEffect, ShaderFilter: class { constructor(s) { this.shader = s; } }, FlxRuntimeShader: RuntimeShader,
    ScriptConstants: { STOP_FUNC: STOP, CONTINUE_FUNC: 0 }, DiscordClient: { username: 'Unknown', changePresence() { } }, Controls: { controls: null }, Difficulty: { difficulties: ['Hard'] }, SPECDIRECTION: none, VISTYPE: none, PluginsManager: {},
    CoolUtil: { cancelMusicFadeTween() { }, browserLoad(u) { FlxG.openURL(u); } }, CameraUtil: { get lastCamera() { const c = hx.state.cameras; return c[c.length - 1]; } }, FunkinSound: { playMusic },
    File: { getContent(p) { const u = NMV.mod.url(p); if (!NMV.texts.has(u)) throw new Error('not loaded: ' + p); return NMV.texts.get(u); } }, FileSystem: { exists: p => NMV.mod.exists(p) },
    FlxTransitionableState: { get skipNextTransIn() { return NMV.skipIn; }, set skipNextTransIn(v) { NMV.skipIn = v; }, get skipNextTransOut() { return NMV.skipOut; }, set skipNextTransOut(v) { NMV.skipOut = v; } },
    ScriptedState: stateClass('ScriptedState'), TitleState: stateClass('TitleState'), MainMenuState: stateClass('MainMenuState'), FreeplayState: stateClass('FreeplayState'), CreditsState: stateClass('CreditsState'), PlayState: Play, MasterEditorMenu: () => null,
    OptionsState: stateClass('OptionsState', { get onPlayState() { return NMV.optionsFromPlay; }, set onPlayState(v) { NMV.optionsFromPlay = v; } }),
    HScriptSubstate: { __hsNew: n => ({ make: p => new NmvSub(p, /pause/i.test(n) ? 'PauseSubState' : n) }) }, GameplayChangersSubstate: { __hsNew: () => ({ make: p => new NmvChangers(p, '') }) },
    PixelPerfectScaleMode: class { }, FunkinRatioScaleMode: class { },
  });
  // This engine's newer Flixel measures the graphic as drawn; the shared Sprite keeps the older unscaled rule Psych mods rely on.
  const mid = function () { return new Point(this.x - this.offset.x + this.origin.x + (this.frameWidth / 2 - this.origin.x) * this.scale.x, this.y - this.offset.y + this.origin.y + (this.frameHeight / 2 - this.origin.y) * this.scale.y); };
  FlxSprite.prototype.getGraphicMidpoint = NmvCharacter.prototype.getGraphicMidpoint = mid;
  FlxG.switchState = switchState; FlxG.resetState = () => { const s = hx.state; if (s instanceof NmvPlay) { NMV.skipOut = true; switchState(() => desc('PlayState', { song: s.cfg.folder })); } };
  const w = { fullscreen: false, set width(v) { win.width = v; }, get width() { return win.width; }, set height(v) { win.height = v; }, get height() { return win.height; }, title: '' }; FlxG.stage.window = w;
  const cv = document.getElementById('view'), M = NMV.mouse, mv = e => { const r = cv.getBoundingClientRect(); M.x = (e.clientX - r.left) / r.width * W; M.y = (e.clientY - r.top) / r.height * H; };
  cv.addEventListener('mousemove', mv); cv.addEventListener('mousedown', e => { mv(e); M.down = M.just = true; }); addEventListener('mouseup', () => { M.down = false; M.up = true; });
  FlxG.mouse = { visible: true, get x() { return M.x; }, get y() { return M.y; }, get pressed() { return M.down; }, get justPressed() { return M.just; }, get justReleased() { return M.up; },
    overlaps(o) { const c = o.camera || hx.state.camGame, x = (M.x - W / 2) / c.zoom + W / 2 + c.scroll.x * o.scrollFactor.x, y = (M.y - H / 2) / c.zoom + H / 2 + c.scroll.y * o.scrollFactor.y; return x >= o.x && x <= o.x + o.width && y >= o.y && y <= o.y + o.height; } };
}
export async function nmvBoot(game, mod) {
  NMV.game = game; NMV.mod = mod; NMV.paths = game.paths; NMV.redirects = JSON.parse(await readText('meta.json') || '{}').stateRedirects || {};
  Object.assign(hx, { game, imageUrl: NMV.paths.imageUrl, soundUrl: NMV.paths.soundUrl });
  for (const f of mod.files.values()) if (/^fonts\/.*\.(ttf|otf)$/i.test(f)) hx.fonts.set(f.split('/').pop().toLowerCase(), await loadFont(mod, f.split('/').pop()));
  await Promise.all([...mod.files.values()].filter(f => /^shaders\/.*\.frag$/i.test(f)).map(f => asset(mod.url(f))));
  register(game);
}
// first: a state name, or { song }
export async function nmvStart(first) {
  const g = NMV.game, s = await build(first.song ? desc('PlayState', first) : desc(first)); show(s);
}
