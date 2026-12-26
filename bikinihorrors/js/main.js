// App shell: input, settings, scores, state switching and the main loop.
import { Mod, W, H, view, setView, loadJSON, loadFont } from './util.js';
import { Renderer } from './gfx.js';
import { AudioSys } from './audio.js';
import { PlayState } from './play.js';
import { psychCatalogue, psychConfig, psychPaths } from './psych.js';
import { vsliceCatalogue, vsliceConfig, vslicePaths } from './vslice.js';
import { codenameBoot, codenameCatalogue, codenameStart } from './codename.js';
import { nmvPaths, nmvCatalogue, nmvBoot, nmvStart } from './nmv.js';
import { AlphabetFont, TitleState, FreeplayState, StoryMenuState } from './menus.js';
import './yoylemenus.js';

// ---------------------------------------------------------------- input
class Input {
  constructor() {
    this.down = new Set(); this.just = new Set(); this.rel = new Set();
    const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace']);
    addEventListener('keydown', e => {
      if (block.has(e.code) || game.state) e.preventDefault();
      if (!this.down.has(e.code)) this.just.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', e => { this.down.delete(e.code); this.rel.add(e.code); });
    addEventListener('blur', () => { this.down.clear(); });
  }
  pressed(c) { return this.down.has(c); }
  justPressed(c) { return this.just.has(c); }
  justReleased(c) { return this.rel.has(c); }
  endFrame() { this.just.clear(); this.rel.clear(); }
}

// ---------------------------------------------------------------- settings
const BIND_PRESETS = {
  arrows: [['ArrowLeft', 'KeyA'], ['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW'], ['ArrowRight', 'KeyD']],
  dfjk: [['KeyD', 'ArrowLeft'], ['KeyF', 'ArrowDown'], ['KeyJ', 'ArrowUp'], ['KeyK', 'ArrowRight']],
};
function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('fnfweb_settings') || '{}'); } catch (e) { }
  return Object.assign({ downscroll: false, ghostTapping: true, botplay: false, flashing: true, camZooms: true, shaders: true, splashes: true, volume: 0.8, bindPreset: 'arrows', customBinds: null }, s);
}

// ---------------------------------------------------------------- game
const game = {
  state: null, input: new Input(), settings: loadSettings(), mods: {}, playlist: null,
  saveSettings() {
    const { binds, ...rest } = this.settings;
    try { localStorage.setItem('fnfweb_settings', JSON.stringify(rest)); } catch (e) { }
    this.applySettings();
  },
  applySettings() {
    const cb = this.settings.customBinds;
    this.settings.binds = (Array.isArray(cb) && cb.length === 4) ? cb.map(r => r.filter(Boolean)) : (BIND_PRESETS[this.settings.bindPreset] || BIND_PRESETS.arrows);
    // keep two slots per lane for the controls screen
    this.settings.binds = this.settings.binds.map(r => [r[0] || null, r[1] || null]);
    if (this.audio) this.audio.volume = this.settings.volume;
  },
  toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.getElementById('toasts').appendChild(t);
    setTimeout(() => t.remove(), 3500);
  },
  setState(s) {
    if (this.state && this.state !== s) { this.state.destroy(); setView(); }
    this.state = s;
    showScreen(null);
  },
  // ------------------------------------------------ scores
  scoreKey(id, diff) { return `fnfweb_score_${this.modDef.id}_${id}_${String(diff).toLowerCase()}`; },
  getScore(id, diff) { try { return JSON.parse(localStorage.getItem(this.scoreKey(id, diff))) || { score: 0, rating: 0 }; } catch (e) { return { score: 0, rating: 0 }; } },
  saveScore(id, diff, score, rating) {
    const old = this.getScore(id, diff);
    if (score > old.score) try { localStorage.setItem(this.scoreKey(id, diff), JSON.stringify({ score, rating })); } catch (e) { }
  },
  weekScore(w, diff) {
    try { return +localStorage.getItem(`fnfweb_week_${this.modDef.id}_${w.name}_${String(diff).toLowerCase()}`) || 0; } catch (e) { return 0; }
  },
  // ------------------------------------------------ playing songs
  startFreeplay(entry, diffIndex) { this.restarted = false; this.playlist = null; this.current = { entry, diffIndex }; this.launch(); },
  startStory(week, diffName, sel) {
    this.playlist = { week, diffName, index: 0, total: 0, sel };
    this.playNext();
  },
  playNext() {
    this.restarted = false;
    const p = this.playlist;
    const entry = p.week.songs[p.index];
    const di = Math.max(0, entry.diffs.findIndex(d => d.toLowerCase() === p.diffName.toLowerCase()));
    this.current = { entry, diffIndex: di };
    this.launch();
  },
  async launch() {
    const { entry, diffIndex } = this.current;
    showScreen('loading');
    // game.json "loadingArt": { overlay, images } picks a random picture for each load, like the mod's own loading screen
    const art = this.modDef.loadingArt;
    if (art) {
      const u = [art.overlay, art.images[Math.floor(Math.random() * art.images.length)]].map(k => this.paths.imageUrl(k)).filter(Boolean);
      const el = document.getElementById('loading'); el.classList.add('art'); el.style.backgroundImage = u.map(x => `url("${x}")`).join(', ');
    }
    const status = document.getElementById('loadStatus');
    status.textContent = 'Loading ' + (entry.name || entry.id) + '…';
    this.audio.stopMenuMusic();
    try {
      const mod = this.mods[this.modDef.id];
      const cfg = this.modDef.format === 'psych' ? await psychConfig(this, mod, entry, diffIndex) : await vsliceConfig(this, mod, entry, diffIndex);
      const ps = new PlayState(this, cfg);
      await ps.load(p => { status.textContent = 'Loading ' + p + '…'; });
      this.setState(ps);
      if (!ps.preStarted) ps.startCountdown();
      ps.goLive();
    } catch (e) {
      console.error(e);
      status.textContent = 'Failed to load: ' + e.message;
      setTimeout(() => this.exitToMenu(), 4000);
    }
  },
  restartPlay() {
    this.restarted = true;
    if (this.state) { this.state.destroy(); this.state = null; }
    this.launch();
  },
  // called by PlayState when a song finishes normally
  songFinished(ps) {
    const { entry, diffIndex } = this.current;
    const diff = entry.diffs[diffIndex];
    if (!ps.cpuControlled) this.saveScore(entry.id, diff, ps.songScore, ps.ratingPercent);
    const p = this.playlist;
    if (p) {
      p.total += ps.cpuControlled ? 0 : ps.songScore;
      p.index++;
      if (p.index < p.week.songs.length) { if (this.state) { this.state.destroy(); this.state = null; } this.playNext(); return; }
      try {
        const k = `fnfweb_week_${this.modDef.id}_${p.week.name}_${p.diffName.toLowerCase()}`;
        if (p.total > (+localStorage.getItem(k) || 0)) localStorage.setItem(k, p.total);
      } catch (e) { }
    }
    this.exitToMenu();
  },
  exitToMenu() {
    if (this.state) { this.state.destroy(); this.state = null; }
    document.title = window.GAME_TITLE || document.title;
    const p = this.playlist; this.playlist = null;
    if (this.modDef.format === 'nmv') { nmvStart('FreeplayState'); return; }
    if (this.modDef.format === 'codename') { codenameStart(); return; }
    this.setState(p ? new StoryMenuState(this, p.sel) : new FreeplayState(this));
  },
  playMenuMusic() {
    if (!this.modDef || !this.audio) return;
    const u = this.mods[this.modDef.id].url(this.modDef.menuMusic);
    if (u) this.audio.playMenuMusic(u, 0.6);
  },
};
game.applySettings();
window.game = game;

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

