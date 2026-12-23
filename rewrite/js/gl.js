// Minimal batched WebGL2 renderer with OpenFL/Flixel-compatible shader conventions.
// All render targets and textures use "v=0 is top" orientation; premultiplied alpha.

const VERT = `
attribute vec2 aPos;
attribute vec2 aUV;
attribute float aAlpha;
attribute vec4 aMul;
attribute vec4 aOff;
uniform vec2 uRes;
uniform float uFlip;
varying float openfl_Alphav;
varying vec4 openfl_ColorMultiplierv;
varying vec4 openfl_ColorOffsetv;
varying vec2 openfl_TextureCoordv;
void main() {
	openfl_TextureCoordv = aUV;
	openfl_Alphav = aAlpha;
	openfl_ColorMultiplierv = aMul;
	openfl_ColorOffsetv = aOff;
	gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, (aPos.y / uRes.y * 2.0 - 1.0) * uFlip, 0.0, 1.0);
}`;

// GLSL ES 3.00 variant used when a shader needs features ES 1.00 lacks (e.g. while loops).
const VERT300 = '#version 300 es\n' + VERT.replace(/attribute /g, 'in ').replace(/varying /g, 'out ');
export function toES3(frag) {
	let s = frag.replace(/\bvarying\s/g, 'in ').replace(/\btexture2D\s*\(/g, 'texture(').replace(/\btexture2DLod\s*\(/g, 'textureLod(').replace(/\bgl_FragColor\b/g, 'fragColorOut');
	const ext = [];
	s = s.replace(/^\s*#extension[^\n]*\n/gm, (m) => (ext.push(m.trim()), '\n'));
	return '#version 300 es\n' + ext.join('\n') + '\nprecision highp float;\nout vec4 fragColorOut;\n' + s;
}

const HEADER = `
#ifdef GL_ES
precision highp float;
#endif
varying float openfl_Alphav;
varying vec4 openfl_ColorMultiplierv;
varying vec4 openfl_ColorOffsetv;
varying vec2 openfl_TextureCoordv;
uniform bool openfl_HasColorTransform;
uniform vec2 openfl_TextureSize;
uniform sampler2D bitmap;
uniform bool hasTransform;
uniform bool hasColorTransform;
vec4 flixel_texture2D(sampler2D bitmap, vec2 coord) {
	vec4 color = texture2D(bitmap, coord);
	if (!hasTransform) return color;
	if (color.a == 0.0) return vec4(0.0, 0.0, 0.0, 0.0);
	if (!hasColorTransform) return color * openfl_Alphav;
	color = vec4(color.rgb / color.a, color.a);
	color = clamp(openfl_ColorOffsetv + color * openfl_ColorMultiplierv, 0.0, 1.0);
	if (color.a > 0.0) return vec4(color.rgb * color.a * openfl_Alphav, color.a * openfl_Alphav);
	return vec4(0.0, 0.0, 0.0, 0.0);
}
`;
const DEFAULT_FRAG = `#pragma header
void main() { gl_FragColor = flixel_texture2D(bitmap, openfl_TextureCoordv); }`;

export function buildFrag(src) {
	// Flixel shaders put "#pragma header" where the header goes and may use "#pragma body".
	let s = src.replace(/\r/g, '');
	s = s.replace(/^\s*#version[^\n]*\n/m, '');
	if (s.includes('#pragma header')) s = s.replace('#pragma header', HEADER);
	else s = HEADER + s;
	s = s.replace(/#pragma body/g, '');
	s = hoistGlobalInitializers(s);
	// precision must come first; move any extension directives to the top
	const ext = [];
	s = s.replace(/^\s*#extension[^\n]*\n/gm, (m) => (ext.push(m.trim()), '\n'));
	return ext.join('\n') + '\n' + s;
}

// GLSL ES 1.00 forbids non-constant global initializers (desktop GL allows them).
// Turn `vec2 uv = expr;` at global scope into a declaration plus an assignment at the top of main().
function hoistGlobalInitializers(src) {
	const lines = src.split('\n');
	let depth = 0;
	const inits = [];
	const decl = /^\s*((?:highp|mediump|lowp)\s+)?(float|int|bool|vec[234]|ivec[234]|bvec[234]|mat[234])\s+(\w+)\s*=\s*(.+);\s*(\/\/.*)?$/;
	for (let i = 0; i < lines.length; i++) {
		const l = lines[i];
		if (depth === 0 && !/^\s*(const|uniform|varying|attribute|#)/.test(l)) {
			const m = decl.exec(l);
			if (m && !/^[-+]?[\d.]+(e[-+]?\d+)?$/i.test(m[4].trim())) {
				lines[i] = `${m[1] || ''}${m[2]} ${m[3]};`;
				inits.push(`${m[3]} = ${m[4]};`);
			}
		}
		for (const ch of l.replace(/\/\/.*$/, '')) { if (ch === '{') depth++; else if (ch === '}') depth--; }
	}
	if (!inits.length) return src;
	let out = lines.join('\n');
	const names = ['main'];
	out.replace(/#define\s+(\w+)\s+main\b/g, (_, n) => names.push(n));
	for (const n of names) {
		const re = new RegExp('void\\s+' + n + '\\s*\\([^)]*\\)\\s*\\{');
		const m = re.exec(out);
		if (m) return out.slice(0, m.index + m[0].length) + '\n' + inits.join('\n') + '\n' + out.slice(m.index + m[0].length);
	}
	return src;
}

const FLOATS_PER_VERT = 2 + 2 + 1 + 4 + 4;
const MAX_QUADS = 4096;

export const BLEND = {
	normal: [1, 0x0303], // ONE, ONE_MINUS_SRC_ALPHA
	add: [1, 1],
	multiply: [0x0306, 0x0303], // DST_COLOR, ONE_MINUS_SRC_ALPHA
	screen: [1, 0x0301], // ONE, ONE_MINUS_SRC_COLOR
	subtract: [1, 1, true],
	lighten: [1, 1],
	darken: [1, 0x0303],
};

export class Renderer {
	constructor(canvas) {
		this.canvas = canvas;
		const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false }));
		if (!gl) throw new Error('WebGL2 not supported');
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.enable(gl.BLEND);
		this.verts = new Float32Array(MAX_QUADS * 4 * FLOATS_PER_VERT);
		this.vbo = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
		gl.bufferData(gl.ARRAY_BUFFER, this.verts.byteLength, gl.DYNAMIC_DRAW);
		const idx = new Uint16Array(MAX_QUADS * 6);
		for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i);
		this.ibo = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
		this.samplers = [gl.NEAREST, gl.LINEAR].map((f) => {
			const s = gl.createSampler();
			gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f);
			gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
			gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			return s;
		});
		this.texMap = new WeakMap();
		this.progCache = new Map();
		this.defaultProgram = this.program(DEFAULT_FRAG);
		this.quadCount = 0;
		this.cur = { tex: null, smooth: true, prog: null, blend: 'normal', shader: null };
		this.target = null;
		this.white = this.texture(makeWhiteCanvas());
	}

	// ---- textures ----
	texture(source) {
		let t = this.texMap.get(source);
		if (t) return t;
		const gl = this.gl;
		const tex = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		t = { tex, w: source.width || source.videoWidth || 1, h: source.height || source.videoHeight || 1, source };
		this.upload(t, source);
		this.texMap.set(source, t);
		return t;
	}
	upload(t, source) {
		const gl = this.gl;
		if (this.cur.tex === t) this.flush();
		gl.bindTexture(gl.TEXTURE_2D, t.tex);
		try {
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
		} catch (e) {}
		t.w = source.videoWidth || source.width || 1;
		t.h = source.videoHeight || source.height || 1;
	}
	deleteTexture(source) {
		const t = this.texMap.get(source);
		if (t) {
			this.flush();
			this.gl.deleteTexture(t.tex);
			this.texMap.delete(source);
		}
	}

	// ---- programs ----
	program(fragSrc) {
		let p = this.progCache.get(fragSrc);
		if (p) return p;
		const gl = this.gl;
		const compile = (type, src) => {
			const s = gl.createShader(type);
			gl.shaderSource(s, src);
			gl.compileShader(s);
			if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
			return s;
		};
		const prog = gl.createProgram();
		const frag = buildFrag(fragSrc);
		let fs, vs;
		try {
			fs = compile(gl.FRAGMENT_SHADER, frag);
			vs = compile(gl.VERTEX_SHADER, VERT);
		} catch (e) {
			try {
				fs = compile(gl.FRAGMENT_SHADER, toES3(frag));
				vs = compile(gl.VERTEX_SHADER, VERT300);
			} catch (e2) {
				throw e;
			}
		}
		gl.attachShader(prog, vs);
		gl.attachShader(prog, fs);
		['aPos', 'aUV', 'aAlpha', 'aMul', 'aOff'].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
		gl.linkProgram(prog);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
		p = { prog, uniforms: new Map(), info: new Map() };
		const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
		for (let i = 0; i < n; i++) {
			const u = gl.getActiveUniform(prog, i);
			const name = u.name.replace(/\[0\]$/, '');
			p.info.set(name, u);
			p.uniforms.set(name, gl.getUniformLocation(prog, u.name));
		}
		this.progCache.set(fragSrc, p);
		return p;
	}

	// ---- targets ----
	createTarget(w, h) {
		const gl = this.gl;
		const tex = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		const fb = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.target ? this.target.fb : null);
		return { fb, tex, w, h };
	}
	resizeTarget(t, w, h) {
		if (t.w === w && t.h === h) return t;
		this.flush();
		const gl = this.gl;
		gl.bindTexture(gl.TEXTURE_2D, t.tex);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		t.w = w;
		t.h = h;
		return t;
	}
	deleteTarget(t) {
		if (!t) return;
		this.gl.deleteFramebuffer(t.fb);
		this.gl.deleteTexture(t.tex);
	}
	bindTarget(t) {
		if (this.target === t) return;
		this.flush();
		const gl = this.gl;
		this.target = t;
		gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
		const w = t ? t.w : this.canvas.width, h = t ? t.h : this.canvas.height;
		gl.viewport(0, 0, w, h);
	}
	clear(r, g, b, a) {
		this.flush();
		const gl = this.gl;
		gl.clearColor(r * a, g * a, b * a, a);
		gl.clear(gl.COLOR_BUFFER_BIT);
	}

	// ---- drawing ----
	// q: {x0,y0,x1,y1,x2,y2,x3,y3 (TL,TR,BL,BR)}, uv: [u0,v0,u1,v1,u2,v2,u3,v3]
	quad(tex, pos, uv, alpha, mul, off, smooth, blend, shader) {
		const prog = shader ? shader.getProgram(this) : this.defaultProgram;
		const c = this.cur;
		if (c.tex !== tex || c.smooth !== smooth || c.prog !== prog || c.blend !== blend || c.shader !== shader || this.quadCount >= MAX_QUADS) {
			this.flush();
			c.tex = tex;
			c.smooth = smooth;
			c.prog = prog;
			c.blend = blend;
			c.shader = shader;
		}
		let o = this.quadCount * 4 * FLOATS_PER_VERT;
		const v = this.verts;
		for (let i = 0; i < 4; i++) {
			v[o++] = pos[i * 2];
			v[o++] = pos[i * 2 + 1];
			v[o++] = uv[i * 2];
			v[o++] = uv[i * 2 + 1];
			v[o++] = alpha;
			v[o++] = mul[0];
			v[o++] = mul[1];
			v[o++] = mul[2];
			v[o++] = mul[3];
			v[o++] = off[0];
			v[o++] = off[1];
			v[o++] = off[2];
			v[o++] = off[3];
		}
		this.quadCount++;
	}

	flush() {
		if (!this.quadCount) return;
		const gl = this.gl, c = this.cur, p = c.prog;
		gl.useProgram(p.prog);
		const t = this.target;
		const w = t ? t.w : this.canvas.width, h = t ? t.h : this.canvas.height;
		setU(gl, p, 'uRes', [w, h]);
		setU(gl, p, 'uFlip', t ? 1 : -1);
		setU(gl, p, 'openfl_TextureSize', [c.tex.w, c.tex.h]);
		setU(gl, p, 'hasTransform', 1);
		setU(gl, p, 'hasColorTransform', 1);
		setU(gl, p, 'openfl_HasColorTransform', 1);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, c.tex.tex);
		gl.bindSampler(0, this.samplers[c.smooth ? 1 : 0]);
		setU(gl, p, 'bitmap', 0, true);
		if (c.shader) c.shader.apply(gl, p, this);
		const b = BLEND[c.blend] || BLEND.normal;
		gl.blendEquation(b[2] ? gl.FUNC_REVERSE_SUBTRACT : gl.FUNC_ADD);
		gl.blendFunc(b[0], b[1]);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.verts, 0, this.quadCount * 4 * FLOATS_PER_VERT);
		const stride = FLOATS_PER_VERT * 4;
		const sizes = [2, 2, 1, 4, 4];
		let off = 0;
		for (let i = 0; i < 5; i++) {
			gl.enableVertexAttribArray(i);
			gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, stride, off);
			off += sizes[i] * 4;
		}
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
		gl.drawElements(gl.TRIANGLES, this.quadCount * 6, gl.UNSIGNED_SHORT, 0);
		this.quadCount = 0;
	}

	// Draw a whole target texture as a quad (for filters/compositing).
	blitTarget(src, pos, alpha, mul, shader, smooth = true, blend = 'normal') {
		const fake = { tex: src.tex, w: src.w, h: src.h };
		this.quad(fake, pos, [0, 0, 1, 0, 0, 1, 1, 1], alpha, mul || ONE4, ZERO4, smooth, blend, shader);
	}
}

