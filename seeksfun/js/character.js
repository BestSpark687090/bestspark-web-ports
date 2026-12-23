// Characters: loads Psych Engine or V-Slice character JSON into one Flixel-like sprite.
import { Sprite, loadSparrow, gridFrames, Frame } from './gfx.js';
import { loadJSON, loadImage } from './util.js';

export const SING = ['singLEFT', 'singDOWN', 'singUP', 'singRIGHT'];

export class Character extends Sprite {
  constructor(name, isPlayer, format) {
    super(0, 0);
    this.curCharacter = name; this.isPlayer = isPlayer; this.format = format; // 'psych' | 'vslice'
    this.animOffsets = {};
    this.holdTimer = 0; this.singDuration = 4; this.danceEvery = 1; this.idleSuffix = '';
    this.danceIdle = false; this.danced = false; this.specialAnim = false; this.stunned = false;
    this.positionArray = [0, 0]; this.cameraPosition = [0, 0]; this.healthIcon = 'face';
    this.healthColorArray = [161, 161, 161]; this.imageFile = ''; this.hasMissAnimations = false;
    this.skipDance = false; this.animLock = false; this.debugMode = false;
    this.globalOffsets = [0, 0]; this.vsCam = [0, 0]; this.isPixel = false;
    this.offsetScaled = false;
    this.cameraFocusPoint = { x: 0, y: 0 };
    this._baseOffX = 0; this._baseOffY = 0;
    this.hooks = null; // per-character script (V-Slice)
    this.data = null;
  }

  static async load(mod, name, isPlayer, format, paths) {
    const c = new Character(name, isPlayer, format);
    try {
      if (format === 'psych') await c.loadPsych(mod, name, paths);
      else await c.loadVSlice(mod, name, paths);
    } catch (e) {
      console.warn('character load failed', name, e);
      if (format === 'psych' && name !== 'bf') { try { c.curCharacter = 'bf'; await c.loadPsych(mod, 'bf', paths); } catch (e2) { } }
    }
    return c;
  }

  async _atlas(mod, paths, assetPath) {
    const img = paths.imageUrl(assetPath);
    const xml = paths.xmlUrl(assetPath);
    if (img && xml) return loadSparrow(img, xml);
    if (img) { const im = await loadImage(img); return [new Frame(im, 'main', 0, 0, im.width, im.height)]; }
    console.warn('missing atlas', assetPath);
    return [];
  }

  async loadPsych(mod, name, paths) {
    let url = paths.charUrl(name);
    if (!url) { console.warn('no character json', name); url = paths.charUrl('bf'); }
    const d = await loadJSON(url);
    this.data = d;
    this.imageFile = d.image;
    // multi-atlas support (comma separated) like Psych 0.7
    const imgs = String(d.image).split(',').map(s => s.trim()).filter(Boolean);
    let frames = [];
    for (const i of imgs) frames = frames.concat(await this._atlas(mod, paths, i));
    this.setFrames(frames);
    const scale = d.scale ?? 1;
    this.jsonScale = scale;
    this.positionArray = d.position || [0, 0];
    this.cameraPosition = d.camera_position || [0, 0];
    this.healthIcon = d.healthicon || 'face';
    this.healthColorArray = d.healthbar_colors || [161, 161, 161];
    this.singDuration = d.sing_duration ?? 4;
    this.originalFlipX = !!d.flip_x;
    this.flipX = (!!d.flip_x) !== this.isPlayer;
    this.antialiasing = !d.no_antialiasing;
    for (const a of d.animations || []) {
      const ok = (a.indices && a.indices.length)
        ? this.animation.addByIndices(a.anim, a.name, a.indices, '', a.fps ?? 24, !!a.loop)
        : this.animation.addByPrefix(a.anim, a.name, a.fps ?? 24, !!a.loop);
      if (ok) this.animOffsets[a.anim] = a.offsets || [0, 0];
    }
    if (scale !== 1) { this.setGraphicSize(Math.floor(this.frameWidth * scale)); }
    this.updateHitbox();
    this.hasMissAnimations = this.animation.exists('singLEFTmiss') || this.animation.exists('singDOWNmiss');
    this.recalcDanceIdle();
    this.dance();
    this.animation.update(0);
    if (this.isPlayer === false && name.startsWith('bf') && false) this.flipX = !this.flipX;
  }

