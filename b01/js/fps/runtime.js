// FPS Plus scripting runtime: loads the mod's .hxc scripted classes and gives them the engine API
// they expect (base classes, Paths, Conductor, Config, globals like `playstate` / `boyfriend`).
// Mirrors FPS Plus v9.1 (Rozebud/FPS-Plus-Public, source/) closely; names follow the original.
import { W, H, loadImage, loadText, loadJSON, getEase, parseColor } from '../util.js';
import { Point, parseSparrow, gridFrames, VideoSprite } from '../gfx.js';
import { HX, ctx as hctx, registerFlixel, FlxSprite, FlxSpriteGroup, FlxG, FlxEase, FlxTimer, FlxTween, FlxMath, FlxColor, keyCodes, preprocess, LazyImage, SoundHandle } from '../hx.js';
import { AtlasData, AtlasSprite } from './atlas.js';

export const fps = { game: null, mod: null, ps: null, assets: null, scripts: null };

// Haxe Map (haxe.ds.StringMap from the HScript build) so scripts and engine share one type.
export const newMap = () => new (HX().classes.StringMap)();
export const mapGet = (m, k) => m ? m.get(k) : undefined;
export const mapKeys = m => m ? Object.keys(m.h) : [];
export const mapHas = (m, k) => !!m && m.exists(k);

