/* Plant actors: leaf, plant, flower, tree, pea pod, seed. */
import { THREE, V3, clamp, lerp, sat, smooth, ease, col, bioMat, glowSprite, tubeGeo, blobGeo, curveOf, latheGeo, mesh, group, instanced, onSphere, inSphere, textSprite, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';

function leafGeo(len = 1, wid = .45, seg = 24) {
  const g = new THREE.PlaneGeometry(1, 1, seg, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) * 2; const w = Math.sin(Math.PI * Math.pow(u, .8)) * wid; p.setXYZ(i, u * len, v * w, -Math.abs(v) * w * .35 + Math.sin(u * Math.PI) * .05); }
  g.computeVertexNormals(); return g;
}
const leafMat = (c = '#5bd65b', o = {}) => bioMat(Object.assign({ color: c, color2: '#b6ff4a', pattern: 'stripes', patScale: 9, patK: .25, glow: .15, rim: .9, back: .7 }, o));

defineActor('leaf', {
  desc: 'A single green leaf with midrib and veins; light 0→1 makes it glow as it photosynthesises and releases O₂ bubbles; stomata dots on the surface. sway makes it move in the breeze.',
  radius: 1.3,
  params: { light: { t: 'num', def: 0, min: 0, max: 1.5 }, sway: { t: 'num', def: 1, min: 0, max: 3 }, color: { t: 'color', def: '#5bd65b' } },
  parts: { blade: 'Lamina (leaf blade): the flat green part where photosynthesis happens.', midrib: 'Midrib and veins: xylem brings water, phloem carries away sugar.', petiole: 'Petiole: the leaf stalk.', stomata: 'Stomata: pores (mostly on the lower surface) for gas exchange and transpiration, guarded by guard cells.', tip: 'leaf tip' },
  build(p, ctx) {
    const root = new THREE.Group(), lf = new THREE.Group(); root.add(lf); lf.position.x = -1;
    const blade = mesh(leafGeo(2, .55), leafMat(p.color)); lf.add(blade);
    const mid = mesh(tubeGeo([V3(-.4, 0, 0), V3(.5, 0, .03), V3(1.95, 0, 0)], u => .03 * (1 - u * .8), { seg: 30, rad: 6 }), bioMat({ color: '#d8ff9a', glow: .4 })); lf.add(mid);
    const veins = new THREE.Group(); lf.add(veins); for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { const x = i * .24; veins.add(mesh(tubeGeo([V3(x, 0, .02), V3(x + .22, s * .22 * Math.sin(Math.PI * (x + .2) / 2), .01)], .008, { seg: 4, rad: 4 }), bioMat({ color: '#c8ff9a', glow: .5 }))); }
    const st = instanced(new THREE.SphereGeometry(.018, 6, 4), bioMat({ color: '#ffffff', glow: .8 }), 40, (i, set) => { const u = .15 + ctx.rng() * .7, v = (ctx.rng() - .5) * Math.sin(Math.PI * u) * .8; set(i, u * 2, v, -.03); }); lf.add(st);
    let acc = 0;
    return {
      root, radius: 1.3, parts: { blade, midrib: mid, petiole: o => o.set(-1.3, 0, 0), stomata: st, tip: o => o.set(1, 0, 0) },
      update(t, dt, s) {
        lf.rotation.x = Math.sin(t * .9) * .15 * s.sway; lf.rotation.z = Math.sin(t * .6) * .05 * s.sway; blade.material.uniforms.uGlow.value = .15 + s.light * .7;
        acc += dt * s.light * 5; while (acc > 1) { acc--; const v = lf.localToWorld(V3(.2 + Math.random() * 1.6, (Math.random() - .5) * .5, .05)); ctx.P.spawn(v.x, v.y, v.z, (Math.random() - .5) * .1, .35, .1, 2.2, .06, .03, '#bff8ff', .9, 0, .3); }
      }
    };
  }
});

