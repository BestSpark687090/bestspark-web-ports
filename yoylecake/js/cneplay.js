// Codename Engine ports: characters, icons, stages, strum lines and PlayState.
import { W, H, clamp } from './util.js';
import { A, Snd, image, atlas, hasAtlas, find, text, exists, soundPath, playTogether, buffer, warnOnce } from './cneassets.js';
import { ctx, FG, fpsLerp, signal, report, HMap, FlxGroup, FlxSpriteGroup, FlxSprite, FunkinSprite, FunkinText, FlxBar, CCamera, HudCamera, Script, ScriptPack, ev, Point, getEase, parseXML, xmlNum as num, colorOf, applyProperty, addXMLAnimation, loadSpriteFromXML, animType, gradientSprite } from './cneflx.js';
import { FlxTween, FlxTimer, FlxG } from './hx.js';
import { CState, SubState, host, Conductor, controls } from './cnestate.js';

const RAD = Math.PI / 180;
const imgPath = p => find(p) ? p : 'images/' + p + '.png';
const isTrue = v => String(v).toLowerCase() === 'true';
export const easeOf = (e, d) => getEase(e == null ? 'linear' : e + (e === 'linear' || d == null ? '' : d));

// ---------------------------------------------------------------- Character
export class Character extends FunkinSprite {
  constructor(x = 0, y = 0, name = 'bf', isPlayer = false, switchAnims = true, disableScripts = false) {
    super(x, y); this.isCharacter = true; this.curCharacter = name || 'bf'; this.isPlayer = !!isPlayer; this.playerOffsets = false; this.spriteAnimType = 'BEAT'; this.lastHit = -Infinity; this.holdTime = 4; this.stunned = false; this.stunnedTime = 0;
    this.iconColor = null; this.icon = null; this.gameOverCharacter = 'bf-dead'; this.cameraOffset = new Point(); this.globalOffset = new Point(); this.extraOffset = new Point(); this.idleSuffix = ''; this.danced = false; this.danceOnBeat = true; this.__lockAnimThisFrame = false; this.beatInterval = 2; this.sprite = this.curCharacter; this.xml = null; this.ghostDraw = false;
    this.scripts = new ScriptPack('character', this);
    if (!find('data/characters/' + this.curCharacter + '.xml')) { warnOnce('missing character', this.curCharacter); this.curCharacter = 'bf'; }
    const s = disableScripts ? null : Script.create('data/characters/' + this.curCharacter); if (s) { this.scripts.add(s); this.scripts.load(); this.scripts.call('create'); }
    const xml = this.xml = parseXML(text('data/characters/' + this.curCharacter + '.xml') || '<character/>');
    if (xml) this.buildCharacter(xml); this.scripts.call('postCreate');
  }
  buildCharacter(x) {
    this.scripts.event('onCharacterXMLParsed', ev({ character: this, xml: x }));
    const set = (k, f) => { const v = num(x, k); if (v != null) f(v); };
    if (x.exists('isPlayer')) this.playerOffsets = isTrue(x.get('isPlayer'));
    set('x', v => this.globalOffset.x = v); set('y', v => this.globalOffset.y = v); if (x.exists('gameOverChar')) this.gameOverCharacter = x.get('gameOverChar'); set('camx', v => this.cameraOffset.x = v); set('camy', v => this.cameraOffset.y = v); set('holdTime', v => this.holdTime = v);
    if (x.exists('flipX')) this.flipX = isTrue(x.get('flipX')); if (x.exists('icon')) this.icon = x.get('icon'); if (x.exists('color')) this.iconColor = colorOf(x.get('color'));
    if (x.exists('sprite')) this.sprite = x.get('sprite'); set('interval', v => this.beatInterval = v | 0); this.hasInterval = x.exists('interval');
    const sheets = x.kids.filter(k => k.name === 'spritesheet' || k.name === 'sheet').map(k => k.get('path') || k.innerData.trim());
    const p = 'images/characters/' + this.sprite;
    if (sheets.length) this.frames = [p, ...sheets.map(s => 'images/' + s)].flatMap(q => hasAtlas(q) ? atlas(q) : []); else if (hasAtlas(p)) this.frames = atlas(p); else if (find(p + '.png')) this.loadGraphic(p); else { warnOnce('missing atlas', p); this.makeGraphic(1, 1, 0); }
    set('scale', v => { this.scale.set(v, v); this.updateHitbox(); }); if (x.exists('antialiasing')) this.antialiasing = isTrue(x.get('antialiasing'));
    for (const n of x.kids) if (!/^(anim|spritesheet|sheet)$/.test(n.name)) { if (n.name === 'property') applyProperty(this, n); this.scripts.event('onCharacterNodeParsed', ev({ character: this, node: n, name: n.name })); } else if (n.name === 'anim') addXMLAnimation(this, n);
    this.fixChar(); this.dance();
  }
  fixChar() {
    if (this.hasAnim('danceLeft') && this.hasAnim('danceRight') && !this.hasInterval) this.beatInterval = 1;
    if (this.isPlayer !== this.playerOffsets) this.swapLeftRightAnimations(); if (this.isPlayer) this.flipX = !this.flipX; this.__baseFlipped = this.flipX;
  }
  swapLeftRightAnimations() {
    this.__swapped = !this.__swapped; const an = this.animation.anims, names = Object.keys(an).filter(n => n.startsWith('singLEFT'));
    for (const l of names) { const r = 'singRIGHT' + l.slice(8); if (!an[r]) continue; [an[l], an[r]] = [an[r], an[l]]; an[l].name = l; an[r].name = r; this.switchOffset(l, r); }
  }
  get isFlippedOffsets() { return (this.isPlayer !== this.playerOffsets) !== (this.flipX !== this.__baseFlipped); }
  getIcon() { return this.icon ?? this.curCharacter; }
  getCameraPosition() { return this.__cam(this.scripts.scripts.length ? 1 : 0); }
  __cam(evt) {
    const x = this.x + this.width / 2 + (this.isPlayer ? -100 : 150) + this.globalOffset.x + this.cameraOffset.x, y = this.y + this.height / 2 - 100 + this.globalOffset.y + this.cameraOffset.y;
    if (!evt) return new Point(x, y); const e = this.scripts.event('onGetCamPos', ev({ x, y })); return new Point(e.x, e.y);
  }
  dance() {
    if (this.debugMode) return; const e = this.scripts.scripts.length ? this.scripts.event('onDance', ev({ danced: this.danced })) : null; if (e && e.cancelled) return;
    const s = this.idleSuffix || '', dl = this.hasAnim('danceLeft' + s) && this.hasAnim('danceRight' + s);
    if (dl || (this.hasAnim('danceLeft') && this.hasAnim('danceRight'))) { this.danced = !this.danced; this.playAnim((this.danced ? 'danceRight' : 'danceLeft') + (dl ? s : ''), null, 'DANCE'); } else this.playAnim(this.hasAnim('idle' + s) ? 'idle' + s : 'idle', null, 'DANCE');
  }
  tryDance() {
    if (this.scripts.scripts.length) { const e = this.scripts.event('onTryDance', ev()); if (e.cancelled) return; }
    const c = this.lastAnimContext;
    if (c === 'SING' || c === 'MISS') { if (this.lastHit + Conductor.stepCrochet * this.holdTime < Conductor.songPosition) this.dance(); } else if (c === 'DANCE') this.dance(); else if (c === 'LOCK') { if (this.getAnimName() == null) this.dance(); } else if (this.getAnimName() == null || this.isAnimFinished()) this.dance();
  }
  playSingAnim(dir, suffix = '', context = 'SING', force = null, reversed = false, frame = 0) {
    let n = 'sing' + ['LEFT', 'DOWN', 'UP', 'RIGHT'][((dir % 4) + 4) % 4]; suffix = suffix || '';
    if (this.scripts.scripts.length) { const e = this.scripts.event('onPlaySingAnim', ev({ direction: dir, suffix, animName: n, context, force, reversed, startingFrame: frame })); if (e.cancelled) return; ({ suffix, context, force, reversed } = e); }
    if (context === 'MISS' && !suffix) suffix = 'miss';
    this.playAnim(this.hasAnim(n + suffix) ? n + suffix : n, force ?? true, context, reversed, frame);
  }
  playSingAnimUnsafe(...a) { this.playSingAnim(...a); }
  playAnim(name, force, context = 'NONE', reversed = false, frame = 0) {
    if (this.scripts && this.scripts.scripts.length) { const e = this.scripts.event('onPlayAnim', ev({ animName: name, force, reverse: reversed, startingFrame: frame, context })); if (e.cancelled) return false; name = e.animName; force = e.force; reversed = e.reverse; frame = e.startingFrame; context = e.context; }
    if (!super.playAnim(name, force, context, reversed, frame)) return false;
    this.offset.set(((this.isPlayer !== this.playerOffsets) ? this.globalOffset.x : -this.globalOffset.x), -this.globalOffset.y);
    if (context === 'SING' || context === 'MISS') this.lastHit = Conductor.songPosition; return true;
  }
  update(dt) {
    this.scripts.call('update', [dt]); super.update(dt);
    if (this.stunned) { this.stunnedTime += dt; if (this.stunnedTime > 5 / 60) { this.stunned = false; this.stunnedTime = 0; } }
    if (!this.__lockAnimThisFrame && this.lastAnimContext !== 'DANCE') this.tryDance(); this.__lockAnimThisFrame = false; this.scripts.call('postUpdate', [dt]);
  }
  beatHit(b) { this.scripts.call('beatHit', [b]); if (this.danceOnBeat && b % (this.beatInterval || 1) === 0 && !this.__lockAnimThisFrame) this.tryDance(); }
  stepHit(s) { this.scripts.call('stepHit', [s]); } measureHit(s) { this.scripts.call('measureHit', [s]); }
  draw(c, cam, a) {
    if (this.scripts.scripts.length) { const e = this.scripts.event('draw', ev()); if (e.cancelled) return; }
    const f = this.isFlippedOffsets, o = this.extraOffset; if (f) { this.flipX = !this.flipX; this._mirror = true; } this.x += o.x; this.y += o.y;
    super.draw(c, cam, a); if (f) { this.flipX = !this.flipX; this._mirror = false; } this.x -= o.x; this.y -= o.y; if (this.scripts.scripts.length) this.scripts.event('postDraw', ev());
  }
  drawComplex() { }
  destroy() { super.destroy(); this.scripts.destroy(); }
}

