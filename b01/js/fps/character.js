// Character.hx: a group holding one sheet sprite or one texture-atlas sprite, driven by a
// scripted CharacterInfoBase class (data/characters/*.hxc).
import { Point, Group } from '../gfx.js';
import { FlxSprite } from '../hx.js';
import { AtlasSprite } from './atlas.js';
import { fps, Conductor, Paths, mapKeys, newMap } from './runtime.js';

const LOOP_ANIM_ON_HOLD = false, HOLD_LOOP_WAIT = true, USE_IDLE_END = false, PREVENT_SHORT_IDLE = true, PREVENT_SHORT_SING = true, SHORT_SING_TOLERENCE = 20;

export class Character extends Group {
  constructor(x = 0, y = 0, character = 'Bf', isPlayer = false, isGirlfriend = false, debug = false) {
    super(0, 0);
    this.debugMode = debug; this.noLogic = false;
    this.animOffsets = newMap(); this.originalAnimOffsets = newMap(); this.animLoopPoints = new Map();
    this._cx = x; this._cy = y;
    this.isPlayer = isPlayer; this.isGirlfriend = isGirlfriend;
    this.curCharacter = 'bf'; this.charClass = 'characters.Bf';
    this.holdTimer = 0; this.stepsUntilRelease = 4; this.isSinging = false; this.timeInCurrentAnimation = 0; this.lastSingTime = -5000;
    this.canAutoAnim = true; this.danceLockout = false; this.animSet = '';
    this.deathCharacter = 'bf'; this.iconName = 'face'; this.characterColor = null;
    this.missSounds = ['missnote1', 'missnote2', 'missnote3']; this.missSoundVolume = 0.4;
    this.curAnim = ''; this.idleSequence = ['idle']; this.idleSequenceIndex = 0;
    this.deathDelay = 0.5; this.worldPopupOffset = new Point();
    this.curOffset = new Point();
    this.deathSound = 'gameOver/fnf_loss_sfx'; this.deathSong = 'gameOver/gameOver'; this.deathSongEnd = 'gameOver/gameOverEnd';
    this.listeners = { dance: [], sing: [], playAnim: [] };
    this.active = true;
    this.createCharacterFromInfo(character);
    if (!this.isFacingDefaultDirection && !debug) { this.setFlipX(true); this.swapLeftAndRightAnimations(); }
    this.changeOffsets();
    if (!this.isAtlas) {
      this.character.animation.onFinish = n => this.animationEnd(n);
      const ctl = this.character.animation, apply = ctl._apply.bind(ctl);
      ctl._apply = () => { apply(); if (ctl.cur) this.frameUpdate(ctl.cur.name, ctl.cur.frame); };
    } else {
      this.atlasCharacter.animationEndCallback = n => this.animationEnd(n);
      this.atlasCharacter.frameCallback = (n, f) => this.frameUpdate(n, f);
    }
    if (this.characterColor == null) this.characterColor = isPlayer ? 0xFF66FF33 : 0xFFFF0000;
    this.dropAnims = this.findCountAnimations('drop');
  }
  // FlxSpriteGroup position: moving the group re-places the sprite with its animation offset
  get x() { return this._cx; } set x(v) { this._cx = v; this.updateCharacterPostion(); }
  get y() { return this._cy; } set y(v) { this._cy = v; this.updateCharacterPostion(); }
  setPosition(x = 0, y = 0) { this._cx = x; this._cy = y; this.updateCharacterPostion(); }
  get sprite() { return this.character || this.atlasCharacter; }
  get scrollFactor() { return this.sprite.scrollFactor; } set scrollFactor(v) { this.sprite.scrollFactor = v; }
  get color() { return this.sprite.color; } set color(v) { this.sprite.color = v & 0xFFFFFF; }
  get scale() { return this.sprite.scale; }
  get antialiasing() { return this.sprite.antialiasing; } set antialiasing(v) { if (this.sprite) this.sprite.antialiasing = v; }
  get width() { return this.getWidth(); } get height() { return this.getHeight(); }
  get isAtlas() { const t = this.characterInfo.info.frameLoadType; return t === 'atlas' || t === 'multiAtlas'; }
  get isFacingDefaultDirection() { const f = this.characterInfo.info.facesLeft; return !(f && !this.isPlayer) && !(!f && this.isPlayer); }
  get shader() { return null; } set shader(v) { }
  get blend() { return this.sprite.blend; } set blend(v) { this.sprite.blend = v; }