  async loadVSlice(mod, name, paths) {
    const url = paths.charUrl(name);
    const d = await loadJSON(url);
    this.data = d;
    this.imageFile = d.assetPath;
    if (/animateatlas/i.test(d.renderType || '')) return this.loadVSliceAtlas(mod, name, d);
    const atlases = new Map();
    const getAtlas = async p => { if (!atlases.has(p)) atlases.set(p, await this._atlas(mod, paths, p)); return atlases.get(p); };
    const main = await getAtlas(d.assetPath);
    let all = main.slice();
    for (const a of d.animations || []) if (a.assetPath && a.assetPath !== d.assetPath) {
      const f = await getAtlas(a.assetPath);
      all = all.concat(f.filter(x => !all.includes(x)));
    }
    this.setFrames(all);
    for (const a of d.animations || []) {
      const pool = a.assetPath ? atlases.get(a.assetPath) : main;
      const idx = a.frameIndices && a.frameIndices.length ? a.frameIndices : (a.indices && a.indices.length ? a.indices : null);
      const ok = idx ? this.animation.addByIndices(a.name, a.prefix, idx, '', a.frameRate ?? 24, !!a.looped, pool)
        : this.animation.addByPrefix(a.name, a.prefix, a.frameRate ?? 24, !!a.looped, !!a.flipX, !!a.flipY, pool);
      if (ok) this.animOffsets[a.name] = a.offsets || [0, 0];
    }
    this._applyVSliceData(name, d);
  }
  _applyVSliceData(name, d) {
    const scale = d.scale ?? 1;
    this.jsonScale = scale;
    this.scale.x = this.scale.y = scale;
    this.offsetScaled = true;
    this.globalOffsets = d.offsets || [0, 0];
    this.vsCam = d.cameraOffsets || [0, 0];
    this.singDuration = d.singTime ?? 8;
    this.danceEvery = d.danceEvery ?? 1;
    this.isPixel = !!d.isPixel;
    this.antialiasing = !d.isPixel;
    this.originalFlipX = !!d.flipX;
    // V-Slice: Stage.addCharacter flips the player character
    this.flipX = this.isPlayer ? !d.flipX : !!d.flipX;
    const hi = d.healthIcon || {};
    this.healthIcon = hi.id || name;
    this.healthIconData = hi;
    this.healthColorArray = [161, 161, 161];
    this.hasMissAnimations = this.animation.exists('singLEFTmiss');
    this.recalcDanceIdle();
    this.dance(true);
    this.animation.update(0);
    this.updateHitbox();
    this.applyOffsets(this.animation.name);
  }

  // V-Slice animateatlas / multianimateatlas: one Adobe Animate atlas per assetPath, drawn with this sprite's transform
  async loadVSliceAtlas(mod, name, d) {
    const { AtlasData, AtlasSprite } = await import('./fps/atlas.js');
    const dir = p => { const k = String(p).replace(/^[a-z]+:/, ''); return f => mod.url(`shared/images/${k}/${f}`) || mod.url(`images/${k}/${f}`); };
    const keys = [...new Set([d.assetPath, ...(d.animations || []).map(a => a.assetPath).filter(Boolean)])];
    const sprites = new Map();
    await Promise.all(keys.map(async k => { try { sprites.set(k, new AtlasSprite(0, 0, await AtlasData.load(dir(k)))); } catch (e) { console.warn('atlas load failed', k, e); } }));
    const main = sprites.get(d.assetPath);
    if (!main) throw new Error('no atlas for ' + name);
    const byAnim = {};
    for (const a of d.animations || []) {
      const s = sprites.get(a.assetPath || d.assetPath); if (!s || !s.atlas) continue;
      const fps = a.frameRate ?? 24, loop = !!a.looped, idx = a.frameIndices && a.frameIndices.length ? a.frameIndices : null;
      if (idx) s.addAnimationFromLabelIndices(a.name, a.prefix, idx, fps, loop);
      else if (s.atlas.labelFrames(a.prefix).length) s.addAnimationByLabel(a.name, a.prefix, fps, loop);
      else s.addAnimationBySymbol(a.name, a.prefix, fps, loop);
      if (s.animInfoMap.has(a.name)) { byAnim[a.name] = s; this.animOffsets[a.name] = a.offsets || [0, 0]; }
      else console.warn('atlas anim missing', name, a.name, a.prefix);
    }
    this.atlasSprites = sprites; this.atlasCur = main;
    const self = this;
    let curName = '';
    this.animation = {
      exists: n => !!byAnim[n],
      play(n, force = false, rev = false, frame = 0) { const s = byAnim[n]; if (!s) return; self.atlasCur = s; curName = n; s.playAnim(n, force, rev, frame); },
      get name() { return curName; },
      get finished() { return self.atlasCur.finishedAnim; },
      get cur() { return self.atlasCur.cur; },
      get curAnim() { return curName ? { name: curName, get finished() { return self.atlasCur.finishedAnim; } } : null; },
      update(dt) { self.atlasCur.update(dt); },
      addByPrefix() { return false; }, addByIndices() { return false; }, getNameList: () => Object.keys(byAnim),
      pause() { self.atlasCur.pause(); }, resume() { self.atlasCur.resume(); },
    };
    const b = main.atlas.bounds;
    this.frame = { solid: false, fw: b.width, fh: b.height, offX: 0, offY: 0, atlas: true };
    this.frameWidth = b.width; this.frameHeight = b.height;
    this._applyVSliceData(name, d);
  }
  draw(ctx, cam, pa = 1) {
    const s = this.atlasCur;
    if (!s) return super.draw(ctx, cam, pa);
    if (!this.visible) return;
    s.x = this.x; s.y = this.y; s._offset = this._offset; s._scale = this._scale; s._origin = this._origin; s._scrollFactor = this._scrollFactor;
    s.angle = this.angle; s.alpha = this.alpha; s.flipX = this.flipX; s.flipY = this.flipY; s.color = this.color;
    s.antialiasing = this.antialiasing; s.blend = this.blend; s.shaderFx = this.shaderFx; s.visible = true;
    s.draw(ctx, cam, pa);
  }