// ---------------------------------------------------------------- HealthIcon
export class HealthIcon extends FunkinSprite {
  constructor(char = 'face', isPlayer = false) { super(); this.health = 0.5; this.isPlayer = isPlayer; this.curCharacter = null; this.defaultScale = 1; this.animated = false; this.extraOffsets = new Point(); this.sprTracker = null; this.sprTrackerAlignment = 2; this.sprTrackerOffset = new Point(10, -30); this.healthSteps = null; this.curAnimState = -1; this.setIcon(char ?? 'face'); this.scrollFactor.set(); }
  bump() { this.scale.set(this.defaultScale * 1.2, this.defaultScale * 1.2); this.updateHitbox(); }
  updateBump() { this.scale.set(fpsLerp(this.scale.x, this.defaultScale, 0.33), fpsLerp(this.scale.y, this.defaultScale, 0.33)); this.updateHitbox(); }
  setHealthSteps(s) { if (s) this.healthSteps = s.filter(x => x.length > 1).map(x => [x[0], x[1]]); }
  setIcon(char, allowAnimated = true) {
    if (this.curCharacter === char) return; const has = c => find(`images/icons/${c}.png`) || find(`images/icons/${c}/icon.png`); if (!has(char)) char = 'face'; this.curCharacter = char; this.curAnimState = -1;
    const plain = find(`images/icons/${char}.png`), data = text(`images/icons/${char}/data.xml`), x = data ? parseXML(data) : null, np = `images/icons/${char}/icon`; const flip = this.isPlayer !== !!(x && String(x.get('facing')).toLowerCase() === 'left');
    this.animated = !!(allowAnimated && x && hasAtlas(np)); let n = 1;
    if (this.animated) this.loadSprite(np);
    else { const im = image(plain ? `images/icons/${char}.png` : np); if (!im) return; n = Math.max(1, Math.round(im.width / im.height)); const s = Math.floor(im.width / n); this.loadGraphic(im, true, s, Math.min(s, im.height)); this.animation.add(char, Array.from({ length: n }, (_, i) => i), 0, false, flip); this.animation.play(char); }
    this.antialiasing = true; const steps = []; this.extraOffsets.set(0, 0);
    if (x) {
      if (x.exists('antialiasing')) this.antialiasing = isTrue(x.get('antialiasing')); this.extraOffsets.set(num(x, 'offsetX') ?? 0, num(x, 'offsetY') ?? 0);
      for (const k of x.kids) if (k.name === 'step') steps.push([parseInt(k.get('percent'), 10) || 0, k.get('name')]); else if (this.animated && (k.name === 'anim' || k.name === 'transition')) { const nm = k.name === 'anim' ? k.get('name') : `from-${k.get('from')}-to-${k.get('to')}`; this.addAnim(nm, k.get('anim'), num(k, 'fps') ?? 24, k.name === 'anim' && isTrue(k.get('looped') ?? k.get('loop')), null, null, num(k, 'offsetX') ?? num(k, 'offsetx') ?? 0, num(k, 'offsetY') ?? num(k, 'offsety') ?? 0); if (this.animation.exists(nm)) this.animation.getByName(nm).flipX = flip; }
    }
    if (steps.length) this.healthSteps = steps; else { const an = this.animated, lose = an ? this.hasAnim('losing') : n >= 2, win = an ? this.hasAnim('winning') : n >= 3; this.healthSteps = lose ? [[0, an ? 'losing' : 1], [20, an ? 'neutral' : 0]] : [[0, an ? 'neutral' : 0]]; if (win) this.healthSteps.push([80, an ? 'winning' : 2]); }
    this._state(); this.setGraphicSize(150); this.updateHitbox(); this.defaultScale = (x && num(x, 'scale')) || this.scale.x; this.scale.set(this.defaultScale, this.defaultScale); this.updateHitbox();
  }
  _state() {
    let best = -1, v = null; for (const [k, i] of this.healthSteps) if (k > best && k <= this.health * 100) { best = k; v = i; } if (v == null) return; const names = ['neutral', 'losing', 'winning']; v = this.animated ? (typeof v === 'number' ? names[v] : v) : typeof v === 'string' ? Math.max(0, names.indexOf(v)) : v;
    if (v === this.curAnimState) return; if (this.animated) { const t = `from-${this.curAnimState}-to-${v}`; this.playAnim(this.hasAnim(t) ? t : v); } else this.animation.curFrame = v; this.curAnimState = v;
  }
  update(dt) {
    super.update(dt); const t = this.sprTracker, a = this.sprTrackerAlignment; if (t) this.setPosition(t.x + (a === 0 ? -this.width : a === 1 ? (t.width - this.width) / 2 : t.width) + this.sprTrackerOffset.x, t.y + this.sprTrackerOffset.y);
    if (this.healthSteps) this._state(); const n = this.animation.name; if (this.animated && n && n.startsWith('from-') && this.animation.finished) this.playAnim(n.slice(n.lastIndexOf('-') + 1));
  }
  updateHitbox() { super.updateHitbox(); if (this.extraOffsets) { this.offset.x += this.extraOffsets.x; this.offset.y += this.extraOffsets.y; } }
}

// ---------------------------------------------------------------- Stage
export class StageCharPos extends FlxSprite {
  constructor() { super(); this.name = null; this.charSpacingX = 20; this.charSpacingY = 0; this.camxoffset = 0; this.camyoffset = 0; this.skewX = 0; this.skewY = 0; this.zoomFactor = 1; this.visible = false; this.active = false; }
  prepareCharacter(c, id = 0) { this._apply(c, id, 1); return c; }
  resetCharacter(c, id = 0) { c.setPosition(this.x + id * this.charSpacingX, this.y + id * this.charSpacingY); }
  revertCharacter(c) { c.scale.x /= this.scale.x; c.scale.y /= this.scale.y; c.cameraOffset.x -= this.camxoffset; c.cameraOffset.y -= this.camyoffset; c.skew.x -= this.skewX; c.skew.y -= this.skewY; c.alpha /= this.alpha || 1; c.angle -= this.angle; }
  _apply(c, id) {
    this.resetCharacter(c, id); c.scrollFactor.set(this.scrollFactor.x, this.scrollFactor.y); c.scale.x *= this.scale.x; c.scale.y *= this.scale.y; c.cameraOffset.x += this.camxoffset; c.cameraOffset.y += this.camyoffset; c.skew.x += this.skewX; c.skew.y += this.skewY; c.alpha *= this.alpha; c.angle += this.angle; c.zoomFactor *= this.zoomFactor;
  }
}
export class Stage extends FlxSprite {
  constructor(name, state = null, autoLoad = true) {
    super(); this.visible = false; this.active = false; this.state = state || PlayState.instance || ctx.state; this.stageFile = name; this.stageName = name; this.stageSprites = new HMap(); this.characterPoses = new HMap(); this.defaultZoom = 1.05; this.startCam = new Point(); this.extra = new HMap(); this.stageScript = null; this.xmlImportedScripts = [];
    if (autoLoad) this.loadXml();
  }
  loadXml() {
    const st = this.state, ps = st.isPlayState ? st : null, s = Script.create('data/stages/' + this.stageFile);
    if (s) { this.stageScript = s; s.set('stage', this); if (ps) ps.scripts.add(s); else { s.setParent(st); } s.load(); }
    const src = text('data/stages/' + this.stageFile + '.xml'), x = src && parseXML(src);
    if (!x) { if (this.stageFile) warnOnce('missing stage', this.stageFile); this._defaults(); return; }
    this.stageXML = x; let folder = '';
    if (ps) { const cx = num(x, 'startCamPosX'), cy = num(x, 'startCamPosY'); if (cx != null) ps.camFollow.x = cx; if (cy != null) ps.camFollow.y = cy; const z = num(x, 'zoom'); if (z != null) ps.defaultCamZoom = z; this.defaultZoom = ps.defaultCamZoom; }
    if (x.exists('name')) this.stageName = x.get('name'); if (x.exists('folder')) { folder = x.get('folder'); if (!folder.endsWith('/')) folder += '/'; }
    for (const a of x.el.attributes) if (!/^(startCamPosX|startCamPosY|zoom|name|folder)$/.test(a.name)) this.extra.set(a.name, a.value);
    let elems = []; const walk = n => { for (const k of n.kids) if (k.name === 'high-memory') walk(k); else if (k.name !== 'low-memory') elems.push(k); }; walk(x);
    const call = (n, e) => { if (ps) return ps.scripts.event(n, e); if (s) s.call(n, [e]); return e; };
    elems = call('onStageXMLParsed', ev({ stage: this, xml: x, elems })).elems;
    for (const n of elems) {
      let sp = null;
      switch (n.name) {
        case 'sprite': case 'spr': case 'sparrow': if (!n.exists('sprite') || !n.exists('name')) continue; sp = loadSpriteFromXML(new FunkinSprite(), n, folder, 'LOOP'); this.stageSprites.set(sp.name, sp); st.add(sp); break;
        case 'box': case 'solid': {
          if (!n.exists('name') || !n.exists('width') || !n.exists('height')) continue; const w = num(n, 'width') || 1, h = num(n, 'height') || 1, cols = (n.get('color') || '#FFFFFF').split(',').map(c => colorOf(c.trim(), -1));
          sp = cols.length > 1 ? Object.assign(new FunkinSprite(), {}) : new FunkinSprite(); if (cols.length > 1) sp.setFrames(gradientSprite(w, h, cols).frames.slice()); else if (n.name === 'solid') sp.makeSolid(w, h, cols[0]); else sp.makeGraphic(w, h, cols[0]);
          const el = n.el.cloneNode(true); for (const k of ['width', 'height', 'color', ...(n.name === 'solid' ? ['updateHitbox', 'scale'] : [])]) el.removeAttribute(k); const sx = sp.scale.x, sy = sp.scale.y;
          loadSpriteFromXML(sp, parseXML(new XMLSerializer().serializeToString(el)), folder, 'NONE', false); if (n.name === 'solid') sp.scale.set(sx, sy); this.stageSprites.set(sp.name, sp); st.add(sp); break;
        }
        case 'boyfriend': case 'bf': case 'player': sp = this.addCharPos('boyfriend', n, { x: 770, y: 100, scroll: 1, flip: true }); break;
        case 'girlfriend': case 'gf': sp = this.addCharPos('girlfriend', n, { x: 400, y: 130, scroll: 0.95, flip: false }); break;
        case 'dad': case 'opponent': sp = this.addCharPos('dad', n, { x: 100, y: 100, scroll: 1, flip: false }); break;
        case 'character': case 'char': if (!n.exists('name')) continue; sp = this.addCharPos(n.get('name'), n, { x: 0, y: 0, scroll: 1, flip: false }); break;
        case 'ratings': case 'combo': if (!ps) continue; sp = ps.comboGroup; { const v = (k, f) => { const q = num(n, k); if (q != null) f(q); }; v('x', q => sp.x = q); v('y', q => sp.y = q); v('scroll', q => sp.scrollFactor.set(q, q)); } st.remove(sp); st.add(sp); break;
        case 'use-extension': case 'extension': case 'ext': { const p = n.get('script'); if (p == null) continue; const q = Script.create('data/scripts/' + p) || Script.create((n.get('folder') || 'data/scripts/') + p); if (q) { this.xmlImportedScripts.push(q); if (ps) ps.scripts.add(q); else q.setParent(st); q.load(); } continue; }
        default: sp = null;
      }
      const e = call('onStageNodeParsed', ev({ stage: this, node: n, sprite: sp, name: n.name }));
      if (e.sprite && e.sprite !== sp && n.exists('name')) this.stageSprites.set(n.get('name'), e.sprite); sp = e.sprite;
      if (sp) for (const k of n.kids) if (k.name === 'property') applyProperty(sp, k);
    }
    this._defaults(); if (s) this.setStagesSprites(s); for (const q of this.xmlImportedScripts) this.setStagesSprites(q);
    call('onPostStageCreation', ev({ stage: this }));
  }
  _defaults() { if (!this.characterPoses.exists('girlfriend')) this.addCharPos('girlfriend', null, { x: 400, y: 130, scroll: 0.95, flip: false }); if (!this.characterPoses.exists('dad')) this.addCharPos('dad', null, { x: 100, y: 100, scroll: 1, flip: false }); if (!this.characterPoses.exists('boyfriend')) this.addCharPos('boyfriend', null, { x: 770, y: 100, scroll: 1, flip: true }); }
  setStagesSprites(s) { for (const [k, v] of this.stageSprites.m) s.set(k, v); }
  addCharPos(name, n, d) {
    const p = new StageCharPos(); p.name = name; p.setPosition(d.x, d.y); p.scrollFactor.set(d.scroll, d.scroll); p.flipX = d.flip;
    if (n) {
      const v = (k, f) => { const q = num(n, k); if (q != null) f(q); };
      v('x', q => p.x = q); v('y', q => p.y = q); v('spacingx', q => p.charSpacingX = q); v('spacingy', q => p.charSpacingY = q); v('camxoffset', q => p.camxoffset = q); v('camyoffset', q => p.camyoffset = q); v('skewx', q => p.skewX = q); v('skewy', q => p.skewY = q); v('alpha', q => p.alpha = q); v('angle', q => p.angle = q); v('zoomfactor', q => p.zoomFactor = q);
      if (n.exists('flip') || n.exists('flipX')) p.flipX = isTrue(n.get('flip') ?? n.get('flipX')); v('scale', q => p.scale.set(q, q)); v('scalex', q => p.scale.x = q); v('scaley', q => p.scale.y = q); v('scroll', q => p.scrollFactor.set(q, q)); v('scrollx', q => p.scrollFactor.x = q); v('scrolly', q => p.scrollFactor.y = q);
    }
    this.characterPoses.set(name, p); this.state.add(p); return p;
  }
  getSprite(n) { return this.stageSprites.get(n); } getSpr(n) { return this.getSprite(n); }
  getCharPos(c, posName, first = false) { const P = this.characterPoses, a = P.get(typeof c === 'string' ? c : c.curCharacter), b = posName ? P.get(posName) : null; return first ? b || a : a || b; }
  isCharFlipped(name, d = false) { const p = this.characterPoses.get(name); return p ? p.flipX : d; }
  applyCharStuff(c, posName, id = 0, first = false) {
    const p = this.getCharPos(c, posName, first), st = this.state; if (!p) { st.add(c); return; }
    const i = st.members.indexOf(p); if (i >= 0) { p.prepareCharacter(c, id); st.insert(i, c); } else { p.prepareCharacter(c, id); st.add(c); }
  }
  destroy() { }
}

