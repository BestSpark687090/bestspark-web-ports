// Yoylecake Central's own menus (game.json "menus": "yoylecake"). The originals are compiled into the exe;
// these are rebuilt from its art and strings, so exact positions are approximate.
import { W, H, lerp } from './util.js';
import { Sprite } from './gfx.js';
import { MENUS, MenuState, TitleState, StoryMenuState, FreeplayState, CreditsState, OptionsState, MainMenuState, jp } from './menus.js';

// Sprite scaled to a width, positioned by its centre
async function pic(st, key, w, cx, cy) {
  const s = await st.sprite(key);
  s.setGraphicSize(w); s.updateHitbox(); s.x = cx - s.width / 2; s.y = cy - s.height / 2;
  st.root.add(s); return s;
}
async function cover(st, key) { const s = await st.sprite(key); const k = Math.max(W / s.frameWidth, H / s.frameHeight); s.scale.set(k, k); s.updateHitbox(); s.screenCenter(); st.root.add(s); return s; }

const ITEMS = ['story_mode', 'freeplay', 'credits', 'donate', 'options'];
class Main extends MenuState {
  constructor(game, sel = 0) { super(game); this.sel = sel; this.init(); }
  async init() {
    this.game.playMenuMusic();
    await preload(this, ['bfbgg', 'bfdi-logo', 'cred', ...ITEMS.map(i => 'mainmenu/menu_' + i)]);
    await cover(this, 'bfbgg');
    this.logo = await pic(this, 'bfdi-logo', 560, W / 2, 218);
    this.items = [];
    for (const [i, id] of ITEMS.entries()) {
      const it = new Sprite(); it.setFrames(await this.sparrow('mainmenu/menu_' + id) || []); it.id = id;
      const name = id === 'story_mode' ? 'story_mode' : id;
      const pre = suf => [name + suf, name.replace('_', ' ') + suf].find(p => it.animation.framesByPrefix(p).length) || name;
      it.animation.addByPrefix('idle', pre(' basic'), 24, true); it.animation.addByPrefix('selected', pre(' white'), 24, true); it.animation.play('idle');
      it.setGraphicSize(360); it.updateHitbox(); it.x = (W - it.width) / 2; it.y = 325 + i * 77;
      this.items.push(it); this.root.add(it);
    }
    const c = await pic(this, 'cred', 330, 175, 680); c.x = 8; c.y = H - c.height + 4;
    const v = this.text(0, H - 22, W - 8, `${this.md.versionText}  -  ${this.md.engine}`, 14, 'right'); this.root.add(v);
    this.change(0, true); this.ready = true;
  }
  change(d, silent) {
    this.sel = (this.sel + d + ITEMS.length) % ITEMS.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    this.items.forEach((it, i) => it.animation.play(i === this.sel ? 'selected' : 'idle'));
  }
  input(inp) {
    if (jp(inp, 'up')) this.change(-1);
    if (jp(inp, 'down')) this.change(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(TitleState); return; }
    if (!jp(inp, 'accept')) return;
    const it = this.items[this.sel];
    this.sound('confirmMenu');
    if (it.id === 'donate') { window.open('https://www.youtube.com/@jacknjellify', '_blank', 'noopener'); return; }
    this.locked = true;
    this.items.forEach(o => { if (o !== it) this.tweens.tween(o, { alpha: 0 }, 0.4, { ease: 'quadOut' }); });
    let n = 0; const fl = setInterval(() => { it.visible = !it.visible; if (++n > 12) { clearInterval(fl); it.visible = true; } }, 60);
    setTimeout(() => {
      if (it.id === 'options') this.switchTo(OptionsState, MainMenuState, this.sel);
      else this.switchTo({ story_mode: StoryMenuState, freeplay: Categories, credits: CreditsState }[it.id]);
    }, 800);
  }
}

// fetch and decode a screen's pictures together instead of one by one
const preload = (st, keys) => Promise.all(keys.map(k => st.img(k)));

