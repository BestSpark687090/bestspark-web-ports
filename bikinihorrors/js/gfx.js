// Flixel-like display objects rendered with Canvas 2D per camera, composited with WebGL.
import { W, H, view, parseColor, cssColor, loadImage, loadText, loadJSON } from './util.js';
import { shadeFrame, drawShaded, setupQuad, makeTexture, textureCache } from './shader.js';

// ================================================================ frames / atlases
export class Frame {
  constructor(img, name, x, y, w, h, fx = 0, fy = 0, fw = null, fh = null, rotated = false) {
    this.img = img; this.name = name;
    this.x = x; this.y = y; this.w = w; this.h = h;     // region in the atlas image
    this.rotated = rotated;
    const dw = rotated ? h : w, dh = rotated ? w : h;   // displayed (unrotated) size
    this.offX = -fx; this.offY = -fy;                    // where the region sits in the source box
    this.fw = fw ?? dw; this.fh = fh ?? dh;              // source size (untrimmed)
    this.dw = dw; this.dh = dh;
  }
}

// Tolerant Sparrow parser: mod atlases often contain invalid XML (e.g. a bare "&" in names),
// which a strict DOMParser rejects part-way through. Flixel accepts them, so we do too.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = v => v.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);
function subTextures(xml) {
  const out = [];
  for (const m of xml.matchAll(/<SubTexture\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[3] ?? a[4]);
    if (attrs.name != null) out.push(attrs);
  }
  return out;
}
export function parseSparrow(img, xml) {
  const out = [];
  for (const attrs of subTextures(xml)) {
    const a = n => attrs[n] ?? null;
    const num = n => a(n) != null ? parseFloat(a(n)) : null;
    const rotated = a('rotated') === 'true';
    const trimmed = a('frameX') != null;
    let fw = trimmed ? num('frameWidth') : null, fh = trimmed ? num('frameHeight') : null;
    // Some atlases have frameWidth 0 – treat as untrimmed
    if (trimmed && (!fw || !fh)) { fw = null; fh = null; }
    out.push(new Frame(img, a('name'), num('x'), num('y'), num('width'), num('height'),
      trimmed && fw ? num('frameX') : 0, trimmed && fh ? num('frameY') : 0, fw, fh, rotated));
  }
  if (!img.lazy) for (const f of out) source(f); // cut huge sheets now, while loading, not mid-song
  return out;
}

export function gridFrames(img, fw, fh) {
  const out = [];
  const cols = Math.max(1, Math.floor(img.width / fw)), rows = Math.max(1, Math.floor(img.height / fh));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    out.push(new Frame(img, String(out.length), c * fw, r * fh, fw, fh));
  return out;
}

export async function loadSparrow(imgUrl, xmlUrl) {
  const [img, xml] = await Promise.all([loadImage(imgUrl), loadText(xmlUrl)]);
  return parseSparrow(img, xml);
}

function trailingNumber(name, prefixLen) {
  const m = /(\d+)\D*$/.exec(name.slice(prefixLen));
  return m ? parseInt(m[1], 10) : null;
}

// ================================================================ animation controller
export class AnimCtl {
  constructor(spr) { this.spr = spr; this.anims = {}; this.cur = null; this.paused = false; this.onFinish = null; }
  _frames() { return this.spr.frames || []; }
  add(name, frames, fps = 24, loop = true, flipX = false, flipY = false) {
    if (!frames.length) return false;
    this.anims[name] = { name, frames, fps, loop, flipX, flipY };
    return true;
  }
  framesByPrefix(prefix, pool = this._frames()) {
    const list = [];
    pool.forEach((f, i) => { if (f.name.startsWith(prefix)) list.push(f); });
    // Flixel sorts prefix animations by the number following the prefix (stable)
    const keyed = list.map((f, i) => ({ f, i, n: trailingNumber(f.name, prefix.length) }));
    if (keyed.every(k => k.n != null)) keyed.sort((a, b) => a.n - b.n || a.i - b.i);
    return keyed.map(k => k.f);
  }
  addByPrefix(name, prefix, fps = 24, loop = true, flipX = false, flipY = false, pool) {
    return this.add(name, this.framesByPrefix(prefix, pool), fps, loop, flipX, flipY);
  }
  addByIndices(name, prefix, indices, postfix = '', fps = 24, loop = true, pool) {
    const cand = (pool || this._frames()).filter(f => f.name.startsWith(prefix) && f.name.endsWith(postfix));
    const byNum = new Map();
    for (const f of cand) {
      const n = parseInt(f.name.slice(prefix.length, f.name.length - postfix.length), 10);
      if (!isNaN(n) && !byNum.has(n)) byNum.set(n, f);
    }
    const sorted = this.framesByPrefix(prefix, cand);
    const frames = [];
    for (const i of indices) {
      const f = byNum.get(i) ?? sorted[i];
      if (f) frames.push(f);
    }
    return this.add(name, frames, fps, loop);
  }
  addByFrameIndices(name, idx, fps = 24, loop = true) {
    const all = this._frames();
    return this.add(name, idx.map(i => all[i]).filter(Boolean), fps, loop);
  }
  exists(name) { return !!this.anims[name]; }
  get name() { return this.cur ? this.cur.name : null; }
  get curAnim() { return this.cur ? { name: this.cur.name, finished: this.cur.finished, curFrame: this.cur.frame, numFrames: this.cur.def.frames.length } : null; }
  get finished() { return this.cur ? this.cur.finished : true; }
  get curFrame() { return this.cur ? this.cur.frame : 0; }
  set curFrame(v) { if (this.cur) { this.cur.frame = Math.max(0, Math.min(v, this.cur.def.frames.length - 1)); this._apply(); } }
  get frameName() { const f = this.spr.frame; return f && f.name ? f.name : ''; }
  get frameIndex() { return this.cur ? this.cur.frame : 0; }
  get numFrames() { return this.cur ? this.cur.def.frames.length : 0; }
  play(name, force = false, reversed = false, startFrame = 0) {
    const def = this.anims[name];
    if (!def) return false;
    if (!force && this.cur && this.cur.name === name && !this.cur.finished) { this.paused = false; return true; }
    const n = def.frames.length;
    this.cur = { name, def, frame: reversed ? Math.max(0, n - 1 - startFrame) : Math.min(startFrame, n - 1), t: 0, finished: false, reversed };
    this.paused = false;
    // Flixel: fps 0 finishes at once; a looping animation never finishes, even with one frame
    if (def.fps <= 0 || n <= 1) this.cur.finished = def.fps <= 0 || !def.loop;
    this._apply();
    return true;
  }
  stop() { if (this.cur) this.cur.finished = true; }
  _apply() {
    const c = this.cur; if (!c) return;
    const f = c.def.frames[c.frame];
    if (f) this.spr.setFrame(f);
    this.spr.animFlipX = c.def.flipX; this.spr.animFlipY = c.def.flipY;
  }
  update(dt) {
    const c = this.cur;
    if (!c || this.paused || c.finished) return;
    const fps = c.def.fps; if (fps <= 0) return;
    const fd = 1 / fps;
    c.t += dt;
    const n = c.def.frames.length;
    let changed = false;
    while (c.t >= fd && !c.finished) {
      c.t -= fd;
      if (c.reversed) {
        if (c.frame > 0) c.frame--; else if (c.def.loop) c.frame = n - 1; else c.finished = true;
      } else {
        if (c.frame < n - 1) c.frame++; else if (c.def.loop) c.frame = 0; else c.finished = true;
      }
      changed = true;
    }
    if (changed) this._apply();
    if (c.finished && this.onFinish) this.onFinish(c.name);
  }
}

