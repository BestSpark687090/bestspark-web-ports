// GLSL generated from GX state: transform, lighting and texture coordinates in the vertex shader,
// texture combiner (TEV) stages in the fragment shader. All constants live in one vec4 block, laid out by U.
export const U = { pos: 0, nrm: 64, post: 96, split: 160, light: 160, mat: 200, proj: 204, depth: 206, misc: 207, tev: 208, konst: 212, tex: 216, ind: 224, indScale: 230, fogColor: 232, fog: 233, size: 234 };
// Matrices and everything else are separate blocks, since they change at different times. The code below writes u[U.x]
// for both; split() points each at its block. An index computed in the shader is always a matrix.
const HEAD = `#version 300 es\nprecision highp float; precision highp int;\nlayout(std140) uniform A { vec4 uA[${U.split}]; };\nlayout(std140) uniform B { vec4 uB[${U.size - U.split}]; };\n`;
const split = s => s.replace(/\bu\[(\d+)(?=[\]+])/g, (_, n) => n < U.split ? `uA[${n}` : `uB[${n - U.split}`).replace(/\bu\[/g, 'uA[');
const rows = (at, v, n = 3) => Array.from({ length: n }, (_, i) => `dot(u[${at}+${i}],${v})`).join(',');

function channel(name, ctrl, j, sw, layout) {
  const vtx = layout.has('c' + j) ? `aC${j}` : 'vec4(1)', mat = ctrl & 1 ? vtx : `u[${U.mat + 2 + j}]`, amb = ctrl & 64 ? vtx : `u[${U.mat + j}]`;
  if (!(ctrl & 2)) return `${name}.${sw}=${mat}.${sw};\n`;
  let s = `{vec4 acc=${amb};\n`;
  const lights = ((ctrl >> 2) & 15) | ((ctrl >> 7) & 0xf0), diff = (ctrl >> 7) & 3, attnOn = ctrl & 512, spot = ctrl & 1024;
  for (let i = 0; i < 8; i++) if (lights & (1 << i)) {
    const L = U.light + i * 5;
    s += `{vec3 d=u[${L + 3}].xyz-e; float q=dot(d,d),r=sqrt(q); vec3 l=r>0.?d/r:n; float k=1.;\n`;
    if (attnOn && spot) s += `float c=max(0.,dot(l,u[${L + 4}].xyz)); k=max(0.,dot(u[${L + 1}].xyz,vec3(1,c,c*c)))/max(1e-9,dot(u[${L + 2}].xyz,vec3(1,r,q)));\n`;
    else if (attnOn) s += `l=normalize(u[${L + 3}].xyz); float c=dot(n,l)>=0.?max(0.,dot(n,u[${L + 4}].xyz)):0.; k=max(0.,dot(u[${L + 1}].xyz,vec3(1,c,c*c)))/max(1e-9,dot(u[${L + 2}].xyz,vec3(1,c,c*c)));\n`;
    s += `acc+=u[${L}]*k${diff === 0 ? '' : diff === 1 ? '*dot(n,l)' : '*max(0.,dot(n,l))'};}\n`;
  }
  return s + `${name}.${sw}=(${mat}*clamp(acc,0.,1.)).${sw};}\n`;
}

export function vertexShader(xf, layout) {
  const nt = Math.min(8, xf[0x103f] & 15), nc = xf[0x1009] & 3;
  let s = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC0; layout(location=3) in vec4 aC1;
layout(location=12) in float aM; layout(location=13) in vec4 aMa; layout(location=14) in vec4 aMb;\nout vec4 vC0,vC1;\n`;
  for (let i = 0; i < 8; i++) s += `layout(location=${4 + i}) in vec2 aT${i};\n`;
  for (let i = 0; i < nt; i++) s += `out vec3 vT${i};\n`;
  s += `void main(){ int m=int(aM+.5); vec4 P=vec4(aP,1); vec3 e=vec3(${rows('m', 'P')});
int k=(m&31); vec3 n=vec3(dot(u[${U.nrm}+k].xyz,aN),dot(u[${U.nrm}+min(k+1,31)].xyz,aN),dot(u[${U.nrm}+min(k+2,31)].xyz,aN)); n=dot(n,n)>0.?normalize(n):n;
vC0=vec4(0);vC1=vec4(0);\n`;
  for (let j = 0; j < nc && j < 2; j++) s += channel('vC' + j, xf[0x100e + j], j, 'rgb', layout) + channel('vC' + j, xf[0x1010 + j], j, 'a', layout);
  for (let i = 0; i < nt; i++) {
    const g = xf[0x1040 + i], type = (g >> 4) & 7, src = (g >> 7) & 31, post = xf[0x1050 + i];
    if (type === 1) { s += `vT${i}=vT${Math.min((g >> 12) & 7, Math.max(0, i - 1))};\n`; continue; } // shortcut: emboss offset ignored
    if (type >= 2) { s += `vT${i}=vec3(vC${type - 2}.rg,1);\n`; continue; }
    const a = src === 0 ? 'aP' : src === 1 ? 'aN' : src >= 5 && src < 13 ? `vec3(aT${src - 5},1)` : 'vec3(0,0,1)';
    s += `{int t=int(${i < 4 ? 'aMa' : 'aMb'}[${i & 3}]+.5); vec4 S=vec4(${g & 4 ? a : `(${a}).xy,1`},1); vec3 r=vec3(dot(u[t],S),dot(u[min(t+1,63)],S),${g & 2 ? 'dot(u[min(t+2,63)],S)' : '1'});\n`;
    if (xf[0x1012] & 1) s += `${post & 256 ? 'r=normalize(r);' : ''} r=vec3(${rows(U.post + Math.min(post & 63, 61), 'vec4(r,1)')});\n`;
    s += `vT${i}=r;}\n`;
  }
  // GX depth is z/w * range + far in 24 bits. Rows of the colour buffer run top to bottom, hence the y flip.
  return split(s + `vec4 a=u[${U.proj}],b=u[${U.proj + 1}]; vec4 o=b.z<.5?vec4(a.x*e.x+a.y*e.z,a.z*e.y+a.w*e.z,b.x*e.z+b.y,-e.z):vec4(a.x*e.x+a.y,a.z*e.y+a.w,b.x*e.z+b.y,1);
gl_Position=vec4(o.x-u[${U.depth}].w*o.w,-o.y-u[${U.misc}].w*o.w,2.*(o.z*u[${U.depth}].x+o.w*u[${U.depth}].y)-o.w,o.w); gl_PointSize=${'u[' + U.depth + '].z'}; }`);
}

const CIN = ['R[0].rgb', 'R[0].aaa', 'R[1].rgb', 'R[1].aaa', 'R[2].rgb', 'R[2].aaa', 'R[3].rgb', 'R[3].aaa', 'T.rgb', 'T.aaa', 'C.rgb', 'C.aaa', 'ivec3(255)', 'ivec3(128)', 'K.rgb', 'ivec3(0)'];
const AIN = ['R[0].a', 'R[1].a', 'R[2].a', 'R[3].a', 'T.a', 'C.a', 'K.a', '0'];
const CMP = ['false', '<', '==', '<=', '>', '!=', '>=', 'true'];
const cmp = (f, a, b) => f === 0 || f === 7 ? CMP[f] : `(${a}${CMP[f]}${b})`;
const konst = (s, alpha) => {
  if (s < 8) return alpha ? `${Math.round(255 * (8 - s) / 8)}` : `ivec3(${Math.round(255 * (8 - s) / 8)})`;
  if (s >= 16) { const c = `Q[${s & 3}].${'rgba'[(s >> 2) & 3]}`; return alpha ? c : `ivec3(${c})`; }
  return s >= 12 && !alpha ? `Q[${s & 3}].rgb` : alpha ? '0' : 'ivec3(0)';
};
function combine(w, alpha) {
  const f = s => (w >> s) & 15, g = s => (w >> s) & 7, bias = (w >> 16) & 3, op = (w >> 18) & 1, scale = (w >> 20) & 3, V = alpha ? 'int' : 'ivec3';
  const [a, b, c, d] = alpha ? [13, 10, 7, 4].map(s => AIN[g(s)]) : [12, 8, 4, 0].map(s => CIN[f(s)]);
  let r;
  if (bias === 3) {
    const o = op ? '==' : '>', A = alpha ? 'cA' : `(${a}&255)`, B = alpha ? 'cB' : `(${b}&255)`;
    // Alpha compares look at the colour inputs too, except in per-component mode.
    const pick = (v, n) => n === 0 ? `${v}.r` : n === 1 ? `(${v}.r+${v}.g*256)` : `(${v}.r+${v}.g*256+${v}.b*65536)`;
    if (scale === 3) r = alpha ? `((${a}&255)${o}(${b}&255)?${c}&255:0)` : `ivec3(${op ? 'equal' : 'greaterThan'}(${A},${B}))*(${c}&255)`;
    else r = `(${pick(A, scale)}${o}${pick(B, scale)}?${c}&255:${V}(0))`;
    r = `${d}+${r}`;
  } else {
    const l = `(((${a}&255)<<8)+((${b}&255)-(${a}&255))*((${c}&255)+((${c}&255)>>7)))`, sh = scale === 1 ? 1 : scale === 2 ? 2 : 0, bi = ['0', '128', '-128'][bias];
    r = `((${d}+(${bi}))<<${sh})${op ? '-' : '+'}(((${l}<<${sh})+${scale === 3 ? 0 : op ? 127 : 128})>>8)`;
    if (scale === 3) r = `(${r})>>1`;
  }
  return `clamp(${r},${(w >> 19) & 1 ? '0,255' : '-1024,1023'})`;
}

export function fragmentShader(bp, xf) {
  const gen = bp[0], nt = xf[0x103f] & 15, stages = ((gen >> 10) & 15) + 1, ninds = (gen >> 16) & 7, used = new Set();
  let s = HEAD + 'in vec4 vC0,vC1; uniform highp sampler2D s[8]; out vec4 o;\n', m = '';
  for (let i = 0; i < Math.min(8, nt); i++) s += `in vec3 vT${i};\n`;
  const uv = (c, map) => c < nt ? `(vT${c}.xy/(${(xf[0x1040 + c] & 2) || (xf[0x1012] & 1) ? `vT${c}.z` : '1.'})*u[${U.tex + c}].xy)` : 'vec2(0)';
  const sample = (map, p) => { used.add(map); return `ivec4(texture(s[${map}],(${p})/u[${U.tex + map}].zw)*255.+.5)`; };
  const swap = n => { const a = bp[0xf6 + n * 2], b = bp[0xf7 + n * 2]; return [a & 3, (a >> 2) & 3, b & 3, (b >> 2) & 3].map(i => 'rgba'[i]).join(''); };
  for (let i = 0; i < 4; i++) m += `R[${i}]=ivec4(u[${U.tev + i}]);Q[${i}]=ivec4(u[${U.konst + i}]);\n`;
  for (let i = 0; i < ninds; i++) {
    const r = bp[0x27] >> (i * 6), sc = `u[${U.indScale + (i >> 1)}].${i & 1 ? 'zw' : 'xy'}`;
    m += `ivec3 I${i}=${sample(r & 7, `${uv((r >> 3) & 7)}*${sc}`)}.abg;\n`;
  }
  m += 'vec2 prev=vec2(0);\n';
  for (let i = 0; i < stages; i++) {
    const ord = bp[0x28 + (i >> 1)] >> (i & 1 ? 12 : 0), ce = bp[0xc0 + i * 2], ae = bp[0xc1 + i * 2], ks = bp[0xf6 + (i >> 1)] >> (i & 1 ? 14 : 4), iw = bp[0x10 + i];
    const chan = (ord >> 7) & 7, map = ord & 7, coord = (ord >> 3) & 7;
    let p = uv(coord);
    if (iw && (iw & 3) < ninds) {
      const fmt = (iw >> 2) & 3, bias = (iw >> 4) & 7, mid = (iw >> 9) & 15, wrap = [0, 256, 128, 64, 32, 16, 0.001], bits = [255, 31, 15, 7][fmt], bv = fmt ? 1 : -128;
      let off = 'vec2(0)';
      if (mid & 3) {
        const k = (mid & 3) - 1, v = `vec3(I${iw & 3}&${bits})+vec3(${[1, 2, 4].map(b => bias & b ? bv : 0).join()})`;
        if (mid < 4) off = `vec2(dot(u[${U.ind + k * 2}].xyz,${v}),dot(u[${U.ind + k * 2 + 1}].xyz,${v}))`;
        else off = `${uv(coord)}*(${v}).${mid < 8 ? 'x' : 'y'}*u[${U.ind + k * 2}].w/256.`;
      }
      const wr = (c, n) => n === 0 ? `p.${c}` : n === 6 ? '0.' : `mod(p.${c},${wrap[n]}.)`;
      m += `{vec2 p=${p}; p=vec2(${wr('x', (iw >> 13) & 7)},${wr('y', (iw >> 16) & 7)}); prev=p+${off}${(iw >> 20) & 1 ? '+prev' : ''};}\n`; p = 'prev';
    }
    m += `C=${chan < 2 ? `ivec4(vC${chan}*255.+.5)` : 'ivec4(0)'}.${swap(ae & 3)};\n`;
    m += (ord >> 6) & 1 ? `T=${sample(map, p)}.${swap((ae >> 2) & 3)};\n` : 'T=ivec4(255);\n';
    m += `K=ivec4(${konst(ks & 31)},${konst((ks >> 5) & 31, true)});\n`;
    if (((ae >> 16) & 3) === 3 && ((ae >> 20) & 3) !== 3) m += `cA=${CIN[(ce >> 12) & 15]}&255;cB=${CIN[(ce >> 8) & 15]}&255;\n`;
    m += `{ivec3 c=${combine(ce)}; int a=${combine(ae, true)}; R[${(ce >> 22) & 3}].rgb=c; R[${(ae >> 22) & 3}].a=a;}\n`;
  }
  // The last stage's destination is what reaches the pixel.
  const last = stages - 1, cd = (bp[0xc0 + last * 2] >> 22) & 3, ad = (bp[0xc1 + last * 2] >> 22) & 3;
  m += `ivec4 F=ivec4(R[${cd}].rgb,R[${ad}].a)&255;\n`;
  const at = bp[0xf3], f0 = (at >> 16) & 7, f1 = (at >> 19) & 7, op = (at >> 22) & 3, x = cmp(f0, 'F.a', `int(u[${U.misc}].x)`), y = cmp(f1, 'F.a', `int(u[${U.misc}].y)`);
  const pass = [`${x}&&${y}`, `${x}||${y}`, `${x}!=${y}`, `${x}==${y}`][op];
  if (!(f0 === 7 && f1 === 7 && op < 2)) m += `if(!(${pass}))discard;\n`;
  m += 'vec4 c=vec4(F)/255.;\n';
  const fsel = (bp[0xf1] >> 21) & 7;
  if (fsel) {
    m += `float z=gl_FragCoord.z*16777215.; float g=${(bp[0xf1] >> 20) & 1 ? `u[${U.fog}].x*z/16777216.` : `u[${U.fog}].x*16777216./(u[${U.fog}].y-z/u[${U.fog}].w)`}; g=clamp(g-u[${U.fog}].z,0.,1.);\n`;
    if (fsel === 4) m += 'g=1.-exp2(-8.*g);\n'; else if (fsel === 5) m += 'g=1.-exp2(-8.*g*g);\n';
    else if (fsel === 6) m += 'g=exp2(-8.*(1.-g));\n'; else if (fsel === 7) m += 'g=exp2(-8.*(1.-g)*(1.-g));\n';
    m += `c.rgb=mix(c.rgb,u[${U.fogColor}].rgb,g);\n`;
  }
  if (bp[0x42] & 256 && !(bp[0x41] & 1)) m += `c.a=u[${U.misc}].z;\n`; // shortcut: constant alpha with blending on is ignored
  return { source: split(s + `void main(){ ivec4 R[4],Q[4],T,C,K; ivec3 cA,cB;\n${m}o=c; }`), used: [...used] };
}
