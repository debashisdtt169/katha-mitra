/* Katha Mitra film player: plays a story JSON as an interactive 3D film.
   Scenes → beats (headline + paragraph + actions), one continuous camera, world presets, labels, sound, NEET quiz. */
import { THREE, U, V3, clamp, lerp, sat, ease, easeBack, easeOut, rng, col, hexOf, makeParticles, disposeTree, PALETTE } from './kit.js';
import { makePost } from './post.js';
import { WORLDS, flatWorld, blendWorld, makeStage } from './worlds.js';
import { AU } from './audio.js';
import { ACTORS, resolveType, resolveParams } from './registry.js';
import './actors/index.js';

const SLOTS = {
  center: [0, 0, 0], middle: [0, 0, 0], left: [-1.9, 0, 0], right: [1.9, 0, 0], back: [0, 0, -3.2], front: [0, 0, 2.2],
  up: [0, 2.1, 0], above: [0, 2.1, 0], top: [0, 2.1, 0], down: [0, -1.9, 0], below: [0, -1.9, 0], bottom: [0, -1.9, 0],
  'far-left': [-3.8, 0, 0], 'far-right': [3.8, 0, 0], 'left-back': [-2.6, 0, -2.4], 'right-back': [2.6, 0, -2.4],
  'top-left': [-2.6, 1.8, 0], 'top-right': [2.6, 1.8, 0], 'bottom-left': [-2.6, -1.7, 0], 'bottom-right': [2.6, -1.7, 0],
  'left-front': [-2.2, 0, 1.8], 'right-front': [2.2, 0, 1.8]
};
const SHOT_DIST = { orbit: 1.2, still: 1.2, front: 1.2, side: 1.2, push: 1, pull: 1, close: 1.25, wide: 1.9, top: 1.25, low: 1.2, track: 1.4, pan: 1.15, fly: 1, dolly: 1 };
const WORDS = s => s ? String(s).trim().split(/\s+/).length : 0;
const readTime = b => clamp((WORDS(b.h) + WORDS(b.p)) * .3 + 4.5, 7.5, 24);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const hashStr = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 100000; };
const norm = s => String(s || '').toLowerCase().replace(/[\s_\-.]+/g, '');

/* ---------------- story normalisation: tolerant of hand-written and generated scripts ---------------- */
const SPEC_KEYS = new Set(['id', 'type', 'at', 'size', 'params', 'label', 'hidden', 'rot', 'spin', 'bob', 'sub']);
export function normalizeStory(src) {
  const s = JSON.parse(JSON.stringify(src || {}));
  s.title = s.title || 'Untitled film'; s.scenes = Array.isArray(s.scenes) ? s.scenes : [];
  let world = 'void';
  s.scenes = s.scenes.filter(Boolean).map((sc, i) => {
    sc.world = WORLDS[sc.world] ? sc.world : world; world = sc.world;
    sc.actors = (Array.isArray(sc.actors) ? sc.actors : []).filter(a => a && (a.type || a.id)).map((a, j) => {
      const o = { id: String(a.id || (a.type + '_' + j)), type: a.type || 'card', at: a.at, size: Number(a.size) > 0 ? Number(a.size) : 1, params: Object.assign({}, a.params || {}), label: a.label, sub: a.sub, hidden: !!a.hidden, rot: a.rot, spin: Number(a.spin) || 0, bob: Number(a.bob) || 0 };
      for (const k in a) if (!SPEC_KEYS.has(k)) o.params[k] = a[k];
      return o;
    });
    sc.beats = (Array.isArray(sc.beats) && sc.beats.length ? sc.beats : [{ h: '', p: '' }]).map(b => typeof b === 'string' ? { h: b, p: '' } : Object.assign({ h: '', p: '' }, b, { do: Array.isArray(b.do) ? b.do.filter(Boolean) : (b.do ? [b.do] : []) }));
    sc.shot = typeof sc.shot === 'string' ? { type: sc.shot } : (sc.shot || {});
    if (sc.interact && typeof sc.interact === 'string') sc.interact = { type: sc.interact };
    sc.hud = sc.hud ?? sc.time ?? sc.stage ?? ''; sc.loc = sc.loc ?? '';
    return sc;
  });
  if (!s.scenes.length) s.scenes.push({ world: 'void', actors: [{ id: 'c', type: 'card', params: { title: s.title, text: 'This film has no scenes yet.' } }], beats: [{ h: s.title, p: '' }], shot: {} });
  s.quiz = Array.isArray(s.quiz) ? s.quiz.filter(q => q && (q.q || q.assertion) && Array.isArray(q.options || ['', '', '', ''])) : [];
  return s;
}

const TEMPLATE = (s) => `
<canvas class="gl" aria-label="${esc(s.title)}, an interactive 3D film"></canvas>
<div class="hud">
  <div class="stage"><div class="stageT"></div><div class="loc"></div></div>
  <div class="tools">
    <button class="auto" type="button" aria-label="Pause or resume auto-play" title="Auto-play (A)"><svg viewBox="0 0 16 16"><path class="pa" d="M5 3v10M11 3v10"/><path class="pl" d="M5 3l8 5-8 5z"/></svg></button>
    <button class="mute" type="button" aria-label="Sound on or off" title="Sound (M)"><i><b></b><b></b><b></b><b></b></i></button>
    <button class="close" type="button" aria-label="Close film" title="Close (Esc)"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
  </div>
  <div class="labels"></div>
  <div class="info"><h4></h4><p></p></div>
  <div class="cap">
    <div class="stepchip"></div>
    <p class="line" aria-live="polite"></p>
    <p class="small"></p>
    <div class="more"><div class="pips" aria-hidden="true"></div><span class="cue"></span></div>
    <div class="ctl slider"><span class="ca hot"></span><input class="rng" type="range" min="0" max="1000" value="0"><span class="cb"></span></div>
    <div class="ctl stepper"><span class="sl">Step</span><input class="rng" type="range" min="0" max="5" step="1" value="0"><span class="n">0 / 5</span></div>
    <div class="tog"><button type="button" data-v="0"></button><button type="button" data-v="1"></button></div>
    <div class="endbar"></div>
    <div class="nav"><button class="back" type="button" aria-label="Previous" disabled>&#8249;</button><div class="ticks"></div><span class="hint"></span></div>
  </div>
</div>
<div class="loader">
  <button class="closeL" type="button" aria-label="Close"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
  <div class="kick">${esc(s.kicker || '')}</div>
  <h1>${titleHTML(s)}</h1>
  <p class="sub">${esc(s.pitch || '')}</p>
  <div class="prog"><div class="bar"></div></div>
  <div class="step"><span class="stepName">Checking your device</span><span class="stepPct">0%</span></div>
  <button class="begin" type="button" disabled>Begin</button>
  <div class="note">Tap or press space to continue. Swipe or press ← to go back.</div>
</div>
<div class="quiz" role="dialog" aria-label="Practice questions"><div class="qbox"></div></div>`;
function titleHTML(s) {
  const t = esc(s.title), em = s.titleEm ? esc(s.titleEm) : '';
  if (em && t.includes(em)) { const i = t.lastIndexOf(em); return t.slice(0, i) + '<em>' + em + '</em>' + t.slice(i + em.length); }
  const w = t.split(' '); if (w.length > 1) { const last = w.pop(); return w.join(' ') + ' <em>' + last + '</em>'; } return '<em>' + t + '</em>';
}

