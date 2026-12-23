// PlayState: shared gameplay for Psych Engine and V-Slice mods.
import { W, H, TweenManager, TimerManager, clamp, lerp, formatTime, loadImage, parseColor, cssColor, prewarmImages } from './util.js';
import { Sprite, Group, Text, Camera, Bar, VideoSprite, loadSparrow, gridFrames, Frame } from './gfx.js';
import { Character, SING } from './character.js';
import { NoteSkin, Strum, Note, NotesLayer } from './notes.js';
import { SongPlayer } from './audio.js';

export const HIT_WINDOWS = { sick: 45, good: 90, bad: 135, shit: 166 };

export class PlayState {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg;
    this.fmt = cfg.format; this.mod = cfg.mod; this.paths = cfg.paths;
    this.settings = game.settings;
    this.tweens = new TweenManager(); this.timers = new TimerManager();
    this.root = new Group();
    this.camGame = new Camera('camGame'); this.camHUD = new Camera('camHUD'); this.camOther = new Camera('camOther');
    this.cameras = [this.camGame, this.camHUD, this.camOther];
    this.camGame.bgColor = '#000';
    this.hooks = [];
    this.notes = [];          // spawned notes, newest first (Psych "notes" group order)
    this.unspawnNotes = [];   // all notes sorted by time
    this.allNotes = [];
    this.events = [];
    this.health = 1; this.songScore = 0; this.songMisses = 0; this.songHits = 0; this.combo = 0; this.totalPlayed = 0; this.totalNotesHit = 0;
    this.ratingPercent = 0; this.ratingName = '?'; this.ratingFC = '';
    this.songPosition = -5000; this.songLength = 0; this.startedSong = false; this.endingSong = false;
    this.curStep = -1; this.curBeat = -1; this.curSection = 0; this.curDecStep = 0; this.curDecBeat = 0;
    this.paused = false; this.isDead = false; this.canPause = true;
    this.cpuControlled = !!this.settings.botplay;
    this.downscroll = !!this.settings.downscroll;
    this.middlescroll = false;
    this.camZooming = false; this.camZoomingMult = 1; this.camZoomingDecay = 1; this.defaultCamZoom = 1; this.cameraSpeed = 1;
    this.isCameraOnForcedPos = false;
    this.camFollow = { x: 0, y: 0 };
    this.skipCountdown = false; this.skipArrowStartTween = false;
    this.showRating = true; this.showComboNum = true; this.showCombo = false;
    this.songSpeed = 1; this.playbackRate = 1;
    this.keysHeld = [false, false, false, false];
    this.singAnimations = SING.slice();
    this.variables = new Map();
    this.introSoundsSuffix = '';
    this.stageUI = 'normal';
    this.stopped = false;
    this.lyricsSpr = null;
    this.vars = {};
    // V-Slice camera model
    this.currentCameraZoom = 1; this.cameraBopMultiplier = 1; this.defaultHUDCameraZoom = 1;
    this.cameraBopIntensity = 1.015; this.hudCameraZoomIntensity = 0.03; this.cameraZoomRate = 4;
    this.cameraFollowPoint = { x: 0, y: 0 };
    this.scoreHidden = false;
  }

  // ------------------------------------------------------------------ helpers
  add(o) { return this.root.add(o); }
  insert(i, o) { return this.root.insert(i, o); }
  remove(o) { return this.root.remove(o); }
  get members() { return this.root.members; }
  refresh() { // V-Slice: stable sort by zIndex
    const m = this.root.members.map((o, i) => ({ o, i }));
    m.sort((a, b) => (a.o.zIndex || 0) - (b.o.zIndex || 0) || a.i - b.i);
    this.root.members = m.map(x => x.o);
  }
  call(name, ...args) {
    let ret;
    for (const h of this.hooks) {
      const f = h[name];
      if (typeof f !== 'function') continue;
      try {
        const r = f.call(h, this, ...args);
        if (r && typeof r.then === 'function') { (this.pending = this.pending || []).push(r.catch(e => console.error(`[script ${h.name || '?'}] ${name}:`, e))); continue; }
        if (r === false || r === 'stop') ret = false;
      } catch (e) { console.error(`[script ${h.name || '?'}] ${name}:`, e); }
    }
    return ret;
  }
  async loadImg(key) { const u = this.paths.imageUrl(key); return u ? loadImage(u) : null; }
  async sprite(key, x = 0, y = 0) { const s = new Sprite(x, y); const im = await this.loadImg(key); if (im) s.loadGraphic(im); return s; }
  async sparrow(key) { const iu = this.paths.imageUrl(key), xu = this.paths.xmlUrl(key); return iu && xu ? loadSparrow(iu, xu) : []; }
  playSound(key, vol = 1) { const u = this.paths.soundUrl(key); if (u) this.game.audio.playUrl(u, vol * (this.settings.sfxVolume ?? 1)); }

  // ------------------------------------------------------------------ conductor
  buildConductor(bpmChanges) {
    // bpmChanges: [{time, bpm}] sorted; compute step positions
    const list = [];
    let step = 0, lastT = 0, lastBpm = bpmChanges[0] ? bpmChanges[0].bpm : 100;
    for (const c of bpmChanges) {
      step += (c.time - lastT) / (60000 / lastBpm / 4);
      list.push({ time: c.time, step: list.length ? step : 0, bpm: c.bpm });
      lastT = c.time; lastBpm = c.bpm;
    }
    if (!list.length) list.push({ time: 0, step: 0, bpm: 100 });
    list[0].time = Math.min(list[0].time, 0); list[0].step = 0;
    this.bpmMap = list;
    this.bpm = list[0].bpm;
  }
  changeAt(time) { let c = this.bpmMap[0]; for (const b of this.bpmMap) if (time >= b.time) c = b; return c; }
  stepAt(time) { const c = this.changeAt(time); return c.step + (time - c.time) / (60000 / c.bpm / 4); }
  get crochet() { return 60000 / this.bpm; }
  get stepCrochet() { return 60000 / this.bpm / 4; }

  // ------------------------------------------------------------------ loading
  async load(progress = () => { }) {
    const cfg = this.cfg;
    this.chart = cfg.chart;
    this.buildConductor(this.chart.bpmChanges);
    this.songSpeed = this.chart.speed;
    this.baseSpeed = this.chart.speed;
    this.sections = this.chart.sections || null;

    // audio
    progress('audio');
    const audio = this.game.audio;
    const bufs = await Promise.all([cfg.instUrl, ...(cfg.voiceUrls || [])].map(u => audio.load(u)));
    this.song = new SongPlayer(audio, bufs);
    this.songLength = this.song.length || (this.chart.notes.length ? this.chart.notes[this.chart.notes.length - 1].time + 2000 : 60000);
    this.realSongLength = this.songLength;

    // stage + characters
    progress('characters');
    this.stage = cfg.stage;
    this.gfGroup = new Group(this.stage.gf[0], this.stage.gf[1]);
    this.dadGroup = new Group(this.stage.dad[0], this.stage.dad[1]);
    this.boyfriendGroup = new Group(this.stage.bf[0], this.stage.bf[1]);
    this.charCache = new Map();
    const [bf, dad, gf] = await Promise.all([
      this.loadCharacter(cfg.chars.bf, 'bf'), this.loadCharacter(cfg.chars.dad, 'dad'),
      cfg.chars.gf && !this.stage.hideGF ? this.loadCharacter(cfg.chars.gf, 'gf') : null]);
    this.boyfriend = bf; this.dad = dad; this.gf = gf;
    this.placeCharacter(bf, 'bf'); this.placeCharacter(dad, 'dad'); if (gf) this.placeCharacter(gf, 'gf');
    for (const c of [bf, dad, gf]) if (c) c._placed = true;
    this.boyfriendGroup.add(bf); this.dadGroup.add(dad); if (gf) this.gfGroup.add(gf);
    if (this.stage.hideGF) this.gfGroup.visible = false;

    // note skin
    progress('notes');
    this.noteSkin = await cfg.loadSkin(this);
    this.extraSkins = cfg.loadExtraSkins ? await cfg.loadExtraSkins(this) : {};
    const texSkins = new Map();
    Note.textureSkin = tex => {
      if (!texSkins.has(tex)) {
        const e = { skin: null }; texSkins.set(tex, e);
        if (cfg.loadTextureSkin) cfg.loadTextureSkin(tex).then(sk => { e.skin = sk; }).catch(err => console.warn('note texture', tex, err));
      }
      return texSkins.get(tex);
    };

    // build scene
    this.defaultCamZoom = this.stage.zoom;
    this.camGame.zoom = this.stage.zoom;
    this.currentCameraZoom = this.stage.zoom;
    if (this.fmt === 'vslice') {
      this.stageGroup = new Group();
      for (const p of this.stage.propSprites || []) this.stageGroup.add(p);
      this.boyfriendGroup.zIndex = this.stage.zBF ?? 300; this.dadGroup.zIndex = this.stage.zDad ?? 200; this.gfGroup.zIndex = this.stage.zGF ?? 100;
      this.stageGroup.add(this.gfGroup); this.stageGroup.add(this.dadGroup); this.stageGroup.add(this.boyfriendGroup);
      this.stageGroup.sortByZ();
      this.add(this.stageGroup);
    } else {
      for (const p of this.stage.propSprites || []) this.add(p);
      if (this.stage.layout) {
        // Psych 1.0 stage objects, with the characters wherever the JSON puts them
        const grp = { gf: this.gfGroup, dad: this.dadGroup, bf: this.boyfriendGroup };
        for (const o of this.stage.layout) {
          if (typeof o === 'string') { this.add(grp[o]); delete grp[o]; continue; }
          this.add(o); if (o.stageName) this.variables.set(o.stageName, o);
        }
        for (const k of ['gf', 'dad', 'bf']) if (grp[k]) this.add(grp[k]);
      } else { this.add(this.gfGroup); this.add(this.dadGroup); this.add(this.boyfriendGroup); }
    }
    this.comboGroup = new Group(); this.comboGroup.cameras = [this.camHUD];
    this.noteGroup = new Group(); this.noteGroup.cameras = [this.camHUD];
    this.uiGroup = new Group(); this.uiGroup.cameras = [this.camHUD];
    this.add(this.comboGroup); this.add(this.noteGroup); this.add(this.uiGroup);

    this.buildStrums();
    this.notesLayer = new NotesLayer(this);
    this.grpNoteSplashes = new Group();
    this.noteGroup.add(this.notesLayer);
    this.noteGroup.add(this.grpNoteSplashes);
    this.buildNotes();
    await this.buildHUD();
    progress('scripts');
    this.hooks = await cfg.createHooks(this);
    this.call('onCreate');
    this.cameraSetup();
    this.call('onCreatePost');
    if (this.pending && this.pending.length) await Promise.allSettled(this.pending);
    this.pending = [];
    this.updateHUD(0);
    prewarmImages(this.cameras.map(c => c.ctx));
    // sound effects used mid-song: decode now instead of on first use
    await Promise.all(['missnote1', 'missnote2', 'missnote3', 'hitsound', 'mirror_break', 'scrollMenu']
      .map(k => this.paths.soundUrl(k)).filter(Boolean).map(u => this.game.audio.load(u)));
  }

  async loadCharacter(name, type) {
    const key = type + ':' + name;
    if (this.charCache.has(key)) return this.charCache.get(key);
    const p = Character.load(this.mod, name, type === 'bf', this.fmt, this.paths).then(c => {
      if (this.fmt === 'psych') c.danceEvery = c.danceIdle ? 1 : 2;
      if (this.cfg.characterHooks) c.hooks = this.cfg.characterHooks(this, c, type);
      (this.charReady = this.charReady || new Map()).set(key, c);
      return c;
    });
    this.charCache.set(key, p);
    return p;
  }
  placeCharacter(c, type) {
    const g = type === 'bf' ? this.stage.bf : type === 'dad' ? this.stage.dad : this.stage.gf;
    if (this.fmt === 'psych') {
      c.x = g[0] + c.positionArray[0]; c.y = g[1] + c.positionArray[1];
    } else {
      // V-Slice: position is the character's bottom-centre
      c.x = g[0] - c.width / 2 + c.globalOffsets[0];
      c.y = g[1] - c.height + c.globalOffsets[1];
      const co = type === 'bf' ? this.stage.bfCam : type === 'dad' ? this.stage.dadCam : this.stage.gfCam;
      c.stageCamOffset = co || [0, 0];
    }
  }
  focusPoint(c) {
    // V-Slice cameraFocusPoint
    const cx = c.x + c.width / 2 + c.vsCam[0] + (c.stageCamOffset ? c.stageCamOffset[0] : 0);
    const cy = c.y + c.height / 2 + c.vsCam[1] + (c.stageCamOffset ? c.stageCamOffset[1] : 0);
    return { x: cx + (c.focusOffsetX || 0), y: cy + (c.focusOffsetY || 0) };
  }

  changeCharacter(type, name) {
    const old = type === 'bf' ? this.boyfriend : type === 'dad' ? this.dad : this.gf;
    if (old && old.curCharacter === name) return Promise.resolve();
    // Psych swaps synchronously; do the same whenever the character is already loaded
    const ready = this.charReady && this.charReady.get(type + ':' + name);
    if (ready) { this._swapCharacter(type, ready); return Promise.resolve(); }
    return this.loadCharacter(name, type).then(c => c && this._swapCharacter(type, c));
  }
  _swapCharacter(type, c) {
    const grp = type === 'bf' ? this.boyfriendGroup : type === 'dad' ? this.dadGroup : this.gfGroup;
    const cur = type === 'bf' ? this.boyfriend : type === 'dad' ? this.dad : this.gf;
    if (cur === c) return;
    if (!c._placed) { c.x = 0; c.y = 0; this.placeCharacterInGroup(c, type); c._placed = true; }
    const lastAlpha = cur ? cur.alpha : 1;
    if (cur) grp.remove(cur);
    c.alpha = lastAlpha; c.visible = true;
    grp.members.push(c);
    if (type === 'bf') this.boyfriend = c; else if (type === 'dad') this.dad = c; else this.gf = c;
    c.dance(true);
    if (this.iconP1 && type === 'bf') this.changeIcon(this.iconP1, c.healthIcon, true);
    if (this.iconP2 && type === 'dad') this.changeIcon(this.iconP2, c.healthIcon, false);
    this.reloadHealthBarColors();
  }
  placeCharacterInGroup(c, type) {
    const grp = type === 'bf' ? this.boyfriendGroup : type === 'dad' ? this.dadGroup : this.gfGroup;
    if (this.fmt === 'psych') { c.x = grp.x + c.positionArray[0]; c.y = grp.y + c.positionArray[1]; }
    else this.placeCharacter(c, type);
  }

  // ------------------------------------------------------------------ strums / notes
  buildStrums() {
    this.strumLineNotes = new Group();
    this.opponentStrums = []; this.playerStrums = [];
    for (let player = 0; player < 2; player++) {
      for (let i = 0; i < 4; i++) {
        const s = new Strum(this.noteSkin, i, player === 1);
        s.downScroll = this.downscroll;
        if (this.fmt === 'psych') {
          const STRUM_X = this.middlescroll ? -278 : 42;
          s.x = STRUM_X + 112 * i + 50 + (W / 2) * player;
          s.y = this.downscroll ? H - 150 : 50;
          s.alpha = 1;
        } else {
          const lineX = player ? W / 2 + this.STRUMLINE_X_OFFSET() : this.STRUMLINE_X_OFFSET();
          s.x = lineX + 112 * i;
          s.y = this.downscroll ? H - s.height - 24 : 24;
        }
        s.ID = i;
        (player ? this.playerStrums : this.opponentStrums).push(s);
        this.strumLineNotes.add(s);
      }
    }
    this.noteGroup.add(this.strumLineNotes);
  }
  STRUMLINE_X_OFFSET() { return this.cfg.strumlineXOffset ?? 48; }
  strumFor(n) { return (n.mustPress ? this.playerStrums : this.opponentStrums)[n.lane]; }
  pxPerMs(n) { return 0.45 * this.songSpeed * n.multSpeed; }
  notePos(n, strum) {
    const dir = strum.downScroll ? -1 : 1;
    const pos = { x: strum.centerX, y: strum.centerY + (n.strumTime - this.songPosition) * this.pxPerMs(n) * dir };
    if (this.notePosHook) this.notePosHook(n, strum, pos);
    return pos;
  }
  buildNotes() {
    const types = this.cfg.noteTypes || {};
    for (const nd of this.chart.notes) {
      const n = new Note(nd);
      const t = types[n.noteType];
      if (t) Object.assign(n, t);
      if (n.noteType === 'Alt Animation') n.animSuffix = '-alt';
      if (n.noteType === 'No Animation') { n.noAnimation = true; n.noMissAnimation = true; }
      if (n.noteType === 'GF Sing') n.gfNote = true;
      if (this.extraSkins && this.extraSkins[n.noteType]) n.skin = this.extraSkins[n.noteType];
      this.allNotes.push(n);
    }
    this.allNotes.sort((a, b) => a.strumTime - b.strumTime);
    this.unspawnNotes = this.allNotes.slice();
    this.totalPlayableNotes = this.allNotes.filter(n => n.mustPress).length;
    this.events = (this.chart.events || []).slice().sort((a, b) => a.time - b.time);
  }

  // ------------------------------------------------------------------ HUD
  async buildHUD() {
    const vcr = this.cfg.hudFont || 'sans-serif';
    this.hudFont = vcr;
    if (this.fmt === 'psych') {
      const hbImg = await this.loadImg('healthBar');
      this.healthBarY = this.downscroll ? H * 0.11 : H * 0.89;
      this.healthBar = new HealthBarPsych(hbImg, this);
      this.healthBar.y = this.healthBarY; this.healthBar.screenCenter('x');
      this.uiGroup.add(this.healthBar);
      this.iconP1 = new Sprite(); this.iconP2 = new Sprite();
      await this.changeIcon(this.iconP1, this.boyfriend.healthIcon, true);
      await this.changeIcon(this.iconP2, this.dad.healthIcon, false);
      this.iconP1.y = this.iconP2.y = this.healthBar.y - 75;
      this.uiGroup.add(this.iconP1); this.uiGroup.add(this.iconP2);
      this.scoreTxt = new Text(0, this.healthBar.y + 40, W, '', 20);
      this.scoreTxt.setFormat(vcr, 20, 0xFFFFFF, 'center', 'outline', 0x000000); this.scoreTxt.borderSize = 1.25;
      this.uiGroup.add(this.scoreTxt);
      this.botplayTxt = new Text(400, this.downscroll ? H - 107 : 83, W - 800, 'BOTPLAY', 32);
      this.botplayTxt.setFormat(vcr, 32, 0xFFFFFF, 'center', 'outline', 0); this.botplayTxt.borderSize = 1.25;
      this.botplayTxt.visible = this.cpuControlled;
      this.uiGroup.add(this.botplayTxt);
      this.timeTxt = new Text(42 + W / 2 - 248, this.downscroll ? H - 44 : 19, 400, '', 32);
      this.timeTxt.setFormat(vcr, 32, 0xFFFFFF, 'center', 'outline', 0); this.timeTxt.borderSize = 2;
      const tbImg = await this.loadImg('timeBar');
      this.timeBar = new TimeBarPsych(tbImg, this);
      this.timeBar.y = this.timeTxt.y + this.timeTxt.height / 4; this.timeBar.screenCenter('x');
      this.uiGroup.add(this.timeBar); this.uiGroup.add(this.timeTxt);
      this.reloadHealthBarColors();
    } else {
      const hbImg = await this.loadImg('healthBar');
      this.healthBarBG = new Sprite(0, this.downscroll ? H * 0.1 : H * 0.9);
      if (hbImg) this.healthBarBG.loadGraphic(hbImg); else this.healthBarBG.makeGraphic(601, 19, 0x000000);
      this.healthBarBG.screenCenter('x');
      this.healthBar = new Bar(this.healthBarBG.x + 4, this.healthBarBG.y + 4, this.healthBarBG.width - 8, this.healthBarBG.height - 8, 'rtl');
      this.healthBar.createGradientBar([0xFFFF0000], [0xFF66FF33]);
      this.uiGroup.add(this.healthBarBG); this.uiGroup.add(this.healthBar);
      this.iconP1 = new Sprite(); this.iconP2 = new Sprite();
      await this.changeIcon(this.iconP1, this.boyfriend.healthIcon, true);
      await this.changeIcon(this.iconP2, this.dad.healthIcon, false);
      this.iconP1.y = this.iconP2.y = this.healthBar.y - 75;
      this.iconP1.autoUpdate = true;
      this.uiGroup.add(this.iconP1); this.uiGroup.add(this.iconP2);
      this.scoreText = new Text(this.healthBarBG.x + this.healthBarBG.width - 190, this.healthBarBG.y + 30, 0, '', 20);
      this.scoreText.setFormat(vcr, 16, 0xFFFFFF, 'right', 'outline', 0); this.scoreText.borderSize = 1.25;
      this.uiGroup.add(this.scoreText);
      this.botplayTxt = new Text(0, this.downscroll ? H - 120 : 100, W, 'BOTPLAY', 32);
      this.botplayTxt.setFormat(vcr, 32, 0xFFFFFF, 'center', 'outline', 0);
      this.botplayTxt.visible = this.cpuControlled;
      this.uiGroup.add(this.botplayTxt);
    }
    // judgement popups
    this.ratingImgs = {};
    for (const r of ['sick', 'good', 'bad', 'shit', 'combo', ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'num' + i)]) {
      const key = this.paths.first(this.fmt === 'vslice' ? ['ui/popup/funkin/' + r, r] : [r]);
      if (key) this.ratingImgs[r] = await this.loadImg(key);
    }
  }
  async changeIcon(icon, name, isPlayer) {
    const key = this.paths.first(['icons/icon-' + name, 'icons/' + name, 'icons/icon-face']);
    const img = key ? await this.loadImg(key) : null;
    icon.isPlayer = isPlayer; icon.char = name;
    if (!img) return;
    const n = Math.max(1, Math.round(img.width / img.height));
    icon.loadGraphic(img, true, Math.floor(img.width / n), img.height);
    icon.iconOffsets = [(icon.width - 150) / n, (icon.height - 150) / n];
    icon.animation.add('icon', icon.frames.slice(0, n), 0, false);
    icon.animation.add('idle', [icon.frames[0]], 0, false);
    icon.animation.add('losing', [icon.frames[1] || icon.frames[0]], 0, false);
    icon.animation.play('icon');
    icon.updateHitbox();
    icon.offset.x = icon.iconOffsets[0]; icon.offset.y = icon.iconOffsets[1];
    icon.flipX = isPlayer;
    icon.antialiasing = !name.endsWith('-pixel');
  }
  reloadHealthBarColors() {
    if (this.fmt !== 'psych' || !this.healthBar || !this.healthBar.setColors) return;
    const c = a => (a[0] << 16) | (a[1] << 8) | a[2];
    this.healthBar.setColors(c(this.dad.healthColorArray), c(this.boyfriend.healthColorArray));
  }

  updateHUD(dt) {
    const hv = this.healthBar && typeof this.healthBar.valueFunction === 'function' ? +this.healthBar.valueFunction() : this.health;
    const healthPct = clamp((isNaN(hv) ? this.health : hv) / 2, 0, 1);
    if (this.fmt === 'psych') {
      this.healthBar.percent = healthPct * 100;
      // icons
      for (const ic of [this.iconP1, this.iconP2]) {
        const m = lerp(1, ic.scale.x, Math.exp(-dt * 9 * this.playbackRate));
        ic.scale.x = ic.scale.y = m; ic.updateHitbox(); ic.offset.x = ic.iconOffsets ? ic.iconOffsets[0] : 0; ic.offset.y = ic.iconOffsets ? ic.iconOffsets[1] : 0;
      }
      const center = this.healthBar.barCenter;
      this.iconP1.x = center + (150 * this.iconP1.scale.x - 150) / 2 - 26;
      this.iconP2.x = center - (150 * this.iconP2.scale.x) / 2 - 52;
      this.iconP1.animation.curFrame = healthPct < 0.2 ? 1 : 0;
      this.iconP2.animation.curFrame = healthPct > 0.8 ? 1 : 0;
      const pct = this.totalPlayed ? Math.floor(this.ratingPercent * 10000) / 100 : 0;
      let str = this.ratingName;
      if (this.totalPlayed !== 0) str += ` (${pct}%) - ${this.ratingFC}`;
      this.scoreTxt.text = `Score: ${this.songScore} | Misses: ${this.songMisses} | Rating: ${str}`;
      const t = Math.max(0, this.songPosition);
      const left = Math.max(0, (this.songLength - t) / 1000);
      this.timeTxt.text = formatTime(left);
      this.timeBar.percent = this.songLength ? (t / this.songLength) * 100 : 0;
    } else {
      this.healthBar.value = this.health;
      if (this.iconP1.autoUpdate !== false) {
        this.iconP1.x = this.healthBar.x + this.healthBar.barW * (1 - healthPct) - 26;
        this.iconP2.x = this.healthBar.x + this.healthBar.barW * (1 - healthPct) - 150 + 26;
        this.iconP1.animation.play(healthPct < 0.2 ? 'losing' : 'idle');
        this.iconP2.animation.play(healthPct > 0.8 ? 'losing' : 'idle');
      }
      this.scoreText.text = this.cpuControlled ? 'Bot Play Enabled' : 'Score: ' + this.songScore;
      this.scoreText._layout();
      if (!this.scoreTextFixedX) this.scoreText.x = this.healthBarBG.x + this.healthBarBG.width - 190;
    }
    this.botplayTxt.visible = this.cpuControlled && !this.hideBotplayTxt;
  }

  popUpScore(rating, noteDiff) {
    if (!this.showRating && !this.showComboNum) return;
    const img = this.ratingImgs[rating];
    const vs = this.fmt === 'vslice';
    if (vs && this.comboPopUpsHidden) return;
    const baseX = vs ? W * 0.474 : W * 0.35;
    const baseY = vs ? H * 0.45 : H * 0.5;
    if (img && this.showRating) {
      const r = new Sprite(); r.loadGraphic(img);
      r.scale.x = r.scale.y = vs ? 0.65 : 0.7; r.updateHitbox();
      r.x = baseX - 40 - r.width / 2 + (vs ? 0 : 40); r.y = baseY - 60 - r.height / 2;
      r.vy = -(140 + Math.random() * 35); r.ay = 550; r.vx = -(Math.random() * 10);
      this.comboGroup.add(r); this.popups = this.popups || []; this.popups.push({ s: r, t: 0, delay: this.crochet * 0.001 });
    }
    if (this.showComboNum && this.combo >= 10) {
      const digits = String(this.combo).padStart(3, '0').split('');
      digits.forEach((d, i) => {
        const im = this.ratingImgs['num' + d]; if (!im) return;
        const s = new Sprite(); s.loadGraphic(im); s.scale.x = s.scale.y = 0.5; s.updateHitbox();
        s.x = baseX + 43 * i - 90; s.y = baseY + 80;
        s.vy = -(140 + Math.random() * 20); s.ay = 200 + Math.random() * 100; s.vx = (Math.random() * 10 - 5);
        this.comboGroup.add(s); this.popups.push({ s, t: 0, delay: this.crochet * 0.002 });
      });
    }
  }
  updatePopups(dt) {
    if (!this.popups) return;
    for (const p of this.popups) {
      const s = p.s; p.t += dt;
      s.vy += s.ay * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (p.t > p.delay) s.alpha = Math.max(0, 1 - (p.t - p.delay) / 0.2);
    }
    this.popups = this.popups.filter(p => { if (p.s.alpha <= 0) { this.comboGroup.remove(p.s); return false; } return true; });
  }

  // ------------------------------------------------------------------ camera
  cameraSetup() {
    if (this.fmt === 'psych') {
      const gp = this.gf ? this.gf.getMidpoint() : { x: this.stage.gf[0], y: this.stage.gf[1] };
      this.camFollow.x = gp.x + (this.gf ? this.gf.cameraPosition[0] : 0) + (this.stage.gfCam ? this.stage.gfCam[0] : 0);
      this.camFollow.y = gp.y + (this.gf ? this.gf.cameraPosition[1] : 0) + (this.stage.gfCam ? this.stage.gfCam[1] : 0);
      this.camGame.follow(this.camFollow, 0);
      this.moveCameraSection(0, true);
      this.camGame.snapToTarget();
    } else {
      const fp = this.focusPoint(this.dad);
      this.cameraFollowPoint.x = fp.x; this.cameraFollowPoint.y = fp.y;
      this.camGame.follow(this.cameraFollowPoint, 0.04);
      this.camGame.snapToTarget();
    }
  }
  moveCameraSection(sec = this.curSection, silent = false) {
    const s = this.sections && this.sections[sec];
    if (!s) return;
    if (this.gf && s.gfSection) {
      const m = this.gf.getMidpoint();
      this.camFollow.x = m.x + this.gf.cameraPosition[0] + (this.stage.gfCam ? this.stage.gfCam[0] : 0);
      this.camFollow.y = m.y + this.gf.cameraPosition[1] + (this.stage.gfCam ? this.stage.gfCam[1] : 0);
      this.call('onMoveCamera', 'gf');
      return;
    }
    this.moveCamera(!s.mustHit);
  }
  moveCamera(isDad) {
    if (isDad) {
      const m = this.dad.getMidpoint();
      this.camFollow.x = m.x + 150 + this.dad.cameraPosition[0] + this.stage.dadCam[0];
      this.camFollow.y = m.y - 100 + this.dad.cameraPosition[1] + this.stage.dadCam[1];
      this.call('onMoveCamera', 'dad');
    } else {
      const m = this.boyfriend.getMidpoint();
      this.camFollow.x = m.x - 100 - this.boyfriend.cameraPosition[0] + this.stage.bfCam[0];
      this.camFollow.y = m.y - 100 + this.boyfriend.cameraPosition[1] + this.stage.bfCam[1];
      this.call('onMoveCamera', 'boyfriend');
    }
  }
  focusVSlice(charIdx, x = 0, y = 0, duration = 0, ease = null) {
    let p = { x: 0, y: 0 };
    if (charIdx === 0) p = this.focusPoint(this.boyfriend);
    else if (charIdx === 1) p = this.focusPoint(this.dad);
    else if (charIdx === 2 && this.gf) p = this.focusPoint(this.gf);
    else if (charIdx === 2) p = { x: this.stage.gf[0], y: this.stage.gf[1] };
    const tx = p.x + x, ty = p.y + y;
    if (this.camFollowTween) { this.camFollowTween.cancel(); this.camFollowTween = null; }
    if (ease && String(ease).toUpperCase() !== 'CLASSIC' && duration > 0) {
      if (String(ease).toUpperCase() === 'INSTANT') { this.cameraFollowPoint.x = tx; this.cameraFollowPoint.y = ty; this.camGame.snapToTarget(); return; }
      this.camGame.target = null;
      const dur = duration * this.stepCrochet / 1000;
      this.camFollowTween = this.tweens.tween(this.camGame.scroll, { x: tx - W / 2, y: ty - H / 2 }, dur, {
        ease, onComplete: () => { this.cameraFollowPoint.x = tx; this.cameraFollowPoint.y = ty; this.camGame.follow(this.cameraFollowPoint, 0.04); }
      });
      this.cameraFollowPoint.x = tx; this.cameraFollowPoint.y = ty;
    } else {
      this.cameraFollowPoint.x = tx; this.cameraFollowPoint.y = ty;
      this.camGame.follow(this.cameraFollowPoint, 0.04);
    }
  }

  // ------------------------------------------------------------------ flow
  startCountdown() {
    if (this.call('onStartCountdown') === false) { this.waitingCountdown = true; return false; }
    this.waitingCountdown = false;
    this.countdownStarted = true;
    this.call('onCountdownStart');
    if (this.skipCountdown) { this.songPosition = 0; this.startSong(); return true; }
    this.songPosition = -this.crochet * 5;
    this.countdownBeat = -1;
    return true;
  }
  startSong() {
    if (this.startedSong) return;
    this.startedSong = true;
    this.song.onComplete = () => this.finishSong();
    this.song.play(Math.max(0, this.songPosition));
    this._lastAudioTime = this.song.time;
    this.call('onSongStart');
  }
  finishSong() {
    if (this.endingSong) return;
    this.endingSong = true;
    this.call('onEndSong');
    this.song.stop();
    this.stopVideos();
    this.timers.start(0.5, () => this.game.songFinished ? this.game.songFinished(this) : this.game.exitToMenu());
  }
  restartSong() {
    if (this.stopped) return;
    this.stopped = true;
    this.song && this.song.stop();
    this.stopVideos();
    this.call('onDestroy');
    this.game.restartPlay();
  }
  // Debug helper: jump to a song position (used for testing long songs).
  seek(ms) {
    if (!this.startedSong) return;
    for (const n of this.unspawnNotes) if (n.strumTime < ms) { n.wasGoodHit = true; n.holdDone = true; }
    this.unspawnNotes = this.unspawnNotes.filter(n => n.strumTime >= ms);
    this.notes = this.notes.filter(n => n.strumTime >= ms);
    this.song.play(ms); this.songPosition = ms; if (this.fmt === "psych") this.camZooming = true;
    this.updateConductor(); this.processEvents();
  }
  stopVideos() { for (const v of this.allVideos || []) v.stop(); }
  trackVideo(v) { (this.allVideos = this.allVideos || []).push(v); }

  // ------------------------------------------------------------------ main loop
  update(dt) {
    if (this.stopped) return;
    if (this.gameOver) { this.gameOver.update(dt); return; }
    if (this.paused) { this.pauseMenu.update(dt); return; }
    const sub = this.customSub;
    if (sub) {
      this.lastDt = dt;
      this.tweens.update(dt); this.timers.update(dt);
      sub.root.update(dt);
      this.call('onCustomSubstateUpdate', sub.name, dt);
      this.call('onCustomSubstateUpdatePost', sub.name, dt);
      for (const c of this.cameras) c.update(dt);
      if (sub.pause) return;
    }
    const input = this.game.input;
    this.lastDt = dt;

    this.call('onUpdate', dt);
    this.tweens.update(dt); this.timers.update(dt);

    // song position
    if (this.countdownStarted && !this.startedSong) {
      this.songPosition += dt * 1000;
      const b = Math.floor(this.songPosition / this.crochet);
      if (b !== this.countdownBeat && b >= -4 && b < 0) { this.countdownBeat = b; this.countdownTick(b + 4); }
      if (this.songPosition >= 0) this.startSong();
    } else if (this.startedSong && !this.endingSong) {
      const at = this.song.time;
      this.songPosition += dt * 1000 * this.playbackRate;
      if (Math.abs(at - this.songPosition) > 25 || at !== this._lastAudioTime) {
        // soft resync toward audio clock
        this.songPosition = Math.abs(at - this.songPosition) > 60 ? at : lerp(this.songPosition, at, 0.2);
        this._lastAudioTime = at;
      }
      if (this.songPosition >= this.realSongLength - 10 && this.song.length > 0 && !this.song.playing) this.finishSong();
      if (this.song.length === 0 && this.songPosition > this.songLength) this.finishSong();
    }

    if (this.startedSong || this.countdownStarted) this.updateConductor();

    // pause
    if (input.justPressed('Enter') && this.canPause && this.startedSong && !this.waitingCountdown && !this.endingSong) { this.openPause(); return; }

    // gameplay
    this.updateCharacters(dt);
    this.spawnNotes();
    this.processEvents();
    this.updateNotes(dt);
    if (!this.cpuControlled) this.handleInput(); else this.keysHeld = [false, false, false, false];
    this.updateHolds(dt);

    // cameras
    this.updateCameras(dt);
    this.root.update(dt);
    this.updatePopups(dt);
    this.updateHUD(dt);
    this.call('onUpdatePost', dt);

    if (this.health <= 0 && !this.isDead && !this.practice && this.startedSong) this.doDeath();
    if (this.health > 2) this.health = 2;
  }

  updateConductor() {
    const decStep = this.stepAt(this.songPosition);
    this.curDecStep = decStep; this.curDecBeat = decStep / 4;
    const step = Math.floor(decStep);
    const c = this.changeAt(this.songPosition);
    this.bpm = c.bpm;
    while (this.curStep < step) {
      this.curStep++;
      if (this.curStep > 0 || this.fmt === 'vslice') this.stepHit(this.curStep);
      else if (this.curStep === 0) this.curBeat = 0;
    }
  }
  sectionForStep(step) {
    if (!this.sections) return Math.floor(step / 16);
    let s = 0, acc = 0;
    for (let i = 0; i < this.sections.length; i++) {
      const len = (this.sections[i].beats || 4) * 4;
      if (step < acc + len) return i;
      acc += len; s = i + 1;
    }
    return s;
  }
  stepHit(step) {
    if (step % 4 === 0) { this.curBeat = Math.floor(step / 4); }
    const sec = this.sectionForStep(step);
    const secChanged = sec !== this.curSection;
    this.curSection = sec;
    this.call('onStepHit', step);
    if (step % 4 === 0) this.beatHit(this.curBeat);
    if (secChanged) this.sectionHit(sec);
  }
  beatHit(beat) {
    if (this.fmt === 'psych') {
      this.iconP1.scale.x = this.iconP1.scale.y = 1.2; this.iconP2.scale.x = this.iconP2.scale.y = 1.2;
    } else {
      if (this.cameraZoomRate > 0 && beat % this.cameraZoomRate === 0 && this.settings.camZooms !== false) {
        this.cameraBopMultiplier = this.cameraBopIntensity;
        this.camHUD.zoom += this.hudCameraZoomIntensity * this.defaultHUDCameraZoom;
      }
    }
    for (const c of [this.gf, this.boyfriend, this.dad]) {
      if (!c) continue;
      const every = c === this.gf && this.fmt === 'psych' ? Math.max(1, Math.round(c.danceEvery)) : Math.max(1, c.danceEvery);
      if (beat % every === 0 && !c.getAnimationName().startsWith('sing') && !c.stunned && !c.specialAnim) c.dance();
    }
    for (const c of this.extraCharacters || []) if (c.visible && beat % Math.max(1, c.danceEvery) === 0 && !c.getAnimationName().startsWith('sing')) c.dance();
    this.call('onBeatHit', beat);
  }
  sectionHit(sec) {
    if (this.fmt === 'psych' && this.sections && this.sections[sec]) {
      if (!this.isCameraOnForcedPos && !this.endingSong) this.moveCameraSection(sec);
      if (this.camZooming && this.camGame.zoom < 1.35 && this.settings.camZooms !== false) {
        this.camGame.zoom += 0.015 * this.camZoomingMult; this.camHUD.zoom += 0.03 * this.camZoomingMult;
      }
    }
    this.call('onSectionHit', sec);
  }
  countdownTick(i) {
    const sfx = ['intro3', 'intro2', 'intro1', 'introGo'][i];
    if (sfx && this.introSoundsSuffix !== '-muted') this.playSound(sfx + this.introSoundsSuffix, 0.6);
  }

  updateCharacters(dt) {
    const sc = this.stepCrochet;
    for (const c of [this.gf, this.dad, this.boyfriend, ...(this.extraCharacters || [])]) if (c) c.update(dt, sc);
    // player sing timeout
    const bf = this.boyfriend;
    const holding = this.keysHeld.some(Boolean) && !this.cpuControlled;
    if (bf && !holding) {
      const n = bf.getAnimationName();
      const limit = this.fmt === 'psych' ? sc * 0.0011 * bf.singDuration : sc * 0.001 * bf.singDuration * (n.endsWith('miss') ? 2 : 1);
      if (bf.holdTimer > limit && n.startsWith('sing') && (this.fmt === 'vslice' || !n.endsWith('miss'))) { bf.dance(this.fmt === 'vslice'); bf.holdTimer = 0; }
    } else if (bf && holding && bf.getAnimationName().startsWith('sing') && this.fmt === 'vslice' && this.anyPlayerHolding()) bf.holdTimer = 0;
  }
  anyPlayerHolding() { return this.notes.some(n => n.mustPress && n.holding); }

  spawnNotes() {
    while (this.unspawnNotes.length) {
      const n = this.unspawnNotes[0];
      const time = (this.fmt === 'psych' ? 2000 : 1800) / Math.max(0.1, this.songSpeed) / Math.max(0.1, n.multSpeed);
      if (n.strumTime - this.songPosition >= time) break;
      this.unspawnNotes.shift();
      n.spawned = true;
      this.notes.unshift(n);
      this.call('onSpawnNote', n);
    }
  }

  processEvents() {
    while (this.events.length && this.events[0].time <= this.songPosition) {
      const e = this.events.shift();
      this.triggerEvent(e);
    }
  }
  triggerEvent(e) {
    if (this.cfg.builtinEvent) this.cfg.builtinEvent(this, e);
    this.call('onEvent', e);
  }

  updateNotes(dt) {
    const pos = this.songPosition;
    const safe = this.fmt === 'psych' ? 166 : 160;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i];
      if (!n.mustPress) {
        if (!n.wasGoodHit && n.strumTime <= pos && !n.ignoreNote) this.opponentNoteHit(n);
        if (n.wasGoodHit && n.sustainLength > 0) this.sustainTick(n, false);
      } else {
        n.canBeHit = Math.abs(n.strumTime - pos) <= safe;
        if (this.cpuControlled && !n.wasGoodHit && !n.ignoreNote && !n.hitCausesMiss && n.strumTime <= pos) this.goodNoteHit(n, 0);
        if (!n.wasGoodHit && !n.missed && pos - n.strumTime > safe) {
          n.tooLate = true; n.missed = true;
          if (!n.ignoreNote && !n.hitCausesMiss) this.noteMiss(n);
        }
      }
      const end = n.strumTime + n.sustainLength;
      const despawn = n.mustPress ? safe + 350 : 350;
      if (pos - end > despawn / Math.max(0.5, this.songSpeed) + 200) { this.notes.splice(i, 1); }
    }
  }

  handleInput() {
    const input = this.game.input;
    const binds = this.game.settings.binds;
    const held = [0, 1, 2, 3].map(i => binds[i].some(k => input.pressed(k)));
    const just = [0, 1, 2, 3].map(i => binds[i].some(k => input.justPressed(k)));
    const rel = [0, 1, 2, 3].map(i => !held[i] && this.keysHeld[i]);
    this.keysHeld = held;
    if (!this.startedSong || this.endingSong) return;
    for (let lane = 0; lane < 4; lane++) {
      const strum = this.playerStrums[lane];
      if (just[lane]) {
        const pos = this.songPosition;
        const cands = this.notes.filter(n => n.mustPress && n.lane === lane && !n.wasGoodHit && !n.missed && n.canBeHit && !n.ignoreNoteHit);
        cands.sort((a, b) => (a.lowPriority - b.lowPriority) || (a.strumTime - b.strumTime));
        // prefer non-low-priority when timing is close
        let n = cands[0];
        if (n && n.lowPriority) { const alt = cands.find(c => !c.lowPriority && Math.abs(c.strumTime - pos) < 120); if (alt) n = alt; }
        if (n) this.goodNoteHit(n, Math.abs(n.strumTime - pos));
        else {
          this.call('onGhostTap', lane);
          if (!this.settings.ghostTapping) this.noteMissPress(lane);
        }
        if (strum.animation.name !== 'confirm') strum.playAnim('pressed');
      }
      if (rel[lane]) {
        strum.playAnim('static'); strum.resetAnim = 0;
        for (const n of this.notes) if (n.mustPress && n.lane === lane && n.holding) this.releaseHold(n);
      }
    }
  }

  judge(diff) {
    if (diff <= HIT_WINDOWS.sick) return 'sick';
    if (diff <= HIT_WINDOWS.good) return 'good';
    if (diff <= HIT_WINDOWS.bad) return 'bad';
    return 'shit';
  }

  goodNoteHit(n, diff) {
    if (n.wasGoodHit) return;
    if (this.cpuControlled && (n.ignoreNote || n.hitCausesMiss)) return;
    const rating = this.cpuControlled ? 'sick' : this.judge(diff);
    n.wasGoodHit = true; n.hitTime = this.songPosition; n.rating = rating;
    if (this.call('onPreNoteHit', n, true, rating) === false) { return; }
    if (n.hitCausesMiss) { this.noteMiss(n); return; }
    // scoring
    if (this.fmt === 'psych') {
      const score = { sick: 350, good: 200, bad: 100, shit: 50 }[rating];
      const mod = { sick: 1, good: 0.67, bad: 0.34, shit: 0 }[rating];
      this.combo++; this.songHits++; this.totalPlayed++; this.totalNotesHit += mod;
      if (!this.practice) this.songScore += score;
      this.health += n.hitHealth;
    } else {
      const ms = diff;
      let score = 500;
      if (ms > 5) score = Math.floor(500 * (1 - 1 / (1 + Math.exp(-0.080 * (ms - 54.99)))) + 9);
      if (this.cpuControlled) score = 500;
      const hp = { sick: 1.5, good: 0.75, bad: 0, shit: -1 }[rating] / 100 * 2;
      this.combo++; this.songHits++; this.totalPlayed++; this.totalNotesHit += { sick: 1, good: 0.67, bad: 0.34, shit: 0 }[rating];
      this.songScore += score;
      this.health += hp;
    }
    this.recalcRating();
    if (!this.cpuControlled) this.popUpScore(rating, diff);
    // animation
    const ch = n.gfNote ? this.gf : this.boyfriend;
    if (ch && !n.noAnimation) {
      let suffix = n.animSuffix || '';
      ch.sing(n.lane, suffix);
      if (n.noteType === 'Hey!' && ch.hasAnimation('hey')) { ch.playAnim('hey', true); ch.specialAnim = true; }
    }
    const strum = this.playerStrums[n.lane];
    strum.playAnim('confirm', true);
    if (this.cpuControlled) strum.resetAnim = n.sustainLength > 0 ? (n.sustainLength / 1000 + 0.15) : 0.15;
    if (n.sustainLength > 0) { n.holding = true; n.lastStep = Math.floor(this.stepAt(this.songPosition)); }
    if (rating === 'sick') this.spawnSplash(strum, n);
    this.call('onNoteHit', n, true, rating);
  }

  opponentNoteHit(n) {
    n.wasGoodHit = true; n.hitTime = this.songPosition;
    if (this.fmt === 'psych' && this.cfg.songId !== 'tutorial') this.camZooming = true;
    const ch = n.gfNote ? this.gf : this.dad;
    const sec = this.sections && this.sections[this.curSection];
    let suffix = n.animSuffix || '';
    if (sec && sec.altAnim && !sec.gfSection) suffix = '-alt';
    if (this.call('onPreNoteHit', n, false) !== false) {
      if (ch && !n.noAnimation) ch.sing(n.lane, suffix);
    }
    const strum = this.opponentStrums[n.lane];
    strum.playAnim('confirm', true);
    strum.resetAnim = n.sustainLength > 0 ? n.sustainLength / 1000 + 0.15 : 0.15;
    if (n.sustainLength > 0) { n.holding = true; n.lastStep = Math.floor(this.stepAt(this.songPosition)); }
    this.call('onNoteHit', n, false);
  }

  sustainTick(n, player) {
    if (!n.holding) return;
    const pos = this.songPosition;
    if (pos >= n.strumTime + n.sustainLength) { n.holding = false; n.holdDone = true; this.call('onHoldEnd', n, player); return; }
    const st = Math.floor(this.stepAt(pos));
    if (st !== n.lastStep) {
      n.lastStep = st;
      const ch = n.gfNote ? this.gf : (player ? this.boyfriend : this.dad);
      if (ch && !n.noAnimation) {
        const want = SING[n.lane];
        if (!ch.getAnimationName().startsWith(want) || this.fmt === 'psych') {
          let suffix = n.animSuffix || '';
          const sec = this.sections && this.sections[this.curSection];
          if (!player && sec && sec.altAnim && !sec.gfSection) suffix = '-alt';
          if (this.fmt === 'psych') { ch.sing(n.lane, suffix); }
          else { ch.holdTimer = 0; }
        } else ch.holdTimer = 0;
      }
      if (player && this.fmt === 'psych') this.health += n.hitHealth;
      this.call('onSustainStep', n, player);
    }
    const ch = n.gfNote ? this.gf : (player ? this.boyfriend : this.dad);
    if (ch && this.fmt === 'vslice') ch.holdTimer = 0;
  }
  updateHolds(dt) {
    for (const n of this.notes) {
      if (!n.mustPress || !n.holding) continue;
      if (this.cpuControlled || this.keysHeld[n.lane]) {
        this.sustainTick(n, true);
        if (this.fmt === 'vslice' && n.holding) { this.health += 0.15 * dt; this.songScore += Math.floor(250 * dt); }
        const strum = this.playerStrums[n.lane];
        if (strum.animation.name !== 'confirm' || (strum.animation.finished && this.fmt === 'psych')) strum.playAnim('confirm', true);
      }
    }
  }
  releaseHold(n) {
    if (!n.holding) return;
    const left = n.strumTime + n.sustainLength - this.songPosition;
    n.holding = false; n.holdReleased = true;
    if (left > this.stepCrochet * 1.5) {
      n.missed = true;
      this.noteMiss(n, true);
    } else n.holdDone = true;
  }

  noteMiss(n, fromHold = false) {
    if (this.call('onPreNoteMiss', n) === false) return;
    this.combo = 0;
    if (this.fmt === 'psych') { this.health -= n.missHealth; if (!this.practice) this.songScore -= 10; }
    else { this.health -= 0.08; this.songScore -= 10; }
    this.songMisses++; this.totalPlayed++;
    this.recalcRating();
    const ch = n.gfNote ? this.gf : this.boyfriend;
    if (ch && !n.noMissAnimation && ch.hasMissAnimations) ch.sing(n.lane, n.animSuffix || '', true);
    this.playSound('missnote' + (1 + Math.floor(Math.random() * 3)), 0.2 + Math.random() * 0.1);
    this.call('onNoteMiss', n);
  }
  noteMissPress(lane) {
    this.health -= this.fmt === 'psych' ? 0.05 : 0.08; // V-Slice HEALTH_GHOST_MISS_PENALTY = -0.08
    this.combo = 0; this.songMisses++;
    if (this.boyfriend.hasMissAnimations) this.boyfriend.sing(lane, '', true);
    this.playSound('missnote' + (1 + Math.floor(Math.random() * 3)), 0.2);
    this.recalcRating();
    this.call('onNoteMissPress', lane);
  }
  recalcRating() {
    if (this.call('onRecalculateRating') === false) return;
    if (this.totalPlayed < 1) { this.ratingName = '?'; return; }
    this.ratingPercent = Math.min(1, Math.max(0, this.totalNotesHit / this.totalPlayed));
    const names = [[0.2, 'You Suck!'], [0.4, 'Shit'], [0.5, 'Bad'], [0.6, 'Bruh'], [0.69, 'Meh'], [0.7, 'Nice'], [0.8, 'Good'], [0.9, 'Great'], [1, 'Sick!'], [Infinity, 'Perfect!!']];
    this.ratingName = names.find(r => this.ratingPercent < r[0])?.[1] || 'Perfect!!';
    if (this.ratingPercent >= 1) this.ratingName = 'Perfect!!';
    this.ratingFC = this.songMisses === 0 ? 'FC' : this.songMisses < 10 ? 'SDCB' : 'Clear';
    this.call('onUpdateScore');
  }

  spawnSplash(strum, n) {
    if (this.settings.splashes === false || !this.splashFrames) return;
    const s = new Sprite();
    s.setFrames(this.splashLaneFrames ? this.splashLaneFrames[n.lane] : this.splashFrames);
    const col = ['purple', 'blue', 'green', 'red'][n.lane];
    const v = 1 + Math.floor(Math.random() * 2);
    let ok = s.animation.addByPrefix('s', this.splashPrefix(col, v), 24 + Math.floor(Math.random() * 4), false);
    if (!ok) ok = s.animation.addByPrefix('s', this.splashPrefix(col, 1), 24, false);
    if (!ok) return;
    s.animation.play('s');
    s.alpha = 0.6 * strum.alpha; s.cameras = strum.cameras; s.scrollFactor = strum.scrollFactor;
    s.scale.x = s.scale.y = strum.scale.x / 0.7 * (this.splashScale || 1);
    s.x = strum.centerX - s.frameWidth / 2; s.y = strum.centerY - s.frameHeight / 2;
    s.centerOrigin();
    s.animation.onFinish = () => { this.grpNoteSplashes.remove(s); };
    this.grpNoteSplashes.add(s);
  }
  splashPrefix(col, v) { return `note splash ${col} ${v}`; }

  updateCameras(dt) {
    if (this.fmt === 'psych') {
      if (!this.isCameraOnForcedPos || true) this.camGame.followLerp = 0.04 * this.cameraSpeed * this.playbackRate;
      if (this.camZooming) {
        const k = Math.exp(-dt * 3.125 * this.camZoomingDecay * this.playbackRate);
        this.camGame.zoom = lerp(this.defaultCamZoom, this.camGame.zoom, k);
        this.camHUD.zoom = lerp(1, this.camHUD.zoom, k);
      }
    } else {
      const k = Math.pow(0.95, dt * 60);
      this.cameraBopMultiplier = lerp(1, this.cameraBopMultiplier, k);
      this.camGame.zoom = this.currentCameraZoom * this.cameraBopMultiplier;
      this.camHUD.zoom = lerp(this.defaultHUDCameraZoom, this.camHUD.zoom, k);
    }
    for (const c of this.cameras) c.update(dt);
  }

  // ------------------------------------------------------------------ Psych custom substates (openCustomSubstate)
  openCustomSub(name, pause) {
    if (this.customSub) this.closeCustomSub();
    const root = new Group();
    this.customSub = { name, pause, root };
    this.withSub = new Group(); this.withSub.members = [this.root, root];
    if (pause) { this.subPaused = true; if (this.song && this.startedSong) this.song.pause(); for (const v of this.allVideos || []) v.pause(); }
    this.call('onCustomSubstateCreate', name);
    this.call('onCustomSubstateCreatePost', name);
  }
  closeCustomSub() {
    const sub = this.customSub; if (!sub) return;
    this.customSub = null; this.withSub = null;
    this.call('onCustomSubstateDestroy', sub.name);
    if (sub.pause && !this.isDead && !this.stopped) { if (this.song && this.startedSong) { this.song.resume(); this.songPosition = this.song.time; } for (const v of this.allVideos || []) v.resume(); }
  }

  // ------------------------------------------------------------------ death / pause
  doDeath() {
    if (this.call('onGameOver') === false) { if (this.health <= 0) this.health = 0.0001; return; }
    this.isDead = true;
    this.song.stop(); this.stopVideos();
    for (const v of this.allVideos || []) v.visible = false;
    this.gameOver = new GameOver(this);
    this.gameOver.start();
  }
  openPause() {
    this.paused = true;
    this.song.pause();
    for (const v of this.allVideos || []) v.pause();
    this.call('onPause');
    this.pauseMenu = new PauseMenu(this);
  }
  closePause() {
    this.paused = false; this.pauseMenu = null;
    this.song.resume();
    this.songPosition = this.song.time;
    for (const v of this.allVideos || []) v.resume();
    this.call('onResume');
  }

  render(renderer) {
    if (this.gameOver) { this.gameOver.render(renderer); return; }
    renderer.render(this.customSub ? this.withSub || (this.withSub = new Group()) : this.root, this.cameras, this.camGame);
    if (this.paused && this.pauseMenu) this.pauseMenu.render(renderer);
  }

  destroy() {
    this.stopped = true;
    this.song && this.song.stop();
    for (const v of this.allVideos || []) v.destroy();
    if (this.gameOver) this.gameOver.destroy();
    this.tweens.clear(); this.timers.clear();
  }
}

