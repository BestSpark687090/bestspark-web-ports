// Adobe Animate texture atlases the way FPS Plus uses them (flixel-animate + graphics/AtlasSprite.hx):
// frame labels, whole-timeline bounds, the stage matrix, and the AtlasSprite animation API.
import { loadImage, loadJSON, cssColor } from '../util.js';
import { FlxSprite } from '../hx.js';

const mat6 = m => {
  if (!m) return [1, 0, 0, 1, 0, 0];
  if (Array.isArray(m)) return m.length >= 16 ? [m[0], m[1], m[4], m[5], m[12], m[13]] : m;
  return [m.m00, m.m01, m.m10, m.m11, m.m30, m.m31];
};
const mul = (a, b) => [ // a then b (b * a in column terms): apply a first
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

function normTimeline(tl) {
  const layers = (tl.LAYERS || tl.L || []).map(l => ({
    name: l.Layer_name || l.LN, type: l.Layer_type || l.LT || '',
    frames: (l.Frames || l.FR || []).map(fr => ({
      name: String(fr.name ?? fr.N ?? '').replace(/\s+$/, ''), index: fr.index ?? fr.I, duration: fr.duration ?? fr.DU,
      elements: (fr.elements || fr.E || []).map(el => {
        const sp = el.ATLAS_SPRITE_instance || el.ASI;
        if (sp) return { sprite: sp.name ?? sp.N, m: mat6(sp.Matrix3D || sp.M3D || sp.MX) };
        const si = el.SYMBOL_Instance || el.SI;
        if (!si) return null;
        const col = si.color || si.C;
        return {
          symbol: si.SYMBOL_name || si.SN, m: mat6(si.Matrix3D || si.M3D || si.MX),
          first: si.firstFrame ?? si.FF ?? 0, loop: si.loop ?? si.LP ?? 'LP', type: si.symbolType ?? si.ST ?? 'G',
          alpha: col ? (col.alphaMultiplier ?? col.AM ?? 1) : 1,
        };
      }).filter(Boolean),
    })),
  }));
  let length = 0;
  for (const l of layers) for (const f of l.frames) length = Math.max(length, f.index + f.duration);
  return { layers, length };
}

export class AtlasData {
  static async load(dirUrl) {
    const anim = await loadJSON(dirUrl('Animation.json'));
    const sprites = new Map();
    for (let i = 1; i < 32; i++) {
      const ju = dirUrl(`spritemap${i}.json`); if (!ju) break;
      const [sj, img] = await Promise.all([loadJSON(ju), loadImage(dirUrl(`spritemap${i}.png`))]);
      for (const s of sj.ATLAS.SPRITES) { const sp = s.SPRITE; sprites.set(sp.name, { img, x: sp.x, y: sp.y, w: sp.w, h: sp.h, rotated: !!sp.rotated }); }
    }
    return new AtlasData(anim, sprites);
  }
  constructor(anim, sprites) {
    this.sprites = sprites;
    const A = anim.ANIMATION || anim.AN;
    const md = anim.metadata || anim.MD || {};
    this.fps = md.framerate || md.FRT || 24;
    this.main = normTimeline(A.TIMELINE || A.TL);
    this.mainName = A.SYMBOL_name || A.SN;
    this.symbols = new Map();
    const dict = anim.SYMBOL_DICTIONARY || anim.SD;
    if (dict) for (const s of (dict.Symbols || dict.S)) this.symbols.set(s.SYMBOL_name || s.SN, normTimeline(s.TIMELINE || s.TL));
    if (this.mainName && !this.symbols.has(this.mainName)) this.symbols.set(this.mainName, this.main);
    const sti = A.STI || A.StageInstance;
    this.stageMatrix = sti ? mat6((sti.SI || sti.SYMBOL_Instance || sti).MX || (sti.SI || sti).M3D) : [1, 0, 0, 1, 0, 0];
    this._bounds = new Map();
    this.bounds = this.wholeBounds(this.main);
  }
  // Frames under a label (flixel-animate Timeline.findFrameLabelIndices: first layer that has it).
  labelFrames(label, tl = this.main) {
    const out = [];
    for (const l of tl.layers) {
      let found = false;
      for (const f of l.frames) if (f.name === label) { found = true; for (let i = 0; i < f.duration; i++) out.push(f.index + i); }
      if (found) break;
    }
    return out;
  }
  static symFrame(el, local, len) {
    const t = el.type, lp = el.loop;
    if (t === 'MC' || t === 'movieclip') return 0;
    if (lp === 'SF' || lp === 'singleframe') return Math.min(el.first, len - 1);
    if (lp === 'PO' || lp === 'playonce') return Math.min(el.first + local, len - 1);
    return (el.first + local) % len;
  }
  // Bounds of one frame of a timeline in its own space, cached.
  frameBounds(tl, frame, depth = 0) {
    let per = this._bounds.get(tl);
    if (!per) { per = new Map(); this._bounds.set(tl, per); }
    if (per.has(frame)) return per.get(frame);
    let r = null;
    const grow = (m, w, h) => {
      for (const [px, py] of [[0, 0], [w, 0], [0, h], [w, h]]) {
        const x = m[0] * px + m[2] * py + m[4], y = m[1] * px + m[3] * py + m[5];
        if (!r) r = { x0: x, y0: y, x1: x, y1: y };
        else { r.x0 = Math.min(r.x0, x); r.y0 = Math.min(r.y0, y); r.x1 = Math.max(r.x1, x); r.y1 = Math.max(r.y1, y); }
      }
    };
    if (depth < 32) for (const layer of tl.layers) {
      if (layer.type === 'Clipper' || layer.type === 'Clp') continue;
      const kf = layer.frames.find(f => frame >= f.index && frame < f.index + f.duration);
      if (!kf) continue;
      for (const el of kf.elements) {
        if (el.sprite != null) {
          const s = this.sprites.get(el.sprite); if (!s) continue;
          grow(el.m, s.rotated ? s.h : s.w, s.rotated ? s.w : s.h);
        } else {
          const sym = this.symbols.get(el.symbol); if (!sym || !sym.length) continue;
          const b = this.frameBounds(sym, AtlasData.symFrame(el, frame - kf.index, sym.length), depth + 1);
          if (!b) continue;
          const m = el.m;
          for (const [px, py] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) {
            const x = m[0] * px + m[2] * py + m[4], y = m[1] * px + m[3] * py + m[5];
            if (!r) r = { x0: x, y0: y, x1: x, y1: y };
            else { r.x0 = Math.min(r.x0, x); r.y0 = Math.min(r.y0, y); r.x1 = Math.max(r.x1, x); r.y1 = Math.max(r.y1, y); }
          }
        }
      }
    }
    per.set(frame, r);
    return r;
  }
  wholeBounds(tl) {
    let r = null;
    for (let i = 0; i < tl.length; i++) {
      const b = this.frameBounds(tl, i);
      if (!b) continue;
      if (!r) r = { ...b }; else { r.x0 = Math.min(r.x0, b.x0); r.y0 = Math.min(r.y0, b.y0); r.x1 = Math.max(r.x1, b.x1); r.y1 = Math.max(r.y1, b.y1); }
    }
    if (!r) return { x: 0, y: 0, width: 1, height: 1 };
    return { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0 };
  }
  // tint: multiply colour (0xRRGGBB) applied to the spritemap itself; exact, since multiply commutes with alpha compositing
  render(ctx, tl, frame, depth = 0, tint = 0xFFFFFF) {
    if (depth > 32) return;
    for (let li = tl.layers.length - 1; li >= 0; li--) {
      const layer = tl.layers[li];
      if (layer.type === 'Clipper' || layer.type === 'Clp') continue;
      const kf = layer.frames.find(f => frame >= f.index && frame < f.index + f.duration);
      if (!kf) continue;
      for (const el of kf.elements) {
        const m = el.m;
        if (el.sprite != null) {
          const s = this.sprites.get(el.sprite); if (!s) continue;
          ctx.save(); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
          if (s.rotated) { ctx.translate(0, s.w); ctx.rotate(-Math.PI / 2); }
          ctx.drawImage(tint === 0xFFFFFF ? s.img : tintedSheet(s.img, tint), s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
          ctx.restore();
          continue;
        }
        const sym = this.symbols.get(el.symbol);
        if (!sym || !sym.length || el.alpha <= 0) continue;
        ctx.save(); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
        if (el.alpha !== 1) ctx.globalAlpha *= el.alpha;
        this.render(ctx, sym, AtlasData.symFrame(el, frame - kf.index, sym.length), depth + 1, tint);
        ctx.restore();
      }
    }
  }
}

// A playing flixel-animate animation: a timeline and the list of its frames to step through.
class AnimTrack {
  constructor(name, tl, frames, frameRate) { this.name = name; this.tl = tl; this.frames = frames; this.frameRate = frameRate; }
  get numFrames() { return this.frames.length; }
}

const sheetTints = new WeakMap();
function tintedSheet(img, color) {
  let per = sheetTints.get(img);
  if (!per) { per = new Map(); sheetTints.set(img, per); }
  let c = per.get(color);
  if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = cssColor(color); x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
  per.set(color, c);
  return c;
}
// graphics/AtlasSprite.hx on top of FlxAnimate. `atlas` is an AtlasData (preloaded).
export class AtlasSprite extends FlxSprite {
  constructor(x = 0, y = 0, atlas = null) {
    super(x, y);
    this.animInfoMap = new Map();
    this.curAnim = null; this.finishedAnim = true; this.isLooping = false;
    this.frameCallback = null; this.animationEndCallback = null;
    this.useRenderTexture = false;
    this._applyStageMatrix = false;
    this.tracks = new Map();
    this.cur = null;          // {track, frame (index into track.frames), t, paused, reversed, finished}
    this.didAnimFinishCheck = false;
    const self = this;
    // flixel-animate controller surface used by scripts (anim.curAnim.curFrame, anim.pause()...)
    this.anim = {
      get curAnim() { const c = self.cur; return c ? { get name() { return c.track.name; }, get curFrame() { return c.track.frames[c.frame]; }, set curFrame(v) { self._seek(v); }, get frameRate() { return c.track.frameRate; }, get reversed() { return c.reversed; }, get finished() { return c.finished; }, get numFrames() { return c.track.frames.length; } } : null; },
      pause() { if (self.cur) self.cur.paused = true; }, resume() { if (self.cur) self.cur.paused = false; },
      play(name, force, rev, frame) { self._trackPlay(name, rev, frame); },
      getByName(n) { return self.tracks.get(n) || null; },
      exists(n) { return self.tracks.has(n); },
      findFrameLabelIndices(label) { return self.atlas ? self.atlas.labelFrames(label) : []; },
      get frameIndex() { return self.cur ? self.cur.track.frames[self.cur.frame] : 0; },
      get finished() { return self.cur ? self.cur.finished : true; },
    };
    if (atlas) this.loadAtlas(atlas);
  }
  loadAtlas(atlas) {
    if (Array.isArray(atlas)) atlas = atlas[0]; // shortcut: multiAtlas uses the first atlas only
    if (!atlas || !atlas.main) { console.warn('[fps] atlas not loaded'); return; }
    this.atlas = atlas;
    this.tracks.set('_timeline_', new AnimTrack('_timeline_', atlas.main, [...Array(atlas.main.length).keys()], 24));
    this._resetSize();
  }
  get applyStageMatrix() { return this._applyStageMatrix; }
  set applyStageMatrix(v) { this._applyStageMatrix = !!v; if (this.atlas) this._resetSize(); }
  _resetSize() {
    const b = this.atlas.bounds;
    let w = b.width, h = b.height;
    if (this._applyStageMatrix) { w *= this.atlas.stageMatrix[0]; h *= this.atlas.stageMatrix[3]; }
    this.frame = { solid: false, fw: w, fh: h, offX: 0, offY: 0, atlas: true };
    this.frameWidth = w; this.frameHeight = h;
    this.width = Math.abs(this.scale.x) * w; this.height = Math.abs(this.scale.y) * h;
    this.centerOrigin();
  }
  // ---------------------------------------------------------------- adding animations
  _add(name, startFrame, length, framerate, looped, loopFrame, trackName = '_timeline_') {
    if (looped && loopFrame == null) loopFrame = 0;
    else if (looped && loopFrame < 0) loopFrame = length + loopFrame;
    this.animInfoMap.set(name, { startFrame, length, framerate, looped: !!looped, loopFrame, animationName: trackName });
  }
  addAnimationByLabel(name, label, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    const f = this.atlas.labelFrames(label);
    if (!f.length) return;
    this._add(name, f[0], f.length, framerate, looped, loopFrame);
  }
  addAnimationByFrame(name, frame, length, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    this._add(name, frame, length ?? this.atlas.main.length, framerate, looped, loopFrame);
  }
  addAnimationStartingAtLabel(name, label, length, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    const f = this.atlas.labelFrames(label);
    if (!f.length) return;
    this._add(name, f[0], length ?? this.atlas.main.length, framerate, looped, loopFrame);
  }
  addAnimationOffsetFromLabel(name, label, offset, length, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    const f = this.atlas.labelFrames(label);
    if (!f.length) return;
    this._add(name, f[0] + offset, length ?? this.atlas.main.length, framerate, looped, loopFrame);
  }
  addFullAnimation(name, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    this._add(name, 0, this.atlas.main.length, framerate, looped, loopFrame);
  }
  addAnimationBySymbol(name, symbol, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas) return;
    const tn = '_symbol_' + symbol;
    if (!this.tracks.has(tn)) {
      const tl = this.atlas.symbols.get(symbol); if (!tl) return;
      this.tracks.set(tn, new AnimTrack(tn, tl, [...Array(tl.length).keys()], framerate));
    }
    this._add(name, 0, this.tracks.get(tn).frames.length, framerate, looped, loopFrame, tn);
  }
  addAnimationFromLabelIndices(name, label, indices, framerate = 24, looped = false, loopFrame = null) {
    if (!this.atlas || !indices || !indices.length) return;
    const base = this.atlas.labelFrames(label);
    const tn = '_frames_' + label + '_' + indices.join('_');
    if (!this.tracks.has(tn)) this.tracks.set(tn, new AnimTrack(tn, this.atlas.main, indices.map(i => base[i]).filter(v => v != null), framerate));
    this._add(name, 0, indices.length, framerate, looped, loopFrame, tn);
  }
  // ---------------------------------------------------------------- playback
  playAnim(name, force = true, reverse = false, frameOffset = 0) { this._playAnim(name, force, reverse, frameOffset); }
  _playAnim(name, force = true, reverse = false, frameOffset = 0, partOfLoop = false) {
    const info = this.animInfoMap.get(name);
    if (!info) return;
    if (!force && this.curAnim === name && !this.finishedAnim && this.cur && this.cur.reversed === reverse) return;
    this.didAnimFinishCheck = false;
    this.curAnim = name;
    if (!partOfLoop) { this.finishedAnim = false; this.isLooping = false; }
    if (frameOffset >= info.length) frameOffset = info.length - 1;
    const tr = this.tracks.get(info.animationName);
    if (tr) tr.frameRate = info.framerate;
    this._trackPlay(info.animationName, reverse, info.startFrame + frameOffset);
  }
  _trackPlay(trackName, reverse = false, frame = 0) {
    const tr = this.tracks.get(trackName); if (!tr) return;
    this.cur = { track: tr, frame: Math.max(0, Math.min(frame | 0, tr.frames.length - 1)), t: 0, paused: false, reversed: !!reverse, finished: false };
    this._frameChanged();
  }
  _seek(v) { if (this.cur) { this.cur.frame = Math.max(0, Math.min(v | 0, this.cur.track.frames.length - 1)); this._frameChanged(); } }
  _frameChanged() {
    const c = this.cur; if (!c) return;
    const frame = c.frame; // index in the track = timeline frame for timeline tracks
    const info = this.animInfoMap.get(this.curAnim);
    if (!info) return;
    if (this.frameCallback) this.frameCallback(this.curAnim, frame - info.startFrame, frame);
    if ((frame >= info.startFrame + info.length || frame < info.startFrame) && !this.didAnimFinishCheck) this._endBehavior(info);
  }
  _endBehavior(info) {
    this.didAnimFinishCheck = true;
    const c = this.cur;
    if (c) { c.frame = Math.min(info.startFrame + info.length - 1, c.track.frames.length - 1); c.paused = true; }
    if (info.looped) { this._playAnim(this.curAnim, true, false, info.loopFrame, true); this.isLooping = true; }
    else this.finishedAnim = true;
    if (this.animationEndCallback) this.animationEndCallback(this.curAnim);
  }
  pause() { this.anim.pause(); }
  resume() { this.anim.resume(); }
  get finished() { return this.finishedAnim; }
  update(dt) {
    super.update(dt);
    const c = this.cur;
    if (!c || c.paused || c.finished) return;
    const fps = c.track.frameRate; if (!(fps > 0)) return;
    c.t += dt;
    const fd = 1 / fps;
    while (c.t >= fd && this.cur === c && !c.paused && !c.finished) {
      c.t -= fd;
      const n = c.track.frames.length;
      if (c.reversed ? c.frame <= 0 : c.frame >= n - 1) {
        c.finished = true;
        const info = this.animInfoMap.get(this.curAnim);
        if (info && !this.didAnimFinishCheck) this._endBehavior(info);
        break;
      }
      c.frame += c.reversed ? -1 : 1;
      this._frameChanged();
    }
  }
  // ---------------------------------------------------------------- drawing
  applyTransform(ctx, cam) {
    const sx = this.screenX(cam), sy = this.screenY(cam);
    ctx.translate(sx + this.origin.x, sy + this.origin.y);
    if (this._applyStageMatrix) { const m = this.atlas.stageMatrix; ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); }
    if (this.angle) ctx.rotate(this.angle * Math.PI / 180);
    ctx.scale(this.scale.x, this.scale.y);
    ctx.translate(-this.origin.x, -this.origin.y);
    if (this._applyStageMatrix) { const b = this.atlas.bounds; ctx.translate(b.x, b.y); }
  }
  draw(ctx, cam, pa = 1) {
    if (!this.atlas || !this.cur) return;
    // the frame box is the timeline bounds (pre stage matrix) for flipping
    const b = this.atlas.bounds;
    this.frame.fw = b.width; this.frame.fh = b.height;
    super.draw(ctx, cam, pa);
    if (this._applyStageMatrix) { this.frame.fw = this.frameWidth; this.frame.fh = this.frameHeight; }
  }
  drawFrame(ctx) {
    const c = this.cur, b = this.atlas.bounds;
    ctx.translate(-b.x, -b.y);
    this.atlas.render(ctx, c.track.tl, c.track.frames[c.frame] ?? 0, 0, this.color);
  }
}