// ---------------------------------------------------------------- assets
const strip = p => String(p).replace(/^assets\//, '').replace(/^\/+/, '');
export class Assets {
  constructor(mod) { this.mod = mod; this.images = new Map(); this.xml = new Map(); this.atlases = new Map(); this.texts = new Map(); this.pending = new Map(); }
  url(p) { return this.mod.url(strip(p)); }
  exists(p) { return this.mod.exists(strip(p)); }
  imageUrl(key) { return this.mod.url(`images/${key}.png`); }
  hasAtlas(key) { return this.mod.exists(`images/${key}/Animation.json`); }
  _once(k, fn) { if (!this.pending.has(k)) this.pending.set(k, fn().catch(e => { console.warn('[fps] load failed', k, e.message); })); return this.pending.get(k); }
  loadImage(key) {
    return this._once('i:' + key, async () => {
      const u = this.imageUrl(key); if (!u) return;
      const x = this.mod.url(`images/${key}.xml`);
      const [im, xml] = await Promise.all([loadImage(u), x ? loadText(x) : null]);
      this.images.set(key, im); hctx.images.set(u, im);
      if (xml != null) this.xml.set(key, xml);
    });
  }
  loadAtlas(key) {
    return this._once('a:' + key, async () => {
      const a = await AtlasData.load(f => this.mod.url(`images/${key}/${f}`));
      this.atlases.set(key, a);
    });
  }
  loadText(p) { return this._once('t:' + strip(p), async () => { const u = this.url(p); if (u) this.texts.set(strip(p), await loadText(u)); }); }
  // Preloads whatever a string from a script could name (image, sparrow, texture atlas).
  loadGuess(s) {
    if (!s || s.length > 200 || /[\s;]/.test(s.trim())) return null;
    s = s.replace(/^assets\/(images\/)?/, '');
    if (this.hasAtlas(s)) return this.loadAtlas(s);
    if (this.imageUrl(s)) return this.loadImage(s);
    return null;
  }
  image(key) {
    const im = this.images.get(key);
    if (im) return im;
    const u = this.imageUrl(key);
    if (!u) { console.warn('[fps] missing image', key); return null; }
    console.warn('[fps] image not preloaded', key);
    this.loadImage(key);
    return new LazyImage(key, u);
  }
  sparrow(key) {
    const im = this.images.get(key), xml = this.xml.get(key);
    if (im && xml != null) {
      let c = this._sp || (this._sp = new Map());
      if (!c.has(key)) c.set(key, parseSparrow(im, xml));
      return c.get(key);
    }
    console.warn('[fps] sparrow not preloaded', key); this.loadImage(key);
    return [];
  }
  atlas(key) {
    key = strip(key).replace(/^images\//, '');
    const a = this.atlases.get(key);
    if (!a) { console.warn('[fps] atlas not preloaded', key); this.loadAtlas(key); }
    return a || null;
  }
  text(p) { const t = this.texts.get(strip(p)); if (t == null && this.exists(p)) console.warn('[fps] text not preloaded', p); return t ?? null; }
}

// ---------------------------------------------------------------- Paths / Utils
export const Paths = {
  image: key => fps.assets.image(key),
  getSparrowAtlas: key => fps.assets.sparrow(key),
  getMultipleSparrowAtlas: keys => [].concat(...keys.map(k => fps.assets.sparrow(k))),
  getPackerAtlas: key => { console.warn('[fps] packer atlas unsupported', key); return []; },
  getTextureAtlas: key => 'assets/images/' + key,
  sound: key => fps.assets.url(`sounds/${key}.ogg`) || ('missing:' + key),
  music: key => fps.assets.url(`music/${key}.ogg`) || ('missing:' + key),
  video: key => fps.assets.url(`videos/${key}.mp4`),
  inst: song => fps.assets.url(`songs/${song}/Inst.ogg`),
  voices: (song, suffix = '') => fps.assets.url(`songs/${song}/Voices${suffix ? '-' + suffix : ''}.ogg`),
  json: (key, dir = 'data') => `assets/${dir}/${key}.json`,
  text: (key, dir = 'data') => `assets/${dir}/${key}.txt`,
  xml: (key, dir = 'data') => `assets/${dir}/${key}.xml`,
  file: (key, dir = 'images', ext = 'png') => `assets/${dir}/${key}.${ext}`,
  font: key => key,
};
export const Utils = {
  exists: p => typeof p === 'string' && (p.startsWith('mods/') || fps.assets.exists(p)),
  getText: p => fps.assets.text(p),
  readDirectory: p => { const d = strip(p).toLowerCase().replace(/\/?$/, '/'); return [...fps.mod.files.values()].filter(f => f.toLowerCase().startsWith(d) && !f.slice(d.length).includes('/')).map(f => f.slice(d.length)); },
  removeDuplicates: (a, others = []) => a.filter((v, i) => a.indexOf(v) === i && !others.some(o => o.includes(v))),
  inRange: (a, b, t) => a <= b + t && a >= b - t,
  fpsAdjustedLerp: (a, b, ratio, refFps = 60, snap = false, tol = 0.001) => { const v = b + (a - b) * Math.pow(1 - ratio, refFps * FlxG.elapsed); return (snap && Math.abs(v - b) <= tol) ? b : v; },
  truncateFloat: (n, p) => Math.floor(n * Math.pow(10, p)) / Math.pow(10, p),
  sign: x => x > 0 ? 1 : x < 0 ? -1 : 0,
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  destroyWhenAvailable: o => { if (o) { o.exists = false; o._dead = true; } },
  defaultSongMetadata: name => ({ name, artist: 'Unknown', album: 'none', difficulties: [0, 0, 0], difficultySet: 'standard', compatibleInsts: null, mixName: 'Original', pauseMusic: 'pause/breakfast' }),
  gc() { },
};

// ---------------------------------------------------------------- Conductor
export const Conductor = {
  songPosition: 0, lastSongPos: 0, offset: 0, countBeats: true, step: -1, beat: -1, bpmChanges: [],
  onStep: null, onBeat: null,
  reset() { this.songPosition = 0; this.step = -1; this.beat = -1; this.offset = 0; this.countBeats = true; },
  setBPMChanges(c) { this.reset(); this.bpmChanges = c.slice().sort((a, b) => a.time - b.time); },
  changeBPM(b) { this.setBPMChanges([{ bpm: b, time: 0 }]); },
  resetBPMChanges() { this.bpmChanges = [{ bpm: this.bpm, time: 0 }]; },
  getBPMDefine(pos, map) {
    if (pos == null) pos = this.songPosition + this.offset;
    map = map || this.bpmChanges;
    if (!map.length) return { bpm: 120, time: 0 };
    let r = map[0]; for (const d of map) if (pos >= d.time) r = d;
    return r;
  },
  getCrotchet(pos, map) { return 60 / this.getBPMDefine(pos, map).bpm; },
  getStepCrotchet(pos, map) { return this.getCrotchet(pos, map) / 4; },
  getCrotchetMs(pos, map) { return this.getCrotchet(pos, map) * 1000; },
  getStepCrotchetMs(pos, map) { return this.getStepCrotchet(pos, map) * 1000; },
  get bpm() { return this.getBPMDefine().bpm; },
  get crochet() { return this.getCrotchet() * 1000; },
  get stepCrochet() { return this.crochet / 4; },
  getStepFromTime(t) {
    if (t == null) t = this.songPosition + this.offset;
    const c = this.bpmChanges; if (!c.length || t <= 0) return 0;
    let step = 0;
    for (let i = 0; i < c.length; i++) {
      const sc = this.getStepCrotchet(c[i].time) * 1000, n = c[i + 1];
      if (n && t >= n.time) { step += (n.time - c[i].time) / sc; continue; }
      return step + (t - c[i].time) / sc;
    }
    return step;
  },
  getTimeFromStep(target) {
    const c = this.bpmChanges; if (!c.length) return 0;
    let step = 0;
    for (let i = 0; i < c.length; i++) {
      const sc = this.getStepCrotchet(c[i].time) * 1000, n = c[i + 1];
      const end = n ? step + (n.time - c[i].time) / sc : Infinity;
      if (target <= end) return c[i].time + (target - step) * sc;
      step = end;
    }
    return 0;
  },
  getBeatTimeFromBpm(b) { return 60 / b; }, getStepTimeFromBpm(b) { return 15 / b; },
  update() {
    if (!this.bpmChanges.length || this.songPosition + this.offset < 0 || !this.countBeats) return;
    const ps = Math.floor(this.step), pb = Math.floor(this.beat);
    this.step = this.getStepFromTime(); this.beat = this.step / 4;
    if (Math.floor(this.step) !== ps && Math.floor(this.step + 0.001) !== ps && this.onStep) this.onStep();
    if (Math.floor(this.beat) !== pb && Math.floor(this.beat + 0.001) !== pb && this.onBeat) this.onBeat();
  },
};

// ---------------------------------------------------------------- Config / Binds
export const Config = {
  get offset() { return 0; }, healthMultiplier: 1, healthDrainMultiplier: 1, comboType: 0,
  get downscroll() { return !!fps.game.settings.downscroll; }, noteGlow: true,
  get ghostTapType() { return fps.game.settings.ghostTapping ? 1 : 0; }, framerate: 144, bgDim: 0,
  get noteSplashType() { return fps.game.settings.splashes === false ? 3 : 1; }, centeredNotes: false, scrollSpeedOverride: -1,
  showComboBreaks: true, showFPS: false, useGPU: true, extraCamMovement: true,
  get camBopAmount() { return fps.game.settings.camZooms === false ? 2 : 0; }, showCaptions: false, showAccuracy: true, showMisses: 1,
  autoPause: false, get flashingLights() { return fps.game.settings.flashing !== false; }, fullscreen: false, tabOutPause: false, volume: 1, muted: false,
  setFramerate() { }, load() { }, write() { },
};
const BIND = {
  menuAccept: ['Enter', 'Space', 'NumpadEnter'], menuBack: ['Escape', 'Backspace'], pause: ['Enter', 'Escape', 'NumpadEnter'],
  killbind: ['KeyR'], menuUp: ['ArrowUp', 'KeyW'], menuDown: ['ArrowDown', 'KeyS'], menuLeft: ['ArrowLeft', 'KeyA'], menuRight: ['ArrowRight', 'KeyD'],
  chartEditor: [], polymodReload: [], offsetEditor: [],
};
const bindCodes = n => {
  const lane = ['gameplayLeft', 'gameplayDown', 'gameplayUp', 'gameplayRight'].indexOf(n);
  if (lane >= 0) return fps.game.settings.binds[lane].filter(Boolean);
  return BIND[n] || [];
};
export const Binds = {
  pressed: n => bindCodes(n).some(c => fps.game.input.pressed(c)),
  justPressed: n => bindCodes(n).some(c => fps.game.input.justPressed(c)),
  justReleased: n => bindCodes(n).some(c => fps.game.input.justReleased(c)),
};
Binds.pressedKeyboardOnly = Binds.pressed; Binds.justPressedKeyboardOnly = Binds.justPressed; Binds.justReleasedKeyboardOnly = Binds.justReleased;
Binds.pressedControllerOnly = Binds.justPressedControllerOnly = Binds.justReleasedControllerOnly = () => false;

export const ScriptingUtil = {
  axisNone: 0, axisX: 1, axisY: 17, axisXY: 16,
  makeFlxGroup: () => new FlxSpriteGroup(), makeFlxSpriteGroup: () => new FlxSpriteGroup(),
  keyFromString: k => k, contains: (a, b) => String(a).includes(b), startsWith: (a, b) => String(a).startsWith(b), endsWith: (a, b) => String(a).endsWith(b),
  colorFromString: c => FlxColor.fromString(c),
  screenCenter(o, x = true, y = true) { if (x) o.x = (W - o.width) / 2; if (y) o.y = (H - o.height) / 2; },
  anyPressed: ks => ks.some(k => keyCodes(k).some(c => fps.game.input.pressed(c))),
  anyJustPressed: ks => ks.some(k => keyCodes(k).some(c => fps.game.input.justPressed(c))),
  anyJustReleased: ks => ks.some(k => keyCodes(k).some(c => fps.game.input.justReleased(c))),
  anyPressedController: () => false, anyJustPressedController: () => false, anyJustReleasedController: () => false,
};
export const Scoring = {
  SICK_HEAL_AMOUNT: 0.03, GOOD_HEAL_AMOUNT: 0.015, BAD_HEAL_AMOUNT: 0, SHIT_HEAL_AMOUNT: -0.02, HOLD_HEAL_AMOUNT_PER_SECOND: 0.12,
  MISS_DAMAGE_AMOUNT: -0.08, WRONG_TAP_DAMAGE_AMOUNT: -0.04, HOLD_DROP_DMAMGE_PER_SECOND: -0.2,
  PERFECT_SCORE_THRESHOLD: 5, MAX_NOTE_SCORE: 500, MIN_NOTE_SCORE: 9, HOLD_SCORE_PER_SECOND: 250, MISS_PENALTY: -100, HOLD_DROP_PENALTY_PER_SECOND: -250, WRONG_PRESS_PENALTY: -10,
  defaultScoreNote(ms) { const a = Math.abs(ms); if (a < 5) return 500; return Math.trunc(500 * (1 - 1 / (1 + Math.exp(-0.08 * (a - 54.99)))) + 9); },
  rateNote(ms, hr, f = 1) { hr = hr || { sick: 45, good: 90, bad: 135, shit: 160 }; const a = Math.abs(ms); return a <= hr.sick * f ? 'sick' : a <= hr.good * f ? 'good' : a <= hr.bad * f ? 'bad' : 'shit'; },
  calculateAccuracy(s, g, b, sh, m) { const t = s + g + b + sh + m; return t <= 0 ? 0 : Math.max(0, Math.min(100, ((s + g) - m) / t * 100)); },
};

// ---------------------------------------------------------------- scripted classes
export class ScriptIndex {
  constructor() { this.byName = new Map(); this.parsed = new Map(); }
  async load(mod) {
    const files = [...mod.files.values()].filter(f => /^data\/.*\.hxc$/i.test(f));
    await Promise.all(files.map(async f => {
      const src = await loadText(mod.url(f));
      const pkg = (/^\s*package\s+([\w.]+)\s*;/m.exec(src) || [])[1] || '';
      for (const m of src.matchAll(/\bclass\s+(\w+)(?:\s+extends\s+([\w.]+))?/g)) {
        const full = pkg ? pkg + '.' + m[1] : m[1];
        this.byName.set(full, { full, short: m[1], extend: m[2] ? m[2].split('.').pop() : null, file: f, src });
      }
    }));
  }
  // Every class name that (transitively) extends `base`, like ScriptableX.listScriptClasses().
  list(base) {
    const out = [];
    for (const c of this.byName.values()) {
      let e = c.extend, n = 0;
      while (e && e !== base && n++ < 10) { const p = [...this.byName.values()].find(x => x.short === e); e = p ? p.extend : null; }
      if (e === base) out.push(c.full);
    }
    return out;
  }
  has(full) { return this.byName.has(full); }
  find(name) { return this.byName.get(name) || [...this.byName.values()].find(c => c.short === name) || null; }
  decl(c) {
    if (!this.parsed.has(c.file)) {
      let list = [];
      try { list = HX().parseClasses(preprocess(c.src), c.file); } catch (e) { console.error('[fps] parse error in', c.file, e && (e.message || e)); }
      this.parsed.set(c.file, list);
    }
    return this.parsed.get(c.file).find(d => d.name === c.short) || null;
  }
  // scriptInit: builds the JS base, installs the script on it and runs the script constructor.
  init(full, args = []) {
    const c = this.byName.get(full) || this.find(full);
    if (!c) throw new Error('no scripted class ' + full);
    const d = this.decl(c);
    if (!d) throw new Error('could not parse ' + full);
    let self;
    const parent = c.extend && this.find(c.extend);
    if (parent && !BASES[c.extend]) self = this.init(parent.full, args);
    else { const B = BASES[c.extend] || Object; self = B === Object ? {} : new B(args); }
    try { HX().construct(d, self, args); }
    catch (e) { console.error('[fps] error constructing', full, e && (e.message || e)); throw e; }
    self.__className = full;
    return self;
  }
  // All string literals in a class file (for preloading the assets it names).
  strings(full) {
    const c = this.byName.get(full) || this.find(full);
    if (!c) return [];
    return [...c.src.replace(/\/\/[^\n]*/g, '').matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1]);
  }
}

// ---------------------------------------------------------------- base classes
const lp = (looped, frame = 0) => ({ looped, loopPoint: frame });
export class CharacterInfoBase {
  constructor() {
    this.includeInCharacterList = true; this.includeInGfList = false;
    this.info = {
      name: '', spritePath: '', spritePaths: [], frameLoadType: 'sparrow', iconName: 'face', deathCharacter: 'BfDead', resultsCharacter: 'Boyfriend',
      healthColor: null, facesLeft: false, antialiasing: true, anims: [], idleSequence: ['idle'], bopFrequency: null,
      focusOffset: new Point(150, -100), deathOffset: new Point(), animChains: newMap(),
      functions: {}, actions: newMap(), animAliases: newMap(), extraData: newMap(),
      characterPropertyOverrides: {},
    };
    this.characterReference = null;
  }
  offset(x = 0, y = 0) { return [x, y]; }
  loop(l, f = 0) { return lp(l, f ?? 0); }
  _push(name, type, data) { this.info.anims.push({ name, type, data }); }
  add(n, o, frames, fr = 30, l = null, fx = false, fy = false) { this._push(n, 'frames', { frames, framerate: fr, loop: l || lp(true), flipX: fx, flipY: fy, offset: o }); }
  addByPrefix(n, o, prefix, fr = 30, l = null, fx = false, fy = false) { this._push(n, 'prefix', { prefix, framerate: fr, loop: l || lp(true), flipX: fx, flipY: fy, offset: o }); }
  addByIndices(n, o, prefix, idx, postfix, fr = 30, l = null, fx = false, fy = false) { this._push(n, 'indices', { prefix, frames: idx, postfix, framerate: fr, loop: l || lp(true), flipX: fx, flipY: fy, offset: o }); }
  addByLabel(n, o, label, fr = 30, l = null, sheet = null) { this._push(n, 'label', { prefix: label, postfix: sheet, framerate: fr, loop: l || lp(true), offset: o }); }
  addByFrame(n, o, start, len, fr = 30, l = null, sheet = null) { this._push(n, 'start', { frames: [start, len], postfix: sheet, framerate: fr, loop: l || lp(true), offset: o }); }
  addByStartingAtLabel(n, o, label, len, fr = 30, l = null, sheet = null) { this._push(n, 'startAtLabel', { prefix: label, frames: [len], postfix: sheet, framerate: fr, loop: l || lp(true), offset: o }); }
  addBySymbol(n, o, sym, fr = 30, l = null) { this._push(n, 'symbol', { prefix: sym, framerate: fr, loop: l || lp(true), offset: o }); }
  addByLabelWithOffset(n, o, label, start, len, fr = 30, l = null, sheet = null) { this._push(n, 'labelOffset', { prefix: label, frames: [len, start], postfix: sheet, framerate: fr, loop: l || lp(true), offset: o }); }
  addByLabelIndices(n, o, label, idx, fr = 30, l = null, fx = false, fy = false, sheet = null) { this._push(n, 'labelIndices', { prefix: label, frames: idx, postfix: sheet, framerate: fr, loop: l || lp(true), offset: o }); }
  addAnimChain(a, b) { this.info.animChains.set(a, b); }
  addAnimAlias(a, b) { this.info.animAliases.set(a, b); }
  addAction(k, f) { this.info.actions.set(k, f); }
  addExtraData(k, v) { this.info.extraData.set(k, v); }
  addToCharacter(x) { this.characterReference.add(x); } removeFromCharacter(x) { this.characterReference.remove(x); }
  addToState(x) { fps.ps && fps.ps.add(x); } removeFromState(x) { fps.ps && fps.ps.remove(x); }
  addToSubstate(x) { fps.ps && fps.ps.add(x); } removeFromSubstate(x) { fps.ps && fps.ps.remove(x); }
  setSparrow() { return 'sparrow'; } setPacker() { return 'packer'; } setLoad(w, h) { return { load: [w, h] }; }
  setAtlas() { return 'atlas'; } setMultiSparrow() { return 'multiSparrow'; } setMultiAtlas() { return 'multiAtlas'; }
}

const layerFns = (cls, getPs, record) => {
  const names = { Background: 'backgroundLayer', Gf: 'gfLayer', Middle: 'middleLayer', Character: 'characterLayer', Foreground: 'foregroundLayer', Overlay: 'overlayLayer', Hud: 'hudLayer' };
  for (const [k, layer] of Object.entries(names)) {
    const add = function (x) { const ps = getPs(); if (ps) ps[layer].add(x); if (record) (this[k.toLowerCase() + 'Elements'] || []).push(x); };
    const rem = function (x) { const ps = getPs(); if (ps) ps[layer].remove(x); };
    cls.prototype['addTo' + k] = add; cls.prototype['addTo' + k + 'Live'] = add;
    const rn = k === 'Hud' ? 'removeHud' : 'removeFrom' + k;
    cls.prototype[rn] = rem; cls.prototype[rn + 'Live'] = rem;
  }
};
export class Script {
  create() { } postCreate() { } update(e) { } beat(b) { } countdownBeat(b) { } step(s) { } songStart() { } songEnd() { }
  pause() { } pauseUpdate(e) { } unpause() { } gameOverStart() { } gameOverLoop() { } gameOverEnd() { } gameOverUpdate(e) { } exit() { }
  noteHit(c, n) { } noteMiss(c, n, m) { } sustainHit(c, n) { } sustainMiss(c, n, m) { } wrongPress(d) { }
  addGeneric(x) { fps.ps && fps.ps.add(x); } removeGeneric(x) { fps.ps && fps.ps.remove(x); }
  addGenericSubstate(x) { fps.ps && fps.ps.add(x); } removeGenericSubstate(x) { fps.ps && fps.ps.remove(x); }
  toString() { return 'Script'; }
}
layerFns(Script, () => fps.ps, false);
export class BaseStage extends Script {
  constructor() {
    super();
    this.name = ''; this.startingZoom = 1; this.uiSkin = null;
    this.extraData = newMap(); this.events = newMap(); this.preprocessEvents = newMap();
    this.instantStart = false;
    this.backgroundElements = []; this.gfElements = []; this.middleElements = []; this.characterElements = []; this.foregroundElements = []; this.overlayElements = []; this.hudElements = [];
    this.updateGroup = [];
    this.useStartPoints = true; this.overrideBfStartPoints = false; this.overrideDadStartPoints = false; this.overrideGfStartPoints = false;
    this.dadStart = new Point(314.5, 867); this.bfStart = new Point(975.5, 862); this.gfStart = new Point(751.5, 778);
    this.extraCameraMovementAmount = null; this.cameraStartPosition = null;
    this.globalCameraOffset = new Point(); this.bfCameraOffset = new Point(); this.dadCameraOffset = new Point(); this.gfCameraOffset = new Point();
    this.useStaticStageCameras = false;
    this.staticBfCamera = new Point(886.5, 560.5); this.staticDadCamera = new Point(485, 367.5); this.staticGfCamera = new Point(751.5, 458.5);
  }
  get uiType() { return this.uiSkin; } set uiType(v) { this.uiSkin = v; }
  addExtraData(k, x) { this.extraData.set(k, x); }
  addEvent(name, func, pre) { if (func) this.events.set(name, func); if (pre) this.preprocessEvents.set(name, pre); }
  addToUpdate(o) { this.updateGroup.push(o); } removeFromUpdate(o) { const i = this.updateGroup.indexOf(o); if (i >= 0) this.updateGroup.splice(i, 1); }
  updateTheUpdateGroup(e) { for (const o of this.updateGroup.slice()) if (o && o.update) o.update(e); }
  destroyAll() { }
  toString() { return 'Stage: ' + this.name; }
}
layerFns(BaseStage, () => fps.ps, true);

// Events / NoteType keep their registries as statics, like the original.
const eventDef = () => ({ prefix: null, eventFunction: null, preprocessFunction: null, ignoreOffset: false, executeAtStart: false, editor: { description: null, arguments: null, hidden: false } });
export class Events {
  constructor() { this.localEvents = newMap(); this.hideFromDropdown = false; }
  defineEvents() { }
  registerEvent(d) {
    const def = eventDef();
    if (d.prefix == null) return;
    def.prefix = d.prefix;
    for (const k of ['eventFunction', 'preprocessFunction', 'ignoreOffset', 'executeAtStart']) if (d[k] != null) def[k] = d[k];
    if (d.editor) for (const k of ['description', 'hidden', 'arguments']) if (d.editor[k] != null) def.editor[k] = d.editor[k];
    this.localEvents.set(def.prefix, def);
  }
  addEvent(prefix, fn, desc = null, pre = null, ignore = false) {
    const def = eventDef(); def.prefix = prefix; def.eventFunction = fn; if (pre) def.preprocessFunction = pre; if (ignore) def.ignoreOffset = true;
    this.registerEvent(def);
  }
  toString() { return 'Events'; }
  static initEvents() {
    Events.events = newMap(); Events.ignoreOffsets = []; Events.executeAtStart = [];
    const names = fps.scripts.list('Events').sort((a, b) => a.toUpperCase() < b.toUpperCase() ? -1 : 1);
    for (const n of names) {
      try {
        const c = fps.scripts.init(n); c.defineEvents();
        for (const k of mapKeys(c.localEvents)) Events.events.set(k, c.localEvents.get(k));
      } catch (e) { console.error('[fps] events class', n, e && (e.message || e)); }
    }
    for (const k of mapKeys(Events.events)) { const e = Events.events.get(k); if (e.ignoreOffset) Events.ignoreOffsets.push(e.prefix); if (e.executeAtStart) Events.executeAtStart.push(e.prefix); }
  }
  static getArgs(tag, defaults) {
    const args = String(tag).split(';'); const prefix = args.shift();
    if (defaults == null) defaults = Events.getDefaultArguments(prefix);
    if (defaults.length) return defaults.map((d, i) => args[i] != null && args[i].length > 0 ? args[i] : d);
    return args;
  }
  static getDefaultArguments(prefix) { const d = Events.events && Events.events.get(prefix); return d && d.editor && d.editor.arguments ? d.editor.arguments.map(a => a.value) : []; }
  static parseEase(e) { return getEase(e); }
  static easeNameToEase(e) { return getEase(e); }
  static parseTime(v) { v = String(v); if (v.endsWith('b')) return Conductor.getCrotchet() * parseFloat(v); if (v.endsWith('s')) return Conductor.getStepCrotchet() * parseFloat(v); return parseFloat(v); }
  static eventConvertTime(v) { return Events.parseTime(v); }
  static parseBool(v) { return String(v).toLowerCase().trim().startsWith('t'); }
  static parseInt(v) { const n = parseInt(v, 10); return isNaN(n) ? null : n; }
  static parseFloat(v) { return parseFloat(v); }
}
const noteTypeDef = () => ({ prefix: null, noteHit: null, noteMiss: null, sustainHit: null, sustainMiss: null, scoring: { scoring: null, healing: null, penalty: null, damage: null, sustainScoring: null, sustainHealing: null, sustainPenalty: null, sustainDamage: null, countHit: null, countMiss: null, autoplayIgnore: null, hitRegion: { sick: 45, good: 90, bad: 135, shit: 160 } }, skin: null, editor: { description: null, arguments: null, hidden: false } });
export class NoteType {
  constructor() { this.localTypes = newMap(); this.hideFromDropdown = false; }
  defineTypes() { }
  registerNoteType(d) {
    const def = noteTypeDef();
    if (d.prefix == null) return;
    def.prefix = d.prefix;
    for (const k of ['noteHit', 'noteMiss', 'sustainHit', 'sustainMiss', 'skin']) if (d[k] != null) def[k] = d[k];
    if (d.scoring) for (const k in def.scoring) if (d.scoring[k] != null) def.scoring[k] = d.scoring[k];
    if (d.editor) for (const k of ['description', 'hidden', 'arguments']) if (d.editor[k] != null) def.editor[k] = d.editor[k];
    this.localTypes.set(def.prefix, def);
  }
  _get(name) { if (!this.localTypes.exists(name)) { const d = noteTypeDef(); d.prefix = name; this.localTypes.set(name, d); } return this.localTypes.get(name); }
  addNoteType(name, hit, miss) { const d = this._get(name); if (hit) d.noteHit = hit; if (miss) d.noteMiss = miss; }
  addSustainType(name, hit, miss) { const d = this._get(name); if (hit) d.sustainHit = hit; if (miss) d.sustainMiss = miss; }
  addTypeSkin(name, skin) { const d = this._get(name); if (skin) d.skin = skin; }
  set healthAdjust(v) { if (fps.ps) fps.ps.healthAdjustOverride = v; }
  set deathCharacter(v) { if (fps.ps) fps.ps.deathCharacterOverride = v; }
  shouldPlayAnimation(note, ch) { return fps.ps.constructor.characterShouldPlayAnimation(note, ch); }
  toString() { return 'NoteType'; }
  static initTypes() {
    NoteType.types = newMap();
    for (const n of fps.scripts.list('NoteType')) {
      try { const c = fps.scripts.init(n); c.defineTypes(); for (const k of mapKeys(c.localTypes)) NoteType.types.set(k, c.localTypes.get(k)); }
      catch (e) { console.error('[fps] note type class', n, e && (e.message || e)); }
    }
  }
  static getArgs(tag, defaults) {
    const args = String(tag).split(';'); const prefix = args.shift();
    if (defaults == null) { const d = NoteType.types && NoteType.types.get(prefix); defaults = d && d.editor && d.editor.arguments ? d.editor.arguments.map(a => a.value) : []; }
    if (defaults.length) return defaults.map((d, i) => args[i] != null && args[i].length > 0 ? args[i] : d);
    return args;
  }
}
const noteAnim = (type, data) => ({ type, data });
export class NoteSkinBase {
  constructor() {
    const ni = () => ({ pathOverride: null, pathsOverride: null, frameLoadTypeOverride: null, scrollAnim: null, glowAnim: null });
    const si = () => ({ pathOverride: null, pathsOverride: null, frameLoadTypeOverride: null, holdAnim: null, endAnim: null });
    this.info = {
      path: null, paths: null, frameLoadType: null, noteInfoList: [ni(), ni(), ni(), ni()], sustainInfoList: [si(), si(), si(), si()], functions: {},
      canGlow: true, scale: 0.7, alpha: 1, holdAlpha: 0.6, blend: null, holdBlend: null, holdScaleAdjust: 1, antialiasing: true,
      offsets: [new Point(), new Point(), new Point(), new Point()], holdOffsets: [new Point(), new Point(), new Point(), new Point()],
      noteSplashOverride: null, holdCoverOverride: null,
    };
    const mgr = pts => ({ set x(v) { for (const p of pts) p.x = v; }, set y(v) { for (const p of pts) p.y = v; }, set(x, y) { for (const p of pts) p.set(x, y); } });
    this.info.offset = mgr(this.info.offsets); this.info.holdOffset = mgr(this.info.holdOffsets);
  }
  setScrollAnimPrefix(d, p, fr = 0, fx = false, fy = false) { this.info.noteInfoList[d].scrollAnim = noteAnim('prefix', { prefix: p, framerate: fr, flipX: fx, flipY: fy }); }
  setScrollAnimFrames(d, f, fr = 0, fx = false, fy = false) { this.info.noteInfoList[d].scrollAnim = noteAnim('frames', { frames: f, framerate: fr, flipX: fx, flipY: fy }); }
  setGlowAnimPrefix(d, p, fr = 0, fx = false, fy = false) { this.info.noteInfoList[d].glowAnim = noteAnim('prefix', { prefix: p, framerate: fr, flipX: fx, flipY: fy }); }
  setGlowAnimFrames(d, f, fr = 0, fx = false, fy = false) { this.info.noteInfoList[d].glowAnim = noteAnim('frames', { frames: f, framerate: fr, flipX: fx, flipY: fy }); }
  setHoldAnimPrefix(d, p, fr = 0, fx = false, fy = false) { this.info.sustainInfoList[d].holdAnim = noteAnim('prefix', { prefix: p, framerate: fr, flipX: fx, flipY: fy }); }
  setHoldAnimFrames(d, f, fr = 0, fx = false, fy = false) { this.info.sustainInfoList[d].holdAnim = noteAnim('frames', { frames: f, framerate: fr, flipX: fx, flipY: fy }); }
  setEndAnimPrefix(d, p, fr = 0, fx = false, fy = false) { this.info.sustainInfoList[d].endAnim = noteAnim('prefix', { prefix: p, framerate: fr, flipX: fx, flipY: fy }); }
  setEndAnimFrames(d, f, fr = 0, fx = false, fy = false) { this.info.sustainInfoList[d].endAnim = noteAnim('frames', { frames: f, framerate: fr, flipX: fx, flipY: fy }); }
  noteInfo(d) { return this.info.noteInfoList[d]; } sustainInfo(d) { return this.info.sustainInfoList[d]; }
  setSparrow() { return 'sparrow'; } setPacker() { return 'packer'; } setLoad(w, h) { return { load: [w, h] }; } setMultiSparrow() { return 'multiSparrow'; }
  toString() { return 'NoteSkinBase'; }
}
export class ScriptedCutscene {
  constructor(args) { this.totalTime = 0; this.destroyOnEnd = true; this.__started = false; this.events = []; this.exists = true; this.active = true; this.visible = true; }
  get started() { return this.__started; }
  update(e) {
    if (!this.__started) return;
    if (this.events.length > 0) this.totalTime += e;
    else if (this.destroyOnEnd) { this.exists = false; return; }
    for (const ev of this.events.slice()) {
      if (ev[0] > this.totalTime) break;
      if (ev[1]) ev[1]();
      const i = this.events.indexOf(ev); if (i >= 0) this.events.splice(i, 1);
    }
  }
  draw() { }
  start() {
    for (const ev of this.events.slice()) { if (ev[0] > 0) break; if (ev[1]) ev[1](); const i = this.events.indexOf(ev); if (i >= 0) this.events.splice(i, 1); }
    this.__started = true;
  }
  addEvent(t, f) { this.events.push([t, f]); this.events.sort((a, b) => a[0] - b[0]); }
  addGeneric(x) { fps.ps.add(x); } removeGeneric(x) { fps.ps.remove(x); }
  addGenericSubstate(x) { fps.ps.add(x); } removeGenericSubstate(x) { fps.ps.remove(x); }
  next(doCamFadeIn = true) {
    const ps = fps.ps;
    if (ps.inEndingCutscene) ps.endSong();
    else { if (!ps.stage.instantStart) ps.startCountdown(); else ps.instantStart(); if (doCamFadeIn) this.fadeInHud(); }
  }
  focusCameraBasedOnFirstSection(time = null, ease = null) {
    const ps = fps.ps; ease = ease || getEase('expoOut');
    let found = false;
    for (const ev of ps.eventList) {
      if (ev.tag.startsWith('camFocus;bf')) { found = true; ps.camFocusBF(0, 0, time, ease); if (ev.time === 0) ps.eventList.splice(ps.eventList.indexOf(ev), 1); break; }
      if (ev.tag.startsWith('camFocus;dad')) { found = true; ps.camFocusOpponent(0, 0, time, ease); if (ev.time === 0) ps.eventList.splice(ps.eventList.indexOf(ev), 1); break; }
    }
    if (!found) ps.camFocusOpponent(0, 0, time, ease);
  }
  fadeInHud() { const ps = fps.ps; ps.tweenManager.cancelTweensOf(ps.hudShader); ps.hudShader.alpha = 0; ps.tweenManager.tween(ps.hudShader, { alpha: 1 }, 0.3); }
  fadeOutHud() { const ps = fps.ps; ps.tweenManager.cancelTweensOf(ps.hudShader); ps.hudShader.alpha = 1; ps.tweenManager.tween(ps.hudShader, { alpha: 0 }, 0.3); }
  destroy() { this.exists = false; }
}
for (const [k, l] of Object.entries({ Background: 'backgroundLayer', Gf: 'gfLayer', Middle: 'middleLayer', Character: 'characterLayer', Foreground: 'foregroundLayer', Overlay: 'overlayLayer', Hud: 'hudLayer' })) {
  ScriptedCutscene.prototype['addTo' + k + 'Layer'] = function (x) { fps.ps[l].add(x); };
  ScriptedCutscene.prototype[(k === 'Hud' ? 'removeHud' : 'removeFrom' + k) + 'Layer'] = function (x) { fps.ps[l].remove(x); };
}

export const BASES = { CharacterInfoBase, BaseStage, Script, Events, NoteType, NoteSkinBase, ScriptedCutscene };

// ---------------------------------------------------------------- misc script-facing classes
// graphics/PerspectiveSkewSprite.hx: a sprite skewed between two points with different scroll factors.
export class PerspectiveSkewSprite extends FlxSpriteGroup {
  constructor() {
    super(0, 0);
    this.sprite = new FlxSprite(); this.sprite.transformMatrix = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 };
    this.sprite.applyTransform = function (ctx, cam) {
      const m = this.transformMatrix;
      ctx.translate(this.screenX(cam) + this.origin.x, this.screenY(cam) + this.origin.y);
      ctx.transform(m.a, m.b, m.c, m.d, m.tx, m.ty);
      ctx.scale(this.scale.x, this.scale.y);
      ctx.translate(-this.origin.x, -this.origin.y);
    };
    this.add(this.sprite);
    this.bottomObj = { x: 0, y: 0, scrollFactor: new Point(1, 1), setPosition(x, y) { this.x = x; this.y = y; } };
    this.topObj = { x: 0, y: 0, scrollFactor: new Point(1, 1), setPosition(x, y) { this.x = x; this.y = y; } };
    this.verticalSkew = false; this.referenceCamera = null;
  }
  setPositions(bx, by, tx, ty) { this.bottomObj.setPosition(bx, by); this.topObj.setPosition(tx, ty); }
  setScrollFactors(bx, by, tx, ty) { this.bottomObj.scrollFactor.set(bx, by); this.topObj.scrollFactor.set(tx, ty); }
  update(e) { super.update(e); this.updateSkew(); }
  updateSkew() {
    const cam = this.referenceCamera || (this.cameras && this.cameras[0]) || (fps.ps && fps.ps.camGame);
    const s = this.sprite, sc = cam ? cam.scroll : { x: 0, y: 0 };
    const cb = { x: this.bottomObj.x + sc.x * (s.scrollFactor.x - this.bottomObj.scrollFactor.x), y: this.bottomObj.y + sc.y * (s.scrollFactor.y - this.bottomObj.scrollFactor.y) };
    const ct = { x: this.topObj.x + sc.x * (s.scrollFactor.x - this.topObj.scrollFactor.x), y: this.topObj.y + sc.y * (s.scrollFactor.y - this.topObj.scrollFactor.y) };
    const m = s.transformMatrix;
    if (!this.verticalSkew) {
      const dx = ct.x - cb.x, dy = ct.y - (cb.y - s.height);
      Object.assign(m, { a: 1, b: 0, c: -(dx / s.height), d: 1 - dy / s.height, tx: dx / 2, ty: dy / 2 });
      s.x = cb.x - s.width / 2; s.y = cb.y - s.height;
    } else {
      const dx = ct.x - cb.x, dy = ct.y - cb.y;
      Object.assign(m, { a: -(dx / s.width), b: -(dy / s.width), c: 0, d: 1, tx: dx / 2, ty: dy / 2 });
      s.x = cb.x - s.width / 2; s.y = cb.y - s.height / 2;
    }
  }
  getScrollFactorFromPosition(ref, lock = true) {
    const t = this.topObj, b = this.bottomObj, v = this.verticalSkew;
    if (lock && ref <= (v ? t.x : t.y)) return new Point(t.scrollFactor.x, t.scrollFactor.y);
    if (lock && ref >= (v ? b.x : b.y)) return new Point(b.scrollFactor.x, b.scrollFactor.y);
    const k = FlxMath.remapToRange(ref, v ? t.x : t.y, v ? b.x : b.y, 0, 1);
    return new Point(FlxMath.lerp(t.scrollFactor.x, b.scrollFactor.x, k), FlxMath.lerp(t.scrollFactor.y, b.scrollFactor.y, k));
  }
}
// graphics/VideoHandler.hx: a fullscreen video sprite.
export class VideoHandler extends VideoSprite {
  constructor() { super(null, 0, 0, false); this.onDone = null; }
  playMP4(url, onComplete, loop = false) {
    this.onDone = onComplete;
    this.video.src = url; this.video.loop = !!loop;
    this.video.onloadedmetadata = () => { this.frameWidth = this.video.videoWidth || W; this.frameHeight = this.video.videoHeight || H; this.setGraphicSize(W, H); this.updateHitbox(); this.x = 0; this.y = 0; };
    this.video.onended = () => this.skip();
    this.play();
  }
  skip() { if (this._skipped) return; this._skipped = true; this.stop(); const f = this.onDone; this.onDone = null; if (f) f(); }
  get volume() { return this.video ? this.video.volume : 1; } set volume(v) { if (this.video) this.video.volume = Math.max(0, Math.min(1, v)); }
}

