// Psych Engine mod support: data loading + a Lua (Fengari) implementation of Psych's Lua API.
import { W, H, loadJSON, loadText, loadImage, loadFont, parseColor, getEase, clamp } from './util.js';
import { Sprite, Text, Group, VideoSprite, AnimateSprite, AnimateAtlas, parseSparrow, Frame, gridFrames } from './gfx.js';
import { NoteSkin, ARROW_RGB, recolorFrames } from './notes.js';
import { ctx as hxCtx, registerFlixel, makeInterp, runCode, FlxSprite, FlxSpriteGroup, FlxTimer, LazyImage, SoundHandle } from './hx.js';
import { Character } from './character.js';
import { RuntimeShader } from './shader.js';

// ---------------------------------------------------------------- paths
export function psychPaths(mod) {
  const img = k => mod.url(`shared/images/${k}.png`) || mod.url(`images/${k}.png`);
  return {
    mod,
    imageUrl: img,
    xmlUrl: k => mod.url(`shared/images/${k}.xml`) || mod.url(`images/${k}.xml`),
    first: keys => keys.find(k => k && img(k)) || null,
    charUrl: n => mod.url(`shared/characters/${n}.json`) || mod.url(`characters/${n}.json`),
    soundUrl: k => mod.url(`shared/sounds/${k}.ogg`) || mod.url(`sounds/${k}.ogg`),
    musicUrl: k => mod.url(`shared/music/${k}.ogg`) || mod.url(`music/${k}.ogg`),
    videoUrl: k => mod.url(`videos/${k}.mp4`),
    textUrl: p => mod.url(`shared/${p}`) || mod.url(p),
  };
}
export const formatSongPath = s => String(s).toLowerCase().replace(/ /g, '-');

// ---------------------------------------------------------------- mod catalogue
export async function psychCatalogue(mod) {
  const songs = [], weeks = [];
  let weekFiles = [...mod.files.values()].filter(f => /^shared\/weeks\/.*\.json$/i.test(f)).sort();
  const wl = mod.url('shared/weeks/weekList.txt');
  if (wl) {
    const order = (await loadText(wl)).split(/\r?\n/).map(x => x.trim().toLowerCase()).filter(Boolean);
    const rank = f => { const i = order.indexOf(f.split('/').pop().slice(0, -5).toLowerCase()); return i < 0 ? 1e9 : i; };
    weekFiles = weekFiles.slice().sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }
  const seen = new Set();
  for (const wf of weekFiles) {
    const w = await loadJSON(mod.base + wf.split('/').map(encodeURIComponent).join('/'));
    const diffs = (w.difficulties || 'Easy,Normal,Hard').split(',').map(s => s.trim()).filter(Boolean);
    const entries = w.songs.map(([name, icon, color]) => ({ id: formatSongPath(name), name, icon, color, diffs, week: w.weekName || w.storyName }));
    // shortcut: finished weeks aren't tracked, so only weeks that wait for a week the mod doesn't have (teasers) stay locked
    const locked = w.startUnlocked === false && !!w.weekBefore && !weekFiles.some(f => f.toLowerCase().endsWith('/' + w.weekBefore.toLowerCase() + '.json'));
    for (const e of entries) { seen.add(e.id); if (!w.hideFreeplay && !locked) songs.push(e); }
    if (!w.hideStoryMode) {
      const props = [];
      for (const c of w.weekCharacters || []) {
        if (!c) { props.push(null); continue; }
        const u = mod.url(`shared/images/menucharacters/${c}.json`);
        if (!u) { props.push(null); continue; }
        const j = await loadJSON(u);
        props.push({ image: 'menucharacters/' + j.image, prefix: j.idle_anim, scale: j.scale ?? 1, offset: j.position || [0, 0], flipX: !!j.flipX, antialiasing: j.antialiasing !== false });
      }
      const base = wf.split('/').pop().replace(/\.json$/i, '');
      weeks.push({ locked, name: w.weekName || base, subtitle: w.storyName, titleImage: 'storymenu/' + base, background: w.weekBackground || '', songs: entries, diffs, props });
    }
  }
  for (const f of mod.files.values()) {
    const m = /^shared\/data\/([^/]+)\/\1\.json$/i.exec(f);
    // charts not in any week are listed as secret, but only if their audio is present
    if (m && !seen.has(m[1].toLowerCase()) && mod.url(`songs/${formatSongPath(m[1])}/Inst.ogg`)) songs.push({ id: m[1], name: m[1], icon: 'pico', color: [80, 80, 120], diffs: ['Normal'], secret: true });
  }
  // game.json "freeplay": song lists that a mod hardcodes in its exe instead of its week files
  const own = mod.def && mod.def.freeplay;
  if (own) {
    songs.length = 0;
    for (const cat of own) for (const [name, icon] of cat.songs) {
      const id = formatSongPath(name);
      songs.push({ id, name: name.replace(/-/g, ' '), icon, color: [146, 113, 253], diffs: cat.diffs || ['Hard'], category: cat.id });
    }
  }
  return { songs, weeks };
}

// ---------------------------------------------------------------- chart
async function loadPsychChart(mod, songId, diff) {
  const dir = `shared/data/${songId}/`;
  const d = formatSongPath(diff);
  const file = (d === 'normal' ? `${songId}.json` : `${songId}-${d}.json`);
  const url = mod.url(dir + file) || mod.url(dir + songId + '.json');
  const raw = await loadJSON(url);
  const s = (raw.song && typeof raw.song === 'object') ? raw.song : raw;
  const isV1 = typeof s.format === 'string' && s.format.startsWith('psych_v1');
  const notes = [], events = [], sections = [], bpmChanges = [{ time: 0, bpm: s.bpm }];
  let bpm = s.bpm, time = 0;
  for (const sec of s.notes || []) {
    if (sec.changeBPM && sec.bpm && sec.bpm !== bpm) { bpm = sec.bpm; bpmChanges.push({ time, bpm }); }
    const beats = sec.sectionBeats ?? (sec.lengthInSteps ? sec.lengthInSteps / 4 : 4);
    sections.push({ mustHit: !!sec.mustHitSection, gfSection: !!sec.gfSection, altAnim: !!sec.altAnim, beats, time, bpm });
    for (const n of sec.sectionNotes || []) {
      if (n[1] < 0) { events.push({ time: n[0], name: n[2], v1: String(n[3] ?? ''), v2: String(n[4] ?? '') }); continue; }
      let lane = n[1] % 4, player;
      if (isV1) player = n[1] < 4;
      else player = n[1] < 4 ? sec.mustHitSection : !sec.mustHitSection;
      let type = n[3];
      if (typeof type === 'number') type = ['', 'Alt Animation', 'Hey!', 'Hurt Note', 'GF Sing', 'No Animation'][type] || '';
      if (type === true) type = 'Alt Animation';
      notes.push({ time: n[0], lane, player, length: n[2] > 0 ? n[2] : 0, type: type || '' });
    }
    time += beats * (60000 / bpm);
  }
  for (const e of s.events || []) for (const x of e[1]) events.push({ time: e[0], name: x[0], v1: String(x[1] ?? ''), v2: String(x[2] ?? '') });
  // Psych also loads data/<song>/events.json on top of the chart's own events
  const evUrl = mod.url(dir + 'events.json');
  if (evUrl) {
    try {
      const ej = await loadJSON(evUrl); const es = (ej.song && typeof ej.song === 'object') ? ej.song : ej;
      for (const e of es.events || []) for (const x of e[1]) events.push({ time: e[0], name: x[0], v1: String(x[1] ?? ''), v2: String(x[2] ?? '') });
      for (const sec of es.notes || []) for (const n of sec.sectionNotes || []) if (n[1] < 0) events.push({ time: n[0], name: n[2], v1: String(n[3] ?? ''), v2: String(n[4] ?? '') });
    } catch (e) { console.warn('events.json', e); }
  }
  return { song: s, chart: { notes, events, sections, bpmChanges, speed: s.speed || 1 } };
}

// ---------------------------------------------------------------- built-in Psych events
function builtinEvent(ps, e) {
  const v1 = e.v1, v2 = e.v2;
  const who = s => { s = String(s).toLowerCase().trim(); return (s === 'bf' || s === 'boyfriend' || s === '1') ? 'bf' : (s === 'gf' || s === 'girlfriend' || s === '2') ? 'gf' : 'dad'; };
  switch (e.name) {
    case 'Hey!': {
      const t = parseFloat(v2) || 0.6;
      for (const c of [ps.boyfriend, ps.gf]) if (c && c.hasAnimation('hey')) { c.playAnim('hey', true); c.specialAnim = true; c.heyTimer = t; }
      break;
    }
    case 'Play Animation': {
      const c = ps[{ bf: 'boyfriend', gf: 'gf', dad: 'dad' }[who(v2 || 'dad')]];
      if (c && c.hasAnimation(v1)) { c.playAnim(v1, true); c.specialAnim = true; }
      break;
    }
    case 'Change Character': {
      const t = who(v1);
      const setName = () => { const L = ps.luaBridge; const c = t === 'bf' ? ps.boyfriend : t === 'dad' ? ps.dad : ps.gf; if (L && c) L.setGlobalAll(t === 'bf' ? 'boyfriendName' : t === 'dad' ? 'dadName' : 'gfName', c.curCharacter); };
      ps.changeCharacter(t, v2.trim()).then(setName); setName();
      break;
    }
    case 'Screen Shake': {
      const parse = s => { const p = String(s).split(',').map(x => parseFloat(x.trim())); return { d: p[0] || 0, i: p[1] || 0 }; };
      const a = parse(v1), b = parse(v2);
      if (a.d > 0 && a.i !== 0) ps.camGame.shake(a.i, a.d);
      if (b.d > 0 && b.i !== 0) ps.camHUD.shake(b.i, b.d);
      break;
    }
    case 'Add Camera Zoom':
      if (ps.settings.camZooms !== false && ps.camGame.zoom < 1.35) {
        const g = parseFloat(v1), h = parseFloat(v2);
        ps.camGame.zoom += isNaN(g) ? 0.015 : g; ps.camHUD.zoom += isNaN(h) ? 0.03 : h;
      }
      break;
    case 'Change Scroll Speed': {
      const mult = isNaN(parseFloat(v1)) ? 1 : parseFloat(v1);
      const dur = isNaN(parseFloat(v2)) ? 0 : parseFloat(v2);
      const target = ps.baseSpeed * mult;
      if (dur <= 0) ps.songSpeed = target;
      else { if (ps.speedTween) ps.speedTween.cancel(); ps.speedTween = ps.tweens.tween(ps, { songSpeed: target }, dur, { ease: 'linear' }); }
      break;
    }
    case 'Set Property': {
      const L = ps.luaBridge;
      if (L) L.setPropertyString(v1, v2);
      break;
    }
    case 'Alt Idle Animation': {
      const c = ps[{ bf: 'boyfriend', gf: 'gf', dad: 'dad' }[who(v1)]];
      if (c) { c.idleSuffix = v2; c.recalcDanceIdle(); }
      break;
    }
    case 'Camera Follow Pos': {
      const x = parseFloat(v1), y = parseFloat(v2);
      if (isNaN(x) && isNaN(y)) ps.isCameraOnForcedPos = false;
      else { ps.camFollow.x = isNaN(x) ? 0 : x; ps.camFollow.y = isNaN(y) ? 0 : y; ps.isCameraOnForcedPos = true; }
      break;
    }
    // Furry Funkers' engine additions
    case 'SetCamZoomInterval': ps.camZoomInterval = Math.max(1, parseInt(v1) || 4); break;
    case 'Change Camera Zoom': ps.defaultCamZoom = parseFloat(v1) || ps.stage.zoom; break;
    case 'Play Video': { const u = ps.paths.videoUrl(v1.trim()); if (u) ps.playVideoEvent(u); break; }
    case 'Play Sound': ps.playSound(v1, parseFloat(v2) || 1); break;
  }
}