// ---------------------------------------------------------------- notes
const COL = ['purple', 'blue', 'green', 'red'], END = [['pruple end hold', 'purple hold end', 'purple end hold'], ['blue hold end'], ['green hold end'], ['red hold end']];
const noteSets = new Map(); // sheet + column -> prepared animations, shared by every note using it
export class Note extends FunkinSprite {
  constructor(line, data, sustain, sLen = 0, sOff = 0, prev = null) {
    super(); this.strumLine = line; this.noteData = data.id | 0; this.isSustainNote = !!sustain; this.sustainLength = sLen; this.strumTime = data.time + sOff; this.prevNote = prev; this.nextNote = null; this.nextSustain = null; this.sustainParent = null; this.tailCount = 0; this.tail = null;
    this.canBeHit = this.tooLate = this.wasGoodHit = this.avoid = false; this.noSustainClip = false; this.earlyPressWindow = this.latePressWindow = 1; this.splash = 'default'; this.scrollSpeed = null; this.noteAngle = null; this.copyStrumAngle = true; this.updateNotesPosX = this.updateNotesPosY = true; this.updateFlipY = this.flipSustain = true; this.gapFix = 0; this.useAntialiasingFix = false; this.strumRelativePos = true; this.lastScrollSpeed = null; this.__strum = null; this.animSuffix = null; this.moves = false; this._clip = -1;
    for (const k in data) if (!/^(id|time|sLen|type)$/.test(k)) this.extra.set(k, data[k]);
    const ps = PlayState.instance, typeID = data.type | 0; this.noteTypeID = typeID; this.noteType = ps ? ps.getNoteType(typeID) : null; this.set = null;
    if (prev) { prev.nextNote = this; if (sustain) { this.sustainParent = prev.isSustainNote ? prev.sustainParent : prev; prev.nextSustain = this; } }
    this.x = 0; this.y = -2000;
    const own = this.noteType && find(`images/game/notes/${this.noteType}.png`) ? this.noteType : 'default';
    const e = ev({ note: this, strumID: this.strumID, noteType: this.noteType, noteTypeID: typeID, strumLineID: ps ? ps.strumLines.members.indexOf(line) : 0, mustHit: line && !line.opponentSide, noteSprite: 'game/notes/' + own, noteScale: 0.7 * (line ? line.strumScale : 1), animSuffix: null }); e.mustPress = e.mustHit;
    if (ps) ps.gameAndCharsEvent('onNoteCreation', e); this.animSuffix = e.animSuffix;
    if (!e.cancelled) {
      const id = this.strumID % 4, key = e.noteSprite + id; let s = noteSets.get(key); const fr = hasAtlas('images/' + e.noteSprite) ? atlas('images/' + e.noteSprite) : null;
      if (fr) {
        this.frames = fr; if (!s || s.fr !== fr) { const an = this.animation; an.addByPrefix('scroll', COL[id] + '0'); an.addByPrefix('hold', COL[id] + ' hold piece'); for (const p of END[id]) if (an.addByPrefix('holdend', p)) break; if (!an.exists('scroll')) an.addByPrefix('scroll', COL[id]); noteSets.set(key, s = { fr, anims: an.anims }); }
        this.animation.anims = { ...s.anims }; this.scale.set(e.noteScale, e.noteScale); this.antialiasing = true;
      } else this.loadGraphic('images/' + e.noteSprite);
    }
    this.updateHitbox(); this.scrollFactor.set();
    if (this.isSustainNote) { this.alpha = 0.6; if (this.hasAnim('holdend')) this.animation.play('holdend'); this.updateHitbox(); if (prev && prev.isSustainNote && prev.hasAnim('hold')) prev.animation.play('hold'); } else if (this.hasAnim('scroll')) this.animation.play('scroll');
    if (ps) ps.gameAndCharsEvent('onPostNoteCreation', e);
  }
  get strumID() { const n = 4; const l = this.strumLine && this.strumLine.members.length || n; return ((this.noteData % l) + l) % l; } get mustPress() { return false; }
  updateSustain(strum) {
    const sp = strum.getScrollSpeed(this);
    if (this.lastScrollSpeed !== sp) { this.lastScrollSpeed = sp; if (this.nextSustain) { this.scale.y = this.sustainLength * 0.45 * Math.abs(sp) / this.frameHeight; this.updateHitbox(); this.scale.y += this.gapFix / this.frameHeight; } } this.updateSustainClip();
  }
  updateSustainClip() { if (!this.wasGoodHit || this.noSustainClip) return; const t = clamp((Conductor.songPosition - this.strumTime) / (this.height || 1) * 0.45 * Math.abs(this.lastScrollSpeed || 1), 0, 1); if (t !== this._clip) { this._clip = t; this.clipRect = { x: 0, y: this.frameHeight * t, width: this.frameWidth, height: this.frameHeight * (1 - t) }; } }
  drawAt(c, cam, a) {
    const s = this.__strum; if (!s || !this.strumRelativePos) { this.draw(c, cam, a); return; }
    const ox = this.x, oy = this.y, an = (s.getNotesAngle(this) + 90) * RAD, co = Math.cos(an), si = Math.sin(an);
    if (this.isSustainNote && this.updateFlipY) this.flipY = this.flipSustain && (!!cam.downscroll !== (this.lastScrollSpeed < 0));
    this.x = -this.origin.x + this.offset.x + (oy * co + ox * si) + s.x + s.width / 2; this.y = -this.origin.y + this.offset.y + (oy * si - ox * co) + s.y + s.height / 2; this.draw(c, cam, a); this.x = ox; this.y = oy;
  }
}
Note.swagWidth = 112;
class NoteGroup extends FlxGroup {
  get limit() { return this._lim ?? 1500; } set limit(v) { this._lim = v; }
  _each(fn, alive) { const t = Conductor.songPosition + this.limit, m = this.members; for (let i = m.length - 1; i >= 0; i--) { const n = m[i]; if (!n || !n.exists) continue; if (n.strumTime > t) break; if (!alive || n.alive) fn(n); if (m[i] !== n && i > m.length) i = m.length; } }
  forEach(fn) { this._each(fn, false); } forEachAlive(fn) { this._each(fn, true); } get(i) { return this.members[this.members.length - 1 - i]; }
  sortNotes() { this.members.sort((a, b) => b.strumTime - a.strumTime || (a.isSustainNote ? 1 : 0) - (b.isSustainNote ? 1 : 0)); } addNotes(l) { for (const n of l) this.add(n); this.sortNotes(); }
  update(dt) { this._each(n => { if (n.active) n.update(dt); }, false); }
  remove(n) { const i = this.members.lastIndexOf(n); if (i >= 0) this.members.splice(i, 1); return n; }
}
export class Strum extends FunkinSprite {
  constructor(x = 0, y = 0) { super(x, y); this.strumLine = null; this.cpu = false; this.lastHit = -5000; this.animSuffix = ''; this.scrollSpeed = null; this.noteAngle = null; this.copyStrumAngle = this.copyStrumScrollX = this.copyStrumScrollY = this.copyStrumCamera = true; this.updateNotesPosX = this.updateNotesPosY = true; this.autoCenterOffsets = true; this.getPressed = this.getJustPressed = this.getJustReleased = null; this.extraCopyFields = []; }
  getScrollSpeed(n) { return n && n.scrollSpeed != null ? n.scrollSpeed : this.scrollSpeed ?? (PlayState.instance ? PlayState.instance.scrollSpeed : 1); }
  getNotesAngle(n) { return n && n.noteAngle != null ? n.noteAngle : this.noteAngle ?? this.angle; }
  update(dt) { super.update(dt); if ((this.cpu || botplay()) && this.getAnimName() === 'confirm' && this.lastHit + Conductor.crochet * 0.5 < Conductor.songPosition) this.playAnim('static'); }
  updateNotePosition(n) {
    if (!n.exists) return; n.__strum = this; if (this.copyStrumScrollX) n.scrollFactor.x = this.scrollFactor.x; if (this.copyStrumScrollY) n.scrollFactor.y = this.scrollFactor.y; if (this.copyStrumAngle && n.copyStrumAngle) n.angle = n.isSustainNote ? this.getNotesAngle(n) : this.angle;
    if (this.updateNotesPosX && n.updateNotesPosX) n.x = 0; if (this.updateNotesPosY && n.updateNotesPosY) { n.y = (n.strumTime - Conductor.songPosition) * 0.45 * this.getScrollSpeed(n); if (n.isSustainNote) n.y += n.height * 0.5; }
    for (const f of this.extraCopyFields) n[f] = this[f];
  }
  updatePlayerInput(p, jp, jr) { const a = this.getAnimName(); if (a === 'confirm' || a === 'pressed') { if (jr || !p) this.playAnim('static'); } else if (a === 'static') { if (jp || p) this.playAnim('pressed'); } else if (a == null) this.playAnim('static'); }
  press(t) { this.lastHit = t; this.playAnim('confirm'); }
  playAnim(n, force = true, c = 'LOCK', r = false, f = 0) { super.playAnim(n, force ?? true, 'LOCK', r, f); if (this.autoCenterOffsets) { this.centerOffsets(); this.centerOrigin(); } }
}
const botplay = () => !!(ctx.game && ctx.game.settings.botplay);
const DIRS = ['LEFT', 'DOWN', 'UP', 'RIGHT'];
export class StrumLine extends FlxGroup {
  constructor(chars, pos, scale = 1, cpu = false, opp = true, c = null, suffix = '') {
    super(); this.characters = chars; this.startingPos = pos; this.strumScale = scale; this._cpu = cpu; this.opponentSide = opp; this.controls = controls; this.data = null; this.notes = new NoteGroup(); this._suf = ''; this.defaultAnimSuffix = '-alt'; this.strumAnimPrefix = ['left', 'down', 'up', 'right']; this.onHit = signal(); this.onMiss = signal(); this.onNoteUpdate = signal(); this.onNoteDelete = signal(); this.ghostTapping = null; this._pick = [];
    const S = PlayState.SONG, v = suffix && S ? voicesPath(S.meta.name, PlayState.difficulty, suffix) : null; this.vocals = new Snd(v);
  }
  get hitWindow() { return this._hw ?? 180; } set hitWindow(v) { this._hw = v; }
  get cpu() { return this._cpu; } set cpu(b) { this._cpu = b; for (const s of this.members) if (s) s.cpu = b; }
  get animSuffix() { return this._suf; } set animSuffix(s) { this._suf = s; for (const m of this.members) if (m) m.animSuffix = s; }
  get altAnim() { return this._suf === this.defaultAnimSuffix; } set altAnim(b) { this.animSuffix = b ? this.defaultAnimSuffix : ''; }
  generate(d, start = null) {
    let prev = null; const out = [];
    for (const n of (d.notes || []).slice().sort((a, b) => a.time - b.time)) {
      let time = n.time || 0; if (start != null && start > time) continue; out.push(prev = new Note(this, n, false, 0, 0, prev)); let sc = 15000 / Conductor.bpmAt(time);
      if (n.sLen > sc * 0.75) { let len = n.sLen; while (len > 10) { const cur = Math.min(len, sc); out.push(prev = new Note(this, n, true, cur, n.sLen - len, prev)); len -= cur; if (prev.sustainParent) prev.sustainParent.tailCount++; time += cur; sc = 15000 / Conductor.bpmAt(time); } }
    }
    this.notes.members = out; this.notes.sortNotes();
  }
  generateStrums(n = -1) { if (n < 0 || n == null) n = 4; for (let i = 0; i < n; i++) this.createStrum(i); }
  createStrum(i, prefix = null, sprite = null, intro = null) {
    const sp = this.data && this.data.strumSpacing || 1, w = Note.swagWidth, sc = this.strumScale, ps = PlayState.instance, s = new Strum(this.startingPos.x + w * sc * sp * i, this.startingPos.y + w * 0.5 - w * sc * 0.5);
    prefix = prefix || this.strumAnimPrefix[i % 4]; s.ID = i; s.strumLine = this; if (this.data && this.data.scrollSpeed != null) s.scrollSpeed = this.data.scrollSpeed;
    let e = ev({ strum: s, player: ps ? ps.strumLines.members.indexOf(this) : 0, strumID: i, animPrefix: prefix, sprite: sprite || 'game/notes/default', __doAnimation: intro ?? (!host.skipTransIn && (!ps || ps.introLength > 0)), cancelAnimation() { this.__doAnimation = false; }, preventAnimation() { this.__doAnimation = false; } });
    if (ps) ps.gameAndCharsEvent('onStrumCreation', e);
    if (!e.cancelled) { s.loadSprite('images/' + e.sprite); s.antialiasing = true; s.setGraphicSize(Math.trunc(s.width * 0.7 * sc)); s.addAnim('static', 'arrow' + e.animPrefix.toUpperCase(), 24, true); s.addAnim('pressed', e.animPrefix + ' press', 24, false); s.addAnim('confirm', e.animPrefix + ' confirm', 24, false); }
    s.cpu = this.cpu; s.updateHitbox(); s.scrollFactor.set();
    if (e.__doAnimation) { s.y -= 10; s.alpha = 0; FlxTween.tween(s, { y: s.y + 10, alpha: 1 }, 1, { ease: 'circOut', startDelay: 0.5 + 0.2 * i }); }
    s.playAnim('static'); this.insert(i, s); if (ps) ps.gameAndCharsEvent('onPostStrumCreation', e); return s;
  }
  resetStrumPositions() { const w = Note.swagWidth, sp = this.data && this.data.strumSpacing || 1; this.members.forEach((s, i) => s.setPosition(this.startingPos.x + w * this.strumScale * sp * i, this.startingPos.y + w * 0.5 - w * this.strumScale * 0.5)); }
  update(dt) { super.update(dt); this.notes.update(dt); }
  addHealth(h) { if (PlayState.instance) PlayState.instance.health += h * (this.opponentSide ? -1 : 1); }
  deleteNote(n) { if (!n) return; const e = ev({ note: n }); this.onNoteDelete(e); if (e.cancelled) return; if (n.isSustainNote && n.sustainParent && n.sustainParent.tailCount > 0) n.sustainParent.tailCount--; n.kill(); this.notes.remove(n); }
  updateNote(n) {
    const s = this.members[n.noteData], pos = Conductor.songPosition, ps = PlayState.instance; if (!s) return; const e = this._ue || (this._ue = ev()); e.cancelled = false; e.note = n; e.elapsed = FG.elapsed; e.strum = s; e.__updateHitWindow = e.__autoCPUHit = e.__reposNote = true; this.onNoteUpdate(e); if (e.cancelled) return;
    // before tooLate is set: a slow frame must not make the computer miss
    if ((this.cpu || botplay()) && e.__autoCPUHit && !n.avoid && !n.wasGoodHit && n.strumTime < pos) ps.goodNoteHit(this, n);
    if (e.__updateHitWindow) { const w = this.hitWindow; n.canBeHit = n.strumTime > pos - w * n.latePressWindow && n.strumTime < pos + w * n.earlyPressWindow; if (n.strumTime < pos - w && !n.wasGoodHit) n.tooLate = true; }
    if (n.wasGoodHit && n.isSustainNote && n.strumTime + n.sustainLength < pos && !n.noSustainClip) { this.deleteNote(n); return; }
    if (n.tooLate) { if (this.cpu || (botplay() && n.avoid)) this.deleteNote(n); else ps.noteMiss(this, n); return; }
    if (!e.strum) return; if (e.__reposNote) e.strum.updateNotePosition(n); if (n.isSustainNote) n.updateSustain(e.strum);
  }
  updateNotes() { this.notes.forEach(n => this.updateNote(n)); }
  updateInput(id = 0) {
    this.updateNotes(); if (this.cpu) return; const ps = PlayState.instance, m = this.members, C = ['NOTE_LEFT', 'NOTE_DOWN', 'NOTE_UP', 'NOTE_RIGHT'];
    if (botplay()) return;
    const get = (s, i, own, suf) => own ? !!own(this) : !!controls[C[i] + suf];
    const e = ev({ pressed: m.map((s, i) => get(s, i, s.getPressed, '')), justPressed: m.map((s, i) => get(s, i, s.getJustPressed, '_P')), justReleased: m.map((s, i) => get(s, i, s.getJustReleased, '_R')), strumLine: this, strumLineID: id });
    ps.gameAndCharsEvent('onInputUpdate', e); if (e.cancelled) return; const { pressed, justPressed, justReleased } = e, pos = Conductor.songPosition;
    if (pressed.includes(true)) {
      if (justPressed.includes(true)) {
        const pick = []; this.notes.forEachAlive(n => { const k = n.strumID; if (!justPressed[k] || n.isSustainNote || n.wasGoodHit || !n.canBeHit) return; const c = pick[k]; if (!c || (!n.avoid && c.avoid) || (n.avoid === c.avoid && Math.abs(n.strumTime - pos) < Math.abs(c.strumTime - pos))) pick[k] = n; });
        justPressed.forEach((p, k) => { if (pick[k]) ps.goodNoteHit(this, pick[k]); else if (p && !(this.ghostTapping ?? ps.ghostTapping)) ps.noteMiss(this, null, k, id); });
      }
      for (const c of this.characters) if (c.lastAnimContext !== 'DANCE') c.__lockAnimThisFrame = true;
      this.notes.forEachAlive(n => { if (pressed[n.strumID] && n.isSustainNote && n.strumTime < pos && !n.wasGoodHit && n.sustainParent && n.sustainParent.wasGoodHit) ps.goodNoteHit(this, n); });
    }
    m.forEach((s, i) => s.updatePlayerInput(pressed[i], justPressed[i], justReleased[i])); ps.gameAndCharsEvent('onPostInputUpdate', e);
  }
  drawSelf(r, c, cam, a, inh) {
    a *= this.alpha; if (a <= 0) return; const mine = this.cameras || inh, on = o => { const k = o || mine; return k === cam || (Array.isArray(k) && k.includes(cam)); };
    for (const s of this.members) if (s && s.exists && s.visible && on(s.cameras)) { (cam.host || cam).blank = false; s.draw(c, cam, a); }
    for (const sus of [true, false]) this.notes._each(n => { if (n.isSustainNote === sus && n.visible && n.__strum && on(n.cameras || n.__strum.cameras)) { (cam.host || cam).blank = false; n.drawAt(c, cam, a); } }, false);
  }
  destroy() { this.vocals.destroy(); this.notes.members.length = 0; super.destroy(); }
}