// ================================================================ FlxPoint-like
export class Point {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  set(x = 0, y = 0) { this.x = x; this.y = y; return this; }
  add(x = 0, y = 0) { this.x += x; this.y += y; return this; }
  subtract(x = 0, y = 0) { this.x -= x; this.y -= y; return this; }
  scale(k) { this.x *= k; this.y *= k; return this; }
  copyFrom(p) { this.x = p.x; this.y = p.y; return this; }
  copyTo(p) { p.x = this.x; p.y = this.y; return p; }
  addPoint(p) { this.x += p.x; this.y += p.y; return this; }
  subtractPoint(p) { this.x -= p.x; this.y -= p.y; return this; }
  clone() { return new Point(this.x, this.y); }
  put() { } putWeak() { } destroy() { }
  toString() { return `(x: ${this.x} | y: ${this.y})`; }
  static get(x = 0, y = 0) { return new Point(x, y); }
  static weak(x = 0, y = 0) { return new Point(x, y); }
}
// Assigning a plain {x, y} keeps the Point (scripts call .set() on these)
function pointProp(cls, name) {
  const k = '_' + name;
  Object.defineProperty(cls.prototype, name, {
    get() { return this[k]; },
    set(v) { if (!this[k]) this[k] = new Point(); if (v) { this[k].x = v.x ?? 0; this[k].y = v.y ?? 0; } },
    configurable: true,
  });
}

// ================================================================ base object
let _uid = 0;
export class Basic {
  constructor() {
    this.uid = ++_uid;
    this.visible = true; this.exists = true; this.active = true;
    this.cameras = null;    // null = inherit from parent / default camera
    this.zIndex = 0;
  }
  get camera() { return this.cameras ? this.cameras[0] : null; }
  set camera(c) { this.cameras = c ? [c] : null; }
  update(dt) { }
  draw(ctx, cam, alpha) { }
  destroy() { this.exists = false; }
}

// ================================================================ sprite
const tintCanvas = document.createElement('canvas');
const tintCtx = tintCanvas.getContext('2d');

export class Sprite extends Basic {
  constructor(x = 0, y = 0) {
    super();
    this.x = x; this.y = y;
    this._scale = new Point(1, 1); this._offset = new Point(); this._origin = new Point(); this._scrollFactor = new Point(1, 1);
    this.angle = 0; this.alpha = 1;
    this.flipX = false; this.flipY = false; this.animFlipX = false; this.animFlipY = false;
    this.color = 0xFFFFFF; this.antialiasing = true;
    this.blend = null; this.whiteAdd = 0;
    this._frames = null; this.frame = null;
    this.frameWidth = 0; this.frameHeight = 0; this.width = 0; this.height = 0;
    this.animation = new AnimCtl(this);
    this.solid = null;   // {color} for makeGraphic
    this.clipRect = null;
  }
  get frames() { return this._frames; }
  set frames(v) { this.setFrames(v); }
  get color() { return this._color; }
  set color(v) { this._color = (v ?? 0xFFFFFF) & 0xFFFFFF; }
  setFrames(frames) {
    if (frames && !Array.isArray(frames) && frames.frames) frames = frames.frames;
    this._frames = frames;
    this.frame = null;
    if (frames && frames.length) this.setFrame(frames[0]);
    this.width = this.frameWidth; this.height = this.frameHeight;
    this.centerOrigin();
    return this;
  }
  setFrame(f) {
    this.frame = f;
    this.frameWidth = f.fw; this.frameHeight = f.fh;
  }
  loadGraphic(img, animated = false, fw = 0, fh = 0) {
    if (!img) return this;
    this.solid = null;
    if (animated) this.setFrames(gridFrames(img, fw || img.height, fh || img.height));
    else this.setFrames([new Frame(img, 'main', 0, 0, img.width, img.height)]);
    this.updateHitboxSize();
    return this;
  }
  makeGraphic(w, h, color = 0xFFFFFF) {
    this.solid = { color: parseColor(color) };
    this._frames = null;
    this.frame = { solid: true, fw: w, fh: h, offX: 0, offY: 0, dw: w, dh: h };
    this.frameWidth = w; this.frameHeight = h; this.width = w; this.height = h;
    this.centerOrigin();
    return this;
  }
  updateHitboxSize() { this.width = Math.abs(this.scale.x) * this.frameWidth; this.height = Math.abs(this.scale.y) * this.frameHeight; }
  updateHitbox() {
    this.updateHitboxSize();
    this.offset.x = -0.5 * (this.width - this.frameWidth);
    this.offset.y = -0.5 * (this.height - this.frameHeight);
    this.centerOrigin();
  }
  centerOffsets(adjust = false) {
    this.offset.x = (this.frameWidth - this.width) * 0.5;
    this.offset.y = (this.frameHeight - this.height) * 0.5;
  }
  centerOrigin() { this.origin.x = this.frameWidth * 0.5; this.origin.y = this.frameHeight * 0.5; }
  setGraphicSize(w = 0, h = 0) {
    if (w <= 0 && h <= 0) return;
    const nx = w / this.frameWidth, ny = h / this.frameHeight;
    this.scale.x = w > 0 ? nx : ny; this.scale.y = h > 0 ? ny : nx;
  }
  screenCenter(axes = 'xy') {
    axes = String(axes).toLowerCase();
    if (axes.includes('x')) this.x = (W - this.width) / 2;
    if (axes.includes('y')) this.y = (H - this.height) / 2;
    return this;
  }
  getMidpoint() { return { x: this.x + this.width * 0.5, y: this.y + this.height * 0.5 }; }
  getGraphicMidpoint() { return { x: this.x + this.frameWidth * 0.5, y: this.y + this.frameHeight * 0.5 }; }
  setPosition(x = 0, y = 0) { this.x = x; this.y = y; }
  update(dt) {
    this.animation.update(dt);
    if (this.shaderFx) this.shaderFx.time += dt;
    // Flixel motion (velocity/acceleration/angularVelocity), only once a script uses it
    const v = this._velocity, a = this._acceleration;
    if (v) {
      if (a) { v.x += a.x * dt * 0.5; v.y += a.y * dt * 0.5; }
      this.x += v.x * dt; this.y += v.y * dt;
      if (a) { v.x += a.x * dt * 0.5; v.y += a.y * dt * 0.5; }
    }
    if (this.angularVelocity) this.angle += this.angularVelocity * dt;
  }
  get velocity() { return this._velocity || (this._velocity = new Point()); }
  set velocity(p) { this.velocity.copyFrom(p); }
  get acceleration() { if (!this._velocity) this._velocity = new Point(); return this._acceleration || (this._acceleration = new Point()); }
  set acceleration(p) { this.acceleration.copyFrom(p); }