defineActor('plant', {
  desc: 'A whole flowering plant growing from soil: roots (with root hairs), stem, leaves, flower. grow 0→1 grows it from a seedling; water 0→1 shows water rising up the xylem; tall false makes a dwarf plant (Mendel). flower colour is set by flower.',
  radius: 1.8,
  params: { grow: { t: 'num', def: 1, min: 0, max: 1 }, water: { t: 'num', def: 0, min: 0, max: 2 }, tall: { t: 'bool', def: true }, flower: { t: 'color', def: '#b45cff' }, leaves: { t: 'num', def: 6, min: 0, max: 12 }, roots: { t: 'bool', def: true }, pot: { t: 'bool', def: false } },
  parts: { root_system: 'Roots: anchor the plant and absorb water and minerals through root hairs.', root_hairs: 'Root hairs: tiny extensions that increase surface area for absorption.', stem: 'Stem: holds leaves up to the light; xylem carries water up, phloem carries food.', leaves: 'Leaves: make food by photosynthesis.', flower: 'Flower: the reproductive shoot.', node: 'Node: where a leaf joins the stem.', soil: 'Soil' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), H = p.tall ? 2.6 : 1.2, y0 = -1.3;
    const soil = mesh(new THREE.CylinderGeometry(1.1, 1.1, .18, 40), bioMat({ color: '#7a5230', color2: '#3a2410', pattern: 'noise', patScale: 6, patK: .6, glow: .05, rim: .3 }), 0, y0 - .09, 0); root.add(soil);
    if (p.pot) { const pot = mesh(latheGeo([[.0, -.75], [.75, -.75], [.95, .02], [1.05, .05], [1.05, .12], [.95, .1]], 40), bioMat({ color: '#c8643a', glow: .1, rim: .6 }), 0, y0, 0); root.add(pot); }
    const sc = curveOf([[0, y0, 0], [.05, y0 + H * .3, .03], [-.04, y0 + H * .65, -.02], [0, y0 + H, 0]]); const stem = mesh(tubeGeo(sc, u => .06 * (1 - u * .5), { seg: 40, rad: 8 }), bioMat({ color: '#5bd65b', color2: '#2e9e52', pattern: 'stripes', patScale: 20, patK: .3, glow: .2, rim: .9 })); root.add(stem);
    const leaves = new THREE.Group(); root.add(leaves); const LF = [];
    const nL = Math.round(p.leaves);
    for (let i = 0; i < nL; i++) { const u = .2 + i / Math.max(1, nL) * .65, P = sc.getPointAt(u); const g = new THREE.Group(); g.position.copy(P); g.rotation.y = i * 2.4; const l = mesh(leafGeo(.7 * (1.1 - u * .4), .22), leafMat()); l.rotation.z = .5; g.add(l); leaves.add(g); LF.push({ g, u }); }
    const fl = new THREE.Group(); fl.position.copy(sc.getPointAt(1)); root.add(fl);
    for (let i = 0; i < 6; i++) { const pt = mesh(blobGeo(.14, 2, .1, 2, i, 1.6, .35, 1), bioMat({ color: p.flower, color2: '#ffffff', glow: .35, rim: 1.2 })); pt.position.set(Math.cos(i / 6 * TAU) * .16, .05, Math.sin(i / 6 * TAU) * .16); pt.rotation.y = -i / 6 * TAU; pt.rotation.z = .4; fl.add(pt); }
    fl.add(mesh(new THREE.SphereGeometry(.07, 16, 12), bioMat({ color: '#ffd166', glow: .7 }), 0, .08, 0));
    const rootsG = new THREE.Group(); root.add(rootsG); const rm = bioMat({ color: '#f5e2c0', glow: .25, rim: .8 }), hairs = [];
    const rgrow = (from, dir, len, rad, d) => { const to = from.clone().addScaledVector(dir, len); rootsG.add(mesh(tubeGeo([from, from.clone().lerp(to, .5).add(onSphere(r, len * .12)), to], u => rad * (1 - u * .6), { seg: 8, rad: 5 }), rm)); hairs.push(to); if (d > 0) for (let k = 0; k < 3; k++) rgrow(to, dir.clone().add(V3((r() - .5) * 1.4, -.3, (r() - .5) * 1.4)).normalize(), len * .6, rad * .6, d - 1); };
    rgrow(V3(0, y0, 0), V3(0, -1, 0), .45, .05, 2); rootsG.visible = p.roots;
    const rh = instanced(new THREE.CylinderGeometry(.004, .004, .08, 3), bioMat({ color: '#ffffff', glow: .6 }), hairs.length * 4, (i, set) => { const h = hairs[(i / 4) | 0]; set(i, h.x + (r() - .5) * .08, h.y + (r() - .5) * .08, h.z + (r() - .5) * .08, 1, r() * 3, 0, r() * 3); }); rootsG.add(rh);
    const wat = instanced(new THREE.SphereGeometry(.025, 6, 4), bioMat({ color: '#7cc8ff', glow: 1.2 }), 24, (i, set) => set(i, 0, 0, 0, 0)); root.add(wat); const wu = Array.from({ length: 24 }, (_, i) => i / 24); const P = V3();
    return {
      root, radius: p.tall ? 1.8 : 1.3, parts: { root_system: rootsG, root_hairs: rh, stem, leaves, flower: fl, node: o => o.copy(sc.getPointAt(.4)), soil },
      update(t, dt, s) {
        const g = ease(s.grow); stem.scale.set(1, Math.max(.01, g), 1); stem.position.y = (1 - g) * y0 * -0 + 0; stem.scale.y = Math.max(.01, g); stem.position.y = y0 * (1 - g);
        LF.forEach(L => { const k = sat((g - L.u) * 4); L.g.scale.setScalar(Math.max(.001, ease(k))); L.g.position.copy(sc.getPointAt(L.u)); L.g.position.y = y0 + (L.g.position.y - y0) * g; L.g.rotation.x = Math.sin(t * .8 + L.u * 9) * .06; });
        const fk = sat((g - .85) * 6.6); fl.scale.setScalar(Math.max(.001, ease(fk))); fl.position.y = y0 + (sc.getPointAt(1).y - y0) * g; rootsG.scale.setScalar(Math.max(.01, .3 + .7 * g));
        for (let i = 0; i < 24; i++) { wu[i] = (wu[i] + dt * .15 * s.water) % 1; sc.getPointAt(wu[i], P); wat.userData.set(i, P.x, y0 + (P.y - y0) * g, P.z + .07, s.water > .01 ? 1 : 0); } wat.instanceMatrix.needsUpdate = true;
        root.rotation.z = Math.sin(t * .7) * .015;
      }
    };
  }
});
alias('pea_plant', 'plant', { flower: '#b45cff' }); alias('seedling', 'plant', { grow: .3 }); alias('flowering_plant', 'plant');

