// Draws the GameCube command stream with WebGL2.
import { textureBytes, decodeTexture } from './textures.mjs';
import { U, vertexShader, fragmentShader } from './shaders.mjs';
import { vertexSize } from './gp.mjs';
const W = 640, H = 528; // embedded frame buffer

// Builds a vertex reader for one vertex format: writes floats, returns the end position.
export function vertexReader(lo, hi, a, b, c) {
  const attrs = []; let s = '', n = 0, imm = 0;
  const add = (name, loc, size) => { attrs.push({ name, loc, size, at: n }); n += size; };
  const flush = () => { if (imm) { s += `p+=${imm};`; imm = 0; } };
  // Leaves `d` (view) and `q` (offset) pointing at the attribute's data.
  const locate = (kind, arr, bytes) => {
    if (kind === 1) { s += `d=v;q=p+${imm};`; imm += bytes; }
    else { s += `d=r;q=B[${arr}]+v.getUint${kind === 2 ? 8 : 16}(p+${imm})*S[${arr}];`; imm += kind - 1; }
  };
  const T = ['Uint8', 'Int8', 'Uint16', 'Int16', 'Float32'], Z = [1, 1, 2, 2, 4];
  const nums = (f, k, scale) => { for (let i = 0; i < k; i++) s += `F[o+${n + i}]=d.get${T[f]}(q+${i * Z[f]})${f === 4 || scale === 1 ? '' : '*' + scale};`; };
  if (lo & 1) { s += `F[o+${n}]=v.getUint8(p+${imm})&63;`; imm++; add('pm', 12, 1); }
  if (lo & 0x1fe) {
    for (let i = 0; i < 8; i++) if (lo & (2 << i)) { s += `F[o+${n + i}]=v.getUint8(p+${imm})&63;`; imm++; } else s += `F[o+${n + i}]=M[${i}];`;
    add('ma', 13, 4); add('mb', 14, 4);
  }
  const dequant = (a >>> 30) & 1, sc = (f, shift) => f < 2 && !dequant ? 1 : 2 ** -shift;
  const pk = (lo >>> 9) & 3, pf = (a >>> 1) & 7, pn = 2 + (a & 1);
  if (pk) { locate(pk, 0, pn * Z[pf]); nums(pf, pn, sc(pf, (a >>> 4) & 31)); if (pn === 2) s += `F[o+${n + 2}]=0;`; add('p', 0, 3); }
  const nk = (lo >>> 11) & 3, nf = (a >>> 10) & 7, nbt = (a >>> 9) & 1;
  if (nk) { locate(nk, 1, (nbt ? 9 : 3) * Z[nf]); if (nk > 1 && nbt && a >>> 31) imm += (nk - 1) * 2; nums(nf, 3, [1 / 128, 1 / 64, 1 / 32768, 1 / 16384, 1][nf]); add('n', 1, 3); }
  for (const [i, k, f] of [[0, (lo >>> 13) & 3, (a >>> 14) & 7], [1, (lo >>> 15) & 3, (a >>> 18) & 7]]) if (k) {
    locate(k, 2 + i, [2, 3, 4, 2, 3, 4][f]);
    const g = j => `d.getUint8(q+${j})`, set = l => l.forEach((e, j) => { s += `F[o+${n + j}]=${e};`; });
    if (f === 0) { s += 't=d.getUint16(q);'; set(['(t>>11)/31', '((t>>5)&63)/63', '(t&31)/31', '1']); }
    else if (f === 3) { s += 't=d.getUint16(q);'; set(['(t>>12)/15', '((t>>8)&15)/15', '((t>>4)&15)/15', '(t&15)/15']); }
    else if (f === 4) { s += `t=${g(0)}<<16|${g(1)}<<8|${g(2)};`; set(['(t>>18)/63', '((t>>12)&63)/63', '((t>>6)&63)/63', '(t&63)/63']); }
    else set([g(0) + '/255', g(1) + '/255', g(2) + '/255', f === 5 ? g(3) + '/255' : '1']);
    add('c' + i, 2 + i, 4);
  }
  [[a >>> 21, a >>> 25], [b, b >>> 4], [b >>> 9, b >>> 13], [b >>> 18, b >>> 22], [b >>> 27, c], [c >>> 5, c >>> 9], [c >>> 14, c >>> 18], [c >>> 23, c >>> 27]].forEach(([f, sh], i) => {
    const k = (hi >>> (i * 2)) & 3; if (!k) return;
    const e = (f >>> 1) & 7, m = 1 + (f & 1);
    locate(k, 4 + i, m * Z[e]); nums(e, m, sc(e, sh & 31)); if (m === 1) s += `F[o+${n + 1}]=0;`; add('t' + i, 4 + i, 2);
  });
  flush();
  return { attrs, stride: n, names: new Set(attrs.map(x => x.name)), size: vertexSize(lo, hi, a, b, c),
    read: new Function('v', 'p', 'count', 'F', 'o', 'r', 'B', 'S', 'M', `let d,q,t;for(let i=0;i<count;i++,o+=${n}){${s}}return p;`) };
}