  // screen position before camera zoom (Flixel getScreenPosition - offset)
  screenX(cam) { return this.x - cam.scroll.x * this.scrollFactor.x - this.offset.x; }
  screenY(cam) {
    const y = this.y - cam.scroll.y * this.scrollFactor.y;
    // Codename HudCamera: positions are mirrored, pictures are not
    return (cam.downscroll && !(cam.noFlip && cam.noFlip.includes(this)) ? cam.height - y - this.height : y) - this.offset.y;
  }

  applyTransform(ctx, cam) {
    const sx = this.screenX(cam), sy = this.screenY(cam);
    ctx.translate(sx + this.origin.x, sy + this.origin.y);
    if (this.angle) ctx.rotate(this.angle * Math.PI / 180);
    ctx.scale(this.scale.x, this.scale.y);
    ctx.translate(-this.origin.x, -this.origin.y);
  }

  draw(ctx, cam, pa = 1) {
    const f = this.frame;
    const a = this.alpha * pa;
    if (!f || !this.visible || a <= 0 || this.scale.x === 0 || this.scale.y === 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    // Flash "subtract" (dst - src): invert the camera, add, invert back. Only possible on an opaque camera.
    const subtract = this.blend === 'subtract' && cam.bgColor;
    if (subtract) { invert(ctx); ctx.globalCompositeOperation = 'lighter'; }
    else if (this.blend) ctx.globalCompositeOperation = this.blend === 'subtract' ? 'difference' : this.blend;
    ctx.imageSmoothingEnabled = this.antialiasing;
    this.applyTransform(ctx, cam);
    const fx = this.flipX !== this.animFlipX, fy = this.flipY !== this.animFlipY;
    if (fx) { ctx.translate(f.fw, 0); ctx.scale(-1, 1); }
    if (fy) { ctx.translate(0, f.fh); ctx.scale(1, -1); }
    if (this.clipRect) { const r = this.clipRect; ctx.beginPath(); ctx.rect(r.x, r.y, r.w ?? r.width, r.h ?? r.height); ctx.clip(); }
    this.drawFrame(ctx, f);
    ctx.restore();
    if (subtract) { ctx.save(); invert(ctx); ctx.restore(); }
  }

  drawFrame(ctx, f) {
    const color = this._color;
    if (this.shader && f && (f.solid || f.img) && !f.rotated) {
      const c = shadeFrame(f, this.shader, f.solid || f.img.lazy ? null : source(f, SHADE_CUT), this.antialiasing, f.solid ? cssColor(color === 0xFFFFFF ? this.solid.color : mulColor(this.solid.color, color)) : null, color);
      if (c) { ctx.drawImage(c[0], c[1], c[2], c[3], c[4], f.offX, f.offY, f.solid ? f.fw : f.w, f.solid ? f.fh : f.h); return; }
    }
    if (this.shaderFx && !f.solid && !f.rotated) {
      const c = fxRender(f, this.shaderFx);
      if (c) { ctx.drawImage(c, 0, 0, f.w, f.h, f.offX, f.offY, f.w, f.h); return; }
    }
    if (f.solid) {
      ctx.fillStyle = cssColor(color === 0xFFFFFF ? this.solid.color : mulColor(this.solid.color, color), this.fillAlpha ?? 1);
      ctx.fillRect(0, 0, f.fw, f.fh);
      return;
    }
    if (color !== 0xFFFFFF || this.whiteAdd > 0) {
      const c = tinted(f, color, this.whiteAdd);
      if (c) ctx.drawImage(c, f.offX, f.offY);
      return;
    }
    drawRegion(ctx, f);
  }
}

for (const n of ['scale', 'offset', 'origin', 'scrollFactor']) pointProp(Sprite, n);

// Per-sprite fragment shaders: the frame is drawn through a small shared WebGL canvas,
// then copied onto the camera's 2D canvas. Sprite.shaderFx = { name, time, uniforms }.
// Shader bodies get `uv` (0..1 across the frame) and return the uv to sample.
export const FX_SHADERS = {
  // Dave & Bambi GlitchEffect (Psych forks' addGlitchEffect): wavy UV distortion
  glitch: `uniform float uSpeed; uniform float uFrequency; uniform float uWaveAmplitude;
    vec2 fx(vec2 pt) {
      float ox = sin(pt.y * uFrequency + uTime * uSpeed) * (uWaveAmplitude / pt.x * pt.y);
      float oy = sin(pt.x * uFrequency - uTime * uSpeed) * (uWaveAmplitude / pt.y * pt.x);
      return vec2(pt.x + ox, pt.y + oy);
    }`,
};
let fxGL = null;
function fxRender(f, fx) {
  if (!fxGL) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) { fxGL = { broken: true }; return null; }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    fxGL = { canvas, gl, progs: {}, tex: new WeakMap() };
  }
  if (fxGL.broken) return null;
  const { gl, canvas } = fxGL;
  let pr = fxGL.progs[fx.name];
  if (!pr) {
    const body = FX_SHADERS[fx.name]; if (!body) return null;
    const mk = (t, src) => { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a.x * 2.0 - 1.0, 1.0 - a.y * 2.0, 0.0, 1.0); }'));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 v; uniform sampler2D tex; uniform vec4 uRect; uniform float uTime;
      ${body}
      void main(){ vec2 uv = clamp(fx(v), 0.0, 1.0); gl_FragColor = texture2D(tex, uRect.xy + uv * uRect.zw); }`));
    gl.linkProgram(p);
    pr = fxGL.progs[fx.name] = { p, loc: {} };
  }
  if (canvas.width !== f.w || canvas.height !== f.h) { canvas.width = f.w; canvas.height = f.h; }
  gl.viewport(0, 0, f.w, f.h);
  gl.useProgram(pr.p);
  const U = n => pr.loc[n] ?? (pr.loc[n] = gl.getUniformLocation(pr.p, n));
  let t = fxGL.tex.get(f.img);
  if (!t) {
    t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.img);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    fxGL.tex.set(f.img, t);
  } else gl.bindTexture(gl.TEXTURE_2D, t);
  const W = f.img.width, Hh = f.img.height;
  gl.uniform4f(U('uRect'), f.x / W, f.y / Hh, f.w / W, f.h / Hh);
  gl.uniform1f(U('uTime'), fx.time);
  for (const k in fx.uniforms) gl.uniform1f(U(k), fx.uniforms[k]);
  const a = gl.getAttribLocation(pr.p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return canvas;
}

function invert(ctx) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
}
function mulColor(a, b) {
  const r = ((a >> 16) & 255) * ((b >> 16) & 255) / 255, g = ((a >> 8) & 255) * ((b >> 8) & 255) / 255, bl = (a & 255) * (b & 255) / 255;
  return (r << 16) | (g << 8) | bl;
}

// Mods ship 8192x8192 sheets (268 MB decoded each). Drawn straight from the sheet, a few of them overflow
// Chrome's GPU image cache and it re-decodes a whole sheet mid-frame (300+ ms stalls). So frames of huge
// sheets are copied once into their own small canvas, keyed by sheet + rect (callers spread frame objects).
const HUGE = 4096 * 4096 + 1, SHADE_CUT = 8e6; // shaders upload what they read, so they get cut frames sooner
const slices = new WeakMap();
// Codename ports load pictures while playing: a `lazy` image knows its logical size at once, its pixels (`bmp`,
// possibly stored smaller than the logical size) arrive later.
export const pixels = im => { if (!im || !im.lazy) return im; if (!im.bmp) im.load(); return im.bmp; };
function source(f, limit = HUGE) {
  const im = pixels(f.img);
  if (!im || im.width * im.height < limit || f.w <= 0 || f.h <= 0) return null;
  let per = slices.get(im);
  if (!per) { per = new Map(); slices.set(im, per); }
  const k = f.x + ',' + f.y + ',' + f.w + ',' + f.h, s = im.width / f.img.width;
  let c = per.get(k);
  if (!c) {
    // CPU canvas: copying out of a GPU canvas would upload the whole sheet again
    c = document.createElement('canvas'); c.width = Math.ceil(f.w * s); c.height = Math.ceil(f.h * s);
    c.getContext('2d', { willReadFrequently: true }).drawImage(im, f.x * s, f.y * s, f.w * s, f.h * s, 0, 0, f.w * s, f.h * s);
    per.set(k, c);
  }
  return c;
}
// drawRegion through a runtime shader; false if it can't be
export function shadedRegion(ctx, f, shader) {
  if (f.rotated) return false;
  const c = shadeFrame(f, shader, f.img.lazy ? null : source(f, SHADE_CUT), true); if (!c) return false;
  ctx.drawImage(c[0], c[1], c[2], c[3], c[4], f.offX, f.offY, f.w, f.h); return true;
}
export function drawRegion(ctx, f) {
  const c = source(f);
  const px = pixels(f.img); if (!px) return;
  const s = px.width / f.img.width, w = f.w * s, h = f.h * s, [im, sx, sy] = c ? [c, 0, 0] : [px, f.x * s, f.y * s];
  if (f.rotated) {
    ctx.save();
    ctx.translate(f.offX, f.offY + f.w);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(im, sx, sy, w, h, 0, 0, f.w, f.h);
    ctx.restore();
  } else if (f.w > 0 && f.h > 0) {
    ctx.drawImage(im, sx, sy, w, h, f.offX, f.offY, f.w, f.h);
  }
}

// Produces a canvas with the frame tinted (multiply) and optionally brightened toward white.
const tintCache = new WeakMap();
function tinted(f, color, white) {
  if (!pixels(f.img)) return null;
  let per = tintCache.get(f);
  if (!per) { per = new Map(); tintCache.set(f, per); }
  const key = color + ':' + Math.round(white * 64);
  let c = per.get(key);
  if (c) return c;
  if (per.size > 8) per.clear();
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(f.dw)); c.height = Math.max(1, Math.ceil(f.dh));
  const x = c.getContext('2d');
  const tmp = { ...f, offX: 0, offY: 0 };
  drawRegion(x, tmp);
  if (color !== 0xFFFFFF) {
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = cssColor(color);
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    drawRegion(x, tmp);
  }
  if (white > 0) {
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgba(255,255,255,${Math.min(1, white)})`;
    x.fillRect(0, 0, c.width, c.height);
  }
  per.set(key, c);
  return c;
}