// ==================================================================== Psych health/time bars
class HealthBarPsych extends Sprite {
  constructor(img, play) {
    super(0, 0);
    this.play = play;
    if (img) this.loadGraphic(img); else this.makeGraphic(601, 19, 0x000000);
    this.percent = 50; this.left = 0xFF0000; this.right = 0x66FF33;
    this.barOffset = { x: 3, y: 3 };
    this.leftToRight = false;
    this.frame = { ...this.frame };
  }
  setColors(l, r) { this.left = l; this.right = r; }
  get barWidth() { return this.frameWidth - 6; }
  get barCenter() { return this.x + this.barOffset.x + this.barWidth * (1 - this.percent / 100); }
  drawFrame(ctx, f) {
    const bw = this.frameWidth - 6, bh = this.frameHeight - 6;
    const lw = bw * (1 - this.percent / 100);
    ctx.fillStyle = cssColor(this.left); ctx.fillRect(3, 3, lw, bh);
    ctx.fillStyle = cssColor(this.right); ctx.fillRect(3 + lw, 3, bw - lw, bh);
    if (!f.solid) super.drawFrame(ctx, f);
  }
}
class TimeBarPsych extends Sprite {
  constructor(img, play) {
    super(0, 0);
    if (img) this.loadGraphic(img); else this.makeGraphic(400, 19, 0x000000);
    this.percent = 0;
  }
  drawFrame(ctx, f) {
    const bw = this.frameWidth - 6, bh = this.frameHeight - 6;
    ctx.fillStyle = '#000'; ctx.fillRect(3, 3, bw, bh);
    ctx.fillStyle = '#fff'; ctx.fillRect(3, 3, bw * Math.min(1, this.percent / 100), bh);
    if (!f.solid) super.drawFrame(ctx, f);
  }
}

