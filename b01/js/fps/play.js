// FPS Plus PlayState (source/PlayState.hx, v9.1) and its HUD pieces, ported to the web engine.
// The mod's scripted classes (.hxc) run unchanged on top of this through the HScript runtime.
import { W, H, TweenManager, TimerManager, loadJSON, loadText, getEase, cssColor } from '../util.js';
import { Group, Camera, Point, drawRegion } from '../gfx.js';
import { HX, ctx as hctx, FlxSprite, FlxSpriteGroup, FlxG, FlxText } from '../hx.js';
import { SongPlayer } from '../audio.js';
import { fps, Assets, ScriptIndex, installRuntime, scriptGlobal, Paths, Utils, Conductor, Config, Binds, Scoring, Events, NoteType, BaseStage, mapKeys, newMap, ScriptingUtil } from './runtime.js';
import { Character } from './character.js';
import { AtlasSprite, AtlasData } from './atlas.js';

const DIFFS = ['easy', 'normal', 'hard'];
const DIRS = ['left', 'down', 'up', 'right'];
const SCROLL_MULT = 0.45, SPAWN_AHEAD = 3000, SAFE_DROP_TIME = 90;
let replayStartCutscene = true;

// ---------------------------------------------------------------- catalogue / paths
export function fpsPaths(mod) {
  const dirs = ['', 'menu/', 'shared/', 'fpsPlus/title/'];
  const img = k => {
    k = String(k);
    const m = /^icons\/(?:icon-)?(.+)$/.exec(k);   // freeplay asks for icons/icon-X: FPS Plus keeps them in ui/healthIcons
    if (m) return mod.url(`images/ui/healthIcons/${m[1]}.png`);
    return dirs.map(d => mod.url(`images/${d}${k}.png`)).find(Boolean) || null;
  };
  return {
    mod, imageUrl: img, xmlUrl: k => dirs.map(d => mod.url(`images/${d}${k}.xml`)).find(Boolean) || null,
    first: keys => keys.find(k => k && img(k)) || null,
    soundUrl: k => mod.url(`sounds/${k}.ogg`), musicUrl: k => mod.url(`music/${k}.ogg`), videoUrl: k => mod.url(`videos/${k}.mp4`),
  };
}
const songEntry = (mod, name, icon) => {
  const id = String(name).toLowerCase();
  const diffs = DIFFS.filter(d => mod.exists(`data/songs/${id}/chart-${d}.json`));
  return diffs.length ? { id, name: name.replace(/-/g, ' '), icon: icon || 'face', diffs } : null;
};
export async function fpsCatalogue(mod) {
  const songs = [], weeks = [], seen = new Map();
  const list = await loadJSON(mod.url('data/freeplay/songList-bf.json'));
  // only the Evil B01-K1LL3R songs and week are listed (user request)
  for (const s of list.songs.filter(s => (s.categories || []).includes('Tuesday 1'))) {
    const e = songEntry(mod, s.song, s.icon);
    if (e && !seen.has(e.id)) { seen.set(e.id, e); songs.push(e); }
  }
  const wf = [...mod.files.values()].filter(f => /^data\/weeks\/tuesday1\.json$/i.test(f));
  const wl = await Promise.all(wf.map(f => loadJSON(mod.url(f))));
  wl.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  for (const w of wl) {
    const entries = w.songs.map(n => seen.get(n.toLowerCase()) || songEntry(mod, n, null)).filter(Boolean);
    if (!entries.length) continue;
    const diffs = DIFFS.filter(d => entries.every(e => e.diffs.includes(d)));
    weeks.push({ name: w.name, subtitle: w.name, titleImage: `menu/story/weeks/${w.id}`, songs: entries, diffs: diffs.length ? diffs : ['normal'], props: [] });
  }
  return { songs, weeks };
}
// Run once at boot: index every scripted class and register the engine API with HScript.
export async function fpsInit(game, mod) {
  fps.game = game; fps.mod = mod;
  fps.assets = new Assets(mod);
  fps.scripts = new ScriptIndex();
  await fps.scripts.load(mod);
  const hs = installRuntime({ Character, PlayState: FpsPlayState, Note: class { }, NoteSustain: class { } });
  for (const n of ['boyfriend', 'dad', 'gf', 'playstate', 'tween', 'timer', 'data', 'pauseMenu', 'gameover', 'resultsScreen', 'withDance', 'withSing', 'withPlayAnim',
    'noVocalTrack', 'combinedVocalTrack', 'splitVocalTrack', 'left', 'down', 'up', 'right', 'isInPlayState'])
    Object.defineProperty(hs.globals, n, { get: () => scriptGlobal(n), configurable: true, enumerable: true });
  FlxG.sound.cache = u => { if (typeof u === 'string' && game.audio) game.audio.load(u); };
  Object.assign(Utils, {
    makeColoredSprite: (w, h, c, z = 1) => { const r = new FlxSprite().makeGraphic(1, 1, c); r.scale.set(w / z, h / z); r.updateHitbox(); return r; },
    createPausedSound: (url, loop = false) => { const s = FlxG.sound.load(url, 1, loop); return s; },
    numberArray: (max, min = 0) => { const r = []; for (let i = min; i < max; i++) r.push(i); return r; },
  });
  Paths.getTextureAtlas = key => fps.assets.atlas(String(key).replace(/^assets\/images\//, ''));
}

// ---------------------------------------------------------------- display helpers
// FlxGroup: members keep their own positions; adding a Character runs its `add` hook.
class Layer extends Group {
  constructor(onAdd = null) { super(); this.onAdd = onAdd; }
  add(o) { if (!o || this.members.includes(o)) return o; this.members.push(o); if (this.onAdd) this.onAdd(o); return o; }
  insert(i, o) { super.insert(i, o); if (this.onAdd) this.onAdd(o); return o; }
  remove(o) { return super.remove(o); }
  replace(a, b) { const i = this.members.indexOf(a); if (i < 0) return null; this.members[i] = b; if (this.onAdd) this.onAdd(b); return b; }
  clear() { this.members.length = 0; }
  forEachAlive(fn) { for (const m of this.members.slice()) if (m && m.exists !== false) fn(m); }
  forEach(fn) { for (const m of this.members.slice()) if (m) fn(m); }
  getFirstAlive() { return this.members.find(m => m && m.exists !== false) || null; }
  countLiving() { return this.members.filter(m => m && m.exists !== false).length; }
  update(dt) { for (const m of this.members.slice()) if (m && m.exists !== false && m.active !== false && m.update) m.update(dt); }
  kill() { this.exists = false; } revive() { this.exists = true; }
  destroy() { this.exists = false; }
}
// Calls fn(name, frame) whenever a sheet sprite's frame is applied (Flixel animation.onFrameChange).
function onFrameChange(spr, fn) {
  const ctl = spr.animation, apply = ctl._apply.bind(ctl);
  ctl._apply = () => { apply(); if (ctl.cur) fn(ctl.cur.name, ctl.cur.frame); };
}
const tintCache = new Map();
function tintedImage(img, color) {
  const key = img; let per = tintCache.get(key);
  if (!per) { per = new Map(); tintCache.set(key, per); }
  if (per.has(color)) return per.get(color);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = cssColor(color & 0xFFFFFF); x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
  per.set(color, c);
  return c;
}
// shaders/SplitBarShader: one texture, left part tinted leftColor, right part rightColor.
class SplitBar {
  constructor(r, l, p = 1, b = 5) { this.rightColor = r; this.leftColor = l; this.percent = p; this.borderSize = b; this.shader = this; }
  setPercentBasedOnHealth(v) { this.percent = 1 - v / 2; return this.percent; }
}
class HealthBarSprite extends FlxSprite {
  drawFrame(ctx, f) {
    const s = this.shaderObj, img = f.img; if (!s || !img) return super.drawFrame(ctx, f);
    const b = Math.max(s.borderSize - 0.5, 0), split = b + s.percent * (f.fw - 2 * b);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, split, f.fh); ctx.clip(); ctx.drawImage(tintedImage(img, s.leftColor), 0, 0); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(split, 0, f.fw - split, f.fh); ctx.clip(); ctx.drawImage(tintedImage(img, s.rightColor), 0, 0); ctx.restore();
  }
}
// ui/HealthIcon.hx
class HealthIcon extends FlxSprite {
  constructor(character = 'face', isPlayer = false) {
    super(); this.region = 0.5; this.isPlayer = isPlayer; this.winRegion = 0.8; this.loseRegion = 0.2; this.defualtIconScale = 1;
    this.setIconCharacter(character); this.scrollFactor.set(0, 0);
  }
  update(dt) {
    super.update(dt);
    const f = this.region > this.winRegion ? 2 : this.region > this.loseRegion ? 0 : 1;
    if (this.frames && this.frames[f]) this.setFrame(this.frames[f]);
  }
  bop(scale, time, ease, mgr) {
    mgr = mgr || hctx.tweens; mgr.cancelTweensOf(this.scale);
    this.scale.set(scale * this.defualtIconScale, scale * this.defualtIconScale);
    if (time > 0) mgr.tween(this.scale, { x: this.defualtIconScale, y: this.defualtIconScale }, time, { ease: ease || getEase('linear') });
    else this.scale.set(this.defualtIconScale, this.defualtIconScale);
  }
  setIconCharacter(character) {
    let icon = character;
    if (!fps.assets.exists(`images/ui/healthIcons/${icon}.png`)) icon = 'face';
    this.character = icon;
    const g = Paths.image('ui/healthIcons/' + icon);
    const im = g && g.img !== undefined ? g.img : g;
    if (im) { this.loadGraphic(im, true, Math.floor(im.width / 3), im.height); }
    this.flipX = this.isPlayer;
    this.xOffset = 10; this.yOffset = -10; this.antialiasing = true; this.defualtIconScale = 1;
    const t = fps.assets.text(`images/ui/healthIcons/${icon}.json`);
    if (t) { try { const j = JSON.parse(t); if (j.offset) { this.xOffset = j.offset.x ?? 10; this.yOffset = j.offset.y ?? -10; } this.antialiasing = j.antialiasing ?? true; this.defualtIconScale = j.scale ?? 1; } catch (e) { } }
    this.width = this.frameWidth; this.height = this.frameHeight;
    if (this.isPlayer) this.origin.set(0, this.frameHeight / 2); else this.origin.set(this.frameWidth, this.frameHeight / 2);
    this.scale.set(this.defualtIconScale, this.defualtIconScale);
  }
}
// FlxBitmapText with an AngelCode font (ui/vcrFontOutline), auto-sized.
class BitmapText extends FlxSprite {
  constructor(x, y, img, fnt) {
    super(x, y);
    this.img = img; this.chars = new Map(); this.lineHeight = 25; this._text = '';
    for (const ln of (fnt || '').split('\n')) {
      if (ln.startsWith('common ')) this.lineHeight = +/lineHeight=(\d+)/.exec(ln)[1];
      if (!ln.startsWith('char ')) continue;
      const g = {}; for (const m of ln.matchAll(/(\w+)=(-?\d+)/g)) g[m[1]] = +m[2];
      this.chars.set(g.id, g);
    }
    this.frame = { solid: false, fw: 1, fh: this.lineHeight, offX: 0, offY: 0 };
    this.text = '';
  }
  get text() { return this._text; }
  set text(v) {
    this._text = String(v ?? '');
    let w = 0; for (const ch of this._text) { const g = this.chars.get(ch.codePointAt(0)); w += g ? g.xadvance : 0; }
    this.frameWidth = this.frame.fw = Math.max(1, w); this.frameHeight = this.frame.fh = this.lineHeight;
    this.width = this.frameWidth * Math.abs(this.scale.x); this.height = this.frameHeight * Math.abs(this.scale.y);
  }
  screenCenter(axes = 'xy') { axes = String(axes).toLowerCase(); if (axes.includes('x')) this.x = (W - this.width) / 2; if (axes.includes('y')) this.y = (H - this.height) / 2; return this; }
  drawFrame(ctx) {
    if (!this.img) return;
    let x = 0;
    for (const ch of this._text) {
      const g = this.chars.get(ch.codePointAt(0)); if (!g) continue;
      if (g.width > 0) ctx.drawImage(this.img, g.x, g.y, g.width, g.height, x + g.xoffset, g.yoffset, g.width, g.height);
      x += g.xadvance;
    }
  }
}

// ---------------------------------------------------------------- notes
const skinCache = new Map();
function noteSkinFor(typePrefix) {
  let name = Note.defaultSkin;
  if (NoteType.types && NoteType.types.exists(typePrefix)) name = NoteType.types.get(typePrefix).skin;
  let cls = fps.scripts.has('noteskins.' + name) ? 'noteskins.' + name : fps.scripts.has(name) ? name : 'noteskins.Default';
  if (!skinCache.has(cls)) skinCache.set(cls, fps.scripts.init(cls));
  return skinCache.get(cls);
}
function skinFrames(info, override) {
  const path = (override && override.pathOverride) || info.path;
  const paths = (override && override.pathsOverride) || info.paths;
  const t = (override && override.frameLoadTypeOverride) || info.frameLoadType;
  if (t && t.load) { const g = Paths.image(path); const im = g && g.img !== undefined ? g.img : g; const s = new FlxSprite(); s.loadGraphic(im, true, t.load[0], t.load[1]); return s.frames; }
  if (t === 'multiSparrow') return Paths.getMultipleSparrowAtlas(paths);
  return Paths.getSparrowAtlas(path);
}
function addSkinAnim(spr, name, a, loop) {
  if (!a) return;
  if (a.type === 'prefix') spr.animation.addByPrefix(name, a.data.prefix, a.data.framerate, loop, a.data.flipX, a.data.flipY);
  else spr.animation.addByFrameIndices(name, a.data.frames, a.data.framerate, loop);
}
export class Note extends FlxSprite {
  constructor(time, dir, type, mustPress) { super(); this.setup(time, dir, type, mustPress); }
  setup(time, dir, type, mustPress) {
    Object.assign(this, { wasGoodHit: false, timing: 0, rating: '', canBeHit: false, inRange: false, tooLate: false, didTooLateAction: false, sustain: null, clipRect: null, visible: true, angle: 0, active: true, exists: true });
    this.color = 0xFFFFFF;
    this.hitRegion = { sick: 45, good: 90, bad: 135, shit: 160 };
    this.type = type ?? ''; this.typePrefix = this.type.split(';')[0];
    this.mustPress = mustPress; this.y -= 2000;
    this.strumTime = Math.max(time + Config.offset, 0); this.direction = dir;
    if (NoteType.types.exists(this.typePrefix)) this.hitRegion = NoteType.types.get(this.typePrefix).scoring.hitRegion;
    const skin = this.noteSkin = noteSkinFor(this.typePrefix), info = skin.info, ni = info.noteInfoList[dir];
    this.canGlow = info.canGlow; this.antialiasing = info.antialiasing;
    this.noteSplashOverride = info.noteSplashOverride; this.holdCoverOverride = info.holdCoverOverride;
    this.frames = skinFrames(info, ni);
    this.animation.anims = {};
    addSkinAnim(this, 'scroll', ni.scrollAnim, true);
    if (this.canGlow) addSkinAnim(this, 'glow', ni.glowAnim, true);
    this.scale.set(info.scale, info.scale); this.updateHitbox();
    this.scrollFactor.set(0, 0);
    this.animation.play('scroll', true);
    this.alpha = info.alpha; this.blend = info.blend || null;
    this.xOffset = info.offsets[dir].x; this.yOffset = info.offsets[dir].y;
    if (info.functions.create) info.functions.create(this);
  }
  update(dt) {
    super.update(dt);
    const c = this.animation.cur;
    if (Config.noteGlow && this.canGlow && this.mustPress && c) {
      if (this.canBeHit && c.name === 'scroll') this.animation.play('glow', true);
      if (this.tooLate && c.name === 'glow') this.animation.play('scroll', true);
    }
    const f = this.noteSkin.info.functions.update; if (f) f(this, dt);
  }
  updateCanHit(pos, k = 1) {
    const r = this.hitRegion.shit * k;
    if (this.mustPress) { this.canBeHit = this.strumTime > pos - r && this.strumTime < pos + r; this.tooLate = this.strumTime < pos - r && !this.wasGoodHit; }
    else { this.canBeHit = this.strumTime <= pos; this.tooLate = this.strumTime < pos - r && !this.wasGoodHit && this.autoplayIgnore; }
    this.inRange = this.strumTime > pos - r && this.strumTime < pos + r && !this.wasGoodHit;
  }
  beat(b) { const f = this.noteSkin.info.functions.beat; if (f) f(this, b); }
  step(s) { const f = this.noteSkin.info.functions.step; if (f) f(this, s); }
}
Note.defaultSkin = 'Default';

// note/NoteSustain.hx: the hold texture tiled down to the end piece (the original does this in a shader).
class NoteSustain extends FlxSprite {
  constructor(time, length, dir, mustPress, type, parent) { super(); this.setup(time, length, dir, mustPress, type, parent); }
  setup(time, length, dir, mustPress, type, parent) {
    Object.assign(this, { started: false, scoreGiven: 0, stepTimer: 0, clip: null, visible: true, active: true, exists: true, angle: 0 });
    this.scrollFactor.set(0, 0);
    this.strumTime = Math.max(time + Config.offset, 0); this.length = length; this.direction = dir; this.mustPress = mustPress; this.parent = parent;
    this.type = type ?? ''; this.typePrefix = this.type.split(';')[0];
    const skin = this.noteSkin = noteSkinFor(this.typePrefix), info = skin.info, si = info.sustainInfoList[dir];
    this.antialiasing = info.antialiasing; this.noteSplashOverride = info.noteSplashOverride; this.holdCoverOverride = info.holdCoverOverride;
    const src = new FlxSprite(); src.frames = skinFrames(info, si);
    addSkinAnim(src, 'hold', si.holdAnim, true); addSkinAnim(src, 'end', si.endAnim, true);
    this.holdFrame = src.animation.anims.hold ? src.animation.anims.hold.frames[0] : null;
    this.endFrame = src.animation.anims.end ? src.animation.anims.end.frames[0] : null;
    this.alpha = info.holdAlpha; this.blend = info.holdBlend || null;
    this.xOffset = info.holdOffsets[dir].x; this.yOffset = info.holdOffsets[dir].y;
    this.frame = { solid: false, fw: 1, fh: 1, offX: 0, offY: 0 };
    if (info.functions.sustainCreate) info.functions.sustainCreate(this);
  }
  setSustainLength(speed) {
    const s = this.noteSkin.info.scale;
    this.width = this.frameWidth = this.frame.fw = this.holdFrame ? this.holdFrame.fw * s : 1;
    this.height = this.frameHeight = this.frame.fh = Math.max(1, this.length * SCROLL_MULT * speed);
    this.origin.set(0, 0);
  }
  calculateMaxScore() { this.maxScore = Math.trunc(this.scoringFunction(this) * (this.length / 1000)); }
  update(dt) { super.update(dt); const f = this.noteSkin.info.functions.sustainUpdate; if (f) f(this, dt); }
  beat(b) { const f = this.noteSkin.info.functions.sustainBeat; if (f) f(this, b); }
  step(s) { const f = this.noteSkin.info.functions.sustainStep; if (f) f(this, s); }
  drawFrame(ctx) {
    const w = this.frameWidth, h = this.frameHeight, sc = this.noteSkin.info.scale, hf = this.holdFrame, ef = this.endFrame;
    if (!hf) return;
    if (this.clip) { ctx.beginPath(); ctx.rect(0, this.clip[0], w, this.clip[1] - this.clip[0]); ctx.clip(); }
    if (Config.downscroll) { ctx.translate(0, h); ctx.scale(1, -1); }
    const box = (f, y, bh) => { ctx.save(); ctx.translate(0, y); ctx.scale(w / f.fw, bh / f.fh); drawRegion(ctx, f); ctx.restore(); };
    const eh = ef ? ef.fh * sc : 0, holdLen = h - eh;
    if (holdLen > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, holdLen); ctx.clip();
      const th = Math.max(1, hf.fh * sc);
      for (let y = 0; y < holdLen; y += th) box(hf, y, th + 0.5);
      ctx.restore();
    }
    if (ef) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); box(ef, h - eh, eh); ctx.restore(); }
  }
}

