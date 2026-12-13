/* Diagram actors: cards, titles, numbers, arrows, flows, graphs, cycles, pathways, timelines, Punnett squares, the sun, plain shapes. */
import { THREE, V3, clamp, lerp, sat, ease, col, hexOf, bioMat, glowSprite, tubeGeo, blobGeo, mesh, group, textPanel, textSprite, textCanvas, FONTS, instanced, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';
import { faceCam, worldPoint, key, splitItem } from './util.js';

/* ---------- card: the universal fallback ---------- */
defineActor('card', {
  desc: 'Glass card with a title, short text and bullets. Use for definitions, key facts and lists; also the fallback for any unknown actor type.',
  radius: 1.4,
  params: {
    title: { t: 'text', def: '', desc: 'heading' }, text: { t: 'text', def: '', desc: 'one or two sentences' }, bullets: { t: 'list', def: [], desc: 'short bullet lines' },
    kicker: { t: 'text', def: '', desc: 'small capitals above the title' }, accent: { t: 'color', def: 'cyan' }, width: { t: 'num', def: 2.6, min: 1, max: 6 }
  },
  parts: { card: 'the card itself' },
  build(p, ctx) {
    const acc = hexOf(p.accent), blocks = [];
    if (p.kicker) blocks.push({ text: String(p.kicker).toUpperCase(), size: 15, weight: 600, color: acc, font: 'mono' });
    if (p.title) blocks.push({ text: p.title, size: 40, weight: 500, font: 'display', color: '#f6f2e8', gap: p.kicker ? 6 : 0, lh: 1.15 });
    if (p.text) blocks.push({ text: p.text, size: 22, color: '#cfe0ee', gap: 12, lh: 1.42 });
    for (const b of p.bullets) blocks.push({ text: b, size: 21, color: '#e6eef6', indent: 22, bullet: true, bulletColor: acc, gap: 9, lh: 1.35 });
    if (!blocks.length) blocks.push({ text: '…', size: 30 });
    const panel = textPanel(blocks, { width: 560, accent: acc, height: 1 });
    const s = p.width / panel.userData.panel.w; panel.scale.setScalar(s);
    const root = group(panel), inner = group(); root.add(inner);
    const R = Math.hypot(p.width, panel.userData.panel.h * s) / 2;
    return { root, radius: R, parts: { card: panel }, update(t, dt) { faceCam(root, ctx.camera, dt, 3); panel.position.y = Math.sin(t * .6) * .03; } };
  }
});
alias('fact', 'card'); alias('definition', 'card'); alias('note', 'card'); alias('list', 'card');

/* ---------- title: big floating words ---------- */
defineActor('title', {
  desc: 'Big floating title words with an optional subtitle, no box. For chapter openers and the one key term of a scene.',
  radius: 1.6,
  params: { text: { t: 'text', def: 'Title' }, sub: { t: 'text', def: '' }, color: { t: 'color', def: '#f6f2e8' }, accent: { t: 'color', def: 'gold' }, width: { t: 'num', def: 3.4, min: 1, max: 8 } },
  parts: { text: 'the title' },
  build(p, ctx) {
    const blocks = [{ text: p.text, size: 64, weight: 500, font: 'display', color: hexOf(p.color), align: 'center', lh: 1.1 }];
    if (p.sub) blocks.push({ text: p.sub, size: 22, color: hexOf(p.accent), font: 'mono', align: 'center', gap: 12 });
    const panel = textPanel(blocks, { width: 760, bg: false, height: 1 }); const s = p.width / panel.userData.panel.w; panel.scale.setScalar(s);
    const root = group(panel);
    return { root, radius: p.width / 2, parts: { text: panel }, update(t, dt) { faceCam(root, ctx.camera, dt, 3); } };
  }
});
alias('heading', 'title'); alias('word', 'title');

/* ---------- number: an animated counter ---------- */
defineActor('number', {
  desc: 'A big glowing number that counts to its value (animate value with "to"). For statistics: 46 chromosomes, 72 beats per minute, 38 ATP.',
  radius: 1.3,
  params: { value: { t: 'num', def: 0, desc: 'animate this' }, decimals: { t: 'num', def: 0, min: 0, max: 3 }, prefix: { t: 'text', def: '' }, suffix: { t: 'text', def: '' }, caption: { t: 'text', def: '' }, color: { t: 'color', def: 'gold' } },
  parts: { number: 'the figure' },
  build(p, ctx) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 420; const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3 * 420 / 1024), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.renderOrder = 30; const halo = glowSprite(p.color, 3.2, .25); halo.position.z = -.1;
    const root = group(halo, m); let last = null; const hex = hexOf(p.color);
    function draw(v) {
      const s = p.prefix + Number(v).toLocaleString('en-IN', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals }) + p.suffix;
      if (s === last) return; last = s; g.clearRect(0, 0, 1024, 420); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let fs = 230; g.font = `500 ${fs}px ${FONTS.display}`; while (g.measureText(s).width > 980 && fs > 60) { fs -= 10; g.font = `500 ${fs}px ${FONTS.display}`; }
      g.shadowColor = hex; g.shadowBlur = 40; g.fillStyle = '#fffaf0'; g.fillText(s, 512, 270);
      if (p.caption) { g.shadowBlur = 0; g.font = `500 44px ${FONTS.sans}`; g.fillStyle = hex; g.fillText(p.caption, 512, 370); }
      tex.needsUpdate = true;
    }
    draw(p.value);
    return { root, radius: 1.5, parts: { number: m }, update(t, dt, s) { draw(s.value); faceCam(root, ctx.camera, dt, 3); halo.material.opacity = .22 + .06 * Math.sin(t * 2); } };
  }
});
alias('counter', 'number'); alias('stat', 'number');