// ==================================================================== pause menu
class PauseMenu {
  constructor(play) {
    this.play = play; this.sel = 0;
    this.items = ['Resume', 'Restart Song', 'Toggle Botplay', 'Exit to menu'];
    this.cam = new Camera('pause');
    this.root = new Group();
    const bg = new Sprite().makeGraphic(W, H, 0x000000); bg.alpha = 0.6; this.root.add(bg);
    this.texts = this.items.map((t, i) => {
      const tx = new Text(90, 220 + i * 90, 0, t, 56);
      tx.setFormat(play.hudFont, 56, 0xFFFFFF, 'left', 'outline', 0x000000); tx.borderSize = 3;
      this.root.add(tx); return tx;
    });
    this.info = new Text(20, 15, W - 40, `${play.cfg.displayName}\n${play.cfg.difficultyName || ''}`, 32);
    this.info.setFormat(play.hudFont, 32, 0xFFFFFF, 'right', 'outline', 0); this.root.add(this.info);
    const m = play.cfg.pauseMusic;
    // a choice made while the track still loads must stop it from starting later
    if (m) play.game.audio.load(m).then(b => { if (!this.closed && play.paused && play.pauseMenu === this) this.music = play.game.audio.play(b, 0.3, true); });
  }
  update(dt) {
    const inp = this.play.game.input;
    if (inp.justPressed('ArrowUp') || inp.justPressed('KeyW')) { this.sel = (this.sel + this.items.length - 1) % this.items.length; this.play.playSound('scrollMenu', 0.4); }
    if (inp.justPressed('ArrowDown') || inp.justPressed('KeyS')) { this.sel = (this.sel + 1) % this.items.length; this.play.playSound('scrollMenu', 0.4); }
    this.texts.forEach((t, i) => { t.alpha = i === this.sel ? 1 : 0.6; t.x = lerp(t.x, i === this.sel ? 130 : 90, Math.min(1, dt * 10)); });
    if (inp.justPressed('Escape')) return this.choose('Resume');
    if (inp.justPressed('Enter')) this.choose(this.items[this.sel]);
  }
  choose(it) {
    this.closed = true;
    if (this.music) this.music.stop();
    const p = this.play;
    if (it === 'Resume') p.closePause();
    else if (it === 'Restart Song') p.restartSong();
    else if (it === 'Toggle Botplay') { p.cpuControlled = !p.cpuControlled; p.game.settings.botplay = p.cpuControlled; p.game.saveSettings(); p.closePause(); }
    else if (it === 'Exit to menu') { p.destroy(); p.game.exitToMenu(); }
  }
  render(r) { r.render(this.root, [...this.play.cameras, this.cam], this.cam); }
}

