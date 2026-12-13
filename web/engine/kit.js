/* Katha Mitra — shared 3D toolkit: math, colours, the glowing "bio" material,
   organic geometry (blobs, tubes, lathes), canvas text, and a pooled particle system. */
import * as THREE from 'three';
export { THREE };

/* ---------------- math ---------------- */
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = x => clamp(x, 0, 1);
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => { t = sat(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - Math.pow(1 - sat(t), 3);
export const easeIn = t => Math.pow(sat(t), 3);
export const easeBack = t => { t = sat(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export function rng(seed) {
  let a = (seed * 9301 + 49297) >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
/* piecewise ramp: where is x inside [a,b] → 0..1 */
export const seg = (x, a, b) => sat((x - a) / (b - a));
export const mix3 = (a, b, t, out = new THREE.Vector3()) => out.set(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));

/* ---------------- value noise (JS, for baking shapes) ---------------- */
function hash3(x, y, z, s) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a, b, d) => hash3(xi + a, yi + b, zi + d, s);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), u), x10 = lerp(c(0, 1, 0), c(1, 1, 0), u), x01 = lerp(c(0, 0, 1), c(1, 0, 1), u), x11 = lerp(c(0, 1, 1), c(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}
export const fbm3 = (x, y, z, s = 0) => .55 * vnoise3(x, y, z, s) + .3 * vnoise3(x * 2.1, y * 2.1, z * 2.1, s + 7) + .15 * vnoise3(x * 4.3, y * 4.3, z * 4.3, s + 13);

/* ---------------- colours ---------------- */
export const PALETTE = {
  cyan: '#3fe0ff', sky: '#7cc8ff', blue: '#4f7bff', dapi: '#5a78ff', navy: '#22306e', indigo: '#6a5cff',
  violet: '#9b7bff', purple: '#b45cff', magenta: '#ff4fd8', pink: '#ff6fa5', rose: '#ff8fb0', red: '#ff4a4a',
  blood: '#d42b3c', oxy: '#ff3d4e', deoxy: '#5d6dff', crimson: '#c2183a', orange: '#ff9a3c', amber: '#ffb52e',
  gold: '#ffd166', yellow: '#ffe45e', lime: '#b6ff4a', green: '#3dff99', leaf: '#5bd65b', forest: '#2e9e52',
  teal: '#2ee6c5', mint: '#9bffd8', white: '#f5f2ea', bone: '#efe5d0', cream: '#fff1d0', grey: '#9aa3ad',
  slate: '#5b6573', black: '#0b0d10', brown: '#a8743f', wood: '#7a5230', skin: '#e2a982', tan: '#d9b48f',
  chlorophyll: '#4cff6a', fat: '#ffe08a', nerve: '#ffd36b', muscle: '#e05a5a', bacteria: '#7dff6b', virus: '#ff5cf0'
};
const _c = new THREE.Color();
export function col(c, def = '#7fd3ff') {
  if (c == null || c === '') c = def;
  if (c && c.isColor) return c.clone();
  if (Array.isArray(c)) return new THREE.Color(c[0], c[1], c[2]);
  if (typeof c === 'string' && PALETTE[c.toLowerCase()]) c = PALETTE[c.toLowerCase()];
  try { return new THREE.Color(c); } catch (e) { return new THREE.Color(def); }
}
export function hexOf(c) { return '#' + col(c).getHexString(); }

/* ---------------- shared uniforms (lit by the current world) ---------------- */
export const U = {
  uTime: { value: 0 },
  uKeyDir: { value: V3(.45, .75, .5).normalize() }, uKeyCol: { value: new THREE.Color(1, 1, 1) },
  uFillDir: { value: V3(-.6, -.25, -.55).normalize() }, uFillCol: { value: new THREE.Color(.25, .32, .5) },
  uAmb: { value: new THREE.Color(.07, .08, .11) }, uRimCol: { value: new THREE.Color(.55, .8, 1) },
  uFogCol: { value: new THREE.Color(0, 0, 0) }, uFogDen: { value: .025 }, uRimK: { value: 1 }
};

/* ---------------- GLSL ---------------- */
export const GL_NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
/* cellular (Voronoi) — returns distance to nearest edge-ish */
vec2 cells(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=hash22(i+g); vec2 r=g+o-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1), sqrt(d2)-sqrt(d1)); }
`;

const BIO_VS = `
uniform float uTime, uWob, uWobF, uSeed; uniform vec3 uDiv;
varying vec3 vW, vN, vL, vCol; varying vec2 vUv;
${GL_NOISE}
void main(){
  vec3 p=position; vec3 n=normal;
  if(uDiv.x+uDiv.y+uDiv.z>0.){
    p.x*=1.+.6*uDiv.x; p.yz*=1.-.1*uDiv.x;
    float w=exp(-p.x*p.x*5.); p.yz*=1.-uDiv.y*.985*w;
    p.x+=sign(p.x)*uDiv.z*.55;
  }
  if(uWob>0.){ float k=snoise(p*uWobF+vec3(uSeed,uSeed*.7,uTime*.25)); p+=n*k*uWob; }
  vL=p; vUv=uv;
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  vCol=vec3(1.);
  #ifdef USE_INSTANCING_COLOR
  vCol=instanceColor;
  #endif
  vec4 wp=m*vec4(p,1.); vW=wp.xyz; vN=normalize(mat3(m)*n);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const BIO_FS = `
uniform float uTime, uRim, uRimPow, uGlow, uHi, uOpacity, uFade, uSpec, uPatK, uPatS, uAlphaMin, uFogDen, uRimK, uSeed, uBack;
uniform int uPat; uniform vec3 uColor, uColor2, uRimTint, uKeyDir, uKeyCol, uFillDir, uFillCol, uAmb, uRimCol, uFogCol; uniform vec4 uCut;
varying vec3 vW, vN, vL, vCol; varying vec2 vUv;
${GL_NOISE}
void main(){
  if(uCut.w>-900.){ if(dot(vL,uCut.xyz)>uCut.w) discard; }
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
  float nv=dot(N,V); float back=0.;
  if(nv<0.){ N=-N; nv=-nv; back=1.; }
  vec3 alb=uColor*vCol;
  if(uPat==1){ vec2 c=cells(vL.xy*uPatS+vL.z*.7*uPatS+uSeed); float e=1.-smoothstep(.0,.09,c.y); alb=mix(alb,uColor2,e*uPatK); alb*=1.-.25*uPatK*smoothstep(.2,.7,c.x); }
  else if(uPat==2){ float s=abs(fract(vL.y*uPatS+snoise(vL*1.3)*.15)-.5); alb=mix(alb,uColor2,smoothstep(.32,.5,s)*uPatK); }
  else if(uPat==3){ float n=snoise(vL*uPatS+uSeed)*.5+.5; alb=mix(alb,uColor2,n*uPatK); }
  else if(uPat==4){ float n=abs(snoise(vL*uPatS+uSeed)); float g=smoothstep(.0,.16,n); alb=mix(uColor2,alb,mix(1.,g,uPatK)); }
  else if(uPat==5){ vec2 c=cells(vec2(atan(vL.z,vL.x)*1.8,vL.y*1.6)*uPatS); alb=mix(alb,uColor2,(1.-smoothstep(.15,.3,c.x))*uPatK); }
  float wrap=max((dot(N,uKeyDir)+.35)/1.35,0.);
  vec3 c=alb*(uAmb*1.6+uKeyCol*wrap*.85+uFillCol*max(dot(N,uFillDir),0.)*.7);
  float fr=pow(1.-nv,uRimPow);
  c+=uRimTint*uRimCol*fr*uRim*uRimK;
  c+=uKeyCol*pow(max(dot(reflect(-V,N),uKeyDir),0.),36.)*uSpec;
  c+=alb*uGlow;
  c+=(alb*.8+.25)*uHi*(1.15+.55*sin(uTime*5.5));
  if(back>.5) c*=uBack;
  float d=length(vW-cameraPosition); c=mix(c,uFogCol,1.-exp(-d*uFogDen));
  #ifdef TRANSLUCENT
  float a=clamp(mix(uAlphaMin,1.,fr)*uOpacity*uFade+uHi*.12,0.,1.);
  gl_FragColor=vec4(c,a);
  #else
  if(uFade<.999 && ign(gl_FragCoord.xy)>uFade) discard;
  gl_FragColor=vec4(c,1.);
  #endif
}`;

const PAT = { none: 0, cells: 1, stripes: 2, noise: 3, folds: 4, dots: 5 };
/* The one material most actors use: soft wrap light, fluorescent rim, glow, highlight pulse,
   optional organic wobble, procedural patterns, a cut plane and a dithered fade. */
export function bioMat(o = {}) {
  const u = {
    uColor: { value: col(o.color) }, uColor2: { value: col(o.color2 || o.color) }, uRimTint: { value: col(o.rimColor || o.color) },
    uRim: { value: o.rim ?? .9 }, uRimPow: { value: o.rimPow ?? 2.4 }, uGlow: { value: o.glow ?? .08 }, uHi: { value: 0 },
    uOpacity: { value: o.opacity ?? 1 }, uFade: { value: 1 }, uSpec: { value: o.spec ?? .35 }, uPat: { value: PAT[o.pattern] || 0 },
    uPatK: { value: o.patK ?? .6 }, uPatS: { value: o.patScale ?? 3 }, uWob: { value: o.wobble ?? 0 }, uWobF: { value: o.wobbleFreq ?? 1.6 },
    uSeed: { value: o.seed ?? Math.random() * 20 }, uAlphaMin: { value: o.alphaMin ?? .12 }, uDiv: { value: V3() },
    uCut: { value: new THREE.Vector4(0, 0, 1, -999) }, uBack: { value: o.back ?? .5 }
  };
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, u), vertexShader: BIO_VS, fragmentShader: BIO_FS,
    transparent: !!o.translucent, depthWrite: o.depthWrite ?? !o.translucent, side: THREE.DoubleSide,
    defines: o.translucent ? { TRANSLUCENT: 1 } : {}, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  m.userData.bio = true; m.userData.baseGlow = u.uGlow.value;
  return m;
}
/* simple additive glow material for lines, rays and halos */
export function glowLineMat(color, opacity = .8) {
  return new THREE.LineBasicMaterial({ color: col(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.45, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); _glowTex = new THREE.CanvasTexture(c); return _glowTex;
}
export function glowSprite(color, size = 1, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: col(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); s.userData.glow = true; return s;
}

/* ---------------- geometry ---------------- */
/* icosphere displaced by baked noise: organic, deterministic */
export function blobGeo(r = 1, detail = 4, amp = .12, freq = 1.4, seed = 1, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const k = 1 + amp * (fbm3(n.x * freq + seed, n.y * freq, n.z * freq, seed) * 2 - 1);
    v.copy(n).multiplyScalar(r * k); v.x *= sx; v.y *= sy; v.z *= sz; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/* tube along points with radius function r(u) */
export function tubeGeo(pts, radius = .1, o = {}) {
  const seg = o.seg || 64, rad = o.rad || 10, closed = !!o.closed;
  const curve = typeof pts.getPoint === "function" ? pts : new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(p[0], p[1], p[2])), closed, 'catmullrom', o.tension ?? .5);
  const fr = curve.computeFrenetFrames(seg, closed), pos = [], nor = [], uv = [], idx = [];
  const rf = typeof radius === 'function' ? radius : () => radius;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, P = curve.getPointAt(u), N = fr.normals[i], B = fr.binormals[i], r = rf(u);
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * TAU, s = Math.sin(a), c = -Math.cos(a);
      const nx = c * N.x + s * B.x, ny = c * N.y + s * B.y, nz = c * N.z + s * B.z;
      pos.push(P.x + r * nx, P.y + r * ny, P.z + r * nz); nor.push(nx, ny, nz); uv.push(u, j / rad);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData.curve = curve; return g;
}
export function curveOf(pts, closed = false, tension = .5) { return new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(p[0], p[1], p[2])), closed, 'catmullrom', tension); }
export function latheGeo(profile, seg = 48) { return new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg); }
/* mesh helper */
export function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
export function group(...kids) { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; }
/* instanced mesh from a list of matrices */
export function instanced(geo, mat, n, fn) {
  const m = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  const set = (i, x, y, z, sc = 1, rx = 0, ry = 0, rz = 0, sy, sz) => { e.set(rx, ry, rz); q.setFromEuler(e); p.set(x, y, z); s.set(sc, sy ?? sc, sz ?? sc); M.compose(p, q, s); m.setMatrixAt(i, M); };
  for (let i = 0; i < n; i++) fn(i, set);
  m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.userData.set = set; return m;
}
/* random point on a sphere */
export function onSphere(r, R) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); return V3(Math.cos(a) * s * R, u * R, Math.sin(a) * s * R); }
export function inSphere(r, R) { const v = onSphere(r, 1); return v.multiplyScalar(R * Math.cbrt(r())); }