/* ---------- arrow: connects two actors or points ---------- */
function bend(a, b, k) { const m = a.clone().lerp(b, .5), d = b.clone().sub(a), up = V3(0, 1, 0); const n = new THREE.Vector3().crossVectors(d, up); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); n.normalize(); const lift = V3(0, 1, 0).multiplyScalar(d.length() * k).add(n.multiplyScalar(d.length() * k * .3)); return m.add(lift); }
defineActor('arrow', {
  desc: 'A glowing curved arrow from one actor (or "actor.part", or [x,y,z]) to another. Animate grow 0→1 to draw it.',
  radius: .5,
  params: { from: { t: 'json', def: [-1.5, 0, 0], desc: 'actor id, "id.part" or [x,y,z]' }, to: { t: 'json', def: [1.5, 0, 0] }, color: { t: 'color', def: 'gold' }, grow: { t: 'num', def: 1, min: 0, max: 1 }, curve: { t: 'num', def: .2, min: -1, max: 1 }, width: { t: 'num', def: .035, min: .005, max: .3 }, gap: { t: 'num', def: .15, min: 0, max: 2, desc: 'keep clear of the ends (fraction of each actor size)' } },
  parts: { head: 'arrow head', tail: 'start' },
  build(p, ctx) {
    const root = new THREE.Group(), mat = bioMat({ color: p.color, glow: .9, rim: .6 }), headMat = bioMat({ color: p.color, glow: 1, rim: .6 });
    let tube = new THREE.Mesh(new THREE.BufferGeometry(), mat); const head = mesh(new THREE.ConeGeometry(p.width * 3.2, p.width * 9, 14), headMat);
    root.add(tube, head); const A = V3(), B = V3(), la = V3(), lb = V3(); let sig = '', curve = null, start = V3(), end = V3();
    const ends = () => {
      const a = worldPoint(ctx, p.from, A), b = worldPoint(ctx, p.to, B); if (!a || !b) return false;
      const fa = typeof p.from === 'string' && !p.from.includes('.') ? ctx.find(p.from) : null, fb = typeof p.to === 'string' && !p.to.includes('.') ? ctx.find(p.to) : null;
      const d = B.clone().sub(A).normalize();
      if (fa) A.addScaledVector(d, fa.R * (1 + p.gap) * .9); if (fb) B.addScaledVector(d, -fb.R * (1 + p.gap) * .9);
      return true;
    };
    function rebuild() {
      root.updateWorldMatrix(true, false); la.copy(A); lb.copy(B); root.worldToLocal(la); root.worldToLocal(lb);
      const s = la.toArray().concat(lb.toArray()).map(v => v.toFixed(2)).join(); if (s === sig) return; sig = s;
      start.copy(la); end.copy(lb); curve = new THREE.QuadraticBezierCurve3(la.clone(), bend(la, lb, p.curve), lb.clone());
      tube.geometry.dispose(); tube.geometry = tubeGeo(curve, u => p.width * (.6 + .4 * Math.sin(Math.PI * Math.min(u * 1.5, 1))), { seg: 48, rad: 8 });
    }
    return {
      root, radius: .4,
      parts: { head: o => o.copy(curve ? curve.getPoint(1) : end), tail: o => o.copy(start) },
      update(t, dt, s) {
        if (ends()) rebuild(); if (!curve) return;
        const g = sat(s.grow); const n = tube.geometry.index ? tube.geometry.index.count : 0; tube.geometry.setDrawRange(0, Math.floor(n * g / 6) * 6);
        const P = curve.getPoint(Math.max(g, .001)), T = curve.getTangent(Math.max(g, .001)); head.position.copy(P); head.quaternion.setFromUnitVectors(V3(0, 1, 0), T.normalize()); head.visible = g > .02;
        mat.uniforms.uGlow.value = headMat.uniforms.uGlow.value = .8 + .25 * Math.sin(t * 3);
      }
    };
  }
});
alias('link', 'arrow'); alias('pointer', 'arrow');