export const ONE4 = [1, 1, 1, 1];
export const ZERO4 = [0, 0, 0, 0];

function setU(gl, p, name, v, isInt) {
	const loc = p.uniforms.get(name);
	if (loc == null) return;
	if (Array.isArray(v)) {
		if (v.length === 2) gl.uniform2fv(loc, v);
		else if (v.length === 3) gl.uniform3fv(loc, v);
		else if (v.length === 4) gl.uniform4fv(loc, v);
		else gl.uniform1fv(loc, v);
	} else if (isInt) gl.uniform1i(loc, v);
	else {
		const info = p.info.get(name);
		if (info && (info.type === gl.BOOL || info.type === gl.INT)) gl.uniform1i(loc, v ? 1 : 0);
		else gl.uniform1f(loc, v);
	}
}

// A user shader (FlxRuntimeShader-like) with `data.<uniform>.value` access.
export class Shader {
	constructor(fragSrc, name = '') {
		this.name = name;
		this.fragSrc = fragSrc || DEFAULT_FRAG;
		this.values = {}; // uniform -> array value
		this.data = new Proxy({}, {
			get: (_, k) => {
				if (typeof k !== 'string') return undefined;
				const self = this;
				return { get value() { return self.values[k]; }, set value(v) { self.values[k] = Array.isArray(v) ? v : [v]; } };
			},
		});
		this.prog = null;
		this.failed = false;
		this.extraTextures = {};
	}
	// Psych's shader object API
	setFloat(n, v) { this.values[n] = [v]; }
	getFloat(n) { return this.values[n] ? this.values[n][0] : 0; }
	setInt(n, v) { this.values[n] = [v | 0]; this.ints = this.ints || {}; this.ints[n] = true; }
	getInt(n) { return this.values[n] ? this.values[n][0] | 0 : 0; }
	setBool(n, v) { this.values[n] = [v ? 1 : 0]; }
	getBool(n) { return !!(this.values[n] && this.values[n][0]); }
	setFloatArray(n, v) { this.values[n] = v.slice(); }
	setIntArray(n, v) { this.values[n] = v.slice(); }
	setBoolArray(n, v) { this.values[n] = v.map((x) => (x ? 1 : 0)); }
	setSampler2D(n, img) { this.extraTextures[n] = img; }