// ================================================================ group (FlxSpriteGroup-ish)
export class Group extends Basic {
  constructor(x = 0, y = 0) { super(); this.members = []; this._x = x; this._y = y; this.alpha = 1; this._scrollFactor = new Point(1, 1); }
  get x() { return this._x; } set x(v) { const d = v - this._x; this._x = v; for (const m of this.members) if (m && 'x' in m) m.x += d; }
  get y() { return this._y; } set y(v) { const d = v - this._y; this._y = v; for (const m of this.members) if (m && 'y' in m) m.y += d; }
  add(o) { if (o && !this.members.includes(o)) this.members.push(o); return o; }
  insert(i, o) { if (!o) return o; this.remove(o); i = Math.max(0, Math.min(Math.floor(i), this.members.length)); this.members.splice(i, 0, o); return o; }
  remove(o) { const i = this.members.indexOf(o); if (i >= 0) this.members.splice(i, 1); return o; }
  indexOf(o) { return this.members.indexOf(o); }
  get length() { return this.members.length; }
  forEach(fn) { this.members.forEach(fn); }
  update(dt) { for (const m of this.members.slice()) if (m && m.exists && m.active) m.update(dt); }
  sortByZ() { this.members.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)); }
}
pointProp(Group, 'scrollFactor');

// ================================================================ text (FlxText-ish)
const measureCanvas = document.createElement('canvas').getContext('2d');
export class Text extends Sprite {
  constructor(x = 0, y = 0, fieldWidth = 0, text = '', size = 8) {
    super(x, y);
    this._text = String(text ?? ''); this.size = size; this.font = 'sans-serif';
    this.fieldWidth = fieldWidth; this.alignment = 'left';
    this.color = 0xFFFFFF; this.borderStyle = 'none'; this.borderColor = 0x000000; this.borderSize = 1;
    this.antialiasing = true;
    this.frame = { solid: false, fw: 1, fh: 1, offX: 0, offY: 0 };
    this._layout();
  }
  get letterSpacing() { return this._letterSpacing || 0; }
  set letterSpacing(v) { this._letterSpacing = +v || 0; this._layout(); }
  get text() { return this._text; }
  set text(v) { this._text = String(v ?? ''); this._layout(); }
  setFormat(font, size, color, align, borderStyle, borderColor) {
    if (font) this.font = font; if (size) this.size = size; if (color != null) this.color = parseColor(color);
    if (align) this.alignment = String(align).toLowerCase(); if (borderStyle) this.borderStyle = borderStyle;
    if (borderColor != null) this.borderColor = parseColor(borderColor);
    this._layout(); return this;
  }
  _font() { return `${this.size}px ${this.font}, sans-serif`; }
  _layout() {
    measureCanvas.font = this._font(); measureCanvas.letterSpacing = (this._letterSpacing || 0) + 'px';
    const raw = this._text.replace(/\r/g, '').split('\n');
    const lines = [];
    const maxW = this.fieldWidth > 0 ? this.fieldWidth - 4 : Infinity;
    for (const ln of raw) {
      if (measureCanvas.measureText(ln).width <= maxW) { lines.push(ln); continue; }
      let cur = '';
      for (const word of ln.split(' ')) {
        const t = cur ? cur + ' ' + word : word;
        if (measureCanvas.measureText(t).width > maxW && cur) { lines.push(cur); cur = word; } else cur = t;
      }
      lines.push(cur);
    }
    this.lines = lines;
    const tw = Math.max(0, ...lines.map(l => measureCanvas.measureText(l).width));
    this.lineHeight = Math.round(this.size * 1.17);
    this.frameWidth = this.fieldWidth > 0 ? this.fieldWidth : Math.ceil(tw) + 4;
    this.frameHeight = lines.length * this.lineHeight + 4;
    this.frame.fw = this.frameWidth; this.frame.fh = this.frameHeight;
    this.width = this.frameWidth * Math.abs(this.scale.x); this.height = this.frameHeight * Math.abs(this.scale.y);
    this.centerOrigin();
  }
  updateHitbox() { this._layout(); super.updateHitbox(); }
  drawFrame(ctx) {
    if (!this._text) return;
    ctx.font = this._font(); ctx.letterSpacing = (this._letterSpacing || 0) + 'px';
    ctx.textBaseline = 'top';
    const bs = this.borderStyle;
    this.lines.forEach((ln, i) => {
      const w = ctx.measureText(ln).width;
      let x = 2;
      if (this.alignment === 'center') x = (this.frameWidth - w) / 2;
      else if (this.alignment === 'right') x = this.frameWidth - w - 2;
      const y = 2 + i * this.lineHeight + this.size * 0.06;
      if (bs && bs !== 'none' && this.borderSize > 0) {
        ctx.fillStyle = cssColor(this.borderColor);
        if (bs === 'shadow') ctx.fillText(ln, x + this.borderSize, y + this.borderSize);
        else {
          ctx.lineJoin = 'round';
          ctx.strokeStyle = cssColor(this.borderColor);
          ctx.lineWidth = this.borderSize * 2;
          ctx.strokeText(ln, x, y);
        }
      }
      ctx.fillStyle = cssColor(this.color);
      ctx.fillText(ln, x, y);
    });
  }
}