// ui skins (json) ------------------------------------------------------------
const skinJson = (dir, name) => { const t = fps.assets.text(`data/uiSkins/${dir}${name}.json`); return t ? JSON.parse(t) : null; };
class NoteSplash extends FlxSprite {
  constructor(x, y, dir, skinName) {
    super(x, y);
    const j = skinJson('noteSplash/', skinName) || skinJson('noteSplash/', 'Default');
    const list = j.animations[DIRS[dir]];
    const a = list[FlxG.random.int(0, list.length - 1)];
    const fr = a.framerateRange || [24, 24];
    this.frames = Paths.getSparrowAtlas(j.path);
    this.antialiasing = j.antialiasing ?? true;
    this.animation.addByPrefix('splash', a.prefix, FlxG.random.int(fr[0], fr[1] ?? fr[0]), false);
    this.animation.onFinish = () => { this.exists = false; };
    this.animation.play('splash');
    this.alpha = j.alpha ?? 1;
    const sc = j.scale ?? 1; this.scale.set(sc, sc); this.updateHitbox();
    const off = a.offset || [0, 0];
    this.offset.set(off[0], off[1]); this.origin.set(off[0], off[1]);
    if (j.randomRotation ?? true) this.angle = (j.limitedRotationAngles) ? [0, 90, 180, 270][FlxG.random.int(0, 3)] : FlxG.random.int(0, 359);
  }
}
class NoteHoldCover extends FlxSprite {
  constructor(ref, dir, skin) { super(0, 0); this.ref = ref; this.noteDirection = dir; this.coverSkin = skin || NoteHoldCover.defaultSkin; this.posOffset = new Point(); this.loadSkin(); this.visible = false; }
  loadSkin() {
    const j = this.skin = skinJson('noteHoldCover/', this.coverSkin) || skinJson('noteHoldCover/', 'Default');
    const an = j.animations[DIRS[this.noteDirection]];
    const fr = a => (a.framerateRange || [24])[0];
    this.frames = Paths.getSparrowAtlas(j.path);
    this.animation.anims = {};
    this.antialiasing = j.antialiasing ?? true;
    this.animation.addByPrefix('start', an.start.prefix, fr(an.start), false);
    this.animation.addByPrefix('hold', an.hold.prefix, fr(an.hold), true);
    this.animation.addByPrefix('end', an.splash.prefix, fr(an.splash), false);
    this.animation.onFinish = n => this.callback(n);
    this.animation.play('start');
    const sc = j.scale ?? 1; this.scale.set(sc, sc); this.updateHitbox();
    this.setOffsets(null);
    this.splashAlpha = j.alpha ?? 1;
  }
  setOffsets(a) {
    const j = this.skin, o = (a && a.offset) || j.offset || [0, 0], p = (a && a.positionOffset) || j.positionOffset || [0, 0];
    this.offset.set(o[0], o[1]); this.posOffset.set(p[0], p[1]);
  }
  update(dt) { this.x = this.ref.x + this.posOffset.x; this.y = this.ref.y + this.posOffset.y; super.update(dt); }
  start() {
    this.visible = [1, 2, 4].includes(Config.noteSplashType); this.alpha = 1;
    this.animation.play('start', true); this.setOffsets(this.skin.animations[DIRS[this.noteDirection]].start);
  }
  end(playSplash) {
    this.visible = playSplash && (Config.noteSplashType === 1 || Config.noteSplashType === 4);
    this.alpha = this.splashAlpha;
    const an = this.skin.animations[DIRS[this.noteDirection]].splash, r = an.framerateRange || [24];
    if (this.animation.anims.end) this.animation.anims.end.fps = FlxG.random.int(r[0], r[1] ?? r[0]);
    this.animation.play('end', true); this.setOffsets(an);
  }
  callback(n) {
    if (n === 'start') { this.animation.play('hold'); this.setOffsets(this.skin.animations[DIRS[this.noteDirection]].hold); }
    else if (n === 'end') this.visible = false;
  }
}
NoteHoldCover.defaultSkin = 'Default';
// ui/ComboPopup.hx
class ComboPopup extends FlxSpriteGroup {
  constructor(x, y, ri, ni, bi) { super(x, y); this.numberKerning = 5; this.accelScale = 1; this.velocityScale = 1; this.ratingInfo = ri; this.numberInfo = ni; this.comboBreakInfo = bi; this.limitSprites = false; }
  _pop(spr, id, delay) {
    spr.ID = id;
    fps.ps.tweenManager.tween(spr, { alpha: 0 }, 0.2, { startDelay: delay, onComplete: () => this.remove(spr) });
    if (this.limitSprites) for (const o of this.members.slice()) if (o.ID === id) { fps.ps.tweenManager.cancelTweensOf(o); this.remove(o); }
  }
  comboPopup(c) {
    if (c < 0) return;
    const s = String(c), add = [], ni = this.numberInfo; let tw = 0;
    for (let i = 0; i < s.length; i++) {
      const d = new FlxSprite(ni.position.x + tw + this.numberKerning * i, ni.position.y).loadGraphic(Paths.image(ni.path + '/' + s[i]));
      tw += d.width * ni.scale;
      d.setGraphicSize(Math.trunc(d.width * ni.scale)); d.updateHitbox(); d.antialiasing = ni.aa;
      d.acceleration.y = FlxG.random.int(150, 250) * this.accelScale;
      d.velocity.y -= FlxG.random.int(100, 130) * this.velocityScale;
      d.velocity.x = FlxG.random.int(-5, 5) * this.velocityScale;
      add.push(d);
    }
    if (this.limitSprites) for (const o of this.members.slice()) if (o.ID === 0) this.remove(o);
    for (const d of add) { this.add(d); d.ID = 0; fps.ps.tweenManager.tween(d, { alpha: 0 }, 0.2, { startDelay: Conductor.getCrotchet(), onComplete: () => this.remove(d) }); }
  }
  ratingPopup(r) {
    if (!['sick', 'good', 'bad', 'shit'].includes(r)) return;
    const ri = this.ratingInfo, s = new FlxSprite(ri.position.x, ri.position.y).loadGraphic(Paths.image(ri.path + '/' + r));
    s.setGraphicSize(Math.trunc(s.width * ri.scale)); s.updateHitbox();
    s.x -= s.width / 2; s.y -= s.height / 2; s.antialiasing = ri.aa;
    s.acceleration.y = 250 * this.accelScale; s.velocity.y -= FlxG.random.int(100, 130) * this.velocityScale; s.velocity.x -= FlxG.random.int(-5, 5) * this.velocityScale;
    this._pop(s, 1, Conductor.getCrotchet()); this.add(s);
  }
  breakPopup() {
    const bi = this.comboBreakInfo, s = new FlxSprite(bi.position.x, bi.position.y).loadGraphic(Paths.image(bi.path));
    s.setGraphicSize(Math.trunc(s.width * bi.scale)); s.updateHitbox();
    s.x -= s.width / 2; s.y -= s.height / 2; s.antialiasing = bi.aa;
    s.acceleration.y = 300 * this.accelScale; s.velocity.y -= FlxG.random.int(80, 130) * this.velocityScale; s.velocity.x -= FlxG.random.int(-5, 5) * this.velocityScale;
    this._pop(s, 2, Conductor.getCrotchet() * 1.5); this.add(s);
  }
}
// FlxSound-like handle over one track of the SongPlayer.
class TrackHandle {
  constructor(ps, i) { this.ps = ps; this.i = i; this._vol = 1; this.onComplete = null; this.pitch = 1; }
  get volume() { return this._vol; } set volume(v) { this._vol = v; if (this.ps.player) this.ps.player.setVolume(this.i, v); }
  get time() { return this.ps.player ? this.ps.player.time : 0; } set time(v) { }
  get length() { const b = this.ps.player && this.ps.player.buffers[this.i]; return b ? b.duration * 1000 : 0; }
  get playing() { return !!(this.ps.player && this.ps.player.playing); }
  play() { return this; } pause() { } resume() { } stop() { } fadeOut() { } fadeIn() { } loadEmbedded() { return this; }
}