defineActor('flower', {
  desc: 'A bisexual flower in close-up: sepals (calyx), petals (corolla), stamens (filament + anther with pollen), and the pistil (stigma, style, ovary with ovules). open 0→1 blooms it; cut 0→1 slices it in half to show the ovary; pollen 0→1 releases pollen.',
  radius: 1.4,
  params: { open: { t: 'num', def: 1, min: 0, max: 1 }, cut: { t: 'num', def: 0, min: 0, max: 1 }, pollen: { t: 'num', def: 0, min: 0, max: 2 }, color: { t: 'color', def: '#ff6fa5' }, petals: { t: 'num', def: 5, min: 3, max: 12 } },
  parts: { sepals: 'Sepals (calyx): green leaf-like parts protecting the bud.', petals: 'Petals (corolla): coloured to attract pollinators.', stamen: 'Stamen (androecium): the male organ, a filament topped by an anther.', anther: 'Anther: bilobed, holds microsporangia that make pollen grains.', pollen: 'Pollen grains: carry the male gametes.', pistil: 'Pistil (gynoecium): the female organ of stigma, style and ovary.', stigma: 'Stigma: the sticky landing platform for pollen.', style: 'Style: the stalk the pollen tube grows down.', ovary: 'Ovary: holds the ovules; it becomes the fruit.', ovules: 'Ovules: each holds an embryo sac with the egg; it becomes the seed.', thalamus: 'Thalamus (receptacle): the swollen tip of the stalk.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), n = Math.round(p.petals);
    const stalk = mesh(tubeGeo([V3(0, -1.6, 0), V3(.05, -1, 0), V3(0, -.35, 0)], .05, { seg: 12, rad: 8 }), bioMat({ color: '#5bd65b', glow: .2 })); root.add(stalk);
    const thal = mesh(new THREE.SphereGeometry(.18, 24, 16), bioMat({ color: '#7dff6b', glow: .2, rim: .8 }), 0, -.32, 0); thal.scale.y = .6; root.add(thal);
    const sepals = new THREE.Group(), petals = new THREE.Group(); root.add(sepals, petals);
    const PG = [], SG = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const g = new THREE.Group(); g.position.y = -.28; g.rotation.y = -a; const pm = mesh(leafGeo(.95, .42, 16), bioMat({ color: p.color, color2: '#ffffff', pattern: 'stripes', patScale: 7, patK: .3, glow: .25, rim: 1.2, back: .8 })); g.add(pm); petals.add(g); PG.push(g); }
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; const g = new THREE.Group(); g.position.y = -.32; g.rotation.y = -a; const sm = mesh(leafGeo(.5, .16, 10), leafMat('#3dbd5b')); g.add(sm); sepals.add(g); SG.push(g); }
    const pis = new THREE.Group(); root.add(pis);
    const ovary = mesh(new THREE.SphereGeometry(.2, 32, 24), bioMat({ color: '#9bffd8', glow: .25, rim: 1.1 }), 0, -.15, 0); ovary.scale.y = 1.2; pis.add(ovary);
    const style = mesh(new THREE.CylinderGeometry(.03, .045, .55, 12), bioMat({ color: '#c8ffb0', glow: .3 }), 0, .27, 0); pis.add(style);
    const stigma = mesh(new THREE.SphereGeometry(.07, 16, 12), bioMat({ color: '#e6ff6a', glow: .6, rim: 1, pattern: 'dots', patScale: 30 }), 0, .57, 0); stigma.scale.y = .6; pis.add(stigma);
    const ovl = new THREE.Group(); pis.add(ovl); for (let i = 0; i < 4; i++) ovl.add(mesh(new THREE.SphereGeometry(.04, 12, 8), bioMat({ color: '#ffffff', glow: .7 }), (i % 2 - .5) * .1, -.25 + (i >> 1) * .16, 0));
    const stam = new THREE.Group(), anthers = []; root.add(stam);
    for (let i = 0; i < n + 1; i++) { const a = i / (n + 1) * TAU; const top = V3(Math.cos(a) * .3, .32 + r() * .08, Math.sin(a) * .3); stam.add(mesh(tubeGeo([V3(Math.cos(a) * .1, -.25, Math.sin(a) * .1), V3(Math.cos(a) * .2, .05, Math.sin(a) * .2), top], .012, { seg: 10, rad: 5 }), bioMat({ color: '#fff1d0', glow: .4 }))); const an = mesh(new THREE.CapsuleGeometry(.035, .07, 4, 8), bioMat({ color: '#ffb52e', glow: .6, rim: 1 }), top.x, top.y + .04, top.z); stam.add(an); anthers.push(an); }
    const cutMats = [ovary.material, style.material]; let acc = 0;
    return {
      root, radius: 1.3, parts: { sepals, petals, stamen: stam, anther: anthers[0], pollen: o => o.copy(anthers[1].position).add(V3(0, .1, 0)), pistil: pis, stigma, style, ovary, ovules: ovl, thalamus: thal },
      update(t, dt, s) {
        const o = ease(s.open); PG.forEach((g, i) => { g.rotation.z = lerp(1.35, .38, o) + Math.sin(t * .8 + i) * .02; }); SG.forEach(g => g.rotation.z = lerp(1.2, -.25, o));
        stam.scale.setScalar(Math.max(.01, o)); pis.scale.setScalar(.6 + .4 * o);
        const ck = s.cut; for (const m of cutMats) m.uniforms.uCut.value.set(0, 0, 1, ck > .01 ? lerp(.25, 0, ck) : -999);
        acc += dt * s.pollen * 12; while (acc > 1) { acc--; const a = anthers[(Math.random() * anthers.length) | 0]; const v = a.getWorldPosition(V3()); ctx.P.spawn(v.x, v.y, v.z, (Math.random() - .5) * .5, .2 + Math.random() * .3, (Math.random() - .5) * .5, 2.5, .05, .03, '#ffd166', 1, .05, .6); }
      }
    };
  }
});
alias('hibiscus', 'flower', { color: '#ff4a6a' }); alias('pea_flower', 'flower', { color: '#b45cff' }); alias('blossom', 'flower');