// ================================================================ bar (FlxBar-ish)
export class Bar extends Sprite {
  constructor(x, y, w, h, dir = 'ltr') {
    super(x, y);
    this.barW = w; this.barH = h; this.dir = dir; this.min = 0; this.max = 2; this.value = 1;
    this.emptyColors = [0xFF000000]; this.fillColors = [0xFFFFFFFF];
    this.frame = { solid: false, fw: w, fh: h, offX: 0, offY: 0 };
    this.frameWidth = w; this.frameHeight = h; this.width = w; this.height = h;
    this.centerOrigin();
  }
  createGradientBar(empty, fill) { this.emptyColors = empty; this.fillColors = fill; }
  _grad(ctx, cols) {
    if (cols.length === 1) return cssColor(cols[0] & 0xFFFFFF, ((cols[0] >>> 24) & 255) / 255 || 1);
    const g = ctx.createLinearGradient(0, 0, 0, this.barH);
    cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), cssColor(c & 0xFFFFFF, ((c >>> 24) & 255) / 255 || 1)));
    return g;
  }
  drawFrame(ctx) {
    const pct = Math.max(0, Math.min(1, (this.value - this.min) / (this.max - this.min)));
    ctx.fillStyle = this._grad(ctx, this.emptyColors);
    ctx.fillRect(0, 0, this.barW, this.barH);
    const fw = this.barW * pct;
    ctx.fillStyle = this._grad(ctx, this.fillColors);
    if (this.dir === 'rtl') ctx.fillRect(this.barW - fw, 0, fw, this.barH);
    else ctx.fillRect(0, 0, fw, this.barH);
  }
}

// ================================================================ video sprite
export class VideoSprite extends Sprite {
  constructor(url, x = 0, y = 0, loop = false) {
    super(x, y);
    const v = this.video = document.createElement('video');
    v.src = url; v.preload = 'auto'; v.playsInline = true; v.loop = loop;
    v.crossOrigin = 'anonymous';
    this.playing = false; this.ended = false; this.onEnd = null; this.volume = 1;
    this.frame = { solid: false, fw: 1280, fh: 720, offX: 0, offY: 0 };
    this.frameWidth = 1280; this.frameHeight = 720; this.width = 1280; this.height = 720;
    this.meta = new Promise(res => {
      v.addEventListener('loadedmetadata', () => {
        this.frameWidth = this.frame.fw = v.videoWidth; this.frameHeight = this.frame.fh = v.videoHeight;
        this.updateHitboxSize(); this.centerOrigin(); res();
      }, { once: true });
      v.addEventListener('error', () => res(), { once: true });
    });
    this.ready = this.meta;
    // resolves once enough data is buffered to start playing without a stall (or after 8s)
    this.buffered = new Promise(res => {
      v.addEventListener('canplaythrough', res, { once: true });
      v.addEventListener('error', res, { once: true });
      setTimeout(res, 8000);
    });
    v.addEventListener('ended', () => { this.ended = true; this.playing = false; if (this.onEnd) this.onEnd(); });
    v.load();
  }
  play() { this.playing = true; this.ended = false; this.video.volume = this.volume; const p = this.video.play(); if (p) p.catch(e => console.warn('video', e)); }
  pause() { if (this.playing) this.video.pause(); }
  resume() { if (this.playing && !this.ended) this.video.play().catch(() => { }); }
  stop() { this.playing = false; this.video.pause(); }
  destroy() { super.destroy(); this.stop(); this.video.removeAttribute('src'); this.video.load(); }
  drawFrame(ctx, f) {
    if (!this.playing && !this.ended) return;
    if (this.ended && !this.video.loop) return;
    const v = this.video;
    // While the video is seeking/buffering it has no frame to give; keep showing the last one
    // instead of drawing nothing (which showed up as flicker).
    if (v.readyState >= 2 && !v.seeking) {
      if (!this.last) { this.last = document.createElement('canvas'); this.lastCtx = this.last.getContext('2d'); }
      if (this.last.width !== v.videoWidth) { this.last.width = v.videoWidth || 1; this.last.height = v.videoHeight || 1; }
      if (v.currentTime !== this.lastTime) { this.lastCtx.drawImage(v, 0, 0); this.lastTime = v.currentTime; this.hasLast = true; }
    }
    if (this.hasLast) ctx.drawImage(this.last, 0, 0, this.frameWidth, this.frameHeight);
  }
}