// Weeks 1-4: banner on a card, week buttons below. The week files are named oddly; "stage", "stage2"... is their number.
const weekNo = w => +(/(\d+)$/.exec(w.background) || [0, 1])[1];
class Story extends MenuState {
  constructor(game, sel = 0) { super(game); this.sel = sel; this.init(); }
  async init() {
    this.game.playMenuMusic();
    this.weeks = this.game.catalog.weeks.slice().sort((a, b) => weekNo(a) - weekNo(b));
    await preload(this, ['storyBG', 'storyBG2', 'select', 'HARDDD', ...this.weeks.flatMap((w, i) => ['week' + (i + 1), i ? 'weekBanner' + (i + 1) : 'weekBanner'])]);
    await cover(this, 'storyBG');
    await pic(this, 'storyBG2', 940, 455, 262);
    this.banners = []; this.buttons = [];
    for (let i = 0; i < this.weeks.length; i++) this.banners.push(await pic(this, i ? 'weekBanner' + (i + 1) : 'weekBanner', 760, 455, 262));
    this.glow = await pic(this, 'select', 282, 0, 610); this.glow.color = 0xFFF27A;
    for (let i = 0; i < this.weeks.length; i++) this.buttons.push(await pic(this, 'week' + (i + 1), 262, 187 + i * 302, 610));
    this.hard = await pic(this, 'HARDDD', 300, 1090, 420);
    this.score = this.text(900, 40, 360, '', 26, 'center'); this.root.add(this.score);
    this.tracks = this.text(900, 110, 360, '', 28, 'center'); this.root.add(this.tracks);
    this.change(0, true); this.ready = true;
  }
  change(d, silent) {
    this.sel = (this.sel + d + this.weeks.length) % this.weeks.length;
    if (!silent) this.sound('scrollMenu', 0.4);
    const w = this.weeks[this.sel], soon = this.soon = !this.playable(w);
    this.banners.forEach((b, i) => { b.visible = i === this.sel; });
    this.glow.x = this.buttons[this.sel].x - (this.glow.width - this.buttons[this.sel].width) / 2;
    this.score.text = 'WEEK SCORE:\n' + this.game.weekScore(w, w.diffs[0]);
    this.tracks.text = 'TRACKS\n\n' + w.songs.map(s => s.name).join('\n');
    this.hard.visible = !soon;
  }
  playable(w) { return !w.locked && w.songs.every(s => this.mod.exists(`songs/${s.id}/Inst.ogg`)); }
  input(inp) {
    if (jp(inp, 'left') || jp(inp, 'up')) this.change(-1);
    if (jp(inp, 'right') || jp(inp, 'down')) this.change(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(MainMenuState, 0); return; }
    if (!jp(inp, 'accept')) return;
    if (this.soon) { this.sound('cancelMenu'); return; }
    this.locked = true; this.sound('confirmMenu');
    const b = this.buttons[this.sel], w = this.weeks[this.sel];
    let n = 0; const fl = setInterval(() => { b.color = n % 2 ? 0xFFFFFF : 0x33FFFF; if (++n > 12) clearInterval(fl); }, 80);
    setTimeout(() => this.game.startStory(w, w.diffs[0], this.sel), 900);
  }
}

// Clothes rack with one tag per song category
class Categories extends MenuState {
  constructor(game) { super(game); this.sel = game.lastCategory || 0; this.init(); }
  async init() {
    this.game.playMenuMusic();
    await preload(this, ['Background', 'Categories', 'thisarrow', ...this.md.freeplay.map(c => c.art)].map(k => 'freeplayselection/' + k));
    await cover(this, 'freeplayselection/Background');
    this.root.add(await this.rack());
    this.tags = [];
    for (const [i, c] of this.md.freeplay.entries()) { const t = await pic(this, 'freeplayselection/' + c.art, 168, W / 2 + (i - 1.5) * 182, 0); t.y = t.homeY = 258; this.tags.push(t); }
    this.arrow = await pic(this, 'freeplayselection/thisarrow', 70, 0, 600);
    this.change(0, true); this.arrow.x = this.arrowX; this.ready = true;
  }
  async rack() { const s = await this.sprite('freeplayselection/Categories'); s.setGraphicSize(1920); s.updateHitbox(); s.x = (W - s.width) / 2 - 1; s.y = 262 - s.height * 0.347 - 132; return s; }
  change(d, silent) {
    const n = this.tags.length; this.sel = (this.sel + d + n) % n;
    if (!silent) this.sound('scrollMenu', 0.4);
    const t = this.tags[this.sel]; this.arrowX = t.x + (t.width - this.arrow.width) / 2;
  }
  update(dt) {
    super.update(dt); if (!this.ready) return;
    const k = Math.min(1, dt * 12);
    this.arrow.x = lerp(this.arrow.x, this.arrowX, k);
    this.tags.forEach((t, i) => { t.y = lerp(t.y, t.homeY + (i === this.sel ? 18 : 0), k); });
  }
  input(inp) {
    if (jp(inp, 'left')) this.change(-1);
    if (jp(inp, 'right')) this.change(1);
    if (jp(inp, 'back')) { this.sound('cancelMenu'); this.switchTo(MainMenuState, 1); return; }
    if (jp(inp, 'accept')) {
      if (this.game.lastCategory !== this.sel) this.game.lastFreeplay = null;
      this.game.lastCategory = this.sel; this.sound('confirmMenu'); this.switchTo(Freeplay);
    }
  }
}
class Freeplay extends FreeplayState {
  songList() { const id = this.md.freeplay[this.game.lastCategory || 0].id; return this.game.catalog.songs.filter(s => s.category === id); }
  get bgKeys() { return ['freeplaybg']; }
  back() { this.switchTo(Categories); }
}
MENUS.yoylecake = { MainMenuState: Main, StoryMenuState: Story, FreeplayState: Freeplay };
