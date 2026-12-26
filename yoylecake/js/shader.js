// Runtime shaders: runs a mod's own Flixel/OpenFL .frag source in WebGL2.
// Sprites are drawn through a small shared canvas (shadeFrame); cameras are filtered by the Renderer (gfx.js).

const HEADER = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 openfl_TextureCoordv;
out vec4 o_frag;
uniform sampler2D bitmap;
uniform vec2 openfl_TextureSize;
uniform vec4 uTexRect;
uniform vec3 uTint;
#define openfl_Alphav 1.0
#define openfl_ColorMultiplierv vec4(1.0)
#define openfl_ColorOffsetv vec4(0.0)
#define openfl_HasColorTransform false
#define hasColorTransform false
#define hasTransform false
vec4 t2D_(sampler2D s, vec2 uv) {
  vec2 p = (uv - uTexRect.xy) * uTexRect.zw;
  if (uTexRect.z != 1.0 && (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0)) return vec4(0.0);
  return texture(s, p);
}
vec4 t2D_(sampler2D s, vec2 uv, float bias) { return t2D_(s, uv); }
vec4 flixel_texture2D(sampler2D s, vec2 uv) { vec4 c = t2D_(s, uv); c.rgb *= uTint; return c; } // sprite.color
vec4 flixel_texture2D(sampler2D s, vec2 uv, float bias) { return flixel_texture2D(s, uv); }
vec4 applyFlixelEffects(vec4 c) { return c; }
#define texture2D t2D_
#define textureCam flixel_texture2D
#define gl_FragColor o_frag
#define varying in
#define getCamPos(v) (v)
#define main userMain_
`;
const VERT = `#version 300 es
in vec2 a; uniform vec4 uRect; uniform float uFlip; out vec2 openfl_TextureCoordv;
void main() { openfl_TextureCoordv = uRect.xy + a * uRect.zw; gl_Position = vec4(a.x * 2.0 - 1.0, (1.0 - a.y * 2.0) * uFlip, 0.0, 1.0); }`;
const TYPE = '(?:float|int|bool|[biu]?vec[234]|mat[234])';
const splitTop = s => { const out = []; let d = 0, cur = ''; for (const c of s) { if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };

// Desktop GLSL allows things GLSL ES does not: globals initialised from uniforms/varyings, and uniform defaults.
// Globals keep their declaration and are assigned at the start of main; defaults are returned separately.
export function translate(src) {
  src = src.replace(/\r/g, '').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, '')).replace(/\/\/[^\n]*/g, '');
  src = src.replace(/^[ \t]*#(version|extension|pragma)\b.*$/gm, '').replace(/^\s*precision\s+\w+\s+\w+\s*;/gm, '');
  // already provided by the header
  src = src.replace(/^\s*(uniform|varying|in|out)\s+[\w ]+\b(bitmap|openfl_\w+|hasTransform|hasColorTransform)\s*;/gm, '');
  let out = '', stmt = '', depth = 0, init = ''; const defaults = {};
  const flush = () => {
    let s = stmt; stmt = '';
    let m = new RegExp(`^(\\s*)uniform\\s+((?:(?:low|medium|high)p\\s+)?${TYPE})\\s+(\\w+)\\s*=([\\s\\S]*);$`).exec(s);
    if (m) { defaults[m[3]] = (m[4].replace(/\w+\s*\(/g, '(').match(/-?\d*\.?\d+|true|false/g) || []).map(v => v === 'true' ? 1 : v === 'false' ? 0 : +v); out += `${m[1]}uniform ${m[2]} ${m[3]};`; return; }
    m = new RegExp(`^(\\s*)(const\\s+)?((?:(?:low|medium|high)p\\s+)?${TYPE})\\s+([\\s\\S]*=[\\s\\S]*);$`).exec(s);
    if (m && !(m[2] && !/openfl_|\biTime\b|iResolution/.test(m[4]))) {
      const names = [];
      for (const d of splitTop(m[4])) { const i = d.indexOf('='); if (i < 0) names.push(d.trim()); else { names.push(d.slice(0, i).trim()); init += `${d.slice(0, i).trim()} = ${d.slice(i + 1).trim()}; `; } }
      out += `${m[1]}${m[3]} ${names.join(', ')};` + '\n'.repeat((m[4].match(/\n/g) || []).length); return;
    }
    out += s;
  };
  for (const line of src.split('\n')) {
    if (!depth && /^\s*#/.test(line)) { out += stmt + line + '\n'; stmt = ''; continue; }
    for (const c of line) { stmt += c; if ('({['.includes(c)) depth++; else if (')}]'.includes(c)) { depth--; if (!depth && c === '}') { out += stmt; stmt = ''; } } else if (c === ';' && !depth) flush(); }
    stmt += '\n';
  }
  out += stmt;
  return { body: out, tail: `\n#undef main\nvoid main() { o_frag = vec4(0.0); ${init}userMain_(); }\n`, defaults };
}