// ================================================================ Adobe Animate texture atlas
export class AnimateAtlas {
  static async load(dirUrlFn) {
    // dirUrlFn(file) -> url or null
    const animUrl = dirUrlFn('Animation.json');
    const anim = await loadJSON(animUrl);
    const sprites = new Map();
    for (let i = 1; i < 10; i++) {
      const ju = dirUrlFn(`spritemap${i}.json`); if (!ju) break;
      const sj = await loadJSON(ju);
      const img = await loadImage(dirUrlFn(`spritemap${i}.png`));
      const list = sj.ATLAS.SPRITES;
      for (const s of list) {
        const sp = s.SPRITE;
        sprites.set(sp.name, { img, x: sp.x, y: sp.y, w: sp.w, h: sp.h, rotated: !!sp.rotated });
      }
    }
    return new AnimateAtlas(anim, sprites);
  }
  constructor(anim, sprites) {
    this.sprites = sprites;
    this.fps = (anim.metadata && (anim.metadata.framerate || anim.metadata.FRT)) || 24;
    this.symbols = new Map();
    const norm = tl => {
      const layers = (tl.LAYERS || tl.L || []).map(l => ({
        name: l.Layer_name || l.LN, type: l.Layer_type || l.LT || '',
        frames: (l.Frames || l.FR || []).map(fr => ({ index: fr.index ?? fr.I, duration: fr.duration ?? fr.DU, elements: fr.elements || fr.E || [] }))
      }));
      let len = 0;
      for (const l of layers) for (const f of l.frames) len = Math.max(len, f.index + f.duration);
      return { layers, length: len };
    };
    const A = anim.ANIMATION || anim.AN;
    this.main = norm(A.TIMELINE || A.TL);
    this.mainName = A.SYMBOL_name || A.SN;
    const dict = anim.SYMBOL_DICTIONARY || anim.SD;
    if (dict) for (const s of (dict.Symbols || dict.S)) this.symbols.set(s.SYMBOL_name || s.SN, norm(s.TIMELINE || s.TL));
    if (this.mainName && !this.symbols.has(this.mainName)) this.symbols.set(this.mainName, this.main);
  }
  static mat(m) {
    if (!m) return [1, 0, 0, 1, 0, 0];
    if (Array.isArray(m)) return [m[0], m[1], m[4], m[5], m[12], m[13]];
    return [m.m00, m.m01, m.m10, m.m11, m.m30, m.m31];
  }
  render(ctx, tl, frame, depth = 0) {
    if (depth > 32) return;
    for (let li = tl.layers.length - 1; li >= 0; li--) {
      const layer = tl.layers[li];
      if (layer.type === 'Clipper') continue;
      let kf = null;
      for (const f of layer.frames) if (frame >= f.index && frame < f.index + f.duration) { kf = f; break; }
      if (!kf) continue;
      for (const el of kf.elements) {
        const sp = el.ATLAS_SPRITE_instance || el.ASI;
        if (sp) {
          const s = this.sprites.get(sp.name || sp.N);
          const im = s && pixels(s.img), k = im ? im.width / s.img.width : 1;
          if (!im) continue;
          const m = AnimateAtlas.mat(sp.Matrix3D || sp.M3D);
          ctx.save();
          ctx.transform(...m);
          if (s.rotated) {
            ctx.translate(0, s.w); ctx.rotate(-Math.PI / 2);
            ctx.drawImage(im, s.x * k, s.y * k, s.w * k, s.h * k, 0, 0, s.w, s.h);
          } else ctx.drawImage(im, s.x * k, s.y * k, s.w * k, s.h * k, 0, 0, s.w, s.h);
          ctx.restore();
          continue;
        }
        const si = el.SYMBOL_Instance || el.SI;
        if (!si) continue;
        const sym = this.symbols.get(si.SYMBOL_name || si.SN);
        if (!sym || !sym.length) continue;
        const local = frame - kf.index;
        const first = si.firstFrame ?? si.FF ?? 0;
        const loop = si.loop ?? si.LP ?? 'loop';
        const type = si.symbolType ?? si.ST ?? 'graphic';
        let f;
        if (type === 'movieclip' || type === 'MC') f = local % sym.length;
        else if (loop === 'singleframe' || loop === 'SF') f = first;
        else if (loop === 'playonce' || loop === 'PO') f = Math.min(first + local, sym.length - 1);
        else f = (first + local) % sym.length;
        const m = AnimateAtlas.mat(si.Matrix3D || si.M3D);
        ctx.save();
        ctx.transform(...m);
        const col = si.color || si.C;
        if (col) {
          const mode = col.mode || col.M;
          if (mode === 'Alpha' || mode === 'CA') ctx.globalAlpha *= (col.alphaMultiplier ?? col.AM ?? 1);
          else if (mode === 'Advanced' || mode === 'AD') ctx.globalAlpha *= (col.alphaMultiplier ?? col.AM ?? 1);
        }
        if (ctx.globalAlpha > 0) this.render(ctx, sym, f, depth + 1);
        ctx.restore();
      }
    }
  }
}

export class AnimateSprite extends Sprite {
  constructor(x = 0, y = 0, atlas = null) {
    super(x, y);
    this.atlas = atlas; this.anims = {}; this.cur = null; this.t = 0; this.frameNum = 0; this.playing = false;
    this.frame = { solid: false, fw: 1, fh: 1, offX: 0, offY: 0 };
    this.onFinish = null;
  }
  addBySymbol(name, symbol, fps, loop = false) {
    const tl = this.atlas.symbols.get(symbol) || (this.atlas.mainName === symbol ? this.atlas.main : null) || this.atlas.main;
    this.anims[name] = { tl, fps: fps || this.atlas.fps, loop };
  }
  playAnim(name) {
    const a = this.anims[name] || Object.values(this.anims)[0];
    if (!a) return;
    this.cur = a; this.t = 0; this.frameNum = 0; this.playing = true;
  }
  get finished() { return !this.playing; }
  stop() { this.playing = false; this.cur = null; }
  update(dt) {
    if (!this.cur || !this.playing) return;
    this.t += dt;
    const fr = Math.floor(this.t * this.cur.fps);
    if (fr >= this.cur.tl.length) {
      if (this.cur.loop) { this.t = 0; this.frameNum = 0; }
      else { this.frameNum = this.cur.tl.length - 1; this.playing = false; if (this.onFinish) this.onFinish(); }
    } else this.frameNum = fr;
  }
  applyTransform(ctx, cam) {
    const sx = this.screenX(cam), sy = this.screenY(cam);
    ctx.translate(sx, sy);
    if (this.angle) ctx.rotate(this.angle * Math.PI / 180);
    ctx.scale(this.scale.x, this.scale.y);
  }
  drawFrame(ctx) {
    if (!this.cur) return;
    this.atlas.render(ctx, this.cur.tl, this.frameNum);
  }
}