// ---------------------------------------------------------------- Psych 1.0 stage JSON "objects"
async function psychStageObjects(paths, objects) {
  const out = [];
  for (const o of objects) {
    const t = o.type;
    if (t === 'gf' || t === 'dad' || t === 'boyfriend') { out.push(t === 'boyfriend' ? 'bf' : t); continue; }
    if (o.filters != null && !(o.filters & 2)) continue; // LOW_QUALITY only
    const s = new Sprite(o.x || 0, o.y || 0);
    try {
      if (t === 'square') s.makeGraphic(1, 1, parseColor(o.color || 'FFFFFF'));
      else if (t === 'animatedSprite') {
        const f = await loadSparrowSafe(paths, o.image);
        s.setFrames(f);
        for (const a of o.animations || []) {
          const ok = a.indices && a.indices.length ? s.animation.addByIndices(a.anim, a.name, a.indices, '', a.fps ?? 24, !!a.loop) : s.animation.addByPrefix(a.anim, a.name, a.fps ?? 24, !!a.loop);
          if (ok && a.offsets) (s.animOffsets = s.animOffsets || {})[a.anim] = a.offsets;
        }
        const first = o.firstAnimation || (o.animations && o.animations[0] && o.animations[0].anim);
        if (first) { s.animation.play(first, true); const off = s.animOffsets && s.animOffsets[first]; if (off) s.offset.set(off[0], off[1]); }
      } else {
        const u = paths.imageUrl(o.image); if (u) s.loadGraphic(await loadImage(u)); else console.warn('stage image missing', o.image);
      }
    } catch (e) { console.warn('stage object', o.name, e); }
    const sc = o.scale || [1, 1];
    if (t !== 'square' || true) { s.scale.set(sc[0], sc[1]); s.updateHitbox(); }
    if (o.scroll) s.scrollFactor.set(o.scroll[0], o.scroll[1]);
    s.alpha = o.alpha ?? 1; s.angle = o.angle || 0; s.flipX = !!o.flipX; s.flipY = !!o.flipY;
    s.antialiasing = o.antialiasing !== false;
    if (o.color && t !== 'square') s.color = parseColor(o.color);
    if (o.blend) s.blend = { add: 'lighter', multiply: 'multiply', screen: 'screen' }[String(o.blend).toLowerCase()] || null;
    s.stageName = o.name;
    out.push(s);
  }
  return out;
}
async function loadSparrowSafe(paths, key) {
  const iu = paths.imageUrl(key), xu = paths.xmlUrl(key);
  if (!iu) { console.warn('stage atlas missing', key); return []; }
  const img = await loadImage(iu);
  return xu ? parseSparrow(img, await loadText(xu)) : [new Frame(img, 'main', 0, 0, img.width, img.height)];
}

