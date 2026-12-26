// V-Slice (FNF 0.5+/Polymod) mod support, with JS ports of the "Silly Billy v3" HScript modules.
import { W, H, loadJSON, loadFont, loadImage, parseColor } from './util.js';
import { Sprite, Text, Camera, Bar, VideoSprite, AnimateSprite, AnimateAtlas, loadSparrow, gridFrames } from './gfx.js';
import { NoteSkin } from './notes.js';

export function vslicePaths(mod) {
  const strip = k => String(k).replace(/^[a-z]+:/, '');
  const img = k => { k = strip(k); return mod.url(`images/${k}.png`) || mod.url(`shared/images/${k}.png`); };
  return {
    mod,
    imageUrl: img,
    xmlUrl: k => { k = strip(k); return mod.url(`images/${k}.xml`) || mod.url(`shared/images/${k}.xml`); },
    first: keys => keys.find(k => k && img(k)) || null,
    charUrl: n => mod.url(`data/characters/${n}.json`),
    soundUrl: k => mod.url(`sounds/${k}.ogg`) || mod.url(`shared/sounds/${k}.ogg`) || mod.url(`shared/sounds/gameplay/${k}.ogg`) || mod.url(`shared/sounds/gameplay/gameover/${k}.ogg`),
    musicUrl: k => mod.url(`music/${k}.ogg`) || mod.url(`shared/music/${k}.ogg`) || mod.url(`music/${k}/${k}.ogg`) || mod.url(`shared/music/${k}/${k}.ogg`) || mod.url(`shared/music/gameplay/gameover/${k}.ogg`),
    videoUrl: k => mod.url(`videos/videos/${k}.mp4`) || mod.url(`videos/${k}.mp4`),
  };
}

export async function vsliceCatalogue(mod) {
  const songs = [], weeks = [];
  const levelFiles = [...mod.files.values()].filter(f => /^data\/levels\/.+\.json$/i.test(f)).sort();
  for (const lf of levelFiles) {
    const lv = await loadJSON(mod.base + lf);
    const entries = [];
    for (const id of lv.songs) {
      const mu = mod.url(`data/songs/${id}/${id}-metadata.json`);
      const cu = mod.url(`data/songs/${id}/${id}-chart.json`);
      if (!mu || !cu) continue;
      const meta = await loadJSON(mu);
      const chart = await loadJSON(cu);
      const metaDiffs = meta.playData.difficulties || ['normal'];
      const extra = Object.keys(chart.notes).filter(k => !metaDiffs.includes(k) && chart.notes[k].length > 0);
      let album = null;
      if (meta.playData.album) { const au = mod.url(`data/ui/freeplay/albums/${meta.playData.album}.json`); if (au) album = await loadJSON(au); }
      const e = { id, name: meta.songName, artist: meta.artist, diffs: [...metaDiffs, ...extra], meta, album, icon: meta.playData.characters.player, color: SONG_COLORS[id] };
      entries.push(e); songs.push(e);
    }
    const props = (lv.props || []).map(p => {
      const a = (p.animations || [])[0] || {};
      return { image: p.assetPath, prefix: a.prefix, indices: a.frameIndices, scale: p.scale ?? 1, offset: p.offsets || [0, 0] };
    });
    const common = entries.length ? entries[0].diffs.filter(d => entries.every(e => e.diffs.includes(d))) : ['hard'];
    weeks.push({ name: lv.name, subtitle: lv.name, titleImage: lv.titleAsset, songs: entries, diffs: common.length ? common : ['hard'], props });
  }
  return { songs, weeks };
}
// freeplay background tints (the original uses per-song art; these approximate its colours)
const SONG_COLORS = {
  'silly-billy': [146, 113, 253], 'silly-billy-RR': [70, 90, 220], 'silly-billy-remastered': [160, 180, 255], 'the-man-i-swore-to-be': [60, 120, 230],
  'silly-billy-lyrics': [90, 70, 200], 'silly-billy-ipuwr': [120, 100, 240], 'silly-billy-cover': [200, 60, 90], 'silly-billy-pico': [90, 200, 120], 'immutable-boy': [235, 90, 150],
};

// ---------------------------------------------------------------- per-song variant table (from the .hxc copies)
const SONGS = {
  'silly-billy': { mirror: 'bg/silly_mirror', broken: 'bg/broken_mirror', bar: 'Bar/Silly_Healthbar', icon: 'icons/billyicon', combo: false, covers: true, camShift: true },
  'silly-billy-remastered': { mirror: 'bg/silly_mirror', broken: 'bg/broken_mirror', bar: 'Bar/Silly_Healthbar', icon: 'icons/billyicon', combo: true, covers: true, camShift: true },
  'silly-billy-RR': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-RR', icon: 'icons/billyicon-RR', combo: false, covers: true, camShift: true },
  'silly-billy-lyrics': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-RR', icon: 'icons/billyicon-RR', combo: false, covers: true, camShift: true },
  'silly-billy-ipuwr': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-RR', icon: 'icons/billyicon-RR', combo: false, covers: true, camShift: true },
  'silly-billy-cover': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-RR', icon: 'icons/billyicon-RR', combo: false, covers: true, camShift: true },
  // camNoteShiftPico checks 'silly-billy-Pico' (capital P), so it never runs for this song
  'silly-billy-pico': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-Pico', icon: 'icons/billyicon-RR', combo: false, covers: true, camShift: false },
  'the-man-i-swore-to-be': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healthbar-blue', icon: 'icons/billyiconTMISTB', combo: false, covers: true, camShift: true },
  'immutable-boy': { mirror: 'bg/silly_mirror_RR', broken: 'bg/broken_mirror_RR', bar: 'Bar/Silly_Healtbar_IMMU', icon: 'icons/icon-yourself', iconFrames: 2, herself: true, combo: false, covers: false, camShift: true },
};
const LOOKALIKE_LYRICS = { 'evilLookalike': 'lyric', 'evilLookalike_red': 'lyricR', 'evilLookalike-R': 'lyricR', 'evilLookalike-RR': 'lyricRR', 'evilLookalike_RR': 'lyricRR', 'evilLookalike-TMISTB': 'lyric', 'evilLookalike_TMISTB': 'lyric' };
const BF_URSELF = new Set(['bfurself', 'bfurself-R', 'bfurself-RR', 'bfurself_RR', 'bfurself-TMISTB', 'bfurself_TMISTB', 'picourself']);