  recalcDanceIdle() {
    this.danceIdle = this.animation.exists('danceLeft' + this.idleSuffix) && this.animation.exists('danceRight' + this.idleSuffix);
  }

  applyOffsets(name) {
    const o = this.animOffsets[name] || [0, 0];
    if (this.offsetScaled) {
      this.offset.x = (o[0] - this.globalOffsets[0]) * this.scale.x + this._baseOffX;
      this.offset.y = (o[1] - this.globalOffsets[1]) * this.scale.y + this._baseOffY;
    } else { this.offset.x = o[0]; this.offset.y = o[1]; }
  }
  updateHitbox() {
    super.updateHitbox();
    this._baseOffX = this.offset.x; this._baseOffY = this.offset.y;
  }

  getAnimationName() { return this.animation.name || ''; }
  hasAnimation(n) { return this.animation.exists(n); }
  isAnimationFinished() { return this.animation.finished; }

  playAnim(name, force = false, reversed = false, frame = 0) {
    this.specialAnim = false;
    if (!this.animation.exists(name)) {
      // fall back like V-Slice: strip suffix
      const base = name.replace(/-[^-]*$/, '');
      if (base !== name && this.animation.exists(base)) name = base; else return false;
    }
    this.animation.play(name, force, reversed, frame);
    this.applyOffsets(name);
    if (this.hooks && this.hooks.onPlayAnim) this.hooks.onPlayAnim(this, name);
    if (this.curCharacter.startsWith('gf') || this.danceIdle) {
      if (name === 'singLEFT') this.danced = true;
      else if (name === 'singRIGHT') this.danced = false;
      if (name === 'singUP' || name === 'singDOWN') this.danced = !this.danced;
    }
    return true;
  }

  dance(force = false) {
    if (this.debugMode || this.skipDance || this.specialAnim || this.animLock) return;
    if (this.danceIdle) {
      this.danced = !this.danced;
      this.playAnim((this.danced ? 'danceRight' : 'danceLeft') + this.idleSuffix, force);
    } else if (this.animation.exists('idle' + this.idleSuffix)) {
      this.playAnim('idle' + this.idleSuffix, force);
    } else if (this.idleSuffix && this.animation.exists('idle')) {
      this.playAnim('idle', force);
    }
  }

  sing(dir, suffix = '', miss = false) {
    let n = SING[dir] + (miss ? 'miss' : '') + suffix;
    if (!this.animation.exists(n)) n = SING[dir] + (miss ? 'miss' : '');
    if (!this.animation.exists(n)) n = SING[dir];
    this.playAnim(n, true);
    this.holdTimer = 0;
  }

  update(dt, stepCrochet = 100) {
    super.update(dt);
    const name = this.getAnimationName();
    // report a finished animation before anything replaces it (scripts unlock singing on 'shrink' finishing)
    if (this.hooks && this.hooks.onAnimFinished && this.animation.finished && this._lastFinished !== this.animation.cur) {
      this._lastFinished = this.animation.cur; this.hooks.onAnimFinished(this, name);
    }
    if (this.specialAnim && this.animation.finished) { this.specialAnim = false; this.dance(); }
    if (name.startsWith('sing')) this.holdTimer += dt;
    if (!this.isPlayer || this.format === 'vslice') {
      const limit = stepCrochet * (this.format === 'psych' ? 0.0011 : 0.001) * this.singDuration;
      if (!this.isPlayer && this.holdTimer >= limit) { this.dance(); this.holdTimer = 0; }
    }
    if (this.animation.finished && this.animation.exists(name + '-loop')) this.playAnim(name + '-loop');
  }

  // Psych: midpoint based on the hitbox computed at load time
  getMidpoint() { return { x: this.x + this.width * 0.5, y: this.y + this.height * 0.5 }; }
}