// ---------------------------------------------------------------- PlayState config
export async function psychConfig(game, mod, entry, diffIndex) {
  const paths = psychPaths(mod);
  const diff = entry.diffs[diffIndex] || 'Normal';
  const { song, chart } = await loadPsychChart(mod, entry.id, diff);
  const stageName = song.stage || 'stage';
  let st = {};
  const su = mod.url(`shared/stages/${stageName}.json`);
  if (su) st = await loadJSON(su);
  else st = { defaultZoom: 0.9, boyfriend: [770, 100], girlfriend: [400, 130], opponent: [100, 100] };
  const stage = {
    name: stageName, zoom: st.defaultZoom ?? 0.9,
    bf: st.boyfriend || [770, 100], gf: st.girlfriend || [400, 130], dad: st.opponent || [100, 100],
    bfCam: st.camera_boyfriend || [0, 0], dadCam: st.camera_opponent || [0, 0], gfCam: st.camera_girlfriend || [0, 0],
    hideGF: !!st.hide_girlfriend, cameraSpeed: st.camera_speed ?? 1, propSprites: [],
  };
  if (Array.isArray(st.objects)) stage.layout = await psychStageObjects(paths, st.objects);
  // Psych: Paths.inst(SONG.song) -> songs/<formatted song name>/
  const songFolder = mod.url(`songs/${formatSongPath(song.song || entry.id)}/Inst.ogg`) ? formatSongPath(song.song || entry.id) : entry.id;
  const instUrl = mod.url(`songs/${songFolder}/Inst.ogg`);
  const voiceUrls = [];
  if (song.needsVoices !== false) {
    for (const v of ['Voices', 'voices', 'Voices-Player', 'Voices-Opponent']) { const u = mod.url(`songs/${songFolder}/${v}.ogg`); if (u && !voiceUrls.includes(u)) voiceUrls.push(u); }
  }
  // custom note types (.txt property lists)
  const noteTypes = {};
  for (const f of mod.files.values()) {
    const m = /^mods\/custom_notetypes\/(.+)\.txt$/i.exec(f) || /^shared\/custom_notetypes\/(.+)\.txt$/i.exec(f);
    if (!m) continue;
    const t = await loadText(mod.base + f.split('/').map(encodeURIComponent).join('/'));
    const props = {};
    for (const line of t.split(/\r?\n/)) {
      const kv = /^\s*(\w+)\s*=\s*(.+?)\s*$/.exec(line); if (!kv) continue;
      let v = kv[2]; v = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v.replace(/^['"]|['"]$/g, '') : +v;
      props[kv[1]] = v;
    }
    noteTypes[m[1]] = props;
  }
  const font = await loadFont(mod, 'vcr.ttf');
  const gameOverDefaults = { character: song.gameOverChar || 'bf-dead', deathSound: song.gameOverSound || 'fnf_loss_sfx', loopMusic: song.gameOverLoop || 'gameOver', endMusic: song.gameOverEnd || 'gameOverEnd' };
  return {
    format: 'psych', mod, paths, chart, stage, songId: entry.id, songPathName: formatSongPath(song.song || entry.id), displayName: song.song || entry.name,
    difficultyName: diff, difficultyIndex: diffIndex, difficulties: entry.diffs, psychSong: song,
    chars: { bf: song.player1 || 'bf', dad: song.player2 || 'dad', gf: song.gfVersion || song.player3 || 'gf' },
    instUrl, voiceUrls, noteTypes, hudFont: font,
    pauseMusic: (game.modDef.pauseMusic && paths.musicUrl(game.modDef.pauseMusic)) || paths.musicUrl('tea-time') || paths.musicUrl('breakfast'),
    loadSkin: async ps => {
      const rgb = mod.def.noteRGB !== false && !song.disableNoteRGB; // Psych 0.6 mods (noteRGB:false) ship pre-coloured notes
      const skin = await NoteSkin.psych(paths, song.arrowSkin || 'noteSkins/NOTE_assets', rgb);
      ps.splashFrames = await ps.sparrow(paths.first([song.splashSkin, 'noteSplashes/noteSplashes', 'noteSplashes']));
      if (rgb && ps.splashFrames.length) ps.splashLaneFrames = ARROW_RGB.map(pal => recolorFrames(ps.splashFrames, pal));
      ps.splashPrefix = (col, v) => `note splash ${col} ${v}`;
      return skin;
    },
    loadTextureSkin: tex => NoteSkin.psych(paths, paths.first([tex, 'noteSkins/' + tex]) || 'noteSkins/NOTE_assets', mod.def.noteRGB !== false && !song.disableNoteRGB),
    builtinEvent,
    gameOver: ps => ({ ...gameOverDefaults, ...(ps.gameOverOverride || {}) }),
    createHooks: ps => createPsychHooks(ps, mod, paths, entry),
  };
}

// ---------------------------------------------------------------- HScript ports (.hx files of this mod)
function hxPorts(ps, entry) {
  const hooks = [];
  if (entry.id === 'silly-billy') {
    // data/silly-billy/note pull thing.hx
    hooks.push({
      name: 'note pull thing.hx',
      onSpawnNote(ps, n) {
        if (n.mustPress) return;
        ps.tweens.num(0.5, 1.6, 1.8, { ease: 'quartIn', onUpdate: t => { n.multSpeed = t.value; } });
      }
    });
  }
  if (entry.id === 'loony-lunchly') {
    // data/loony-lunchly/Character.hx – extra singer for 'char Sing' notes
    const def = { characterName: 'pico-player', x: -250, y: 350, appear: 1677, disappear: 1937, noteType: 'char Sing' };
    let ch = null;
    hooks.push({
      name: 'Character.hx',
      async onCreatePost(ps) {
        const p = Character.load(ps.mod, def.characterName, false, 'psych', ps.paths).then(c => {
          ch = c; c.danceEvery = c.danceIdle ? 1 : 2;
          c.x = ps.dadGroup.x + def.x + c.positionArray[0]; c.y = ps.dadGroup.y + def.y + c.positionArray[1];
          c.visible = false; ps.dadGroup.add(c);
          (ps.extraCharacters = ps.extraCharacters || []).push(c);
        });
        (ps.pending = ps.pending || []).push(p);
      },
      onStepHit(ps, step) {
        if (!ch) return;
        if (step === def.appear) { ch.visible = true; ch.dance(); }
        else if (step === def.disappear) ch.visible = false;
      },
      onNoteHit(ps, n, isPlayer) { if (ch && !isPlayer && n.noteType === def.noteType) ch.sing(n.lane); },
    });
  }
  return hooks;
}

// ================================================================== Lua bridge
const F = () => window.fengari;
const FUNCTION_STOP = '##PSYCHLUA_FUNCTIONSTOP';
const FUNCTION_CONTINUE = '##PSYCHLUA_FUNCTIONCONTINUE';
const INSTANCE_PREFIX = '##PSYCHLUA_STRINGTOOBJ';

const KEYMAP = { ENTER: ['Enter', 'NumpadEnter'], SHIFT: ['ShiftLeft', 'ShiftRight'], SPACE: ['Space'], ESCAPE: ['Escape'], BACKSPACE: ['Backspace'], CONTROL: ['ControlLeft', 'ControlRight'], ALT: ['AltLeft', 'AltRight'], TAB: ['Tab'], LEFT: ['ArrowLeft'], RIGHT: ['ArrowRight'], UP: ['ArrowUp'], DOWN: ['ArrowDown'] };
function keyCodes(name) {
  name = String(name).toUpperCase();
  if (KEYMAP[name]) return KEYMAP[name];
  if (/^[A-Z]$/.test(name)) return ['Key' + name];
  if (/^[0-9]$/.test(name)) return ['Digit' + name];
  const nums = { ZERO: 0, ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9 };
  if (name in nums) return ['Digit' + nums[name]];
  return [name];
}

const LUA51_COMPAT = `
math.pow = math.pow or function(a, b) return a ^ b end
math.mod = math.mod or math.fmod
math.log10 = math.log10 or function(x) return math.log(x, 10) end
math.atan2 = math.atan2 or function(y, x) return math.atan(y, x) end
math.cosh = math.cosh or function(x) return (math.exp(x) + math.exp(-x)) / 2 end
math.sinh = math.sinh or function(x) return (math.exp(x) - math.exp(-x)) / 2 end
math.tanh = math.tanh or function(x) local a, b = math.exp(x), math.exp(-x) return (a - b) / (a + b) end
math.ldexp = math.ldexp or function(m, e) return m * 2 ^ e end
unpack = unpack or table.unpack
loadstring = loadstring or load
table.getn = table.getn or function(t) return #t end
table.maxn = table.maxn or function(t) local n = 0 for k in pairs(t) do if type(k) == 'number' and k > n then n = k end end return n end
string.gfind = string.gfind or string.gmatch
getfenv = getfenv or function() return _G end
setfenv = setfenv or function(f) return f end
os.exit = webExit
os.execute = webExecute
local _floor = math.floor
do
  local fmt = string.format
  string.format = function(f, ...)
    local a = table.pack(...)
    if type(f) == 'string' and f:find('%%[-+ #0]*%d*[dixX]') then
      for i = 1, a.n do if type(a[i]) == 'number' and math.type(a[i]) == 'float' and a[i] == a[i] and a[i] ~= math.huge and a[i] ~= -math.huge then a[i] = math.tointeger(a[i] >= 0 and _floor(a[i]) or math.ceil(a[i])) or a[i] end end
    end
    return fmt(f, table.unpack(a, 1, a.n))
  end
end
`;

// Haxe Map API over a JS Map
class HxMap extends Map { exists(k) { return this.has(k); } remove(k) { return this.delete(k); } }

const luaNames = new Map();
const luaName = n => { let s = luaNames.get(n); if (!s) { s = F().to_luastring(n); luaNames.set(n, s); } return s; };
class LuaBridge {
  constructor(ps, mod, paths, entry) {
    this.ps = ps; this.mod = mod; this.paths = paths; this.entry = entry;
    this.scripts = [];
    this.objects = ps.variables; // Psych 1.0 keeps Lua objects and setVar values in one map
    this.tweens = new Map(); this.timers = new Map();
    this.syncImg = new Map(); this.syncText = new Map();
    this.fonts = new Map();
    this.saves = {};
    this.sounds = new Map(); // tagged playSound handles
    this.prefs = game_prefs(ps);
    ps.luaBridge = this;
    this.frags = new Map(); this.extraScripts = new Map(); // shaders/*.frag and addLuaScript files, loaded up front
    if (ps.v06) Object.defineProperty(ps, 'comboOffset', { get: () => this.prefs.data.comboOffset });
    // PlayState fields that runHaxeCode snippets reach through `game`
    for (const k of ['modchartTweens', 'modchartTimers', 'modchartSprites', 'modchartTexts', 'modchartSounds']) if (!ps[k]) ps[k] = new HxMap();
    if (!ps.callOnLuas) ps.callOnLuas = (f, args) => this.callAll(f, args || []);
    if (!ps.setOnLuas) ps.setOnLuas = (k, v) => this.setGlobalAll(k, v);
  }

  // ------------------------------------------------------------ assets (preloaded so Lua can stay synchronous)
  async preload(sources) {
    const lits = new Set();
    for (const src of sources) for (const m of src.matchAll(/(['"])((?:\\.|(?!\1).)*?)\1|\[\[([\s\S]*?)\]\]/g)) { const v = m[2] ?? m[3]; if (v && v.length < 120) lits.add(v.toLowerCase()); }
    // event values name images too (flashImage 'nikelogoofdespair,000000')
    for (const e of this.ps.chart.events || []) for (const v of [e.v1, e.v2]) for (const part of String(v ?? '').split(',')) if (part.trim()) lits.add(part.trim().toLowerCase());
    const get = f => loadText(this.mod.base + f.split('/').map(encodeURIComponent).join('/'));
    await Promise.all([...this.mod.files.values()].filter(f => /^(shared\/)?shaders\/.+\.frag$/i.test(f)).map(async f => { this.frags.set(f.split('/').pop().slice(0, -5).toLowerCase(), await get(f)); }));
    const imgs = [...this.mod.files.values()].filter(f => /^shared\/images\/.+\.png$/i.test(f));
    const want = [];
    for (const f of imgs) {
      const key = f.slice('shared/images/'.length, -4).toLowerCase();
      const base = key.split('/').pop();
      let hit = lits.has(key) || lits.has(base);
      if (!hit) for (const l of lits) if (l.length >= 4 && (base.endsWith(l) || key.endsWith(l))) { hit = true; break; }
      if (hit && !key.startsWith('characters/')) want.push(key);
    }
    // rating/combo images are built from string pieces in scripts ('num' + n), so always cache them
    for (const k of ['sick', 'good', 'bad', 'shit', 'combo', ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'num' + i)]) want.push(k);
    await Promise.all(want.map(k => this.preloadImage(k)));
    // character JSON text for getTextFromFile
    const texts = [...this.mod.files.values()].filter(f => /^shared\/(characters|data|stages|weeks)\/.+\.(json|txt)$/i.test(f) && !/\/data\/[^/]+\/[^/]+\.json$/i.test(f));
    await Promise.all(texts.map(async f => { try { this.syncText.set(f.slice(7).toLowerCase(), await loadText(this.mod.base + f.split('/').map(encodeURIComponent).join('/'))); } catch (e) { } }));
    for (const f of [...this.mod.files.values()].filter(f => /^fonts\/.+\.[ot]tf$/i.test(f))) {
      const name = f.slice(6);
      this.fonts.set(name.toLowerCase(), await loadFont(this.mod, name));
    }
  }
  async preloadImage(key) {
    const u = this.paths.imageUrl(key); if (!u) return;
    try {
      this.syncImg.set(u, await loadImage(u));
      const x = this.paths.xmlUrl(key); if (x) this.syncText.set(x, await loadText(x));
    } catch (e) { }
  }
  // addLuaScript('folder/name') files, including ones those files add
  async loadExtraScripts(sources) {
    const all = [...this.mod.files.values()], found = [];
    for (let q = sources.slice(); q.length;) {
      for (const m of q.pop().matchAll(/addLuaScript\s*\(\s*(['"])(.+?)\1/g)) {
        const key = m[2].replace(/\.lua$/i, '').toLowerCase(); if (this.extraScripts.has(key)) continue;
        const f = all.find(x => [`shared/${key}.lua`, `${key}.lua`].includes(x.toLowerCase())); if (!f) { console.warn('[lua] missing script', m[2]); continue; }
        const src = await loadText(this.mod.base + f.split('/').map(encodeURIComponent).join('/'));
        this.extraScripts.set(key, { f, src }); found.push(src); q.push(src);
      }
    }
    return found;
  }
  setShader(o, k, v) { const s = this.obj(o); if (s && s.shader && s.shader.set) s.shader.set(k, v); }
  imageNow(key) { const u = this.paths.imageUrl(key); return u ? this.syncImg.get(u) : null; }
  // Applies an image to a sprite now if cached, otherwise when it arrives.
  withImage(key, fn) {
    const u = this.paths.imageUrl(key);
    if (!u) { console.warn('[lua] missing image', key); return; }
    const im = this.syncImg.get(u);
    if (im) { fn(im, this.syncText.get(this.paths.xmlUrl(key) || '')); return; }
    const p = (async () => {
      const img = await loadImage(u); this.syncImg.set(u, img);
      const xu = this.paths.xmlUrl(key); let xml = null;
      if (xu) { xml = await loadText(xu); this.syncText.set(xu, xml); }
      fn(img, xml);
    })().catch(e => console.warn(e));
    (this.ps.pending = this.ps.pending || []).push(p);
  }
  font(name) { return this.fonts.get(String(name).toLowerCase()) || this.ps.hudFont; }

  // ------------------------------------------------------------ lua state
  async addScript(name, src) {
    const { lua, lauxlib, lualib, to_luastring } = F();
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const sc = { name, L, closed: false };
    this.scripts.push(sc);
    this.cur = sc;
    this.registerAll(sc);
    this.setGlobals(sc);
    // a desktop script closing the game goes back to the menu here
    this.reg(sc, 'webExit', () => { setTimeout(() => { if (!this.ps.stopped) { this.ps.destroy(); this.ps.game.exitToMenu(); } }, 0); });
    this.reg(sc, 'webExecute', cmd => { const u = /https:\/\/\S+/.exec(String(cmd)); if (u) window.open(u[0], '_blank', 'noopener'); });
    // Psych runs LuaJIT (Lua 5.1); give Fengari (5.3) the 5.1 functions scripts rely on
    lauxlib.luaL_dostring(L, to_luastring(LUA51_COMPAT));
    const st = lauxlib.luaL_loadbuffer(L, to_luastring(src), null, to_luastring('@' + name));
    if (st !== lua.LUA_OK) { console.error('[lua] load error', name, lua.lua_tojsstring(L, -1)); sc.closed = true; return; }
    const r = lua.lua_pcall(L, 0, 0, 0);
    if (r !== lua.LUA_OK) { console.error('[lua] run error', name, lua.lua_tojsstring(L, -1)); lua.lua_settop(L, 0); }
  }

  push(L, v, depth = 0) {
    const { lua } = F();
    if (v === null || v === undefined) lua.lua_pushnil(L);
    else if (typeof v === 'boolean') lua.lua_pushboolean(L, v);
    else if (typeof v === 'number') lua.lua_pushnumber(L, v);
    else if (typeof v === 'string') lua.lua_pushliteral(L, v);
    else if (Array.isArray(v) && depth < 4) {
      lua.lua_createtable(L, v.length, 0);
      v.forEach((x, i) => { this.push(L, x, depth + 1); lua.lua_rawseti(L, -2, i + 1); });
    } else if (typeof v === 'object' && depth < 2 && Object.getPrototypeOf(v) === Object.prototype) {
      lua.lua_newtable(L);
      for (const k in v) { lua.lua_pushliteral(L, k); this.push(L, v[k], depth + 1); lua.lua_rawset(L, -3); }
    } else if (typeof v === 'object') lua.lua_pushboolean(L, true); // opaque objects read as "exists"
    else lua.lua_pushnil(L);
  }
  get(L, i, depth = 0) {
    const { lua } = F();
    const t = lua.lua_type(L, i);
    switch (t) {
      case lua.LUA_TNIL: case lua.LUA_TNONE: return null;
      case lua.LUA_TBOOLEAN: return lua.lua_toboolean(L, i);
      case lua.LUA_TNUMBER: return lua.lua_tonumber(L, i);
      case lua.LUA_TSTRING: return lua.lua_tojsstring(L, i);
      case lua.LUA_TTABLE: {
        if (depth > 4) return null;
        const idx = lua.lua_absindex(L, i);
        const obj = {}; let arr = true, n = 0;
        lua.lua_pushnil(L);
        while (lua.lua_next(L, idx) !== 0) {
          const kt = lua.lua_type(L, -2);
          const k = kt === lua.LUA_TNUMBER ? lua.lua_tonumber(L, -2) : lua.lua_tojsstring(L, -2);
          if (typeof k !== 'number') arr = false;
          obj[k] = this.get(L, -1, depth + 1); n++;
          lua.lua_pop(L, 1);
        }
        if (arr && n > 0) { const a = []; for (let k = 1; k <= n; k++) { if (!(k in obj)) return obj; a.push(obj[k]); } return a; }
        return n === 0 ? [] : obj;
      }
      default: return null;
    }
  }
  reg(sc, name, fn) {
    const { lua, to_luastring } = F();
    const self = this;
    lua.lua_pushjsfunction(sc.L, L => {
      const n = lua.lua_gettop(L);
      const args = []; for (let i = 1; i <= n; i++) args.push(self.get(L, i));
      let r;
      const prev = self.cur; self.cur = sc;
      try { r = fn.apply(self, args); } catch (e) { console.warn(`[lua:${sc.name}] ${name}:`, e); r = undefined; }
      self.cur = prev;
      if (r === undefined) return 0;
      self.push(L, r);
      return 1;
    });
    lua.lua_setglobal(sc.L, to_luastring(name));
  }
  // Hot path (conductor/score globals go to every script many times a second): skip primitives the script already has,
  // and encode each name once.
  setGlobal(sc, name, v) {
    const prim = v === null || v === undefined || typeof v !== 'object' && typeof v !== 'function';
    const last = sc.lastGlobals || (sc.lastGlobals = new Map());
    if (prim && last.has(name) && Object.is(last.get(name), v)) return;
    if (prim) last.set(name, v); else last.delete(name);
    const { lua } = F(); this.push(sc.L, v); lua.lua_setglobal(sc.L, luaName(name));
  }
  setGlobalAll(name, v) { for (const sc of this.scripts) if (!sc.closed) this.setGlobal(sc, name, v); }
  callOne(sc, fname, args) {
    const { lua, to_luastring } = F();
    if (sc.closed) return undefined;
    const L = sc.L;
    // most scripts lack most callbacks; remember misses, rechecked each second in case a script defines one later
    const now = performance.now();
    if (!sc.missing || now - sc.missingAt > 250) { sc.missing = new Set(); sc.missingAt = now; }
    if (sc.missing.has(fname)) return undefined;
    const t = lua.lua_getglobal(L, luaName(fname));
    if (t !== lua.LUA_TFUNCTION) { lua.lua_pop(L, 1); sc.missing.add(fname); return undefined; }
    for (const a of args) this.push(L, a);
    const prev = this.cur; this.cur = sc;
    const st = lua.lua_pcall(L, args.length, 1, 0);
    this.cur = prev;
    if (st !== lua.LUA_OK) {
      const msg = lua.lua_tojsstring(L, -1); lua.lua_pop(L, 1);
      sc.errors = (sc.errors || 0) + 1;
      if (sc.errors < 5) console.warn(`[lua:${sc.name}] ${fname}: ${msg}`);
      return undefined;
    }
    const r = this.get(L, -1); lua.lua_pop(L, 1);
    if (fname === 'onEvent') sc.missing.clear(); // events define callbacks
    return r;
  }
  callAll(fname, args = []) {
    let ret;
    for (const sc of this.scripts.slice()) {
      const r = this.callOne(sc, fname, args);
      if (r === FUNCTION_STOP || r === '##PSYCHLUA_FUNCTIONSTOPLUA' || r === '##PSYCHLUA_FUNCTIONSTOPALL') ret = FUNCTION_STOP;
    }
    return ret;
  }

  setGlobals(sc) {
    const ps = this.ps, song = ps.cfg.psychSong, g = (k, v) => this.setGlobal(sc, k, v);
    g('Function_Stop', FUNCTION_STOP); g('Function_Continue', FUNCTION_CONTINUE);
    g('Function_StopLua', '##PSYCHLUA_FUNCTIONSTOPLUA'); g('Function_StopHScript', '##PSYCHLUA_FUNCTIONSTOPHSCRIPT'); g('Function_StopAll', '##PSYCHLUA_FUNCTIONSTOPALL');
    g('luaDebugMode', false); g('luaDeprecatedWarnings', false); g('version', ps.cfg.mod.def.psychVersion || '1.0.4'); g('buildTarget', 'browser');
    g('inChartEditor', false); g('curBpm', ps.bpm); g('bpm', song.bpm); g('scrollSpeed', song.speed); g('crochet', ps.crochet); g('stepCrochet', ps.stepCrochet);
    g('songLength', ps.songLength); g('songName', song.song); g('songPath', ps.cfg.songId); g('loadedSongName', ps.cfg.songId);
    g('startedCountdown', false); g('curStage', ps.stage.name); g('isStoryMode', !!ps.game.playlist);
    g('difficulty', ps.cfg.difficultyIndex); g('difficultyName', ps.cfg.difficultyName); g('difficultyPath', formatSongPath(ps.cfg.difficultyName));
    g('weekRaw', 0); g('week', ''); g('seenCutscene', !!ps.game.restarted); g('hasVocals', ps.cfg.voiceUrls.length > 0);
    g('cameraX', 0); g('cameraY', 0); g('screenWidth', W); g('screenHeight', H);
    g('curSection', 0); g('curBeat', 0); g('curStep', 0); g('curDecBeat', 0); g('curDecStep', 0);
    g('score', 0); g('misses', 0); g('hits', 0); g('combo', 0); g('rating', 0); g('ratingName', ''); g('ratingFC', ''); g('totalPlayed', 0); g('totalNotesHit', 0);
    g('inGameOver', false); g('mustHitSection', false); g('altAnim', false); g('gfSection', false);
    g('healthGainMult', 1); g('healthLossMult', 1); g('playbackRate', 1); g('guitarHeroSustains', true); g('instakillOnMiss', false); g('botPlay', ps.cpuControlled); g('practice', false);
    for (const [k, gr] of [['Boyfriend', ps.boyfriendGroup], ['Opponent', ps.dadGroup], ['Girlfriend', ps.gfGroup]]) { g(`default${k}X`, gr.x); g(`default${k}Y`, gr.y); }
    g('boyfriendName', ps.boyfriend.curCharacter); g('dadName', ps.dad.curCharacter); g('gfName', ps.gf ? ps.gf.curCharacter : ps.cfg.chars.gf);
    const s = ps.settings;
    g('downscroll', ps.downscroll); g('middlescroll', false); g('framerate', 60); g('ghostTapping', s.ghostTapping !== false); g('hideHud', false);
    g('timeBarType', 'Time Left'); g('scoreZoom', true); g('cameraZoomOnBeat', s.camZooms !== false); g('flashingLights', this.prefs.data.flashing !== false);
    g('noteOffset', 0); g('healthBarAlpha', 1); g('noResetButton', false); g('lowQuality', false); g('shadersEnabled', s.shaders !== false);
    g('scriptName', sc.name); g('currentModDirectory', ''); g('noteSkin', ''); g('noteSkinPostfix', ''); g('splashSkin', ''); g('splashSkinPostfix', ''); g('splashAlpha', 0.6);
    g('defaultCamZoom', ps.defaultCamZoom);
  }
  updateConductorGlobals() {
    const ps = this.ps;
    const sec = ps.sections && ps.sections[ps.curSection];
    for (const sc of this.scripts) {
      if (sc.closed) continue;
      this.setGlobal(sc, 'curStep', ps.curStep); this.setGlobal(sc, 'curBeat', ps.curBeat); this.setGlobal(sc, 'curSection', ps.curSection);
      this.setGlobal(sc, 'curDecStep', ps.curDecStep); this.setGlobal(sc, 'curDecBeat', ps.curDecBeat);
      this.setGlobal(sc, 'mustHitSection', sec ? sec.mustHit : false); this.setGlobal(sc, 'altAnim', sec ? sec.altAnim : false); this.setGlobal(sc, 'gfSection', sec ? sec.gfSection : false);
      this.setGlobal(sc, 'curBpm', ps.bpm); this.setGlobal(sc, 'crochet', ps.crochet); this.setGlobal(sc, 'stepCrochet', ps.stepCrochet);
    }
  }
  updateScoreGlobals() {
    const ps = this.ps;
    for (const sc of this.scripts) {
      if (sc.closed) continue;
      const g = (k, v) => this.setGlobal(sc, k, v);
      g('score', ps.songScore); g('misses', ps.songMisses); g('hits', ps.songHits); g('combo', ps.combo); g('rating', ps.ratingPercent); g('ratingName', ps.ratingName); g('ratingFC', ps.ratingFC);
    }
  }

  // ------------------------------------------------------------ object resolution
  root(name) {
    const ps = this.ps;
    if (this.objects.has(name)) return this.objects.get(name);
    if (ps.variables.has(name)) return ps.variables.get(name);
    const alias = { game: ps, this: ps, instance: ps };
    if (name in alias) return alias[name];
    if (name in ps) return ps[name];
    return undefined;
  }
  splitPath(path) {
    const out = [];
    for (const part of String(path).split('.')) {
      const m = part.match(/^([^\[]*)((?:\[[^\]]*\])*)$/);
      if (!m) { out.push(part); continue; }
      if (m[1]) out.push(m[1]);
      for (const b of m[2].matchAll(/\[([^\]]*)\]/g)) out.push(isNaN(+b[1]) ? b[1].replace(/['"]/g, '') : +b[1]);
    }
    return out;
  }
  resolve(path, upToLast = false) {
    const parts = this.splitPath(path);
    let o = this.root(parts[0]);
    const end = upToLast ? parts.length - 1 : parts.length;
    for (let i = 1; i < end; i++) {
      if (o == null) return upToLast ? { obj: undefined, key: parts[parts.length - 1], first: parts[0], single: false } : undefined;
      const k = parts[i];
      o = (typeof k === 'number' && o.members) ? o.members[k] : o[k];
    }
    return upToLast ? { obj: o, key: parts[parts.length - 1], first: parts[0], single: parts.length === 1 } : o;
  }
  obj(name) { return name == null ? undefined : (this.objects.get(name) ?? this.resolve(name)); }
  getProp(path) {
    const v = this.resolve(path);
    return this.plain(v);
  }
  plain(v) {
    if (v == null) return null;
    if (typeof v === 'function') return null;
    if (Array.isArray(v)) return v.every(x => x == null || typeof x !== 'object') ? v : true;
    return v;
  }
  setProp(path, value) {
    const r = this.resolve(path, true);
    if (r.single) {
      if (this.ps.variables.has(r.key)) { this.ps.variables.set(r.key, value); return; }
      if (r.key in this.ps) { this.assign(this.ps, r.key, value); return; }
      this.ps.variables.set(r.key, value); return;
    }
    if (r.obj == null) return;
    this.assign(r.obj, r.key, value);
  }
  assign(obj, key, value) {
    if (typeof key === 'number' && obj.members) obj = obj.members, key = key;
    if (key === 'color' && typeof value === 'number') value = value & 0xFFFFFF;
    // Haxe coerces strings into typed numeric/bool fields
    const cur = obj[key];
    if (typeof cur === 'number' && typeof value === 'string') { const n = parseFloat(value); value = isNaN(n) ? 0 : n; }
    else if (typeof cur === 'boolean' && typeof value === 'string') value = value === 'true';
    if (key === 'camera' || key === 'cameras') { const c = this.camera(value); obj.cameras = c ? [c] : null; return; }
    if ((key === 'width' || key === 'height') && obj instanceof Sprite) { obj[key] = value; return; }
    try { obj[key] = value; } catch (e) { }
    if (obj === this.ps && key === 'songLength') this.setGlobalAll('songLength', value);
    if (obj === this.ps && key === 'defaultCamZoom') this.setGlobalAll('defaultCamZoom', value);
  }
  setPropertyString(path, str) {
    let v = str;
    if (str === 'true') v = true; else if (str === 'false') v = false; else if (str !== '' && !isNaN(+str)) v = +str;
    this.setProp(path, v);
  }
  camera(name) {
    const ps = this.ps;
    if (name && typeof name === 'object') return name;
    const n = String(name ?? '').toLowerCase();
    if (n === 'camhud' || n === 'hud') return ps.camHUD;
    if (n === 'camother' || n === 'other') return ps.camOther;
    return ps.camGame;
  }
  arg(v) { return (typeof v === 'string' && v.startsWith(INSTANCE_PREFIX)) ? this.resolve(v.slice(INSTANCE_PREFIX.length)) : v; }
  tweenTarget(vars) {
    if (vars && typeof vars === 'object') return vars;
    const o = this.obj(vars);
    if (o !== undefined) return o;
    return undefined;
  }
  strum(i) { const m = this.ps.strumLineNotes.members; return m[((i % m.length) + m.length) % m.length]; }

  // ------------------------------------------------------------ registering the API
  registerAll(sc) {
    const ps = this.ps, B = this;
    const R = (n, f) => this.reg(sc, n, f);
    // properties
    R('getProperty', p => B.getProp(p));
    R('setProperty', (p, v) => { B.setProp(p, B.arg(v)); return true; });
    R('getPropertyFromGroup', (g, i, f) => { const grp = B.obj(g); const it = grp && (grp.members ? grp.members[i] : grp[i]); if (!it) return null; return B.plain(B.walk(it, f)); });
    R('setPropertyFromGroup', (g, i, f, v) => { const grp = B.obj(g); const it = grp && (grp.members ? grp.members[i] : grp[i]); if (!it) return; B.walkSet(it, f, B.arg(v)); });
    R('getPropertyFromClass', (cls, f) => B.classProp(cls, f));
    R('setPropertyFromClass', (cls, f, v) => { B.classSet(cls, f, v); return true; });
    R('removeFromGroup', (g, i) => { const grp = B.obj(g); if (grp && grp.members) grp.members.splice(i, 1); });
    R('setVar', (k, v) => { ps.variables.set(k, v); });
    R('getVar', k => B.plain(ps.variables.get(k)));
    R('instanceArg', (n, cls) => INSTANCE_PREFIX + n);
    R('callMethod', (p, args) => B.callMethod(p, args || []));
    R('callMethodFromClass', (cls, f, args) => { const C = window.HScript.classes[String(cls).split('.').pop()], o = C && B.walk(C, String(f).split('.').slice(0, -1).join('.') || []) || C, m = String(f).split('.').pop(); return o && typeof o[m] === 'function' ? B.plain(o[m](...(args || []).map(a => B.arg(a)))) : null; });
    R('runHaxeCode', (code, vars, fn, fargs) => B.runHaxe(code, vars, fn, fargs));
    R('runHaxeFunction', (fn, args) => B.runHaxeFunction(fn, args));
    R('createInstance', (tag, cls, args) => B.createInstance(tag, cls, args || []));
    R('addInstance', (tag, front = false) => B.addObj(tag, front));
    R('setPropertyLuaSprite', (tag, p, v) => { B.setProp(tag + '.' + p, B.arg(v)); });
    R('getPropertyLuaSprite', (tag, p) => B.getProp(tag + '.' + p));
    R('getTranslationPhrase', (key, def, values) => { let t = B.lang(key) ?? def ?? key; (values || []).forEach((v, i) => { t = String(t).split('{' + (i + 1) + '}').join(String(v)); }); return t; });
    R('addHaxeLibrary', () => { }); // every class the engine has is already visible to runHaxeCode
    // objects
    R('makeLuaSprite', (tag, image, x = 0, y = 0) => B.makeSprite(tag, image, x, y, false));
    R('makeAnimatedLuaSprite', (tag, image, x = 0, y = 0) => B.makeSprite(tag, image, x, y, true));
    R('makeGraphic', (o, w = 256, h = 256, color = 'FFFFFF') => { const s = B.obj(o); if (s) s.makeGraphic(w, h, parseColor(color)); });
    R('loadGraphic', (o, image, gx = 0, gy = 0) => { const s = B.obj(o); if (!s || !image) return; B.withImage(image, img => { s.loadGraphic(img, gx > 0 || gy > 0, gx, gy); }); });
    R('loadFrames', (o, image) => { const s = B.obj(o); if (s) B.withImage(image, (img, xml) => { s.setFrames(xml ? parseSparrow(img, xml) : [new Frame(img, 'main', 0, 0, img.width, img.height)]); }); });
    R('addLuaSprite', (tag, front = false) => B.addObj(tag, front));
    R('removeLuaSprite', (tag, destroy = true) => {
      const s = B.objects.get(tag) ?? (typeof tag === 'string' ? ps.variables.get(tag) : null);
      if (!s || typeof s !== 'object') return;
      ps.remove(s); B.removeFromGroups(s);
      if (destroy) { if (s.destroy) s.destroy(); B.objects.delete(tag); ps.variables.delete(tag); }
    });
    R('luaSpriteExists', tag => B.objects.get(tag) instanceof Sprite && !(B.objects.get(tag) instanceof Text));
    R('luaTextExists', tag => B.objects.has(tag) && B.objects.get(tag) instanceof Text);
    R('makeLuaText', (tag, text = '', width = 0, x = 0, y = 0) => {
      const old = B.objects.get(tag); if (old) ps.remove(old);
      const t = new Text(x, y, width, text, 16);
      t.setFormat(B.font('vcr.ttf'), 16, 0xFFFFFF, 'center', 'outline', 0x000000); t.borderSize = 2;
      t.cameras = [ps.camHUD]; t.scrollFactor = { x: 0, y: 0 };
      B.objects.set(tag, t);
    });
    R('addLuaText', tag => { const t = B.objects.get(tag); if (t) ps.add(t); });
    R('removeLuaText', (tag, destroy = true) => { const t = B.objects.get(tag); if (!t) return; ps.remove(t); if (destroy) B.objects.delete(tag); });
    R('setTextString', (tag, s) => { const t = B.obj(tag); if (t instanceof Text) { t.text = s; return true; } return false; });
    R('getTextString', tag => { const t = B.obj(tag); return t instanceof Text ? t.text : null; });
    R('setTextSize', (tag, s) => { const t = B.obj(tag); if (t instanceof Text) { t.size = s; t._layout(); } });
    R('getTextSize', tag => { const t = B.obj(tag); return t instanceof Text ? t.size : -1; });
    R('setTextWidth', (tag, w) => { const t = B.obj(tag); if (t instanceof Text) { t.fieldWidth = w; t._layout(); } });
    R('setTextFont', (tag, f) => { const t = B.obj(tag); if (t instanceof Text) { t.font = B.font(f); t._layout(); } });
    R('getTextFont', tag => 'vcr.ttf');
    R('setTextColor', (tag, c) => { const t = B.obj(tag); if (t instanceof Text) t.color = parseColor(c); });
    R('setTextBorder', (tag, size, color = '000000', style = 'outline') => { const t = B.obj(tag); if (t instanceof Text) { t.borderSize = size; t.borderColor = parseColor(color); t.borderStyle = size > 0 ? (String(style).toLowerCase().includes('shadow') ? 'shadow' : 'outline') : 'none'; } });
    R('setTextAlignment', (tag, a = 'left') => { const t = B.obj(tag); if (t instanceof Text) t.alignment = String(a).toLowerCase(); });
    R('setTextItalic', () => { }); R('setTextAutoSize', () => { });
    R('addAnimationByPrefix', (o, name, prefix, fps = 24, loop = true) => B.onLoaded(o, s => { s.animation.addByPrefix(name, prefix, fps, loop); if (!s.animation.cur) B.playSprAnim(s, name, true); }));
    R('addAnimationByIndices', (o, name, prefix, indices, fps = 24, loop = false) => B.onLoaded(o, s => {
      const idx = Array.isArray(indices) ? indices.map(Number) : String(indices).split(',').map(x => parseInt(x.trim(), 10)).filter(x => !isNaN(x));
      s.animation.addByIndices(name, prefix, idx, '', fps, loop); if (!s.animation.cur) B.playSprAnim(s, name, true);
    }));
    R('addAnimationByIndicesLoop', (o, name, prefix, indices, fps = 24) => B.onLoaded(o, s => { const idx = String(indices).split(',').map(x => parseInt(x)); s.animation.addByIndices(name, prefix, idx, '', fps, true); }));
    R('addAnimation', (o, name, frames, fps = 24, loop = true) => B.onLoaded(o, s => { s.animation.addByFrameIndices(name, Array.isArray(frames) ? frames : [], fps, loop); if (!s.animation.cur) B.playSprAnim(s, name, true); }));
    R('addOffset', (o, anim, x = 0, y = 0) => { const s = B.obj(o); if (s) { (s.animOffsets = s.animOffsets || {})[anim] = [x, y]; } });
    R('playAnim', (o, name, forced = false, reverse = false, frame = 0) => B.playAnimOn(o, name, forced, reverse, frame));
    R('objectPlayAnimation', (o, name, forced = false, frame = 0) => B.playAnimOn(o, String(name), forced, false, frame));
    R('characterPlayAnim', (ch, name, forced = false) => B.playAnimOn(ch === 'boyfriend' || ch === 'bf' ? 'boyfriend' : ch, name, forced));
    R('setObjectCamera', (o, cam = '') => { const s = B.obj(o); if (s) { s.cameras = [B.camera(cam)]; return true; } return false; });
    R('setScrollFactor', (o, x, y) => { const s = B.obj(o); if (s && s.scrollFactor) { s.scrollFactor = { x, y }; } });
    R('scaleObject', (o, x, y, upd = true) => B.onLoaded(o, s => { s.scale.x = x; s.scale.y = y; if (upd !== false && s.updateHitbox) s.updateHitbox(); }, true));
    R('setGraphicSize', (o, x, y = 0, upd = true) => B.onLoaded(o, s => { s.setGraphicSize(x, y); if (upd !== false) s.updateHitbox(); }, true));
    R('updateHitbox', o => B.onLoaded(o, s => s.updateHitbox && s.updateHitbox(), true));
    R('screenCenter', (o, pos = 'xy') => B.onLoaded(o, s => s.screenCenter(pos), true));
    R('setObjectOrder', (o, pos) => { const s = B.obj(o); if (!s || typeof s !== 'object') return; ps.remove(s); ps.insert(Math.max(0, Math.floor(pos)), s); });
    R('getObjectOrder', o => { const s = B.obj(o); return s ? ps.members.indexOf(s) : -1; });
    R('setBlendMode', (o, b = '') => { const s = B.obj(o); if (s) s.blend = { add: 'lighter', multiply: 'multiply', screen: 'screen', subtract: 'subtract', darken: 'darken', lighten: 'lighten' }[String(b).toLowerCase()] || null; });
    R('initLuaShader', name => B.frags.has(String(name).toLowerCase()));
    R('setSpriteShader', (o, name) => { const s = B.obj(o), src = B.frags.get(String(name).toLowerCase()); if (!s || !src || ps.settings.shaders === false) return false; s.shader = new RuntimeShader(src); return true; });
    R('removeSpriteShader', o => { const s = B.obj(o); if (!s) return false; s.shader = null; return true; });
    for (const t of ['Float', 'Int', 'Bool', 'FloatArray', 'IntArray', 'BoolArray']) {
      R('setShader' + t, (o, k, v) => { B.setShader(o, k, typeof v === 'boolean' ? +v : v); });
      R('getShader' + t, (o, k) => { const s = B.obj(o); return s && s.shader && s.shader.get ? s.shader.get(k) : null; });
    }
    R('setShaderSampler2D', (o, k, img) => { B.withImage(img, im => B.setShader(o, k, im)); });
    R('getMidpointX', o => { const s = B.obj(o); return s ? s.getMidpoint().x : 0; }); R('getMidpointY', o => { const s = B.obj(o); return s ? s.getMidpoint().y : 0; });
    R('getGraphicMidpointX', o => { const s = B.obj(o); return s ? s.getGraphicMidpoint().x : 0; }); R('getGraphicMidpointY', o => { const s = B.obj(o); return s ? s.getGraphicMidpoint().y : 0; });
    R('getScreenPositionX', (o) => { const s = B.obj(o); return s ? s.x - ps.camGame.scroll.x * (s.scrollFactor ? s.scrollFactor.x : 1) : 0; });
    R('getScreenPositionY', (o) => { const s = B.obj(o); return s ? s.y - ps.camGame.scroll.y * (s.scrollFactor ? s.scrollFactor.y : 1) : 0; });
    R('getPixelColor', () => 0);
    R('makeFlxAnimateSprite', (tag, x = 0, y = 0, folder) => { const s = new AnimateSprite(x, y, null); s.pendingAnims = []; B.objects.set(tag, s); if (folder) B.loadAnimate(s, folder); });
    R('loadAnimateAtlas', (tag, folder) => { const s = B.obj(tag); if (s) B.loadAnimate(s, folder); });
    R('addAnimationBySymbol', (tag, name, symbol, fps = 24, loop = false) => { const s = B.obj(tag); if (!s) return; const f = () => s.addBySymbol(name, symbol, fps, loop); if (s.atlas) f(); else s.pendingAnims.push(f); });
    R('addAnimationBySymbolIndices', () => { });
    // video (scripts/VideoSprite.hx)
    R('makeVideoSprite', (tag, name, x = 0, y = 0, cam, looped = false) => {
      if (ps.variables.has(tag)) return;
      const u = B.paths.videoUrl(name);
      if (!u) { console.warn('[lua] missing video', name); return; }
      const v = new VideoSprite(u, x, y, !!looped);
      v.cameras = [B.camera(typeof cam === 'string' ? cam : 'camGame')];
      v.volume = ps.settings.videoVolume ?? 1;
      if (!looped) v.onEnd = () => { ps.remove(v); ps.variables.delete(tag); };
      ps.trackVideo(v);
      ps.variables.set(tag, v);
      (ps.pending = ps.pending || []).push(v.buffered);
    });
    R('playVideoSprite', tag => { const v = ps.variables.get(tag); if (!v) return; if (!ps.members.includes(v)) ps.add(v); v.play(); });
    R('startVideo', (name) => { const u = B.paths.videoUrl(name); if (!u) return; ps.startVideo(u, () => B.callAll('onVideoFinished', [name])); return true; });
    // tweens
    const tw = (tag, vars, props, dur, ease, extra = {}) => {
      B.cancelTween(tag);
      const target = B.tweenTarget(vars);
      if (!target) { return; }
      const t = ps.tweens.tween(target, props, dur, { ease, ...extra, onComplete: () => { B.tweens.delete(tag); B.callAll('onTweenCompleted', [tag, typeof vars === 'string' ? vars : '']); } });
      B.tweens.set(tag, t);
      return t;
    };
    R('doTweenX', (tag, v, val, d, e) => { tw(tag, v, { x: val }, d, e); });
    R('doTweenY', (tag, v, val, d, e) => { tw(tag, v, { y: val }, d, e); });
    R('doTweenAngle', (tag, v, val, d, e) => { tw(tag, v, { angle: val }, d, e); });
    R('doTweenAlpha', (tag, v, val, d, e) => { tw(tag, v, { alpha: val }, d, e); });
    R('doTweenZoom', (tag, v, val, d, e) => { tw(tag, v, { zoom: val }, d, e); });
    R('doTweenColor', (tag, vars, col, d, e) => {
      B.cancelTween(tag);
      const target = B.tweenTarget(vars); if (!target) return;
      const t = ps.tweens.color(target, 'color', parseColor(col), d, { ease: e, onComplete: () => { B.tweens.delete(tag); B.callAll('onTweenCompleted', [tag, vars]); } });
      B.tweens.set(tag, t);
    });
    R('startTween', (tag, vars, values, dur, opts = {}) => {
      const props = {}; for (const k in (values || {})) props[k] = values[k];
      tw(tag, vars, props, dur, opts.ease, { startDelay: opts.startDelay || 0 });
    });
    const ntw = (tag, note, prop, val, d, e) => { B.cancelTween(tag); const s = B.strum(note); if (!s) return; const t = ps.tweens.tween(s, { [prop]: val }, d, { ease: e, onComplete: () => { B.tweens.delete(tag); B.callAll('onTweenCompleted', [tag]); } }); B.tweens.set(tag, t); };
    R('noteTweenX', (t, n, v, d, e) => ntw(t, n, 'x', v, d, e));
    R('noteTweenY', (t, n, v, d, e) => ntw(t, n, 'y', v, d, e));
    R('noteTweenAngle', (t, n, v, d, e) => ntw(t, n, 'angle', v, d, e));
    R('noteTweenAlpha', (t, n, v, d, e) => ntw(t, n, 'alpha', v, d, e));
    R('noteTweenDirection', (t, n, v, d, e) => ntw(t, n, 'direction', v, d, e));
    R('cancelTween', tag => B.cancelTween(tag));
    R('runTimer', (tag, time = 1, loops = 1) => {
      B.cancelTimer(tag);
      const t = ps.timers.start(time, (tm, left) => { if (left === 0) B.timers.delete(tag); B.callAll('onTimerCompleted', [tag, tm.count, left < 0 ? 0 : left]); }, loops);
      B.timers.set(tag, t);
    });
    R('cancelTimer', tag => B.cancelTimer(tag));
    // camera & effects
    R('cameraFlash', (cam, color, dur, forced) => { if (B.prefs.data.flashing === false) return; B.camera(cam).flash(parseColor(color), dur, forced); });
    R('cameraShake', (cam, i, d) => B.camera(cam).shake(i, d));
    R('cameraFade', (cam, color, d, forced) => B.camera(cam).fade(parseColor(color), d, false));
    R('cameraSetTarget', t => { ps.moveCamera(String(t).toLowerCase() === 'dad'); return true; });
    R('setCameraScroll', (x, y) => { ps.camGame.scroll.x = x - W / 2; ps.camGame.scroll.y = y - H / 2; });
    R('setCameraFollowPoint', (x, y) => { ps.camFollow.x = x; ps.camFollow.y = y; });
    R('getCameraFollowX', () => ps.camFollow.x); R('getCameraFollowY', () => ps.camFollow.y);
    // gameplay
    R('triggerEvent', (name, a = '', b = '') => { ps.triggerEvent({ name, v1: String(a ?? ''), v2: String(b ?? ''), time: ps.songPosition }); return true; });
    R('addCharacterToList', (name, type) => { const t = /^(bf|boyfriend|0)$/i.test(String(type)) ? 'bf' : /^(gf|girlfriend|2)$/i.test(String(type)) ? 'gf' : 'dad'; const p = ps.loadCharacter(name, t); (ps.pending = ps.pending || []).push(p); });
    R('precacheImage', (name) => { const p = B.preloadImage(name); (ps.pending = ps.pending || []).push(p); });
    R('precacheSound', n => { const u = B.paths.soundUrl(n); if (u) ps.game.audio.load(u); });
    R('precacheMusic', n => { const u = B.paths.musicUrl(n); if (u) ps.game.audio.load(u); });
    R('playSound', (n, vol = 1, tag) => {
      const u = B.paths.soundUrl(n); if (!u) return;
      if (!tag) { ps.game.audio.playUrl(u, vol); return; }
      B.stopTagged(tag);
      const h = new SoundHandle(u, vol, false); h.onComplete = () => { B.sounds.delete(tag); B.callAll('onSoundFinished', [tag]); };
      B.sounds.set(tag, h); h.play();
    });
    R('playMusic', (n, vol = 1, loop = false) => { const u = B.paths.musicUrl(n); if (u) ps.game.audio.playUrl(u, vol); });
    R('stopSound', tag => B.stopTagged(tag)); R('pauseSound', tag => { const h = B.sounds.get(tag); if (h) h.stop(); }); R('resumeSound', () => { });
    R('soundFadeIn', (tag, d = 1, from = 0, to = 1) => { const h = B.sounds.get(tag); if (h) { h.volume = from; ps.tweens.tween(h, { volume: to }, d); } });
    R('soundFadeOut', (tag, d = 1, to = 0) => { const h = B.sounds.get(tag); if (h) ps.tweens.tween(h, { volume: to }, d); });
    R('setSoundVolume', (tag, v) => { const h = B.sounds.get(tag); if (h) h.volume = v; });
    R('getSoundVolume', tag => { const h = B.sounds.get(tag); return h ? h.volume : 0; });
    R('getSoundTime', tag => { const h = B.sounds.get(tag); return h ? h.time : 0; });
    R('luaSoundExists', tag => B.sounds.has(tag));
    R('getSongPosition', () => ps.songPosition);
    R('setHealth', v => { ps.health = v; }); R('addHealth', v => { ps.health += v; }); R('getHealth', () => ps.health);
    R('setScore', v => { ps.songScore = v; ps.recalcRating(); }); R('addScore', v => { ps.songScore += v; });
    R('setMisses', v => { ps.songMisses = v; }); R('addMisses', v => { ps.songMisses += v; });
    R('setHits', v => { ps.songHits = v; }); R('addHits', v => { ps.songHits += v; });
    R('setRatingPercent', v => { ps.ratingPercent = v; }); R('setRatingName', v => { ps.ratingName = v; }); R('setRatingFC', v => { ps.ratingFC = v; });
    R('restartSong', () => { ps.restartSong(); return true; });
    // Manny Engine (Psych 0.5 fork) extras
    R('addGlitchEffect', (tag, speed = 0.1, freq = 0.1) => { const o = B.obj(tag); if (o) o.shaderFx = { name: 'glitch', time: 0, uniforms: { uSpeed: speed, uFrequency: freq, uWaveAmplitude: 0.1 } }; });
    // shortcut: the fork's 'wavy' shader source isn't shipped; approximated with the glitch wave.
    R('addWavyShader', tag => { const o = B.obj(tag); if (o) o.shaderFx = { name: 'glitch', time: 0, uniforms: { uSpeed: 2, uFrequency: 5, uWaveAmplitude: 0.1 } }; });
    R('setLuaSpriteScrollFactor', (tag, x, y) => { const o = B.obj(tag); if (o) o.scrollFactor.set(x, y); });
    R('loadSong', (name, diff = -1) => {
      const g = ps.game, id = formatSongPath(String(name));
      const entry = g.catalog.songs.find(e => e.id === id); if (!entry) return false;
      const di = diff >= 0 && diff < entry.diffs.length ? diff : Math.min(g.current.diffIndex, entry.diffs.length - 1);
      g.current = { entry, diffIndex: di }; ps.restartSong(); return true;
    });
    R('endSong', () => { ps.finishSong(); return true; });
    R('exitSong', () => { ps.destroy(); ps.game.exitToMenu(); return true; });
    R('startCountdown', () => { if (!ps.countdownStarted) ps.startCountdown(); return true; });
    R('setHealthBarColors', (l, r) => { if (ps.healthBar.setColors) ps.healthBar.setColors(parseColor(l), parseColor(r)); });
    R('setTimeBarColors', (l, r) => { if (ps.timeBar && ps.timeBar.setColors) ps.timeBar.setColors(parseColor(r), parseColor(l)); });
    R('getCharacterX', t => (t === 'dad' ? ps.dadGroup : t === 'gf' ? ps.gfGroup : ps.boyfriendGroup).x);
    R('getCharacterY', t => (t === 'dad' ? ps.dadGroup : t === 'gf' ? ps.gfGroup : ps.boyfriendGroup).y);
    R('setCharacterX', (t, v) => { (t === 'dad' ? ps.dadGroup : t === 'gf' ? ps.gfGroup : ps.boyfriendGroup).x = v; });
    R('setCharacterY', (t, v) => { (t === 'dad' ? ps.dadGroup : t === 'gf' ? ps.gfGroup : ps.boyfriendGroup).y = v; });
    R('unlockAchievement', n => { console.info('[achievement]', n); ps.game.toast && ps.game.toast('Achievement: ' + n); });
    R('isAchievementUnlocked', () => false); R('achievementExists', () => false);
    // input
    R('keyboardJustPressed', k => keyCodes(k).some(c => ps.game.input.justPressed(c)));
    R('keyboardPressed', k => keyCodes(k).some(c => ps.game.input.pressed(c)));
    R('keyboardReleased', k => keyCodes(k).some(c => ps.game.input.justReleased(c)));
    const ctl = n => { n = String(n).toLowerCase(); const b = ps.game.settings.binds; const m = { left: b[0], down: b[1], up: b[2], right: b[3], note_left: b[0], note_down: b[1], note_up: b[2], note_right: b[3], accept: ['Enter', 'Space'], back: ['Escape', 'Backspace'], pause: ['Enter'], reset: ['KeyR'], ui_left: ['ArrowLeft'], ui_right: ['ArrowRight'], ui_up: ['ArrowUp'], ui_down: ['ArrowDown'] }; return m[n] || keyCodes(n); };
    R('keyJustPressed', n => ctl(n).some(c => ps.game.input.justPressed(c)));
    R('keyPressed', n => ctl(n).some(c => ps.game.input.pressed(c)));
    R('keyReleased', n => ctl(n).some(c => ps.game.input.justReleased(c)));
    R('mouseClicked', () => false); R('mousePressed', () => false); R('mouseReleased', () => false);
    R('getMouseX', () => 0); R('getMouseY', () => 0);
    // save data
    R('initSaveData', (name) => { if (!B.saves[name]) { try { B.saves[name] = JSON.parse(localStorage.getItem('fnfweb_save_' + name) || '{}'); } catch (e) { B.saves[name] = {}; } } });
    R('flushSaveData', name => { try { localStorage.setItem('fnfweb_save_' + name, JSON.stringify(B.saves[name] || {})); } catch (e) { } });
    R('getDataFromSave', (name, f, def = null) => (B.saves[name] && f in B.saves[name]) ? B.saves[name][f] : def);
    R('setDataFromSave', (name, f, v) => { (B.saves[name] = B.saves[name] || {})[f] = v; });
    R('eraseSaveData', name => { delete B.saves[name]; });
    // files & strings
    R('getTextFromFile', (p) => B.syncText.get(String(p).toLowerCase()) ?? null);
    R('checkFileExists', p => !!(B.mod.url('shared/' + p) || B.mod.url(p)));
    R('stringSplit', (s, sep = '') => String(s ?? '').split(sep));
    R('stringStartsWith', (s, p) => String(s ?? '').startsWith(p));
    R('stringEndsWith', (s, p) => String(s ?? '').endsWith(p));
    R('stringTrim', s => String(s ?? '').trim());
    R('FlxColor', c => (0xFF000000 | parseColor(c)) | 0);
    R('getColorFromHex', c => (0xFF000000 | parseColor(c)) >>> 0 & 0xFFFFFF | 0);
    R('getColorFromString', c => parseColor(c));
    R('getColorFromName', c => parseColor(c));
    R('getRandomInt', (a = 0, b = 100) => a + Math.floor(Math.random() * (b - a + 1)));
    R('getRandomFloat', (a = 0, b = 1) => a + Math.random() * (b - a));
    R('getRandomBool', (c = 50) => Math.random() * 100 < c);
    R('debugPrint', (...a) => { console.log('[lua debug]', ...a); });
    R('close', () => { sc.closed = true; return true; });
    R('addLuaScript', p => { const e = B.extraScripts.get(String(p).replace(/\.lua$/i, '').toLowerCase()); if (!e) return; B.addScript(e.f, e.src); if (ps.v06) B.callOne(B.scripts[B.scripts.length - 1], 'onCreate', []); });
    R('addHScript', () => { }); R('removeLuaScript', () => { });
    R('isRunning', () => true);
    R('setOnLuas', (k, v) => B.setGlobalAll(k, v)); R('setOnScripts', (k, v) => B.setGlobalAll(k, v));
    R('callOnLuas', (f, args) => { B.callAll(f, args || []); }); R('callOnScripts', (f, args) => { B.callAll(f, args || []); });
    R('openCustomSubstate', (name, pause = false) => { ps.openCustomSub(name, !!pause); });
    R('closeCustomSubstate', () => { if (!ps.customSub) return false; ps.closeCustomSub(); return true; });
    R('insertToCustomSubstate', (tag, pos = -1) => {
      const o = B.obj(tag); if (!o || !ps.customSub) return false;
      ps.remove(o); B.removeFromGroups(o);
      const r = ps.customSub.root; if (pos < 0) r.add(o); else r.insert(pos, o);
      return true;
    });
    R('changeDiscordPresence', () => { }); R('changePresence', () => { });
    R('getModSetting', k => ps.modSettings[k] ?? null);
    R('setHudVisible', v => { ps.camHUD.visible = !!v; });
  }

  // ------------------------------------------------------------ helpers used by API
  walk(o, path) { for (const k of this.splitPath(path)) { if (o == null) return undefined; o = (typeof k === 'number' && o.members) ? o.members[k] : o[k]; } return o; }
  walkSet(o, path, v) { const p = this.splitPath(path); for (let i = 0; i < p.length - 1; i++) { if (o == null) return; o = o[p[i]]; } if (o != null) this.assign(o, p[p.length - 1], v); }
  stopTagged(tag) { const h = this.sounds.get(tag); if (h) { h.stop(); this.sounds.delete(tag); } }
  cancelTween(tag) { const t = this.tweens.get(tag); if (t) { t.cancel(); this.tweens.delete(tag); } }
  cancelTimer(tag) { const t = this.timers.get(tag); if (t) { t.cancel(); this.timers.delete(tag); } }
  makeSprite(tag, image, x, y, animated) {
    const ps = this.ps;
    const old = this.objects.get(tag);
    if (old) { ps.remove(old); this.removeFromGroups(old); }
    const s = new Sprite(+x || 0, +y || 0); // Lua may pass numeric strings; Psych reads them as Float
    s.luaTag = tag; s.loaded = !image; s.queue = []; s.animOffsets = {};
    this.objects.set(tag, s);
    if (image) {
      this.withImage(image, (img, xml) => {
        if (animated && xml) s.setFrames(parseSparrow(img, xml));
        else s.loadGraphic(img);
        s.loaded = true;
        const q = s.queue; s.queue = [];
        for (const f of q) f(s);
      });
    }
    return true;
  }
  onLoaded(o, fn, needsSize = false) {
    const s = this.obj(o);
    if (!s) return false;
    if (s.queue && !s.loaded) s.queue.push(fn); else fn(s);
    return true;
  }
  playSprAnim(s, name, force) {
    if (s instanceof Character) { s.playAnim(name, force); return; }
    if (s.animation.play(name, force)) {
      const o = s.animOffsets && s.animOffsets[name];
      if (o) { s.offset.x = o[0]; s.offset.y = o[1]; }
    }
  }
  playAnimOn(o, name, forced = false, reverse = false, frame = 0) {
    const s = this.obj(o);
    if (!s) return false;
    if (s instanceof AnimateSprite) { const go = () => s.playAnim(name); if (s.atlas) go(); else s.pendingAnims.push(go); return true; }
    if (s instanceof Character) { s.playAnim(name, forced, reverse, frame); return true; }
    if (s.queue && !s.loaded) { s.queue.push(sp => this.playSprAnim(sp, name, forced)); return true; }
    if (s.animation) {
      if (s.animation.play(name, forced, reverse, frame)) {
        const off = s.animOffsets && s.animOffsets[name];
        if (off) { s.offset.x = off[0]; s.offset.y = off[1]; }
      }
    }
    return true;
  }
  addObj(tag, front) {
    const ps = this.ps, s = this.objects.get(tag);
    if (!s) return;
    if (ps.members.includes(s)) return;
    if (front) ps.add(s);
    else {
      let pos = ps.members.indexOf(ps.gfGroup);
      for (const g of [ps.boyfriendGroup, ps.dadGroup]) { const i = ps.members.indexOf(g); if (i >= 0 && i < pos) pos = i; }
      if (pos < 0) pos = 0;
      ps.insert(pos, s);
    }
  }
  removeFromGroups(s) { for (const g of [this.ps.uiGroup, this.ps.noteGroup, this.ps.comboGroup]) if (g) g.remove(s); }
  async loadAnimate(s, folder) {
    const dir = `shared/images/${folder}/`;
    const p = AnimateAtlas.load(f => this.mod.url(dir + f)).then(atlas => {
      s.atlas = atlas;
      for (const f of s.pendingAnims) f();
      s.pendingAnims = [];
    }).catch(e => console.warn('animate atlas', folder, e));
    (this.ps.pending = this.ps.pending || []).push(p);
  }
  classProp(cls, f) {
    const ps = this.ps;
    cls = String(cls);
    if (/ClientPrefs/.test(cls)) return this.plain(this.walk(this.prefs, f));
    if (/PlayState/.test(cls)) { if (f === 'stageUI') return ps.stageUI; if (f === 'isStoryMode') return !!ps.game.playlist; if (f === 'seenCutscene') return !!ps.game.restarted; if (f === 'isPixelStage') return ps.stageUI === 'pixel'; return this.plain(this.walk(ps, f)); }
    if (/GameOverSubstate/.test(cls)) return (ps.gameOverOverride || {})[{ characterName: 'character', deathSoundName: 'deathSound', loopSoundName: 'loopMusic', endSoundName: 'endMusic' }[f]] ?? null;
    if (/FlxG$/.test(cls)) {
      if (f.startsWith('scaleMode.scale.')) return 1;
      if (f === 'width') return W; if (f === 'height') return H;
      const m = /^keys\.(justPressed|pressed|justReleased)\.(\w+)$/.exec(f);
      if (m) return keyCodes(m[2]).some(c => m[1] === 'pressed' ? ps.game.input.pressed(c) : m[1] === 'justPressed' ? ps.game.input.justPressed(c) : ps.game.input.justReleased(c));
      if (f === 'sound.music.time') return ps.songPosition;
      if (f === 'sound.music.length') return ps.songLength;
      if (f === 'elapsed') return ps.lastDt || 1 / 60;
      if (f.startsWith('camera.')) return this.plain(this.walk(ps.camGame, f.slice(7)));
      if (f.startsWith('mouse.')) return f.endsWith('x') || f.endsWith('y') ? 0 : false;
      return null;
    }
    if (/Conductor/.test(cls)) { if (f === 'songPosition') return ps.songPosition; if (f === 'crochet') return ps.crochet; if (f === 'stepCrochet') return ps.stepCrochet; if (f === 'bpm') return ps.bpm; }
    if (/openfl\.Lib/.test(cls) && /title/.test(f)) return document.title;
    return null;
  }
  classSet(cls, f, v) {
    const ps = this.ps;
    cls = String(cls);
    if (/ClientPrefs/.test(cls)) { this.walkSet(this.prefs, f, v); this.prefs.save(); return; }
    if (/PlayState/.test(cls)) { if (f === 'stageUI') { ps.stageUI = v; return; } this.walkSet(ps, f, v); return; }
    if (/PauseSubState/i.test(cls)) { if (f === 'songName') ps.cfg.pauseMusic = ps.paths.musicUrl(v) || ps.cfg.pauseMusic; return; }
    if (/GameOverSubstate/.test(cls)) {
      const k = { characterName: 'character', deathSoundName: 'deathSound', loopSoundName: 'loopMusic', endSoundName: 'endMusic' }[f];
      if (k) (ps.gameOverOverride = ps.gameOverOverride || {})[k] = v;
      return;
    }
    if (/openfl\.Lib/.test(cls) && /title/.test(f)) { document.title = String(v); return; }
    if (/FlxG$/.test(cls) && f.startsWith('camera.')) { this.walkSet(ps.camGame, f.slice(7), v); return; }
  }
  callMethod(path, args) {
    const ps = this.ps;
    args = (args || []).map(a => this.arg(a));
    if (path === 'remove') { const o = args[0]; if (o) ps.remove(o); return null; }
    if (path === 'insert') { const o = args[1]; if (o) { ps.remove(o); ps.insert(Math.floor(args[0]), o); } return null; }
    if (path === 'add') { if (args[0]) ps.add(args[0]); return null; }
    if (path === 'members.indexOf') return ps.members.indexOf(args[0]);
    const r = this.resolve(path, true);
    const obj = r.single ? ps : r.obj, m = r.key;
    if (obj == null) return null;
    if (m === 'set_camera' || m === 'set_cameras') { const c = Array.isArray(args[0]) ? args[0][0] : args[0]; obj.cameras = c ? [c] : null; return null; }
    if (m === 'reloadNote') {
      const skin = ps.stageUI === 'pixel' ? this.pixelSkin() : ps.noteSkin;
      if (!skin) { this.pendingReload = true; return null; }
      if (obj instanceof Sprite && obj.applySkin) { obj.applySkin(skin); obj.updateHitboxStatic && obj.updateHitboxStatic(); }
      else obj.skin = ps.stageUI === 'pixel' ? skin : null;
      return null;
    }
    if (typeof obj[m] === 'function') { try { return this.plain(obj[m](...args)); } catch (e) { return null; } }
    // Haxe Map methods on plain JS objects (e.g. character.animOffsets.get)
    if (typeof obj === 'object' && !Array.isArray(obj)) {
      if (m === 'get') return this.plain(obj[args[0]]);
      if (m === 'exists') return args[0] in obj;
      if (m === 'set') { obj[args[0]] = args[1]; return null; }
      if (m === 'remove') { const had = args[0] in obj; delete obj[args[0]]; return had; }
    }
    return null;
  }
  pixelSkin() {
    if (this._pixel) return this._pixel;
    if (!this._pixelP) this._pixelP = NoteSkin.psychPixel(this.paths).then(s => { this._pixel = s; });
    return null;
  }
  // Psych 1.0: each Lua script owns one HScript instance (runHaxeCode / runHaxeFunction)
  hscriptFor(sc) {
    if (sc.hx) return sc.hx;
    const ps = this.ps, B = this;
    const env = {
      game: ps, parentLua: null, buildTarget: 'browser', Function_Stop: FUNCTION_STOP, Function_Continue: FUNCTION_CONTINUE,
      Function_StopLua: '##PSYCHLUA_FUNCTIONSTOPLUA', Function_StopHScript: '##PSYCHLUA_FUNCTIONSTOPHSCRIPT', Function_StopAll: '##PSYCHLUA_FUNCTIONSTOPALL',
      setVar: (k, v) => { ps.variables.set(k, v); return v; }, getVar: k => ps.variables.get(k) ?? null, removeVar: k => ps.variables.delete(k),
      debugPrint: (...a) => console.log('[hx debug]', ...a), getModSetting: k => (ps.modSettings || {})[k] ?? null,
      getLuaObject: tag => ps.variables.get(tag) ?? null,
      keyJustPressed: n => this.ctlKey(n, 'justPressed'), keyPressed: n => this.ctlKey(n, 'pressed'), keyReleased: n => this.ctlKey(n, 'justReleased'),
      add: o => ps.add(o), insert: (i, o) => ps.insert(i, o), remove: o => ps.remove(o),
      addBehindGF: o => ps.insert(ps.members.indexOf(ps.gfGroup), o), addBehindBF: o => ps.insert(ps.members.indexOf(ps.boyfriendGroup), o), addBehindDad: o => ps.insert(ps.members.indexOf(ps.dadGroup), o),
      createGlobalCallback: (name, fn) => { for (const s2 of B.scripts) if (!s2.closed) B.reg(s2, name, (...a) => fn(...a)); },
      createCallback: (name, fn) => B.reg(sc, name, (...a) => fn(...a)),
      addHaxeLibrary: () => { },
      customSubstate: null, customSubstateName: '',
    };
    const fb = name => {
      if (name in ps) { const v = ps[name]; return typeof v === 'function' ? v.bind(ps) : v; }
      return undefined;
    };
    sc.hx = makeInterp(env, fb, sc.name + ':hscript');
    return sc.hx;
  }
  ctlKey(n, kind) { const inp = this.ps.game.input; const b = this.ps.game.settings.binds; const m = { note_left: b[0], note_down: b[1], note_up: b[2], note_right: b[3], accept: ['Enter', 'Space'], back: ['Escape', 'Backspace'], pause: ['Enter'], reset: ['KeyR'], ui_left: ['ArrowLeft'], ui_right: ['ArrowRight'], ui_up: ['ArrowUp'], ui_down: ['ArrowDown'] }; return (m[String(n).toLowerCase()] || []).some(c => inp[kind](c)); }
  runHaxe(code, vars, fn, fargs) {
    const it = this.hscriptFor(this.cur);
    if (vars && typeof vars === 'object') for (const k in vars) it.setGlobal(k, vars[k]);
    try {
      let r = runCode(it, code, this.cur.name);
      if (fn) r = this.runHaxeFunction(fn, fargs);
      return this.plain(r);
    } catch (e) { this.hxErr(e, code); return null; }
  }
  runHaxeFunction(fn, args) {
    const it = this.hscriptFor(this.cur);
    const f = it.getGlobal(fn);
    if (typeof f !== 'function') return null;
    try { return this.plain(f(...(args || []))); } catch (e) { this.hxErr(e, fn); return null; }
  }
  hxErr(e, code) { this.cur.hxErrors = (this.cur.hxErrors || 0) + 1; if (this.cur.hxErrors < 6) console.warn(`[hscript:${this.cur.name}]`, e && e.toString ? e.toString() : e, '\n', String(code).slice(0, 160)); }
  createInstance(tag, cls, args) {
    const ps = this.ps, short = String(cls).split('.').pop();
    let o;
    if (short === 'Character') {
      const [x = 0, y = 0, name = 'bf', isPlayer = false] = args;
      o = new Character(name, !!isPlayer, 'psych');
      const p = o.loadPsych(this.mod, name, this.paths).then(() => { o.x = x; o.y = y; o.danceEvery = o.danceIdle ? 1 : 2; }).catch(e => console.warn('createInstance Character', e));
      o.x = x; o.y = y;
      (ps.pending = ps.pending || []).push(p);
    } else {
      const C = window.HScript.classes[short];
      if (!C) { console.warn('[lua] createInstance: unknown class', cls); return false; }
      try { o = new C(...args.map(a => this.arg(a))); } catch (e) { console.warn('[lua] createInstance', cls, e); return false; }
    }
    ps.variables.set(tag, o);
    return true;
  }
  lang(key) { return this.langMap ? this.langMap.get(String(key).toLowerCase()) : undefined; }

}

// ClientPrefs.data emulation (persisted)
function game_prefs(ps) {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem('fnfweb_psych_prefs') || '{}'); } catch (e) { }
  const s = ps.settings;
  const data = Object.assign({
    noflashtxt: false, flashing: true, nocredits: false, loadingshit: false, nopixelstage: false, nopixel: false, opponentStrums: true,
    antialiasing: true, shaders: s.shaders !== false, camZooms: s.camZooms !== false, ghostTapping: s.ghostTapping !== false,
  }, stored);
  data.downScroll = !!s.downscroll; data.middleScroll = false; data.comboOffset = [0, 0, 0, 0];
  // Psych 0.6 keeps the settings directly on ClientPrefs, 0.7+ in ClientPrefs.data
  const prefs = { data, save() { try { localStorage.setItem('fnfweb_psych_prefs', JSON.stringify({ noflashtxt: data.noflashtxt, flashing: data.flashing })); } catch (e) { } } };
  for (const k in data) if (!(k in prefs)) Object.defineProperty(prefs, k, { enumerable: true, get: () => data[k], set: v => { data[k] = v; } });
  return prefs;
}

// ---------------------------------------------------------------- HScript environment (Psych 1.0 classes)
function setupHaxe(ps, B, paths) {
  Object.assign(hxCtx, { tweens: ps.tweens, timers: ps.timers, state: ps, game: ps.game, images: B.syncImg, fonts: B.fonts, imageUrl: paths.imageUrl, soundUrl: paths.soundUrl });
  const PlayState = {
    get instance() { return ps; }, get isPixelStage() { return ps.stageUI === 'pixel'; }, get stageUI() { return ps.stageUI; }, set stageUI(v) { ps.stageUI = v; },
    get SONG() { return ps.cfg.psychSong; }, isStoryMode: false, get storyDifficulty() { return ps.cfg.difficultyIndex; }, chartingMode: false, seenCutscene: true,
    get curStage() { return ps.stage.name; }, deathCounter: 0, storyWeek: 0, storyPlaylist: [], campaignScore: 0, campaignMisses: 0,
    daPixelZoom: 6, STRUM_X: 42, STRUM_X_MIDDLESCROLL: -278,
  };
  const Paths = {
    image: k => { const url = paths.imageUrl(k); if (!url) { console.warn('[hx] missing image', k); return null; } return B.syncImg.get(url) || new LazyImage(k, url); },
    getSparrowAtlas: k => { const url = paths.imageUrl(k), xu = paths.xmlUrl(k); const im = url && B.syncImg.get(url); const xml = xu && B.syncText.get(xu); if (im && xml) return parseSparrow(im, xml); console.warn('[hx] atlas not preloaded', k); return []; },
    sound: k => paths.soundUrl(k), music: k => paths.musicUrl(k), font: f => String(f).split('/').pop(), formatToSongPath: formatSongPath,
    getTextFromFile: p => B.syncText.get(String(p).toLowerCase()) ?? '', fileExists: p => !!(B.mod.url('shared/' + p) || B.mod.url(p)),
    json: p => 'data/' + p + '.json', txt: p => 'data/' + p + '.txt', video: k => paths.videoUrl(k), inst: () => ps.cfg.instUrl, voices: () => ps.cfg.voiceUrls[0],
  };
  const Conductor = { get songPosition() { return ps.songPosition; }, get crochet() { return ps.crochet; }, get stepCrochet() { return ps.stepCrochet; }, get bpm() { return ps.bpm; }, offset: 0, safeZoneOffset: 166 };
  const noop = () => null;
  registerFlixel({
    PlayState, Paths, Conductor, ClientPrefs: B.prefs, Character, MusicBeatState: {}, Note: {}, StrumNote: {}, Alphabet: {}, CustomSubstate: { instance: null, name: '' },
    Achievements: { unlock: n => console.info('[achievement]', n), isUnlocked: () => false, exists: () => false },
    ShaderFilter: class { constructor(s) { this.shader = s; } }, FlxRuntimeShader: RuntimeShader,
    Application: { current: { window: { x: 0, y: 0, width: 1280, height: 720, title: document.title, alert: m => ps.game.toast(String(m)), close() { } } } },
    WindowUtils: {}, CoolUtil: { floorDecimal: (v, d) => Math.floor(v * 10 ** d) / 10 ** d, boundTo: (v, a, b) => Math.max(a, Math.min(b, v)), coolTextFile: noop, browserLoad: noop },
    FunkinLua: {}, LuaUtils: {}, Countdown: { THREE: 0, TWO: 1, ONE: 2, GO: 3, START: 4 }, PsychCamera: hxCtx.state.camGame.constructor,
  });
}

// ---------------------------------------------------------------- hooks wiring
async function createPsychHooks(ps, mod, paths, entry) {
  if (!window.fengari) throw new Error('Fengari (Lua VM) failed to load');
  ps.songName = ps.cfg.songPathName;
  const B = ps.luaBridge = new LuaBridge(ps, mod, paths, entry);
  // Psych 1.0 mod settings (data/settings.json): only the defaults, there's no settings menu
  ps.modSettings = {};
  for (const f of [...mod.files.values()].filter(f => /(^|\/)data\/settings\.json$/i.test(f))) {
    try {
      const t = await loadText(mod.base + f.split('/').map(encodeURIComponent).join('/'));
      for (const o of JSON.parse(t.replace(/^\s*\/\/.*$/gm, '').replace(/\/\/[^"\n]*$/gm, '').replace(/,(\s*[\]}])/g, '$1'))) if (o && o.save) ps.modSettings[o.save] = o.value ?? null;
    } catch (e) { console.warn('mod settings', f, e); }
  }
  setupHaxe(ps, B, paths);
  // gather scripts in Psych's order: global scripts, stage, custom events, song scripts
  const files = [...mod.files.values()];
  const pick = re => files.filter(f => re.test(f)).sort();
  const list = [];
  list.push(...pick(/^shared\/scripts\/[^/]+\.lua$/i));
  const stageLua = mod.url(`shared/stages/${ps.stage.name}.lua`) ? files.find(f => f.toLowerCase() === `shared/stages/${ps.stage.name}.lua`.toLowerCase()) : null;
  if (stageLua) list.push(stageLua);
  const typeNames = new Set(ps.allNotes.map(n => String(n.noteType).toLowerCase()).filter(Boolean));
  for (const f of pick(/^shared\/custom_notetypes\/[^/]+\.lua$/i)) if (typeNames.has(f.split('/').pop().slice(0, -4).toLowerCase())) list.push(f);
  const evNames = new Set(ps.chart.events.map(e => e.name.toLowerCase()));
  for (const f of pick(/^shared\/custom_events\/[^/]+\.lua$/i)) if (evNames.has(f.split('/').pop().slice(0, -4).toLowerCase())) list.push(f);
  list.push(...pick(new RegExp(`^shared/data/${entry.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^/]+\\.lua$`, 'i')));
  const sources = await Promise.all(list.map(f => loadText(mod.base + f.split('/').map(encodeURIComponent).join('/'))));
  sources.push(...await B.loadExtraScripts(sources));
  await B.preload(sources);
  for (let i = 0; i < list.length; i++) await B.addScript(list[i], sources[i]);

  const L = (n, args) => B.callAll(n, args);
  const luaHook = {
    name: 'lua',
    onCreate() { L('onCreate'); },
    onCreatePost() { L('onCreatePost'); },
    onStartCountdown() { if (L('onStartCountdown') === FUNCTION_STOP) return false; },
    onCountdownStart() {
      B.setGlobalAll('startedCountdown', true);
      // Psych sets these once the receptors exist
      ps.playerStrums.forEach((s, i) => { B.setGlobalAll('defaultPlayerStrumX' + i, s.x); B.setGlobalAll('defaultPlayerStrumY' + i, s.y); });
      ps.opponentStrums.forEach((s, i) => { B.setGlobalAll('defaultOpponentStrumX' + i, s.x); B.setGlobalAll('defaultOpponentStrumY' + i, s.y); });
      L('onCountdownStarted');
    },
    onSongStart() { B.setGlobalAll('songLength', ps.songLength); L('onSongStart'); },
    onUpdate(ps, dt) { L('onUpdate', [dt]); },
    onUpdatePost(ps, dt) { L('onUpdatePost', [dt]); },
    onStepHit() { B.updateConductorGlobals(); L('onStepHit'); },
    onBeatHit() { L('onBeatHit'); },
    onSectionHit() { B.updateConductorGlobals(); L('onSectionHit'); },
    onEvent(ps, e) { L('onEvent', [e.name, e.v1, e.v2, e.time]); },
    onSpawnNote(ps, n) { L('onSpawnNote', [Math.max(0, ps.notes.indexOf(n)), n.lane, n.noteType, false, n.strumTime]); },
    onNoteHit(ps, n, isPlayer) {
      const id = ps.notes.indexOf(n);
      L(isPlayer ? 'goodNoteHit' : 'opponentNoteHit', [id, n.lane, n.noteType, false]);
    },
    onSustainStep(ps, n, isPlayer) { L(isPlayer ? 'goodNoteHit' : 'opponentNoteHit', [ps.notes.indexOf(n), n.lane, n.noteType, true]); },
    onNoteMiss(ps, n) { L('noteMiss', [ps.notes.indexOf(n), n.lane, n.noteType, false]); },
    onNoteMissPress(ps, lane) { L('noteMissPress', [lane]); },
    onMoveCamera(ps, who) { L('onMoveCamera', [who]); },
    onUpdateScore() { B.updateScoreGlobals(); L('onUpdateScore', [false]); },
    onEndSong() { if (L('onEndSong') === FUNCTION_STOP) return false; },
    onGameOverStart() { B.setGlobalAll('inGameOver', true); L('onGameOverStart'); },
    onGameOverConfirm(ps, retry) { L('onGameOverConfirm', [retry]); },
    onCountdownTick(ps, i) { L('onCountdownTick', [i]); },
    onGameOver() { if (L('onGameOver') === FUNCTION_STOP) return false; },
    onPause() { L('onPause'); },
    onResume() { L('onResume'); },
    onDestroy() { for (const h of B.sounds.values()) h.stop(); L('onDestroy'); document.title = window.GAME_TITLE || document.title; },
  };
  // stageUI changes need the pixel skin loaded ahead of time
  if (/stageUI/.test(sources.join('\n'))) { B.pixelSkin(); (ps.pending = ps.pending || []).push(B._pixelP); }
  return [luaHook, ...hxPorts(ps, entry)];
}