// ---------------------------------------------------------------- config
export async function vsliceConfig(game, mod, entry, diffIndex) {
  const paths = vslicePaths(mod);
  const id = entry.id, meta = entry.meta;
  const chartRaw = await loadJSON(mod.url(`data/songs/${id}/${id}-chart.json`));
  const diff = entry.diffs[diffIndex] || entry.diffs[0];
  const notes = (chartRaw.notes[diff] || []).map(n => ({ time: n.t, lane: n.d % 4, player: n.d < 4, length: n.l || 0, type: n.k || '' }));
  const events = (chartRaw.events || []).map(e => ({ time: e.t, kind: e.e, value: e.v || {} }));
  const speed = chartRaw.scrollSpeed[diff] ?? chartRaw.scrollSpeed.default ?? 1;
  const bpmChanges = (meta.timeChanges || [{ t: 0, bpm: 100 }]).map(t => ({ time: t.t, bpm: t.bpm }));
  const chart = { notes, events, bpmChanges, speed, sections: null };

  const sd = await loadJSON(mod.url(`data/stages/${meta.playData.stage}.json`));
  const propSprites = [];
  for (const p of sd.props || []) {
    const s = new Sprite(p.position[0], p.position[1]);
    if (p.animType === 'sparrow' && p.animations && p.animations.length) {
      const fr = await loadSparrow(paths.imageUrl(p.assetPath), paths.xmlUrl(p.assetPath));
      s.setFrames(fr);
      for (const a of p.animations) s.animation.addByPrefix(a.name, a.prefix, a.frameRate ?? 24, !!a.looped);
      s.animation.play(p.startingAnimation || p.animations[0].name);
    } else {
      const im = await loadImage(paths.imageUrl(p.assetPath)); s.loadGraphic(im);
    }
    s.scale.x = p.scale ? p.scale[0] : 1; s.scale.y = p.scale ? p.scale[1] : 1;
    s.updateHitbox();
    s.x = p.position[0]; s.y = p.position[1];
    if (p.scroll) s.scrollFactor = { x: p.scroll[0], y: p.scroll[1] };
    if (p.alpha != null) s.alpha = p.alpha;
    s.zIndex = p.zIndex || 0; s.propName = p.name;
    propSprites.push(s);
  }
  const C = sd.characters;
  const stage = {
    name: meta.playData.stage, zoom: sd.cameraZoom ?? 1,
    bf: C.bf.position, dad: C.dad.position, gf: C.gf.position,
    bfCam: C.bf.cameraOffsets || [0, 0], dadCam: C.dad.cameraOffsets || [0, 0], gfCam: C.gf.cameraOffsets || [0, 0],
    zBF: C.bf.zIndex, zDad: C.dad.zIndex, zGF: C.gf.zIndex, hideGF: !meta.playData.characters.girlfriend, propSprites,
  };
  const ch = meta.playData.characters;
  const inst = mod.url(`songs/${id}/Inst${ch.instrumental ? '-' + ch.instrumental : ''}.ogg`) || mod.url(`songs/${id}/Inst.ogg`);
  const voiceUrls = [...(ch.playerVocals || [ch.player]), ...(ch.opponentVocals || [ch.opponent])].map(v => mod.url(`songs/${id}/Voices-${v}.ogg`)).filter(Boolean);
  // the base game's vcr.ttf isn't in this mod; use a monospace stand-in for HUD text
  const font = mod.files.has('fonts/vcr.ttf') ? await loadFont(mod, 'vcr.ttf') : '"Courier New", monospace';
  const times = await loadFont(mod, 'Times New Roman.ttf');
  const variant = SONGS[id] || SONGS['silly-billy-RR'];
  return {
    format: 'vslice', mod, paths, chart, stage, songId: id, displayName: meta.songName, difficultyName: diff, difficultyIndex: diffIndex,
    chars: { bf: ch.player, dad: ch.opponent, gf: ch.girlfriend || null },
    instUrl: inst, voiceUrls, hudFont: font, lyricFont: times, variant, strumlineXOffset: 95,
    pauseMusic: paths.musicUrl('breakfast-urself'),
    loadSkin: async ps => {
      const style = await loadJSON(mod.url('notestyles/funkin.json'));
      const skin = await NoteSkin.vslice(paths, style);
      ps.splashFrames = await ps.sparrow('noteSplashSRU');
      ps.splashPrefix = (col, v) => `note splash ${col} ${v}`;
      return skin;
    },
    loadExtraSkins: async ps => {
      const u = mod.url('data/notestyles/SillyDeath.json');
      if (!u) return {};
      const skin = await NoteSkin.vslice(paths, await loadJSON(u));
      return { SillyDeath: skin };
    },
    builtinEvent: vsliceEvent,
    gameOver: ps => ({ character: null, deathSound: 'fnf_loss_sfx', loopMusic: 'gameOver', endMusic: 'gameOverEnd' }),
    characterHooks: (ps, c, type) => characterHooks(ps, c, type),
    createHooks: ps => createVSliceHooks(ps, variant),
  };
}