defineActor('tree', {
  desc: 'A tree with trunk, branches and a canopy of leaves; season: green | autumn | bare. For ecosystems, forests and carbon stores.',
  radius: 2.2,
  params: { season: { t: 'enum', def: 'green', values: ['green', 'autumn', 'bare'] }, sway: { t: 'num', def: 1, min: 0, max: 3 } },
  parts: { trunk: 'Trunk', canopy: 'Canopy of leaves', roots: 'Roots' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), bm = bioMat({ color: '#7a5230', color2: '#3a2410', pattern: 'stripes', patScale: 8, patK: .4, glow: .05, rim: .5 });
    const trunk = mesh(tubeGeo([V3(0, -2, 0), V3(.1, -.8, 0), V3(-.05, .3, 0)], u => .28 * (1 - u * .55), { seg: 20, rad: 12 }), bm); root.add(trunk);
    const br = new THREE.Group(), tips = []; root.add(br);
    const grow = (from, dir, len, rad, d) => { const to = from.clone().addScaledVector(dir, len); br.add(mesh(tubeGeo([from, from.clone().lerp(to, .5).add(onSphere(r, len * .1)), to], u => rad * (1 - u * .4), { seg: 8, rad: 6 }), bm)); if (d === 0) tips.push(to); else for (let k = 0; k < 2; k++) grow(to, dir.clone().add(V3((r() - .5) * 1.4, .4, (r() - .5) * 1.4)).normalize(), len * .75, rad * .65, d - 1); };
    for (let i = 0; i < 3; i++) grow(V3(-.05, .2, 0), V3(Math.cos(i * 2.1), 1.2, Math.sin(i * 2.1)).normalize(), .7, .12, 3);
    const lc = { green: ['#3dbd5b', '#7dff6b'], autumn: ['#ff9a3c', '#ffd166'], bare: ['#3dbd5b', '#7dff6b'] }[p.season];
    const can = new THREE.Group(); root.add(can); if (p.season !== 'bare') for (const t of tips) can.add(mesh(blobGeo(.45 + r() * .2, 3, .2, 2, r() * 9), bioMat({ color: lc[0], color2: lc[1], pattern: 'noise', patScale: 5, patK: .5, glow: .12, rim: .8 }), t.x, t.y, t.z));
    return { root, radius: 2.3, parts: { trunk, canopy: can, roots: o => o.set(0, -2, 0) }, update(t, dt, s) { can.rotation.z = Math.sin(t * .7) * .02 * s.sway; br.rotation.z = can.rotation.z * .7; } };
  }
});
alias('forest', 'tree');