// ---------------------------------------------------------------- PlayState
export class FpsPlayState {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.entry = cfg.entry; this.diffIndex = cfg.diffIndex;
    this.tweenManager = new TweenManager(); this.timerManager = new TimerManager();
    this.arbitraryData = newMap(); this.scripts = new Map();
    Object.assign(this, {
      canHit: false, missTime: 0, invuln: false, invulnTime: 0, forceMissNextNote: false, camFocus: '', defaultCameraTime: 1.9, defaultCameraEase: getEase('expoOut'),
      returnedToCenter: true, defaultCameraOffsetTime: 1.4, defaultCameraOffsetEase: getEase('expoOut'), camOffsetAmount: 10, autoZoom: true, autoUi: true, autoCamBop: true,
      iconBopFrequency: 1, iconBopOffset: 0, camBopFrequency: 4, camBopOffset: 0, camBopIntensity: 1, vocalType: 1, canChangeVocalVolume: true, songPlaybackSpeed: 1,
      _ssOpp: 1, _ssPlayer: 1, allowPlayerInput: true, autoplay: false, preventScoreSaving: false, activeSustains: [], playerNotesInRange: [false, false, false, false],
      opponentNotesInRange: [false, false, false, false], health: 1, healthLerp: 1, canDie: true, deathCharacterOverride: null, combo: 0, songStarted: false, startedCountdown: false,
      camGameZoomAdjust: 0, defaultIconBopScale: 1.2, defaultIconBopTime: 0.33, defaultIconBopEase: getEase('quintOut'), hudShader: { alpha: 1 }, eventList: [], minCombo: 10,
      defaultCamZoom: 1.05, inCutscene: false, inVideoCutscene: false, inEndingCutscene: false, songEnded: false, managedSounds: [], bfBopEvery: 2, bfBopOffset: 1,
      dadBopEvery: 2, dadBopOffset: 0, gfBopEvery: 1, gfBopOffset: 0, forceCenteredNotes: false, paused: false, canPause: false, bfOnTop: true, curStep: 0, curBeat: 0,
      upHold: false, downHold: false, leftHold: false, rightHold: false, sustainsToDestroy: [], uiSkin: null, lastDt: 1 / 60,
      customTransIn: null, customTransOut: null, ccText: { display() { }, hide() { }, visible: false }, meta: null,
    });
    this.keyTime = [0, 0, 0, 0]; this.press = [false, false, false, false]; this.release = [false, false, false, false]; this.hold = [false, false, false, false];
    this.songStats = { score: 0, highestCombo: 0, accuracy: 0, sickCount: 0, goodCount: 0, badCount: 0, shitCount: 0, susCount: 0, missCount: 0, comboBreakCount: 0 };
    this.uiSkinNames = { comboPopup: 'Default', countdown: 'Default', note: 'Default', playerNotes: 'Default', opponentNotes: 'Default' };
  }
  get isStoryMode() { return !!this.game.playlist; }
  get anyPlayerNoteInRange() { return this.playerNotesInRange.some(Boolean); }
  get anyOpponentNoteInRange() { return this.opponentNotesInRange.some(Boolean); }
  get leftPress() { return this.press[0]; } get downPress() { return this.press[1]; } get upPress() { return this.press[2]; } get rightPress() { return this.press[3]; }
  get scrollSpeedMultiplierPlayer() { return this._ssPlayer; }
  set scrollSpeedMultiplierPlayer(v) { this._ssPlayer = v; if (this.noteSustains) this.noteSustains.forEachAlive(s => { if (s.mustPress) s.setSustainLength(this.scrollSpeed * v); }); }
  get scrollSpeedMultiplierOpponent() { return this._ssOpp; }
  set scrollSpeedMultiplierOpponent(v) { this._ssOpp = v; if (this.noteSustains) this.noteSustains.forEachAlive(s => { if (!s.mustPress) s.setSustainLength(this.scrollSpeed * v); }); }
  get scrollSpeed() { return Config.scrollSpeedOverride > 0 ? Config.scrollSpeedOverride : Math.round(this.chart.meta.scroll * 100) / 100; }
  // shell expectations (main.js)
  get cpuControlled() { return this.autoplay || this.preventScoreSaving; }
  get songScore() { return this.songStats.score; }
  get ratingPercent() { return this.songStats.accuracy / 100; }

  add(o) { return this.root.add(o); }
  remove(o) { return this.root.remove(o); }
  insert(i, o) { return this.root.insert(i, o); }
  _safe(what, fn) { try { return fn(); } catch (e) { console.error('[fps] ' + what, e && (e.message || e), e); } }
  callScripts(name, ...a) { for (const [k, s] of this.scripts) { if (typeof s[name] === 'function') this._safe(`${k}.${name}`, () => s[name](...a)); } }
  charFn(c, name, ...a) { const f = c && c.characterInfo.info.functions[name]; if (f) this._safe(`${c.charClass}.${name}`, () => f(c, ...a)); }

  // -------------------------------------------------------------- loading
  async load(progress) {
    const A = fps.assets, S = fps.scripts, mod = fps.mod, id = this.entry.id;
    const diff = this.entry.diffs[this.diffIndex] || this.entry.diffs[0];
    progress('chart');
    this.chart = await loadJSON(mod.url(`data/songs/${id}/chart-${diff}.json`));
    this.events = mod.exists(`data/songs/${id}/events.json`) ? await loadJSON(mod.url(`data/songs/${id}/events.json`)) : { events: [] };
    fps.ps = null;
    hctx.game = this.game; hctx.state = this; hctx.tweens = this.tweenManager; hctx.timers = this.timerManager;
    hctx.imageUrl = k => A.imageUrl(k); hctx.soundUrl = k => A.url(`sounds/${k}.ogg`);
    // text files read synchronously by scripts/engine
    const texts = [...mod.files.values()].filter(f => f.startsWith(`data/songs/${id}/`) && !/chart-/.test(f) || /^data\/uiSkins\/.*\.json$/.test(f) || /^images\/ui\/healthIcons\/.*\.json$/.test(f) || f === 'data/scripts/globalScripts.txt' || f === 'images/ui/vcrFontOutline.fnt');
    await Promise.all(texts.map(f => A.loadText(f)));
    Events.initEvents(); NoteType.initTypes(); skinCache.clear();
    // which scripted classes this song can reach
    const meta = this.chart.meta, classes = new Set();
    const want = n => { for (const c of [n, 'stages.' + n, 'characters.' + n, 'cutscenes.' + n, 'scripts.' + n, 'noteskins.' + n]) if (S.has(c)) classes.add(c); };
    want(meta.stage); want(meta.player); want(meta.opponent); want(meta.speaker); want('Default'); want('Bf'); want('BfDead');
    const cs = A.text(`data/songs/${id}/cutscene.json`);
    const cutArgs = [];
    if (cs) { const j = JSON.parse(cs); for (const k of ['startCutscene', 'endCutscene']) if (j[k] && j[k].name) { want(j[k].name); cutArgs.push(...(j[k].args || [])); } }
    const sj = A.text(`data/songs/${id}/scripts.json`);
    if (sj) for (const n of JSON.parse(sj).scripts || []) want(n);
    for (const n of (A.text('data/scripts/globalScripts.txt') || '').split('\n')) if (n.trim()) want(n.trim());
    for (const n of this.chart.notes) { const p = n.tag.split(';')[0]; if (NoteType.types.exists(p) && NoteType.types.get(p).skin) want(NoteType.types.get(p).skin); }
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of [...classes]) {
        const info = S.byName.get(c);
        if (info && info.extend && S.find(info.extend) && !classes.has(S.find(info.extend).full)) { classes.add(S.find(info.extend).full); grew = true; }
        for (const s of S.strings(c)) { const before = classes.size; if (/^[A-Z]\w*$/.test(s)) want(s); if (classes.size !== before) grew = true; }
      }
    }
    progress('assets');
    const guesses = new Set(['ui/healthBar', 'ui/vcrFontOutline', 'ui/notes/NOTE_assets', 'ui/notes/noteSplashes', 'ui/notes/noteHoldCovers', 'ui/countDown/ready', 'ui/countDown/set', 'ui/countDown/go', 'ui/ratings/comboBreak',
      ...['sick', 'good', 'bad', 'shit'].map(r => 'ui/ratings/' + r), ...[...Array(10).keys()].map(d => 'ui/numbers/' + d), ...cutArgs.filter(a => typeof a === 'string')]);
    for (const f of mod.files.values()) { const m = /^images\/(ui\/healthIcons\/[^/]+)\.png$/.exec(f); if (m) guesses.add(m[1]); }
    for (const c of classes) for (const s of S.strings(c)) guesses.add(s);
    for (const t of ['comboPopup', 'noteSplash', 'noteHoldCover', 'hudNote', 'countdown']) for (const f of mod.files.values()) {
      if (f.startsWith(`data/uiSkins/${t}/`) && f.endsWith('.json')) { const j = JSON.parse(A.text(f) || '{}'); for (const v of [j.path, j.ratings && j.ratings.path, j.comboBreak && j.comboBreak.path]) if (v) guesses.add(v); }
    }
    this.preloadedClasses = classes;
    const audio = this.game.audio;
    const song = meta.song.toLowerCase();
    const au = k => A.url(`songs/${song}/${k}.ogg`);
    if (au('Voices-Player')) this.vocalType = 2; else if (au('Voices')) this.vocalType = 1; else this.vocalType = 0;
    const tracks = [au('Inst'), ...(this.vocalType === 2 ? [au('Voices-Player'), au('Voices-Opponent')] : this.vocalType === 1 ? [au('Voices')] : [])];
    const jobs = [...guesses].map(g => A.loadGuess(g)).filter(Boolean);
    const sounds = ['intro3', 'intro2', 'intro1', 'introGo', 'missnote1', 'missnote2', 'missnote3'].map(k => audio.load(A.url(`sounds/${k}.ogg`)));
    let done = 0; const total = jobs.length;
    for (const j of jobs) j.then(() => { done++; if (done % 10 === 0) progress(`assets ${done}/${total}`); });
    const [bufs] = await Promise.all([Promise.all(tracks.map(u => audio.load(u))), Promise.all(jobs), Promise.all(sounds)]);
    this.buffers = bufs;
    progress('scripts');
    this.create();
  }

  // -------------------------------------------------------------- create (PlayState.create)
  create() {
    fps.ps = this;
    const chart = this.chart, meta = chart.meta, S = fps.scripts, A = fps.assets;
    this.metadata = Utils.defaultSongMetadata(meta.song.replace('-', ' '));
    const mj = A.text(`data/songs/${meta.song.toLowerCase()}/meta.json`);
    if (mj) { try { Object.assign(this.metadata, JSON.parse(mj)); } catch (e) { } }
    this.autoplay = !!this.game.settings.botplay;
    this.canHit = !(Config.ghostTapType > 0);
    this.camGame = new Camera('game'); this.camGame.bgColor = '#000';
    this.camOverlay = new Camera('overlay'); this.camHUD = new Camera('hud');
    this.cameras = [this.camGame, this.camOverlay, this.camHUD];
    Conductor.setBPMChanges(meta.bpm); Conductor.offset = -Config.offset; Conductor.countBeats = false;
    Conductor.onStep = () => { this.curStep = Math.floor(Conductor.step); this.stepHit(); };
    Conductor.onBeat = () => { this.curBeat = Math.floor(Conductor.beat); this.beatHit(); };
    this.gf = new Character(400, 130, meta.speaker, false, true);
    this.dad = new Character(100, 100, meta.opponent);
    this.boyfriend = new Character(770, 450, meta.player, true);
    const onAdd = o => { if (o instanceof Character && !o.debugMode) this.charFn(o, 'add'); };
    this.root = new Layer();
    for (const n of ['backgroundLayer', 'gfLayer', 'middleLayer', 'characterLayer', 'foregroundLayer', 'hudLayer', 'overlayLayer']) this[n] = new Layer(onAdd);
    const st = meta.stage;
    this.stage = this._safe('stage', () => S.has('stages.' + st) ? S.init('stages.' + st) : S.has(st) ? S.init(st) : null) || new BaseStage();
    const stage = this.stage;
    if (stage.extraCameraMovementAmount != null) this.camOffsetAmount = stage.extraCameraMovementAmount;
    this.curStage = stage.name;
    const place = (c, ov, p) => { if ((stage.useStartPoints && !ov) || (!stage.useStartPoints && ov)) c.setPosition(p.x - (c.getFrameWidth() * c.getScale().x) / 2, p.y - c.getFrameHeight() * c.getScale().y); };
    place(this.boyfriend, stage.overrideBfStartPoints, stage.bfStart);
    place(this.dad, stage.overrideDadStartPoints, stage.dadStart);
    place(this.gf, stage.overrideGfStartPoints, stage.gfStart);
    this.boyfriend.reposition(); this.dad.reposition(); this.gf.reposition();
    for (const [c, k] of [[this.boyfriend, 'bfBopEvery'], [this.dad, 'dadBopEvery'], [this.gf, 'gfBopEvery']]) if (c.characterInfo.info.bopFrequency != null) this[k] = c.characterInfo.info.bopFrequency;
    this.gfLayer.add(this.gf); this.characterLayer.add(this.dad); this.characterLayer.add(this.boyfriend);
    for (const n of ['backgroundLayer', 'gfLayer', 'middleLayer', 'characterLayer', 'foregroundLayer', 'overlayLayer']) this.add(this[n]);
    this.overlayLayer.cameras = [this.camOverlay];
    const op = this.getOpponentFocusPosition(), bp = this.getBfFocusPosition();
    const camPos = new Point((op.x + bp.x) / 2, (op.y + bp.y) / 2);
    if (stage.cameraStartPosition != null) camPos.set(stage.cameraStartPosition.x, stage.cameraStartPosition.y);
    for (const k of mapKeys(stage.extraData)) if (k === 'forceCenteredNotes') this.forceCenteredNotes = stage.extraData.get(k);
    this.comboUiGroup = this.add(new Layer());
    Conductor.songPosition = -5000;
    this.playerStrums = this.add(new Layer()); this.enemyStrums = this.add(new Layer());
    this.playerCovers = new Layer(); this.enemyCovers = new Layer();
    this.noteSustains = this.add(new Layer()); this.notes = this.add(new Layer());
    this.add(this.playerCovers); this.add(this.enemyCovers);
    this.camFollow = new Point(camPos.x, camPos.y); this.camFollowOffset = new Point(); this.camFollowShake = new Point();
    this.camFollowFinal = new (HX().classes.FlxObject)(camPos.x, camPos.y, 1, 1);
    this.camGame.follow(this.camFollowFinal, 1);
    this.defaultCamZoom = stage.startingZoom; this.camGame.zoom = this.defaultCamZoom;
    this.camGame.focusOn(camPos);
    // HUD
    const hb = A.image('ui/healthBar');
    this.healthBar = new HealthBarSprite(0, (Config.downscroll ? H * 0.1 : H * 0.875) - 1).loadGraphic(hb);
    this.healthBar.scrollFactor.set(0, 0); this.healthBar.screenCenter('x');
    this.healthBarShader = this.healthBar.shaderObj = new SplitBar(this.boyfriend.characterColor, this.dad.characterColor, 0.5, 5);
    this.scoreTxt = new BitmapText(0, 687, A.image('ui/vcrFontOutline'), A.text('images/ui/vcrFontOutline.fnt'));
    this.scoreTxt.screenCenter('x');
    this.iconP1 = new HealthIcon(this.boyfriend.iconName, true); this.iconP1.y = this.healthBar.y - this.iconP1.height / 2 + this.iconP1.yOffset;
    this.iconP2 = new HealthIcon(this.dad.iconName, false); this.iconP2.y = this.healthBar.y - this.iconP2.height / 2 + this.iconP2.yOffset;
    this.add(this.healthBar); this.add(this.iconP2); this.add(this.iconP1); this.add(this.scoreTxt);
    for (const o of [this.playerStrums, this.enemyStrums, this.playerCovers, this.enemyCovers, this.healthBar, this.iconP1, this.iconP2, this.scoreTxt]) o.cameras = [this.camHUD];
    this.healthBar.visible = this.iconP1.visible = this.iconP2.visible = this.scoreTxt.visible = false;
    this.add(this.hudLayer); this.hudLayer.cameras = [this.camHUD];
    // cutscenes
    this.startCutscene = null; this.endCutscene = null;
    const cs = A.text(`data/songs/${meta.song.toLowerCase()}/cutscene.json`);
    if (cs) {
      const j = JSON.parse(cs);
      const mk = c => { const n = S.has('cutscenes.' + c.name) ? 'cutscenes.' + c.name : c.name; return this._safe('cutscene ' + n, () => S.init(n, [c.args || []])); };
      const sc = j.startCutscene;
      if (sc && typeof sc === 'object' && (!sc.storyOnly || this.isStoryMode)) { this.startCutscenePlayOnce = !!sc.playOnce; if (this.startCutscenePlayOnce ? replayStartCutscene : true) this.startCutscene = mk(sc); }
      const ec = j.endCutscene;
      if (ec && typeof ec === 'object' && (!ec.storyOnly || this.isStoryMode)) this.endCutscene = mk(ec);
    }
    // scripts
    let globalScripts = (A.text('data/scripts/globalScripts.txt') || '').split('\n').map(s => s.trim());
    let scriptList = [];
    const sj = A.text(`data/songs/${meta.song.toLowerCase()}/scripts.json`);
    if (sj) scriptList = JSON.parse(sj).scripts || [];
    scriptList = Utils.removeDuplicates(scriptList); globalScripts = Utils.removeDuplicates(globalScripts, [scriptList]);
    scriptList = scriptList.concat(globalScripts).filter(s => s !== '');
    this.scripts.set('___STAGE_SCRIPT___', stage);
    for (const s of scriptList) {
      const n = S.has('scripts.' + s) ? 'scripts.' + s : S.has(s) ? s : null;
      if (n) { const inst = this._safe('script ' + n, () => S.init(n)); if (inst) this.scripts.set(s, inst); }
    }
    const bgDim = new FlxSprite(-640, -360).makeGraphic(1, 1, 0xFF000000); bgDim.scale.set(2560, 1440); bgDim.updateHitbox(); bgDim.cameras = [this.camOverlay]; bgDim.alpha = Config.bgDim / 10;
    this.add(bgDim);
    this.callScripts('create');
    if (this.uiSkin == null) this.uiSkin = stage.uiSkin;
    if (this.uiSkin != null) {
      const t = A.text(`data/uiSkins/${this.uiSkin}.json`);
      if (t) {
        const j = JSON.parse(t), has = (d, n) => !!A.text(`data/uiSkins/${d}/${n}.json`);
        if (j.note != null && (S.has('noteskins.' + j.note) || S.has(j.note))) this.uiSkinNames.note = j.note;
        if (j.comboPopup != null && has('comboPopup', j.comboPopup)) this.uiSkinNames.comboPopup = j.comboPopup;
        if (j.countdown != null && has('countdown', j.countdown)) this.uiSkinNames.countdown = j.countdown;
        if (j.playerNotes != null && has('hudNote', j.playerNotes)) this.uiSkinNames.playerNotes = j.playerNotes;
        if (j.opponentNotes != null && has('hudNote', j.opponentNotes)) this.uiSkinNames.opponentNotes = j.opponentNotes;
      }
    }
    Note.defaultSkin = this.uiSkinNames.note;
    this.generateStaticArrows(0); this.generateStaticArrows(1);
    this.generateComboPopup();
    this.generateSong();
    this.notes.cameras = [this.camHUD]; this.noteSustains.cameras = [this.camHUD];
    const ign = e => Events.ignoreOffsets.includes(e.tag.split(';')[0]) || e.time <= 0 ? 0 : Config.offset;
    this.eventList = this.events.events.slice().sort((a, b) => (a.time + ign(a)) - (b.time + ign(b)) || a.lane - b.lane);
    for (const e of this.eventList) this.preprocessEvent(e.tag);
  }
  // after the state is shown (main.js)
  begin() {
    this.cutsceneCheck();
    this.callScripts('postCreate');
    for (const c of [this.boyfriend, this.dad, this.gf]) this.charFn(c, 'postScript');
  }
  cutsceneCheck() {
    if (this.startCutscene != null && (this.startCutscenePlayOnce ? replayStartCutscene : true)) {
      this.add(this.startCutscene); this.inCutscene = true;
      this._safe('cutscene start', () => this.startCutscene.start());
    } else if (!this.stage.instantStart) this.startCountdown();
    else this.instantStart();
    replayStartCutscene = true;
  }
  generateStaticArrows(player, skin = null) {
    if (skin == null) skin = player === 0 ? this.uiSkinNames.opponentNotes : this.uiSkinNames.playerNotes;
    const j = skinJson('hudNote/', skin) || skinJson('hudNote/', 'Default');
    const strumY = Config.downscroll ? 625 : 95;
    let totalWidth = 0;
    const group = player === 1 ? this.playerStrums : this.enemyStrums, covers = player === 1 ? this.playerCovers : this.enemyCovers;
    for (let i = 0; i < 4; i++) {
      const s = new FlxSprite(i > 0 ? totalWidth + (j.spacing ?? 4) : 0, strumY);
      const lt = j.frameLoadType || { type: 'sparrow' };
      if (lt.type === 'load') { const g = Paths.image(j.path); s.loadGraphic(g && g.img !== undefined ? g.img : g, true, lt.width, lt.height); }
      else s.frames = Paths.getSparrowAtlas(j.path);
      const ai = j.arrows[DIRS[i]];
      const addA = (name, a, loop) => { if (!a) return; if (a.prefix != null) s.animation.addByPrefix(name, a.prefix, a.framerate ?? 24, loop); else s.animation.addByFrameIndices(name, a.frames, a.framerate ?? 24, loop); };
      addA('static', ai.idle, true); addA('pressed', ai.pressed, false); addA('confirm', ai.confirm, false);
      const sc = j.scale ?? 0.7; s.scale.set(sc, sc); s.updateHitbox(); s.antialiasing = j.antialiasing ?? true;
      const cover = new NoteHoldCover(s, i, j.holdCover || 'Default'); cover.ID = i;
      NoteHoldCover.defaultSkin = j.holdCover || 'Default';
      s.scrollFactor.set(0, 0); s.ID = i;
      group.add(s);
      s.animation.onFinish = name => { if (name === 'confirm' && (player === 0 || this.autoplay)) s.animation.play('static', true); };
      covers.add(cover);
      s.y -= s.height / 2; s.alpha = 0;
      const offs = { static: ai.idle, pressed: ai.pressed, confirm: ai.confirm };
      onFrameChange(s, (name, frame) => { if (frame === 0) { s.centerOffsets(); const o = offs[name] && offs[name].offset; if (o) { s.offset.x += o[0]; s.offset.y += o[1]; } } });
      s.animation.play('static');
      totalWidth = s.x + s.width;
    }
    if (player === 1) this.splashSkin = j.splash || 'Default';
    const centered = Config.centeredNotes || this.forceCenteredNotes;
    if (player === 1) group.forEach(a => { a.x += centered ? (1280 - totalWidth) / 2 : 640 + (640 - totalWidth) / 2; });
    else group.forEach(a => { a.x += centered ? -1280 : (640 - totalWidth) / 2; });
  }
  playStaticArrowEntrance(instant = false) {
    for (const g of [this.playerStrums, this.enemyStrums]) g.members.forEach((s, i) => {
      if (instant) { s.alpha = 1; return; }
      s.y -= 10; s.alpha = 0;
      this.tweenManager.tween(s, { y: s.y + 10, alpha: 1 }, 1, { ease: getEase('circOut'), startDelay: 0.5 + 0.2 * i });
    });
  }
  generateComboPopup(skin = null) {
    const j = skinJson('comboPopup/', skin || this.uiSkinNames.comboPopup) || skinJson('comboPopup/', 'Default');
    const info = (o, dp) => ({ path: o.path, position: new Point(...(o.position || dp)), aa: o.antialiasing ?? true, scale: o.scale ?? 1 });
    const b = this.boyfriend;
    this.comboUI = new ComboPopup(b.x + b.worldPopupOffset.x, b.y + b.worldPopupOffset.y, info(j.ratings, [0, -50]), info(j.numbers, [-175, 5]), info(j.comboBreak, [0, -50]));
    if (Config.comboType < 2) this.comboUiGroup.add(this.comboUI);
  }
  regenerateUiSkin(skin) {
    for (const g of [this.comboUiGroup, this.playerStrums, this.playerCovers, this.enemyStrums, this.enemyCovers]) g.clear();
    this.generateStaticArrows(0, skin); this.generateStaticArrows(1, skin); this.playStaticArrowEntrance(true); this.generateComboPopup(skin);
  }
  generateSong() {
    this.player = new SongPlayer(this.game.audio, this.buffers);
    this.player.onComplete = () => this._safe('song end', () => this.endSongCutsceneCheck());
    this.instHandle = new TrackHandle(this, 0);
    this.vocals = new TrackHandle(this, 1); this.vocalsOther = new TrackHandle(this, 2);
    if (this.vocalType === 0) this.vocals = { volume: 1, time: 0, length: 0, play() { }, pause() { }, stop() { } };
    this.musicHandle = this.instHandle;
    this.unspawnedNoteData = this.chart.notes.slice().sort((a, b) => a.time - b.time);
  }
  createNote(d) {
    const note = new Note(d.time, d.direction, d.tag, d.player);
    this.setNoteFunctions(note);
    this.notes.add(note);
    if (d.length > 0) {
      let len = 0;
      for (let l = 0; l < d.length; l++) len += Conductor.getStepCrotchetMs(d.time + len);
      const s = new NoteSustain(d.time, len, d.direction, d.player, d.tag, note);
      s.setSustainLength(this.scrollSpeed * (s.mustPress ? this._ssPlayer : this._ssOpp));
      this.setSustainFunctions(s); s.calculateMaxScore();
      note.sustain = s;
      this.noteSustains.add(s);
    }
  }
  // -------------------------------------------------------------- countdown / start
  startCountdown() {
    if (this.songStarted) return;
    this.inCutscene = false; this.startedCountdown = true; this.canPause = true;
    this.healthBar.visible = this.iconP1.visible = this.iconP2.visible = this.scoreTxt.visible = true;
    this.playStaticArrowEntrance();
    Conductor.songPosition = -Conductor.getCrotchetMs() * 5;
    const cd = skinJson('countdown/', this.uiSkinNames.countdown) || skinJson('countdown/', 'Default');
    this.executeEventsAtStart();
    this.callScripts('countdownBeat', -1);
    for (const c of [this.boyfriend, this.dad, this.gf]) this.charFn(c, 'countdownBeat', -1);
    let n = 0;
    this.startTimer = this.timerManager.start(Conductor.getCrotchet(), () => {
      if (this.gfBopEvery > 0 && (n - this.gfBopOffset) % this.gfBopEvery === 0 && n !== 4) this.gf.dance();
      if (this.dadBopEvery > 0 && (n - this.dadBopOffset) % this.dadBopEvery === 0 && n !== 4) this.dad.dance();
      if (this.bfBopEvery > 0 && (n - this.bfBopOffset) % this.bfBopEvery === 0 && n !== 4) this.boyfriend.dance();
      const part = cd[['first', 'second', 'third', 'fourth'][n]];
      if (n < 4 && part) {
        if (part.audioPath) this.playSound(Paths.sound(part.audioPath), 0.6);
        if (part.graphicPath) {
          const sp = new FlxSprite().loadGraphic(Paths.image(part.graphicPath));
          sp.scrollFactor.set(0, 0); sp.antialiasing = part.antialiasing ?? true;
          sp.setGraphicSize(sp.width * (part.scale ?? 1)); sp.updateHitbox(); sp.screenCenter();
          const o = part.offset || [0, 0]; sp.x += o[0]; sp.y += o[1];
          sp.cameras = [this.camHUD]; this.add(sp);
          this.tweenManager.tween(sp, { y: sp.y + 100, alpha: 0 }, Conductor.getCrotchet(), { ease: getEase('cubeInOut'), onComplete: () => this.remove(sp) });
        }
      }
      if (n === 4) this.startSong();
      if (n < 4) { this.callScripts('countdownBeat', n); for (const c of [this.boyfriend, this.dad, this.gf]) this.charFn(c, 'countdownBeat', n); }
      n++;
    }, 5);
  }
  instantStart() {
    this.inCutscene = false; this.startedCountdown = true; this.canPause = true;
    this.healthBar.visible = this.iconP1.visible = this.iconP2.visible = this.scoreTxt.visible = true;
    this.playStaticArrowEntrance(true);
    this.executeEventsAtStart();
    this.startSong();
  }
  startSong() {
    if (this.songStarted) return;
    this.player.play(0);
    for (let i = 0; i < this.player.buffers.length; i++) this.player.setVolume(i, i === 0 ? 1 : ([this.instHandle, this.vocals, this.vocalsOther][i] || {}).volume ?? 1);
    Conductor.songPosition = 0;
    for (const c of [this.boyfriend, this.dad, this.gf]) this.charFn(c, 'songStart');
    this.callScripts('songStart');
    Conductor.countBeats = true;
    this.songStarted = true;
  }
  executeEventsAtStart() {
    for (const e of this.eventList.slice()) {
      if (e.time > 0) break;
      if (e.time === 0 && Events.executeAtStart.includes(e.tag.split(';')[0])) { this.executeEvent(e.tag); this.eventList.splice(this.eventList.indexOf(e), 1); }
    }
  }
  // -------------------------------------------------------------- update
  update(dt) {
    this.lastDt = dt;
    if (this.sub) { this.sub.update(dt); if (this.sub && this.sub.blocks) return; }
    if (this.invulnTime > 0) { this.invulnTime -= dt; if (this.invulnTime <= 0) this.invuln = false; }
    if (this.missTime > 0) { this.missTime -= dt; if (this.missTime <= 0) this.canHit = false; }
    this.keyCheck();
    if (!this.inCutscene && !this.songEnded) { if (!this.autoplay) this.keyShit(); else if (this.allowPlayerInput) this.keyShitAuto(); }
    this.updateAccuracy();
    this.updateScoreText();
    this.stage.updateTheUpdateGroup(dt);
    this.callScripts('update', dt);
    if (Binds.justPressed('pause') && !this.paused && this.canPause) { this.openPause(); return; }
    if (this.health > 2) this.health = 2;
    if (this.healthLerp !== this.health) this.healthLerp = Utils.fpsAdjustedLerp(this.healthLerp, this.health, 0.516, 60, true);
    const hb = this.healthBar, sh = this.healthBarShader;
    sh.setPercentBasedOnHealth(this.healthLerp);
    const px = hb.x + sh.borderSize + (hb.width - sh.borderSize * 2) * (1 - this.healthLerp / 2);
    this.iconP1.x = px - this.iconP1.xOffset; this.iconP1.y = hb.y + hb.height / 2 - this.iconP1.height / 2 + this.iconP1.yOffset; this.iconP1.region = this.healthLerp / 2;
    this.iconP2.x = px - (this.iconP2.width - this.iconP2.xOffset); this.iconP2.y = hb.y + hb.height / 2 - this.iconP2.height / 2 + this.iconP2.yOffset; this.iconP2.region = 1 - this.healthLerp / 2;
    if (!this.songStarted) { if (this.startedCountdown) Conductor.songPosition += dt * 1000; }
    else if (!this.paused) Conductor.songPosition = this.player.time;
    Conductor.update();
    for (const e of this.eventList.slice()) {
      let t = e.time + (Events.ignoreOffsets.includes(e.tag.split(';')[0]) || e.time <= 0 ? 0 : Config.offset);
      if (t < 0) t = 0;
      if (t > Conductor.songPosition) break;
      this.eventList.splice(this.eventList.indexOf(e), 1);
      this.executeEvent(e.tag);
    }
    if (!this.dad.isSinging && !this.boyfriend.isSinging && !this.returnedToCenter) { this.returnedToCenter = true; this.changeCamOffset(0, 0); }
    if (this.dad.isSinging || this.boyfriend.isSinging) this.returnedToCenter = false;
    const g = this.stage.globalCameraOffset;
    this.camFollowFinal.setPosition(this.camFollow.x + this.camFollowOffset.x + this.camFollowShake.x + g.x, this.camFollow.y + this.camFollowOffset.y + this.camFollowShake.y + g.y);
    if (!this.inVideoCutscene) this.camGame.zoom = this.defaultCamZoom + this.camGameZoomAdjust;
    if (Binds.justPressed('killbind') && this.songStarted && this.canDie) this.health = 0;
    if (this.health <= 0) { this.health = 0; if (this.canDie) { this.gameOver(); return; } }
    if (this.deathCharacterOverride != null) this.deathCharacterOverride = null;
    if (this.startedCountdown) { this.updateNote(); this.opponentNoteCheck(); this.sustainCheck(dt); }
    this.press = [false, false, false, false]; this.release = [false, false, false, false];
    // super.update: tween/timer managers first, then every member
    this.tweenManager.update(dt); this.timerManager.update(dt);
    this.root.update(dt);
    for (const c of this.cameras) c.update(dt);
    this.notes.members = this.notes.members.filter(n => n.exists !== false);
    this.noteSustains.members = this.noteSustains.members.filter(n => n.exists !== false);
    this.root.members = this.root.members.filter(n => n.exists !== false || n === this.startCutscene || n === this.endCutscene);
  }
  updateAccuracy() { const s = this.songStats; s.accuracy = Scoring.calculateAccuracy(s.sickCount, s.goodCount, s.badCount, s.shitCount, s.missCount); }
  updateScoreText() {
    const s = this.songStats;
    let t = 'Score:' + s.score;
    if (Config.showMisses === 1) t += ' | Misses:' + s.missCount; else if (Config.showMisses === 2) t += ' | Combo Breaks:' + s.comboBreakCount;
    if (Config.showAccuracy) t += ' | Accuracy:' + Utils.truncateFloat(s.accuracy, 2) + '%';
    if (t !== this.scoreTxt.text) { this.scoreTxt.text = t; this.scoreTxt.screenCenter('x'); }
  }
  keyCheck() {
    const names = ['gameplayLeft', 'gameplayDown', 'gameplayUp', 'gameplayRight'];
    for (let i = 0; i < 4; i++) {
      this.keyTime[i] = (Binds.pressed(names[i]) && this.allowPlayerInput) ? this.keyTime[i] + 1 : 0;
      this.press[i] = this.keyTime[i] === 1;
      this.release[i] = this.hold[i] && this.keyTime[i] === 0;
      this.hold[i] = this.keyTime[i] > 0;
    }
    [this.leftHold, this.downHold, this.upHold, this.rightHold] = this.hold;
  }
  bfIdleCheck(needNoHold) {
    const b = this.boyfriend, ov = b.characterInfo.info.characterPropertyOverrides || {};
    const psi = ov.preventShortIdle ?? true;
    if (b.holdTimer > Conductor.getStepCrotchet() * b.stepsUntilRelease && (!needNoHold || !this.hold.some(Boolean)) && b.canAutoAnim && (psi ? !this.anyPlayerNoteInRange : true)) {
      if (b.isSinging) { if (ov.useIdleEnd ?? false) b.idleEnd(); else { b.dance(); b.danceLockout = true; } }
    }
  }
  keyShit() {
    const ctl = this.press;
    this.playerNotesInRange = [false, false, false, false];
    this.notes.forEachAlive(n => { if (n.inRange && n.mustPress) this.playerNotesInRange[n.direction] = true; });
    if (ctl.some(Boolean)) {
      const possible = [], accounted = [false, false, false, false], ignore = [false, false, false, false];
      this.notes.forEachAlive(n => {
        if (n.canBeHit && n.mustPress && !n.tooLate && !n.wasGoodHit) { possible.push(n); ignore[n.direction] = true; if (Config.ghostTapType === 1) this.setCanMiss(); }
      });
      possible.sort((a, b) => a.strumTime - b.strumTime);
      if (possible.length > 0 && !this.forceMissNextNote) {
        for (const n of possible) if (ctl[n.direction] && !accounted[n.direction]) { this.goodNoteHit(n); accounted[n.direction] = true; }
        for (let i = 0; i < 4; i++) if (!ignore[i] && ctl[i]) this.badNoteCheck(i);
      } else this.badNoteCheck();
    }
    this.bfIdleCheck(true);
    this.playerStrums.forEach(s => {
      const c = s.animation.cur;
      if (ctl[s.ID] && (!c || c.name !== 'confirm')) s.animation.play('pressed');
      if (!this.hold[s.ID]) s.animation.play('static');
    });
  }
  keyShitAuto() {
    const hit = [];
    this.playerNotesInRange = [false, false, false, false];
    this.notes.forEachAlive(n => {
      if (n.inRange && n.mustPress) this.playerNotesInRange[n.direction] = true;
      if (!this.forceMissNextNote && !n.wasGoodHit && n.mustPress && n.strumTime < Conductor.songPosition + Scoring.PERFECT_SCORE_THRESHOLD && !n.autoplayIgnore) hit.push(n);
    });
    this.bfIdleCheck(false);
    for (const n of hit) this.goodNoteHit(n);
  }
  updateNote() {
    let created = false;
    const u = this.unspawnedNoteData;
    while (u.length > 0 && u[0].time - SPAWN_AHEAD <= Conductor.songPosition) { this.createNote(u.shift()); created = true; }
    if (created) { this.notes.members.sort((a, b) => b.strumTime - a.strumTime); this.noteSustains.members.sort((a, b) => b.strumTime - a.strumTime); }
    const pos = Conductor.songPosition, ds = Config.downscroll;
    this.notes.forEachAlive(n => {
      const strum = (n.mustPress ? this.playerStrums : this.enemyStrums).members[Math.abs(n.direction) | 0];
      const sp = this.scrollSpeed * (n.mustPress ? this._ssPlayer : this._ssOpp);
      n.y = ds ? strum.y + (pos - n.strumTime) * SCROLL_MULT * sp - n.yOffset : strum.y - (pos - n.strumTime) * SCROLL_MULT * sp + n.yOffset;
      n.x = strum.x + n.xOffset;
      n.updateCanHit(pos, this.songPlaybackSpeed);
      if (n.tooLate && !n.didTooLateAction) {
        this.noteMiss(n);
        if (n.sustain) { n.sustain.countSustain = n.countNoteFunction(n); n.sustain.breakComboOnDrop = n.breakComboFunction(n); this.dropSustain(n.sustain, false); }
        n.didTooLateAction = true;
      }
      let disappear = ds ? 770 : -50 - n.height;
      if (n.sustain) disappear += n.sustain.height * (ds ? 1 : -1);
      if ((ds ? n.y > disappear : n.y < disappear) && (n.didTooLateAction || n.wasGoodHit)) { if (n.sustain) this.sustainsToDestroy.push(n.sustain); n.exists = false; }
    });
    this.noteSustains.forEachAlive(s => {
      const strum = (s.mustPress ? this.playerStrums : this.enemyStrums).members[Math.abs(s.direction) | 0];
      const sp = this.scrollSpeed * (s.mustPress ? this._ssPlayer : this._ssOpp);
      const center = strum.y + strum.height / 2;
      if (ds) {
        s.y = center + (pos - s.strumTime) * SCROLL_MULT * sp - s.yOffset - s.height;
        s.clip = s.started ? [0, Math.max(0, center - s.y)] : null;
      } else {
        s.y = center - (pos - s.strumTime) * SCROLL_MULT * sp + s.yOffset;
        s.clip = s.started ? [Math.max(0, center - s.y), s.height] : null;
      }
      s.x = strum.x + strum.width / 2 - s.width / 2 + s.xOffset;
    });
  }
  opponentNoteCheck() {
    this.opponentNotesInRange = [false, false, false, false];
    this.notes.forEachAlive(n => {
      if (n.inRange && !n.mustPress) this.opponentNotesInRange[n.direction] = true;
      if (!n.mustPress && n.canBeHit && !n.wasGoodHit && !n.autoplayIgnore) {
        n.wasGoodHit = true;
        if (n.sustain) this.startSustain(n.sustain);
        this.enemyStrums.members[n.direction].animation.play('confirm', true);
        if (this.vocalType === 2) { if (this.canChangeVocalVolume) this.vocalsOther.volume = 1; }
        else if (this.vocalType === 1) { if (this.canChangeVocalVolume) this.vocals.volume = 1; }
        this.charFn(this.dad, 'noteHit', n);
        this.callScripts('noteHit', this.dad, n);
        this._safe('note hit', () => n.hitCallback(n, this.dad));
        n.exists = false;
      }
    });
  }
  sustainCheck(dt) {
    const sc = Conductor.getStepCrotchet();
    for (const s of this.activeSustains.slice()) {
      s.stepTimer += dt;
      if (s.mustPress) {
        if (s.stepTimer > sc) this.hitSustainStep(s);
        const endT = s.strumTime + s.length - SAFE_DROP_TIME * this.songPlaybackSpeed;
        if (Conductor.songPosition >= endT) {
          this.sustainsToDestroy.push(s); this.playerCovers.members[s.direction].end(true);
          this.hitSustainStep(s, true); if (s.countSustain) this.songStats.susCount++;
        } else if (!this.autoplay ? !this.hold[s.direction] : (s.autoplayIgnore || !this.allowPlayerInput)) {
          this.dropSustain(s); this.playerCovers.members[s.direction].end(false);
        }
      } else {
        if (s.stepTimer > sc) this.hitSustainStep(s);
        if (Conductor.songPosition >= s.strumTime + s.length) { this.sustainsToDestroy.push(s); this.enemyCovers.members[s.direction].end(false); this.hitSustainStep(s, true); }
      }
    }
    for (const s of this.sustainsToDestroy) { const i = this.activeSustains.indexOf(s); if (i >= 0) this.activeSustains.splice(i, 1); s.exists = false; }
    this.sustainsToDestroy = [];
  }
  startSustain(s) {
    s.started = true; this.activeSustains.push(s);
    const covers = s.mustPress ? this.playerCovers : this.enemyCovers, c = covers.members[s.direction];
    const want = s.holdCoverOverride == null ? NoteHoldCover.defaultSkin : s.holdCoverOverride;
    if (c.coverSkin !== want) { c.coverSkin = want; c.loadSkin(); }
    c.start();
  }
  hitSustainStep(s, finished = false) {
    s.stepTimer = 0;
    if (s.mustPress) {
      this.playerStrums.members[s.direction].animation.play('confirm', true);
      if (s.countSustain) {
        if (this.canChangeVocalVolume) this.vocals.volume = 1;
        let give = Math.trunc(Math.min(Math.max(0, s.maxScore - s.scoreGiven), s.scoringFunction(s) * Conductor.getStepCrotchet()));
        if (finished) give = Math.trunc(Math.max(0, s.maxScore - s.scoreGiven));
        this.songStats.score += give; s.scoreGiven += give;
        this.adjustHealthWithModifier(s.healingFunction(s) * Conductor.getStepCrotchet());
      }
      this.charFn(this.boyfriend, 'sustainHit', s); this.callScripts('sustainHit', this.boyfriend, s);
      this._safe('sustain hit', () => s.hitCallback(s, this.boyfriend));
    } else {
      this.enemyStrums.members[s.direction].animation.play('confirm', true);
      this.charFn(this.dad, 'sustainHit', s); this.callScripts('sustainHit', this.dad, s);
      this._safe('sustain hit', () => s.hitCallback(s, this.dad));
    }
  }
  dropSustain(s, destroy = true) {
    if (!this.songStarted) return;
    if (s.mustPress) {
      if (s.breakComboOnDrop) { this.comboBreak(); if (this.boyfriend.missSounds.length > 0) this.playMissSound(); if (this.canChangeVocalVolume) this.vocals.volume = 0; }
      const k = s.started ? 1 - Math.max(0, Conductor.songPosition - s.strumTime) / s.length : 1;
      this.songStats.score += Math.trunc(s.penaltyFunction(s) * (s.length / 1000) * k);
      this.adjustHealthWithModifier(s.damageFunction(s) * (s.length / 1000) * k);
      this.charFn(this.boyfriend, 'sustainMiss', s, s.breakComboOnDrop); this.callScripts('sustainMiss', this.boyfriend, s, s.breakComboOnDrop);
      this._safe('sustain miss', () => s.missCallback(s, this.boyfriend));
    } else {
      this.charFn(this.dad, 'sustainMiss', s, s.breakComboOnDrop); this.callScripts('sustainMiss', this.dad, s, s.breakComboOnDrop);
      this._safe('sustain miss', () => s.missCallback(s, this.dad));
    }
    if (destroy) this.sustainsToDestroy.push(s);
  }
  noteMiss(n) {
    if (!this.songStarted) return;
    const brk = n.breakComboFunction(n);
    if (n.mustPress) {
      if (brk) { this.comboBreak(); this.songStats.missCount++; if (this.boyfriend.missSounds.length > 0) this.playMissSound(); if (this.canChangeVocalVolume) this.vocals.volume = 0; }
      this.songStats.score += n.penaltyFunction(n);
      this.adjustHealthWithModifier(n.damageFunction(n));
      this.forceMissNextNote = false;
      this.charFn(this.boyfriend, 'noteMiss', n, brk); this.callScripts('noteMiss', this.boyfriend, n, brk);
      this._safe('note miss', () => n.missCallback(n, this.boyfriend));
    } else {
      this.charFn(this.dad, 'noteMiss', n, brk); this.callScripts('noteMiss', this.dad, n, brk);
      this._safe('note miss', () => n.missCallback(n, this.dad));
    }
  }
  noteMissWrongPress(dir = 1) {
    if (!this.songStarted) return;
    this.songStats.score += Scoring.WRONG_PRESS_PENALTY;
    if (this.boyfriend.missSounds.length > 0) this.playMissSound();
    this.defaultNoteMiss(dir, this.boyfriend);
    this.adjustHealthWithModifier(Scoring.WRONG_TAP_DAMAGE_AMOUNT);
    this.setBoyfriendInvuln(4 / 60);
    this.charFn(this.boyfriend, 'wrongPress', dir); this.callScripts('wrongPress', dir);
  }
  playMissSound() {
    if (this.missNoteSound) this.missNoteSound.stop();
    const m = this.boyfriend.missSounds;
    this.missNoteSound = FlxG.sound.play(Paths.sound(m[FlxG.random.int(0, m.length - 1)]), this.boyfriend.missSoundVolume);
  }
  badNoteCheck(dir = -1) {
    if ((Config.ghostTapType === 0 || this.canHit) && !this.invuln) {
      for (const d of [0, 2, 3, 1]) if (this.press[d] && (dir === -1 || dir === d)) { this.noteMissWrongPress(d); return; }
    }
  }
  setBoyfriendInvuln(t = 5 / 60) { if (t > this.invulnTime) { this.invulnTime = t; this.invuln = true; } }
  setCanMiss(t = 10 / 60) { if (t > this.missTime) { this.missTime = t; this.canHit = true; } }
  goodNoteHit(n) {
    if (n.wasGoodHit) return;
    this.combo++;
    n.timing = Math.abs(n.strumTime - Conductor.songPosition);
    n.rating = Scoring.rateNote(n.timing, n.hitRegion, this.songPlaybackSpeed);
    this.songStats.score += n.scoringFunction(n);
    this.popUpScore(n);
    if (this.gf.hasAnimation('combo' + this.combo)) this.gf.danceLockout = this.gf.playAnim('combo' + this.combo);
    if (this.combo > this.songStats.highestCombo) this.songStats.highestCombo = this.combo;
    this.adjustHealthWithModifier(n.healingFunction(n));
    this.playerStrums.members[n.direction].animation.play('confirm', true);
    n.wasGoodHit = true;
    if (n.countNoteFunction(n) && this.canChangeVocalVolume) this.vocals.volume = 1;
    if (n.sustain) { n.sustain.countSustain = n.countNoteFunction(n); n.sustain.breakComboOnDrop = n.breakComboFunction(n); this.startSustain(n.sustain); }
    this.charFn(this.boyfriend, 'noteHit', n); this.callScripts('noteHit', this.boyfriend, n);
    this._safe('note hit', () => n.hitCallback(n, this.boyfriend));
    n.exists = false;
  }
  popUpScore(n) {
    const c = n.countNoteFunction(n), s = this.songStats;
    switch (n.rating) {
      case 'sick': if (c) s.sickCount++; if (Config.noteSplashType >= 1 && Config.noteSplashType < 4) this.createNoteSplash(n); break;
      case 'good': if (c) s.goodCount++; break;
      case 'bad': if (c) s.badCount++; this.comboBreak(); break;
      case 'shit': if (c) s.shitCount++; this.comboBreak(); break;
    }
    this.ratingPopup(n.rating);
    if (this.combo >= this.minCombo) this.comboPopup(this.combo);
  }
  ratingPopup(r) { this.comboUI.ratingPopup(r); }
  comboPopup(c) { this.comboUI.comboPopup(c); }
  breakPopup() { this.comboUI.breakPopup(); }
  createNoteSplash(n) {
    const strum = (n.mustPress ? this.playerStrums : this.enemyStrums).members[n.direction];
    const m = strum.getMidpoint();
    const sp = new NoteSplash(m.x, m.y, n.direction, n.noteSplashOverride || this.splashSkin || 'Default');
    sp.cameras = [this.camHUD]; this.add(sp);
  }
  comboBreak() {
    if (this.combo > this.minCombo) this.breakPopup();
    if (this.combo > 0) this.songStats.comboBreakCount++;
    const gf = this.gf;
    if (gf.dropAnims.length > 0) { let d = 0; for (const v of gf.dropAnims) if (this.combo >= v) d = v; gf.danceLockout = gf.playAnim('drop' + d); }
    else if (this.combo > this.minCombo) gf.danceLockout = gf.playAnim('sad');
    this.combo = 0;
  }
  adjustHealthWithModifier(a) { this.health += a * (a > 0 ? Config.healthMultiplier : Config.healthDrainMultiplier); }
  // -------------------------------------------------------------- note functions
  static characterShouldPlayAnimation(note, ch) {
    const ov = ch.characterInfo.info.characterPropertyOverrides || {};
    const notShort = (ov.preventShortSing ?? true) ? !Utils.inRange(ch.lastSingTime, Conductor.songPosition, ov.shortSingTolerence ?? 20) : true;
    if (note instanceof Note) return notShort;
    const loop = (ov.loopAnimOnHold ?? false) ? ((ov.holdLoopWait ?? true) ? (!ch.isSinging || ch.timeInCurrentAnimation >= 3 / 24 || ch.curAnimFinished()) : true) : false;
    return loop && notShort;
  }
  defaultNoteHit(note, ch) {
    if (ch.canAutoAnim && FpsPlayState.characterShouldPlayAnimation(note, ch)) ch.singAnim(['singLEFT', 'singDOWN', 'singUP', 'singRIGHT'][note.direction], true);
    ch.holdTimer = 0;
    this.getExtraCamMovement(note);
  }
  defaultNoteMiss(note, ch) {
    const d = typeof note === 'number' ? note : note.direction;
    if (ch.canAutoAnim) ch.singAnim(['singLEFTmiss', 'singDOWNmiss', 'singUPmiss', 'singRIGHTmiss'][d], true);
  }
  defaultNoteScoring(n) { return Scoring.defaultScoreNote(n.timing); }
  defaultNoteHealing(n) { return { sick: Scoring.SICK_HEAL_AMOUNT, good: Scoring.GOOD_HEAL_AMOUNT, bad: Scoring.BAD_HEAL_AMOUNT, shit: Scoring.SHIT_HEAL_AMOUNT }[n.rating] ?? 0; }
  defaultSustainHit(s, ch) {
    if (ch.canAutoAnim && FpsPlayState.characterShouldPlayAnimation(s, ch)) ch.singAnim(['singLEFT', 'singDOWN', 'singUP', 'singRIGHT'][s.direction], true);
    ch.holdTimer = 0;
  }
  defaultSustainMiss(s, ch) { if (ch.canAutoAnim) ch.singAnim(['singLEFTmiss', 'singDOWNmiss', 'singUPmiss', 'singRIGHTmiss'][s.direction], true); }
  setNoteFunctions(n) {
    const t = NoteType.types.exists(n.typePrefix) ? NoteType.types.get(n.typePrefix) : null, sc = t ? t.scoring : {};
    const fnOr = (v, def, conv = x => x) => v != null ? (typeof v === 'function' ? v : () => conv(v)) : def;
    n.hitCallback = (t && t.noteHit) || ((a, b) => this.defaultNoteHit(a, b));
    n.missCallback = (t && t.noteMiss) || ((a, b) => this.defaultNoteMiss(a, b));
    n.scoringFunction = fnOr(sc.scoring, x => this.defaultNoteScoring(x), Math.trunc);
    n.healingFunction = fnOr(sc.healing, x => this.defaultNoteHealing(x));
    n.penaltyFunction = fnOr(sc.penalty, () => Scoring.MISS_PENALTY, Math.trunc);
    n.damageFunction = fnOr(sc.damage, () => Scoring.MISS_DAMAGE_AMOUNT);
    n.countNoteFunction = fnOr(sc.countHit, () => true);
    n.breakComboFunction = fnOr(sc.countMiss, () => true);
    n.autoplayIgnore = sc.autoplayIgnore ?? false;
  }
  setSustainFunctions(s) {
    const t = NoteType.types.exists(s.typePrefix) ? NoteType.types.get(s.typePrefix) : null, sc = t ? t.scoring : {};
    const fnOr = (v, def, conv = x => x) => v != null ? (typeof v === 'function' ? v : () => conv(v)) : def;
    s.hitCallback = (t && t.sustainHit) || ((a, b) => this.defaultSustainHit(a, b));
    s.missCallback = (t && t.sustainMiss) || ((a, b) => this.defaultSustainMiss(a, b));
    s.scoringFunction = fnOr(sc.sustainScoring, () => Scoring.HOLD_SCORE_PER_SECOND, Math.trunc);
    s.healingFunction = fnOr(sc.sustainHealing, () => Scoring.HOLD_HEAL_AMOUNT_PER_SECOND);
    s.penaltyFunction = fnOr(sc.sustainPenalty, () => Scoring.HOLD_DROP_PENALTY_PER_SECOND, Math.trunc);
    s.damageFunction = fnOr(sc.sustainDamage, () => Scoring.HOLD_DROP_DMAMGE_PER_SECOND);
    s.countSustain = true; s.breakComboOnDrop = true;
    s.autoplayIgnore = sc.autoplayIgnore ?? false;
  }
  // -------------------------------------------------------------- beats / events
  stepHit() {
    if (!this.songStarted) return;
    const p = this.player, drift = Math.abs(p.time - Conductor.songPosition);
    if (drift > 25 && p.playing) { /* SongPlayer tracks share one clock: nothing to resync */ }
    for (const c of [this.boyfriend, this.dad, this.gf]) c.step(this.curStep);
    this.notes.forEachAlive(n => n.step(this.curStep)); this.noteSustains.forEachAlive(s => s.step(this.curStep));
    this.callScripts('step', this.curStep);
  }
  beatHit() {
    if (!this.songStarted) return;
    const b = this.curBeat;
    if (this.camBopFrequency > 0 && (b - this.camBopOffset) % this.camBopFrequency === 0 && this.autoCamBop) this.uiBop();
    if (this.iconBopFrequency > 0 && (b - this.iconBopOffset) % this.iconBopFrequency === 0) {
      this.iconP1.bop(this.defaultIconBopScale, this.defaultIconBopTime, this.defaultIconBopEase, this.tweenManager);
      this.iconP2.bop(this.defaultIconBopScale, this.defaultIconBopTime, this.defaultIconBopEase, this.tweenManager);
    }
    const ok = c => c.curAnim.includes('sing') || c.idleSequence.includes(c.curAnim) || c.timeInCurrentAnimation > 1 / 24;
    const psi = c => (c.characterInfo.info.characterPropertyOverrides || {}).preventShortIdle ?? true;
    const gf = this.gf, dad = this.dad, bf = this.boyfriend;
    if (this.gfBopEvery > 0 && (b - this.gfBopOffset) % this.gfBopEvery === 0 && gf.canAutoAnim && ok(gf)) gf.dance();
    if (this.dadBopEvery > 0 && (b - this.dadBopOffset) % this.dadBopEvery === 0 && dad.canAutoAnim && dad.holdTimer === 0 && !dad.isSinging && (psi(dad) ? !this.anyOpponentNoteInRange : true) && ok(dad)) dad.dance();
    if (this.bfBopEvery > 0 && (b - this.bfBopOffset) % this.bfBopEvery === 0 && bf.canAutoAnim && !bf.isSinging && (psi(bf) ? !this.anyPlayerNoteInRange : true) && ok(bf)) bf.dance();
    for (const c of [bf, dad, gf]) c.beat(b);
    this.notes.forEachAlive(n => n.beat(b)); this.noteSustains.forEachAlive(s => s.beat(b));
    this.callScripts('beat', b);
  }
  executeEvent(tag) {
    const p = tag.split(';')[0];
    this._safe('event ' + tag, () => {
      if (Events.events.exists(p)) Events.events.get(p).eventFunction(tag);
      else if (this.stage.events.exists(p)) this.stage.events.get(p)(tag);
      else console.warn('[fps] unknown event', tag);
    });
  }
  preprocessEvent(tag) {
    const p = tag.split(';')[0];
    this._safe('preprocess ' + tag, () => {
      if (Events.events.exists(p) && Events.events.get(p).preprocessFunction) Events.events.get(p).preprocessFunction(tag);
      else if (this.stage.preprocessEvents.exists(p)) this.stage.preprocessEvents.get(p)(tag);
    });
  }
  // -------------------------------------------------------------- camera
  setBfOnTop() { if (this.bfOnTop) return; this.bfOnTop = true; this.characterLayer.remove(this.boyfriend); this.characterLayer.remove(this.dad); this.characterLayer.add(this.dad); this.characterLayer.add(this.boyfriend); }
  setOppOnTop() { if (!this.bfOnTop) return; this.bfOnTop = false; this.characterLayer.remove(this.boyfriend); this.characterLayer.remove(this.dad); this.characterLayer.add(this.boyfriend); this.characterLayer.add(this.dad); }
  getExtraCamMovement(n) { const a = this.camOffsetAmount, o = [[-a, 0], [0, a], [0, -a], [a, 0]][n.direction]; if (o) this.changeCamOffset(o[0], o[1]); }
  _focus(c, off, staticCam) {
    const s = this.stage;
    if (!s.useStaticStageCameras) { const m = c.getMidpoint(); return new Point(m.x + c.focusOffset.x + off.x, m.y + c.focusOffset.y + off.y); }
    return new Point(staticCam.x + off.x, staticCam.y + off.y);
  }
  getOpponentFocusPosition() { return this._focus(this.dad, this.stage.dadCameraOffset, this.stage.staticDadCamera); }
  getBfFocusPosition() { return this._focus(this.boyfriend, this.stage.bfCameraOffset, this.stage.staticBfCamera); }
  getGfFocusPosition() { return this._focus(this.gf, this.stage.gfCameraOffset, this.stage.staticGfCamera); }
  camFocusOpponent(x = 0, y = 0, t = null, e = null) { const p = this.getOpponentFocusPosition(); this.camMove(p.x + (x ?? 0), p.y + (y ?? 0), t ?? this.defaultCameraTime, e ?? this.defaultCameraEase, 'dad'); this.changeCamOffset(0, 0); }
  camFocusBF(x = 0, y = 0, t = null, e = null) { const p = this.getBfFocusPosition(); this.camMove(p.x + (x ?? 0), p.y + (y ?? 0), t ?? this.defaultCameraTime, e ?? this.defaultCameraEase, 'bf'); this.changeCamOffset(0, 0); }
  camFocusGF(x = 0, y = 0, t = null, e = null) { const p = this.getGfFocusPosition(); this.camMove(p.x + (x ?? 0), p.y + (y ?? 0), t ?? this.defaultCameraTime, e ?? this.defaultCameraEase, 'gf'); this.changeCamOffset(0, 0); }
  camMove(x, y, t, e = null, focus = '', done = null) {
    t /= this.songPlaybackSpeed;
    if (this.camTween) this.camTween.cancel();
    if (t > 0) this.camTween = this.tweenManager.tween(this.camFollow, { x, y }, t, { ease: e, onComplete: done });
    else this.camFollow.set(x, y);
    this.camFocus = focus;
  }
  camChangeZoom(z, t, e = null, done = null) {
    t /= this.songPlaybackSpeed; if (this.camZoomTween) this.camZoomTween.cancel();
    if (t > 0) this.camZoomTween = this.tweenManager.tween(this, { defaultCamZoom: z }, t, { ease: e, onComplete: done }); else this.defaultCamZoom = z;
  }
  camChangeZoomAdjust(z, t, e = null, done = null) {
    t /= this.songPlaybackSpeed; if (this.camZoomAdjustTween) this.camZoomAdjustTween.cancel();
    if (t > 0) this.camZoomAdjustTween = this.tweenManager.tween(this, { camGameZoomAdjust: z }, t, { ease: e, onComplete: done }); else this.camGameZoomAdjust = z;
  }
  uiChangeZoom(z, t, e = null, done = null) {
    t /= this.songPlaybackSpeed; if (this.uiZoomTween) this.uiZoomTween.cancel();
    if (t > 0) this.uiZoomTween = this.tweenManager.tween(this.camHUD, { zoom: z }, t, { ease: e, onComplete: done }); else this.camHUD.zoom = z;
  }
  uiBop(cz = 0.0175, uz = 0.03, t = 0.8, e = null) {
    if (Config.camBopAmount === 2) return;
    if (Config.camBopAmount === 1) { cz /= 2; uz /= 2; }
    cz *= this.camBopIntensity; uz *= this.camBopIntensity; e = e || getEase('quintOut');
    if (this.autoZoom) { if (this.camZoomAdjustTween) this.camZoomAdjustTween.cancel(); this.camGameZoomAdjust = cz; this.camChangeZoomAdjust(0, t, e); }
    if (this.autoUi) { if (this.uiZoomTween) this.uiZoomTween.cancel(); this.camHUD.zoom = 1 + uz; this.uiChangeZoom(1, t, e); }
  }
  changeCamOffset(x, y, t = null, e = null) {
    if (!Config.extraCamMovement) return;
    t = (t ?? this.defaultCameraOffsetTime) / this.songPlaybackSpeed; e = e ?? this.defaultCameraOffsetEase;
    if (this.offsetTween) this.offsetTween.cancel();
    if (t > 0) this.offsetTween = this.tweenManager.tween(this.camFollowOffset, { x, y }, t, { ease: e }); else this.camFollowOffset.set(x, y);
  }
  startCamShake(intensity, period = 1 / 24, ease = null, notFirst = false) {
    ease = ease || getEase('linear'); if (period < 1 / 60) period = 1 / 60;
    if (this.shakeTween) this.shakeTween.cancel();
    if (!notFirst && this.shakeReturnTween) this.shakeReturnTween.cancel();
    this.shakeTween = this.tweenManager.tween(this.camFollowShake, { x: FlxG.random.float(-1, 1) * intensity * 1280, y: FlxG.random.float(-1, 1) * intensity * 720 }, period, { ease, onComplete: () => this.startCamShake(intensity, period, ease, true) });
  }
  endCamShake(time = 1 / 24, ease = null, delay = 0) {
    ease = ease || getEase('linear'); if (time < 1 / 60) time = 1 / 60;
    if (this.shakeReturnTween) this.shakeReturnTween.cancel();
    this.shakeReturnTween = this.tweenManager.tween(this.camFollowShake, { x: 0, y: 0 }, time, { ease, startDelay: delay, onStart: () => { if (this.shakeTween) this.shakeTween.cancel(); } });
  }
  camShake(intensity, period = 1 / 24, time = 1, returnTime = null, ease = null) { this.startCamShake(intensity, period, ease); this.endCamShake(returnTime ?? period, ease, time); }
  playSound(snd, vol = 1, loop = false) { const s = FlxG.sound.play(snd, vol, loop); this.managedSounds.push(s); return s; }
  waitTimer(t, f) { return this.timerManager.start(t, () => f()); }
  loopTimer(t, f, loops) { return this.timerManager.start(t, tm => f(tm.count), loops); }
  // -------------------------------------------------------------- song end / death
  stopMusic() { if (this.player) this.player.stop(); Conductor.countBeats = false; }
  endSongCutsceneCheck() {
    this.stopMusic();
    for (const c of [this.boyfriend, this.dad, this.gf]) this.charFn(c, 'songEnd');
    this.callScripts('songEnd');
    if (this.endCutscene != null) { this.add(this.endCutscene); this.inCutscene = true; this.inEndingCutscene = true; this._safe('end cutscene', () => this.endCutscene.start()); }
    else this.endSong();
    this.canPause = false;
  }
  endSong() {
    if (this.songEnded) return;
    this.stopMusic(); this.inEndingCutscene = false; this.songEnded = true;
    this.callScripts('exit');
    this.game.songFinished(this);
  }
  returnToMenu() { this.callScripts('exit'); this.game.exitToMenu(); }
  gameOver(character = null) {
    if (character == null) character = this.deathCharacterOverride ?? this.boyfriend.deathCharacter;
    this.paused = true;
    this.stopMusic();
    this.sub = new GameOverSub(this, character);
  }
  openPause() { this.paused = true; this.player.pause(); this.callScripts('pause'); this.sub = new PauseSub(this); }
  closePause() {
    this.sub = null; this.paused = false;
    if (this.songStarted) this.player.resume();
    this.setBoyfriendInvuln(1 / 60);
  }
  // -------------------------------------------------------------- drawing
  render(r) {
    const hudA = this.camHUD.alpha;
    this.camHUD.alpha = hudA * this.hudShader.alpha;
    if (this.sub && this.sub.hidesGame) r.render(this.sub.root, [this.sub.cam], this.sub.cam);
    else if (this.sub) { const all = new Group(); all.members = [this.root, this.sub.root]; r.render(all, [...this.cameras, this.sub.cam], this.camGame); }
    else r.render(this.root, this.cameras, this.camGame);
    this.camHUD.alpha = hudA;
  }
  destroy() {
    this.stopMusic(); this.tweenManager.clear(); this.timerManager.clear();
    if (this.sub && this.sub.destroy) this.sub.destroy();
    for (const s of this.managedSounds) if (s && s.stop) s.stop();
    Conductor.onStep = Conductor.onBeat = null;
    if (fps.ps === this) fps.ps = null;
    const stopVideos = g => { for (const m of g.members || []) { if (m && m.video && m.stop) m.stop(); if (m && m.members) stopVideos(m); } };
    if (this.root) stopVideos(this.root);
  }
}