// ---------------------------------------------------------------- built-in song events
export function vsliceEvent(ps, e) {
  const v = e.value || {};
  switch (e.kind) {
    case 'FocusCamera': {
      const ch = typeof v === 'object' ? (v.char ?? 0) : v;
      ps.focusVSlice(Number(ch), Number(v.x || 0), Number(v.y || 0), Number(v.duration || 4), v.ease || null);
      break;
    }
    case 'PlayAnimation': {
      const c = v.target === 'bf' || v.target === 'boyfriend' ? ps.boyfriend : v.target === 'gf' || v.target === 'girlfriend' ? ps.gf : ps.dad;
      if (c && c.hasAnimation(v.anim)) { c.playAnim(v.anim, true); if (v.force) c.specialAnim = true; }
      break;
    }
    case 'SetCameraBop':
      ps.cameraBopIntensity = (1.015 - 1) * (v.intensity ?? 1) + 1;
      ps.hudCameraZoomIntensity = (1.015 - 1) * (v.intensity ?? 1) * 2;
      ps.cameraZoomRate = v.rate ?? 4;
      break;
    case 'ZoomCamera': {
      const z = (v.zoom ?? 1) * ps.stage.zoom;
      const dur = (v.duration ?? 4) * ps.stepCrochet / 1000;
      if (String(v.ease).toUpperCase() === 'INSTANT') ps.currentCameraZoom = z;
      else ps.tweens.tween(ps, { currentCameraZoom: z }, dur, { ease: v.ease || 'linear' });
      break;
    }
    case 'PlaySound': ps.playSound(v.sound, v.volume ?? 1); break;
  }
}

// ---------------------------------------------------------------- character scripts
function characterHooks(ps, c, type) {
  const name = c.curCharacter;
  if (BF_URSELF.has(name)) return { name: 'bfurself.hxc' };
  if (LOOKALIKE_LYRICS[name]) return { name: 'evilLookalike.hxc', lyricAtlas: LOOKALIKE_LYRICS[name] };
  return null;
}