defineActor('pea', {
  desc: 'Garden peas (Mendel’s Pisum sativum): an open pod with seeds. color yellow | green; shape round | wrinkled. count = seeds.',
  radius: 1.1,
  params: { color: { t: 'enum', def: 'yellow', values: ['yellow', 'green'] }, shape: { t: 'enum', def: 'round', values: ['round', 'wrinkled'] }, count: { t: 'num', def: 6, min: 1, max: 10 }, pod: { t: 'bool', def: true } },
  parts: { pod: 'Pea pod (the fruit).', seeds: 'Pea seeds: seed colour and seed shape were two of Mendel’s seven traits.' },
  build(p, ctx) {
    const root = new THREE.Group(), n = Math.round(p.count), C = p.color === 'yellow' ? '#ffe45e' : '#7dff6b', w = p.shape === 'wrinkled';
    const seeds = new THREE.Group(); root.add(seeds);
    for (let i = 0; i < n; i++) seeds.add(mesh(w ? blobGeo(.15, 4, .18, 5, i) : new THREE.SphereGeometry(.15, 24, 16), bioMat({ color: C, glow: .3, rim: 1, pattern: w ? 'folds' : 'none', patScale: 6, color2: '#a08a10', patK: .6 }), (i - (n - 1) / 2) * .32, 0, 0));
    let pod = null; if (p.pod) { const L = n * .32 + .3; const g = new THREE.SphereGeometry(1, 40, 20, 0, TAU, Math.PI * .35, Math.PI * .65); g.scale(L / 2, .3, .32); pod = mesh(g, leafMat('#4cc85a', { back: .9 }), 0, .05, 0); root.add(pod); }
    return { root, radius: Math.max(.8, n * .18), parts: { pod: pod || seeds, seeds }, update(t) { root.rotation.y = Math.sin(t * .3) * .3; } };
  }
});
alias('peas', 'pea'); alias('pea_pod', 'pea');