/* ---------------- canvas text ---------------- */
export const FONTS = {
  display: '"Newsreader","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif',
  sans: '"Instrument Sans","Avenir Next","Helvetica Neue",Helvetica,Arial,sans-serif',
  mono: '"IBM Plex Mono",ui-monospace,"SF Mono",Menlo,monospace'
};
/* draws wrapped text blocks onto a canvas and returns {tex, w, h} sized in canvas px */
export function textCanvas(blocks, o = {}) {
  const S = o.scale || 2, W = (o.width || 520) * S, pad = (o.pad ?? 26) * S;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const lines = [];
  g.textBaseline = 'top';
  for (const b of blocks) {
    const size = (b.size || 22) * S; g.font = `${b.weight || 400} ${size}px ${FONTS[b.font || 'sans']}`;
    const maxW = W - pad * 2 - (b.indent || 0) * S;
    const words = String(b.text ?? '').split(/\s+/); let line = '';
    const out = [];
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    if (line || !out.length) out.push(line);
    out.forEach((t, i) => lines.push({ t, b, size, first: i === 0 }));
  }
  let H = pad; for (const L of lines) H += L.size * (L.b.lh || 1.28) + (L.first && L.b.gap ? L.b.gap * S : 0);
  H += pad - (lines.length ? lines[lines.length - 1].size * .2 : 0);
  if (o.minH) H = Math.max(H, o.minH * S);
  c.width = W; c.height = Math.ceil(H);
  g.textBaseline = 'top';   // resizing a canvas resets its context state
  if (o.bg !== false) {
    const r = 18 * S; g.beginPath(); g.roundRect ? g.roundRect(1, 1, W - 2, c.height - 2, r) : g.rect(1, 1, W - 2, c.height - 2);
    g.fillStyle = o.bg || 'rgba(8,14,24,.62)'; g.fill();
    g.lineWidth = 1.5 * S; g.strokeStyle = o.border || 'rgba(160,220,255,.35)'; g.stroke();
    if (o.accent) { g.fillStyle = o.accent; g.fillRect(pad, pad * .55, 34 * S, 2.5 * S); }
  }
  let y = pad + (o.accent ? 8 * S : 0);
  for (const L of lines) {
    if (L.first && L.b.gap) y += L.b.gap * S;
    g.font = `${L.b.weight || 400} ${L.size}px ${FONTS[L.b.font || 'sans']}`; g.fillStyle = L.b.color || '#eef6ff';
    let x = pad + (L.b.indent || 0) * S;
    if (L.b.align === 'center') { g.textAlign = 'center'; x = W / 2; } else g.textAlign = 'left';
    if (L.first && L.b.bullet) { g.fillStyle = L.b.bulletColor || '#7fe3ff'; g.fillText('•', x - 16 * S, y); g.fillStyle = L.b.color || '#eef6ff'; }
    g.fillText(L.t, x, y); y += L.size * (L.b.lh || 1.28);
  }
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, w: c.width / S, h: c.height / S, canvas: c };
}
/* a flat panel showing canvas text; height in world units */
export function textPanel(blocks, o = {}) {
  const t = textCanvas(blocks, o), h = o.height || (t.h / 100) * (o.k || 1), w = h * t.w / t.h;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.userData.panel = { w, h }; m.renderOrder = o.renderOrder ?? 30; m.userData.fadeBasic = true; return m;
}
/* small label sprite that always faces the camera */
export function textSprite(text, o = {}) {
  const t = textCanvas([{ text, size: o.size || 26, weight: o.weight || 500, color: o.color || '#f2f7ff', font: o.font || 'sans', align: 'center' }], { width: o.width || Math.max(80, String(text).length * (o.size || 26) * .62 + 40), pad: o.pad ?? 10, bg: o.bg ?? 'rgba(6,10,18,.55)', border: o.border ?? 'rgba(255,255,255,.18)' });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true }));
  const h = o.height || .22; s.scale.set(h * t.w / t.h, h, 1); s.renderOrder = 40; s.userData.fadeBasic = true; return s;
}