// ---------------------------------------------------------------- note splashes
class SplashHandler extends FlxGroup {
  constructor() { super(); this.data = new Map(); }
  getSplashGroup(n) {
    let d = this.data.get(n); if (d !== undefined) return d; const src = text('data/splashes/' + n + '.xml'), x = src && parseXML(src); if (!x || !x.exists('sprite')) { this.data.set(n, n === 'default' ? null : this.getSplashGroup('default')); return this.data.get(n); }
    d = { sprite: x.get('sprite'), alpha: num(x, 'alpha') ?? 0.6, scale: num(x, 'scale') ?? 1, anti: x.exists('antialiasing') ? isTrue(x.get('antialiasing')) : true, strums: [] };
    x.kids.filter(k => k.name === 'strum').forEach((k, i) => { d.strums[num(k, 'id') ?? i] = k.kids.filter(q => q.name === 'anim'); }); d.any = x.kids.filter(q => q.name === 'anim'); image('images/' + d.sprite); this.data.set(n, d); return d;
  }
  showSplash(name, strum) {
    const d = this.getSplashGroup(name || 'default'); if (!d) return; const list = d.strums[strum.ID] && d.strums[strum.ID].length ? d.strums[strum.ID] : d.any; if (!list.length) return;
    let s = this.members.find(m => !m.exists && m.sheet === d); if (!s) { s = new FunkinSprite(); s.sheet = d; s.loadSprite('images/' + d.sprite); this.members.push(s); } if (this.members.length > 8) { const o = this.members.find(m => m !== s); this.remove(o); }
    s.revive(); s.animation.destroyAnimations(); s.beatAnims = []; const a = list[Math.floor(Math.random() * list.length)]; addXMLAnimation(s, a); s.antialiasing = d.anti; s.alpha = d.alpha; s.strum = strum; s.scale.set(d.scale, d.scale); s.playAnim(a.get('name'), true); s.updateHitbox(); s.cameras = strum.cameras || strum.strumLine.cameras || (PlayState.instance && PlayState.instance.strumLines.cameras); s.scrollFactor.set(strum.scrollFactor.x, strum.scrollFactor.y); this._at(s);
    if (PlayState.instance) PlayState.instance.scripts.event('onSplashShown', ev({ splashName: name, splash: s, strum }));
  }
  _at(s) { const t = s.strum; s.x = t.x + (t.width - s.width) / 2; s.y = t.y + (t.height - s.height) / 2; }
  update(dt) { super.update(dt); for (const s of this.members) if (s.exists) { if (s.animation.finished) s.kill(); else this._at(s); } }
}

// ---------------------------------------------------------------- songs
export const instPath = (s, d) => ['Inst-' + d, 'Inst'].map(n => soundPath(`songs/${s}/song/${n}`, [''])).find(Boolean) || null;
export const voicesPath = (s, d, suf = '') => [`Voices${suf}-${d}`, 'Voices' + suf].map(n => soundPath(`songs/${s}/song/${n}`, [''])).find(Boolean) || null;
export function songMeta(name) { let m = {}; try { m = JSON.parse(text(`songs/${name}/meta.json`) || '{}'); } catch (e) { report('meta ' + name, e); } m = { bpm: 100, beatsPerMeasure: 4, stepsPerBeat: 4, needsVoices: true, icon: 'face', color: -1, difficulties: [], customValues: null, ...m }; m.name = name; m.displayName = m.displayName ?? name; m.color = m.parsedColor = colorOf(m.color, -1); return m; }
export function parseChart(name, diff) {
  const j = p => { const t = text(p); return t ? JSON.parse(t.replace(/^\uFEFF/, '')) : null; }, c = j(`songs/${name}/charts/${diff}.json`); if (!c) throw new Error(`No chart for ${name} (${diff})`);
  const x = j(`songs/${name}/events.json`), song = { scrollSpeed: 1, noteTypes: [], stage: 'stage', ...c, meta: { ...songMeta(name), ...(c.meta || {}) } }; song.events = [...(c.events || []), ...(x && x.events || [])].map(e => ({ ...e, params: e.params.slice() })); song.meta.name = name; song.strumLines = song.strumLines || []; return song;
}
const RANKS = [[0, 'F', 0xFFFF4444], [0.5, 'E', 0xFFFF8844], [0.7, 'D', 0xFFFFAA44], [0.8, 'C', 0xFFFFFF44], [0.85, 'B', 0xFFAAFF44], [0.9, 'A', 0xFF88FF44], [0.95, 'S', 0xFF44FFFF], [1, 'S++', 0xFF44FFFF]].map(([percent, rating, color]) => ({ percent, rating, color: color | 0, maxMisses: Infinity }));
const RATINGS = [{ name: 'sick', window: 37.8, accuracy: 1, score: 300, health: 0.023, splash: true }, { name: 'good', window: 75.6, accuracy: 0.75, score: 200, health: 0.015 }, { name: 'bad', window: 113.4, accuracy: 0.45, score: 100, health: 0 }, { name: 'shit', window: 180, accuracy: 0.25, score: 50, health: -0.05 }];
const HIT_METHODS = { preventAnim() { this.animCancelled = true; }, cancelAnim() { this.animCancelled = true; }, preventDeletion() { this.deleteNote = false; }, cancelDeletion() { this.deleteNote = false; }, forceDeletion() { this.deleteNote = true; }, preventSustainClip() { this.clipSustain = false; }, preventVocalsUnmute() { this.unmuteVocals = false; }, cancelVocalsUnmute() { this.unmuteVocals = false; }, preventVocalsMute() { this.muteVocals = false; this.unmuteVocals = false; }, cancelVocalsMute() { this.muteVocals = false; }, preventCamZooming() { this.enableCamZooming = false; }, cancelCamZooming() { this.enableCamZooming = false; }, preventLastSustainHit() { this.autoHitLastSustain = false; }, preventStrumGlow() { this.strumGlowCancelled = true; }, cancelStrumGlow() { this.strumGlowCancelled = true; }, preventStunned() { this.stunned = false; }, preventResetCombo() { this.resetCombo = false; }, preventMissSound() { this.playMissSound = false; } };
const noteEvent = f => { const e = ev(f); Object.assign(e, HIT_METHODS); Object.defineProperty(e, 'character', { get() { return this.characters && this.characters[0]; }, set(c) { this.characters = [c]; } }); return e; };
class RatingGroup extends FlxSpriteGroup { recycleLoop() { let s = this.members.find(m => !m.exists); if (s) this.members.splice(this.members.indexOf(s), 1); else if (this.members.length >= 25) s = this.members.shift(); else { s = new FunkinSprite(); s.scrollFactor.set(this.scrollFactor.x, this.scrollFactor.y); if (this.cameras) s.cameras = this.cameras; } s.revive(); this.members.push(s); return s; } recycle() { return this.recycleLoop(); } }