// ---------------------------------------------------------------- module ports
function createVSliceHooks(ps, V) {
  const game = ps;
  const id = ps.cfg.songId;
  const hooks = [];
  const vs = ps.vslice = { camMirror: null, mirror: null };

  // V-Slice has a cutscene camera above the HUD
  ps.camCutscene = new Camera('camCutscene');
  ps.cameras.splice(ps.cameras.indexOf(ps.camHUD) + 1, 0, ps.camCutscene);
  ps.camGame.bgColor = null;
  ps.comboPopUpsHidden = !V.combo;

  // ============ playState/<song>/silly.hxc
  let mirror, clouds, vig, bars, blackScreen, lyrics, camZoomTween, defaultPlayerStrumX, isSmall = false;
  const camMirror = new Camera('camMirror');
  vs.camMirror = camMirror;
  hooks.push({
    name: 'silly.hxc',
    async onCreate(ps) {
      ps.cameras.splice(ps.cameras.indexOf(ps.camGame), 0, camMirror);
      const load = async k => { const im = await ps.loadImg(k); const s = new Sprite(); if (im) s.loadGraphic(im); return s; };
      const [m, cl, vg, br, broken] = await Promise.all([load(V.mirror), load('bg/silly_clouds'), load('vignette'), load('bars'), ps.loadImg(V.broken)]);
      vs.brokenImg = broken; vs.mirrorImg = m.frame && m.frame.img;
      mirror = m; mirror.zIndex = 1; mirror.x -= 400; mirror.y -= 750; mirror.cameras = [camMirror];
      vs.mirror = mirror;
      ps.add(mirror);
      clouds = cl; clouds.x = -344; clouds.y = -747; clouds.zIndex = 0;
      ps.insert(0, clouds);
      vig = vg; vig.screenCenter(); vig.zIndex = 250; vig.cameras = [ps.camHUD]; ps.add(vig);
      bars = br; bars.screenCenter(); bars.zIndex = 350; bars.cameras = [ps.camHUD]; ps.add(bars);
      lyrics = new Text(0, 0, W, '', 48);
      lyrics.setFormat(ps.cfg.lyricFont, 48, 0xcfa92d, 'center', 'outline', 0x000000); lyrics.borderSize = 2;
      lyrics.cameras = [ps.camHUD]; lyrics.y = H - lyrics.height + 4; lyrics.zIndex = 400;
      ps.add(lyrics);
      blackScreen = new Sprite().makeGraphic(W * 2, H * 2, 0x000000);
      blackScreen.scrollFactor = { x: 0, y: 0 }; blackScreen.cameras = [ps.camHUD]; blackScreen.screenCenter(); blackScreen.alpha = 0; blackScreen.zIndex = 200;
      ps.add(blackScreen);
      ps.comboGroup.zIndex = 900; ps.noteGroup.zIndex = 1000; ps.uiGroup.zIndex = 900;
      ps.refresh();
    },
    onCountdownStart(ps) {
      camMirror.follow(ps.cameraFollowPoint, 0.04);
      ps.skipCountdown = true;
      isSmall = false;
      defaultPlayerStrumX = ps.playerStrums[0].x;
      const loop = () => {
        ps.tweens.tween(clouds, { alpha: 1 }, 3, { ease: 'quadInOut', onComplete: () => ps.tweens.tween(clouds, { alpha: 0 }, 3, { ease: 'quadInOut', onComplete: loop }) });
      };
      loop();
    },
    onUpdate(ps) {
      camMirror.zoom = ps.camGame.zoom;
      camMirror.scroll.x = ps.camGame.scroll.x; camMirror.scroll.y = ps.camGame.scroll.y;
      camMirror.angle = ps.camGame.angle;
      camMirror.targetOffset.x = ps.camGame.targetOffset.x; camMirror.targetOffset.y = ps.camGame.targetOffset.y;
      camMirror.target = null;
    },
    onEvent(ps, e) {
      const v = e.value || {};
      if (e.kind === 'PlayAnimation') { if (v.anim === 'shrink') isSmall = true; if (v.anim === 'unshrink') isSmall = false; }
      if (e.kind !== 'SillyEvents') return;
      const f1 = parseFloat(v.floatVal); let f2 = parseFloat(v.floatVal2); if (v.floatVal2 == null) f2 = 0.25;
      const T = ps.tweens;
      switch (parseInt(v.sillyType)) {
        case 2: // mirror break
          if (vs.brokenImg) mirror.loadGraphic(vs.brokenImg);
          T.num(255, 0, 1.75, { ease: 'quadOut', onUpdate: t => { mirror.whiteAdd = t.value / 255; } });
          ps.camGame.shake(0.01, 0.25); camMirror.shake(0.01, 0.25);
          ps.playSound('mirror_break', 2);
          break;
        case 3: lyrics.text = String(v.stringVal ?? ''); lyrics.x = (W - lyrics.width) / 2; break;
        case 4:
          T.tween(ps.scoreText, { alpha: 0 }, 2, { ease: 'quadIn' });
          for (const s of ps.playerStrums) T.tween(s, { alpha: 0 }, 2, { ease: 'quadIn' });
          break;
        case 5: {
          const lineW = 112 * 4, targetX = (W - lineW) * 0.5;
          const dx = targetX - ps.playerStrums[0].x;
          for (const s of ps.playerStrums) { T.tween(s, { x: s.x + dx }, 0.1); T.tween(s, { alpha: 1 }, 1.5, { ease: 'quadOut' }); }
          break;
        }
        case 6:
          T.tween(blackScreen, { alpha: 1 }, 1.125, { ease: 'quadOut' });
          camZoomTween = T.tween(ps, { currentCameraZoom: 1.4 }, 1, { ease: 'backIn' });
          break;
        case 7: if (ps.health > 0.5) ps.health -= 0.05; break;
        case 9: if (camZoomTween) camZoomTween.cancel(); camZoomTween = T.tween(ps, { currentCameraZoom: ps.currentCameraZoom + f1 }, f2, { ease: 'quartOut' }); break;
        case 10:
          if (ps.settings.camZooms === false) break;
          ps.cameraBopMultiplier = (1.015 - 1) * f1 + 1.05;
          ps.camHUD.zoom += (1.015 - 1) * (f1 * ps.defaultHUDCameraZoom) * 2;
          break;
        case 11: {
          const dx = defaultPlayerStrumX - ps.playerStrums[0].x;
          for (const s of ps.playerStrums) T.tween(s, { x: s.x + dx }, 2, { ease: 'quadOut' });
          ps.camGame.flash(0x000000, 2);
          break;
        }
        case 12: blackScreen.alpha = 1; blackScreen.visible = true; break;
        case 13: if (camZoomTween) camZoomTween.cancel(); camZoomTween = T.tween(ps, { currentCameraZoom: ps.currentCameraZoom + f1 * 0.45 }, f2, { ease: 'quartOut' }); break;
        case 14:
          T.tween(blackScreen, { alpha: 0 }, 1, { ease: 'quartOut' });
          blackScreen.visible = false;
          for (const s of ps.playerStrums) s.alpha = 1;
          break;
      }
    },
  });

  // ============ healthbar/sillyHealthbar*.hxc
  {
    let bar, realBar, oppBar, iconOpp, huds = [], healthLerp = 1;
    hooks.push({
      name: 'sillyHealthbar.hxc',
      async onCreatePost(ps) {
        const [bimg, iimg] = await Promise.all([ps.loadImg(V.bar), ps.loadImg(V.icon)]);
        bar = new Sprite(); if (bimg) bar.loadGraphic(bimg);
        bar.zIndex = 900; bar.cameras = [ps.camHUD];
        bar.scale.x = bar.scale.y = 0.5; bar.updateHitbox(); bar.offset.x = bar.offset.y = 0;
        bar.updateHitboxSize(); bar.origin.x = bar.origin.y = 0;
        bar.x = W * 0.5 - bar.width * 0.5 - 250;
        bar.y = (ps.downscroll ? ps.healthBarBG.y + 10 : ps.healthBarBG.y - 15) - 150;
        ps.add(bar);
        realBar = new Bar(bar.x + bar.width * 0.5 + 28, bar.y + 140, 327.805, 32, 'ltr');
        realBar.min = 0; realBar.max = 2; realBar.zIndex = 899; realBar.cameras = [ps.camHUD];
        if (V.herself) realBar.createGradientBar([0xFF000000], [0xFFFF6B6B, 0xFFFFB3B3]);
        else realBar.createGradientBar([0xFF000000], [0xFF1565C0, 0xFFFFFFFF]);
        ps.add(realBar);
        oppBar = new Bar(0, bar.y + 145, 330.805, 32, 'rtl');
        oppBar.x = bar.x + bar.width * 0.5 - oppBar.barW - 5;
        oppBar.min = 0; oppBar.max = 2; oppBar.zIndex = 898; oppBar.cameras = [ps.camHUD];
        if (V.herself) oppBar.createGradientBar([0xFF000000], [0xFF1565C0, 0xFFFFFFFF]);
        else oppBar.createGradientBar([0xFF000000], [0xFF8A0101, 0xFF000000]);
        ps.add(oppBar);
        const ic = ps.iconP1;
        ic.zIndex = 902; ic.autoUpdate = false;
        ic.x = bar.x + bar.width / 2 + 10; ic.y = bar.y + bar.height / 2 - ic.height / 2;
        ic.flipX = false; ic.cameras = [ps.camHUD];
        ps.uiGroup.remove(ic); ps.add(ic);
        if (iimg) {
          const n = V.iconFrames || 5;
          iconOpp = new Sprite();
          iconOpp.loadGraphic(iimg, true, Math.floor(iimg.width / n), iimg.height);
          if (V.herself) { iconOpp.animation.add('normal', [iconOpp.frames[0]], 0, false); iconOpp.animation.add('losing', [iconOpp.frames[1]], 0, false); iconOpp.animation.play('normal'); }
          else { for (let i = 0; i < 5; i++) iconOpp.animation.add(String(i), [iconOpp.frames[i]], 0, false); iconOpp.animation.play('1'); }
          iconOpp.zIndex = 901; iconOpp.cameras = [ps.camHUD];
          iconOpp.x = bar.x + bar.width / 2 - iconOpp.width - 6; iconOpp.y = bar.y + bar.height / 2 - iconOpp.height / 2;
          ps.add(iconOpp);
        }
        ps.healthBarBG.visible = false; ps.healthBar.visible = false; ps.iconP2.visible = false;
        ps.scoreText.y += ps.downscroll ? 35 : 15;
        ps.scoreTextFixedX = true;
        huds = [bar, ic, realBar, oppBar]; if (iconOpp) huds.push(iconOpp);
        vs.huds = huds;
        ps.refresh();
      },
      onSongStart(ps) { ps.iconP1.flipX = false; if (iconOpp && !V.herself) iconOpp.animation.play('1'); },
      onUpdate(ps) {
        if (!bar) return;
        healthLerp = ps.cpuControlled ? 2 : healthLerp + (ps.health - healthLerp) * 0.15;
        realBar.value = ps.health; oppBar.value = 2 - ps.health;
        ps.scoreText.x = bar.x + bar.width - 120;
        ps.iconP1.animation.play(ps.health < 0.4 ? 'losing' : 'idle');
        if (V.herself && iconOpp) iconOpp.animation.play(ps.health > 1.6 ? 'losing' : 'normal');
      },
      onEvent(ps, e) {
        if (e.kind !== 'SillyEvents') return;
        const t = parseInt(e.value.sillyType);
        if (t === 4) for (const h of huds) ps.tweens.tween(h, { alpha: 0 }, 2, { ease: 'quadIn' });
        if (t === 8 && iconOpp && !V.herself) iconOpp.animation.play(String(e.value.intVal ?? 0));
      },
    });
  }

  // ============ opponentStrumline/*.hxc (opponent notes drawn "inside the mirror")
  {
    const cameraNotes = new Camera('cameraNotes');
    const covers = [];
    const colors = ['Purple', 'Blue', 'Green', 'Red'];
    const alpha = 0.5;
    hooks.push({
      name: 'opponentStrumline.hxc',
      async onCountdownStart(ps) {
        ps.cameras.splice(ps.cameras.indexOf(ps.camGame), 0, cameraNotes);
        cameraNotes.follow(ps.cameraFollowPoint, 0.04); cameraNotes.snapToTarget();
        cameraNotes.alpha = 0.75;
        const grp = ps.opponentStrums;
        for (const s of grp) {
          s.cameras = [cameraNotes];
          s.y = ps.downscroll ? s.y - 150 : s.y - 300;
          s.x += 300;
          s.alpha = alpha;
          s.scale.x = s.scale.y = 0.9; s.noteScale = 0.9;
          s.x += s.lane * 115;
        }
        for (let i = 0; i < 4; i++) {
          const fr = await ps.sparrow('holdCover' + colors[i]);
          const c = new Sprite(); c.setFrames(fr);
          c.animation.addByPrefix('start', 'holdCoverStart' + colors[i] + '0', 24, false);
          c.animation.addByPrefix('loop', 'holdCover' + colors[i] + '0', 24, true);
          c.animation.addByPrefix('end', 'holdCoverEnd' + colors[i] + '0', 24, false);
          c.animation.play('end'); c.cameras = [cameraNotes]; c.scale.x = c.scale.y = 1.15; c.visible = false; c.zIndex = 1001;
          ps.add(c); covers.push(c);
        }
        ps.refresh();
        // sine wobble applied to opponent note positions
        const prev = ps.notePosHook;
        ps.notePosHook = (n, strum, pos) => {
          if (prev) prev(n, strum, pos);
          if (n.mustPress) return;
          const topY = pos.y - 0.9 * 80;
          const w = (0.4 + Math.sin((topY + 160) * 0.006)) * 161;
          pos.y += ps.downscroll ? -w : w;
        };
      },
      onNoteHit(ps, n, isPlayer) {
        if (isPlayer || n.sustainLength <= 0) return;
        const c = covers[n.lane]; if (!c) return; c.visible = true; c.animation.play('start', true);
      },
      onUpdate(ps) {
        cameraNotes.zoom = ps.camGame.zoom;
        cameraNotes.targetOffset = ps.camGame.targetOffset;
        covers.forEach((c, i) => {
          const s = ps.opponentStrums[i];
          c.x = s.x - 80; c.y = s.y - 70;
          if (s.animation.name === 'static') c.visible = false;
          if (c.animation.name === 'start' && c.animation.finished) c.animation.play('loop');
        });
      },
    });
  }

  // ============ camNoteShift/*.hxc
  if (V.camShift) {
    let focusBF = false, focusDad = false, zoom = true, timer = null;
    const intensity = 25;
    hooks.push({
      name: 'camNoteShift.hxc',
      onCountdownStart() { focusBF = focusDad = false; },
      onEvent(ps, e) {
        if (e.kind === 'FocusCamera') {
          const c = Number(e.value.char ?? 0);
          if (c === 0) { focusDad = false; focusBF = true; if (zoom) ps.tweens.tween(ps, { currentCameraZoom: 0.5 }, 1, { ease: 'quartOut' }); }
          if (c === 1) { focusDad = true; focusBF = false; if (zoom) ps.tweens.tween(ps, { currentCameraZoom: 0.6 }, 1, { ease: 'quartOut' }); }
        }
        if (e.kind === 'SillyEvents') { const t = parseInt(e.value.sillyType); if (t === 4) zoom = false; if (t === 11) zoom = true; }
      },
      onNoteHit(ps, n, isPlayer) {
        if ((!isPlayer && focusDad) || (isPlayer && focusBF)) {
          const o = ps.camGame.targetOffset;
          if (n.lane === 0) o.x = -intensity; else if (n.lane === 1) o.y = intensity; else if (n.lane === 2) o.y = -intensity; else o.x = intensity;
          if (timer) timer.cancel();
          timer = ps.timers.start(0.275, () => { o.x = 0; o.y = 0; });
        }
      },
    });
  }

  // ============ playerNoteCovers/*.hxc
  if (V.covers) {
    const covers = [], colors = ['Purple', 'Blue', 'Green', 'Red'];
    hooks.push({
      name: 'playerNoteCovers.hxc',
      async onCountdownStart(ps) {
        for (let i = 0; i < 4; i++) {
          const fr = await ps.sparrow('holdCover' + colors[i]);
          const c = new Sprite(); c.setFrames(fr);
          c.animation.addByPrefix('start', 'holdCoverStart' + colors[i] + '0', 24, false);
          c.animation.addByPrefix('loop', 'holdCover' + colors[i] + '0', 24, true);
          c.animation.addByPrefix('end', 'holdCoverEnd' + colors[i] + '0', 24, false);
          c.animation.play('end'); c.zIndex = 1002 + i; c.cameras = [ps.camHUD]; c.visible = false;
          ps.add(c); covers.push(c);
        }
        ps.refresh();
      },
      onNoteHit(ps, n, isPlayer) { if (isPlayer && n.sustainLength > 0 && covers[n.lane]) { covers[n.lane].visible = true; covers[n.lane].animation.play('start', true); } },
      onHoldEnd(ps, n, isPlayer) { if (isPlayer && covers[n.lane]) covers[n.lane].animation.play('end', true); },
      onNoteMiss(ps, n) { if (covers[n.lane]) covers[n.lane].visible = false; },
      onUpdate(ps) {
        covers.forEach((c, i) => {
          const s = ps.playerStrums[i];
          c.x = s.x - 80; c.y = s.y - 70; c.alpha = s.alpha;
          if (c.animation.name === 'start' && c.animation.finished) c.animation.play('loop');
          if (c.animation.name === 'end' && c.animation.finished) c.visible = false;
          if (c.animation.name === 'loop' && s.animation.name === 'static') c.visible = false;
        });
      },
    });
  }

  // ============ characters/bfurself.hxc + evilLookalike.hxc
  hooks.push(lookalikeHook(ps));
  hooks.push({
    name: 'bfurself.hxc',
    onPreNoteHit(ps, n, isPlayer) {
      if (!isPlayer || !BF_URSELF.has(ps.boyfriend.curCharacter)) return;
      ps.health += 0.03 * 0.075;
      if (n.kind === 'altbf') { ps.boyfriend.holdTimer = 0; ps.boyfriend.sing(n.lane, '-alt'); n.noAnimation = true; }
    },
  });

  // ============ events/deathnotes.hxc
  hooks.push({
    name: 'deathnotes.hxc',
    onSpawnNote(ps, n) { if (n.kind === 'SillyDeath') { n.lowPriority = true; n.ignoreNote = false; } },
    onPreNoteMiss(ps, n) { if (n.kind === 'SillyDeath') { ps.totalPlayableNotes--; return false; } },
    onPreNoteHit(ps, n, isPlayer) {
      if (n.kind !== 'SillyDeath' || !isPlayer) return;
      if (ps.cpuControlled) { n.wasGoodHit = false; return false; }
      ps.health = -1;
      return false;
    },
  });
  // botplay must never press death notes
  for (const n of ps.allNotes) if (n.kind === 'SillyDeath') { n.hitCausesMiss = false; n.ignoreNoteHitBot = true; }
  const origUpdate = ps.updateNotes.bind(ps);
  ps.updateNotes = dt => {
    if (ps.cpuControlled) for (const n of ps.notes) if (n.kind === 'SillyDeath') n.ignoreNote = true;
    origUpdate(dt);
    for (const n of ps.notes) if (n.kind === 'SillyDeath') n.ignoreNote = false;
  };

  // ============ events: SillyFlash, SillyShake, HUDFadeEvent, ShowImageEvent, ColorSilhouette, Alphachange, PlayVideo (+ PVE_VideoModule)
  const videos = [];
  let fadeHUD = false;
  // preload every video the chart will play so playback starts on time
  const preloaded = new Map();
  for (const e of ps.events) if (e.kind === 'PlayVideo' && e.value && e.value.path && !preloaded.has(e.value.path)) {
    const u = ps.paths.videoUrl(e.value.path);
    if (!u) continue;
    const v = new VideoSprite(u, 0, 0, false);
    preloaded.set(e.value.path, v);
    (ps.pending = ps.pending || []).push(v.buffered);
  }
  const createVideo = (path, cfg) => {
    const u = ps.paths.videoUrl(path);
    if (!u) { console.warn('missing video', path); return; }
    let v = preloaded.get(path);
    if (v) preloaded.delete(path); else v = new VideoSprite(u, 0, 0, false);
    v.volume = cfg.mute ? 0 : (ps.settings.videoVolume ?? 1);
    const bars = new Sprite().makeGraphic(W, H, 0x000000);
    v.zIndex = cfg.zIndex ?? 300; bars.zIndex = v.zIndex - 1;
    const type = typeof cfg.videoType === 'number' ? cfg.videoType : 1;
    const entry = { v, bars, cfg, timestamp: cfg.timestamp };
    v.ready.then(() => {
      const sc = Math.min(W / v.frameWidth, H / v.frameHeight);
      v.setGraphicSize(v.frameWidth * sc + 10, v.frameHeight * sc); v.updateHitbox(); v.screenCenter();
    });
    v.onEnd = () => {
      if (entry.done) return; entry.done = true;
      if (fadeHUD) { ps.tweens.tween(ps.camHUD, { alpha: 1 }, 0.5, { ease: 'quadInOut' }); fadeHUD = false; }
      ps.remove(v); ps.remove(bars); ps.camHUD.visible = true;
      videos.splice(videos.indexOf(entry), 1);
    };
    ps.add(bars); ps.add(v); ps.refresh();
    ps.trackVideo(v);
    if (type === 2) {
      fadeHUD = true;
      entry.timestamp += (cfg.hudFadeDuration ?? 1) * 1000;
      ps.tweens.tween(ps.camHUD, { alpha: 0 }, cfg.hudFadeDuration ?? 1, { ease: 'quadOut', onComplete: () => { v.cameras = bars.cameras = [ps.camCutscene]; v.play(); } });
    } else if (type === 3) {
      v.cameras = bars.cameras = [ps.camCutscene];
      ps.camHUD.visible = false;
      v.play();
    } else {
      v.cameras = bars.cameras = [ps.camHUD];
      v.play();
    }
    videos.push(entry);
    return v;
  };
  const resync = (e, force) => {
    if (!e.v.playing || e.cfg.resync === false) return;
    const expected = (ps.songPosition - e.timestamp) / 1000;
    const err = e.v.video.currentTime - expected;
    const dur = e.v.video.duration || 1e9;
    if (expected >= dur) { e.v.stop(); e.v.ended = true; if (e.v.onEnd) e.v.onEnd(); return; }
    if (expected < 0) return;
    // Seek only when far off (or after pause); small drift is corrected by nudging the speed,
    // because every seek briefly leaves the video without a frame.
    if (force || Math.abs(err) > 1.5) { e.v.video.currentTime = expected; e.v.video.playbackRate = 1; }
    else if (Math.abs(err) > 0.08) e.v.video.playbackRate = err > 0 ? 0.95 : 1.05;
    else e.v.video.playbackRate = 1;
  };
  let silBg = null;
  hooks.push({
    name: 'events',
    onEvent(ps, e) {
      const v = e.value || {};
      const get = (k, d) => (v[k] == null ? d : v[k]);
      switch (e.kind) {
        case 'PlayVideo':
          createVideo(v.path, { videoType: v.isCutscene, hudFadeDuration: v.duration, resync: v.resync, zIndex: v.zIndex, mute: v.mute, timestamp: e.time });
          break;
        case 'SillyFlash': {
          if (ps.settings.flashing === false) break;
          let dur = get('duration', 4); if (dur <= 0) dur = 4;
          let color = get('color', 12); if (color < 0) color = 12;
          const cols = [0x000000, 0x0000FF, 0xA52A2A, 0x00FFFF, 0x808080, 0x008000, 0x00FF00, 0xFF00FF, 0xFFA500, 0x800080, 0xFF0000, -1, 0xFFFFFF, 0xFFFF00];
          const c = cols[color] ?? 0xFFFFFF; if (c < 0) break;
          const secs = ps.stepCrochet * dur / 1000;
          (get('applyToHud', false) ? ps.camHUD : ps.camGame).flash(c, secs);
          break;
        }
        case 'SillyShake': {
          const dur = get('duration', 0.2); if (dur <= 0) break;
          const d = get('direction', 2); const ax = d === 0 ? 'x' : d === 1 ? 'y' : 'xy';
          const g = get('intensityCamGame', 0.02), h = get('intensityCamHUD', 0.01), m = get('intensityCamMirror', 0.02);
          if (g > 0) ps.camGame.shake(g, dur, ax); if (h > 0) ps.camHUD.shake(h, dur, ax); if (m > 0) camMirror.shake(m, dur, ax);
          break;
        }
        case 'HUDFadeEvent':
          ps.tweens.tween(ps.camHUD, { alpha: get('shouldFadeIn', false) ? 1 : 0 }, get('duration', 4), { ease: 'quadInOut' });
          break;
        case 'ShowImageEvent': {
          const name = get('image', 'GGMU') || 'GGMU';
          const key = ps.paths.first(['Showimage/' + name]); // original only looks in images/Showimage/
          if (!key) break;
          ps.loadImg(key).then(im => {
            const s = new Sprite(get('x', 0), get('y', 0)); s.loadGraphic(im);
            s.scrollFactor = { x: 0, y: 0 };
            const sc = get('scale', 1) || 1; s.scale.x = s.scale.y = sc;
            const cam = String(get('cam', 'hud')).toLowerCase();
            s.cameras = [cam === 'game' ? ps.camGame : cam === 'other' ? ps.camCutscene : ps.camHUD];
            s.zIndex = 380; ps.add(s); ps.refresh();
            const fi = get('fadeIn', false) === true, fo = get('fadeOut', false) === true;
            if (fi) { s.alpha = 0; ps.tweens.tween(s, { alpha: 1 }, get('fadeInTime', 0.4) || 0.4); }
            let stay = get('stay', 0.6); if (stay <= 0) stay = 0.6;
            ps.timers.start(stay, () => { if (fo) ps.tweens.tween(s, { alpha: 0 }, get('fadeOutTime', 0.4) || 0.4, { onComplete: () => ps.remove(s) }); else ps.remove(s); });
          });
          break;
        }
        case 'ColorSilhouette': {
          const mode = String(get('mode', '1'));
          if (!silBg) { silBg = new Sprite(-2500, -1200).makeGraphic(5000, 5000, 0xFFFFFF); silBg.scrollFactor = { x: 0, y: 0 }; silBg.alpha = 0; silBg.zIndex = 150; ps.stageGroup.add(silBg); ps.stageGroup.sortByZ(); }
          const chars = [ps.boyfriend, ps.dad, ps.gf].filter(Boolean);
          if (mode === '1') { silBg.solid.color = 0xFFFFFF; silBg.alpha = 1; chars.forEach(c => c.color = 0x000000); }
          else if (mode === '2') { silBg.solid.color = 0x000000; silBg.alpha = 1; chars.forEach(c => c.color = 0xFFFFFF); }
          else { silBg.alpha = 0; chars.forEach(c => c.color = 0xFFFFFF); }
          ps.timers.start(get('duration', 1), () => { silBg.alpha = 0; chars.forEach(c => { c.color = 0xFFFFFF; c.alpha = 1; }); });
          break;
        }
        case 'Alphachange':
          for (const p of ps.stage.propSprites) if ((v.propNames || []).includes(p.propName)) p.alpha = v.alpha;
          break;
      }
    },
    onStepHit() { for (const e of videos) resync(e, false); },
    onPause() { for (const e of videos) e.v.pause(); },
    onResume() { for (const e of videos) { resync(e, true); e.v.resume(); } },
  });
  return hooks;
}