export class Renderer {
  constructor(canvas, u8, cp, { scale = 2 } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error('WebGL2 is not available');
    Object.assign(this, { canvas, u8, cp, scale });
    this.ram = new DataView(u8.buffer);
    this.bp = new Uint32Array(256); this.mask = 0xffffff;
    this.xf = new Uint32Array(0x1060); this.xff = new Float32Array(this.xf.buffer);
    this.tev = new Int32Array(16); this.kon = new Int32Array(16);
    this.tmem = new Uint8Array(1 << 20);
    this.readers = new Map(); this.last = {}; this.programs = new Map(); this.vaos = new Map(); this.samplers = new Map();
    this.textures = new Map(); this.copies = new Map(); this.epoch = 0; this.palettes = 0; this.frame = 0;
    this.F = new Float32Array(1 << 20); this.I = new Uint32Array(1 << 19); this.nf = this.nv = this.ni = 0; this.batch = null;
    this.bases = new Uint32Array(16); this.strides = new Uint32Array(16); this.mats = new Float32Array(8);
    this.block = new Float32Array(U.size * 4); this.stats = { calls: 0, errors: [] };
    // Draws are recorded first and issued together, so each buffer is uploaded once per group.
    // Every group takes the next stretch of its buffer; a full buffer gets a fresh allocation, so the GPU never waits on us.
    const ring = (type, data) => { const r = { type, data, size: data.byteLength * 4, at: 0, b: gl.createBuffer() }; gl.bindBuffer(type, r.b); gl.bufferData(type, r.size, gl.STREAM_DRAW); return r; };
    this.align = Math.max(16, gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT)) / 4;
    this.UB = new Float32Array(1 << 18); this.nu = 0; this.ub = -1; this.mb = -1;
    this.vbo = ring(gl.ARRAY_BUFFER, this.F); this.ibo = ring(gl.ELEMENT_ARRAY_BUFFER, this.I); this.ubo = ring(gl.UNIFORM_BUFFER, this.UB);
    this.draws = []; this.startF = this.startI = 0; this.newMatrices = this.newConstants = this.newProgram = true; this.state = {};
    const tex = (i, f, t) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, i, W * scale, H * scale); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); return x; };
    this.color = tex(gl.RGBA8); this.depth = tex(gl.DEPTH_COMPONENT24);
    this.efb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.efb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    this.copyFb = gl.createFramebuffer(); this.empty = gl.createVertexArray();
    this.white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.blit = this.link(`#version 300 es\nuniform vec4 r; out vec2 t; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; t=r.xy+p*r.zw; gl_Position=vec4(p*2.-1.,0,1); }`,
      `#version 300 es\nprecision highp float; precision highp int; uniform highp sampler2D s; uniform int m; in vec2 t; out vec4 o; void main(){ vec4 c=texture(s,t); if((m&32)!=0)c.a=1.;
if((m&64)!=0){ int z=int(c.r*16777215.); c=vec4(z>>16,(z>>8)&255,z&255,255)/255.; }
float y=(m&16)!=0?dot(c.rgb,vec3(.257,.504,.098))+.0627:c.r; int f=m&15;
o=f<2||f==8?vec4(y):f<4?vec4(vec3(y),c.a):f==4?vec4(c.rgb,1):f==7?vec4(c.a):f==9?vec4(c.g):f==10?vec4(c.b):f==11?vec4(vec3(c.g),c.r):f==12?vec4(vec3(c.b),c.g):c; }`);
    gl.enable(gl.SCISSOR_TEST);
  }
  append(r, n) { // uploads n elements, returns the byte offset
    const gl = this.gl; gl.bindBuffer(r.type, r.b);
    if (r.at + n * 4 > r.size) { gl.bufferData(r.type, r.size, gl.STREAM_DRAW); r.at = 0; }
    const at = r.at; gl.bufferSubData(r.type, at, r.data, 0, n); r.at = Math.ceil((at + n * 4) / 1024) * 1024; return at;
  }
  link(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(h)}\n${s}`);
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`link: ${gl.getProgramInfoLog(p)}`);
    return p;
  }

  // --- State from the command stream ---
  cpWrite(r, v) { if (this.cp[r] !== v) { if (r === 0x30 || r === 0x40) this.flush(); this.cp[r] = v; } }
  xfWrite(a, v) {
    if (a >= 0x1060 || this.xf[a] === v) return;
    this.flush(); this.xf[a] = v;
    if (a < 0x600) this.newMatrices = true; else { this.newConstants = true; if (a >= 0x1000) this.newProgram = true; }
  }
  bpWrite(w) {
    const r = w >>> 24, v = ((this.bp[r] & ~this.mask) | (w & this.mask)) & 0xffffff;
    if (r === 0xfe) { this.mask = w & 0xffffff; return; }
    this.mask = 0xffffff;
    if (r === 0x52) { this.flush(); this.bp[r] = v; return this.copy(v); }
    if (r === 0x65) { this.flush(); this.palettes++; const at = (this.bp[0x64] << 5) & 0x3ffffff, to = (v & 0x3ff) << 9, n = ((v >> 10) & 0x7ff) * 32; this.tmem.set(this.u8.subarray(at, at + Math.min(n, this.tmem.length - to)), to); return; }
    if (r === 0x66) return; // cache invalidation. shortcut: textures are rechecked once a frame, not when changed mid-frame
    if (r >= 0xe0 && r < 0xe8) { // colour registers come in two sets sharing one address
      this.flush(); this.newConstants = true; const i = ((r - 0xe0) >> 1) * 4, t = v >> 23 ? this.kon : this.tev, s = x => (x << 21) >> 21, f = v >> 23 ? x => x & 255 : s;
      if (r & 1) { t[i + 2] = f(v & 0x7ff); t[i + 1] = f((v >> 12) & 0x7ff); } else { t[i] = f(v & 0x7ff); t[i + 3] = f((v >> 12) & 0x7ff); }
      return;
    }
    if (this.bp[r] !== v) { this.flush(); this.bp[r] = v; this.newConstants = this.newProgram = true; }
  }

  draw(op, count, v, p) {
    const cp = this.cp, f = op & 7, lo = cp[0x50], hi = cp[0x60], a = cp[0x70 + f], b = cp[0x80 + f], c = cp[0x90 + f], q = this.last;
    let r = q.r;
    if (q.lo !== lo || q.hi !== hi || q.a !== a || q.b !== b || q.c !== c) {
      const key = `${lo},${hi},${a},${b},${c}`; r = this.readers.get(key); if (!r) this.readers.set(key, r = vertexReader(lo, hi, a, b, c));
      this.last = { lo, hi, a, b, c, r };
    }
    const prim = (op >> 3) & 7, mode = prim < 5 ? 4 : prim < 7 ? 1 : 0;
    if (!count || prim === 1) return;
    if (this.batch && (this.batch.r !== r || this.batch.mode !== mode)) this.flush();
    if (this.nf + count * r.stride > this.F.length || this.ni + count * 3 > this.I.length) { this.flush(); this.submit(); }
    if (!this.batch) { this.startF = this.nf; this.startI = this.ni; this.nv = 0; }
    for (let i = 0; i < 12; i++) { this.bases[i] = cp[0xa0 + i] & 0x3ffffff; this.strides[i] = cp[0xb0 + i]; }
    const ma = this.xf[0x1018], mb = this.xf[0x1019];
    for (let i = 0; i < 8; i++) this.mats[i] = i < 4 ? (ma >>> (6 + i * 6)) & 63 : (mb >>> ((i - 4) * 6)) & 63;
    r.read(v, p, count, this.F, this.nf, this.ram, this.bases, this.strides, this.mats);
    this.batch = { r, mode };
    const I = this.I, n = this.nv; let k = this.ni;
    if (prim === 0) for (let i = 0; i + 3 < count; i += 4) { I[k++] = n + i; I[k++] = n + i + 1; I[k++] = n + i + 2; I[k++] = n + i; I[k++] = n + i + 2; I[k++] = n + i + 3; }
    else if (prim === 2) for (let i = 0; i + 2 < count; i += 3) { I[k++] = n + i; I[k++] = n + i + 1; I[k++] = n + i + 2; }
    else if (prim === 3) for (let i = 0; i + 2 < count; i++) { I[k++] = n + i; I[k++] = n + i + 1 + (i & 1); I[k++] = n + i + 2 - (i & 1); }
    else if (prim === 4) for (let i = 1; i + 1 < count; i++) { I[k++] = n; I[k++] = n + i; I[k++] = n + i + 1; }
    else if (prim === 5) for (let i = 0; i + 1 < count; i += 2) { I[k++] = n + i; I[k++] = n + i + 1; }
    else if (prim === 6) for (let i = 0; i + 1 < count; i++) { I[k++] = n + i; I[k++] = n + i + 1; }
    else for (let i = 0; i < count; i++) I[k++] = n + i;
    this.ni = k; this.nv += count; this.nf += count * r.stride;
  }

  flush() { // records what was gathered since the last state change as one draw
    if (!this.batch) return;
    const { r, mode } = this.batch, { gl, bp, xf } = this, count = this.ni - this.startI; this.batch = null;
    const cull = (bp[0] >> 14) & 3; if (!count || (cull === 3 && mode === 4)) { this.nf = this.startF; this.ni = this.startI; return; }
    if (this.newProgram || this.lastR !== r) { this.pr = this.program(r); this.lastR = r; this.newProgram = false; }
    if (this.nu + 2 * U.size * 4 + 4 * this.align > this.UB.length) this.submit(true);
    const pr = this.pr, tex = []; for (const i of pr.used) tex.push(i, ...this.texture(i));
    this.uniforms();
    const b = bp[0x41], z = bp[0x40], da = (bp[0x43] & 7) === 1;
    const ma = xf[0x1018], mb = xf[0x1019];
    this.draws.push({ r, mode, pr, tex, count, first: this.startI, base: this.startF, mb: this.mb, ub: this.ub, view: this.viewport(), blend: (b & 0xff8 | b & 1) << 1 | da, z: z & 1 ? z & 0x1f : 0, cull, ma, mb2: mb });
    if (this.draws.length === 64) this.submit(); // keep pace with the game: it waits for the end of the frame
  }

  // Issues the recorded draws. With \`keep\`, a batch is still being recorded: its vertices stay where they are.
  submit(keep = false) {
    const { gl, draws, state: s } = this;
    if (draws.length) {
      const vb = this.append(this.vbo, this.nf), ib = this.append(this.ibo, this.ni), ub = this.append(this.ubo, this.nu);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.efb);
      for (const d of draws) {
        const { r, pr } = d; this.stats.calls++;
        if (s.p !== pr.p) gl.useProgram(s.p = pr.p);
        for (let i = 0; i < d.tex.length; i += 3) {
          const u = d.tex[i], t = d.tex[i + 1], sm = d.tex[i + 2];
          if (s['t' + u] !== t) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, s['t' + u] = t); }
          if (s['s' + u] !== sm) gl.bindSampler(u, s['s' + u] = sm);
        }
        if (s.mb !== ub + d.mb) gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, this.ubo.b, s.mb = ub + d.mb, U.split * 16);
        if (s.ub !== ub + d.ub) gl.bindBufferRange(gl.UNIFORM_BUFFER, 1, this.ubo.b, s.ub = ub + d.ub, (U.size - U.split) * 16);
        const v = d.view, o = s.view;
        if (!o || o[0] !== v[0] || o[1] !== v[1] || o[2] !== v[2] || o[3] !== v[3]) gl.viewport(v[0], v[1], v[2], v[3]);
        if (!o || o[4] !== v[4] || o[5] !== v[5] || o[6] !== v[6] || o[7] !== v[7]) gl.scissor(v[4], v[5], v[6], v[7]);
        s.view = v;
        if (s.blend !== d.blend) this.blend(s.blend = d.blend);
        if (s.z !== d.z) { const z = s.z = d.z; if (z) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.NEVER + ((z >> 1) & 7)); gl.depthMask(!!(z & 16)); } else gl.disable(gl.DEPTH_TEST); }
        if (s.cull !== d.cull) { s.cull = d.cull; if (d.cull) { gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); gl.cullFace(d.cull === 1 ? gl.BACK : gl.FRONT); } else gl.disable(gl.CULL_FACE); }
        // Vertices. The layout is set up again when they start elsewhere; attributes the format lacks read a constant.
        if (s.r !== r || s.at !== vb + d.base * 4) {
          let vao = this.vaos.get(r); const fresh = !vao;
          if (fresh) { this.vaos.set(r, vao = gl.createVertexArray()); }
          if (s.r !== r) gl.bindVertexArray(vao);
          if (fresh) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo.b);
          for (const x of r.attrs) { if (fresh) gl.enableVertexAttribArray(x.loc); gl.vertexAttribPointer(x.loc, x.size, gl.FLOAT, false, r.stride * 4, vb + d.base * 4 + x.at * 4); }
          s.r = r; s.at = vb + d.base * 4;
        }
        if (s.ma !== d.ma || s.mb2 !== d.mb2) {
          const ma = s.ma = d.ma, mb = s.mb2 = d.mb2, ix = (v, s) => (v >>> s) & 63; // ignored where the layout has its own
          gl.vertexAttrib4f(12, ma & 63, 0, 0, 0); gl.vertexAttrib4f(13, ix(ma, 6), ix(ma, 12), ix(ma, 18), ix(ma, 24)); gl.vertexAttrib4f(14, ix(mb, 0), ix(mb, 6), ix(mb, 12), ix(mb, 18));
        }
        gl.drawElements(d.mode === 4 ? gl.TRIANGLES : d.mode === 1 ? gl.LINES : gl.POINTS, d.count, gl.UNSIGNED_INT, ib + d.first * 4);
      }
      draws.length = 0;
    }
    this.nu = 0; this.newMatrices = this.newConstants = true;
    if (!keep) this.nf = this.ni = 0;
  }

  blend(k) { // packed blend register and whether the frame buffer has alpha
    const gl = this.gl, b = k >> 1;
    if (b & 1) {
      gl.enable(gl.BLEND);
      if (b & 0x800) { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); }
      else {
        const da = k & 1 ? [gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA] : [gl.ONE, gl.ZERO], common = [gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, ...da];
        gl.blendEquation(gl.FUNC_ADD); gl.blendFunc([gl.ZERO, gl.ONE, gl.DST_COLOR, gl.ONE_MINUS_DST_COLOR, ...common][(b >> 8) & 7], [gl.ZERO, gl.ONE, gl.SRC_COLOR, gl.ONE_MINUS_SRC_COLOR, ...common][(b >> 5) & 7]);
      }
    } else gl.disable(gl.BLEND); // shortcut: logic operations other than copy are ignored
    gl.colorMask(!!(b & 8), !!(b & 8), !!(b & 8), !!(b & 16));
  }

  program(r) {
    const { bp, xf } = this, ns = ((bp[0] >> 10) & 15) + 1, k = [bp[0] & 0x73c0f, xf[0x103f], xf[0x1009], xf[0x1012], bp[0x27], bp[0xf3] >> 16, bp[0xf1] >> 20, bp[0x42] & 256, bp[0x41] & 1, [...r.names].join('')];
    for (let i = 0; i < ns; i++) k.push(bp[0xc0 + i * 2], bp[0xc1 + i * 2], bp[0x10 + i]);
    for (let i = 0; i < 8; i++) k.push(bp[0x28 + i], bp[0xf6 + i]);
    for (let i = 0; i < 4; i++) k.push(xf[0x100e + i]);
    for (let i = 0; i < (xf[0x103f] & 15); i++) k.push(xf[0x1040 + i], xf[0x1050 + i]);
    const key = k.join(); let p = this.programs.get(key);
    if (!p) {
      const gl = this.gl, f = fragmentShader(bp, xf); p = { p: this.link(vertexShader(xf, r.names), f.source), used: f.used };
      gl.useProgram(this.state.p = p.p); for (const [n, i] of [['A', 0], ['B', 1]]) { const k = gl.getUniformBlockIndex(p.p, n); if (k !== gl.INVALID_INDEX) gl.uniformBlockBinding(p.p, k, i); } gl.uniform1iv(gl.getUniformLocation(p.p, 's'), [0, 1, 2, 3, 4, 5, 6, 7]);
      this.programs.set(key, p);
    }
    return p;
  }

  viewport() {
    const { bp, xff, scale } = this, ox = (bp[0x59] & 0x3ff) * 2, oy = ((bp[0x59] >> 10) & 0x3ff) * 2;
    const w = Math.abs(xff[0x101a]), h = Math.abs(xff[0x101b]), R = v => Math.round(v * scale);
    const x0 = ((bp[0x20] >> 12) & 0x7ff) - ox, y0 = (bp[0x20] & 0x7ff) - oy, x1 = ((bp[0x21] >> 12) & 0x7ff) - ox + 1, y1 = (bp[0x21] & 0x7ff) - oy + 1;
    return [R(xff[0x101d] - ox - w), R(xff[0x101e] - oy - h), R(w * 2), R(h * 2), R(Math.max(0, x0)), R(Math.max(0, y0)), R(Math.max(0, x1 - Math.max(0, x0))), R(Math.max(0, y1 - Math.max(0, y0)))];
  }

  uniforms() {
    const { bp, xf, xff, block: u } = this, put = (from, to) => { const at = this.nu; this.UB.set(u.subarray(from * 4, to * 4), at); this.nu = Math.ceil((at + (to - from) * 4) / this.align) * this.align; return at * 4; }, col = (at, v) => { u[at] = (v >>> 24) / 255; u[at + 1] = ((v >>> 16) & 255) / 255; u[at + 2] = ((v >>> 8) & 255) / 255; u[at + 3] = (v & 255) / 255; };
    if (this.newMatrices) {
      this.newMatrices = false; u.set(xff.subarray(0, 256), U.pos * 4); u.set(xff.subarray(0x500, 0x600), U.post * 4);
      for (let i = 0; i < 32; i++) for (let j = 0; j < 3; j++) u[(U.nrm + i) * 4 + j] = xff[0x400 + i * 3 + j];
      this.mb = put(0, U.split);
    }
    if (!this.newConstants) return;
    this.newConstants = false;
    for (let i = 0; i < 8; i++) { const a = 0x600 + i * 16, o = (U.light + i * 5) * 4; col(o, xf[a + 3]); for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) u[o + 4 + k * 4 + j] = xff[a + 4 + k * 3 + j]; }
    for (let i = 0; i < 4; i++) col((U.mat + i) * 4, xf[0x100a + i]);
    u.set(xff.subarray(0x1020, 0x1026), U.proj * 4); u[U.proj * 4 + 6] = xf[0x1026];
    u[U.depth * 4] = xff[0x101c] / 16777216; u[U.depth * 4 + 1] = xff[0x101f] / 16777216; u[U.depth * 4 + 2] = Math.max(1, ((bp[0x22] >> 8) & 255) / 6) * this.scale;
    // The game aligns rectangles to console pixel centres. When drawing larger, move that point to the centre of the first small pixel.
    const nudge = 0.5 - 0.5 / this.scale; u[U.depth * 4 + 3] = nudge / Math.abs(xff[0x101a]); u[U.misc * 4 + 3] = nudge / Math.abs(xff[0x101b]);
    u[U.misc * 4] = bp[0xf3] & 255; u[U.misc * 4 + 1] = (bp[0xf3] >> 8) & 255; u[U.misc * 4 + 2] = (bp[0x42] & 255) / 255;
    for (let i = 0; i < 16; i++) { u[U.tev * 4 + i] = this.tev[i]; u[U.konst * 4 + i] = this.kon[i]; }
    for (let i = 0; i < 8; i++) { const o = (U.tex + i) * 4, m = bp[(i < 4 ? 0x88 : 0xa4) + i]; u[o] = (bp[0x30 + i * 2] & 0xffff) + 1; u[o + 1] = (bp[0x31 + i * 2] & 0xffff) + 1; u[o + 2] = (m & 0x3ff) + 1; u[o + 3] = ((m >> 10) & 0x3ff) + 1; }
    for (let i = 0; i < 3; i++) {
      const [a, b, c] = [bp[6 + i * 3], bp[7 + i * 3], bp[8 + i * 3]], s = x => (x << 21) >> 21, e = 2 ** (((a >> 22) & 3 | ((b >> 22) & 3) << 2 | ((c >> 22) & 3) << 4) - 17), o = (U.ind + i * 2) * 4;
      u.set([s(a) * e / 1024, s(b) * e / 1024, s(c) * e / 1024, e, s(a >> 11) * e / 1024, s(b >> 11) * e / 1024, s(c >> 11) * e / 1024, e], o);
    }
    for (let i = 0; i < 8; i++) u[U.indScale * 4 + i] = 2 ** -((bp[0x25 + (i >> 2)] >> ((i & 3) * 4)) & 15);
    const c = bp[0xf2], fl = v => { const e = (v >> 11) & 255, m = v & 0x7ff; return (v >> 19 & 1 ? -1 : 1) * (e ? (1 + m / 2048) * 2 ** (e - 127) : 0); };
    u.set([(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1, fl(bp[0xee]), bp[0xef], fl(bp[0xf1] & 0xfffff), 2 ** (bp[0xf0] & 31)], U.fogColor * 4);
    this.ub = put(U.split, U.size);
  }

  // --- Textures ---
  // Looks at up to about 4096 words, `slice` picks which ones.
  hash(b, p, n, slice = 0) { let h = n; const s = Math.max(4, (n >> 12) << 2); for (let i = slice * 4; i < n; i += s) h = Math.imul(h ^ (b[p + i] | b[p + i + 1] << 8 | b[p + i + 2] << 16 | b[p + i + 3] << 24), 0x01000193) ^ (h >>> 15); return h; }
  texture(i) { // returns the texture and sampler for a unit
    const { gl, bp } = this, o = i < 4 ? 0x80 + i : 0x9c + i, m0 = bp[o], m1 = bp[o + 4], im = bp[o + 8], at = (bp[o + 0x14] << 5) & 0x3ffffff, tl = bp[o + 0x18];
    const w = (im & 0x3ff) + 1, h = ((im >> 10) & 0x3ff) + 1, fmt = (im >> 20) & 15, min = (m0 >> 5) & 7;
    const cp = this.copies.get(at); let mips = 1, tex;
    if (cp && cp.w === w && cp.h === h && this.hash(this.u8, at, cp.bytes) === cp.hash) tex = cp.t;
    else {
      if (min & 3) mips = Math.min(((m1 >> 8) & 255) + 15 >> 4, Math.floor(Math.log2(Math.max(w, h)))) + 1;
      const pal = fmt >= 8 && fmt <= 10, key = `${at},${im},${mips},${pal ? tl : ''}`; let t = this.textures.get(key);
      if (!t) this.textures.set(key, t = { t: gl.createTexture(), hash: null, parts: [], epoch: -1 });
      tex = t.t; t.used = this.frame;
      if (t.epoch !== this.epoch || (pal && t.palettes !== this.palettes)) {
        t.epoch = this.epoch; t.palettes = this.palettes; let bytes = 0; for (let l = 0; l < mips; l++) bytes += textureBytes(fmt, Math.max(1, w >> l), Math.max(1, h >> l));
        const po = (tl & 0x3ff) << 9, pb = [32, 512, 32768][fmt - 8] ?? 0;
        if (at + bytes > this.u8.length) throw new Error('texture outside memory');
        const hash = this.hash(this.u8, at, bytes) ^ (pal ? this.hash(this.tmem, po, Math.min(pb, this.tmem.length - po)) : 0);
        // Large textures are only sampled, which can miss a single new letter in a font sheet: also check a different slice each frame.
        const slices = Math.max(1, bytes >> 12), k = this.frame % slices, slice = i => this.hash(this.u8, at, bytes, i);
        const changed = hash !== t.hash || slices > 1 && slice(k) !== t.parts[k];
        if (changed && slices > 1) t.parts = Array.from({ length: slices }, (_, i) => slice(i));
        if (changed) {
          if (t.hash !== null) this.submit(true); // earlier draws still want the old picture
          t.hash = hash; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.state.t0 = tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, mips - 1);
          for (let l = 0, p = at; l < mips; l++) { const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l); gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA8, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, decodeTexture(fmt, lw, lh, this.u8, p, this.tmem.subarray(po), (tl >> 10) & 3)); p += textureBytes(fmt, lw, lh); }
        }
      }
    }
    const sk = (m0 & 0xff) | (mips > 1 ? 256 : 0); let s = this.samplers.get(sk);
    if (!s) {
      this.samplers.set(sk, s = gl.createSampler()); const wr = [gl.CLAMP_TO_EDGE, gl.REPEAT, gl.MIRRORED_REPEAT, gl.REPEAT];
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, wr[m0 & 3]); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, wr[(m0 >> 2) & 3]);
      gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, m0 & 16 ? gl.LINEAR : gl.NEAREST);
      gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, mips > 1 ? [gl.NEAREST, gl.NEAREST_MIPMAP_NEAREST, gl.NEAREST_MIPMAP_LINEAR, gl.NEAREST, gl.LINEAR, gl.LINEAR_MIPMAP_NEAREST, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR][min] : min & 4 ? gl.LINEAR : gl.NEAREST);
    }
    return [tex, s];
  }

  // --- Copies out of the frame buffer, to the screen or to a texture ---
  copy(v) {
    const { gl, bp, scale } = this, x = bp[0x49] & 0x3ff, y = (bp[0x49] >> 10) & 0x3ff, w = (bp[0x4a] & 0x3ff) + 1, h = ((bp[0x4a] >> 10) & 0x3ff) + 1, show = v & 0x4000;
    this.submit(); this.state = {};
    gl.useProgram(this.blit); gl.bindVertexArray(this.empty); for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE]) gl.disable(c); gl.colorMask(true, true, true, true);
    const set = (n, ...a) => gl['uniform' + (a.length > 1 ? '4f' : '1i')](gl.getUniformLocation(this.blit, n), ...a);
    const pix = bp[0x43] & 7, z = !show && pix === 3;
    gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); set('s', 0);
    const draw = (tw, th, flip, mode) => { gl.viewport(0, 0, tw, th); gl.scissor(0, 0, tw, th); gl.bindTexture(gl.TEXTURE_2D, z ? this.depth : this.color); set('m', mode); set('r', x / W, (flip ? y + h : y) / H, w / W, (flip ? -h : h) / H); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (show) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); draw(this.canvas.width, this.canvas.height, true, 6 | 32); this.frame++; this.epoch++; this.onFrame?.();
      if (this.frame % 300 === 0) for (const [k, t] of this.textures) if (this.frame - t.used > 600) { // no draws are pending here
          gl.deleteTexture(t.t); this.textures.delete(k); }
      const e = this.frame % 120 === 0 ? gl.getError() : 0; if (e && this.stats.errors.length < 10) this.stats.errors.push(`frame ${this.frame}: GL error 0x${e.toString(16)}`);
    } else {
      const half = v & 0x200 ? 2 : 1, t = (v >> 3) & 15, fmt = (t >> 1) | (t & 1) << 3, at = (bp[0x4b] << 5) & 0x3ffffff, tw = w / half | 0, th = h / half | 0;
      let c = this.copies.get(at);
      if (!c || c.w !== tw || c.h !== th) { if (c) gl.deleteTexture(c.t); this.copies.set(at, c = { t: gl.createTexture(), w: tw, h: th }); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, Math.max(1, tw * scale), Math.max(1, th * scale)); }
      c.bytes = textureBytes([0, 1, 2, 3, 4, 5, 6, 1, 1, 1, 1, 3, 3][fmt] ?? 1, tw, th); c.hash = this.hash(this.u8, at, c.bytes);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.copyFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0);
      draw(tw * scale, th * scale, false, fmt | (v & 0x8000 && !z ? 16 : 0) | (pix !== 1 && !z ? 32 : 0) | (z ? 64 : 0));
    }
    if (v & 0x800) { // clear what was copied
      const b = bp[0x41], ar = bp[0x4f], gb = bp[0x50];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.efb); gl.scissor(x * scale, y * scale, w * scale, h * scale);
      gl.colorMask(!!(b & 8), !!(b & 8), !!(b & 8), !!(b & 16)); gl.depthMask(!!(bp[0x40] & 16));
      gl.clearColor((ar & 255) / 255, ((gb >> 8) & 255) / 255, (gb & 255) / 255, ((ar >> 8) & 255) / 255); gl.clearDepth(bp[0x51] / 0xffffff);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
  }
}