export class PlayState extends CState {
  constructor(scriptsAllowed = true) {
    super(scriptsAllowed); this.isPlayState = true; this.scripts = new ScriptPack('PlayState', this); this.strumLines = new FlxGroup(); this.gameOverSong = 'gameOver'; this.lossSFX = 'gameOverSFX'; this.retrySFX = 'gameOverEnd'; this.stage = null; this.validScore = true; this.canDie = !PlayState.opponentMode; this.canDadDie = !!PlayState.opponentMode; this.ghostTapping = ctx.game.settings.ghostTapping; this.scrollSpeed = 0;
    this.strumLine = null; this.ratingNum = 0; this.camFollow = null; this.cameraFocusOffset = new Point(); this.muteVocalsOnMiss = true; this.canAccessDebugMenus = false; this.allowGitaroo = true; this.doIconBop = true; this.curSong = ''; this.curSongID = ''; this._health = 1; this.maxHealth = 2; this.combo = 0; this.comboBreaks = !this.ghostTapping; this.healthBarBG = this.healthBar = this.iconP1 = this.iconP2 = null; this.iconArray = []; this.generatedMusic = this.startingSong = false; this.camHUD = this.camGame = null; this.songScore = 0; this.misses = 0; this.accuracyPressedNotes = 0; this.totalAccuracyAmount = 0; this.hits = new HMap([['sick', 0], ['good', 0], ['bad', 0], ['shit', 0]]); this.scoreTxt = this.missesTxt = this.accuracyTxt = null;
    this.defaultCamZoom = 1.05; this.camGameZoomLerp = 0.05; this.camGameZoomMult = 0.015; this.defaultHudZoom = 1; this.camHUDZoomLerp = 0.05; this.camHUDZoomMult = 0.03; this.defaultZoom = 1; this.camZoomLerp = 0.05; this.camZooming = false; this.camZoomingInterval = 1; this.camZoomingOffset = 0; this.camZoomingEvery = 'MEASURE'; this.camZoomingLastBeat = NaN; this.camZoomingStrength = 1; this.maxCamZoomMult = 10; this.useCamZoomMult = true; this.camZoomingMult = 1; this._maxZoom = NaN;
    this.inCutscene = false; this.playCutscenes = PlayState.isStoryMode; this.cutscene = this.endCutscene = null; this.curRating = null; this.comboRatings = RANKS.slice(); this.startTimer = null; this.events = []; this.curCameraTarget = 0; this.introLength = 5; this.introSprites = [null, 'game/ready', 'game/set', 'game/go']; this.introSounds = ['intro3', 'intro2', 'intro1', 'introGo']; this.paused = this.startedCountdown = false; this.canPause = true; this.accFormat = { format: { color: 0xFF888888 } }; this.endingSong = false; this.comboGroup = null; this.defaultDisplayRating = true; this.defaultDisplayCombo = false; this.minDigitDisplay = 10; this.hitWindow = 180; this.eventsTween = new HMap(); this.characterChangePool = new HMap(); this.detailsText = ''; this.detailsPausedText = ''; this.splashHandler = null; this.inst = this.vocals = null; this.ratingManager = { ratingData: RATINGS.slice(), lastHitWindow: 180, judgeNote(t) { return this.ratingData.find(r => t <= r.window) || this.ratingData[this.ratingData.length - 1]; } }; this._cd = false;
  }
  get className() { return 'PlayState'; }
  get downscroll() { return this.camHUD.downscroll; } set downscroll(v) { this.camHUD.downscroll = v; }
  get health() { return this._health; } set health(v) { this._health = clamp(v, 0, this.maxHealth); }
  get accuracy() { return this.accuracyPressedNotes <= 0 ? -1 : this.totalAccuracyAmount / this.accuracyPressedNotes; } set accuracy(v) { this.accuracyPressedNotes = 1; this.totalAccuracyAmount = v; }
  get curStage() { return this.stage ? this.stage.stageName : ''; } set curStage(v) { if (this.stage) this.stage.stageName = v; }
  get maxCamZoom() { return isNaN(this._maxZoom) ? this.defaultCamZoom + this.camZoomingMult * this.camGameZoomMult : this._maxZoom; } set maxCamZoom(v) { this._maxZoom = v; }
  _line(i) { return this.strumLines.members[i] || null; } _char(i) { const l = this._line(i); return l && l.characters[0] || null; } _setChar(i, c) { const l = this._line(i); if (l) l.characters = [c]; }
  get player() { return this._line(1); } set player(v) { this.strumLines.members[1] = v; } get cpu() { return this._line(0); } set cpu(v) { this.strumLines.members[0] = v; } get playerStrums() { return this._line(1); } set playerStrums(v) { this.strumLines.members[1] = v; } get cpuStrums() { return this._line(0); } set cpuStrums(v) { this.strumLines.members[0] = v; }
  get boyfriend() { return this._char(1); } set boyfriend(c) { this._setChar(1, c); } get bf() { return this._char(1); } set bf(c) { this._setChar(1, c); } get dad() { return this._char(0); } set dad(c) { this._setChar(0, c); } get gf() { return this._char(2); } set gf(c) { this._setChar(2, c); }
  get gfSpeed() { return this.gf ? this.gf.beatInterval : 1; } set gfSpeed(v) { if (this.gf) this.gf.beatInterval = v; }
  get misses_() { return this.misses; } getNoteType(id) { return id > 0 ? PlayState.SONG.noteTypes[id - 1] ?? null : null; }
  *_chars() { for (const l of this.strumLines.members) if (l) for (const c of l.characters) if (c) yield c; }
  callOnCharacters(n, a = []) { for (const c of [...this._chars()]) c.scripts.call(n, a); }
  gameAndCharsCall(n, a = [], cn) { this.scripts.call(n, a); this.callOnCharacters(cn || n, a); }
  gameAndCharsEvent(n, e, cn) { this.scripts.event(n, e); if (!e.cancelled || e.__continueCalls) for (const c of this._chars()) if (c.scripts.scripts.length) c.scripts.event(cn || n, e); return e; }
  addScript(f) { this.scripts.addPath(f); }
  updateRating() { const a = this.accuracy; let r = null; for (const c of this.comboRatings) if (c.percent <= a && this.misses <= c.maxMisses && (!r || c.percent >= r.percent)) r = c; const e = this.gameAndCharsEvent('onRatingUpdate', ev({ rating: r, oldRating: this.curRating })); if (!e.cancelled) this.curRating = e.rating; }