// ---------------------------------------------------------------- compiling
const HEAD_LINES = HEADER.split('\n').length - 1;
const sources = new Map(); // frag source -> translated (and patched) form, shared by both GL contexts
function compile(gl, frag) {
  let t = sources.get(frag);
  if (!t) sources.set(frag, t = translate(frag));
  if (t.broken) return null;
  const mk = (type, s) => { const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : { err: gl.getShaderInfoLog(sh) || 'compile failed' }; };
  let fs; const patched = new Set();
  for (let n = 0; n < 40; n++) {
    fs = mk(gl.FRAGMENT_SHADER, HEADER + t.body + t.tail);
    if (!fs.err) break;
    // GLSL ES has no implicit int -> float: turn whole-number literals on the reported lines into floats
    const lines = t.body.split('\n'); let changed = false;
    for (const m of fs.err.matchAll(/ERROR: \d+:(\d+)/g)) {
      const i = +m[1] - HEAD_LINES - 1; if (i < 0 || i >= lines.length || patched.has(i)) continue;
      patched.add(i); const to = lines[i].replace(/(\[[^\]]*\])|(?<![\w.])(\d+)(?![\w.])/g, (x, idx, num) => idx ? x : num + '.0');
      if (to !== lines[i]) { lines[i] = to; changed = true; }
    }
    // still failing: the whole number may be in a #define used there, or in an int variable
    if (!changed) {
      const ints = new Set([...t.body.matchAll(/\b(?:uniform|const)?\s*int\s+(\w+)/g)].map(m => m[1])), bad = [...fs.err.matchAll(/ERROR: \d+:(\d+)/g)].map(m => +m[1] - HEAD_LINES - 1).filter(i => i >= 0 && i < lines.length);
      lines.forEach((l, i) => { const m = /^\s*#define\s+(\w+)/.exec(l); if (!m || patched.has('d' + i) || !bad.some(b => new RegExp('\\b' + m[1] + '\\b').test(lines[b]))) return; patched.add('d' + i); const to = l.replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.0'); if (to !== l) { lines[i] = to; changed = true; } });
      if (!changed) for (const b of bad) { if (patched.has('v' + b)) continue; patched.add('v' + b); const to = lines[b].replace(/(\[[^\]]*\])|\b([A-Za-z_]\w*)\b(?!\s*\()/g, (x, idx, id) => idx || !ints.has(id) ? x : `float(${id})`); if (to !== lines[b]) { lines[b] = to; changed = true; } }
    }
    if (!changed) { console.warn('[shader] ' + fs.err.slice(0, 400)); t.broken = true; return null; }
    t.body = lines.join('\n');
  }
  if (fs.err) { t.broken = true; return null; }
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, fs); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[shader] ' + gl.getProgramInfoLog(p)); t.broken = true; return null; }
  const u = {}; let custom = 0;
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, '');
    u[name] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size };
    if (!/^(bitmap|openfl_TextureSize|uTexRect|uRect|uFlip|uTint)$/.test(name)) custom++;
  }
  return { p, u, custom, defaults: t.defaults };
}