// ==================================================================== game over
class GameOver {
  constructor(play) { this.play = play; this.cam = new Camera('gameover'); this.cam.bgColor = '#000'; this.root = new Group(); this.t = 0; this.state = 'dying'; }
  async start() {
    const p = this.play, cfg = p.cfg.gameOver(p);
    this.cfg = cfg;
    const bf = p.boyfriend;
    let ch;
    if (cfg.character && cfg.character !== bf.curCharacter) {
      ch = await Character.load(p.mod, cfg.character, true, p.fmt, p.paths);
      ch.x = bf.x; ch.y = bf.y;
      if (p.fmt === 'psych') { ch.x = p.boyfriendGroup.x + ch.positionArray[0]; ch.y = p.boyfriendGroup.y + ch.positionArray[1]; }
      if (cfg.position) { ch.x = cfg.position[0]; ch.y = cfg.position[1]; }
    } else { ch = bf; }
    this.ch = ch;
    ch.alpha = 1; ch.visible = true; ch.color = 0xFFFFFF;
    this.root.add(ch);
    this.cam.zoom = p.camGame.zoom;
    this.cam.scroll.x = p.camGame.scroll.x; this.cam.scroll.y = p.camGame.scroll.y;
    const mid = ch.getGraphicMidpoint();
    this.follow = { x: mid.x, y: mid.y };
    if (p.fmt === 'psych') { this.cam.follow(this.follow, 0.0); this.followDelay = 0.5; }
    else { this.cam.follow(this.follow, 0.06); }
    ch.skipDance = false; ch.specialAnim = false; ch.animLock = false;
    ch.playAnim('firstDeath', true);
    p.playSound(cfg.deathSound || 'fnf_loss_sfx', 1);
    this.ready = true;
  }
  update(dt) {
    if (!this.ready) return;
    const p = this.play, inp = p.game.input;
    this.t += dt;
    this.ch.update(dt);
    if (this.followDelay != null && this.t > this.followDelay) { this.cam.followLerp = 0.01; }
    this.cam.update(dt);
    const n = this.ch.getAnimationName();
    if (this.state === 'dying' && (n !== 'firstDeath' || this.ch.animation.finished) && this.t > 0.3) {
      this.state = 'loop';
      this.ch.playAnim('deathLoop', true);
      const mu = p.paths.musicUrl(this.cfg.loopMusic || 'gameOver');
      if (mu) p.game.audio.load(mu).then(b => { if (this.state === 'loop') this.music = p.game.audio.play(b, 1, true); });
    }
    if (this.state === 'loop' && this.ch.animation.finished && this.ch.animation.exists('deathLoop')) this.ch.playAnim('deathLoop', true);
    if ((inp.justPressed('Enter') || inp.justPressed('Space')) && this.state !== 'confirm') {
      this.state = 'confirm';
      if (this.music) this.music.stop();
      this.ch.playAnim('deathConfirm', true);
      const eu = p.paths.musicUrl(this.cfg.endMusic || 'gameOverEnd');
      if (eu) p.game.audio.playUrl(eu, 1);
      setTimeout(() => { this.cam.fade(0x000000, 2); }, 700);
      setTimeout(() => { p.restartSong(); }, 2700);
    }
    if (inp.justPressed('Escape') && this.state !== 'confirm') { if (this.music) this.music.stop(); p.destroy(); p.game.exitToMenu(); }
  }
  render(r) { r.render(this.root, [this.cam], this.cam); }
  destroy() { if (this.music) this.music.stop(); }
}