  create() {
    const S = PlayState.SONG, name = S.meta.name; PlayState.instance = this; this.persistentDraw = true; Conductor.onBeatHit.removeAll(); Conductor.onStepHit.removeAll(); Conductor.onMeasureHit.removeAll();
    if (host.music) { host.music.stop(); host.music = null; } this.camGame = host.camera; this.camGame.bgColor = 0xFF000000 | 0;
    this.camHUD = new HudCamera(); this.camHUD.bgColor = 0; this.camHUD.downscroll = ctx.game.settings.downscroll; host.addCamera(this.camHUD, false);
    this.comboGroup = new RatingGroup(W * 0.55, H * 0.5 - 60); this.camFollow = new FlxSprite(); this.camFollow.frame = null; this.camFollow.width = this.camFollow.height = 2; this.add(this.camFollow);
    this.curSong = name.toLowerCase(); this.curSongID = this.curSong.replace(/ /g, '-'); this.scrollSpeed = S.scrollSpeed; Conductor.mapChanges(S); Conductor.songPosition = -Conductor.crochet * this.introLength; Conductor._sync(); this.scripts.set('SONG', S);
    this.loadScript(); this.stage = null; const stage = new Stage(S.stage || 'stage', this, false); this.stage = stage; stage.loadXml(); this.add(stage);
    this.scripts.addFolder(`songs/${name}/scripts/`); this.scripts.addFolder(`songs/${name}/scripts/${PlayState.difficulty}/`); this.scripts.addFolder('songs/'); for (const n of new Set(S.events.map(e => e.name))) this.scripts.addPath('data/events/' + n);
    if (!this.members.includes(this.comboGroup)) this.add(this.comboGroup); this.comboGroup.cameras = this.comboGroup.cameras || null;
    this._events(S); for (const t of S.noteTypes) if (t) this.scripts.addPath('data/notes/' + t);
    S.strumLines.forEach((d, i) => {
      const chars = [], pos = d.position ?? ['dad', 'boyfriend', 'girlfriend'][d.type]; (d.characters || []).forEach((c, k) => { const p = stage.characterPoses, ch = new Character(0, 0, c, stage.isCharFlipped(p.exists(c) ? c : pos, d.type === 1)); stage.applyCharStuff(ch, pos, k); chars.push(ch); });
      const sp = d.strumPos || [0, 50], sc = d.strumScale || 1, keys = d.keyCount || 4, ratio = d.strumLinePos ?? (d.type === 1 ? 0.75 : 0.25), px = !sp[0] ? W * ratio - (112 * sc * (keys / 2 - 0.5) * (d.strumSpacing || 1) + 56 * sc) : sp[0];
      const l = new StrumLine(chars, new Point(px, sp[1]), sc, d.type === 2 || d.type !== 1, d.type !== 1, controls, d.vocalsSuffix || ''); l.cameras = [this.camHUD]; l.data = d; l.visible = d.visible !== false; l.ID = i; this.strumLines.add(l);
    });
    this.strumLines.cameras = [this.camHUD]; this.add(this.strumLines); this.splashHandler = new SplashHandler(); this.splashHandler.cameras = [this.camHUD]; this.add(this.splashHandler); this.splashHandler.getSplashGroup('default');
    this.inst = new Snd(instPath(name, PlayState.difficulty)); host.music = this.inst; const vp = S.meta.needsVoices !== false ? voicesPath(name, PlayState.difficulty) : null; this.vocals = new Snd(vp);
    this.scripts.load(); this.prefetch(); this.call('create'); this.scripts.call('create');
    this.scripts.event('onPreGenerateStrums', ev()); for (const l of this.strumLines.members) l.generateStrums(-1); this.scripts.event('onPostGenerateStrums', ev());
    this.strumLines.members.forEach((l, i) => l.generate(S.strumLines[i])); this.generatedMusic = true; this.startingSong = true;
    const cam = this.camGame, t = PlayState.smoothTransitionData; cam.follow(this.camFollow, 0, 0.04); if (t && t.stage === this.curStage) { cam.scroll.set(t.camX, t.camY); cam.zoom = t.camZoom; this.camFollow.setPosition(t.camFollowX, t.camFollowY); } else { cam.zoom = this.defaultCamZoom; cam.focusOn(this.camFollow); } PlayState.smoothTransitionData = null;
    const bg = this.healthBarBG = new FlxSprite(0, Math.trunc(H * 0.9)).loadGraphic('images/game/healthBar'); bg.screenCenter('x'); bg.x = Math.trunc(bg.x); bg.scrollFactor.set();
    const lc = this.dad && this.dad.iconColor != null ? this.dad.iconColor : 0xFFFF0000 | 0, rc = this.boyfriend && this.boyfriend.iconColor != null ? this.boyfriend.iconColor : 0xFF66FF33 | 0;
    const hb = this.healthBar = new FlxBar(bg.x + 4, bg.y + 4, 'RIGHT_TO_LEFT', Math.trunc(bg.width - 8), Math.trunc(bg.height - 8), this, 'health', 0, this.maxHealth); hb.scrollFactor.set(); hb.createFilledBar(lc, rc); this.add(bg); this.add(hb);
    this.iconP1 = new HealthIcon(this.boyfriend ? this.boyfriend.getIcon() : 'face', true); this.iconP2 = new HealthIcon(this.dad ? this.dad.getIcon() : 'face', false); for (const i of [this.iconP1, this.iconP2]) { i.y = hb.y - i.height / 2; this.add(i); this.iconArray.push(i); }
    const tx = (al) => { const q = new FunkinText(bg.x + 50, bg.y + 30, Math.trunc(bg.width - 100), '', 16); q.alignment = al; q.scrollFactor.set(); this.add(q); return q; }; this.scoreTxt = tx('right'); this.missesTxt = tx('center'); this.accuracyTxt = tx('left'); this.scoreTxt.text = 'Score:0'; this.missesTxt.text = 'Misses:0'; this.accuracyTxt.text = 'Accuracy:-% - [N/A]';
    for (const o of [bg, hb, this.iconP1, this.iconP2, this.scoreTxt, this.missesTxt, this.accuracyTxt]) o.cameras = [this.camHUD]; this.updateIconPositions();
  }
  createPost() { this.persistentUpdate = true; this.call('postCreate'); this.scripts.call('postCreate'); this.callOnCharacters('gamePostCreate'); }
  live() { this.startCutscene('', this.cutscene, null, true); }
  // Asks for every picture and sound named in the loaded scripts, so nothing is decoded in the middle of the song
  prefetch() {
    const seen = new Set(), packs = [this.scripts, ...[...this._chars()].map(c => c.scripts)];
    for (const p of packs) for (const s of p.scripts) for (const m of (s.code || '').matchAll(/(image|getSparrowAtlas|sound|loadGraphic|loadSprite)\(\s*(?:Paths\.image\(\s*)?["']([^"'$]+)["']\s*\)/g)) { const k = m[1] + m[2]; if (seen.has(k)) continue; seen.add(k); if (m[1] === 'sound') { const r = soundPath('sounds/' + m[2], ['']); if (r) buffer(r); } else if (find('images/' + m[2] + '.png')) image('images/' + m[2]); }
    for (const n of [1, 2, 3]) { const r = soundPath('sounds/missnote' + n, ['']); if (r) buffer(r); } for (let i = 0; i < 10; i++) image('images/game/score/num' + i); for (const r of ['sick', 'good', 'bad', 'shit']) image('images/game/score/' + r); for (const q of this.introSprites) if (q) image('images/' + q);
  }
  _events(S) {
    const l = S.events.slice().reverse().sort((a, b) => a.time - b.time), first = l.find(e => e.name === 'Camera Movement'); // the original runs events of the same time last-to-first
    if (first && first.time < 10) { l.splice(l.indexOf(first), 1); this._first = first; }
    if (Conductor.stepsPerBeat === 4 && Conductor.beatsPerMeasure === 4) { this.camZoomingInterval = 4; this.camZoomingEvery = 'BEAT'; } this.events = l.reverse();
  }
  startCutscene(prefix = '', path = null, cb = null, checkSeen = false) {
    cb = cb || (() => this.startCountdown()); if (this._first) { const f = this._first; this._first = null; this.executeEvent(f); this.camGame.snapToTarget(); }
    if ((checkSeen && PlayState.seenCutscene) || !this.playCutscenes) { cb(); return; } const n = PlayState.SONG.meta.name, done = () => { if (checkSeen) PlayState.seenCutscene = true; this.inCutscene = false; this.persistentUpdate = this.persistentDraw = true; cb(); };
    const v = [`songs/${n}/${prefix}cutscene.mp4`, `videos/${n}-${prefix}cutscene.mp4`].find(find), s = Script.create(path || `songs/${n}/${prefix}cutscene`);
    if (!s && !v) { cb(); return; } this.inCutscene = true; if (v && !s) this.persistentUpdate = this.persistentDraw = false; this.openSubState(new Cutscene(s, v, done));
  }
  startCountdown() {
    if (!this._cd) { this._cd = true; this.inCutscene = false; if (this.gameAndCharsEvent('onStartCountdown', ev()).cancelled) return; } this.startedCountdown = true; Conductor.songPosition = -Conductor.crochet * this.introLength; Conductor._sync(); let n = 0;
    if (this.introLength > 0) this.startTimer = new FlxTimer().start(Conductor.crochet / 1000, () => this.countdown(n++), this.introLength); this.gameAndCharsCall('onPostStartCountdown');
  }
  countdown(n) {
    const e = this.gameAndCharsEvent('onCountdown', ev({ swagCounter: n, volume: 1, soundPath: this.introSounds[n] ?? null, spritePath: this.introSprites[n] ?? null, scale: 0.6, antialiasing: true, sprite: null, sound: null, spriteTween: null }));
    if (!e.cancelled) {
      if (e.spritePath != null) { const s = e.sprite = new FunkinSprite().loadAnimatedGraphic(imgPath(e.spritePath)); s.scale.set(e.scale, e.scale); s.scrollFactor.set(); s.antialiasing = e.antialiasing; s.updateHitbox(); s.screenCenter(); this.add(s); e.spriteTween = FlxTween.tween(s, { y: s.y + 100, alpha: 0 }, Conductor.crochet / 1000, { ease: 'cubeInOut', onComplete: () => { this.remove(s); s.destroy(); } }); }
      if (e.soundPath != null) e.sound = FlxG.sound.play(find(e.soundPath) ? e.soundPath : 'sounds/' + e.soundPath + '.ogg', e.volume);
    }
    this.gameAndCharsEvent('onPostCountdown', e);
  }
  get _all() { return [this.inst, this.vocals, ...this.strumLines.members.map(l => l.vocals)]; }
  startSong() { this.gameAndCharsCall('onSongStart'); this.startingSong = false; this.inst.onComplete = () => this.endSong(); Conductor.songPosition = 0; /* no _sync: scripts wait for step 0 */ playTogether(this._all, 0); this.gameAndCharsCall('onStartSong'); }
  // Test helper: runs the song without drawing up to `ms`, so scripts, tweens and events end in the state they would have.
  skipTo(ms) {
    for (let i = 0; this.startingSong && i < 1500; i++) host.update(1 / 30); for (const x of this._all) x.stop(); this._ff = Math.max(0, Conductor.songPosition);
    while (this._ff < ms && host.state === this && !this.paused) host.update(1 / 30); this._ff = null; if (host.state === this && !this.paused) playTogether(this._all, ms);
  }
  resyncVocals() { const t = this.inst.time; for (const s of this._all.slice(1)) if (s.real) s.time = t; }
  updateDiscordPresence() { } getIconRPC() { return this.dad ? this.dad.getIcon() : ''; }
  pauseGame() { const e = this.gameAndCharsEvent('onGamePause', ev()); if (e.cancelled) return; this.persistentUpdate = false; this.paused = true; this.openSubState(new host.PauseSubState()); }
  _setSub(s) {
    const hold = s && this.paused && !this._held; if (hold) { this._froze = !(s instanceof GameOverSubstate); if (this._froze) host.freeze(); } // before create(), whose tweens must run
    super._setSub(s);
    if (hold) { this._held = true; this._playing = this._all.filter(x => x && x.playing); for (const x of this._playing) x.pause(); }
    else if (!s && this.paused) { this.paused = false; this.persistentUpdate = true; this._held = false; if (this._froze) host.thaw(); const p = this._playing || []; if (p.length) playTogether(p, this.inst._offset); for (const x of p) x.paused = false; this.gameAndCharsCall('onSubstateClose'); }
  }
  updateIconPositions() { const hb = this.healthBar, p = hb.percent, c = hb.x + hb.width * (1 - p / 100); this.iconP1.x = c - 26; this.iconP2.x = c - (this.iconP2.width - 26); this.iconP1.health = p / 100; this.iconP2.health = 1 - p / 100; }
  updateRatingStuff() { const r = this.curRating || { rating: '[N/A]', color: 0xFF888888 }, a = this.accuracy, set = (t, v) => { if (t && t.text !== v) t.text = v; }; set(this.scoreTxt, 'Score:' + this.songScore); set(this.missesTxt, (this.comboBreaks ? 'Combo Breaks:' : 'Misses:') + this.misses); set(this.accuracyTxt, `Accuracy:${a < 0 ? '-%' : Math.floor(a * 10000 + 0.5) / 100 + '%'} - ${r.rating}`); }
  update(dt) {
    this.scripts.call('update', [dt]); const base = () => { CState.prototype.update.call(this, dt); this.scripts.call('postUpdate', [dt]); }; if (this.inCutscene) { base(); return; }
    if (this.updateRatingStuff) this.updateRatingStuff();
    if (ctx.game.settings.camZooms && this.camZooming) { const b = Conductor.getBeats(this.camZoomingEvery, this.camZoomingInterval, this.camZoomingOffset); if (this.camZoomingLastBeat !== b) { this.camZoomingLastBeat = b; this.doBopZoom(); } }
    if (this.doIconBop) for (const i of this.iconArray) if (i.updateBump) i.updateBump(); if (this.updateIconPositions) this.updateIconPositions();
    if (this.startingSong) { if (this.startedCountdown && (Conductor.songPosition += dt * 1000) >= 0) this.startSong(); } else if (this._ff != null) Conductor.songPosition = this._ff += dt * 1000; else if (this.inst.playing) Conductor.songPosition = this.inst.time;
    while (this.events.length && this.events[this.events.length - 1].time <= Conductor.songPosition) this.executeEvent(this.events.pop());
    if (controls.PAUSE_P && this.startedCountdown && this.canPause && !this.subState) this.pauseGame(); if (this.generatedMusic) this.moveCamera(); if (this.camZooming) this.updateCamZoom();
    if (this.startedCountdown && controls.RESET_P) this.gameOver(); if (this.health <= 0 && this.canDie) this.gameOver(this.boyfriend); else if (this.health >= this.maxHealth && this.canDadDie) this.gameOver(this.dad);
    if (!this.inCutscene && !this.paused) this.strumLines.members.forEach((l, i) => l && l.updateInput(i)); base();
  }
  updateCamZoom() { if (this.useCamZoomMult) { this.camZoomingMult = fpsLerp(this.camZoomingMult, this.defaultZoom, this.camZoomLerp); const d = this.camZoomingMult - this.defaultZoom; this.camGame.zoomMultiplier = d * this.camGameZoomMult + this.defaultZoom; this.camHUD.zoomMultiplier = d * this.camHUDZoomMult + this.defaultZoom; } this.camGame.zoom = fpsLerp(this.camGame.zoom, this.defaultCamZoom, this.camGameZoomLerp); this.camHUD.zoom = fpsLerp(this.camHUD.zoom, this.defaultHudZoom, this.camHUDZoomLerp); }
  doBopZoom() { const e = this.gameAndCharsEvent('onBopZoom', ev({ useZoomMultiplier: this.useCamZoomMult, maxZoomMultiplier: this.maxCamZoomMult, zoomStrength: this.camZoomingStrength })); if (!e.cancelled) { if (e.useZoomMultiplier) { if (this.camZoomingMult < e.maxZoomMultiplier) this.camZoomingMult += e.zoomStrength; } else if (this.camGame.zoom < this.maxCamZoom) { this.camGame.zoom += this.camGameZoomMult * e.zoomStrength; this.camHUD.zoom += this.camHUDZoomMult * e.zoomStrength; } } this.gameAndCharsEvent('onPostBopZoom', e); }
  getCharactersCamPos(chars, pos) { pos = pos || new Point(); let n = 0, x = 0, y = 0; for (const c of chars) if (c) { const p = c.getCameraPosition(); x += p.x; y += p.y; n++; } if (n) pos.set(pos.x + x / n, pos.y + y / n); return { pos, amount: n }; }
  getStrumlineCamPos(i, pos) { return this.getCharactersCamPos(this._line(i).characters, pos); }
  moveCamera() { const l = this._line(this.curCameraTarget); if (!l) return; const d = this.getStrumlineCamPos(this.curCameraTarget); d.pos.add(this.cameraFocusOffset.x, this.cameraFocusOffset.y); if (d.amount > 0) { const e = this.gameAndCharsEvent('onCameraMove', ev({ position: d.pos, strumLine: l, focusedCharacters: d.amount })); if (!e.cancelled) this.camFollow.setPosition(e.position.x, e.position.y); } }
  _follow(p0, steps, ease, dir) {
    const cam = this.camGame, f = this.camFollow; if (p0 === false) { cam.snapToTarget(); return; } if (ease == null || ease === 'CLASSIC') return; cam.followEnabled = false;
    this.eventsTween.set('cameraMovement', FlxTween.tween(cam.scroll, { x: f.x - cam.width / 2, y: f.y - cam.height / 2 }, Conductor.stepCrochet / 1000 * (steps ?? 4), { ease: easeOf(ease, dir), onComplete: () => { cam.followEnabled = true; } }));
  }
  _stopFollow() { const t = this.eventsTween.get('cameraMovement'); if (t) { this.camGame.followEnabled = true; t.cancel(); } }
  executeEvent(event) {
    if (!event || !event.params) return; const e = this.gameAndCharsEvent('onEvent', ev({ event })); if (e.cancelled) return; event = e.event; const p = event.params, cg = this.camGame, ch = this.camHUD, step = Conductor.stepCrochet / 1000;
    switch (event.name) {
      case 'HScript Call': { const args = String(p[1] ?? '').split(','); for (const k of [this.scripts, this.stateScripts, ...[...this._chars()].map(c => c.scripts)]) { k.call(p[0], args); const f = k.pub.get(p[0]); if (typeof f === 'function' && !k.scripts.some(s => s.publics.has(p[0]))) try { f(...args); } catch (x) { report(p[0], x); } } break; }
      case 'Camera Movement': this._stopFollow(); this.curCameraTarget = p[0]; this.cameraFocusOffset.set(p[5] || 0, p[6] || 0); this.moveCamera(); if (this._line(p[0])) this._follow(p[1], p[2], p[3], p[4]); break;
      case 'Camera Position': this._stopFollow(); this.curCameraTarget = -1; if (p[6] === true) this.camFollow.setPosition(this.camFollow.x + p[0], this.camFollow.y + p[1]); else this.camFollow.setPosition(p[0], p[1]); this._follow(p[2], p[3], p[4], p[5]); break;
      case 'Add Camera Zoom': (p[1] === 'camHUD' ? ch : cg).zoom += p[0]; break;
      case 'Camera Bop': if (this.useCamZoomMult) this.camZoomingMult += p[0]; else { cg.zoom += p[0] * this.camZoomingStrength; ch.zoom += p[0] * this.camZoomingStrength; } break;
      case 'Camera Zoom': {
        const hud = p[2] === 'camHUD', cam = hud ? ch : cg, key = (hud ? 'camHUD' : 'camGame') + '.zoom', set = v => { if (hud) this.defaultHudZoom = v; else this.defaultCamZoom = v; }, old = this.eventsTween.get(key); if (old) old.cancel(); let z = p[1] * (p[6] === 'direct' ? 1 : this.stage.defaultZoom); if (p[7] === true) z *= cam.zoom;
        if (p[0] === false) { cam.zoom = z; set(z); } else if (p[4] === 'CLASSIC') set(z); else this.eventsTween.set(key, FlxTween.tween(cam, { zoom: z }, step * p[3], { ease: easeOf(p[4], p[5]), onUpdate: () => set(cam.zoom), onComplete: () => set(z) })); break;
      }
      case 'Camera Modulo Change': this.camZoomingInterval = p[0]; this.camZoomingStrength = p[1]; if (p[2] != null) this.camZoomingEvery = /^(STEP|MEASURE)$/i.test(p[2]) ? p[2].toUpperCase() : 'BEAT'; if (p[3] != null) this.camZoomingOffset = p[3]; break;
      case 'Camera Flash': { if (!ctx.game.settings.flashing) break; const cam = p[3] === 'camHUD' ? ch : cg; if (p[0]) cam.fade(p[1], step * p[2], false, () => { cam._fxFadeAlpha = 0; }, true); else cam.flash(p[1], step * p[2], null, true); break; }
      case 'Scroll Speed Change': { const t = this.eventsTween.get('scrollSpeedTween'); if (t) t.cancel(); let v = p[1]; if (p[5] === true) v *= this.scrollSpeed; if (p[0] === false) this.scrollSpeed = v; else this.eventsTween.set('scrollSpeedTween', FlxTween.tween(this, { scrollSpeed: v }, step * p[2], { ease: easeOf(p[3], p[4]) })); break; }
      case 'Alt Animation Toggle': { const l = this._line(p[2]); if (l) { l.altAnim = !!p[0]; for (const c of l.characters) if (c) c.idleSuffix = p[1] ? l.defaultAnimSuffix : ''; } break; }
      case 'Play Animation': { const l = this._line(p[0]); if (l) for (const c of l.characters) if (c && c.hasAnim(p[1])) c.playAnim(p[1], p[2], p[3] == null || p[3] === 'NONE' ? 'NONE' : p[3]); break; }
    }
    this.gameAndCharsEvent('onPostEvent', e);
  }
  goodNoteHit(line, n) {
    if (!n || n.wasGoodHit) return; n.wasGoodHit = true; const human = !line.cpu, r = this.ratingManager.judgeNote(botplay() ? 0 : Math.abs(Conductor.songPosition - n.strumTime)), sus = n.isSustainNote, st = line.members[n.strumID];
    const e = noteEvent({ animCancelled: false, strumGlowCancelled: false, deleteNote: !sus, unmuteVocals: true, enableCamZooming: true, autoHitLastSustain: true, clipSustain: true, misses: human && !!r.breaksCombo, countAsCombo: human && !sus, countScore: human && !sus, showRating: null, displayRating: null, displayCombo: null, note: n, characters: line.characters, player: human, noteType: n.noteType, animSuffix: n.animSuffix ?? (st ? st.animSuffix : line.animSuffix), ratingPrefix: 'game/score/', ratingSuffix: '', direction: n.strumID, score: human ? r.score : 0, accuracy: human && !sus ? r.accuracy : null, healthGain: human ? r.health : 0, rating: r.name, showSplash: human && ctx.game.settings.splashes && !sus && !!r.splash, numScale: null, numAntialiasing: null, ratingScale: null, ratingAntialiasing: null, forceAnim: true, healthIcon: human ? this.iconP1 : this.iconP2, charsComboAnim: human });
    this.scripts.event(human ? 'onPlayerHit' : 'onDadHit', e); line.onHit(e); this.gameAndCharsEvent('onNoteHit', e); n.noSustainClip = !e.clipSustain;
    if (!e.cancelled) {
      if (!sus) {
        if (e.countScore) this.songScore += e.score; if (e.accuracy != null) { this.accuracyPressedNotes++; this.totalAccuracyAmount += e.accuracy; this.updateRating(); } if (e.misses) { this.combo = 0; this.misses++; } else if (e.countAsCombo) this.combo++;
        if (e.showRating || (e.showRating == null && e.player)) { if (this.defaultDisplayCombo) this._popup('combo', e); this._numbers(e); this.displayRating(e.rating, e); this.ratingNum++; } if (e.player) this.hits.set(r.name, (this.hits.get(r.name) || 0) + 1);
      }
      line.addHealth(e.healthGain); if (!e.animCancelled) for (const c of e.characters) if (c) c.playSingAnim(e.direction, e.animSuffix, 'SING', e.forceAnim); const s = n.__strum || st; if (s) { if (!e.strumGlowCancelled) s.press(n.strumTime); if (e.showSplash) this.splashHandler.showSplash(n.splash, s); }
    }
    if (e.unmuteVocals) { this.vocals.volume = 1; line.vocals.volume = 1; } if (e.enableCamZooming) this.camZooming = true; if (e.deleteNote) line.deleteNote(n); else n.updateSustainClip(); this.gameAndCharsEvent('onPostNoteHit', e);
  }
  noteMiss(line, n, dir, player) {
    const has = !!n, id = has ? this.strumLines.members.indexOf(line) : player, d = has ? n.strumID : dir; if (id == null || d == null || id < 0) return;
    if (has && n.isSustainNote) { line.deleteNote(n); const sp = n.sustainParent; if (!sp || !sp.wasGoodHit) return; sp.wasGoodHit = false; sp.tooLate = true; n = sp; n._sus = true; }
    const e = noteEvent({ animCancelled: false, deleteNote: true, stunned: true, resetCombo: true, playMissSound: true, note: n || null, score: -10, misses: 1, muteVocals: this.muteVocalsOnMiss, healthGain: has ? (n._sus ? -0.1425 : -0.0475) : -0.04, missSound: 'sounds/missnote' + (1 + Math.floor(Math.random() * 3)) + '.ogg', missVolume: 0.1 + Math.random() * 0.1, ghostMiss: !has, gfSad: this.combo > 5, gfSadAnim: 'sad', forceGfAnim: true, forceAnim: true, animSuffix: 'miss', characters: line.characters, playerID: id, noteType: has ? n.noteType : null, direction: d, accuracy: 0 });
    this.gameAndCharsEvent('onPlayerMiss', e); line.onMiss(e);
    if (!e.cancelled) {
      line.addHealth(e.healthGain); const g = this.gf; if (g && e.gfSad && g.hasAnim(e.gfSadAnim)) g.playAnim(e.gfSadAnim, e.forceGfAnim, 'MISS'); if (e.resetCombo) this.combo = 0; this.songScore += e.score; this.misses += e.misses; if (e.playMissSound) FlxG.sound.play(e.missSound, e.missVolume); if (e.muteVocals) { this.vocals.volume = 0; line.vocals.volume = 0; }
      if (e.accuracy != null) { this.accuracyPressedNotes++; this.totalAccuracyAmount += e.accuracy; this.updateRating(); } if (!e.animCancelled) for (const c of e.characters) if (c) { if (e.stunned) c.stunned = true; c.playSingAnim(e.direction, e.animSuffix, 'MISS', e.forceAnim); } if (e.deleteNote && has) line.deleteNote(n);
    } else if (has && e.deleteNote) line.deleteNote(n);
    this.gameAndCharsEvent('onPostPlayerMiss', e);
  }
  _popup(name, h, o = {}) {
    const G = this.comboGroup, s = G.recycleLoop(), R = Math.random, num_ = !!o.num, e = ev({ ratingSprite: num_ || name === 'combo' ? null : s, numberSprite: num_ ? s : null, comboSprite: name === 'combo' ? s : null, sprite: s, numScale: 0.5, numAntialiasing: true, ratingScale: 0.7, ratingAntialiasing: true, ratingPrefix: 'game/score/', ratingSuffix: '', acceleration: num_ ? 200 + R() * 100 : 550, velocity: num_ ? new Point(-5 + R() * 10, 140 + R() * 20) : new Point(R() * 10, 140 + R() * 35), tweenDuration: 0.2, startDelay: Conductor.crochet * (num_ ? 0.002 : 0.001), displayRating: h.displayRating ?? this.defaultDisplayRating, displayNumbers: true, displayCombo: h.displayCombo ?? this.defaultDisplayCombo, resetSprite: true, playTween: true, numSpacing: num_ ? 43 : null, position: num_ ? new Point(-90, 80) : new Point(-40, -60), rating: name });
    this.gameAndCharsEvent('onRatingsShown', e); if (e.cancelled || (!num_ && name !== 'combo' && !e.displayRating) || (num_ && !e.displayNumbers)) { s.kill(); return; }
    const pre = e.ratingPrefix == null || e.ratingPrefix === 'game/score/' ? h.ratingPrefix : e.ratingPrefix, suf = !e.ratingSuffix ? h.ratingSuffix : e.ratingSuffix, sc = num_ ? h.numScale ?? e.numScale : h.ratingScale ?? e.ratingScale;
    s.loadAnimatedGraphic('images/' + (pre ?? '') + (num_ ? 'num' + o.num : name === 'combo' ? name : e.rating) + (suf ?? '')); s.alpha = 1; s.angle = 0; s.color = -1; s.velocity.set(0, 0); s.acceleration.set(0, 0); s.setPosition(G.x + e.position.x + (num_ ? e.numSpacing * o.i : 0), G.y + e.position.y);
    s.acceleration.y = e.acceleration; s.velocity.y = -e.velocity.y; s.velocity.x = num_ ? e.velocity.x : -e.velocity.x; s.scale.set(sc, sc); s.antialiasing = (num_ ? h.numAntialiasing : h.ratingAntialiasing) ?? (num_ ? e.numAntialiasing : e.ratingAntialiasing); s.updateHitbox(); FlxTween.cancelTweensOf(s);
    if (e.playTween) e.tween = FlxTween.tween(s, { alpha: 0 }, e.tweenDuration, { startDelay: e.startDelay, onComplete: () => s.kill() }); this.gameAndCharsEvent('onPostRatingsShown', e);
  }
  displayRating(name, h = {}) { this._popup(name, h); } displayCombo(h = {}) { this._popup('combo', h); }
  _numbers(h) { if (this.minDigitDisplay >= 0 && (this.combo === 0 || this.combo >= this.minDigitDisplay)) [...String(this.combo).padStart(3, '0')].forEach((c, i) => this._popup('num', h, { num: c, i })); }
  deleteNote(n) { if (n.strumLine) n.strumLine.deleteNote(n); }
  stepHit(n) { super.stepHit(n); for (const c of this._chars()) if (!this.members.includes(c)) c.stepHit(n); this.scripts.call('stepHit', [n]); } measureHit(n) { super.measureHit(n); this.scripts.call('measureHit', [n]); }
  beatHit(n) { super.beatHit(n); if (this.doIconBop) for (const i of this.iconArray) if (i.bump) i.bump(); this.scripts.call('beatHit', [n]); }
  gameOver(char = null, death = null, song = null, loss = null, retry = null) {
    if (this._over) return; const c = char || this.boyfriend, e = this.gameAndCharsEvent('onGameOver', ev({ x: c ? c.x : 0, y: c ? c.y : 0, character: c, deathCharID: death ?? (c ? c.gameOverCharacter : 'bf-dead'), isPlayer: c ? c.isPlayer : true, gameOverSong: song ?? this.gameOverSong, lossSFX: loss ?? this.lossSFX, retrySFX: retry ?? this.retrySFX })); if (e.cancelled) return;
    this._over = true; if (char) char.stunned = true; this.persistentUpdate = this.persistentDraw = false; this.paused = true; for (const s of this._all) s.stop(); PlayState.deathCounter++; this.openSubState(new GameOverSubstate(e.x, e.y, e.deathCharID, e.isPlayer, e.gameOverSong, e.lossSFX, e.retrySFX)); this.gameAndCharsEvent('onPostGameOver', e);
  }
  endSong() { if (this.endingSong || this.gameAndCharsEvent('onSongEnd', ev()).cancelled) return; this.endingSong = true; this.canPause = false; for (const s of this._all) { s.onComplete = null; s.stop(); } if (this.validScore && !botplay()) host.saveScore(PlayState.SONG.meta.name, PlayState.difficulty, { score: this.songScore, misses: this.misses, accuracy: this.accuracy }); this.startCutscene('end-', this.endCutscene, () => this.nextSong()); }
  nextSong() {
    if (PlayState.isStoryMode) { PlayState.campaignScore += this.songScore; PlayState.campaignMisses += this.misses; PlayState.storyPlaylist.shift(); if (PlayState.storyPlaylist.length) { this.registerSmoothTransition(); PlayState.__loadSong(PlayState.storyPlaylist[0], PlayState.difficulty); FlxG.switchState(new PlayState()); return; } FlxG.switchState(new host.classes.StoryMenuState()); return; }
    FlxG.switchState(new host.classes.FreeplayState());
  }
  registerSmoothTransition() { const c = this.camGame, f = this.camFollow; PlayState.smoothTransitionData = { stage: this.curStage, camX: c.scroll.x, camY: c.scroll.y, camFollowX: f.x, camFollowY: f.y, camZoom: c.zoom, skipTransIn: true }; host.skipTransOut = host.skipTransIn = true; this.gameAndCharsCall('onRegisterSmoothTransition'); }
  destroy() { this.scripts.destroy(); for (const s of this._all) if (s) { s.onComplete = null; s.destroy(); } super.destroy(); if (PlayState.instance === this) PlayState.instance = null; if (host.music === this.inst) host.music = null; }
  static loadSong(n, d = 'hard', v = null, opp = false) { PlayState.opponentMode = v === true || opp === true; PlayState.isStoryMode = false; PlayState.__loadSong(n, d); }
  static loadWeek(w, d = 'hard') { PlayState.storyWeek = w; PlayState.storyPlaylist = w.songs.map(s => s.name); PlayState.isStoryMode = true; PlayState.campaignScore = PlayState.campaignMisses = 0; PlayState.opponentMode = false; PlayState.__loadSong(PlayState.storyPlaylist[0], d); }
  static __loadSong(n, d) { d = d || 'hard'; if (!find(`songs/${n}/charts/${d}.json`)) { const m = songMeta(n).difficulties.find(x => find(`songs/${n}/charts/${x}.json`)); if (m) d = m; } PlayState.difficulty = d; PlayState.seenCutscene = false; PlayState.deathCounter = 0; PlayState.SONG = parseChart(n, d); }
}
Object.assign(PlayState, { instance: null, SONG: null, isStoryMode: false, storyWeek: null, storyPlaylist: [], storyVariations: [], difficulty: 'hard', variation: null, fromMods: true, chartingMode: false, opponentMode: false, coopMode: false, deathCounter: 0, smoothTransitionData: null, campaignScore: 0, campaignMisses: 0, daPixelZoom: 6, seenCutscene: false });

// ---------------------------------------------------------------- cutscenes and game over
class Cutscene extends SubState {
  constructor(script, video, done) { super(false); this.sc = script; this.path = video; this.done = done; this.game = PlayState.instance; }
  create() { if (this.sc) { this.stateScripts.add(this.sc); this.stateScripts.load(); this.call('create'); return; } this.cam = new CCamera(); this.cam.bgColor = 0xFF000000 | 0; host.addCamera(this.cam, false); this.cameras = [this.cam]; const v = this.video = new host.classes.FlxVideoSprite(); v.bitmap.onFormatSetup.add(() => { v.setGraphicSize(W, H); v.updateHitbox(); v.screenCenter(); }); v.bitmap.onEndReached.add(() => this.close()); this.add(v); if (v.load(this.path)) v.play(); else this.close(); }
  update(dt) { super.update(dt); if (this.video && controls.ACCEPT_P) this.close(); }
  startVideo(p, cb) { const v = new host.classes.FlxVideoSprite(); v.bitmap.onEndReached.add(() => { this.remove(v); v.destroy(); if (cb) cb(); }); this.add(v); if (v.load(p)) v.play(); else if (cb) cb(); }
  close() { if (this._closed) return; this._closed = true; super.close(); }
  destroy() { if (this.cam) host.removeCamera(this.cam); super.destroy(); const d = this.done; this.done = null; if (d && !host.busy) d(); }
}
export class GameOverSubstate extends SubState {
  constructor(x, y, char, player = true, song, loss, retry) { super(false); Object.assign(this, { x, y, characterName: char || 'bf-dead', player, gameOverSong: song || 'gameOver', lossSFXName: loss || 'gameOverSFX', retrySFX: retry || 'gameOverEnd', gameOverSongBPM: 100, isEnding: false, game: PlayState.instance }); }
  create() {
    GameOverSubstate.instance = this; const s = this.script = Script.create(GameOverSubstate.script); if (s) { s.setParent(this); s.load(); }
    const e = ev({ x: this.x, y: this.y, character: this.characterName, player: this.player, gameOverSong: this.gameOverSong, bpm: this.gameOverSongBPM, lossSFX: this.lossSFXName, retrySFX: this.retrySFX }); if (s) s.call('create', [e]);
    this.characterName = e.character; this.gameOverSong = e.gameOverSong; this.gameOverSongBPM = e.bpm; this.lossSFXName = e.lossSFX; this.retrySFX = e.retrySFX; if (this.off = e.cancelled) return;
    const c = this.character = new Character(e.x, e.y, this.characterName, e.player); c.danceOnBeat = false; c.playAnim('firstDeath'); this.add(c); const p = c.getCameraPosition(); this.camFollow = new FlxSprite(p.x, p.y); this.camFollow.frame = null; host.camera.followEnabled = true; host.camera.target = this.camFollow; this.lossSnd = FlxG.sound.play('sounds/' + this.lossSFXName + '.ogg'); Conductor.changeBPM(this.gameOverSongBPM); this.cancelConductorUpdate = true; if (s) s.call('postCreate');
  }
  update(dt) {
    super.update(dt); if (this.script) this.script.call('update', [dt]); if (this.off) return; if (controls.ACCEPT_P) this.end(); if (controls.BACK_P && !this.isEnding) { const e = ev(); if (this.script) this.script.call('onReturnToMenu', [e]); if (!e.cancelled) { if (host.music) host.music.stop(); FlxG.switchState(new host.classes.FreeplayState()); } }
    const c = this.character; if (!this.isEnding && !this.started && (!this.lossSnd.playing || (c.getAnimName() === 'firstDeath' && c.isAnimFinished()))) { this.started = true; const e = ev(); if (this.script) this.script.call('deathStart', [e]); if (e.cancelled) return; host.playMusic('music/' + this.gameOverSong + '.ogg'); c.playAnim('deathLoop', true, 'DANCE'); this.cancelConductorUpdate = false; }
  }
  beatHit(n) { super.beatHit(n); if (this.script) this.script.call('beatHit', [n]); } stepHit(n) { super.stepHit(n); if (this.script) this.script.call('stepHit', [n]); }
  end() { if (this.isEnding) return; this.isEnding = true; const e = ev(); if (this.script) this.script.call('onEnd', [e]); if (e.cancelled) return; this.character.playAnim('deathConfirm', true); if (host.music) host.music.stop(); const s = FlxG.sound.play('sounds/' + this.retrySFX + '.ogg'), len = s.length / 1000 || 2, w = len - 0.7 < 0.5 ? 0 : 0.7; new FlxTimer().start(w, () => host.camera.fade(0xFF000000 | 0, w ? len - 0.7 : len, false, () => { host.skipTransOut = true; FlxG.switchState(new PlayState()); })); }
  destroy() { if (this.script) this.script.destroy(); super.destroy(); GameOverSubstate.instance = null; }
}
GameOverSubstate.script = 'data/scripts/gameOver'; GameOverSubstate.instance = null;