// evilLookalike*.hxc: shrink/unshrink, small-alt singing, lyric atlas animation, opponent "heals" player
function lookalikeHook(ps) {
  let isSmall = false, animLock = false, lyricsSpr = null, atlasFor = null;
  const dadIs = () => ps.dad && ps.dad.hooks && ps.dad.hooks.lyricAtlas;
  return {
    name: 'evilLookalike.hxc',
    async onCountdownStart(ps) {
      const d = ps.dad;
      if (!dadIs()) return;
      d.focusOffsetY = -70;
      const folder = d.hooks.lyricAtlas;
      lyricsSpr = new AnimateSprite(d.x, d.y, null);
      // FlxAtlasSprite's origin differs from this renderer's; this anchors the atlas to the Lookalike
      // the same way the Psych version of the mod does (dadGroup + 777/294 with the +70/-180 char offset)
      lyricsSpr.offset.x = -707; lyricsSpr.offset.y = -474; lyricsSpr.visible = false;
      lyricsSpr.zIndex = ps.dadGroup.zIndex - 1;
      ps.stageGroup.add(lyricsSpr); ps.stageGroup.sortByZ();
      AnimateAtlas.load(f => ps.mod.url(`images/${folder}/${f}`) || ps.mod.url(`shared/images/${folder}/${f}`)).then(atlas => {
        lyricsSpr.atlas = atlas; lyricsSpr.addBySymbol('story_of_yourtalebilly', 'story_of_yourtalebilly', 24, false);
      }).catch(e => console.warn('lyric atlas', e));
      d.hooks.onAnimFinished = (c, name) => {
        if (name === 'shrink') animLock = false;
        else if (name === 'unshrink') { isSmall = false; c.idleSuffix = ''; animLock = false; }
      };
    },
    onEvent(ps, e) {
      if (!dadIs()) return;
      const v = e.value || {}, d = ps.dad;
      if (e.kind === 'SillyEvents') {
        const t = parseInt(v.sillyType);
        if (t === 0 && lyricsSpr) { lyricsSpr.x = d.x; lyricsSpr.y = d.y; lyricsSpr.visible = true; lyricsSpr.playAnim('story_of_yourtalebilly'); d.visible = false; }
        if (t === 11 && lyricsSpr) { lyricsSpr.visible = false; d.visible = true; }
      }
      if (e.kind === 'PlayAnimation' && (v.target === 'dad' || v.target === 'opponent')) {
        if (v.anim === 'shrink') { if (!isSmall) { d.focusOffsetY = 320; isSmall = true; } animLock = true; d.playAnim('shrink', true); d.specialAnim = true; }
        if (v.anim === 'unshrink') { if (isSmall) { d.focusOffsetY = 0; isSmall = false; } animLock = true; d.playAnim('unshrink', true); d.specialAnim = true; }
      }
    },
    onPreNoteHit(ps, n, isPlayer) {
      if (isPlayer || !dadIs()) return;
      if (animLock) { n.noAnimation = true; return; }
      // health -= HEALTH_MISS_PENALTY * -0.3, where HEALTH_MISS_PENALTY = -0.08 -> drains 0.024
      if (ps.health >= 0.1) ps.health -= (-0.08) * -0.3;
      ps.dad.holdTimer = 0;
      ps.dad.sing(n.lane, isSmall ? '-alt' : '');
      n.noAnimation = true;
    },
    onUpdate(ps) {
      if (!dadIs()) return;
      ps.dad.idleSuffix = isSmall ? '-alt' : '';
      ps.dad.animLock = false;
    },
  };
}