  createCharacterFromInfo(name) {
    const S = fps.scripts;
    let cls = 'characters.Bf';
    if (S.has('characters.' + name)) cls = 'characters.' + name;
    else if (S.has(name)) cls = name;
    this.characterInfo = S.init(cls);
    this.charClass = cls;
    const ci = this.characterInfo, info = ci.info;
    ci.characterReference = this;
    this.curCharacter = info.name !== '' ? info.name : String(name).toLowerCase();
    this.iconName = info.iconName; this.deathCharacter = info.deathCharacter; this.characterColor = info.healthColor;
    this.idleSequence = info.idleSequence; this.focusOffset = info.focusOffset; this.deathOffset = info.deathOffset;
    if (this.isPlayer) this.focusOffset.x *= -1;
    if (!info.animChains) info.animChains = newMap();
    const t = info.frameLoadType;
    if (t === 'atlas' || t === 'multiAtlas') {
      const key = t === 'atlas' ? info.spritePath : info.spritePaths[0];
      this.atlasCharacter = new AtlasSprite(0, 0, fps.assets.atlas(key));
      this.atlasCharacter.useRenderTexture = true;
    } else {
      this.character = new FlxSprite();
      if (t && t.load) this.character.loadGraphic(Paths.image(info.spritePath), true, t.load[0], t.load[1]);
      else if (t === 'multiSparrow') this.character.frames = Paths.getMultipleSparrowAtlas(info.spritePaths);
      else this.character.frames = Paths.getSparrowAtlas(info.spritePath);
    }
    for (const a of info.anims) {
      const d = a.data, lp = d.loop || { looped: true, loopPoint: 0 };
      const A = this.atlasCharacter;
      switch (a.type) {
        case 'frames': if (A) continue; this.character.animation.addByFrameIndices(a.name, d.frames, d.framerate, false); if (d.flipX || d.flipY) Object.assign(this.character.animation.anims[a.name] || {}, { flipX: d.flipX, flipY: d.flipY }); break;
        case 'prefix': if (A) continue; this.character.animation.addByPrefix(a.name, d.prefix, d.framerate, false, d.flipX, d.flipY); break;
        case 'indices': if (A) continue; this.character.animation.addByIndices(a.name, d.prefix, d.frames, d.postfix || '', d.framerate, false); break;
        case 'label': if (!A) continue; A.addAnimationByLabel(a.name, d.prefix, d.framerate, lp.looped, lp.loopPoint); break;
        case 'start': if (!A) continue; A.addAnimationByFrame(a.name, d.frames[0], d.frames[1], d.framerate, lp.looped, lp.loopPoint); break;
        case 'startAtLabel': if (!A) continue; A.addAnimationStartingAtLabel(a.name, d.prefix, d.frames[0], d.framerate, lp.looped, lp.loopPoint); break;
        case 'symbol': if (!A) continue; A.addAnimationBySymbol(a.name, d.prefix, d.framerate, lp.looped, lp.loopPoint); break;
        case 'labelOffset': if (!A) continue; A.addAnimationOffsetFromLabel(a.name, d.prefix, d.frames[1], d.frames[0], d.framerate, lp.looped, lp.loopPoint); break;
        case 'labelIndices': if (!A) continue; A.addAnimationFromLabelIndices(a.name, d.prefix, d.frames, d.framerate, lp.looped, lp.loopPoint); break;
      }
      if (!A && lp.looped) {
        const def = this.character.animation.anims[a.name];
        if (def) this.animLoopPoints.set(a.name, lp.loopPoint < 0 ? def.frames.length + lp.loopPoint : lp.loopPoint);
      }
      this.addOffset(a.name, d.offset ? d.offset[0] : 0, d.offset ? d.offset[1] : 0, true);
    }
    if (info.functions.create) info.functions.create(this);
    const ed = info.extraData;
    for (const k of mapKeys(ed)) {
      const v = ed.get(k);
      switch (k) {
        case 'stepsUntilRelease': this.stepsUntilRelease = v; break;
        case 'scale': this.changeCharacterScale(v); break;
        case 'deathDelay': case 'deathSound': case 'deathSong': case 'deathSongEnd': case 'missSounds': case 'missSoundVolume': this[k] = v; break;
        case 'worldPopupOffset': this.worldPopupOffset.set(v[0], v[1]); break;
        case 'applyStageMatrix': if (this.atlasCharacter) this.atlasCharacter.applyStageMatrix = v; break;
        case 'useRenderTexture': if (this.atlasCharacter) this.atlasCharacter.useRenderTexture = v; break;
      }
    }
    this.sprite.antialiasing = info.antialiasing;
    this.add(this.sprite);
    if (info.functions.postCreate) info.functions.postCreate(this);
    if (info.anims.length > 0) this._playAnim(info.anims[0].name);
    this.dance();
  }
  add(o) { super.add(o); return o; }
  update(dt) {
    const ci = this.characterInfo, ov = ci.info.characterPropertyOverrides || {};
    const preventShortIdle = ov.preventShortIdle ?? PREVENT_SHORT_IDLE, useIdleEnd = ov.useIdleEnd ?? USE_IDLE_END;
    if (!this.debugMode && !this.noLogic) {
      if (!this.isPlayer) {
        this.holdTimer = this.isSinging ? this.holdTimer + dt : 0;
        if (this.holdTimer >= Conductor.getStepCrotchet() * this.stepsUntilRelease && this.canAutoAnim && (preventShortIdle ? (fps.ps ? !fps.ps.anyOpponentNoteInRange : true) : true)) {
          if (useIdleEnd) this.idleEnd(); else { this.dance(); this.danceLockout = true; }
          this.holdTimer = 0;
        }
      } else {
        this.holdTimer = this.isSinging ? this.holdTimer + dt : 0;
        if (this.curAnim.endsWith('miss') && this.curAnimFinished() && this.canAutoAnim) {
          if (useIdleEnd) this.idleEnd(); else { this.dance(); this.danceLockout = true; }
        }
      }
    }
    if (ci.info.functions.update) ci.info.functions.update(this, dt);
    this.timeInCurrentAnimation += dt;
    super.update(dt);
  }
  dance(ignoreDebug = false) {
    if ((this.debugMode && !ignoreDebug) || this.noLogic) return;
    if (this.danceLockout) { this.danceLockout = false; return; }
    const f = this.characterInfo.info.functions;
    if (f.danceOverride) f.danceOverride(this); else this.defaultDanceBehavior();
    if (f.dance) f.dance(this);
    for (const l of this.listeners.dance) l();
  }
  defaultDanceBehavior() {
    if (this.idleSequence.length > 0) {
      this.idleSequenceIndex = this.idleSequenceIndex % this.idleSequence.length;
      this._playAnim(this.idleSequence[this.idleSequenceIndex], true);
      this.idleSequenceIndex++;
    }
  }
  idleEnd(ignoreDebug = false) {
    if (this.debugMode && !ignoreDebug) return;
    const f = this.characterInfo.info.functions;
    if (f.idleEndOverride) f.idleEndOverride(this); else this.defaultIdleEndBehavior();
    if (f.idleEnd) f.idleEnd(this);
  }
  defaultIdleEndBehavior() { if (this.idleSequence.length > 0) this._playAnim(this.idleSequence[0], true, false, this.getAnimLength(this.idleSequence[0]) - 1); }
  beat(b) { const f = this.characterInfo.info.functions.beat; if (f && !this.noLogic) f(this, b); }
  step(s) { const f = this.characterInfo.info.functions.step; if (f && !this.noLogic) f(this, s); }
  playAnim(name, force = false, rev = false, frame = 0) { return this._playAnim(name, force, rev, frame, false); }
  singAnim(name, force = false, rev = false, frame = 0) {
    const ok = this.playAnim(name, force, rev, frame);
    if (ok) {
      this.isSinging = true; this.lastSingTime = Conductor.songPosition;
      for (const l of this.listeners.sing) l(name, force, rev, frame);
      this.holdTimer = 0;
    }
    return ok;
  }
  _playAnim(name, force = false, rev = false, frame = 0, partOfLoop = false) {
    const al = this.characterInfo.info.animAliases;
    if (this.animSet !== '' && !partOfLoop && (this.animOffsets.exists(name + '-' + this.animSet) || al.exists(name + '-' + this.animSet))) name = name + '-' + this.animSet;
    if (!this.animOffsets.exists(name) && al.exists(name)) return this._playAnim(al.get(name), force, rev, frame, partOfLoop);
    if (!this.isAtlas) {
      if (!this.character.animation.anims[name]) return false;
      this.character.animation.play(name, force, rev, frame);
    } else {
      if (!this.atlasCharacter.animInfoMap.get(name)) return false;
      this.atlasCharacter.playAnim(name, force, rev, frame);
    }
    if (!partOfLoop) {
      this.curAnim = name;
      this.changeOffsets();
      this.isSinging = false;
      this.timeInCurrentAnimation = 0;
      for (const l of this.listeners.playAnim) l(name, force, rev, frame);
      const f = this.characterInfo.info.functions.playAnim;
      if (f) f(this, name);
    }
    return true;
  }
  changeOffsets() {
    if (this.animOffsets.exists(this.curAnim)) {
      const o = this.animOffsets.get(this.curAnim);
      let xo = o[0];
      if (this.getFlipX()) { xo *= -1; if (!this.isAtlas) { xo += this.getFrameWidth() * this.getScale().x; xo -= this.getWidth(); } }
      let yo = o[1];
      if (this.getFlipY()) { yo *= -1; if (!this.isAtlas) { yo += this.getFrameHeight() * this.getScale().y; yo -= this.getHeight(); } }
      this.curOffset.set(-xo, -yo);
    } else this.curOffset.set(0, 0);
    this.updateCharacterPostion();
  }
  addOffset(name, x = 0, y = 0, toOriginal = false) { this.animOffsets.set(name, [x, y]); if (toOriginal) this.originalAnimOffsets.set(name, [x, y]); }
  animationEnd(name) {
    this.danceLockout = false;
    if (!this.isAtlas && this.animLoopPoints.get(name) != null) this._playAnim(name, true, false, this.animLoopPoints.get(name), true);
    if (!this.debugMode) {
      const info = this.characterInfo.info;
      if (info.animChains.exists(name)) this._playAnim(info.animChains.get(name));
      if (info.functions.animationEnd) info.functions.animationEnd(this, name);
    }
  }
  frameUpdate(name, frame) {
    if (!this.isAtlas) this.changeOffsets();
    else this.updateCharacterPostion();
    if (!this.debugMode) { const f = this.characterInfo.info.functions.frame; if (f) f(this, name, frame); }
  }
  changeCharacterScale(sx, sy = null) {
    if (this.debugMode) return;
    if (sy == null) sy = sx;
    const s = this.sprite;
    s.scale.set(sx, sy); s.updateHitbox();
    const ob = { x: s.offset.x, y: s.offset.y };
    for (const k of mapKeys(this.animOffsets)) { const o = this.originalAnimOffsets.get(k) || [0, 0]; this.addOffset(k, ob.x + o[0] * sx, ob.y + o[1] * sy); }
  }
  updateCharacterPostion() { const s = this.sprite; if (s) { s.x = this._cx + this.curOffset.x; s.y = this._cy + this.curOffset.y; } }
  attachCharacter(child, actions) {
    if (actions.includes(0)) this.listeners.dance.push(() => child.dance());
    if (actions.includes(1)) this.listeners.sing.push((a, f, r, fr) => child.singAnim(a, f, r, fr));
    if (actions.includes(2)) this.listeners.playAnim.push((a, f, r, fr) => child.playAnim(a, f, r, fr));
  }
  doAction(a) { const acts = this.characterInfo.info.actions; if (acts && acts.get(a)) acts.get(a)(this); }
  applyShader() { }
  reposition() {
    const ed = this.characterInfo.info.extraData;
    let rx = 0, ry = 0;
    if (ed.exists('reposition')) { rx = ed.get('reposition')[0] * (!this.isFacingDefaultDirection ? -1 : 1); ry = ed.get('reposition')[1]; }
    if (ed.exists('repositionFlipped') && !this.isFacingDefaultDirection) { rx = ed.get('repositionFlipped')[0]; ry = ed.get('repositionFlipped')[1]; }
    this.setPosition(this._cx + rx, this._cy + ry);
  }
  repositionDeath() {
    const ed = this.characterInfo.info.extraData;
    if (ed.exists('repositionDeath')) this.setPosition(this._cx + ed.get('repositionDeath')[0], this._cy + ed.get('repositionDeath')[1]);
  }
  swapLeftAndRightAnimations() {
    const sets = new Set();
    for (const k of mapKeys(this.animOffsets)) if (k.startsWith('singRIGHT') || k.startsWith('singLEFT')) { const p = k.split('-'); sets.add(p.length < 2 ? '' : '-' + p.slice(1).join('-')); }
    const A = this.atlasCharacter, anims = A ? A.animInfoMap : null, sheet = A ? null : this.character.animation.anims;
    const get = n => A ? anims.get(n) : sheet[n];
    const put = (n, v) => { if (A) anims.set(n, v); else { sheet[n] = v ? { ...v, name: n } : v; } };
    for (const set of sets) for (const miss of ['', 'miss']) {
      const R = 'singRIGHT' + miss + set, L = 'singLEFT' + miss + set;
      const r = get(R), l = get(L);
      const ro = this.animOffsets.get(R), lo = this.animOffsets.get(L), roo = this.originalAnimOffsets.get(R), loo = this.originalAnimOffsets.get(L);
      const rl = this.animLoopPoints.get(R), ll = this.animLoopPoints.get(L);
      if (r) { put(L, r); this.animOffsets.set(L, ro); this.originalAnimOffsets.set(L, roo); if (!A) this.animLoopPoints.set(L, rl); }
      if (l) { put(R, l); this.animOffsets.set(R, lo); this.originalAnimOffsets.set(R, loo); if (!A) this.animLoopPoints.set(R, ll); }
    }
  }
  hasAnimation(n) { return this.animOffsets.exists(n) || this.characterInfo.info.animAliases.exists(n); }
  setFlipX(v) { this.sprite.flipX = v; } setFlipY(v) { this.sprite.flipY = v; }
  getFlipX() { return this.sprite.flipX; } getFlipY() { return this.sprite.flipY; }
  getWidth() { return this.sprite.width; } getHeight() { return this.sprite.height; }
  getFrameWidth() { return this.sprite.frameWidth; } getFrameHeight() { return this.sprite.frameHeight; }
  getScale() { return this.sprite.scale; }
  getAntialising() { return this.characterInfo.info.antialiasing; }
  getMidpoint() { return new Point(this._cx + this.getWidth() * 0.5, this._cy + this.getHeight() * 0.5); }
  getGraphicMidpoint() { const s = this.sprite; return new Point(this._cx + s.frameWidth * 0.5 * s.scale.x, this._cy + s.frameHeight * 0.5 * s.scale.y); }
  getAnimLength(n) { if (!this.isAtlas) { const a = this.character.animation.anims[n]; return a ? a.frames.length : 1; } const a = this.atlasCharacter.animInfoMap.get(n); return a ? a.length : 1; }
  curAnimFrame() {
    if (!this.isAtlas) return this.character.animation.curFrame;
    const a = this.atlasCharacter.animInfoMap.get(this.curAnim), c = this.atlasCharacter.cur;
    return c && a ? c.frame - a.startFrame : 0;
  }
  setCurAnimFrame(n) {
    if (!this.isAtlas) this.character.animation.curFrame = n;
    else { const a = this.atlasCharacter.animInfoMap.get(this.curAnim); if (a) this.atlasCharacter._seek(a.startFrame + n); }
  }
  getCurAnimFramerate() { if (!this.isAtlas) { const c = this.character.animation.cur; return c ? c.def.fps : 0; } const c = this.atlasCharacter.cur; return c ? c.track.frameRate : 0; }
  curAnimFinished() { return !this.isAtlas ? this.character.animation.finished : this.atlasCharacter.finishedAnim; }
  getSprite() { return this.sprite; }
  getShader() { return null; }
  pause() { if (this.character) this.character.animation.paused = true; else this.atlasCharacter.pause(); }
  findCountAnimations(prefix) {
    const names = [...mapKeys(this.animOffsets), ...mapKeys(this.characterInfo.info.animAliases)];
    const r = [];
    for (const n of names) { const s = n.split('-')[0]; if (s.startsWith(prefix)) { const v = parseInt(s.slice(prefix.length), 10); if (!isNaN(v) && !r.includes(v)) r.push(v); } }
    return r.sort((a, b) => a - b);
  }
  destroy() { this.exists = false; }
  kill() { this.exists = false; } revive() { this.exists = true; }
}