	getProgram(r) {
		if (this.prog || this.failed) return this.prog || r.defaultProgram;
		try {
			this.prog = r.program(this.fragSrc);
		} catch (e) {
			console.warn('Shader compile failed: ' + this.name, e.message.split('\n').slice(0, 4).join('\n'));
			this.failed = true;
			return r.defaultProgram;
		}
		return this.prog;
	}
	apply(gl, p, r) {
		if (p === r.defaultProgram) return;
		for (const k in this.values) {
			const loc = p.uniforms.get(k);
			if (loc == null) continue;
			const info = p.info.get(k);
			const v = this.values[k];
			switch (info.type) {
				case gl.FLOAT: info.size > 1 ? gl.uniform1fv(loc, v) : gl.uniform1f(loc, v[0]); break;
				case gl.FLOAT_VEC2: gl.uniform2fv(loc, v); break;
				case gl.FLOAT_VEC3: gl.uniform3fv(loc, v); break;
				case gl.FLOAT_VEC4: gl.uniform4fv(loc, v); break;
				case gl.INT: case gl.BOOL: info.size > 1 ? gl.uniform1iv(loc, v.map((x) => x | 0)) : gl.uniform1i(loc, v[0] | 0); break;
			}
		}
		let unit = 1;
		for (const k in this.extraTextures) {
			const loc = p.uniforms.get(k);
			if (loc == null || !this.extraTextures[k]) continue;
			const t = r.texture(this.extraTextures[k]);
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, t.tex);
			gl.bindSampler(unit, r.samplers[1]);
			gl.uniform1i(loc, unit);
			unit++;
		}
		gl.activeTexture(gl.TEXTURE0);
	}
}

function makeWhiteCanvas() {
	const c = document.createElement('canvas');
	c.width = c.height = 4;
	const x = c.getContext('2d');
	x.fillStyle = '#fff';
	x.fillRect(0, 0, 4, 4);
	return c;
}