// ---------------------------------------------------------------- boot
async function boot() {
  const canvas = document.getElementById('view');
  game.renderer = new Renderer(canvas);
  const status = document.getElementById('bootStatus');
  let conf;
  try {
    conf = await loadJSON('game.json');
    game.modDef = conf.mods[0];
    window.GAME_TITLE = conf.title; document.title = conf.title;
    document.getElementById('bootTitle').textContent = conf.title;
    game.mods[game.modDef.id] = await new Mod(game.modDef.id).init();
    game.mods[game.modDef.id].def = game.modDef;
  } catch (e) { status.textContent = 'Could not read game.json / manifest.json. Serve this folder over HTTP (see README).'; return; }
  const mod = game.mods[game.modDef.id];
  const nmv = game.modDef.format === 'nmv', cne = game.modDef.format === 'codename';
  game.paths = cne ? {} : nmv ? nmvPaths(mod) : game.modDef.format === 'psych' ? psychPaths(mod) : vslicePaths(mod);
  status.textContent = 'Reading songs…';
  try {
    if (cne) { await codenameBoot(game, mod); game.catalog = codenameCatalogue(); }
    else if (nmv) { await nmvBoot(game, mod); game.catalog = await nmvCatalogue(mod); }
    else [game.catalog, game.font] = await Promise.all([
      game.modDef.format === 'psych' ? psychCatalogue(mod) : vsliceCatalogue(mod),
      AlphabetFont.load(mod, game.paths),
    ]);
    game.hudFont = mod.files.has('fonts/vcr.ttf') ? await loadFont(mod, 'vcr.ttf') : '"Courier New", monospace';
    game.menuBpm = game.modDef.menuBpm || 102;
  } catch (e) { console.error(e); status.textContent = 'Failed to read the mod: ' + e.message; return; }
  status.textContent = '';
  const btn = document.getElementById('startBtn');
  btn.hidden = false; btn.focus();
  const unlockall = document.getElementById("unlockall")
  unlockall.hidden = false;
  btn.onclick = async () => {
    game.audio = new AudioSys(); game.applySettings(); await game.audio.resume();
    // ?song=<id>&diff=<index>&botplay jumps straight into a song (handy for testing)
    const q = new URLSearchParams(location.search);
    const auto = q.get('song') && game.catalog.songs.find(s => s.id.toLowerCase() === q.get('song').toLowerCase());
    if (auto && q.has('botplay')) game.settings.botplay = true;
    if (cne) { codenameStart(auto ? { song: auto.id, diff: q.get('diff') } : q.get('state')); return; }
    if (auto) { if (nmv) { showScreen('loading'); nmvStart({ song: auto.id }); return; } game.startFreeplay(auto, +(q.get('diff') || 0)); return; }
    if (nmv) { nmvStart(q.get('state') || 'Splash'); return; }
    game.setState(new TitleState(game));
  };

  const fit = () => {
    const st = document.getElementById('stage');
    const s = Math.min(innerWidth / view.w, innerHeight / view.h);
    st.style.width = view.w * s + 'px'; st.style.height = view.h * s + 'px';
  };
  view.onchange = fit;
  addEventListener('resize', fit); fit();

  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const s = game.state;
    if (s) {
      try { s.update(dt); if (game.state === s) s.render(game.renderer); }
      catch (e) { console.error(e); }
    }
    game.input.endFrame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
boot();