// ================================================================ camera
export class Camera {
  constructor(name) {
    this.name = name;
    this.x = 0; this.y = 0; this.width = W; this.height = H;
    this.zoom = 1; this.scroll = { x: 0, y: 0 }; this.alpha = 1; this.visible = true; this.angle = 0;
    this.bgColor = null; // css color or null for transparent
    this.target = null; this.followLerp = 1; this.targetOffset = { x: 0, y: 0 };
    this.filtersEnabled = true; this.shader = null;
    this._shake = null; this._flash = null; this._fade = null;
    this.shakeX = 0; this.shakeY = 0; this.filters = null;
    this.el = document.createElement('canvas');
    this.el.width = view.w; this.el.height = view.h;
    this.ctx = this.el.getContext('2d');
    // OpenFL display objects behind a FlxCamera. Scripts may write canvas.__transform to place the camera themselves.
    const cam = this; this.canvas = { x: 0, y: 0, __transform: new Proxy({ a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 }, { set(t, k, v) { t[k] = v; cam._matrix = t; return true; } }) };
    this.flashSprite = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }; this._flashOffset = { x: 0, y: 0 }; this.initialZoom = 1;
  }
  get scaleX() { return this.zoom; } get scaleY() { return this.zoom; }
  get _fxShakeIntensity() { return this._shake ? this._shake.intensity : 0; } set _fxShakeIntensity(v) { if (this._shake) { if (v) this._shake.intensity = v; else this._shake = null; } }
  get _fxShakeDuration() { return this._shake ? this._shake.duration : 0; } set _fxShakeDuration(v) { if (this._shake) this._shake.duration = v; }
  setFilters(f) { this.filters = f; }
  addShader(s) { this.filters = [...(this.filters || []), s]; }
  removeShader(s) { this.filters = (this.filters || []).filter(x => x !== s); }
  get viewWidth() { return this.width / this.zoom; }
  get viewHeight() { return this.height / this.zoom; }
  get viewX() { return this.scroll.x + (this.width - this.viewWidth) / 2; }
  get viewY() { return this.scroll.y + (this.height - this.viewHeight) / 2; }
  // Flixel 5 names for the visible world rectangle
  get viewMarginX() { return (this.width - this.viewWidth) / 2; }
  get viewMarginY() { return (this.height - this.viewHeight) / 2; }
  get viewMarginLeft() { return this.viewMarginX; } get viewMarginTop() { return this.viewMarginY; }
  get viewMarginRight() { return this.width - this.viewMarginX; } get viewMarginBottom() { return this.height - this.viewMarginY; }
  get viewLeft() { return this.viewX; } get viewTop() { return this.viewY; }
  get viewRight() { return this.viewX + this.viewWidth; } get viewBottom() { return this.viewY + this.viewHeight; }
  follow(target, lerp = 1) { this.target = target; this.followLerp = lerp; }
  snapToTarget() { if (this.target) { this.scroll.x = this.target.x + this.targetOffset.x - W / 2; this.scroll.y = this.target.y + this.targetOffset.y - H / 2; } }
  focusOn(p) { this.scroll.x = p.x - W / 2; this.scroll.y = p.y - H / 2; }
  shake(intensity = 0.05, duration = 0.5, axes = 'xy') { this._shake = { intensity, duration, axes }; }
  flash(color = 0xFFFFFF, duration = 1, force = true) {
    if (!force && this._flash && this._flash.alpha > 0) return;
    this._flash = { color: parseColor(color), duration: Math.max(duration, 0.0001), alpha: 1 };
  }
  fade(color = 0x000000, duration = 1, fadeIn = false) { this._fade = { color: parseColor(color), duration, fadeIn, alpha: fadeIn ? 1 : 0 }; }
  stopFade() { this._fade = null; }
  update(dt) {
    if (this.target) {
      const tx = this.target.x + this.targetOffset.x - W / 2, ty = this.target.y + this.targetOffset.y - H / 2;
      const t = this.followLerp >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, this.followLerp), dt * 60);
      this.scroll.x += (tx - this.scroll.x) * t;
      this.scroll.y += (ty - this.scroll.y) * t;
    }
    this.shakeX = this.shakeY = 0;
    if (this._shake) {
      const s = this._shake;
      s.duration -= dt;
      if (s.duration <= 0) this._shake = null;
      else {
        if (s.axes.includes('x')) this.shakeX = (Math.random() * 2 - 1) * s.intensity * this.width * this.zoom;
        if (s.axes.includes('y')) this.shakeY = (Math.random() * 2 - 1) * s.intensity * this.height * this.zoom;
      }
    }
    if (this._flash) { this._flash.alpha -= dt / this._flash.duration; if (this._flash.alpha <= 0) this._flash = null; }
    if (this._fade) {
      const f = this._fade;
      f.alpha += (f.fadeIn ? -1 : 1) * dt / Math.max(f.duration, 0.0001);
      f.alpha = Math.max(0, Math.min(1, f.alpha));
    }
  }
  begin() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.el.width !== view.w || this.el.height !== view.h) { this.el.width = view.w; this.el.height = view.h; }
    ctx.clearRect(0, 0, view.w, view.h);
    const bg = this.bgColor;
    if (typeof bg === 'number') { const a = ((bg >>> 24) & 255) / 255; if (a > 0) { ctx.fillStyle = cssColor(bg & 0xFFFFFF, a); ctx.fillRect(0, 0, view.w, view.h); } }
    else if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, view.w, view.h); }
    if (this._matrix) { const m = this._matrix; ctx.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty); return ctx; }
    // zoom around the centre, plus shake and angle
    const cw = this.width / 2, ch = this.height / 2;
    ctx.translate(view.ox + this.x + cw + this.shakeX, view.oy + this.y + ch + this.shakeY);
    if (this.angle) ctx.rotate(this.angle * Math.PI / 180);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-cw, -ch);
    return ctx;
  }
  end() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this._flash && this._flash.alpha > 0) { ctx.fillStyle = cssColor(this._flash.color, this._flash.alpha); ctx.fillRect(0, 0, view.w, view.h); }
    if (this._fade && this._fade.alpha > 0) { ctx.fillStyle = cssColor(this._fade.color, this._fade.alpha); ctx.fillRect(0, 0, view.w, view.h); }
  }
}