export async function createPlayer(host, story, opts = {}) {
  const S = normalizeStory(story);
  const el = document.createElement('div'); el.className = 'km'; el.innerHTML = TEMPLATE(S); host.appendChild(el);
  const $ = q => el.querySelector(q);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 620;
  const Q = MOBILE ? { dpr: 1.75, scale: .8, bloom: 4, fxaa: false, msaa: false, pcap: 900 } : { dpr: 2, scale: 1, bloom: 5, fxaa: false, msaa: true, pcap: 1800 };
  const canvas = $('canvas.gl');
  let renderer, GLOK = true;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: !!opts.preserve }); }
  catch (e) { GLOK = false; }
  const fail = msg => { $('.stepName').textContent = msg; $('.stepPct').textContent = ''; $('.note').textContent = 'This film needs WebGL 2. Try a current Chrome, Safari or Firefox.'; };
  if (!GLOK || !renderer.capabilities.isWebGL2) { fail('This browser could not start 3D graphics'); return { destroy() { el.remove(); } }; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr)); renderer.autoClear = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .05, 900); scene.add(camera);
  const Post = makePost(renderer, Q);
  const stage = makeStage(scene, MOBILE); stage.setPR(renderer.getPixelRatio());
  const P = makeParticles(scene, Q.pcap);
  const world = { from: flatWorld(S.scenes[0].world), to: flatWorld(S.scenes[0].world), k: 1, cur: null };
  world.cur = blendWorld(world.from, world.to, 1);
  const actorsRoot = new THREE.Group(); scene.add(actorsRoot);

  /* ---------------- actors ---------------- */
  const _v = V3(), _v2 = V3(), _box = new THREE.Box3(), _sph = new THREE.Sphere();
  class Actor {
    constructor(spec) {
      const r = resolveType(spec.type, spec.params);
      this.spec = spec; this.def = r.def; this.known = r.known; this.id = spec.id; this.type = r.def.name;
      this.p = resolveParams(this.def, r.params);
      this.state = {}; this.tw = {}; this.hi = new Map(); this.dead = false;
      for (const [k, s] of Object.entries(this.def.params)) if (s.t === 'num' || s.t === 'bool') this.state[k] = +this.p[k];
      this.ctx = { actor: this, rng: rng(hashStr(this.id + this.type)), P, U, camera, sfx: (n, k) => AU.sfx(n, k), world: () => world.cur, find: id => getActor(id), time: () => ST.t };
      try { this.b = this.def.build(this.p, this.ctx); }
      catch (e) { console.error('actor build failed', spec.type, e); this.b = ACTORS.card.build(resolveParams(ACTORS.card, { title: String(spec.label || spec.type), text: '' }), this.ctx); }
      this.node = new THREE.Group(); this.node.add(this.b.root); actorsRoot.add(this.node);
      this.parts = this.b.parts || {};
      this.mats = []; this.basics = [];
      this.node.traverse(n => {
        const ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : [];
        for (const m of ms) { if (m.userData && m.userData.bio) this.mats.push(m); else { m.userData.baseOpacity = m.userData.baseOpacity ?? (m.opacity ?? 1); m.transparent = true; this.basics.push(m); } }
      });
      for (const [name, o] of Object.entries(this.parts)) if (o && o.isObject3D) o.traverse(n => { if (n.isMesh && !n.userData.part) n.userData.part = name; });
      this.node.traverse(n => { if (n.isMesh) n.userData.actor = this; });
      this.size = spec.size; this.sizeT = spec.size; this.pos = V3(); this.posT = V3(); this.vk = 0; this.vt = spec.hidden ? 0 : 1;
      this.spin = spec.spin || 0; this.bob = spec.bob || 0; this.rot = V3(); this.ang = 0; this.pulseT = -9;
      if (Array.isArray(spec.rot)) this.rot.set(...spec.rot.map(d => (+d || 0) * Math.PI / 180));
      this.R0 = (this.b.radius || this.def.radius || 1);
      this.setFade(0);
    }
    get R() { return this.R0 * this.size; }
    place(at, snap) {
      let p = null;
      if (Array.isArray(at) && at.length >= 2) p = V3(+at[0] || 0, +at[1] || 0, +at[2] || 0);
      else if (typeof at === 'string') { const s = SLOTS[at.toLowerCase().replace(/\s+/g, '-')]; if (s) p = V3(...s); }
      if (!p) p = this.auto || V3();
      this.posT.copy(p); if (snap) this.pos.copy(p);
    }
    tween(k, v, dur = 2.5, e = 'inout', delay = 0) {
      if (!(k in this.state)) { if (this.b.set) this.b.set(k, v); return; }
      v = typeof v === 'boolean' ? +v : +v; if (!Number.isFinite(v)) return;
      const s = this.def.params[k]; if (s && s.min != null) v = Math.max(s.min, v); if (s && s.max != null) v = Math.min(s.max, v);
      if (dur <= 0 && delay <= 0) { this.state[k] = v; delete this.tw[k]; return; }
      this.tw[k] = { from: this.state[k], to: v, t: -delay, dur: Math.max(dur, .01), e };
    }
    findPart(name) {
      if (!name) return null; const n = norm(name);
      const keys = Object.keys(this.parts);
      let k = keys.find(x => norm(x) === n) || keys.find(x => norm(x) === n.replace(/s$/, '')) || keys.find(x => norm(x).replace(/s$/, '') === n.replace(/s$/, ''))
        || keys.find(x => norm(x).startsWith(n) || n.startsWith(norm(x))) || keys.find(x => norm(x).includes(n) || n.includes(norm(x)));
      if (!k && /mitochondri/.test(n)) k = keys.find(x => /mitochondri/.test(norm(x)));
      return k ? { key: k, obj: this.parts[k] } : null;
    }
    partPos(name, out = V3()) {
      const f = this.findPart(name);
      if (!f) return out.copy(this.node.position).add(_v2.set(0, 0, 0));
      const o = f.obj;
      if (typeof o === 'function') { o(out); return this.b.root.localToWorld(out); }
      if (o && o.isVector3) return this.b.root.localToWorld(out.copy(o));
      if (o && o.isObject3D) {
        if (!o.userData._c) { o.updateWorldMatrix(true, true); _box.setFromObject(o, true); if (_box.isEmpty()) { o.getWorldPosition(out); o.userData._c = o.worldToLocal(out.clone()); o.userData._r = .1; } else { _box.getBoundingSphere(_sph); o.userData._c = o.worldToLocal(_sph.center.clone()); const ws = new THREE.Vector3(); o.getWorldScale(ws); o.userData._r = _sph.radius / Math.max(ws.x, 1e-4); } }
        o.localToWorld(out.copy(o.userData._c));
        // a shell (membrane, wall) centred on the actor: pin its label to the rim nearest the camera's upper right
        const ws = V3(); o.getWorldScale(ws); const pr = (o.userData._r || 0) * ws.x;
        if (pr > this.R * .55 && out.distanceTo(this.node.position) < pr * .3) {
          const right = V3(1, 0, 0).applyQuaternion(camera.quaternion), up = V3(0, 1, 0).applyQuaternion(camera.quaternion);
          out.addScaledVector(right.add(up).normalize(), pr * .8);
        }
        return out;
      }
      return out.copy(this.node.position);
    }
    partR(name) {
      const f = this.findPart(name); if (!f) return this.R;
      if (f.obj && f.obj.isObject3D) { this.partPos(name); const ws = V3(); f.obj.getWorldScale(ws); return Math.max((f.obj.userData._r || .2) * ws.x, .04); }
      return this.R * .25;
    }
    glow(name, on = true) { const f = name ? this.findPart(name) : null; const key = f ? f.key : '*'; if (on) this.hi.set(key, { t: 0, obj: f ? f.obj : null }); else this.hi.delete(key); }
    setFade(k) {
      for (const m of this.mats) m.uniforms.uFade.value = k;
      for (const m of this.basics) m.opacity = m.userData.baseOpacity * k;
    }
    update(t, dt) {
      for (const k in this.tw) {
        const w = this.tw[k]; w.t += dt; if (w.t < 0) continue;
        const x = sat(w.t / w.dur), e = w.e === 'linear' ? x : w.e === 'out' ? easeOut(x) : w.e === 'back' ? easeBack(x) : ease(x);
        this.state[k] = lerp(w.from, w.to, e); if (x >= 1) delete this.tw[k];
      }
      const vs = this.vt > this.vk ? 1.25 : 1.6; this.vk = this.vt > this.vk ? Math.min(this.vt, this.vk + dt * vs) : Math.max(this.vt, this.vk - dt * vs);
      this.size = lerp(this.size, this.sizeT, 1 - Math.exp(-dt * 2.2)); this.pos.lerp(this.posT, 1 - Math.exp(-dt * 2.2));
      const pop = this.vt > 0 ? easeBack(this.vk) : ease(this.vk);
      const pulse = Math.max(0, 1 - (t - this.pulseT) / .5); const pk = 1 + Math.sin(pulse * Math.PI) * .12;
      this.node.scale.setScalar(Math.max(this.size * (.55 + .45 * pop) * pk, 1e-4));
      this.node.position.copy(this.pos); if (this.bob) this.node.position.y += Math.sin(t * .8 + this.ang) * this.bob * .15;
      this.ang += dt * this.spin * Math.PI / 180;
      this.node.rotation.set(this.rot.x, this.rot.y + this.ang, this.rot.z);
      this.node.visible = this.vk > .002; this.setFade(ease(this.vk));
      // highlight pulses
      if (this.hiOn || this.hi.size) {
        this.hiOn = this.hi.size > 0;
        const target = new Set();
        for (const [key, h] of this.hi) { h.t += dt; const objs = h.obj && h.obj.isObject3D ? [h.obj] : [this.node]; for (const o of objs) o.traverse(n => { if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m.userData.bio && target.add(m)); }); }
        for (const m of this.mats) { const v = target.has(m) ? 1 : 0; m.uniforms.uHi.value = lerp(m.uniforms.uHi.value, v * .55, 1 - Math.exp(-dt * 6)); }
      }
      if (this.node.visible && this.b.update) this.b.update(t, dt, this.state, this);
    }
    dispose() { this.dead = true; actorsRoot.remove(this.node); disposeTree(this.node); if (this.b.dispose) this.b.dispose(); }
  }

  /* ---------------- scene state ---------------- */
  const ST = { i: -1, beat: 0, t: 0, beatT: 0, k: 1, trans: 3, veil: false, swapped: true, autoAt: 9, idle: 0, live: false, q: [], step: 0, auto: true, cueDone: false, ended: false };
  let actors = new Map(), dying = [];
  const cur = () => S.scenes[ST.i];
  const after = (sec, fn) => ST.q.push({ t: ST.t + sec, fn });
  const getActor = id => { if (!id) return null; let a = actors.get(id); if (a) return a; const n = norm(id); for (const [k, v] of actors) if (norm(k) === n) return v; return null; };
  function splitOn(on) { if (!on) return [null, null]; const s = String(on); const i = s.indexOf('.'); return i < 0 ? [s, null] : [s.slice(0, i), s.slice(i + 1)]; }
  function autoLayout(specs) {
    const free = specs.filter(s => s.at == null && !/^(flow|arrow)$/.test(resolveType(s.type).def.name));
    if (free.length < 2) return {};
    const rad = free.map(s => (resolveType(s.type, s.params).def.radius || 1) * s.size);
    const gap = .5, total = rad.reduce((a, r) => a + 2 * r, 0) + gap * (free.length - 1); let x = -total / 2; const out = {};
    free.forEach((s, i) => { x += rad[i]; out[s.id] = V3(x, 0, 0); x += rad[i] + gap; });
    return out;
  }
  function discreteKey(spec) { const r = resolveType(spec.type, spec.params), p = resolveParams(r.def, r.params), o = {}; for (const [k, s] of Object.entries(r.def.params)) if (s.t !== 'num' && s.t !== 'bool') o[k] = p[k]; return r.def.name + JSON.stringify(o); }
  function buildScene(sc, snap) {
    const auto = autoLayout(sc.actors), next = new Map();
    for (const spec of sc.actors) {
      let a = actors.get(spec.id);
      if (a && !snap && a.dkey === discreteKey(spec)) {
        a.spec = spec; a.sizeT = spec.size; a.vt = spec.hidden ? 0 : 1; a.spin = spec.spin || 0; a.bob = spec.bob || 0;
        if (Array.isArray(spec.rot)) a.rot.set(...spec.rot.map(d => (+d || 0) * Math.PI / 180)); else a.rot.set(0, 0, 0);
        const p = resolveParams(a.def, resolveType(spec.type, spec.params).params);
        for (const k in a.state) a.tween(k, +p[k], 2.2);
      } else {
        if (a) dying.push(a);
        a = new Actor(spec); a.dkey = discreteKey(spec); a.auto = auto[spec.id];
        if (snap) { a.vk = spec.hidden ? 0 : .001; }
      }
      a.auto = auto[spec.id]; a.place(spec.at, snap || !a.pos.lengthSq() && !a.posT.lengthSq()); if (snap) a.size = spec.size;
      next.set(spec.id, a);
    }
    for (const [id, a] of actors) if (!next.has(id)) { a.vt = 0; dying.push(a); }
    actors = next;
  }
  function killAll() { for (const a of actors.values()) a.dispose(); actors.clear(); for (const a of dying) if (!a.dead) a.dispose(); dying = []; P.clear(); }

  /* ---------------- labels ---------------- */
  const labelsEl = $('.labels'); let labels = [];
  function addLabel(on, text, sub, color, cls, persist) {
    if (!text) return; const [aid, part] = splitOn(on); const a = getActor(aid) || (aid ? null : actors.values().next().value);
    if (!a) return;
    const d = document.createElement('div'); d.className = 'wl ' + (cls || '');
    d.innerHTML = `<i class="ld"></i><i class="dot"></i><span class="tx">${md(text)}${sub ? `<small>${md(sub)}</small>` : ''}</span>`;
    if (color) d.style.setProperty('--lc', hexOf(color)); labelsEl.appendChild(d);
    const L = { el: d, a, part, persist, born: ST.t, tx: d.querySelector('.tx'), ld: d.querySelector('.ld'), x: 0, y: 0, ok: false };
    labels.push(L); AU.sfx('label'); return L;
  }
  function clearLabels(all) { labels = labels.filter(L => { if (all || !L.persist) { L.el.classList.remove('on'); setTimeout(() => L.el.remove(), 700); return false; } return true; }); }
  const _p = V3(), _c = V3();
  function updateLabels() {
    const w = el.clientWidth, h = el.clientHeight, placed = [];
    for (const L of labels) {
      const a = L.a; if (a.dead || a.vk < .5 || ST.k < .55 && ST.veil) { L.el.classList.remove('on'); continue; }
      a.partPos(L.part, _p); _c.copy(a.node.position);
      const p = _p.clone().project(camera), c = _c.project(camera);
      if (p.z > 1 || p.z < -1) { L.el.classList.remove('on'); continue; }
      const x = (p.x * .5 + .5) * w, y = (-p.y * .5 + .5) * h, cx = (c.x * .5 + .5) * w, cy = (-c.y * .5 + .5) * h;
      let dx = x - cx, dy = y - cy, dl = Math.hypot(dx, dy);
      if (!L.part || dl < 8) { dx = .6; dy = -1; dl = Math.hypot(dx, dy); }
      dx /= dl; dy /= dl; if (Math.abs(dy) > .85) { dx = (dx >= 0 ? 1 : -1) * .55; dy = Math.sign(dy) * .84; }
      const len = L.part ? 54 : 34; let tx = x + dx * len, ty = y + dy * len;
      const tw = L.tx.offsetWidth || 100, th = L.tx.offsetHeight || 16, left = dx < 0;
      let bx = left ? tx - tw - 6 : tx + 6, by = ty - th / 2;
      for (let it = 0; it < 6; it++) { const hit = placed.find(r => bx < r.x + r.w + 4 && bx + tw + 4 > r.x && by < r.y + r.h + 2 && by + th + 2 > r.y); if (!hit) break; by = dy >= 0 ? hit.y + hit.h + 3 : hit.y - th - 3; ty = by + th / 2; }
      bx = clamp(bx, 8, w - tw - 8); by = clamp(by, 60, h * .66 - th);
      ty = by + th / 2; tx = left ? bx + tw + 6 : bx - 6;
      placed.push({ x: bx, y: by, w: tw, h: th });
      L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      L.tx.style.transform = `translate(${(bx - x).toFixed(1)}px,${(by - y).toFixed(1)}px)`;
      const lx = tx - x, ly = ty - y; L.ld.style.width = Math.hypot(lx, ly).toFixed(1) + 'px'; L.ld.style.transform = `rotate(${Math.atan2(ly, lx)}rad)`;
      if (ST.t - L.born > .25) L.el.classList.add('on');
    }
  }

  /* ---------------- camera ---------------- */
  const pose = { p: V3(0, 1, 9), q: new THREE.Quaternion(), fov: 40 }, from = { p: V3(), q: new THREE.Quaternion(), fov: 40 }, to = { p: V3(), q: new THREE.Quaternion(), fov: 40 };
  const camS = { shot: {}, k: 1, trans: 2.5, t0: 0 };
  const view = { az: 0, el: 0, zoom: 1, azT: 0, elT: 0, down: false, free: false, shake: 0 };
  const _m = new THREE.Matrix4(), _up = V3(0, 1, 0), _t = V3(), _f = V3();
  const aspect = () => el.clientWidth / Math.max(1, el.clientHeight);
  function lookAt(P, pos, tgt, fov) { P.p.copy(pos); _m.lookAt(pos, tgt, _up); P.q.setFromRotationMatrix(_m); P.fov = fov; }
  function targetOf(shot, out) {
    const [aid, part] = splitOn(shot.on);
    const a = getActor(aid);
    if (a && part) { a.partPos(part, out.c); out.R = Math.max(a.partR(part) * 1.6, .25 * a.size); return out; }
    if (a) { out.c.copy(a.posT); out.R = a.R; return out; }
    let n = 0; const B = new THREE.Box3();
    for (const x of actors.values()) if (x.vt > 0 && !/^(flow|arrow)$/.test(x.type)) { _v.copy(x.posT); B.expandByPoint(_v.clone().addScalar(x.R)); B.expandByPoint(_v.clone().subScalar(x.R)); n++; }
    if (!n) { out.c.set(0, 0, 0); out.R = 1.5; return out; }
    B.getBoundingSphere(_sph); out.c.copy(_sph.center); out.R = Math.max(_sph.radius * .74, .6); return out;
  }
  const _tg = { c: V3(), R: 1 };
  function shotPose(shot, t, P) {
    const type = (shot.type || 'orbit').toLowerCase(), asp = aspect(), portrait = asp < .85;
    const vf = shot.fov || (portrait ? 50 : 38);
    targetOf(shot, _tg); const c = _tg.c.clone(), R = _tg.R;
    if (type === 'pan' && shot.to) { const tt = { c: V3(), R: 1 }; targetOf({ on: shot.to }, tt); c.lerp(tt.c, ease(t / (shot.dur || 14))); }
    const hf = Math.atan(Math.tan(vf * Math.PI / 360) * asp);
    const fit = R / Math.sin(Math.min(vf * Math.PI / 360, hf));
    let d = fit * (shot.dist || SHOT_DIST[type] || 1.2) * view.zoom;
    let az = (shot.az ?? shot.angle ?? 25), elv = shot.el ?? shot.elev ?? 14;
    const sp = shot.speed ?? 1;
    if (type === 'orbit') az += t * 5 * sp;
    else if (type === 'push' || type === 'dolly') d *= lerp(1.55, .82, ease(t / (shot.dur || 13)));
    else if (type === 'pull') d *= lerp(.72, 1.35, ease(t / (shot.dur || 13)));
    else if (type === 'top') { elv = shot.el ?? 80; az += Math.sin(t * .05) * 3; }
    else if (type === 'low') { elv = shot.el ?? -12; az += t * 2 * sp; }
    else if (type === 'side') { az = shot.az ?? 90; az += Math.sin(t * .1) * 3; }
    else if (type === 'track') az += t * 2 * sp;
    else az += Math.sin(t * .09) * 4 * sp;
    if (REDUCED) az = (shot.az ?? 25);
    az += view.az; elv = clamp(elv + view.el, -80, 85);
    const A = az * Math.PI / 180, E = elv * Math.PI / 180;
    const pos = V3(c.x + Math.sin(A) * Math.cos(E) * d, c.y + Math.sin(E) * d, c.z + Math.cos(A) * Math.cos(E) * d);
    // lift the subject above the caption block: aim slightly below it
    _f.copy(c).sub(pos).normalize(); const right = V3().crossVectors(_f, _up).normalize(), up = V3().crossVectors(right, _f).normalize();
    const lift = R * (portrait ? .42 : .26) * (shot.lift ?? 1);
    const tgt = c.clone().addScaledVector(up, -lift); pos.addScaledVector(up, -lift * .3);
    lookAt(P, pos, tgt, vf);
  }
  function setShot(shot, trans = 2.6, snap = false) {
    from.p.copy(pose.p); from.q.copy(pose.q); from.fov = pose.fov;
    camS.shot = shot || {}; camS.t0 = ST.t; camS.k = snap ? 1 : 0; camS.trans = trans;
    if (!view.free) { view.azT = 0; view.elT = 0; }
  }

  /* ---------------- captions & HUD ---------------- */
  const elLine = $('.line'), elSmall = $('.small'), elPips = $('.pips'), elHint = $('.hint'), elCue = $('.cue'), elStageT = $('.stageT'), elLoc = $('.loc'), elChip = $('.stepchip');
  let capTok = 0;
  function showLine(text) {
    elLine.classList.remove('out');
    const words = String(text).split(' ');
    elLine.innerHTML = words.map((w, i) => `<span class="w" style="transition-delay:${(i * .085).toFixed(2)}s">${md(w)}${i < words.length - 1 ? ' ' : ''}</span>`).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => elLine.querySelectorAll('.w').forEach(e => e.classList.add('on'))));
  }
  function setCaption(h, p, delay = 520) {
    const tok = ++capTok; elLine.classList.add('out'); elSmall.classList.remove('on');
    setTimeout(() => {
      if (tok !== capTok) return; elSmall.innerHTML = '';
      if (h) showLine(h); else elLine.innerHTML = '';
      if (p) setTimeout(() => { if (tok !== capTok) return; elSmall.innerHTML = md(p); elSmall.classList.add('on'); }, h ? WORDS(h) * 85 + 500 : 0);
    }, Math.max(delay, 0));
  }
  function drawPips() { const sc = cur(), n = sc ? sc.beats.length : 0; elPips.innerHTML = n > 1 ? sc.beats.map((_, i) => `<i class="${i === ST.beat ? 'on' : ''}"></i>`).join('') : ''; }
  function setHint(t) { if (elHint._t === t) return; elHint._t = t; if (t) elHint.textContent = t; elHint.classList.toggle('on', !!t); }
  function setStage(hud, loc) {
    if (elStageT._t !== hud) { elStageT._t = hud; elStageT.classList.add('swap'); setTimeout(() => { elStageT.textContent = hud || ''; elStageT.classList.remove('swap'); }, 450); }
    if (elLoc._t !== loc) { elLoc._t = loc; elLoc.style.opacity = 0; setTimeout(() => { elLoc.textContent = loc || ''; elLoc.style.opacity = loc ? 1 : 0; }, 500); }
  }

  /* ---------------- beats & actions ---------------- */
  function exec(a, live) {
    const verb = String(a.a || a.act || a.action || a.do || '').toLowerCase();
    const [aid, part] = splitOn(a.on || a.target);
    const ac = getActor(aid) || (aid ? null : actors.values().next().value);
    const delay = live ? (+a.delay || 0) : 0;
    const run = () => {
      switch (verb) {
        case 'to': case 'set': case 'anim': case 'animate': case 'tween': {
          if (!ac) return; const dur = live ? (a.dur ?? 2.6) : 0;
          if (a.params && typeof a.params === 'object') for (const [k, v] of Object.entries(a.params)) ac.tween(k, v, dur, a.ease);
          else if (a.p != null) ac.tween(a.p, a.v, dur, a.ease);
          break; }
        case 'show': case 'appear': if (ac) { ac.vt = 1; if (!live) ac.vk = 1; else AU.sfx('pop'); } break;
        case 'hide': case 'disappear': if (ac) { ac.vt = 0; if (!live) ac.vk = 0; } break;
        case 'move': if (ac) { ac.place(a.to || a.at, !live); if (a.size) ac.sizeT = +a.size; } break;
        case 'size': case 'scale': if (ac) { ac.sizeT = +a.v || 1; if (!live) ac.size = ac.sizeT; } break;
        case 'spin': if (ac) ac.spin = +a.v || 0; break;
        case 'label': if (live) addLabel(a.on, a.text || a.v, a.sub, a.color, a.big ? 'big' : '', false); break;
        case 'glow': case 'highlight': if (live && ac) { ac.glow(part, true); AU.sfx('chime', .8); } break;
        case 'pulse': if (live && ac) ac.pulseT = ST.t; break;
        case 'burst': case 'spark': case 'sparkle': if (live && ac) { ac.partPos(part, _v); P.burst(_v, a.color || 'gold', a.n || 30, (a.speed || 1) * ac.R * .9, ac.R * .06, 1.3); AU.sfx('sparkle', .7); } break;
        case 'sfx': case 'sound': if (live) AU.sfx(a.name || a.v); break;
        case 'flash': if (live) Post.u.uFlash.value = +a.v || .35; break;
        case 'shake': if (live) view.shake = Math.min(1.5, view.shake + (+a.v || .6)); break;
        case 'text': if (ac && ac.b.setText) ac.b.setText(a.v ?? a.text); break;
        case 'focus': if (live) setShot({ type: 'close', on: a.on, dist: a.dist }, 2.4); break;
      }
    };
    if (delay > 0) after(delay, run); else run();
  }
  function snapThrough(sc, upto) { for (let b = 0; b < upto; b++) for (const a of sc.beats[b].do) exec(a, false); }
  function setBeat(b, delayMs, fromBack) {
    const sc = cur(), bt = sc.beats[b]; const prevBeat = ST.beat; ST.beat = b; ST.beatT = ST.t;
    clearLabels(false); for (const a of actors.values()) a.hi.clear();
    setCaption(bt.h, bt.p, delayMs);
    ST.autoAt = ST.t + (delayMs == null ? .52 : delayMs / 1000) + readTime(bt) + (sc.interact && /steps|slider|explore|toggle|orbit/.test(sc.interact.type) ? 6 : 0);
    drawPips();
    if (fromBack) { /* rebuild state from scratch for this scene */ for (const a of actors.values()) { const p = resolveParams(a.def, resolveType(a.spec.type, a.spec.params).params); for (const k in a.state) a.tween(k, +p[k], 0); a.vt = a.spec.hidden ? 0 : 1; a.vk = a.vt; a.place(a.spec.at, true); a.sizeT = a.size = a.spec.size; a.spin = a.spec.spin || 0; } snapThrough(sc, b); }
    for (const a of bt.do) exec(a, true);
    if (bt.shot) setShot(typeof bt.shot === 'string' ? { type: bt.shot } : bt.shot, bt.shot.trans || 2.6);
    else if (prevBeat !== b && sc.beats[prevBeat] && sc.beats[prevBeat].shot && !fromBack) setShot(sc.shot, 2.6);
    else if (fromBack) setShot(bt.shot || sc.shot, 1.8);
    updateEndbar();
  }

  /* ---------------- interactions ---------------- */
  const slider = $('.slider'), stepper = $('.stepper'), tog = $('.tog');
  function setupInteract(sc) {
    const it = sc.interact || {}; const type = String(it.type || '').toLowerCase();
    slider.classList.toggle('on', type === 'slider'); stepper.classList.toggle('on', type === 'steps'); tog.classList.toggle('on', type === 'toggle');
    elChip.classList.remove('on'); view.free = type === 'orbit' || type === 'explore'; ST.step = 0;
    if (type === 'slider') { slider.querySelector('.ca').textContent = it.left || it.from_label || ''; slider.querySelector('.cb').textContent = it.right || it.to_label || ''; slider.querySelector('input').value = 0; }
    if (type === 'steps') { const n = it.count || (it.labels || []).length || 5; const r = stepper.querySelector('input'); r.max = n; r.value = 0; stepper.querySelector('.n').textContent = `0 / ${n}`; stepper.querySelector('.sl').textContent = it.title || 'Step'; ST.stepN = n; }
    if (type === 'toggle') { const [b0, b1] = tog.querySelectorAll('button'); b0.textContent = it.a || it.left || 'A'; b1.textContent = it.b || it.right || 'B'; b0.classList.add('on'); b1.classList.remove('on'); }
    setHint(it.hint || (type === 'slider' ? 'Drag to compare' : type === 'steps' ? 'Tap to step through' : type === 'orbit' ? 'Drag to turn it' : type === 'explore' ? 'Tap a part' : type === 'toggle' ? 'Switch to compare' : ''));
  }
  function itActor() { const it = cur().interact || {}; const [aid] = splitOn(it.on); return getActor(aid) || actors.values().next().value; }
  slider.querySelector('input').addEventListener('input', e => {
    const it = cur().interact || {}, a = itActor(); if (!a) return; const v = e.target.value / 1000;
    const p = it.p || it.param || 'phase'; const val = lerp(it.from ?? 0, it.to ?? 1, v); a.tween(p, val, 0);
    slider.querySelector('.ca').classList.toggle('hot', v <= .5); slider.querySelector('.cb').classList.toggle('hot', v > .5); ST.idle = 0; setHint('');
  });
  function setStep(n, user) {
    const it = cur().interact || {}, a = itActor(), N = ST.stepN || 5; n = clamp(n | 0, 0, N); if (n === ST.step && user !== 'force') return;
    ST.step = n; const p = it.p || it.param || 'step'; if (a) a.tween(p, (it.from ?? 0) + n * (it.by ?? 1), .9, 'inout');
    stepper.querySelector('input').value = n; stepper.querySelector('.n').textContent = `${n} / ${N}`;
    const lab = (it.labels || [])[n - 1]; elChip.innerHTML = lab ? md(lab) : ''; elChip.classList.toggle('on', !!lab && n > 0);
    if (n > 0) AU.blip(n - 1); ST.idle = 0; setHint(n ? '' : (it.hint || 'Tap to step through'));
    if (it.on && it.parts && it.parts[n - 1]) { clearLabels(false); addLabel(it.on.split('.')[0] + '.' + it.parts[n - 1], lab || it.parts[n - 1]); }
    ST.autoAt = Math.max(ST.autoAt, ST.t + 7);
  }
  stepper.querySelector('input').addEventListener('input', e => setStep(+e.target.value, true));
  tog.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const it = cur().interact || {}, a = itActor(), v = +b.dataset.v;
    tog.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (a) a.tween(it.p || it.param || 'mode', v ? (it.to ?? 1) : (it.from ?? 0), 1.4);
    AU.sfx('click'); ST.idle = 0; setHint('');
  });

  /* ---------------- scene transitions ---------------- */
  const ticks = $('.ticks');
  S.scenes.forEach((sc, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Scene ' + (i + 1)); b.addEventListener('click', e => { e.stopPropagation(); go(i); }); ticks.appendChild(b); });
  function go(i, beat = 0) {
    if (i < 0 || i >= S.scenes.length) return;
    const prev = cur(), sc = S.scenes[i];
    ST.veil = !prev || prev.world !== sc.world || !!sc.cut || ST.i === i;
    if (!ST.live) ST.veil = true;
    ST.i = i; ST.t = 0; ST.k = 0; ST.trans = sc.trans || (ST.veil ? 3.2 : 3); ST.swapped = !ST.veil; ST.idle = 0; ST.q.length = 0; ST.beat = beat; ST.ended = false;
    world.from = world.cur ? JSON.parse(JSON.stringify(world.cur)) : flatWorld(sc.world); world.to = flatWorld(sc.world); world.k = 0;
    clearLabels(true); $('.info').classList.remove('on');
    const textAt = sc.textAt ?? (ST.veil ? 2.2 : 1.3);
    setCaption(sc.beats[beat].h, sc.beats[beat].p, textAt * 1000);
    ST.autoAt = textAt + readTime(sc.beats[beat]) + 2;
    drawPips(); setupInteract(sc);
    if (!ST.veil) enterScene(sc, false, beat);
    AU.mix(world.to.audio, ST.veil ? 1.6 : 1.2); AU.setScale(world.to.scale); AU.chord(i); AU.setBpm(sc.bpm || 66);
    if (!ST.veil) AU.sfx('whoosh', .6);
    setStage(sc.hud, sc.loc); el.classList.toggle('lightworld', !!WORLDS[sc.world].light);
    $('.back').disabled = i === 0 && beat === 0;
    [...ticks.children].forEach((b, j) => { b.classList.toggle('cur', j === i); b.classList.toggle('done', j < i); });
    updateEndbar(); $('.quiz').classList.remove('on');
  }
  function enterScene(sc, snap, beat = 0) {
    if (snap) killAll();
    buildScene(sc, snap);
    if (snap) for (const a of actors.values()) { a.vk = 0; }
    snapThrough(sc, beat);
    for (const a of sc.beats[beat].do) exec(a, true);
    for (const spec of sc.actors) if (spec.label) addLabel(spec.id, spec.label, spec.sub, null, 'big', true);
    const bt = sc.beats[beat];
    setShot(bt.shot ? (typeof bt.shot === 'string' ? { type: bt.shot } : bt.shot) : sc.shot, ST.trans * .9, snap);
    if (snap) { shotPose(camS.shot, 0, pose); camS.k = 1; }
  }
  function next() {
    const sc = cur(); if (!sc || !ST.swapped) return;
    const it = sc.interact || {};
    if (String(it.type).toLowerCase() === 'steps' && ST.step < (ST.stepN || 0)) { setStep(ST.step + 1, true); return; }
    if (ST.beat < sc.beats.length - 1) { setBeat(ST.beat + 1); return; }
    if (ST.i < S.scenes.length - 1) go(ST.i + 1);
    else if (S.quiz.length && !ST.quizShown) { ST.quizShown = true; openQuiz(); }
  }
  function prev() {
    const sc = cur(); if (!sc) return;
    const it = sc.interact || {};
    if (String(it.type).toLowerCase() === 'steps' && ST.step > 0) { setStep(ST.step - 1, true); return; }
    if (ST.beat > 0) setBeat(ST.beat - 1, 300, true);
    else if (ST.i > 0) { const p = S.scenes[ST.i - 1]; go(ST.i - 1, p.beats.length - 1); }
  }
  function updateEndbar() {
    const last = ST.i === S.scenes.length - 1 && ST.beat === cur().beats.length - 1, eb = $('.endbar');
    eb.classList.toggle('on', last);
    if (last && !eb._b) {
      eb._b = 1; eb.innerHTML = (S.quiz.length ? `<button class="pill qz" type="button">Practice ${S.quiz.length} NEET questions</button>` : '') + `<button class="pill ghost rp" type="button">Watch again</button>` + (opts.onClose ? `<button class="pill ghost lb" type="button">Library</button>` : '');
      eb.querySelector('.qz')?.addEventListener('click', e => { e.stopPropagation(); openQuiz(); });
      eb.querySelector('.rp')?.addEventListener('click', e => { e.stopPropagation(); go(0); });
      eb.querySelector('.lb')?.addEventListener('click', e => { e.stopPropagation(); close(); });
    }
  }

  /* ---------------- quiz ---------------- */
  const qEl = $('.quiz'), qBox = $('.qbox'); let qi = 0, qScore = 0;
  const TYPE_NAME = { single: 'Single correct', statements: 'Statement based', match: 'Match the columns', assertion: 'Assertion and reason' };
  function openQuiz() { qi = 0; qScore = 0; qEl.classList.add('on'); renderQ(); AU.sfx('swell', .6); }
  function renderQ() {
    if (qi >= S.quiz.length) {
      qBox.innerHTML = `<div class="qtop"><span class="qtype">Practice complete</span><span>${esc(S.title)}</span></div><div class="score">${qScore} / ${S.quiz.length}</div><p class="qq">${qScore === S.quiz.length ? 'Full marks. Well done.' : 'Watch the film again and try once more.'}</p><div class="qnav"><button class="pill rq" type="button">Try again</button><button class="pill ghost rw" type="button">Watch again</button>${opts.onClose ? '<button class="pill ghost lb" type="button">Library</button>' : ''}<button class="pill ghost cq" type="button">Close</button></div>`;
      qBox.querySelector('.rq').onclick = openQuiz; qBox.querySelector('.rw').onclick = () => { qEl.classList.remove('on'); go(0); }; qBox.querySelector('.cq').onclick = () => qEl.classList.remove('on');
      qBox.querySelector('.lb')?.addEventListener('click', close); return;
    }
    const q = S.quiz[qi], type = q.type || (q.statements ? 'statements' : q.left ? 'match' : q.assertion ? 'assertion' : 'single');
    let body = '';
    if (type === 'statements') body = `<ul class="qlist">${(q.statements || []).map((s, i) => `<li><b>${'ABCDEFG'[i]}.</b>${md(s)}</li>`).join('')}</ul>`;
    if (type === 'match') body = `<div class="qmatch"><div><h5>${esc(q.leftTitle || 'Column I')}</h5>${(q.left || []).map((s, i) => `<div><b>${'ABCDEFG'[i]}.</b>${md(s)}</div>`).join('')}</div><div><h5>${esc(q.rightTitle || 'Column II')}</h5>${(q.right || []).map((s, i) => `<div><b>${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}.</b>${md(s)}</div>`).join('')}</div></div>`;
    if (type === 'assertion') body = `<ul class="qlist"><li><b>A:</b>${md(q.assertion)}</li><li><b>R:</b>${md(q.reason)}</li></ul>`;
    const opts4 = q.options && q.options.length ? q.options : ['Both A and R are true and R is the correct explanation of A', 'Both A and R are true but R is not the correct explanation of A', 'A is true but R is false', 'A is false but R is true'];
    qBox.innerHTML = `<div class="qtop"><span class="qtype">${TYPE_NAME[type] || 'Question'}</span><span>${qi + 1} / ${S.quiz.length}</span></div>
      <p class="qq">${md(q.q || (type === 'assertion' ? 'Read the assertion (A) and reason (R).' : ''))}</p>${body}
      <div class="opts">${opts4.map((o, i) => `<button class="opt" type="button" data-i="${i}"><b>(${i + 1})</b><span>${md(o)}</span></button>`).join('')}</div>
      <div class="why">${md(q.why || '')}</div><div class="qnav"></div>`;
    qBox.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, ans = +q.answer || 0; qBox.querySelectorAll('.opt').forEach(x => { x.disabled = true; const j = +x.dataset.i; if (j === ans) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
      if (i === ans) { qScore++; AU.sfx('right'); } else AU.sfx('wrong');
      qBox.querySelector('.why').classList.toggle('on', !!q.why);
      const nv = qBox.querySelector('.qnav'); nv.innerHTML = `<button class="pill nq" type="button">${qi + 1 < S.quiz.length ? 'Next question' : 'See score'}</button>`; nv.querySelector('.nq').onclick = () => { qi++; renderQ(); };
    });
  }

  /* ---------------- input ---------------- */
  const ptr = { id: null, sx: 0, sy: 0, lx: 0, ly: 0, st: 0, moved: false };
  const isUI = t => !!(t.closest && t.closest('.nav,.ctl,.tog,.tools,.loader,.quiz,.endbar'));
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    const it = cur().interact || {}; if (String(it.type).toLowerCase() !== 'explore') return false;
    const r = el.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const [aid] = splitOn(it.on); const a = getActor(aid); const roots = a ? [a.node] : [...actors.values()].map(x => x.node);
    const hits = ray.intersectObjects(roots, true).filter(h => h.object.visible && h.object.userData.part);
    if (!hits.length) return false;
    const h = hits[0], ac = h.object.userData.actor, part = h.object.userData.part;
    const info = (it.info && (it.info[part] || it.info[Object.keys(it.info).find(k => norm(k) === norm(part))])) || ac.def.parts[part] || '';
    const ie = $('.info'); ie.querySelector('h4').textContent = (it.names && it.names[part]) || part.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()); ie.querySelector('p').innerHTML = md(info); ie.classList.add('on');
    clearLabels(false); for (const x of actors.values()) x.hi.clear(); ac.glow(part, true); addLabel(ac.id + '.' + part, part.replace(/_/g, ' '));
    AU.sfx('chime'); ST.idle = 0; ST.autoAt = ST.t + 30; return true;
  }
  el.addEventListener('pointerdown', e => { if (!ST.live || isUI(e.target)) return; ptr.id = e.pointerId; ptr.sx = ptr.lx = e.clientX; ptr.sy = ptr.ly = e.clientY; ptr.st = performance.now(); ptr.moved = false; view.down = true; ST.idle = 0; });
  el.addEventListener('pointermove', e => {
    if (ptr.id !== e.pointerId) return; const dx = e.clientX - ptr.lx, dy = e.clientY - ptr.ly; ptr.lx = e.clientX; ptr.ly = e.clientY; ST.idle = 0;
    if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 9) ptr.moved = true;
    if (view.free) { view.azT -= dx * .35; view.elT = clamp(view.elT + dy * .25, -60, 60); }
    else { view.azT = clamp(view.azT - dx * .06, -12, 12); view.elT = clamp(view.elT + dy * .05, -8, 8); }
  });
  const endPtr = e => {
    if (ptr.id !== e.pointerId) return; ptr.id = null; view.down = false; ST.idle = 0;
    if (!view.free) { view.azT = 0; view.elT = 0; }
    if (e.type === 'pointercancel') return;
    const dx = e.clientX - ptr.sx, dy = e.clientY - ptr.sy, dur = performance.now() - ptr.st;
    if (!ptr.moved && dur < 700) { ST.cueDone = true; if (!pick(e.clientX, e.clientY)) { $('.info').classList.remove('on'); next(); } }
    else if (!view.free && Math.abs(dx) > 54 && Math.abs(dx) > 1.5 * Math.abs(dy) && dur < 900) { dx < 0 ? next() : prev(); }
  };
  el.addEventListener('pointerup', endPtr); el.addEventListener('pointercancel', endPtr);
  el.addEventListener('wheel', e => { if (!ST.live || !view.free) return; e.preventDefault(); view.zoom = clamp(view.zoom * Math.exp(e.deltaY * .001), .45, 2.2); }, { passive: false });
  el.addEventListener('contextmenu', e => { if (ST.live) e.preventDefault(); });
  const onKey = e => {
    if (!el.isConnected) return;
    if (qEl.classList.contains('on')) { if (e.key === 'Escape') qEl.classList.remove('on'); return; }
    if (!ST.live) { if ((e.key === 'Enter' || e.key === ' ') && !$('.begin').disabled) { e.preventDefault(); $('.begin').click(); } else if (e.key === 'Escape') close(); return; }
    if (e.target.classList && e.target.classList.contains('rng') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { if (e.target.tagName === 'BUTTON' && e.key !== 'ArrowRight') return; e.preventDefault(); ST.cueDone = true; next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === 'm' || e.key === 'M') $('.mute').click();
    else if (e.key === 'a' || e.key === 'A') $('.auto').click();
    else if (e.key === 'q' || e.key === 'Q') { if (S.quiz.length) openQuiz(); }
    else if (e.key === 'Escape') close();
    ST.idle = 0;
  };
  addEventListener('keydown', onKey);
  $('.back').addEventListener('click', e => { e.stopPropagation(); prev(); });
  $('.mute').addEventListener('click', e => { e.stopPropagation(); AU.mute(!AU.muted); $('.mute').classList.toggle('off', AU.muted); });
  $('.auto').addEventListener('click', e => { e.stopPropagation(); ST.auto = !ST.auto; $('.auto').classList.toggle('paused', !ST.auto); });
  $('.close').addEventListener('click', e => { e.stopPropagation(); close(); });
  $('.closeL').addEventListener('click', e => { e.stopPropagation(); close(); });
  const onVis = () => AU.suspend(document.hidden); document.addEventListener('visibilitychange', onVis);
  const elCueTxt = matchMedia('(pointer: coarse)').matches ? 'Tap to continue' : 'Click or press space to continue'; elCue.textContent = elCueTxt;

  /* ---------------- frame ---------------- */
  let raf = 0, lastT = 0, ft = 0, fn = 0, good = 0, cool = 0, PRE = { on: false, t: 0, thumb: false }, destroyed = false;
  const _qo = new THREE.Quaternion(), _eo = new THREE.Euler();
  function resize() { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix(); Post.resize(); }
  function stepWorld(dt) {
    if (ST.veil) { if (ST.swapped) world.k = 1; }
    else world.k = Math.min(1, world.k + dt / Math.max(ST.trans, .5));
    world.cur = blendWorld(world.from, world.to, ST.veil ? (ST.swapped ? 1 : 0) : ease(world.k), world.cur);
    stage.apply(world.cur, camera, Post);
  }
  function stepActors(dt) {
    for (const a of actors.values()) a.update(ST.t, dt);
    for (let i = dying.length - 1; i >= 0; i--) { const a = dying[i]; a.vt = 0; a.update(ST.t, dt); if (a.vk <= .001) { a.dispose(); dying.splice(i, 1); } }
  }
  function stepCamera(dt, t) {
    shotPose(camS.shot, t - camS.t0, to);
    camS.k = Math.min(1, camS.k + dt / Math.max(camS.trans, .2));
    const k = ease(camS.k);
    pose.p.lerpVectors(from.p, to.p, k); pose.q.copy(from.q).slerp(to.q, k); pose.fov = lerp(from.fov, to.fov, k);
    camera.position.copy(pose.p); camera.quaternion.copy(pose.q);
    view.az = lerp(view.az, view.azT, 1 - Math.exp(-dt * 6)); view.el = lerp(view.el, view.elT, 1 - Math.exp(-dt * 6));
    view.shake = Math.max(0, view.shake - dt * 2.4); const sh = view.shake * view.shake * .02, tt = U.uTime.value;
    if (sh > 0) { _eo.set(Math.sin(tt * 71) * sh, Math.sin(tt * 53 + 1) * sh, Math.sin(tt * 61 + 2) * sh * .7, 'YXZ'); camera.quaternion.multiply(_qo.setFromEuler(_eo)); }
    camera.fov = pose.fov; camera.near = .05; camera.far = 900; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function frame(now) {
    if (destroyed) return; raf = requestAnimationFrame(frame);
    const raw = (now - lastT) / 1000; lastT = now; const dt = Math.min(Math.max(raw, 0), .05); if (document.hidden) return;
    U.uTime.value += dt;
    if (!ST.live) { if (PRE.on) preFrame(dt); return; }
    ST.t += dt; if (!view.down) ST.idle += dt;
    const sc = cur();
    if (ST.k < 1) {
      ST.k = Math.min(1, ST.k + dt / ST.trans);
      if (ST.veil && !ST.swapped && ST.k >= .5) { ST.swapped = true; enterScene(sc, true, ST.beat); world.from = flatWorld(sc.world); }
    }
    Post.u.uFade.value = ST.veil ? (ST.swapped ? 1 - ease((ST.k - .5) * 2) : ease(ST.k * 2)) : 0;
    stepWorld(dt);
    if (ST.swapped) for (let j = ST.q.length - 1; j >= 0; j--) if (ST.t >= ST.q[j].t) { const f = ST.q[j].fn; ST.q.splice(j, 1); f(); }
    stepActors(dt);
    stepCamera(dt, ST.t);
    updateLabels(); P.flush(); AU.tick();
    Post.u.uFlash.value *= Math.exp(-dt * 4); if (Post.u.uFlash.value < .003) Post.u.uFlash.value = 0;
    Post.render(scene, camera);
    { const c = ST.i === 0 && ST.beat === 0 && !ST.cueDone && ST.swapped && ST.t > 6; if (c !== elCue._on) { elCue._on = c; elCue.classList.toggle('on', c); } }
    const last = ST.i === S.scenes.length - 1 && ST.beat === sc.beats.length - 1;
    if (ST.auto && ST.swapped && ST.k >= .8 && ST.t >= ST.autoAt && ST.idle >= 6 && !view.down && !last && !qEl.classList.contains('on')) next();
    ft += raw; fn++; cool -= raw;
    if (fn >= 40) {
      const avg = ft / fn * 1000; ft = 0; fn = 0;
      if (avg > 24 && Post.scale > .5 && cool <= 0) { Post.scale = Math.max(.5, Post.scale * .86); good = 0; cool = 2; }
      else if (avg < 17.6 && Post.scale < Q.scale) { if (++good >= 8 && cool <= -14) { Post.scale = Math.min(Q.scale, Post.scale * 1.12); good = 0; cool = 2; } }
      else good = 0;
    }
  }
  function preFrame(dt) {
    PRE.t += dt; ST.t += dt;
    stage.apply(world.cur, camera, Post);
    for (const a of actors.values()) a.update(ST.t, dt);
    stepCamera(dt, ST.t);
    Post.u.uFade.value = lerp(1, .38, ease(PRE.t / 3));
    P.flush(); Post.render(scene, camera);
    if (!PRE.thumb && PRE.t > 2.6 && opts.onThumb) { PRE.thumb = true; try { const u0 = Post.u.uFade.value; Post.u.uFade.value = 0; Post.render(scene, camera); const url = canvas.toDataURL('image/jpeg', .82); Post.u.uFade.value = u0; opts.onThumb(url); } catch (e) { } }
  }

  /* ---------------- boot ---------------- */
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
  async function boot() {
    const bar = $('.bar'), name = $('.stepName'), pct = $('.stepPct'), begin = $('.begin');
    const s0 = S.scenes[0], types = [...new Set(s0.actors.map(a => resolveType(a.type).def.name))];
    const nice = { cell: 'the cell', dna: 'the double helix', heart: 'the heart', neuron: 'the neuron', chloroplast: 'the chloroplast', mitochondrion: 'the mitochondrion', flower: 'the flower', globe: 'the globe', organism: 'the creatures', labware: 'the glassware' };
    const steps = [
      ['Preparing the stage', () => { resize(); world.cur = blendWorld(world.from, world.to, 1, world.cur); stage.apply(world.cur, camera, Post); }],
      ['Building ' + (types.map(t => nice[t] || t.replace(/_/g, ' ')).slice(0, 3).join(', ') || 'the scene'), () => { ST.i = 0; ST.beat = 0; ST.veil = true; ST.swapped = true; enterScene(s0, true, 0); for (const a of actors.values()) { a.vk = a.vt; } }],
      ['Lighting the ' + (WORLDS[s0.world].desc || s0.world).split(/[:(,]/)[0].replace(/^(a|an|the) /i, ''), () => { stage.apply(world.cur, camera, Post); }],
      ['Warming the shaders', () => { shotPose(camS.shot, 0, pose); camera.position.copy(pose.p); camera.quaternion.copy(pose.q); camera.updateMatrixWorld(); renderer.compile(scene, camera); Post.u.uFade.value = 1; Post.render(scene, camera); }],
      ['Setting the type', () => Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 2500))])]
    ];
    try {
      for (let i = 0; i < steps.length; i++) {
        name.textContent = steps[i][0]; await nextFrame(); await nextFrame(); if (destroyed) return;
        await steps[i][1]();
        const p = Math.round((i + 1) / steps.length * 100); bar.style.width = p + '%'; pct.textContent = p + '%';
      }
    } catch (err) { console.error(err); return fail('Something failed while building the scene'); }
    name.textContent = 'Ready. Best with sound on.'; begin.disabled = false; PRE.on = true; PRE.t = 0;
    setStage(s0.hud, s0.loc);
    const start = () => {
      if (ST.live) return; AU.init(); AU.mute(AU.muted);
      $('.loader').classList.add('gone'); $('.hud').classList.add('on'); ST.live = true; PRE.on = false; lastT = performance.now();
      // continue the opening scene from the title shot without a veil
      ST.i = -1; const sc = S.scenes[0]; ST.i = 0; ST.t = PRE.t; ST.k = 1; ST.veil = false; ST.swapped = true; ST.beat = 0; ST.q.length = 0;
      setCaption(sc.beats[0].h, sc.beats[0].p, (sc.textAt ?? 1.6) * 1000); ST.autoAt = ST.t + (sc.textAt ?? 1.6) + readTime(sc.beats[0]) + 2;
      drawPips(); setupInteract(sc); AU.mix(WORLDS[sc.world].audio, 1.5); AU.setScale(WORLDS[sc.world].scale); AU.chord(0); AU.setBpm(sc.bpm || 66);
      setStage(sc.hud, sc.loc); el.classList.toggle('lightworld', !!WORLDS[sc.world].light);
      [...ticks.children].forEach((b, j) => { b.classList.toggle('cur', j === 0); b.classList.toggle('done', false); });
      Post.u.uFade.value = 0; updateEndbar();
      setTimeout(() => { $('.loader').hidden = true; }, 2600);
    };
    begin.addEventListener('click', start);
    if (opts.autoStart) start();
  }
  const ro = new ResizeObserver(() => resize()); ro.observe(el);
  function close() { if (opts.onClose) opts.onClose(); else destroy(); }
  function destroy() {
    destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
    AU.mix({}, .3); killAll(); try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { } el.remove();
  }
  boot(); requestAnimationFrame(t => { lastT = t; frame(t); });
  const api = {
    destroy, go, next, prev, setBeat: b => setBeat(b, 200, true), openQuiz, story: S,
    get state() { return { scene: ST.i, beat: ST.beat, live: ST.live, scenes: S.scenes.length, beats: cur() ? cur().beats.length : 0, actors: [...actors.keys()] }; },
    start() { $('.begin').click(); }, el, actor: id => getActor(id), setAuto(v) { ST.auto = !!v; $('.auto').classList.toggle('paused', !ST.auto); }
  };
  window.__km = api;
  return api;
}