// ---------------------------------------------------------------- substates
class PauseSub {
  constructor(ps) {
    this.ps = ps; this.blocks = true; this.cam = new Camera('pause'); this.root = new Group(); this.root.cameras = [this.cam];
    const bg = new FlxSprite().makeGraphic(W, H, 0xFF000000); bg.alpha = 0.6; this.root.add(bg);
    this.items = ['Resume', 'Restart Song', 'Exit to menu']; this.sel = 0; this.texts = [];
    this.items.forEach((t, i) => { const x = new FlxText(80, 260 + i * 80, 0, t, 56); x.setBorderStyle('outline', 0x000000, 3); this.texts.push(x); this.root.add(x); });
    const song = new FlxText(0, 20, W - 20, `${ps.metadata.name} (${(ps.entry.diffs[ps.diffIndex] || '').toUpperCase()})`, 32); song.alignment = 'right'; song._layout(); this.root.add(song);
    const pm = Paths.music(ps.metadata.pauseMusic || 'pause/breakfast');
    this.music = FlxG.sound.play(pm, 0.4, true);
    this.refresh();
  }
  refresh() { this.texts.forEach((t, i) => { t.alpha = i === this.sel ? 1 : 0.6; t.x = i === this.sel ? 110 : 80; }); }
  update() {
    if (Binds.justPressed('menuUp')) { this.sel = (this.sel + this.items.length - 1) % this.items.length; this.refresh(); FlxG.sound.play(Paths.sound('scrollMenu'), 0.4); }
    if (Binds.justPressed('menuDown')) { this.sel = (this.sel + 1) % this.items.length; this.refresh(); FlxG.sound.play(Paths.sound('scrollMenu'), 0.4); }
    if (Binds.justPressed('menuAccept')) {
      this.destroy();
      if (this.sel === 0) this.ps.closePause();
      else if (this.sel === 1) { replayStartCutscene = false; this.ps.game.restartPlay(); }
      else this.ps.returnToMenu();
    } else if (Binds.justPressed('menuBack')) { this.destroy(); this.ps.closePause(); }
  }
  destroy() { if (this.music) { this.music.stop(); this.music = null; } }
}
// GameOverSubState.hx
class GameOverSub {
  constructor(ps, character) {
    this.ps = ps; this.blocks = true; this.hidesGame = true;
    this.cam = new Camera('gameover'); this.cam.bgColor = '#000'; this.cam.zoom = ps.camGame.zoom;
    this.root = new Group(); this.root.cameras = [this.cam];
    Conductor.songPosition = 0;
    this.camFollow = { x: ps.camFollowFinal.x, y: ps.camFollowFinal.y };
    this.cam.follow(this.camFollow, 1); this.cam.focusOn(this.camFollow);
    this.tweens = new TweenManager(); this.timers = new TimerManager();
    hctx.tweens = this.tweens; hctx.timers = this.timers;
    const bf = this.bf = new Character(ps.boyfriend.x, ps.boyfriend.y, character, true);
    ps.charFn(bf, 'deathCreate');
    this.root.add(bf);
    ps.charFn(bf, 'deathAdd');
    bf.repositionDeath();
    bf.playAnim('firstDeath', true);
    this.timers.start(bf.deathDelay, () => { const m = bf.getMidpoint(); this.tweens.tween(this.camFollow, { x: m.x + bf.deathOffset.x, y: m.y + bf.deathOffset.y }, 3, { ease: getEase('expoOut') }); });
    if (bf.deathSound != null) FlxG.sound.play(Paths.sound(bf.deathSound));
    this.isEnding = false; this.music = null;
  }
  update(dt) {
    const bf = this.bf;
    if (Binds.justPressed('menuAccept') && !this.isEnding) this.end();
    if (Binds.justPressed('menuBack') && !this.isEnding) {
      this.isEnding = true; if (this.music) this.music.stop();
      FlxG.sound.play(Paths.sound('cancelMenu'));
      this.ps.returnToMenu(); return;
    }
    if (bf.curAnim === 'firstDeath' && bf.curAnimFinished() && !this.isEnding) {
      bf.playAnim('deathLoop');
      if (bf.deathSong != null) this.music = FlxG.sound.play(Paths.music(bf.deathSong), 1, true);
    }
    this.tweens.update(dt); this.timers.update(dt);
    this.root.update(dt); this.cam.update(dt);
  }
  end() {
    this.isEnding = true; const bf = this.bf;
    bf.playAnim('deathConfirm', true);
    if (this.music) this.music.stop();
    const endSnd = bf.deathSongEnd != null ? FlxG.sound.play(Paths.music(bf.deathSongEnd)) : null;
    this.timers.start(0.6, () => this.cam.fade(0x000000, 1, false, () => { if (endSnd) endSnd.stop(); replayStartCutscene = false; this.ps.game.restartPlay(); }));
  }
  destroy() { if (this.music) this.music.stop(); }
}