defineActor('seed', {
  desc: 'A dicot seed (like a bean) that can germinate: seed coat, two cotyledons, plumule and radicle. germinate 0→1 splits the coat, the radicle grows down and the shoot up.',
  radius: 1,
  params: { germinate: { t: 'num', def: 0, min: 0, max: 1 }, cut: { t: 'num', def: 0, min: 0, max: 1 } },
  parts: { seed_coat: 'Seed coat (testa and tegmen).', cotyledons: 'Cotyledons: seed leaves storing food.', plumule: 'Plumule: the embryonic shoot.', radicle: 'Radicle: the embryonic root; it emerges first.', hilum: 'Hilum: the scar where the seed was attached to the fruit.' },
  build(p, ctx) {
    const root = new THREE.Group(), coat = mesh(blobGeo(.55, 4, .04, 2, 3, 1.25, .8, .7), bioMat({ color: '#a8743f', color2: '#e2a982', pattern: 'noise', patK: .5, glow: .1, rim: .8, translucent: true, alphaMin: .5 })); root.add(coat);
    const c1 = mesh(blobGeo(.48, 3, .03, 2, 1, 1.2, .72, .32), bioMat({ color: '#fff1d0', glow: .2, rim: .8 }), 0, 0, .1), c2 = mesh(blobGeo(.48, 3, .03, 2, 2, 1.2, .72, .32), bioMat({ color: '#fff1d0', glow: .2, rim: .8 }), 0, 0, -.1); root.add(c1, c2);
    const rad = mesh(new THREE.BufferGeometry(), bioMat({ color: '#f5e2c0', glow: .3 })), plu = mesh(new THREE.BufferGeometry(), bioMat({ color: '#7dff6b', glow: .3 })); root.add(rad, plu); let last = -1;
    return {
      root, radius: 1, parts: { seed_coat: coat, cotyledons: c1, plumule: o => o.set(.4, .3 + p.germinate, 0), radicle: o => o.set(.5, -.2 - p.germinate, 0), hilum: o => o.set(.2, -.4, 0) },
      update(t, dt, s) {
        const g = s.germinate; c1.position.z = .1 + g * .15; c2.position.z = -.1 - g * .15; coat.material.uniforms.uOpacity.value = 1 - g * .8;
        if (Math.abs(g - last) > .01) { last = g; rad.geometry.dispose(); plu.geometry.dispose(); rad.geometry = tubeGeo([V3(.5, -.1, 0), V3(.6, -.1 - g * .6, 0), V3(.5, -.15 - g * 1.4, 0)], u => .05 * (1 - u * .6) * Math.min(1, g * 5 + .2), { seg: 16, rad: 6 }); plu.geometry = tubeGeo([V3(.45, .1, 0), V3(.55, .1 + g * .5, 0), V3(.4, .15 + g * 1.1, 0)], .035 * Math.min(1, g * 3 + .1), { seg: 16, rad: 6 }); }
      }
    };
  }
});
alias('bean', 'seed'); alias('germination', 'seed', { germinate: .6 });