// ---------------------------------------------------------------- FlxRuntimeShader
export class RuntimeShader {
  constructor(frag = '', vert = null) {
    this.frag = frag; this.values = new Map(); this.progs = new WeakMap(); this.version = 0;
    // shader.data.name.value = [..] and shader.name.value = [..]
    const self = this;
    this.data = new Proxy({}, { get: (t, k) => typeof k !== 'string' ? undefined : ({ get value() { const v = self.values.get(k); return v == null ? null : Array.isArray(v) ? v : [v]; }, set value(v) { self.set(k, v); }, set input(v) { self.set(k, v); }, get input() { return self.values.get(k); } }), set: (t, k, v) => { self.set(k, v); return true; } });
  }
  set(k, v) { this.values.set(k, v); this.version++; }
  get(k) { const v = this.values.get(k); return Array.isArray(v) && v.length === 1 ? v[0] : v ?? null; }
  setFloat(k, v) { this.set(k, +v || 0); } setInt(k, v) { this.set(k, v | 0); } setBool(k, v) { this.set(k, v ? 1 : 0); }
  setFloatArray(k, v) { this.set(k, v); } setIntArray(k, v) { this.set(k, v); } setBoolArray(k, v) { this.set(k, v); }
  setSampler2D(k, v) { this.set(k, v); }
  getFloat(k) { return this.get(k) ?? 0; } getInt(k) { return this.get(k) ?? 0; } getBool(k) { return !!this.get(k); }
  getFloatArray(k) { return this.values.get(k) ?? null; }
  program(gl) { if (!this.progs.has(gl)) this.progs.set(gl, compile(gl, this.frag)); return this.progs.get(gl); }
  apply(gl, pr, texFor) {
    let unit = 1;
    const put = (k, v) => {
      const u = pr.u[k]; if (!u || v == null) return;
      if (u.type === gl.SAMPLER_2D) { const im = v.img || (v.frame && v.frame.img) || v; const t = v.texture || texFor(im); if (!t) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u.loc, unit++); gl.activeTexture(gl.TEXTURE0); return; }
      const a = (Array.isArray(v) ? v : [v]).map(Number), n = { [gl.FLOAT_VEC2]: 2, [gl.FLOAT_VEC3]: 3, [gl.FLOAT_VEC4]: 4 }[u.type];
      if (n) { while (a.length < n) a.push(0); gl['uniform' + n + 'fv'](u.loc, a); }
      else if (u.type === gl.FLOAT) gl.uniform1fv(u.loc, a);
      else if (u.type === gl.INT || u.type === gl.BOOL) gl.uniform1iv(u.loc, a);
    };
    for (const k in pr.defaults) if (!this.values.has(k)) put(k, pr.defaults[k]);
    for (const [k, v] of this.values) put(k, v);
  }
}

// ---------------------------------------------------------------- drawing
export function setupQuad(gl) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); return b; }
export function makeTexture(gl, src, linear = true) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }
  const f = linear ? gl.LINEAR : gl.NEAREST;
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
// One full-quad draw of `tex` through `shader`. flip -1 writes top-down rows (for framebuffer textures).
export function drawShaded(gl, quad, shader, tex, w, h, { rect = [0, 0, 1, 1], texRect = [0, 0, 1, 1], flip = 1, texFor, tint = 0xFFFFFF } = {}) {
  const pr = shader.program(gl); if (!pr) return false;
  gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const L = n => pr.u[n] && pr.u[n].loc;
  gl.uniform4fv(L('uRect') ?? null, rect); gl.uniform1f(L('uFlip') ?? null, flip); gl.uniform4fv(L('uTexRect') ?? null, texRect);
  if (pr.u.uTint) gl.uniform3f(L('uTint'), (tint >> 16 & 255) / 255, (tint >> 8 & 255) / 255, (tint & 255) / 255);
  if (pr.u.openfl_TextureSize) gl.uniform2f(L('openfl_TextureSize'), w, h);
  gl.activeTexture(gl.TEXTURE0); shader.apply(gl, pr, texFor || (() => null));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); if (pr.u.bitmap) gl.uniform1i(pr.u.bitmap.loc, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return true;
}
// Texture cache limited by total pixels, so shaded characters with hundreds of big frames don't fill the GPU.
export function textureCache(gl, budget = 24e6) {
  const map = new Map(); let used = 0;
  const get = (im, linear = true) => {
    if (!im || !im.width) return null;
    let e = map.get(im); if (e) { map.delete(im); map.set(im, e); return e.t; }
    e = { t: makeTexture(gl, im, linear), px: im.width * im.height }; map.set(im, e); used += e.px;
    if (im.spent) im.width = im.height = 1;
    while (used > budget && map.size > 1) { const [k, old] = map.entries().next().value; map.delete(k); used -= old.px; gl.deleteTexture(old.t); }
    return e.t;
  };
  get.has = im => map.has(im); return get;
}