/* ---------------- pooled particles (one instanced quad mesh) ---------------- */
export function makeParticles(scene, N = 1600) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  const A = {}, add = (n, s) => { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); A[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); };
  add('aP', 3); add('aV', 3); add('aT', 4); add('aC', 4); add('aM', 4);
  for (let i = 0; i < N; i++) A.aT.array[i * 4] = -1e6, A.aT.array[i * 4 + 1] = 1;
  g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFogCol: U.uFogCol, uFogDen: U.uFogDen }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aP,aV; attribute vec4 aT,aC,aM; uniform float uTime; varying vec2 vUv; varying vec4 vC; varying float vK, vD;
      void main(){ float age=uTime-aT.x, k=age/aT.y; vUv=position.xy*2.; vK=k; vC=aC;
        if(age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float dr=aM.y; float tt=dr>0.?(1.-exp(-dr*age))/dr:age;
        vec3 c=aP+aV*tt+vec3(0.,-.5*aM.x*age*age,0.);
        float s=mix(aT.z,aT.w,k);
        vec4 mv=viewMatrix*vec4(c,1.); vD=-mv.z; mv.xy+=position.xy*s;
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uFogCol; uniform float uFogDen; varying vec2 vUv; varying vec4 vC; varying float vK, vD;
      void main(){ float r=length(vUv); if(r>1.) discard;
        float a=pow(1.-r,2.2)*smoothstep(0.,.08,vK)*(1.-smoothstep(.55,1.,vK))*vC.a;
        a*=exp(-vD*uFogDen*.8);
        gl_FragColor=vec4(vC.rgb*a,0.); }`
  });
  const msh = new THREE.Mesh(g, m); msh.frustumCulled = false; msh.renderOrder = 50; scene.add(msh);
  let head = 0, dirty = false;
  function spawn(x, y, z, vx, vy, vz, life, s0, s1, color, alpha = 1, grav = 0, drag = 0) {
    const i = head; head = (head + 1) % N; const c = col(color);
    A.aP.array.set([x, y, z], i * 3); A.aV.array.set([vx, vy, vz], i * 3);
    A.aT.array.set([U.uTime.value, life, s0, s1], i * 4); A.aC.array.set([c.r, c.g, c.b, alpha], i * 4);
    A.aM.array.set([grav, drag, 0, 0], i * 4); dirty = true;
  }
  function burst(p, color, n = 24, speed = 1, size = .12, life = 1.2) {
    for (let i = 0; i < n; i++) { const d = onSphere(Math.random, 1); spawn(p.x, p.y, p.z, d.x * speed * (.4 + Math.random()), d.y * speed * (.4 + Math.random()), d.z * speed * (.4 + Math.random()), life * (.6 + Math.random() * .6), size, size * .2, color, 1, 0, 1.6); }
  }
  function flush() { if (dirty) { for (const k in A) A[k].needsUpdate = true; dirty = false; } }
  function clear() { for (let i = 0; i < N; i++) A.aT.array[i * 4] = -1e6; dirty = true; }
  return { spawn, burst, flush, clear, mesh: msh, N };
}

/* ---------------- disposal ---------------- */
export function disposeTree(o) {
  o.traverse(n => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) { const ms = Array.isArray(n.material) ? n.material : [n.material]; for (const m of ms) { if (m.map && m.map !== _glowTex) m.map.dispose(); m.dispose(); } }
  });
}