// Registers the FPS Plus classes with the interpreter and installs the global fallback.
export function installRuntime(extra) {
  const hs = registerFlixel({
    AtlasSprite, Paths, Utils, Conductor, Config, Binds, ScriptingUtil, Scoring, Events, NoteType, CharacterInfoBase, BaseStage, Script, NoteSkinBase, ScriptedCutscene,
    PerspectiveSkewSprite, VideoHandler, FlxSkewedSprite: FlxSprite, FlxSkewedSpriteExt: FlxSprite,
    Map: HX().classes.StringMap, ReflectUtil: { getField: (o, f) => o[f], setField: (o, f, v) => { o[f] = v; } },
    RuntimeShader: class { constructor() { } setFloat() { } setBool() { } setInt() { } setFloatArray() { } }, ShaderFilter: class { constructor(s) { this.shader = s; } },
    FlxShader: class { }, FlxObject: class { constructor(x = 0, y = 0, w = 0, h = 0) { this.x = x; this.y = y; this.width = w; this.height = h; this.scrollFactor = new Point(1, 1); this.exists = true; this.visible = false; this.active = true; } setPosition(x, y) { this.x = x; this.y = y; } getPosition() { return new Point(this.x, this.y); } update() { } draw() { } destroy() { } getMidpoint() { return new Point(this.x + this.width / 2, this.y + this.height / 2); } },
    FlxSort: { ASCENDING: -1, DESCENDING: 1, byValues: (o, a, b) => a < b ? o : a > b ? -o : 0 },
    FlxAngle: { asRadians: d => d * Math.PI / 180, asDegrees: r => r * 180 / Math.PI, TO_RAD: Math.PI / 180, TO_DEG: 180 / Math.PI },
    Highscore: { getScore: () => 0, saveScore() { } },
    ...extra,
  });
  return hs;
}
// Script globals from modding/GlobalScriptingTypesMacro.hx.
export function scriptGlobal(name) {
  const ps = fps.ps;
  switch (name) {
    case 'boyfriend': return ps ? ps.boyfriend : null;
    case 'dad': return ps ? ps.dad : null;
    case 'gf': return ps ? ps.gf : null;
    case 'playstate': return ps;
    case 'tween': return ps ? ps.tweenManager : null;
    case 'timer': return ps ? ps.timerManager : null;
    case 'data': return ps ? ps.arbitraryData : null;
    case 'pauseMenu': case 'gameover': case 'resultsScreen': return ps ? ps[name + 'Ref'] || null : null;
    case 'withDance': return 0; case 'withSing': return 1; case 'withPlayAnim': return 2;
    case 'noVocalTrack': return 0; case 'combinedVocalTrack': return 1; case 'splitVocalTrack': return 2;
    case 'left': return 0; case 'down': return 1; case 'up': return 2; case 'right': return 3;
    case 'isInPlayState': return () => !!fps.ps;
    case 'sparrow': case 'packer': case 'atlas': case 'multiSparrow': case 'multiAtlas': return name;
  }
  return undefined;
}