/* ---------- flow: particles streaming between two places ---------- */
defineActor('flow', {
  desc: 'A stream of glowing particles from one actor/part/point to another: oxygen diffusing, ions crossing, signals, blood, water, food. rate 0 stops it.',
  radius: .5,
  params: { from: { t: 'json', def: [-1.5, 0, 0] }, to: { t: 'json', def: [1.5, 0, 0] }, color: { t: 'color', def: 'cyan' }, rate: { t: 'num', def: 1, min: 0, max: 3, desc: 'speed and density' }, count: { t: 'num', def: 40, min: 4, max: 160 }, size: { t: 'num', def: .06, min: .01, max: .4 }, curve: { t: 'num', def: .15, min: -1, max: 1 }, spread: { t: 'num', def: .12, min: 0, max: 1.5 }, text: { t: 'text', def: '', desc: 'optional symbol on the particles, e.g. O₂' } },
  parts: { start: 'source', end: 'destination' },
  build(p, ctx) {
    const N = Math.round(p.count), root = new THREE.Group(), r = ctx.rng;
    const m = instanced(new THREE.SphereGeometry(1, 12, 8), bioMat({ color: p.color, glow: 1.1, rim: .5 }), N, (i, set) => set(i, 0, 0, 0, 0));
    root.add(m); const off = [], A = V3(), B = V3(), la = V3(), lb = V3(), P = V3(); let curve = null, sig = '';
    for (let i = 0; i < N; i++) off.push({ u: r(), x: (r() - .5) * 2, y: (r() - .5) * 2, z: (r() - .5) * 2, s: .6 + r() * .7 });
    let sprites = [];
    if (p.text) for (let i = 0; i < Math.min(N, 8); i++) { const sp = textSprite(p.text, { height: p.size * 3.2, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', color: '#ffffff' }); root.add(sp); sprites.push(sp); }
    return {
      root, radius: .4, parts: { start: o => o.copy(la), end: o => o.copy(lb) },
      update(t, dt, s) {
        const a = worldPoint(ctx, p.from, A), b = worldPoint(ctx, p.to, B); if (!a || !b) return;
        root.updateWorldMatrix(true, false); la.copy(A); lb.copy(B); root.worldToLocal(la); root.worldToLocal(lb);
        const sg = la.toArray().concat(lb.toArray()).map(v => v.toFixed(2)).join(); if (sg !== sig) { sig = sg; curve = new THREE.QuadraticBezierCurve3(la.clone(), bend(la, lb, p.curve), lb.clone()); }
        const L = la.distanceTo(lb) || 1, sp = s.rate * .35 / Math.max(L, .5) * 2, set = m.userData.set;
        for (let i = 0; i < N; i++) {
          const o = off[i]; o.u += dt * sp * (.7 + o.s * .5); if (o.u > 1) o.u -= 1;
          curve.getPoint(o.u, P); const w = Math.sin(o.u * Math.PI); const sc = s.rate > .01 ? p.size * o.s * Math.min(1, w * 4) : 0;
          set(i, P.x + o.x * p.spread * w, P.y + o.y * p.spread * w, P.z + o.z * p.spread * w, sc);
          if (sprites[i]) { sprites[i].position.set(P.x + o.x * p.spread * w, P.y + o.y * p.spread * w + p.size * 2.2, P.z + o.z * p.spread * w); sprites[i].visible = sc > 0; }
        }
        m.instanceMatrix.needsUpdate = true;
      }
    };
  }
});
alias('stream', 'flow'); alias('diffusion', 'flow'); alias('particles', 'flow');

/* ---------- graph: a chart that draws itself ---------- */
const CURVES = {
  linear: x => x, exp: x => (Math.exp(3.2 * x) - 1) / (Math.exp(3.2) - 1), j_curve: x => (Math.exp(3.6 * x) - 1) / (Math.exp(3.6) - 1),
  logistic: x => 1 / (1 + Math.exp(-11 * (x - .45))), s_curve: x => 1 / (1 + Math.exp(-11 * (x - .45))),
  sigmoid: x => Math.pow(x, 2.6) / (Math.pow(x, 2.6) + Math.pow(.3, 2.6)), oxygen: x => Math.pow(x, 2.6) / (Math.pow(x, 2.6) + Math.pow(.3, 2.6)),
  saturation: x => x / (x + .18) * 1.18, michaelis: x => x / (x + .18) * 1.18, light: x => x / (x + .18) * 1.18,
  bell: x => Math.exp(-Math.pow((x - .5) / .17, 2)), optimum: x => Math.exp(-Math.pow((x - .55) / (x < .55 ? .2 : .1), 2)), temperature: x => Math.exp(-Math.pow((x - .55) / (x < .55 ? .2 : .1), 2)),
  decay: x => Math.exp(-3.5 * x), action_potential: x => { const r = .12; if (x < .2) return r; if (x < .3) return r + (.95 - r) * ease((x - .2) / .1); if (x < .42) return .95 - (.95 + .02) * ease((x - .3) / .12) + .0; if (x < .6) return -.02 + (r + .02) * ease((x - .42) / .18); return r; },
  hormone: x => .2 + .6 * Math.exp(-Math.pow((x - .5) / .08, 2)) + .15 * Math.exp(-Math.pow((x - .75) / .1, 2)),
  oscillate: x => .5 + .4 * Math.sin(x * TAU * 3)
};
defineActor('graph', {
  desc: 'A chart that draws itself (animate draw 0→1) with a moving marker. Preset curves: ' + Object.keys(CURVES).join(', ') + '. Or give points [[x,y],...] in 0..1. shift slides the curve sideways (Bohr effect); curve2 adds a faint comparison curve.',
  radius: 1.9,
  params: {
    curve: { t: 'enum', def: 'sigmoid', values: Object.keys(CURVES) }, points: { t: 'json', def: null }, curve2: { t: 'text', def: '', desc: 'second preset for comparison' },
    draw: { t: 'num', def: 1, min: 0, max: 1 }, marker: { t: 'num', def: -1, min: -1, max: 1, desc: 'x of a glowing dot on the curve; -1 hides' }, shift: { t: 'num', def: 0, min: -.5, max: .5 },
    title: { t: 'text', def: '' }, xlabel: { t: 'text', def: '' }, ylabel: { t: 'text', def: '' }, color: { t: 'color', def: 'cyan' }, color2: { t: 'color', def: 'magenta' }, width: { t: 'num', def: 3.2, min: 1, max: 6 }
  },
  parts: { curve: 'the main line', marker: 'the moving dot', axes: 'x and y axes', peak: 'highest point' },
  build(p, ctx) {
    const W = p.width, H = W * .62, root = new THREE.Group(), plot = new THREE.Group(); root.add(plot); plot.position.set(-W / 2, -H / 2, 0);
    const back = mesh(new THREE.PlaneGeometry(W * 1.16, H * 1.36), new THREE.MeshBasicMaterial({ color: 0x07101c, transparent: true, opacity: .55, depthWrite: false }), W / 2, H / 2 + H * .05, -.03); plot.add(back);
    const axM = bioMat({ color: '#cfe6ff', glow: .5, rim: .2 }), axes = new THREE.Group();
    axes.add(mesh(new THREE.BoxGeometry(W, .014, .014), axM, W / 2, 0, 0), mesh(new THREE.BoxGeometry(.014, H, .014), axM, 0, H / 2, 0)); plot.add(axes);
    for (let i = 1; i <= 4; i++) { const gl = mesh(new THREE.BoxGeometry(W, .004, .004), new THREE.MeshBasicMaterial({ color: 0x6fa8d8, transparent: true, opacity: .18 }), W / 2, H * i / 4, -.01); plot.add(gl); }
    const fn = p.points && Array.isArray(p.points) && p.points.length > 1 ? (pts => x => { const a = pts.map(q => [+q[0], +q[1]]).sort((u, v) => u[0] - v[0]); if (x <= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (x <= a[i][0]) { const k = (x - a[i - 1][0]) / ((a[i][0] - a[i - 1][0]) || 1); return lerp(a[i - 1][1], a[i][1], k); } return a[a.length - 1][1]; })(p.points) : (CURVES[p.curve] || CURVES.sigmoid);
    const f2 = CURVES[String(p.curve2).toLowerCase()] || null;
    const mat = bioMat({ color: p.color, glow: 1, rim: .4 }); const line = new THREE.Mesh(new THREE.BufferGeometry(), mat); plot.add(line);
    let line2 = null; if (f2) { line2 = new THREE.Mesh(tubeGeo(Array.from({ length: 61 }, (_, i) => V3(i / 60 * W, clamp(f2(i / 60), -.05, 1.05) * H * .9, 0)), .012, { seg: 120, rad: 6 }), bioMat({ color: p.color2, glow: .7, rim: .3, translucent: true, opacity: .7 })); plot.add(line2); }
    let lastShift = null; const pt = x => V3(x * W, clamp(fn(clamp(x - lastShift, 0, 1)), -.05, 1.05) * H * .9, 0);
    function build(shift) { lastShift = shift; line.geometry.dispose(); line.geometry = tubeGeo(Array.from({ length: 81 }, (_, i) => pt(i / 80)), .02, { seg: 160, rad: 6 }); }
    build(p.shift);
    const dot = mesh(new THREE.SphereGeometry(.07, 16, 12), bioMat({ color: '#ffffff', glow: 1.4 })), halo = glowSprite(p.color, .6, .8); dot.add(halo); plot.add(dot);
    const lbl = (txt, x, y, o = {}) => { if (!txt) return; const s = textSprite(txt, Object.assign({ height: .16, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', color: '#cfe0ee', size: 24 }, o)); s.position.set(x, y, 0); plot.add(s); };
    lbl(p.title, W / 2, H * 1.12, { height: .22, color: '#ffffff', size: 28 }); lbl(p.xlabel, W / 2, -H * .1); lbl(p.ylabel, -W * .02, H * 1.03);
    let px = 0, peakX = 0; for (let i = 0; i <= 100; i++) if (fn(i / 100) > fn(peakX)) peakX = i / 100;
    return {
      root, radius: Math.hypot(W, H) * .55,
      parts: { curve: line, axes, marker: o => o.copy(dot.position).add(plot.position), peak: o => o.copy(pt(peakX + (lastShift || 0))).add(plot.position) },
      update(t, dt, s) {
        if (Math.abs(s.shift - lastShift) > .004) build(s.shift);
        const n = line.geometry.index.count; line.geometry.setDrawRange(0, Math.floor(n * sat(s.draw) / 6) * 6);
        const mx = s.marker >= 0 ? s.marker : -1; dot.visible = mx >= 0 && s.draw > .02; if (dot.visible) { px = Math.min(mx, s.draw); dot.position.copy(pt(px)); halo.material.opacity = .6 + .3 * Math.sin(t * 4); }
        faceCam(root, ctx.camera, dt, 3);
      }
    };
  }
});
alias('chart', 'graph'); alias('plot', 'graph');

/* ---------- node diagrams: cycle and pathway ---------- */
function nodeFactory(root, p, rng) {
  const nodes = [];
  const make = (label, i, pos, colr) => {
    const g = new THREE.Group(); g.position.copy(pos); root.add(g);
    const m = bioMat({ color: colr, glow: .45, rim: 1.2, seed: i * 3.1 }); const orb = mesh(new THREE.SphereGeometry(.17, 24, 16), m); g.add(orb);
    const halo = glowSprite(colr, .9, .35); g.add(halo);
    const [k, v] = splitItem(label); const txt = k && v ? k + ': ' + v : (v || k);
    const sp = textSprite(txt, { height: p.labelH || .27, size: 30, bg: 'rgba(5,10,20,.6)', border: 'rgba(160,220,255,.28)' }); g.add(sp);
    nodes.push({ g, orb, m, halo, sp, label: txt, key: key(v || k), on: 0 }); return nodes[nodes.length - 1];
  };
  return { nodes, make };
}
const NODE_COLS = ['cyan', 'lime', 'gold', 'magenta', 'orange', 'violet', 'teal', 'pink', 'sky', 'amber'];
defineActor('cycle', {
  desc: 'A cycle diagram: labelled stations on a ring with a glowing pulse running around it (Calvin cycle, Krebs cycle, cardiac cycle, menstrual cycle, nitrogen cycle, cell cycle). Animate step to light station n (1-based).',
  radius: 2,
  params: { items: { t: 'list', def: ['Step one', 'Step two', 'Step three', 'Step four'] }, title: { t: 'text', def: '' }, step: { t: 'num', def: 0, min: 0, max: 20 }, speed: { t: 'num', def: 1, min: 0, max: 5 }, color: { t: 'color', def: 'cyan' }, radius: { t: 'num', def: 1.6, min: .6, max: 4 }, colorful: { t: 'bool', def: true } },
  parts: { center: 'middle of the ring', pulse: 'the travelling pulse', '<item>': 'each station, by its label' },
  build(p, ctx) {
    const root = new THREE.Group(), R = p.radius, n = Math.max(2, p.items.length), F = nodeFactory(root, p, ctx.rng);
    const ring = mesh(new THREE.TorusGeometry(R, .018, 8, 160), bioMat({ color: p.color, glow: .6, rim: .3 })); root.add(ring);
    const parts = { center: o => o.set(0, 0, 0) };
    p.items.forEach((it, i) => { const a = Math.PI / 2 - i / n * TAU; const pos = V3(Math.cos(a) * R, Math.sin(a) * R, 0); const N = F.make(it, i, pos, p.colorful ? NODE_COLS[i % NODE_COLS.length] : p.color); const cx = Math.cos(a), sy = Math.sin(a); N.sp.center.set(cx > .3 ? 0 : cx < -.3 ? 1 : .5, sy > .3 && Math.abs(cx) <= .3 ? 0 : sy < -.3 && Math.abs(cx) <= .3 ? 1 : .5); N.sp.position.set(cx * .3, sy * .3, .02); parts[N.key] = N.g; });
    // arrowheads between stations
    const headM = bioMat({ color: p.color, glow: .9 });
    for (let i = 0; i < n; i++) { const a = Math.PI / 2 - (i + .5) / n * TAU; const h = mesh(new THREE.ConeGeometry(.06, .16, 10), headM, Math.cos(a) * R, Math.sin(a) * R, 0); h.rotation.z = a + Math.PI; root.add(h); }
    if (p.title) { const tt = textPanel([{ text: p.title, size: 34, font: 'display', color: '#f6f2e8', align: 'center' }], { width: 420, bg: false, height: .4 }); root.add(tt); }
    const pulse = glowSprite('#ffffff', .55, 1); root.add(pulse); let ang = 0; parts.pulse = o => o.copy(pulse.position);
    return {
      root, radius: R + 1.5, parts,
      update(t, dt, s) {
        ang += dt * s.speed * .5; const a = Math.PI / 2 - ang; pulse.position.set(Math.cos(a) * R, Math.sin(a) * R, .05);
        const st = Math.round(s.step);
        F.nodes.forEach((N, i) => { const tgt = st === i + 1 ? 1 : 0; N.on = lerp(N.on, tgt, 1 - Math.exp(-dt * 5)); N.g.scale.setScalar(1 + N.on * .45); N.m.uniforms.uGlow.value = .45 + N.on * 1.2; N.halo.material.opacity = .3 + N.on * .7;
          const d = Math.abs(((ang / TAU * n - i) % n + n) % n); if (d < .15 || d > n - .15) N.m.uniforms.uGlow.value += .5; });
        faceCam(root, ctx.camera, dt, 2.5);
      }
    };
  }
});
alias('loop', 'cycle'); alias('krebs_cycle', 'cycle', { title: 'Krebs cycle' }); alias('calvin_cycle', 'cycle', { title: 'Calvin cycle', items: ['Carboxylation: CO₂ + RuBP', '3-PGA', 'Reduction (ATP, NADPH)', 'G3P → sugar', 'Regeneration of RuBP'] });

defineActor('pathway', {
  desc: 'A chain of labelled steps joined by arrows, left to right or top to bottom (glycolysis, the flow of genetic information DNA→RNA→protein, a reflex arc, digestion, a food chain). Animate reveal (how many steps show) and step (which glows).',
  radius: 2.2,
  params: { items: { t: 'list', def: ['DNA', 'RNA', 'Protein'] }, reveal: { t: 'num', def: 99, min: 0, max: 99 }, step: { t: 'num', def: 0, min: 0, max: 30 }, vertical: { t: 'bool', def: false }, color: { t: 'color', def: 'cyan' }, title: { t: 'text', def: '' }, gap: { t: 'num', def: 1.3, min: .5, max: 3 } },
  parts: { '<item>': 'each step by its label', first: 'first step', last: 'last step' },
  build(p, ctx) {
    const root = new THREE.Group(), n = Math.max(1, p.items.length), F = nodeFactory(root, p, ctx.rng), L = (n - 1) * p.gap, parts = {};
    const headM = bioMat({ color: p.color, glow: .9 }), linkM = bioMat({ color: p.color, glow: .6 }); const links = [];
    p.items.forEach((it, i) => {
      const pos = p.vertical ? V3(0, L / 2 - i * p.gap, 0) : V3(-L / 2 + i * p.gap, Math.sin(i * 1.3) * .12, 0);
      const N = F.make(it, i, pos, NODE_COLS[i % NODE_COLS.length]); N.sp.position.set(p.vertical ? .3 : 0, p.vertical ? 0 : (i % 2 ? -.42 : .42), .02); if (p.vertical) N.sp.center.set(0, .5);
      parts[N.key] = N.g; if (i === 0) parts.first = N.g; if (i === n - 1) parts.last = N.g;
      if (i > 0) { const a = F.nodes[i - 1].g.position, b = pos, d = b.clone().sub(a), len = d.length() - .44; const lg = new THREE.Group(); lg.position.copy(a.clone().lerp(b, .5)); lg.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
        lg.add(mesh(new THREE.CylinderGeometry(.015, .015, len - .12, 8), linkM, 0, -.06, 0), mesh(new THREE.ConeGeometry(.055, .14, 10), headM, 0, len / 2 - .07, 0)); root.add(lg); links.push(lg); }
    });
    if (p.title) { const tt = textPanel([{ text: p.title, size: 32, font: 'display', color: '#f6f2e8', align: 'center' }], { width: 520, bg: false, height: .34 }); tt.position.set(0, p.vertical ? L / 2 + .6 : .95, 0); root.add(tt); }
    return {
      root, radius: Math.max(L / 2 + .8, 1.2), parts,
      update(t, dt, s) {
        const st = Math.round(s.step);
        F.nodes.forEach((N, i) => { const vis = sat(s.reveal - i); N.on = lerp(N.on, st === i + 1 ? 1 : 0, 1 - Math.exp(-dt * 5)); N.g.scale.setScalar(Math.max(1e-3, ease(vis) * (1 + N.on * .4))); N.m.uniforms.uGlow.value = .45 + N.on * 1.3 + .15 * Math.sin(t * 2 + i); });
        links.forEach((lg, i) => lg.scale.setScalar(Math.max(1e-3, ease(sat(s.reveal - i - 1)))));
        faceCam(root, ctx.camera, dt, 2.5);
      }
    };
  }
});
alias('chain', 'pathway'); alias('steps', 'pathway'); alias('food_chain', 'pathway'); alias('central_dogma', 'pathway', { items: ['DNA', 'mRNA', 'Protein'] });

/* ---------- timeline ---------- */
defineActor('timeline', {
  desc: 'A glowing timeline of dated events ("1665: Hooke names the cell"). Animate progress 0→1 to travel along it and focus to light event n (1-based). For history of discoveries.',
  radius: 2.6,
  params: { items: { t: 'list', def: ['1665: Robert Hooke names the cell', '1838: Schleiden and Schwann', '1855: Virchow — omnis cellula e cellula'] }, progress: { t: 'num', def: 1, min: 0, max: 1 }, focus: { t: 'num', def: 0, min: 0, max: 30 }, color: { t: 'color', def: 'gold' }, length: { t: 'num', def: 5, min: 2, max: 12 } },
  parts: { '<year or label>': 'each event', now: 'the travelling marker' },
  build(p, ctx) {
    const root = new THREE.Group(), n = Math.max(1, p.items.length), L = p.length, parts = {};
    const axis = mesh(new THREE.CylinderGeometry(.018, .018, L, 10), bioMat({ color: p.color, glow: .7 })); axis.rotation.z = Math.PI / 2; root.add(axis);
    const ev = p.items.map((it, i) => {
      const [y, label] = splitItem(it), x = n === 1 ? 0 : -L / 2 + i / (n - 1) * L, up = i % 2 === 0;
      const g = new THREE.Group(); g.position.x = x; root.add(g);
      const m = bioMat({ color: p.color, glow: .5, rim: 1 }), orb = mesh(new THREE.SphereGeometry(.09, 18, 12), m); g.add(orb);
      const stem = mesh(new THREE.CylinderGeometry(.006, .006, .45, 6), new THREE.MeshBasicMaterial({ color: col(p.color), transparent: true, opacity: .5 }), 0, up ? .25 : -.25, 0); g.add(stem);
      const card = textPanel([{ text: y, size: 30, weight: 600, font: 'mono', color: hexOf(p.color) }, { text: label, size: 21, color: '#e8eef5', gap: 4, lh: 1.3 }], { width: 300, height: .85, pad: 16 });
      card.position.set(0, up ? .9 : -.9, 0); g.add(card);
      const o = { g, m, card, x, on: 0 }; if (y) parts[key(y)] = g; parts[key(label).slice(0, 40)] = g; return o;
    });
    const now = glowSprite('#ffffff', .5, 1); root.add(now); parts.now = o => o.copy(now.position);
    return {
      root, radius: L / 2 + .5, parts,
      update(t, dt, s) {
        const px = -L / 2 + s.progress * L; now.position.set(px, 0, .02); const f = Math.round(s.focus);
        ev.forEach((e, i) => { const vis = sat((px - e.x) / .35 + 1); e.on = lerp(e.on, f === i + 1 ? 1 : 0, 1 - Math.exp(-dt * 5)); e.g.scale.setScalar(Math.max(1e-3, ease(vis)) * (1 + e.on * .18)); e.m.uniforms.uGlow.value = .5 + e.on * 1.2; });
        faceCam(root, ctx.camera, dt, 2.5);
      }
    };
  }
});

/* ---------- Punnett square ---------- */
function gametes(gt) { const s = String(gt).replace(/\s/g, ''); const pairs = []; for (let i = 0; i + 1 < s.length; i += 2) pairs.push([s[i], s[i + 1]]); let out = ['']; for (const pr of pairs) { const nx = []; for (const o of out) for (const a of new Set(pr)) nx.push(o + a); out = nx; } return out.length ? out : ['?']; }
defineActor('punnett', {
  desc: 'A Punnett square for a monohybrid (Tt × Tt) or dihybrid (RrYy × RrYy) cross. Squares fill in as reveal goes 0→1; offspring showing the dominant first trait glow in dom colour.',
  radius: 1.9,
  params: { p1: { t: 'text', def: 'Tt' }, p2: { t: 'text', def: 'Tt' }, reveal: { t: 'num', def: 1, min: 0, max: 1 }, dom: { t: 'color', def: 'gold' }, rec: { t: 'color', def: 'lime' }, title: { t: 'text', def: '' } },
  parts: { grid: 'the square', parent1: 'gametes on top', parent2: 'gametes on the side' },
  build(p, ctx) {
    const root = new THREE.Group(), g1 = gametes(p.p1), g2 = gametes(p.p2), n = g1.length, m2 = g2.length, S = Math.min(.8, 3 / Math.max(n, m2)), W = n * S, H = m2 * S;
    const grid = new THREE.Group(); root.add(grid); const cells = [];
    const lm = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .55 });
    for (let i = 0; i <= n; i++) grid.add(mesh(new THREE.BoxGeometry(.012, H, .012), lm, -W / 2 + i * S, 0, 0));
    for (let j = 0; j <= m2; j++) grid.add(mesh(new THREE.BoxGeometry(W, .012, .012), lm, 0, H / 2 - j * S, 0));
    const lead = String(p.p1).replace(/\s/g, '')[0] || 'A';
    for (let j = 0; j < m2; j++) for (let i = 0; i < n; i++) {
      let gt = ''; for (let k = 0; k < g1[i].length; k++) { const a = g1[i][k], b = g2[j][k] || ''; gt += [a, b].sort((x, y) => (x === x.toUpperCase() ? 0 : 1) - (y === y.toUpperCase() ? 0 : 1)).join(''); }
      const domi = gt.includes(lead.toUpperCase()); const c = domi ? p.dom : p.rec;
      const cg = new THREE.Group(); cg.position.set(-W / 2 + (i + .5) * S, H / 2 - (j + .5) * S, 0); grid.add(cg);
      const pea = mesh(new THREE.SphereGeometry(S * .17, 20, 14), bioMat({ color: c, glow: .35, rim: .9, wobble: gt.toLowerCase().includes('rr') && !/R/.test(gt) ? .02 : 0 }), 0, S * .14, 0); cg.add(pea);
      const tx = textSprite(gt, { height: S * .26, size: 30, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', font: 'mono' }); tx.position.y = -S * .22; cg.add(tx);
      cells.push({ cg, k: (i + j * n) / (n * m2) });
    }
    const gl = (txt, x, y) => { const s = textSprite(txt, { height: S * .3, size: 30, font: 'mono', color: '#ffe8a8' }); s.position.set(x, y, 0); root.add(s); return s; };
    const top = new THREE.Group(), side = new THREE.Group(); root.add(top, side);
    g1.forEach((g, i) => top.add(gl(g, -W / 2 + (i + .5) * S, H / 2 + S * .35)));
    g2.forEach((g, j) => side.add(gl(g, -W / 2 - S * .45, H / 2 - (j + .5) * S)));
    gl('♀ ' + p.p1, 0, H / 2 + S * .85).scale.multiplyScalar(.9); gl('♂ ' + p.p2, -W / 2 - S * 1.2, 0).scale.multiplyScalar(.9);
    if (p.title) { const tt = textPanel([{ text: p.title, size: 32, font: 'display', color: '#f6f2e8', align: 'center' }], { width: 520, bg: false, height: .34 }); tt.position.y = -H / 2 - .45; root.add(tt); }
    return {
      root, radius: Math.max(W, H) * .8 + .5, parts: { grid, parent1: o => o.set(0, H / 2 + S * .4, 0), parent2: o => o.set(-W / 2 - S * .5, 0, 0) },
      update(t, dt, s) { for (const c of cells) c.cg.scale.setScalar(Math.max(1e-3, ease(sat((s.reveal - c.k) * cells.length / 2.2)))); faceCam(root, ctx.camera, dt, 2.5); }
    };
  }
});
alias('punnett_square', 'punnett'); alias('cross', 'punnett');

/* ---------- sun ---------- */
defineActor('sun', {
  desc: 'A glowing sun with a corona and soft rays: light energy for photosynthesis, the energy source of ecosystems.',
  radius: 1,
  params: { intensity: { t: 'num', def: 1, min: 0, max: 2 }, color: { t: 'color', def: '#ffd27a' } },
  parts: { core: 'the sun', rays: 'sunlight' },
  build(p) {
    const core = mesh(blobGeo(.7, 4, .02, 2, 3), bioMat({ color: p.color, color2: '#ff8a2a', pattern: 'noise', patK: .5, patScale: 4, glow: 1.6, rim: 1.5, wobble: .02 }));
    const c1 = glowSprite(p.color, 3.4, .55), c2 = glowSprite('#ff9a40', 6, .25), rays = new THREE.Group();
    for (let i = 0; i < 14; i++) { const r = mesh(new THREE.PlaneGeometry(.06, 2.2), new THREE.MeshBasicMaterial({ color: col(p.color), transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); r.rotation.z = i / 14 * TAU; r.position.set(Math.sin(-i / 14 * TAU) * 1.5, Math.cos(i / 14 * TAU) * 1.5, 0); rays.add(r); }
    const root = group(c2, c1, rays, core);
    return { root, radius: 1, parts: { core, rays }, update(t, dt, s) { core.material.uniforms.uGlow.value = 1.2 * s.intensity + .2; c1.material.opacity = .5 * s.intensity; c2.material.opacity = .22 * s.intensity; rays.rotation.z = t * .05; rays.children.forEach((r, i) => r.material.opacity = .16 * s.intensity * (.6 + .4 * Math.sin(t * 1.5 + i))); } };
  }
});
alias('sunlight', 'sun'); alias('light_source', 'sun');

/* ---------- plain shapes ---------- */
defineActor('blob', {
  desc: 'A plain glowing organic blob or sphere: a placeholder body, a droplet, a food particle, a generic molecule or an egg. shape: sphere | blob | capsule | ring | cube.',
  radius: 1,
  params: { shape: { t: 'enum', def: 'blob', values: ['blob', 'sphere', 'capsule', 'ring', 'cube', 'disc'] }, color: { t: 'color', def: 'cyan' }, color2: { t: 'color', def: '' }, glow: { t: 'num', def: .2, min: 0, max: 2 }, pattern: { t: 'enum', def: 'none', values: ['none', 'cells', 'stripes', 'noise', 'folds', 'dots'] }, translucent: { t: 'bool', def: false }, pulse: { t: 'num', def: 0, min: 0, max: 2 }, text: { t: 'text', def: '' } },
  parts: { body: 'the shape' },
  build(p, ctx) {
    const G = { blob: () => blobGeo(1, 5, .12, 1.5, ctx.rng() * 9), sphere: () => new THREE.SphereGeometry(1, 48, 32), capsule: () => new THREE.CapsuleGeometry(.55, 1, 12, 32), ring: () => new THREE.TorusGeometry(.8, .22, 24, 80), cube: () => new THREE.BoxGeometry(1.4, 1.4, 1.4), disc: () => new THREE.CylinderGeometry(1, 1, .2, 48) }[p.shape]();
    const body = mesh(G, bioMat({ color: p.color, color2: p.color2 || p.color, glow: p.glow, pattern: p.pattern, translucent: p.translucent, opacity: .85, wobble: p.shape === 'blob' ? .04 : 0 }));
    const root = group(body); if (p.text) { const s = textSprite(p.text, { height: .32, size: 32, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)' }); s.position.z = 1.05; root.add(s); }
    return { root, radius: 1, parts: { body }, update(t, dt, s) { const k = 1 + Math.sin(t * 2.4) * .05 * s.pulse; body.scale.setScalar(k); body.rotation.y += dt * .1; } };
  }
});
alias('sphere', 'blob', { shape: 'sphere' }); alias('ball', 'blob', { shape: 'sphere' }); alias('droplet', 'blob', { shape: 'sphere', color: 'sky', translucent: true }); alias('egg', 'blob', { shape: 'sphere', color: 'cream' });