// One drawing canvas per size class: drawImage() copies the whole source canvas, so small frames get small ones.
const fxs = new Map();
function fxFor(w, h) {
  const size = Math.max(w, h), k = size <= 256 ? 256 : size <= 1024 ? 1024 : size <= 1600 ? 1600 : 4096;
  let fx = fxs.get(k); if (fx) return fx;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  fx = gl ? { canvas, gl, quad: setupQuad(gl), tex: textureCache(gl, k <= 1024 ? 60e6 : 24e6) } : { broken: true };
  fxs.set(k, fx); return fx;
}
// shader -> frame -> { c, version, at }: shaded copies. Reused while no input changed, and for REUSE ms when one did
// (many notes share one frame, and time-driven glitches look the same at 30 Hz).
const shaded = new WeakMap(), REUSE = 30, KEEP = 24, MAXSIDE = 1600, MAXMOVING = 1024;
// Frames of very big sheets are cut out first, no larger than they can show on screen: uploading whole sheets costs 100 ms each.
// Once a cut is on the GPU its canvas is emptied; it is cut again only after its texture was dropped.
const cuts = new Map();
function cutFrame(f, k, tex) {
  let c = cuts.get(f); if (c && c.from === f.img.bmp && c.k === k) { if (tex.has(c)) return c; } else cuts.set(f, c = document.createElement('canvas'));
  const b = f.img.bmp, s = b.width / f.img.width; c.width = Math.max(1, Math.ceil(f.w * k)); c.height = Math.max(1, Math.ceil(f.h * k)); c.from = b; c.k = k; c.spent = true;
  c.getContext('2d', { willReadFrequently: true }).drawImage(b, f.x * s, f.y * s, f.w * s, f.h * s, 0, 0, c.width, c.height);
  if (cuts.size > 400) cuts.delete(cuts.keys().next().value); return c;
}
// Draws frame f through the shader; returns [canvas, sx, sy, w, h] or null. `slice` is the frame's own canvas, if it was cut from a huge sheet.
export function shadeFrame(f, shader, slice, linear, solidColor, tint = 0xFFFFFF) {
  if (f.solid) tint = 0xFFFFFF;
  const lazy = !f.solid && f.img.lazy; if (lazy && !f.img.bmp) return null;
  const k = lazy ? Math.min(1, (f.animated ? MAXMOVING : MAXSIDE) / Math.max(f.w, f.h)) : 1;
  const w = Math.max(1, Math.ceil(f.solid ? f.fw : f.w * k)), h = Math.max(1, Math.ceil(f.solid ? f.fh : f.h * k));
  const fx = fxFor(w, h); if (fx.broken) return null;
  const { gl, canvas } = fx, pr = shader.program(gl); if (!pr) return null;
  let per = shaded.get(shader); if (!per) shaded.set(shader, per = new Map());
  const key = f.solid ? 'solid' + w + ',' + h + solidColor : f.img.src + f.x + ',' + f.y + ',' + f.w + ',' + f.h + ',' + tint, now = performance.now();
  let hit = per.get(key);
  if (hit && (hit.version === shader.version || now - hit.at < REUSE)) return [hit.c, 0, 0, w, h];
  if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
  gl.viewport(0, canvas.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - h, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  let tex, tw, th, rect = [0, 0, 1, 1], texRect = [0, 0, 1, 1];
  if (f.solid) { const c = solid(solidColor); tex = fx.tex(c); tw = f.fw; th = f.fh; }
  else {
    tw = f.img.width; th = f.img.height; rect = [f.x / tw, f.y / th, f.w / tw, f.h / th];
    if (lazy && (k < 1 || f.img.bmp.width * f.img.bmp.height > 4e6)) slice = cutFrame(f, k, fx.tex);
    if (slice) texRect = [rect[0], rect[1], 1 / rect[2], 1 / rect[3]];
    tex = fx.tex(slice || f.img.bmp || f.img, linear);
  }
  if (!tex || !drawShaded(gl, fx.quad, shader, tex, tw, th, { rect, texRect, texFor: fx.tex, tint })) return null;
  if (hit) per.delete(key);
  else if (per.size >= KEEP) { const [k, old] = per.entries().next().value; per.delete(k); hit = old; }
  else { const c = document.createElement('canvas'); hit = { c, x: c.getContext('2d') }; }
  if (hit.c.width !== w || hit.c.height !== h) { hit.c.width = w; hit.c.height = h; } else hit.x.clearRect(0, 0, w, h);
  hit.x.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
  hit.version = shader.version; hit.at = now; per.set(key, hit);
  return [hit.c, 0, 0, w, h];
}
const solids = new Map();
function solid(css) { let c = solids.get(css); if (!c) { c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = css; x.fillRect(0, 0, 1, 1); solids.set(css, c); } return c; }
