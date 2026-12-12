// FNF-style menus drawn on the game canvas: title, main menu, story mode, freeplay, options, controls.
import { W, H, loadImage, loadJSON, loadText, lerp, lerpColor, TweenManager, TimerManager } from './util.js';
import { Sprite, Group, Text, Camera, parseSparrow, gridFrames, Frame } from './gfx.js';

// ---------------------------------------------------------------- keys
const K = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  accept: ['Enter', 'Space'], back: ['Escape', 'Backspace'],
};
const jp = (inp, k) => K[k].some(c => inp.justPressed(c));

export function keyName(code) {
  if (!code) return '---';
  const m = { ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN', Space: 'SPACE', Enter: 'ENTER', ShiftLeft: 'LSHIFT', ShiftRight: 'RSHIFT', ControlLeft: 'LCTRL', ControlRight: 'RCTRL', AltLeft: 'LALT', AltRight: 'RALT', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '+', Backquote: '~', Tab: 'TAB' };
  if (m[code]) return m[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM' + code.slice(6).toUpperCase();
  return code.toUpperCase();
}

// ---------------------------------------------------------------- Alphabet (Psych's alphabet.xml + alphabet.json)
export class AlphabetFont {
  static async load(mod, paths) {
    const key = paths.first(['alphabet']);
    const [img, xml] = await Promise.all([loadImage(paths.imageUrl(key)), loadText(paths.xmlUrl(key))]);
    let json = { characters: {} };
    const ju = mod.url('shared/images/alphabet.json') || mod.url('images/alphabet.json');
    if (ju) try { json = await loadJSON(ju); } catch (e) { }
    const f = new AlphabetFont();
    f.frames = parseSparrow(img, xml);
    f.chars = json.characters || {};
    f.cache = new Map();
    return f;
  }
  animFor(ch, bold) {
    const lower = ch.toLowerCase();
    const def = this.chars[ch] || this.chars[lower] || {};
    const base = def.animation || lower;
    const isLetter = lower !== ch.toUpperCase() || /[a-z]/i.test(ch);
    let name;
    if (bold) name = `${base} bold`;
    else if (isLetter && /\p{L}/u.test(ch)) name = `${base} ${ch === lower ? 'lowercase' : 'uppercase'}`;
    else name = `${base} normal`;
    const off = (bold ? def.bold : def.normal) || [0, 0];
    return { name, off };
  }
  framesFor(name) {
    if (!this.cache.has(name)) {
      const pre = name + ' instance 1';
      const list = this.frames.filter(f => f.name.startsWith(pre)).sort((a, b) => a.name < b.name ? -1 : 1);
      this.cache.set(name, list);
    }
    return this.cache.get(name);
  }
}

export class Alphabet extends Group {
  constructor(font, x, y, text, bold = true, scale = 1) {
    super(x, y);
    this.font = font; this.bold = bold; this.textScale = scale;
    this.targetY = 0; this.isMenuItem = false; this.changeX = true; this.startX = 90; this.startY = H * 0.48; this.spacingY = 120;
    this.text = text;
  }
  get text() { return this._text; }
  set text(t) {
    this._text = String(t);
    for (const m of this.members) m.exists = false;
    this.members = [];
    const sc = this.textScale, bold = this.bold;
    let xPos = 0, row = 0;
    for (const ch of this._text) {
      if (ch === '\n') { row++; xPos = 0; continue; }
      if (ch === ' ') { xPos += (bold ? 40 : 28) * sc; continue; }
      const { name, off } = this.font.animFor(ch, bold);
      const fr = this.font.framesFor(name);
      if (!fr.length) { xPos += 30 * sc; continue; }
      const s = new Sprite();
      s.setFrames(fr);
      s.animation.add('a', fr, 24, true); s.animation.play('a');
      s.scale.x = s.scale.y = sc;
      s.updateHitbox(); // scaled image now starts exactly at (x, y)
      const add = bold ? 70 : 60; // letters sit on a common baseline
      s.x = this._x + xPos - off[0] * sc;
      s.y = this._y + row * 85 * sc + (add - s.frameHeight) * sc - off[1] * sc;
      xPos += s.width + 2 * sc;
      this.members.push(s);
    }
    this.width = xPos; this.height = (row + 1) * 85 * sc;
  }
  setColor(c) { for (const m of this.members) m.color = c; }
  snapToTarget() {
    if (!this.isMenuItem) return;
    this.y = this.targetY * 1.3 * this.spacingY + this.startY;
    if (this.changeX) this.x = this.targetY * 20 + this.startX;
  }
  update(dt) {
    super.update(dt);
    if (this.isMenuItem) {
      const k = Math.min(1, dt * 9.6);
      this.y = lerp(this.y, this.targetY * 1.3 * this.spacingY + this.startY, k);
      if (this.changeX) this.x = lerp(this.x, this.targetY * 20 + this.startX, k);
    }
  }
}

// ---------------------------------------------------------------- base state
class MenuState {
  constructor(game) {
    this.game = game; this.root = new Group(); this.cam = new Camera('menu'); this.cam.bgColor = '#000';
    this.tweens = new TweenManager(); this.timers = new TimerManager(); this.locked = false;
    this.cam.fade(0x000000, 0.35, true);
  }
  get md() { return this.game.modDef; }
  get mod() { return this.game.mods[this.md.id]; }
  get paths() { return this.game.paths; }
  img(key) { const u = this.paths.imageUrl(key); return u ? loadImage(u) : Promise.resolve(null); }
  async sprite(key, x = 0, y = 0) { const s = new Sprite(x, y); const im = await this.img(key); if (im) s.loadGraphic(im); return s; }
  async sparrow(key) { const iu = this.paths.imageUrl(key), xu = this.paths.xmlUrl(key); if (!iu || !xu) return null; const [im, x] = await Promise.all([loadImage(iu), loadText(xu)]); return parseSparrow(im, x); }
  sound(k, v = 0.7) { const u = this.paths.soundUrl(k); if (u) this.game.audio.playUrl(u, v); }
  text(x, y, w, s, size = 32, align = 'left') { const t = new Text(x, y, w, s, size); t.setFormat(this.game.hudFont, size, 0xFFFFFF, align, 'outline', 0x000000); t.borderSize = 2; return t; }
  switchTo(StateClass, ...args) {
    if (this.leaving) return; this.leaving = true; this.locked = true;
    this.cam.fade(0x000000, 0.3, false);
    setTimeout(() => this.game.setState(new StateClass(this.game, ...args)), 320);
  }
  get beat() { const m = this.game.audio.menuMusic; if (!m) return 0; const t = this.game.audio.ctx.currentTime - m.started; return t * (this.game.menuBpm || 102) / 60; }
  update(dt) {
    this.tweens.update(dt); this.timers.update(dt); this.root.update(dt); this.cam.update(dt);
    const b = Math.floor(this.beat);
    if (b !== this.lastBeat) { this.lastBeat = b; if (this.beatHit) this.beatHit(b); }
    if (!this.locked && this.ready) this.input(this.game.input);
  }
  render(r) { r.render(this.root, [this.cam], this.cam); }
  destroy() { this.tweens.clear(); this.timers.clear(); }
  async bg(magenta = false) {
    const keys = magenta ? ['menuBGMagenta', 'MenuBGMagenta'] : ['menuBG', 'MenuBG'];
    const s = await this.sprite(this.paths.first(keys));
    if (s.frameWidth) { const sc = Math.max(W / s.frameWidth, H / s.frameHeight) * 1.1; s.scale.x = s.scale.y = sc; s.updateHitbox(); s.screenCenter(); }
    return s;
  }
}

// ---------------------------------------------------------------- title
export class TitleState extends MenuState {
  constructor(game) { super(game); this.init(); }
  async init() {
    const md = this.md, P = this.paths;
    this.game.playMenuMusic();
    const logoAtlas = await this.sparrow('logoBumpin');
    if (logoAtlas && logoAtlas.length) {
      const l = new Sprite(); l.setFrames(logoAtlas); l.animation.addByPrefix('bump', 'logo bumpin', 24, false); l.animation.play('bump');
      const sc = Math.min(1, 560 / l.frameHeight, 900 / l.frameWidth); l.scale.x = l.scale.y = sc; l.updateHitbox();
      l.x = (W - l.width) / 2; l.y = 40; this.logo = l; this.logoAnim = true;
    } else {
      const l = await this.sprite(P.first(['logo', 'sillylogo']));
      const sc = Math.min(1.1, 600 / l.frameWidth); l.scale.x = l.scale.y = sc; l.updateHitbox(); l.screenCenter('x'); l.y = 50;
      this.logo = l; this.logoScale = sc;
    }
    this.root.add(this.logo);
    const enter = await this.sparrow('titleEnter');
    if (enter && enter.length) {
      const e = new Sprite(100, 576); e.setFrames(enter);
      e.animation.addByPrefix('idle', 'ENTER IDLE', 24, true); e.animation.addByPrefix('press', 'ENTER PRESSED', 24, true);
      e.animation.play('idle'); this.enter = e;
    } else {
      this.enter = new Alphabet(this.game.font, 0, 600, 'Press Enter to Begin', true, 0.8);
      this.enter.x = (W - this.enter.width) / 2;
    }
    this.root.add(this.enter);
    const v = this.text(8, H - 26, 0, `${md.title} - web port`, 16); this.root.add(v);
    this.ready = true;
  }
  beatHit() {
    if (!this.logo) return;
    if (this.logoAnim) this.logo.animation.play('bump', true);
    else { this.logo.scale.x = this.logo.scale.y = this.logoScale * 1.05; }
  }
  update(dt) {
    super.update(dt);
    if (this.logo && !this.logoAnim) { const s = lerp(this.logoScale, this.logo.scale.x, Math.exp(-dt * 9)); this.logo.scale.x = this.logo.scale.y = s; }
    if (this.enter instanceof Alphabet && !this.pressed) this.enter.alpha = 0.64 + Math.sin(performance.now() / 300) * 0.36;
  }
  input(inp) {
    if (jp(inp, 'accept')) {
      this.pressed = true; this.locked = true;
      if (this.enter.animation) this.enter.animation.play('press'); else this.enter.alpha = 1;
      if (this.game.settings.flashing !== false) this.cam.flash(0xFFFFFF, 1);
      this.sound('confirmMenu');
      setTimeout(() => { this.leaving = false; this.switchTo(MainMenuState); }, 1000);
    }
  }
}

// ---------------------------------------------------------------- main menu
const ALL_ITEMS = { story_mode: 'Story Mode', freeplay: 'Freeplay', options: 'Options' };
// game.json can list which main-menu items a build has, e.g. ["freeplay", "options"]
const mainItems = game => (game.modDef.mainMenu || ['story_mode', 'freeplay', 'options']).filter(id => ALL_ITEMS[id]).map(id => [id, ALL_ITEMS[id]]);
export const mainIndex = (game, id) => Math.max(0, mainItems(game).findIndex(i => i[0] === id));
export class MainMenuState extends MenuState {
  constructor(game, sel = 0) { super(game); this.sel = sel; this.MAIN_ITEMS = mainItems(game); this.init(); }
  async init() {
    const MAIN_ITEMS = this.MAIN_ITEMS;
    this.game.playMenuMusic();
    this.bgS = await this.bg(); this.mag = await this.bg(true);
    this.mag.visible = false;
    this.root.add(this.bgS); this.root.add(this.mag);
    this.items = [];
    const n = MAIN_ITEMS.length, top = (H - (n - 1) * 160) / 2;
    for (let i = 0; i < n; i++) {
      const [id, label] = MAIN_ITEMS[i];
      const fr = await this.sparrow('mainmenu/menu_' + id);
      let it;
      if (fr && fr.length) {
        it = new Sprite(); it.setFrames(fr);
        const pick = (...ps) => ps.find(p => it.animation.framesByPrefix(p).length);
        it.animation.addByPrefix('idle', pick(id.replace('_', ' ') + ' idle', id.replace('_', ' ') + ' basic', id + ' idle', id + ' basic') || id, 24, true);
        it.animation.addByPrefix('selected', pick(id.replace('_', ' ') + ' selected', id.replace('_', ' ') + ' white', id + ' selected', id + ' white') || id, 24, true);
        it.animation.play('idle');
        it.isSprite = true;
      } else {
        it = new Alphabet(this.game.font, 0, 0, label, true, 1.2);
      }
      it.cy = top + i * 160;
      this.items.push(it); this.root.add(it);
    }
    const v = this.text(12, H - 30, 0, `${this.md.title} (web port)  -  ${this.md.engine}`, 16); this.root.add(v);
    this.change(0, true);
    this.ready = true;
  }
  layout() {
    for (const it of this.items) {
      if (it.isSprite) { it.updateHitboxSize(); it.offset.x = (it.frameWidth - it.width) / 2; it.x = (W - it.frameWidth) / 2; it.y = it.cy - it.frameHeight / 2; it.centerOrigin(); }
      else { it.x = (W - it.width) / 2; it.y = it.cy - 50; }
    }
  }
  change(d, silent) {
    this.sel = (this.sel + d + this.items.length) % this.items.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    this.items.forEach((it, i) => {
      if (it.isSprite) it.animation.play(i === this.sel ? 'selected' : 'idle');
      else it.alpha = i === this.sel ? 1 : 0.6;
    });
    this.layout();
  }
  update(dt) { super.update(dt); if (this.items) this.layout(); }
  input(inp) {
    if (jp(inp, 'up')) this.change(-1);
    if (jp(inp, 'down')) this.change(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(TitleState); }
    if (jp(inp, 'accept')) {
      this.locked = true; this.sound('confirmMenu');
      if (this.game.settings.flashing !== false) { let n = 0; const t = setInterval(() => { this.mag.visible = !this.mag.visible; if (++n > 10) { clearInterval(t); this.mag.visible = false; } }, 100); }
      const it = this.items[this.sel];
      this.items.forEach((o, i) => { if (i !== this.sel) this.tweens.tween(o, { alpha: 0 }, 0.4, { ease: 'quadOut' }); });
      let n = 0; const fl = setInterval(() => { it.visible = !it.visible; if (++n > 10) { clearInterval(fl); it.visible = true; } }, 60);
      const id = this.MAIN_ITEMS[this.sel][0];
      setTimeout(() => {
        if (id === 'story_mode') this.switchTo(StoryMenuState);
        else if (id === 'freeplay') this.switchTo(FreeplayState);
        else this.switchTo(OptionsState, MainMenuState, this.sel);
      }, 700);
    }
  }
}

// ---------------------------------------------------------------- story mode
export class StoryMenuState extends MenuState {
  constructor(game, sel = 0) { super(game); this.sel = sel; this.diff = 0; this.init(); }
  async init() {
    this.game.playMenuMusic();
    const cat = this.game.catalog;
    this.weeks = cat.weeks;
    const font = this.game.font;
    this.titles = [];
    for (let i = 0; i < this.weeks.length; i++) {
      const w = this.weeks[i];
      let t;
      const key = w.titleImage && this.paths.first([w.titleImage]);
      if (key) { t = await this.sprite(key); t.screenCenter('x'); }
      else { t = new Alphabet(font, 0, 0, w.name || 'Week', true, 0.9); t.x = (W - t.width) / 2; }
      t.targetY = i; t.cy = 0;
      this.titles.push(t); this.root.add(t);
    }
    const black = new Sprite(0, 0).makeGraphic(W, 56, 0x000000); this.root.add(black);
    this.band = new Sprite(0, 56).makeGraphic(W, 386, 0xF9CF51); this.root.add(this.band);
    this.charGroup = new Group(); this.root.add(this.charGroup);
    this.scoreText = this.text(10, 10, 0, 'WEEK SCORE: 0', 32); this.root.add(this.scoreText);
    this.weekName = this.text(0, 10, W - 10, '', 32, 'right'); this.weekName.alpha = 0.7; this.root.add(this.weekName);
    this.tracksLabel = this.text(W * 0.07, this.band.y + this.band.height + 70, 300, 'TRACKS', 32, 'center'); this.tracksLabel.color = 0xE55777; this.tracksLabel.borderSize = 0; this.root.add(this.tracksLabel);
    this.tracks = this.text(W * 0.07, this.tracksLabel.y + 50, 300, '', 32, 'center'); this.tracks.color = 0xE55777; this.tracks.borderSize = 0; this.root.add(this.tracks);
    // difficulty selector
    const arrows = await this.sparrow('campaign_menu_UI_assets');
    const ui2 = arrows && arrows.length ? null : await this.sparrow('storymenu/ui/arrows');
    const mkArrow = (left) => {
      const a = new Sprite(); const fr = arrows && arrows.length ? arrows : ui2;
      if (!fr) return null;
      a.setFrames(fr);
      if (arrows && arrows.length) { a.animation.addByPrefix('idle', left ? 'arrow left' : 'arrow right', 24, false); a.animation.addByPrefix('press', left ? 'arrow push left' : 'arrow push right', 24, false); }
      else { a.animation.addByPrefix('idle', left ? 'leftIdle' : 'rightIdle', 24, false); a.animation.addByPrefix('press', left ? 'leftConfirm' : 'rightConfirm', 24, false); }
      a.animation.play('idle'); return a;
    };
    this.leftArrow = mkArrow(true); this.rightArrow = mkArrow(false);
    const ax = W - 420, ay = this.band.y + this.band.height + 10;
    if (this.leftArrow) { this.leftArrow.x = ax; this.leftArrow.y = ay; this.root.add(this.leftArrow); }
    this.diffSpr = new Sprite(0, ay); this.root.add(this.diffSpr);
    this.diffAlpha = null;
    if (this.rightArrow) { this.rightArrow.x = ax + 340; this.rightArrow.y = ay; this.root.add(this.rightArrow); }
    this.changeWeek(0, true);
    this.ready = true;
  }
  async changeWeek(d, silent) {
    this.sel = (this.sel + d + this.weeks.length) % this.weeks.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    this.titles.forEach((t, i) => { t.targetY = i - this.sel; t.alpha = i === this.sel ? 1 : 0.6; });
    const w = this.weeks[this.sel];
    this.weekName.text = (w.subtitle || w.name || '').toUpperCase();
    this.tracks.text = w.songs.map(s => s.name).join('\n');
    const fit = Math.max(14, Math.min(32, Math.floor(210 / Math.max(1, w.songs.length) / 1.17)));
    this.tracks.size = fit; this.tracks.fieldWidth = 420; this.tracks.x = W * 0.07 - 60; this.tracks._layout();
    this.diff = Math.min(this.diff, w.diffs.length - 1);
    this.changeDiff(0);
    // characters
    const token = this.charToken = {};
    const chars = await this.loadChars(w);
    if (token !== this.charToken) return;
    this.charGroup.members = chars;
  }
  async loadChars(w) {
    const out = [];
    const list = w.props || [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (!p) continue;
      const fr = await this.sparrow(p.image); if (!fr) continue;
      const s = new Sprite((W * 0.25) * (1 + i) - 150, 70);
      s.setFrames(fr);
      if (p.indices) s.animation.addByIndices('idle', p.prefix, p.indices, '', 24, false);
      else s.animation.addByPrefix('idle', p.prefix, 24, false);
      s.animation.play('idle');
      if (p.scale && p.scale !== 1) { s.setGraphicSize(Math.floor(s.frameWidth * p.scale)); }
      s.updateHitbox();
      s.offset.x += p.offset[0]; s.offset.y += p.offset[1];
      s.flipX = !!p.flipX; s.antialiasing = p.antialiasing !== false;
      out.push(s);
    }
    return out;
  }
  beatHit() { if (!this.charGroup) return; for (const s of this.charGroup.members) if (s.animation) s.animation.play('idle', true); }
  async changeDiff(d) {
    const w = this.weeks[this.sel];
    this.diff = (this.diff + d + w.diffs.length) % w.diffs.length;
    const name = w.diffs[this.diff];
    const tok = this.diffToken = {};
    const key = this.paths.first(['menudifficulties/' + name.toLowerCase().replace(/ /g, '-')]);
    let spr;
    if (key) spr = await this.sprite(key);
    else { spr = new Alphabet(this.game.font, 0, 0, name.toUpperCase(), true, 0.9); }
    if (tok !== this.diffToken) return;
    const i = this.root.members.indexOf(this.diffSpr);
    const ax = this.leftArrow ? this.leftArrow.x + this.leftArrow.frameWidth + 10 : W - 400;
    const span = this.rightArrow ? this.rightArrow.x - ax - 10 : 300;
    spr.x = ax + (span - (spr.width || 0)) / 2; spr.y = (this.leftArrow ? this.leftArrow.y : 470) + 15;
    spr.alpha = 0; this.tweens.tween(spr, { alpha: 1, y: spr.y + 15 }, 0.07);
    spr.y -= 15;
    this.root.members[i] = spr; this.diffSpr = spr;
    this.scoreText.text = 'WEEK SCORE: ' + this.game.weekScore(w, name);
  }
  update(dt) {
    super.update(dt);
    if (this.titles) this.titles.forEach(t => { const ty = t.targetY * 120 + 480; t.y = lerp(t.y || ty, ty, Math.min(1, dt * 10.2)); });
  }
  input(inp) {
    if (jp(inp, 'up')) this.changeWeek(-1);
    if (jp(inp, 'down')) this.changeWeek(1);
    const pressArrow = (a, on) => { if (a) a.animation.play(on ? 'press' : 'idle'); };
    pressArrow(this.leftArrow, K.left.some(c => inp.pressed(c)));
    pressArrow(this.rightArrow, K.right.some(c => inp.pressed(c)));
    if (jp(inp, 'left')) this.changeDiff(-1);
    if (jp(inp, 'right')) this.changeDiff(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(MainMenuState, mainIndex(this.game, 'story_mode')); }
    if (jp(inp, 'accept')) {
      this.locked = true; this.sound('confirmMenu');
      const t = this.titles[this.sel];
      let n = 0; const fl = setInterval(() => { t.color = (n % 2) ? 0xFFFFFF : 0x33FFFF; if (t.setColor) t.setColor(t.color); if (++n > 12) clearInterval(fl); }, 80);
      const w = this.weeks[this.sel];
      setTimeout(() => this.game.startStory(w, w.diffs[this.diff], this.sel), 900);
    }
  }
}

// ---------------------------------------------------------------- freeplay
export class FreeplayState extends MenuState {
  constructor(game, sel = null, diff = null) { super(game); this.sel = sel ?? game.lastFreeplay?.sel ?? 0; this.diff = diff ?? game.lastFreeplay?.diff ?? 0; this.init(); }
  async init() {
    this.game.playMenuMusic();
    this.songs = this.game.catalog.songs;
    const bgKey = this.paths.first(['menuDesat', 'MenuBG', 'menuBG']);
    this.bgS = await this.sprite(bgKey);
    if (this.bgS.frameWidth) { const sc = Math.max(W / this.bgS.frameWidth, H / this.bgS.frameHeight); this.bgS.scale.x = this.bgS.scale.y = sc; this.bgS.updateHitbox(); this.bgS.screenCenter(); }
    this.root.add(this.bgS);
    this.texts = []; this.icons = [];
    for (let i = 0; i < this.songs.length; i++) {
      const s = this.songs[i];
      const t = new Alphabet(this.game.font, 90, 320, s.name, true);
      t.isMenuItem = true; t.targetY = i - this.sel; t.snapToTarget();
      if (t.width > 980) { const k = 980 / t.width; t.textScale = k; t.text = s.name; }
      this.texts.push(t); this.root.add(t);
      const ic = new Sprite();
      const key = this.paths.first(['icons/icon-' + s.icon, 'icons/' + s.icon, 'icons/icon-' + String(s.icon).replace(/[-_].*/, ''), 'icons/icon-face', 'icons/icon-dad']);
      if (key) this.img(key).then(im => { if (!im) return; const n = Math.max(1, Math.round(im.width / im.height)); ic.loadGraphic(im, true, Math.floor(im.width / n), im.height); ic.updateHitbox(); });
      this.icons.push(ic); this.root.add(ic);
    }
    const box = new Sprite(W * 0.7 - 6, 0).makeGraphic(1, 66, 0x000000); box.alpha = 0.6; this.scoreBG = box; this.root.add(box);
    this.scoreText = this.text(W * 0.7, 5, 0, '', 32, 'right'); this.root.add(this.scoreText);
    this.diffText = this.text(W * 0.7, 41, 0, '', 24); this.root.add(this.diffText);
    const tip = new Sprite(0, H - 26).makeGraphic(W, 26, 0x000000); tip.alpha = 0.6; this.root.add(tip);
    this.root.add(this.text(0, H - 24, W - 16, 'ENTER: play   LEFT/RIGHT: difficulty   ESC: back', 16, 'right'));
    this.color = this.songColor(this.songs[this.sel]); this.bgS.color = this.color;
    this.change(0, true);
    this.ready = true;
  }
  songColor(s) { const c = s && s.color; return c ? (c[0] << 16) | (c[1] << 8) | c[2] : 0x9271FD; }
  change(d, silent) {
    this.sel = (this.sel + d + this.songs.length) % this.songs.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    this.texts.forEach((t, i) => { t.targetY = i - this.sel; t.alpha = i === this.sel ? 1 : 0.6; });
    this.icons.forEach((ic, i) => ic.alpha = i === this.sel ? 1 : 0.6);
    const s = this.songs[this.sel];
    this.diff = Math.min(this.diff, s.diffs.length - 1);
    this.targetColor = this.songColor(s);
    this.changeDiff(0);
  }
  changeDiff(d) {
    const s = this.songs[this.sel];
    this.diff = (this.diff + d + s.diffs.length) % s.diffs.length;
    const name = s.diffs[this.diff].toUpperCase();
    this.diffText.text = s.diffs.length > 1 ? `< ${name} >` : name;
    const best = this.game.getScore(s.id, s.diffs[this.diff]);
    this.scoreText.text = `PERSONAL BEST: ${best.score} (${(best.rating * 100).toFixed(2)}%)`;
    this.scoreText.x = W - this.scoreText.width - 6;
    this.scoreBG.x = this.scoreText.x - 6; this.scoreBG.scale.x = W - this.scoreBG.x; this.scoreBG.origin.x = 0;
    this.diffText.x = this.scoreBG.x + (W - this.scoreBG.x - this.diffText.width) / 2;
  }
  update(dt) {
    super.update(dt);
    if (!this.texts) return;
    this.texts.forEach((t, i) => { const ic = this.icons[i]; ic.x = t.x + t.width + 10; ic.y = t.y - 30; });
    if (this.targetColor != null) { this.color = lerpColor(this.color, this.targetColor, Math.min(1, dt * 4)); this.bgS.color = this.color; }
  }
  input(inp) {
    if (jp(inp, 'up')) this.change(-1);
    if (jp(inp, 'down')) this.change(1);
    if (jp(inp, 'left')) this.changeDiff(-1);
    if (jp(inp, 'right')) this.changeDiff(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(MainMenuState, mainIndex(this.game, 'freeplay')); }
    if (jp(inp, 'accept')) {
      this.locked = true;
      this.game.lastFreeplay = { sel: this.sel, diff: this.diff };
      this.sound('confirmMenu');
      const s = this.songs[this.sel];
      this.game.startFreeplay(s, this.diff);
    }
  }
}

// ---------------------------------------------------------------- options
export class OptionsState extends MenuState {
  constructor(game, BackState = MainMenuState, backArg = mainIndex(game, 'options')) { super(game); this.Back = BackState; this.backArg = backArg; this.sel = 0; this.init(); }
  items() {
    const st = this.game.settings;
    const t = (k, label) => ({ label, get: () => st[k] ? 'ON' : 'OFF', act: () => { st[k] = !st[k]; this.game.saveSettings(); } });
    const list = [
      { label: 'Controls', get: () => '', act: () => this.switchTo(ControlsState, this.Back, this.backArg) },
      t('downscroll', 'Downscroll'), t('ghostTapping', 'Ghost Tapping'), t('botplay', 'Botplay'),
      t('flashing', 'Flashing Lights'), t('camZooms', 'Camera Zooms'), t('shaders', 'Shaders'), t('splashes', 'Note Splashes'),
      { label: 'Volume', get: () => Math.round(st.volume * 100) + '%', adj: d => { st.volume = Math.max(0, Math.min(1, Math.round((st.volume + d * 0.1) * 10) / 10)); this.game.saveSettings(); } },
    ];
    if (this.md.format === 'psych') list.push({ label: 'Reset Warning', get: () => '', act: () => { try { localStorage.removeItem('fnfweb_psych_prefs'); } catch (e) { } this.game.toast('The flashing-lights warning will show again'); } });
    return list;
  }
  async init() {
    this.game.playMenuMusic();
    const bg = await this.bg(); bg.color = 0xEA71FD; this.root.add(bg);
    this.list = this.items();
    this.rows = this.list.map((it, i) => {
      const a = new Alphabet(this.game.font, 0, 0, it.label, true, 0.8);
      a.isMenuItem = true; a.changeX = false; a.startY = H * 0.42; a.spacingY = 80; a.targetY = i; a.x = 120; a.snapToTarget();
      this.root.add(a);
      const v = new Alphabet(this.game.font, 0, 0, '', true, 0.7);
      this.root.add(v);
      return { a, v, it };
    });
    this.root.add(this.text(0, H - 28, W - 16, 'ENTER: change   LEFT/RIGHT: adjust   ESC: back', 16, 'right'));
    this.refresh(); this.change(0, true);
    this.ready = true;
  }
  refresh() { for (const r of this.rows) { const s = r.it.get(); if (r.v._text !== s) r.v.text = s; } }
  change(d, silent) {
    this.sel = (this.sel + d + this.rows.length) % this.rows.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    this.rows.forEach((r, i) => { r.a.targetY = i - this.sel; r.a.alpha = r.v.alpha = i === this.sel ? 1 : 0.6; });
  }
  update(dt) {
    super.update(dt);
    if (this.rows) for (const r of this.rows) { r.v.x = W - 120 - r.v.width; r.v.y = r.a.y + 6; }
  }
  input(inp) {
    if (jp(inp, 'up')) this.change(-1);
    if (jp(inp, 'down')) this.change(1);
    const r = this.rows[this.sel];
    if (r.it.adj && (jp(inp, 'left') || jp(inp, 'right'))) { r.it.adj(jp(inp, 'left') ? -1 : 1); this.sound('scrollMenu', 0.4); this.refresh(); }
    if (jp(inp, 'accept') && r.it.act) { r.it.act(); this.sound('confirmMenu', 0.5); this.refresh(); }
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(this.Back, this.backArg); }
  }
}

// ---------------------------------------------------------------- controls (keybinds)
const DIRS = ['Left', 'Down', 'Up', 'Right'];
export class ControlsState extends MenuState {
  constructor(game, Back, backArg) { super(game); this.Back = Back; this.backArg = backArg; this.row = 0; this.col = 0; this.waiting = false; this.init(); }
  async init() {
    const bg = await this.bg(); bg.color = 0x8A6BD6; this.root.add(bg);
    const dim = new Sprite(0, 0).makeGraphic(W, H, 0x000000); dim.alpha = 0.35; this.root.add(dim);
    const title = new Alphabet(this.game.font, 0, 30, 'Controls', true, 1); title.x = (W - title.width) / 2; this.root.add(title);
    this.rows = [];
    const y0 = 150;
    for (let i = 0; i < 4; i++) {
      const lab = new Alphabet(this.game.font, 120, y0 + i * 82, DIRS[i], true, 0.8);
      const b1 = new Alphabet(this.game.font, 560, y0 + i * 82 + 4, '', true, 0.7);
      const b2 = new Alphabet(this.game.font, 870, y0 + i * 82 + 4, '', true, 0.7);
      this.root.add(lab); this.root.add(b1); this.root.add(b2);
      this.rows.push({ lab, cells: [b1, b2] });
    }
    const opts = ['Reset to default', 'Use D F J K'];
    this.extra = opts.map((t, i) => { const a = new Alphabet(this.game.font, 120, y0 + (4 + i) * 72 + 46, t, true, 0.6); this.root.add(a); return a; });
    this.hint = this.text(0, H - 34, W, '', 20, 'center'); this.root.add(this.hint);
    this.refresh(); this.ready = true;
  }
  refresh() {
    const b = this.game.settings.binds;
    this.rows.forEach((r, i) => {
      r.cells.forEach((c, j) => {
        const sel = this.row === i && this.col === j;
        const s = sel && this.waiting ? '...' : keyName(b[i][j]);
        if (c._text !== s) c.text = s;
        c.alpha = sel ? 1 : 0.55;
        c.setColor(sel && this.waiting ? 0xFFE066 : 0xFFFFFF);
      });
      r.lab.alpha = this.row === i ? 1 : 0.6;
    });
    this.extra.forEach((a, i) => a.alpha = this.row === 4 + i ? 1 : 0.55);
    this.hint.text = this.waiting ? 'Press the new key for this note   (ESC: cancel)' : 'ENTER: rebind   DELETE: clear   ESC: back';
  }
  update(dt) {
    // capture before input() runs, so the Enter that opened the prompt isn't taken as the new key
    if (this.waiting && this.armed) {
      const just = [...this.game.input.just];
      if (just.length) {
        const code = just[0];
        this.waiting = false;
        if (code !== 'Escape') {
          const b = this.game.settings.binds.map(x => x.slice());
          for (const r of b) for (let j = 0; j < r.length; j++) if (r[j] === code) r[j] = null;
          b[this.row][this.col] = code;
          this.game.settings.customBinds = b; this.game.saveSettings();
          this.sound('confirmMenu', 0.5);
        }
        this.skipFrame = true; this.armed = false;
        this.refresh();
      }
    }
    if (this.waiting) this.armed = true;
    super.update(dt);
  }
  input(inp) {
    if (this.waiting) return;
    if (this.skipFrame) { this.skipFrame = false; return; }
    const n = 4 + this.extra.length;
    if (jp(inp, 'up')) { this.row = (this.row + n - 1) % n; this.sound('scrollMenu', 0.4); }
    if (jp(inp, 'down')) { this.row = (this.row + 1) % n; this.sound('scrollMenu', 0.4); }
    if ((jp(inp, 'left') || jp(inp, 'right')) && this.row < 4) { this.col = 1 - this.col; this.sound('scrollMenu', 0.4); }
    if (inp.justPressed('Delete') && this.row < 4) {
      const b = this.game.settings.binds.map(x => x.slice()); b[this.row][this.col] = null;
      this.game.settings.customBinds = b; this.game.saveSettings();
    }
    if (inp.justPressed('Enter')) {
      if (this.row < 4) this.waiting = true;
      else if (this.row === 4) { this.game.settings.customBinds = null; this.game.settings.bindPreset = 'arrows'; this.game.saveSettings(); this.sound('confirmMenu', 0.5); }
      else { this.game.settings.customBinds = null; this.game.settings.bindPreset = 'dfjk'; this.game.saveSettings(); this.sound('confirmMenu', 0.5); }
    }
    if (jp(inp, 'back') && !inp.justPressed('Backspace')) { this.sound('cancelMenu'); this.switchTo(OptionsState, this.Back, this.backArg); return; }
    this.refresh();
  }
}