// ================================================================ renderer
const VS = `attribute vec2 p; uniform float flip; varying vec2 uv; void main(){ uv = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p.x, p.y*flip,0.,1.); }`;
const FS_NORMAL = `precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform float alpha;
void main(){ vec4 c = texture2D(tex, uv); gl_FragColor = c * alpha; }`;
// The mod's "blue" shader: keeps saturation/value, forces hue (hue uniform = 1.3 -> 234 deg).
const FS_BLUE = `precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform float alpha; uniform float hue;
void main(){
  vec4 c = texture2D(tex, uv);
  vec3 col = c.a > 0. ? c.rgb / c.a : vec3(0.);
  float cmax = max(col.r, max(col.g, col.b)); float cmin = min(col.r, min(col.g, col.b));
  float delta = cmax - cmin; float V = cmax; float S = cmax == 0. ? 0. : delta / cmax;
  float H = hue / 2. * 360.;
  float C = V * S; float X = C * (1. - abs(mod(H / 60., 2.) - 1.)); float m = V - C;
  vec3 rgb;
  if (H < 60.) rgb = vec3(C, X, 0.); else if (H < 120.) rgb = vec3(X, C, 0.); else if (H < 180.) rgb = vec3(0., C, X);
  else if (H < 240.) rgb = vec3(0., X, C); else if (H < 300.) rgb = vec3(X, 0., C); else rgb = vec3(C, 0., X);
  gl_FragColor = vec4((rgb + m) * c.a, c.a) * alpha;
}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W; canvas.height = H;
    this.gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: false, antialias: false });
    if (!this.gl) { this.ctx2d = canvas.getContext('2d'); return; }
    const gl = this.gl;
    const mk = (fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      return { p, alpha: gl.getUniformLocation(p, 'alpha'), hue: gl.getUniformLocation(p, 'hue'), flip: gl.getUniformLocation(p, 'flip'), pos: gl.getAttribLocation(p, 'p') };
    };
    this.progs = { normal: mk(FS_NORMAL), blue: mk(FS_BLUE) };
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.quad = setupQuad(gl); this.texFor = textureCache(gl); this.fbos = [];
    this.gameFilters = null; // FlxG.game.setFilters: applied to the finished picture
  }
  fbo(i, div = 1) {
    const gl = this.gl, fw = Math.ceil(view.w / div), fh = Math.ceil(view.h / div); let f = this.fbos[i];
    if (!f) { f = this.fbos[i] = { tex: makeTexture(gl, null), fb: gl.createFramebuffer() }; }
    if (f.w !== fw || f.h !== fh) {
      f.w = fw; f.h = fh; gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, f.w, f.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.tex, 0);
    }
    return f;
  }
  // Runs tex through each shader in turn; returns the texture holding the result.
  filter(tex, shaders) {
    const gl = this.gl; let i = 0;
    gl.disable(gl.BLEND);
    for (const s of shaders) {
      let sh = s;
      if (s.split) { // wide blur: its soft part is drawn at quarter size, then added by a cheap full-size pass
        const lo = this.fbo(3, 4); sh = s.split.join; for (const [k, v] of s.values) { s.split.soft.values.set(k, v); sh.values.set(k, v); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, lo.fb); gl.viewport(0, 0, lo.w, lo.h); drawShaded(gl, this.quad, s.split.soft, tex, view.w, view.h, { flip: -1 });
        gl.viewport(0, 0, view.w, view.h); sh.values.set('soft', { width: lo.w, texture: lo.tex });
      }
      const f = this.fbo(i); gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
      if (drawShaded(gl, this.quad, sh, tex, view.w, view.h, { flip: -1, texFor: this.texFor })) { tex = f.tex; i ^= 1; }
    }
    gl.enable(gl.BLEND);
    return tex;
  }
  // Draws a scene graph through the given cameras. defaultCam = camera for objects with no camera.
  render(root, cameras, defaultCam) {
    for (const cam of cameras) {
      if (!cam.visible || cam.alpha <= 0) continue;
      const ctx = cam.begin();
      this._drawList(root.members, ctx, cam, cam.drawAlpha ?? 1, defaultCam);
      cam.end();
    }
    if (this.gl) {
      const gl = this.gl;
      const cv = this.canvas; if (cv.width !== view.w || cv.height !== view.h) { cv.width = view.w; cv.height = view.h; }
      gl.viewport(0, 0, view.w, view.h);
      const list = f => (f || []).map(x => x && (x.shader || x)).filter(x => x && x.program && !(x.idle && x.idle()));
      const post = list(this.gameFilters), target = post.length ? this.fbo(2).fb : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const cam of cameras) {
        if (!cam.visible || cam.alpha <= 0 || cam.host) continue; // host: already drawn on another camera's canvas
        if (cam.blank && list(cam.filtersEnabled ? cam.filters : []).every(x => x.blankSafe)) continue; // nothing on it: skip the upload
        const pr = (cam.shader === 'blue' && cam.filtersEnabled) ? this.progs.blue : this.progs.normal;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cam.el);
        const fl = cam.filtersEnabled ? list(cam.filters) : [];
        let tex = this.tex;
        if (fl.length) { tex = this.filter(tex, fl); gl.bindFramebuffer(gl.FRAMEBUFFER, target); }
        gl.useProgram(pr.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
        gl.enableVertexAttribArray(pr.pos);
        gl.vertexAttribPointer(pr.pos, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1f(pr.flip, target ? -1 : 1);
        gl.uniform1f(pr.alpha, cam.drawAlpha != null ? 1 : Math.min(1, cam.alpha));
        if (pr.hue) gl.uniform1f(pr.hue, 1.3);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (target) {
        const tex = this.filter(this.fbo(2).tex, post), pr = this.progs.normal;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(pr.p); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
        gl.enableVertexAttribArray(pr.pos); gl.vertexAttribPointer(pr.pos, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1f(pr.flip, 1); gl.uniform1f(pr.alpha, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    } else {
      const c = this.ctx2d;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      for (const cam of cameras) {
        if (!cam.visible || cam.alpha <= 0) continue;
        c.globalAlpha = Math.min(1, cam.alpha);
        c.drawImage(cam.el, 0, 0);
      }
    }
  }
  _drawList(list, ctx, cam, alpha, inherited) {
    for (const o of list) {
      if (!o || !o.exists || !o.visible) continue;
      if (o.drawSelf) { o.drawSelf(this, ctx, cam, alpha, inherited); continue; }
      const c = o.cameras ? o.cameras : null;
      if (o instanceof Group) {
        const ga = alpha * o.alpha;
        if (ga <= 0) continue;
        this._drawList(o.members, ctx, cam, ga, c || inherited);
        continue;
      }
      if (o.multiCam) { o.drawCustom(ctx, cam, alpha, c ? c[0] : inherited); continue; }
      if (c ? c.includes(cam) : inherited === cam || (Array.isArray(inherited) && inherited.includes(cam))) { if (!(o.alpha <= 0)) (cam.host || cam).blank = false; o.draw(ctx, cam, alpha); }
    }
  }
}
