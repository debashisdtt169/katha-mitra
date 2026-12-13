/* Human body actors: heart, lungs, alveolus, neuron, synapse, blood vessel, blood cells, sarcomere, organs, human figure. */
import { THREE, V3, clamp, lerp, sat, smooth, ease, col, bioMat, glowSprite, tubeGeo, blobGeo, curveOf, latheGeo, mesh, group, instanced, onSphere, inSphere, textSprite, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';

const _w = V3();
function cutter(camera) {
  const L = [];
  return { add(m, r) { L.push({ m, r }); return m; }, set(k) { for (const { m, r } of L) { const u = m.material.uniforms.uCut.value; if (k < .002) { u.w = -999; continue; } _w.copy(camera.position); m.worldToLocal(_w); _w.y *= .2; _w.normalize(); u.set(_w.x, _w.y, _w.z, lerp(r * 1.05, -r * .05, ease(k))); } } };
}
/* moves instanced dots along curves */
function streams(root, curves, color, per, size) {
  const n = curves.length * per, m = instanced(new THREE.SphereGeometry(size, 8, 6), bioMat({ color, glow: 1, rim: .4 }), n, (i, set) => set(i, 0, 0, 0, 0)); root.add(m);
  const u = Array.from({ length: n }, (_, i) => (i % per) / per + Math.random() * .02), P = V3();
  return { m, step(dt, sp, on) { for (let i = 0; i < n; i++) { const c = curves[(i / per) | 0]; u[i] = (u[i] + dt * sp * (.8 + (i % 5) * .08)) % 1; c.getPointAt(u[i], P); m.userData.set(i, P.x, P.y, P.z, on); } m.instanceMatrix.needsUpdate = true; } };
}

/* ===================== HEART ===================== */
defineActor('heart', {
  desc: 'A beating human heart: four chambers (right atrium/ventricle blue, left atrium/ventricle red), valves, aorta, pulmonary artery, venae cavae, pulmonary veins. rate in beats per minute (0 stops); phase -1 runs automatically or set 0→1 to scrub the cardiac cycle (0–0.1 atrial systole, 0.12–0.42 ventricular systole, rest diastole); flow shows blood paths; cut opens the chambers.',
  radius: 1.6,
  params: { rate: { t: 'num', def: 72, min: 0, max: 180 }, phase: { t: 'num', def: -1, min: -1, max: 1 }, flow: { t: 'num', def: 0, min: 0, max: 1 }, cut: { t: 'num', def: 0, min: 0, max: 1 }, sound: { t: 'bool', def: true } },
  parts: {
    right_atrium: 'Right atrium: receives deoxygenated blood from the body through the superior and inferior venae cavae.', right_ventricle: 'Right ventricle: pumps deoxygenated blood to the lungs through the pulmonary artery.',
    left_atrium: 'Left atrium: receives oxygenated blood from the lungs through the pulmonary veins.', left_ventricle: 'Left ventricle: the thickest-walled chamber; pumps oxygenated blood to the whole body through the aorta.',
    aorta: 'Aorta: the largest artery, carrying oxygenated blood from the left ventricle to the body.', pulmonary_artery: 'Pulmonary artery: carries deoxygenated blood to the lungs (the only artery with deoxygenated blood).',
    vena_cava: 'Superior and inferior venae cavae: bring deoxygenated blood back to the right atrium.', pulmonary_veins: 'Pulmonary veins: bring oxygenated blood from the lungs to the left atrium.',
    tricuspid_valve: 'Tricuspid valve: between the right atrium and right ventricle.', bicuspid_valve: 'Bicuspid (mitral) valve: between the left atrium and left ventricle.', semilunar_valves: 'Semilunar valves: at the openings of the pulmonary artery and aorta; their closing makes the "dub" sound.',
    sa_node: 'Sino-atrial (SA) node: the pacemaker in the right atrium wall that starts every beat.', av_node: 'Atrio-ventricular (AV) node: passes the impulse to the bundle of His and Purkinje fibres.', septum: 'Interventricular septum: the wall separating left and right sides.'
  },
  build(p, ctx) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.rotation.z = -.35; const cut = cutter(ctx.camera);
    const ch = (r, x, y, z, color, seed, sx, sy, sz) => { const m = mesh(blobGeo(r, 4, .08, 1.6, seed, sx, sy, sz), bioMat({ color, color2: '#ffffff', glow: .2, rim: 1.1, pattern: 'noise', patK: .25, patScale: 3, back: .35 }), x, y, z); body.add(m); cut.add(m, r * Math.max(sx, sy, sz)); return m; };
    const RA = ch(.42, -.5, .42, .12, '#4f6dff', 1, 1, 1, .9), RV = ch(.62, -.3, -.32, .22, '#5d6dff', 2, .9, 1.1, .8), LA = ch(.4, .45, .5, -.15, '#ff4a5a', 3, 1, .95, .9), LV = ch(.7, .3, -.4, -.05, '#e0283c', 4, .95, 1.2, .9);
    const vm = c => bioMat({ color: c, glow: .25, rim: 1, back: .4 });
    const aortaC = curveOf([[.2, .2, -.05], [.15, 1, 0], [0, 1.5, -.1], [-.45, 1.4, -.3], [-.6, .6, -.45]]); const aorta = mesh(tubeGeo(aortaC, .2, { seg: 60, rad: 18 }), vm('#ff3d4e')); body.add(aorta);
    const paC = curveOf([[-.15, .1, .4], [-.05, .8, .45], [.25, 1.05, .3], [.7, 1.1, .1]]); const pa = mesh(tubeGeo(paC, .17, { seg: 50, rad: 16 }), vm('#5d6dff')); body.add(pa);
    const svcC = curveOf([[-.75, 1.6, .05], [-.68, 1.1, .1], [-.55, .7, .1]]), ivcC = curveOf([[-.7, -1.4, -.05], [-.65, -.6, 0], [-.55, .2, .05]]);
    const vc = group(mesh(tubeGeo(svcC, .14, { seg: 30, rad: 14 }), vm('#3b4fff')), mesh(tubeGeo(ivcC, .15, { seg: 30, rad: 14 }), vm('#3b4fff'))); body.add(vc);
    const pvC1 = curveOf([[1.25, .75, -.1], [.85, .62, -.12], [.55, .55, -.15]]), pvC2 = curveOf([[1.2, .3, -.3], [.85, .38, -.25], [.55, .45, -.2]]);
    const pv = group(mesh(tubeGeo(pvC1, .08, { seg: 20, rad: 10 }), vm('#ff6a6a')), mesh(tubeGeo(pvC2, .08, { seg: 20, rad: 10 }), vm('#ff6a6a'))); body.add(pv);
    const valve = (x, y, z, c) => { const v = mesh(new THREE.TorusGeometry(.13, .03, 8, 24), bioMat({ color: c, glow: .9, rim: .5 }), x, y, z); v.rotation.x = Math.PI / 2.2; body.add(v); return v; };
    const tri = valve(-.42, .05, .2, '#c8f0ff'), bic = valve(.38, .1, -.08, '#ffd0d0'), semi = group(valve(-.12, .25, .38, '#ffffff'), valve(.18, .32, -.02, '#ffffff')); body.add(semi);
    const sa = glowSprite('#ffe45e', .35, 0); sa.position.set(-.62, .72, .25); body.add(sa); const av = glowSprite('#ffe45e', .3, 0); av.position.set(-.15, .12, .15); body.add(av);
    const deoC = [curveOf([[-.75, 1.6, .05], [-.6, .9, .15], [-.5, .4, .2], [-.4, -.1, .3], [-.3, -.5, .35], [-.15, 0, .45], [-.08, .7, .48], [.2, 1.05, .32], [.7, 1.1, .1]]), curveOf([[-.7, -1.4, -.05], [-.6, -.2, .1], [-.45, .3, .2], [-.4, -.2, .32], [-.25, -.55, .35], [-.12, 0, .45], [-.05, .8, .45], [.25, 1.05, .3], [.7, 1.1, .1]])];
    const oxC = [curveOf([[1.25, .75, -.1], [.6, .55, -.15], [.42, .35, -.1], [.32, -.2, -.05], [.3, -.65, -.05], [.22, -.1, -.05], [.17, .6, 0], [.1, 1.25, -.02], [-.2, 1.5, -.15], [-.5, 1.3, -.32], [-.6, .6, -.45]]), curveOf([[1.2, .3, -.3], [.6, .45, -.2], [.4, .2, -.1], [.35, -.4, -.05], [.25, -.7, -.05], [.2, -.05, -.05], [.15, .7, 0], [.05, 1.35, -.05], [-.3, 1.5, -.2], [-.55, 1.2, -.35], [-.6, .6, -.45]])];
    const blue = streams(body, deoC, '#6f7dff', 22, .045), red = streams(body, oxC, '#ff5a5a', 22, .045);
    let cp = 0, lastCp = 0;
    return {
      root, radius: 1.6,
      parts: { right_atrium: RA, right_ventricle: RV, left_atrium: LA, left_ventricle: LV, aorta, pulmonary_artery: pa, vena_cava: vc, pulmonary_veins: pv, tricuspid_valve: tri, bicuspid_valve: bic, semilunar_valves: semi, sa_node: sa, av_node: av, septum: o => body.localToWorld(o.set(0, -.3, .35)) && root.worldToLocal(o) },
      update(t, dt, s) {
        cut.set(s.cut);
        if (s.phase >= 0) cp = s.phase % 1; else cp = (cp + dt * s.rate / 60) % 1;
        const atr = s.rate > 0 || s.phase >= 0 ? Math.sin(Math.PI * sat(cp / .1)) * (cp < .1 ? 1 : 0) : 0, ven = (cp > .12 && cp < .42) ? Math.sin(Math.PI * (cp - .12) / .3) : 0;
        RA.scale.setScalar(1 - .14 * atr); LA.scale.setScalar(1 - .14 * atr); RV.scale.setScalar(1 - .12 * ven); LV.scale.setScalar(1 - .12 * ven);
        body.scale.setScalar(1 + .015 * Math.sin(cp * TAU));
        sa.material.opacity = cp < .08 ? 1 - cp / .08 : 0; av.material.opacity = cp > .08 && cp < .16 ? 1 - Math.abs(cp - .12) / .04 : 0;
        tri.material.uniforms.uGlow.value = bic.material.uniforms.uGlow.value = .3 + atr * 1.2; semi.children.forEach(v => v.material.uniforms.uGlow.value = .3 + ven * 1.4);
        if (s.sound && s.rate > 0 && s.phase < 0 && lastCp < .12 && cp >= .12) ctx.sfx('beat', .8); lastCp = cp;
        const sp = .12 + ven * .35 + atr * .1; blue.step(dt, sp, s.flow > .01 ? s.flow : 0); red.step(dt, sp, s.flow > .01 ? s.flow : 0);
      }
    };
  }
});
alias('human_heart', 'heart');

/* ===================== LUNGS ===================== */
function branches(root, from, dir, len, rad, depth, mat, r, out) {
  const to = from.clone().addScaledVector(dir, len); root.add(mesh(tubeGeo([from, from.clone().lerp(to, .5).add(onSphere(r, len * .06)), to], rad, { seg: 8, rad: 6 }), mat)); out.push(to);
  if (depth <= 0) return; for (let k = 0; k < 2; k++) { const d = dir.clone().add(V3((k ? 1 : -1) * .55, -.2, (r() - .5) * .6)).normalize(); branches(root, to, d, len * .72, rad * .7, depth - 1, mat, r, out); }
}
defineActor('lungs', {
  desc: 'Breathing lungs: trachea with cartilage rings, two bronchi, a branching bronchiole tree inside two translucent lungs, and the diaphragm. rate in breaths per minute; inhale -1 automatic or 0→1 manual; air shows air flowing in and out.',
  radius: 1.8,
  params: { rate: { t: 'num', def: 14, min: 0, max: 40 }, inhale: { t: 'num', def: -1, min: -1, max: 1 }, air: { t: 'num', def: 1, min: 0, max: 1 }, color: { t: 'color', def: '#ff8fb0' } },
  parts: { trachea: 'Trachea (windpipe): kept open by C-shaped rings of cartilage.', bronchi: 'Primary bronchi: the trachea divides into the right and left bronchus.', bronchioles: 'Bronchioles: repeatedly branching tubes ending in alveoli.', right_lung: 'Right lung: three lobes.', left_lung: 'Left lung: two lobes, with a notch for the heart.', diaphragm: 'Diaphragm: a dome of muscle; it contracts and flattens during inspiration, enlarging the chest cavity.', alveoli: 'Alveoli: millions of tiny air sacs where O₂ and CO₂ are exchanged with blood.', pleura: 'Pleura: a double membrane around each lung with fluid that reduces friction.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group();
    const lm = seed => bioMat({ color: p.color, color2: '#ffd0e0', translucent: true, alphaMin: .1, opacity: .85, rim: 1.3, glow: .12, pattern: 'cells', patScale: 5, patK: .35, seed });
    const RL = mesh(blobGeo(.8, 4, .08, 1.4, 2, .72, 1.2, .62), lm(1), -.62, -.25, 0), LL = mesh(blobGeo(.75, 4, .08, 1.4, 5, .66, 1.15, .6), lm(2), .6, -.28, 0); root.add(RL, LL);
    const tr = mesh(new THREE.CylinderGeometry(.11, .11, 1, 20, 1, true), bioMat({ color: '#e8f0ff', color2: '#9ab8d8', pattern: 'stripes', patScale: 12, patK: .7, glow: .2, rim: .9 }), 0, 1.1, 0); root.add(tr);
    const tm = bioMat({ color: '#ffd0e0', glow: .35, rim: .8 }), tree = new THREE.Group(), ends = []; root.add(tree);
    branches(tree, V3(0, .6, 0), V3(-.75, -.6, 0).normalize(), .45, .085, 3, tm, r, ends); branches(tree, V3(0, .6, 0), V3(.75, -.6, 0).normalize(), .42, .08, 3, tm, r, ends);
    const alv = instanced(new THREE.SphereGeometry(.05, 10, 8), bioMat({ color: '#ff6fa5', glow: .5, rim: 1 }), ends.length * 3, (i, set) => { const e = ends[(i / 3) | 0]; set(i, e.x + (r() - .5) * .1, e.y + (r() - .5) * .1, e.z + (r() - .5) * .1); }); tree.add(alv);
    const dg = new THREE.SphereGeometry(1.5, 48, 12, 0, TAU, 0, .7); const dia = mesh(dg, bioMat({ color: '#ff6a6a', color2: '#ffc0c0', pattern: 'stripes', patScale: 10, patK: .3, glow: .15, rim: .9, translucent: true, alphaMin: .5 }), 0, -1.95, 0); dia.scale.y = .55; root.add(dia);
    const airC = [curveOf([[0, 1.7, 0], [0, .6, 0], [-.45, .25, 0], [-.7, -.2, .1]]), curveOf([[0, 1.7, 0], [0, .6, 0], [.45, .25, 0], [.7, -.2, .1]])];
    const air = streams(root, airC, '#9ff4ff', 14, .035); let ph = 0, prev = 0;
    return {
      root, radius: 1.8, parts: { trachea: tr, bronchi: o => o.set(-.25, .45, 0), bronchioles: tree, right_lung: RL, left_lung: LL, diaphragm: dia, alveoli: alv, pleura: o => o.set(-1.15, -.3, 0) },
      update(t, dt, s) {
        let k; if (s.inhale >= 0) k = s.inhale; else { ph += dt * s.rate / 60; k = .5 - .5 * Math.cos(ph * TAU); }
        const e = ease(k); RL.scale.setScalar(1 + .12 * e); LL.scale.setScalar(1 + .12 * e); tree.scale.setScalar(1 + .06 * e); dia.position.y = -1.95 - .28 * e; dia.scale.y = .55 - .2 * e;
        const dir = k - prev; prev = k; air.step(dir >= 0 ? dt * 1 : 0, Math.abs(dir) / Math.max(dt, 1e-3) * .6 + .02, s.air * (Math.abs(dir) > 1e-4 ? 1 : 0));
        air.m.material.uniforms.uColor.value.set(dir >= 0 ? '#9ff4ff' : '#c0c0d0');
        if (dir < 0) { air.step(0, 0, s.air); }
      }
    };
  }
});
alias('lung', 'lungs'); alias('respiratory_system', 'lungs');

defineActor('alveolus', {
  desc: 'A cluster of alveoli wrapped in capillaries: oxygen (bright cyan) diffuses from air into the blood, carbon dioxide (grey-violet) out. exchange sets the rate.',
  radius: 1.3,
  params: { exchange: { t: 'num', def: 1, min: 0, max: 3 } },
  parts: { alveolus: 'Alveolus: a thin-walled air sac (one cell thick), the site of gas exchange.', capillary: 'Pulmonary capillary: blood arrives low in O₂ (blue) and leaves rich in O₂ (red).', oxygen: 'O₂ diffuses from alveolar air (pO₂ 104 mm Hg) into blood (pO₂ 40 mm Hg).', carbon_dioxide: 'CO₂ diffuses from blood (pCO₂ 45 mm Hg) into the alveolus (pCO₂ 40 mm Hg).', bronchiole: 'Terminal bronchiole leading in.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), sacs = new THREE.Group(); root.add(sacs); const centres = [];
    for (let i = 0; i < 8; i++) { const v = i === 0 ? V3() : onSphere(r, .6); v.y = Math.min(v.y, .3); centres.push(v); sacs.add(mesh(new THREE.SphereGeometry(.42, 32, 24), bioMat({ color: '#ff9ac0', translucent: true, alphaMin: .12, rim: 1.3, glow: .1, pattern: 'cells', patScale: 6, patK: .3, seed: i }), v.x, v.y, v.z)); }
    const br = mesh(tubeGeo([V3(0, 1.6, 0), V3(0, .9, .05), V3(0, .4, 0)], .14, { seg: 16, rad: 12 }), bioMat({ color: '#ffd0e0', glow: .2, rim: 1 })); root.add(br);
    const cap = new THREE.Group(); root.add(cap); const capC = [];
    for (let i = 0; i < 5; i++) { const pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 1.6 - .3, y = -.5 + i * .22; pts.push(V3(Math.cos(a) * 1.05, y + Math.sin(k) * .05, Math.sin(a) * 1.05)); } const c = curveOf(pts); capC.push(c); const g = tubeGeo(c, .045, { seg: 60, rad: 8 }); const cols = []; const n = g.attributes.position.count; for (let j = 0; j < n; j++) { const u = g.attributes.uv.getX(j); const cc = col('#5d6dff').lerp(col('#ff3d4e'), u); cols.push(cc.r, cc.g, cc.b); } cap.add(mesh(g, bioMat({ color: '#ffffff', glow: .4, rim: .8 }))); cap.children[i].material.uniforms.uColor.value.set('#c04070'); }
    const rbc = streams(root, capC, '#ff3d4e', 6, .05);
    const NO = 30, o2 = instanced(new THREE.SphereGeometry(.035, 8, 6), bioMat({ color: '#9ff4ff', glow: 1.4 }), NO, (i, set) => set(i, 0, 0, 0, 0)), co2 = instanced(new THREE.SphereGeometry(.035, 8, 6), bioMat({ color: '#c8a8ff', glow: 1.2 }), NO, (i, set) => set(i, 0, 0, 0, 0)); root.add(o2, co2);
    const st = Array.from({ length: NO }, () => ({ u: r(), c: centres[(r() * 8) | 0].clone(), d: onSphere(r, 1) }));
    return {
      root, radius: 1.4, parts: { alveolus: sacs.children[0], capillary: cap, oxygen: o2, carbon_dioxide: co2, bronchiole: br },
      update(t, dt, s) {
        rbc.step(dt, .08, 1);
        for (let i = 0; i < NO; i++) { const q = st[i]; q.u += dt * .3 * s.exchange; if (q.u > 1) { q.u = 0; q.c.copy(centres[(Math.random() * 8) | 0]); q.d = onSphere(Math.random, 1); q.d.y *= .3; }
          const a = q.c.clone(), b = q.d.clone().setLength(1.05); b.y = q.c.y * .6 - .2;
          const P = a.clone().lerp(b, q.u), Q = b.clone().lerp(a, q.u); o2.userData.set(i, P.x, P.y, P.z, s.exchange > .01 ? 1 : 0); co2.userData.set(i, Q.x, Q.y + .1, Q.z, s.exchange > .01 ? 1 : 0); }
        o2.instanceMatrix.needsUpdate = co2.instanceMatrix.needsUpdate = true;
      }
    };
  }
});
alias('alveoli', 'alveolus'); alias('gas_exchange', 'alveolus');

/* ===================== NEURON & SYNAPSE ===================== */
defineActor('neuron', {
  desc: 'A myelinated motor neuron: cell body (cyton) with nucleus and Nissl granules, dendrites, axon hillock, axon wrapped in myelin with nodes of Ranvier, branching axon terminals with synaptic knobs. fire = impulses per second; signal 0→1 moves one impulse by hand; myelin toggles saltatory conduction.',
  radius: 2.6,
  params: { fire: { t: 'num', def: 0, min: 0, max: 4 }, signal: { t: 'num', def: -1, min: -1, max: 1 }, myelin: { t: 'bool', def: true }, color: { t: 'color', def: '#ffd36b' }, glow: { t: 'color', def: '#3fe0ff' } },
  parts: { cell_body: 'Cell body (cyton): contains the nucleus and Nissl granules (rough ER that makes proteins).', nucleus: 'Nucleus of the neuron.', dendrites: 'Dendrites: short branches that carry impulses towards the cell body.', axon_hillock: 'Axon hillock: where the action potential begins.', axon: 'Axon: a long fibre that carries impulses away from the cell body.', myelin_sheath: 'Myelin sheath: insulating layers formed by Schwann cells; makes conduction fast.', node_of_ranvier: 'Node of Ranvier: a gap in the myelin; the impulse jumps from node to node (saltatory conduction).', axon_terminals: 'Axon terminals: end in synaptic knobs holding neurotransmitter vesicles.', schwann_cell: 'Schwann cell: wraps the axon to form myelin in the peripheral nervous system.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), X0 = -1.7, X1 = 2.1;
    const somaM = bioMat({ color: p.color, color2: '#ff9a3c', glow: .25, rim: 1.2, pattern: 'dots', patScale: 9, patK: .4, wobble: .03 }); const soma = mesh(blobGeo(.42, 4, .18, 1.8, 3), somaM, X0, 0, 0); root.add(soma);
    const nuc = mesh(new THREE.SphereGeometry(.16, 24, 16), bioMat({ color: '#8f7bff', glow: .5, rim: 1 }), X0 - .05, .05, .22); root.add(nuc);
    const den = new THREE.Group(); root.add(den); const dm = bioMat({ color: p.color, glow: .25, rim: 1 });
    const grow = (from, dir, len, rad, d) => { const to = from.clone().addScaledVector(dir, len); den.add(mesh(tubeGeo([from, from.clone().lerp(to, .5).add(onSphere(r, len * .15)), to], u => rad * (1 - u * .5), { seg: 10, rad: 6 }), dm)); if (d > 0) for (let k = 0; k < 2; k++) grow(to, dir.clone().add(onSphere(r, .8)).normalize(), len * .7, rad * .6, d - 1); };
    for (let i = 0; i < 6; i++) { const a = Math.PI * .45 + i / 5 * Math.PI * 1.1; const d = V3(Math.cos(a), Math.sin(a), (r() - .5) * .6).normalize(); grow(V3(X0, 0, 0).addScaledVector(d, .35), d, .45, .07, 2); }
    const axC = curveOf([[X0 + .35, 0, 0], [-.6, .08, .05], [.4, -.06, -.05], [1.5, .05, 0], [X1, 0, 0]]); const axon = mesh(tubeGeo(axC, .045, { seg: 80, rad: 8 }), bioMat({ color: p.color, glow: .35, rim: .8 })); root.add(axon);
    const hill = mesh(new THREE.ConeGeometry(.12, .3, 16), bioMat({ color: p.color, glow: .3, rim: 1 }), X0 + .42, 0, 0); hill.rotation.z = -Math.PI / 2; root.add(hill);
    const my = new THREE.Group(); root.add(my); const NM = 7, segs = []; const P = V3(), T = V3();
    for (let i = 0; i < NM; i++) { const u0 = .08 + i / NM * .86, u1 = u0 + .86 / NM - .025; const um = (u0 + u1) / 2; axC.getPointAt(um, P); axC.getTangentAt(um, T); const L = axC.getLength() * (u1 - u0); const m = mesh(new THREE.CapsuleGeometry(.1, Math.max(.05, L - .2), 8, 16), bioMat({ color: '#f5f2ea', color2: '#cfe6ff', glow: .15, rim: 1.2, pattern: 'stripes', patScale: 30, patK: .25, seed: i })); m.position.copy(P); m.quaternion.setFromUnitVectors(V3(0, 1, 0), T); my.add(m); segs.push({ m, u0, u1 }); }
    const term = new THREE.Group(); root.add(term); const knobs = [];
    for (let i = 0; i < 5; i++) { const d = V3(1, (i - 2) * .45, (r() - .5) * .6).normalize(); const a = V3(X1, 0, 0), b = a.clone().addScaledVector(d, .55); term.add(mesh(tubeGeo([a, a.clone().lerp(b, .5).add(onSphere(r, .05)), b], .025, { seg: 8, rad: 6 }), dm)); const k = mesh(new THREE.SphereGeometry(.07, 14, 10), bioMat({ color: '#ffb52e', glow: .5, rim: 1 }), b.x, b.y, b.z); term.add(k); knobs.push(k); }
    const imp = glowSprite(p.glow, .7, 0), imp2 = glowSprite('#ffffff', .25, 0); root.add(imp, imp2); let u = -1, acc = 0;
    return {
      root, radius: 2.4,
      parts: { cell_body: soma, nucleus: nuc, dendrites: den, axon_hillock: hill, axon: o => axC.getPointAt(.5, o), myelin_sheath: segs[2].m, node_of_ranvier: o => axC.getPointAt(segs[2].u1 + .0125, o), axon_terminals: term, schwann_cell: segs[3].m },
      update(t, dt, s) {
        my.visible = p.myelin;
        if (s.signal >= 0) u = s.signal; else { if (u < 0) { acc += dt * s.fire; if (acc >= 1) { acc = 0; u = 0; ctx.sfx('spark', .4); } } else { u += dt * (p.myelin ? .9 : .35); if (u > 1.15) u = -1; } }
        const vis = u >= 0 && u <= 1.1; imp.material.opacity = imp2.material.opacity = vis ? 1 : 0;
        if (vis) { let uu = Math.min(u, 1); if (p.myelin) { const k = uu * NM; const i = Math.floor(k), f = k - i; uu = (i + smooth(.6, 1, f)) / NM; } axC.getPointAt(clamp(uu, 0, 1), P); imp.position.copy(P); imp2.position.copy(P); }
        somaM.uniforms.uGlow.value = .25 + (u >= 0 && u < .1 ? (1 - u * 10) * 1.2 : 0);
        segs.forEach(sg => sg.m.material.uniforms.uGlow.value = .15 + (u >= sg.u0 - .05 && u <= sg.u1 + .05 ? .8 : 0));
        knobs.forEach(k => k.material.uniforms.uGlow.value = .5 + (u > 1 ? 1.5 * (1.15 - u) / .15 : 0));
      }
    };
  }
});
alias('nerve_cell', 'neuron'); alias('nerve_impulse', 'neuron', { fire: 1 }); alias('motor_neuron', 'neuron');

defineActor('synapse', {
  desc: 'A chemical synapse: the presynaptic knob with vesicles of neurotransmitter (acetylcholine), the synaptic cleft and the postsynaptic membrane with receptors. release 0→1 fuses vesicles and sends transmitter across; pulse repeats it automatically.',
  radius: 1.4,
  params: { release: { t: 'num', def: 0, min: 0, max: 1 }, pulse: { t: 'num', def: 0, min: 0, max: 2 }, color: { t: 'color', def: '#ffb52e' } },
  parts: { presynaptic_knob: 'Presynaptic knob: the swollen end of the axon.', vesicles: 'Synaptic vesicles: packets of neurotransmitter.', synaptic_cleft: 'Synaptic cleft: a 20 nm gap the transmitter diffuses across.', postsynaptic_membrane: 'Postsynaptic membrane: carries receptors.', receptors: 'Receptors: bind the transmitter and open ion channels, starting a new impulse.', neurotransmitter: 'Neurotransmitter (e.g. acetylcholine) released by exocytosis when Ca²⁺ enters.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group();
    const knob = mesh(new THREE.SphereGeometry(.9, 48, 32, 0, TAU, 0, Math.PI * .62), bioMat({ color: p.color, translucent: true, alphaMin: .15, rim: 1.3, glow: .1 }), 0, .15, 0); knob.rotation.x = Math.PI; knob.position.y = .95; root.add(knob);
    const ax = mesh(new THREE.CylinderGeometry(.25, .35, .8, 24, 1, true), bioMat({ color: p.color, translucent: true, alphaMin: .2, rim: 1 }), 0, 1.9, 0); root.add(ax);
    const post = mesh(new THREE.CylinderGeometry(1.4, 1.4, .25, 48, 1), bioMat({ color: '#7cc8ff', glow: .15, rim: 1, pattern: 'noise', patK: .3 }), 0, -.35, 0); root.add(post);
    const rec = instanced(new THREE.CylinderGeometry(.05, .05, .12, 8), bioMat({ color: '#3dff99', glow: .6 }), 12, (i, set) => set(i, -.75 + i * .14, -.18, (i % 3 - 1) * .2)); root.add(rec);
    const NV = 14, ves = instanced(new THREE.SphereGeometry(.09, 14, 10), bioMat({ color: '#ffe45e', glow: .5, rim: 1, translucent: true, alphaMin: .5 }), NV, (i, set) => set(i, 0, 0, 0)); root.add(ves);
    const vp = Array.from({ length: NV }, () => V3((r() - .5) * 1.1, .45 + r() * .7, (r() - .5) * .6));
    const NT = 60, nt = instanced(new THREE.SphereGeometry(.025, 6, 4), bioMat({ color: '#ffd166', glow: 1.4 }), NT, (i, set) => set(i, 0, 0, 0, 0)); root.add(nt);
    const tp = Array.from({ length: NT }, () => ({ x: (r() - .5) * 1.1, z: (r() - .5) * .5, d: r() }));
    let cyc = 0;
    return {
      root, radius: 1.5, parts: { presynaptic_knob: knob, vesicles: ves, synaptic_cleft: o => o.set(0, .02, 0), postsynaptic_membrane: post, receptors: rec, neurotransmitter: nt },
      update(t, dt, s) {
        let k = s.release; if (s.pulse > 0) { cyc = (cyc + dt * s.pulse * .4) % 1; k = Math.max(k, cyc); }
        for (let i = 0; i < NV; i++) { const v = vp[i], m = smooth(0, .4, k) * (i < 6 ? 1 : 0), y = lerp(v.y, .2, m); ves.userData.set(i, v.x, y + Math.sin(t + i) * .02, v.z, i < 6 ? 1 - smooth(.35, .5, k) : 1); }
        for (let i = 0; i < NT; i++) { const q = tp[i], f = smooth(.4 + q.d * .2, .9 + q.d * .1, k); nt.userData.set(i, q.x, lerp(.15, -.14, f), q.z, k > .38 && k < .99 ? 1 : 0); }
        ves.instanceMatrix.needsUpdate = nt.instanceMatrix.needsUpdate = true; rec.material.uniforms.uGlow.value = .6 + smooth(.8, 1, k) * 1.5;
      }
    };
  }
});
alias('neuromuscular_junction', 'synapse');

/* ===================== BLOOD ===================== */
const rbcGeo = () => latheGeo([[0, -.12], [.3, -.16], [.5, -.12], [.58, 0], [.5, .12], [.3, .16], [0, .12]].map(([x, y]) => [x, y * (x < .25 ? .55 + x * 1.8 : 1)]), 40);
defineActor('bloodcell', {
  desc: 'Blood cells. kind: rbc (biconcave red cell, no nucleus), wbc (neutrophil with lobed nucleus), lymphocyte, platelet, or mix (a crowd of all). count makes a cluster.',
  radius: 1,
  params: { kind: { t: 'enum', def: 'rbc', values: ['rbc', 'wbc', 'lymphocyte', 'platelet', 'mix'] }, count: { t: 'num', def: 1, min: 1, max: 60 } },
  parts: { rbc: 'Red blood cell (erythrocyte): biconcave, no nucleus in mammals, full of haemoglobin; lives about 120 days. 5–5.5 million per mm³.', wbc: 'White blood cell (leucocyte): nucleated; neutrophils (60–65%) engulf germs.', lymphocyte: 'Lymphocyte: B and T cells responsible for immune responses.', platelet: 'Platelets (thrombocytes): cell fragments from megakaryocytes that start clotting. 1.5–3.5 lakh per mm³.', plasma: 'Plasma: the straw-coloured fluid (55% of blood), 90–92% water.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), parts = {}; const n = Math.round(p.count), items = [];
    const make = kind => { let m;
      if (kind === 'rbc') m = mesh(rbcGeo(), bioMat({ color: '#e0283c', color2: '#ff6a6a', glow: .2, rim: 1, spec: .5 }));
      else if (kind === 'platelet') m = mesh(blobGeo(.18, 2, .3, 2, r() * 9, 1, .45, 1), bioMat({ color: '#ffb0c8', glow: .4, rim: 1 }));
      else { m = new THREE.Group(); const lym = kind === 'lymphocyte'; m.add(mesh(blobGeo(lym ? .5 : .62, 4, .1, 3, r() * 9), bioMat({ color: '#f0f4ff', translucent: true, alphaMin: .2, rim: 1.3, glow: .1, pattern: 'dots', patScale: 10, patK: .3 })));
        if (lym) m.add(mesh(new THREE.SphereGeometry(.4, 24, 16), bioMat({ color: '#6a5cff', glow: .4, rim: 1 }))); else for (let i = 0; i < 3; i++) m.add(mesh(new THREE.SphereGeometry(.17, 16, 12), bioMat({ color: '#9b7bff', glow: .4, rim: 1 }), (i - 1) * .22, Math.sin(i * 2) * .1, 0)); }
      return m; };
    for (let i = 0; i < n; i++) { const kind = p.kind === 'mix' ? (i % 9 === 4 ? 'wbc' : i % 9 === 8 ? 'platelet' : i % 13 === 6 ? 'lymphocyte' : 'rbc') : p.kind; const m = make(kind); const v = n > 1 ? inSphere(r, .5 + Math.cbrt(n) * .5) : V3(); m.position.copy(v); m.rotation.set(r() * 3, r() * 3, r() * 3); root.add(m); items.push({ m, ph: r() * 9, v }); if (!parts[kind]) parts[kind] = m; }
    parts.plasma = o => o.set(0, -.8, 0);
    return { root, radius: n > 1 ? .7 + Math.cbrt(n) * .5 : .7, parts, update(t, dt) { for (const it of items) { it.m.rotation.y += dt * .3; it.m.rotation.x += dt * .1; it.m.position.y = it.v.y + Math.sin(t * .6 + it.ph) * .05; } } };
  }
});
alias('rbc', 'bloodcell', { kind: 'rbc' }); alias('red_blood_cell', 'bloodcell', { kind: 'rbc' }); alias('erythrocyte', 'bloodcell', { kind: 'rbc' }); alias('wbc', 'bloodcell', { kind: 'wbc' }); alias('white_blood_cell', 'bloodcell', { kind: 'wbc' }); alias('neutrophil', 'bloodcell', { kind: 'wbc' }); alias('lymphocyte', 'bloodcell', { kind: 'lymphocyte' }); alias('platelet', 'bloodcell', { kind: 'platelet' }); alias('blood', 'bloodcell', { kind: 'mix', count: 30 });

defineActor('vessel', {
  desc: 'A blood vessel cut lengthways with blood cells streaming through. kind: artery (thick muscular wall, pulses), vein (thin wall, valves), capillary (one cell thick).',
  radius: 2.2,
  params: { kind: { t: 'enum', def: 'artery', values: ['artery', 'vein', 'capillary'] }, flow: { t: 'num', def: 1, min: 0, max: 3 }, cut: { t: 'num', def: .55, min: 0, max: 1 } },
  parts: { wall: 'Vessel wall: tunica intima (endothelium), tunica media (smooth muscle, thick in arteries) and tunica externa.', lumen: 'Lumen: the space blood flows through.', rbc: 'Red blood cells carrying oxygen.', wbc: 'White blood cells patrolling.', valve: 'Valves in veins stop blood flowing backwards.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = cutter(ctx.camera), k = p.kind;
    const R = k === 'capillary' ? .28 : k === 'vein' ? .7 : .62, th = k === 'artery' ? .18 : k === 'vein' ? .06 : .03, L = 4.2, C = k === 'vein' ? '#5d6dff' : k === 'capillary' ? '#ff6fa5' : '#ff3d4e';
    const wg = new THREE.CylinderGeometry(R + th, R + th, L, 48, 1, true); wg.rotateZ(Math.PI / 2);
    const wall = mesh(wg, bioMat({ color: C, color2: '#ffd0d8', pattern: k === 'artery' ? 'stripes' : 'cells', patScale: 6, patK: .4, glow: .15, rim: 1.1, back: .6 })); root.add(wall); cut.add(wall, R + th);
    const ig = new THREE.CylinderGeometry(R, R, L, 48, 1, true); ig.rotateZ(Math.PI / 2); const inner = mesh(ig, bioMat({ color: '#ffd0d8', translucent: true, alphaMin: .2, rim: .6, glow: .1 })); root.add(inner); cut.add(inner, R);
    const valves = new THREE.Group(); root.add(valves); if (k === 'vein') for (const x of [-1, 1]) for (const sgn of [1, -1]) { const v = mesh(new THREE.SphereGeometry(R * .9, 24, 12, 0, Math.PI, 0, Math.PI / 2), bioMat({ color: '#9fb8ff', translucent: true, alphaMin: .4, rim: 1, glow: .2 }), x, 0, 0); v.rotation.set(0, Math.PI / 2, sgn > 0 ? 0 : Math.PI); v.scale.set(1, 1, .5); valves.add(v); }
    const N = k === 'capillary' ? 6 : 26, cells = []; const g = rbcGeo();
    for (let i = 0; i < N; i++) { const m = mesh(g, bioMat({ color: '#e0283c', glow: .2, rim: 1 })); const s = k === 'capillary' ? .38 : .42; m.scale.setScalar(s); root.add(m); cells.push({ m, x: -L / 2 + r() * L, y: (r() - .5) * (R - .25) * 1.4, z: (r() - .5) * (R - .25) * 1.4, sp: .8 + r() * .4 }); }
    const wbc = mesh(blobGeo(.25, 3, .1, 3, 2), bioMat({ color: '#f0f4ff', glow: .3, rim: 1.2, pattern: 'dots', patScale: 12 })); root.add(wbc); if (k === 'capillary') wbc.visible = false; let wx = -1;
    return {
      root, radius: 2.2, parts: { wall, lumen: o => o.set(0, 0, 0), rbc: cells[0].m, wbc, valve: valves },
      update(t, dt, s) {
        cut.set(s.cut); const pulse = k === 'artery' ? 1 + .05 * Math.max(0, Math.sin(t * 7.5)) : 1; wall.scale.set(1, pulse, pulse); inner.scale.copy(wall.scale);
        const sp = s.flow * (k === 'artery' ? .9 * (1 + .6 * Math.max(0, Math.sin(t * 7.5))) : k === 'vein' ? .5 : .25);
        for (const c of cells) { c.x += dt * sp * c.sp; if (c.x > L / 2) c.x -= L; c.m.position.set(c.x, c.y, c.z); c.m.rotation.y += dt * c.sp; c.m.rotation.z = .5 + Math.sin(t + c.sp * 9) * .5; }
        wx += dt * sp * .3; if (wx > L / 2) wx -= L; wbc.position.set(wx, -R + .3, .1);
      }
    };
  }
});
alias('blood_vessel', 'vessel'); alias('artery', 'vessel', { kind: 'artery' }); alias('vein', 'vessel', { kind: 'vein' }); alias('capillary', 'vessel', { kind: 'capillary' });

/* ===================== SARCOMERE ===================== */
defineActor('sarcomere', {
  desc: 'One sarcomere of skeletal muscle: Z lines, thin actin filaments, thick myosin filaments with heads (cross-bridges). contract 0→1 slides actin over myosin (sliding filament theory): Z lines move closer, H zone and I band shrink, A band stays the same.',
  radius: 2.2,
  params: { contract: { t: 'num', def: 0, min: 0, max: 1 }, cycle: { t: 'num', def: 0, min: 0, max: 2, desc: 'contract and relax repeatedly' } },
  parts: { z_line: 'Z line: the boundary of a sarcomere, where actin filaments anchor.', actin: 'Actin (thin filament) with troponin and tropomyosin; forms the light I band.', myosin: 'Myosin (thick filament): its heads bind actin and pull, using ATP; forms the dark A band.', cross_bridges: 'Cross-bridges: myosin heads attached to actin.', h_zone: 'H zone: the central part of the A band with no actin; shrinks during contraction.', m_line: 'M line: the middle of the sarcomere holding the thick filaments.', a_band: 'A band (anisotropic, dark): length of myosin; unchanged on contraction.', i_band: 'I band (isotropic, light): actin only; shortens on contraction.' },
  build(p, ctx) {
    const root = new THREE.Group(), zm = bioMat({ color: '#f5f2ea', glow: .5, rim: 1 }), am = bioMat({ color: '#3fe0ff', glow: .45, rim: .8, pattern: 'stripes', patScale: 25, patK: .3 }), mm = bioMat({ color: '#ff6fa5', glow: .35, rim: .9 });
    const ZL = group(mesh(new THREE.BoxGeometry(.06, 1.8, 1.2), zm)), ZR = group(mesh(new THREE.BoxGeometry(.06, 1.8, 1.2), zm)); root.add(ZL, ZR);
    const rows = [-.6, -.2, .2, .6], zs = [-.3, .3], aL = new THREE.Group(), aR = new THREE.Group(); ZL.add(aL); ZR.add(aR);
    for (const y of [-.8, -.4, 0, .4, .8]) for (const z of [-.45, 0, .45]) { aL.add(mesh(new THREE.CylinderGeometry(.025, .025, 1.15, 8).rotateZ(Math.PI / 2).translate(.58, 0, 0), am, 0, y, z)); aR.add(mesh(new THREE.CylinderGeometry(.025, .025, 1.15, 8).rotateZ(Math.PI / 2).translate(-.58, 0, 0), am, 0, y, z)); }
    const my = new THREE.Group(); root.add(my); const heads = [];
    for (const y of rows) for (const z of zs) { my.add(mesh(new THREE.CylinderGeometry(.06, .06, 1.6, 10).rotateZ(Math.PI / 2), mm, 0, y, z)); for (let i = 0; i < 12; i++) { const x = (i < 6 ? -1 : 1) * (.18 + (i % 6) * .11); const h = mesh(new THREE.SphereGeometry(.045, 8, 6), bioMat({ color: '#ffd166', glow: .6 }), x, y + (i % 2 ? .09 : -.09), z); h.scale.set(1.5, .7, .7); my.add(h); heads.push({ h, x, sgn: Math.sign(x), ph: i * .7 }); } }
    const mline = mesh(new THREE.BoxGeometry(.03, 1.5, 1), bioMat({ color: '#ff9ac0', glow: .4, translucent: true, alphaMin: .5 })); root.add(mline);
    let cyc = 0;
    return {
      root, radius: 2, parts: { z_line: ZL, actin: aL, myosin: my, cross_bridges: o => o.set(.4, .2, .3), h_zone: o => o.set(0, .95, 0), m_line: mline, a_band: o => o.set(.8, -1, 0), i_band: o => o.set(ZR.position.x - .2, -1, 0) },
      update(t, dt, s) {
        let k = s.contract; if (s.cycle > 0) { cyc += dt * s.cycle * .5; k = Math.max(k, .5 - .5 * Math.cos(cyc * TAU)); }
        const half = lerp(1.75, 1.05, ease(k)); ZL.position.x = -half; ZR.position.x = half;
        for (const h of heads) h.h.rotation.z = h.sgn * (.4 + Math.sin(t * 8 + h.ph) * .35 * (k > .02 && k < .98 ? 1 : .15));
      }
    };
  }
});
alias('muscle_fibre', 'sarcomere'); alias('myofibril', 'sarcomere'); alias('sliding_filament', 'sarcomere', { cycle: .6 });

/* ===================== ORGANS ===================== */
const ORGAN_PARTS = {
  cerebrum: 'Cerebrum: the largest part, two hemispheres joined by the corpus callosum; thinking, senses, voluntary movement.', cerebellum: 'Cerebellum: coordinates movement and balance.', medulla: 'Medulla oblongata: controls breathing, heartbeat and blood pressure.', hypothalamus: 'Hypothalamus: controls body temperature, hunger and hormones of the pituitary.',
  cortex: 'Renal cortex: outer zone holding the glomeruli and Bowman’s capsules.', medulla_renal: 'Renal medulla: inner zone with medullary pyramids of loops of Henle and collecting ducts.', pelvis: 'Renal pelvis: a funnel that collects urine into the ureter.', ureter: 'Ureter: carries urine to the urinary bladder.',
  oesophagus: 'Oesophagus: carries food to the stomach by peristalsis.', fundus: 'Fundus and body of the stomach: gastric glands secrete HCl, pepsinogen and mucus.', pylorus: 'Pylorus: opens into the duodenum through the pyloric sphincter.', duodenum: 'Duodenum: the first part of the small intestine.',
  right_lobe: 'Right lobe of the liver: the largest gland; makes bile.', left_lobe: 'Left lobe of the liver.', gall_bladder: 'Gall bladder: stores and concentrates bile.',
  cornea: 'Cornea: the transparent front that bends light most.', iris: 'Iris: the coloured diaphragm controlling pupil size.', pupil: 'Pupil: the opening that lets light in.', lens: 'Lens: changes shape (accommodation) to focus light on the retina.', retina: 'Retina: the light-sensitive layer of rods and cones.', optic_nerve: 'Optic nerve: carries impulses to the brain; the blind spot has no receptors.', sclera: 'Sclera: the tough white outer coat.',
  small_intestine: 'Small intestine: duodenum, jejunum and ileum; villi absorb digested food.', large_intestine: 'Large intestine: caecum, colon and rectum; absorbs water.', appendix: 'Vermiform appendix: a narrow tube from the caecum.',
  uterus: 'Uterus: the womb where the embryo implants.', fallopian_tubes: 'Fallopian tubes (oviducts): fertilisation happens in the ampulla.', ovaries: 'Ovaries: produce ova and the hormones oestrogen and progesterone.', cervix: 'Cervix: the narrow neck of the uterus.'
};
defineActor('organ', {
  desc: 'A single stylised organ. kind: brain, kidney, stomach, liver, eye, intestine, uterus. cut opens it (kidney, eye). Each kind has its own named parts.',
  radius: 1.4,
  params: { kind: { t: 'enum', def: 'brain', values: ['brain', 'kidney', 'stomach', 'liver', 'eye', 'intestine', 'uterus'] }, cut: { t: 'num', def: 0, min: 0, max: 1 }, color: { t: 'color', def: '' } },
  parts: ORGAN_PARTS,
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = cutter(ctx.camera), parts = {}, k = p.kind; let upd = () => { };
    const M = (c, o = {}) => bioMat(Object.assign({ color: p.color || c, glow: .2, rim: 1.1 }, o));
    if (k === 'brain') {
      const L = mesh(blobGeo(.8, 5, .06, 1.5, 2, 1.25, .9, .62), M('#ff9ac0', { color2: '#ff5c9a', pattern: 'folds', patScale: 4.5, patK: .85 }), 0, .25, -.33), R = mesh(blobGeo(.8, 5, .06, 1.5, 6, 1.25, .9, .62), M('#ff9ac0', { color2: '#ff5c9a', pattern: 'folds', patScale: 4.5, patK: .85 }), 0, .25, .33); root.add(L, R);
      const cb = mesh(blobGeo(.42, 4, .05, 2, 3, 1.1, .6, 1.3), M('#ff6fa5', { color2: '#c03070', pattern: 'stripes', patScale: 14, patK: .7 }), -.65, -.45, 0); root.add(cb);
      const st = mesh(tubeGeo([V3(-.2, -.2, 0), V3(-.3, -.7, 0), V3(-.35, -1.2, 0)], .14, { seg: 12, rad: 12 }), M('#ffb0c8')); root.add(st);
      const hy = mesh(new THREE.SphereGeometry(.1, 16, 12), M('#ffd166', { glow: .6 }), .2, -.25, 0); root.add(hy);
      Object.assign(parts, { cerebrum: R, cerebellum: cb, medulla: st, hypothalamus: hy });
    } else if (k === 'kidney') {
      const g = blobGeo(.75, 5, .04, 1.5, 3, .7, 1.1, .45), pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); if (x > 0) pos.setX(i, x - .38 * Math.exp(-y * y * 6) * (x / .52)); } g.computeVertexNormals();
      const ctx2 = mesh(g, M('#c2183a', { color2: '#ff6a6a', pattern: 'noise', patK: .3 })); root.add(ctx2); cut.add(ctx2, .8);
      const med = new THREE.Group(); root.add(med); for (let i = 0; i < 6; i++) { const a = -1 + i * .4; const c = mesh(new THREE.ConeGeometry(.12, .32, 12), M('#ff9a3c', { pattern: 'stripes', patScale: 20, patK: .5 }), -.18 + Math.cos(a) * -.2, Math.sin(a) * .55, 0); c.rotation.z = a + Math.PI / 2; med.add(c); }
      const pel = mesh(blobGeo(.18, 3, .1, 2, 2, 1, 1.4, .6), M('#ffe08a'), .12, 0, 0); root.add(pel);
      const ur = mesh(tubeGeo([V3(.2, -.1, 0), V3(.45, -.5, 0), V3(.4, -1.3, 0)], .05, { seg: 20, rad: 8 }), M('#ffe08a')); root.add(ur);
      Object.assign(parts, { cortex: ctx2, medulla_renal: med, pelvis: pel, ureter: ur });
    } else if (k === 'stomach') {
      const c = curveOf([[-.3, 1.2, 0], [-.25, .7, 0], [-.55, .35, 0], [-.6, -.25, 0], [-.2, -.7, 0], [.35, -.55, 0], [.65, -.2, 0], [.9, -.15, 0], [1.1, -.4, 0]]);
      const st = mesh(tubeGeo(c, u => u < .18 ? .12 : u > .82 ? .13 : .12 + .42 * Math.sin(Math.PI * (u - .18) / .64) * (u < .5 ? 1.15 : .8), { seg: 90, rad: 24 }), M('#ff8fb0', { color2: '#ff5c8a', pattern: 'folds', patScale: 3, patK: .5, wobble: .02 })); root.add(st);
      Object.assign(parts, { oesophagus: o => o.set(-.28, 1, 0), fundus: o => o.set(-.55, .2, .3), pylorus: o => o.set(.75, -.2, 0), duodenum: o => o.set(1.08, -.38, 0) });
      upd = t => st.scale.set(1 + .02 * Math.sin(t * 1.5), 1, 1 + .02 * Math.sin(t * 1.5 + 1));
    } else if (k === 'liver') {
      const rl = mesh(blobGeo(.8, 4, .05, 1.4, 2, 1.1, .7, .8), M('#a0303a', { color2: '#d0505a', pattern: 'noise', patK: .3 }), -.35, 0, 0), ll = mesh(blobGeo(.55, 4, .05, 1.4, 5, 1.2, .55, .7), M('#a0303a', { color2: '#d0505a', pattern: 'noise', patK: .3 }), .6, .1, 0); root.add(rl, ll);
      const gb = mesh(blobGeo(.18, 3, .06, 2, 1, .7, 1.3, .7), M('#3dff99', { glow: .4 }), -.2, -.55, .35); root.add(gb);
      Object.assign(parts, { right_lobe: rl, left_lobe: ll, gall_bladder: gb });
    } else if (k === 'eye') {
      const sc = mesh(new THREE.SphereGeometry(.9, 48, 32), M('#f5f2ea', { rim: .8 })); root.add(sc); cut.add(sc, .9);
      const ret = mesh(new THREE.SphereGeometry(.84, 48, 32, 0, TAU, Math.PI * .45, Math.PI * .55), M('#ff5c7a', { pattern: 'cells', patScale: 8, patK: .4, glow: .4 })); ret.rotation.x = -Math.PI / 2; root.add(ret); cut.add(ret, .85);
      const cor = mesh(new THREE.SphereGeometry(.42, 32, 16, 0, TAU, 0, Math.PI * .4), M('#bff8ff', { translucent: true, alphaMin: .1, rim: 1.5 }), 0, 0, .58); cor.rotation.x = Math.PI / 2; root.add(cor);
      const iris = mesh(new THREE.RingGeometry(.12, .38, 48), M('#4f9bff', { color2: '#2a4a8a', pattern: 'stripes', patScale: 30, patK: .6, glow: .3 }), 0, 0, .78); root.add(iris);
      const lens = mesh(new THREE.SphereGeometry(.3, 32, 24), M('#e8f8ff', { translucent: true, alphaMin: .25, rim: 1.4, glow: .2 }), 0, 0, .55); lens.scale.z = .5; root.add(lens);
      const on = mesh(tubeGeo([V3(0, -.05, -.85), V3(.05, -.1, -1.3), V3(.15, -.15, -1.6)], .13, { seg: 12, rad: 12 }), M('#ffd36b')); root.add(on);
      Object.assign(parts, { cornea: cor, iris, pupil: o => o.set(0, 0, .8), lens, retina: ret, optic_nerve: on, sclera: sc });
    } else if (k === 'intestine') {
      const pts = []; for (let i = 0; i < 90; i++) { const a = i * .55, rr = .55 + .25 * Math.sin(i * .21); pts.push(V3(Math.cos(a) * rr * .9, .5 - i * .012, Math.sin(a) * rr * .5 + Math.sin(i * .3) * .1)); }
      const si = mesh(tubeGeo(pts, .085, { seg: 600, rad: 10 }), M('#ffb0c8', { color2: '#ff7aa0', pattern: 'stripes', patScale: 30, patK: .3 })); root.add(si);
      const lc = curveOf([[.75, -.75, .1], [.85, .1, .15], [.7, .75, .15], [-.7, .78, .15], [-.85, 0, .15], [-.7, -.75, .15], [-.2, -1, .1]]); const li = mesh(tubeGeo(lc, .17, { seg: 120, rad: 16 }), M('#ff8a6a', { color2: '#ffb08a', pattern: 'stripes', patScale: 9, patK: .5 })); root.add(li);
      const ap = mesh(tubeGeo([V3(.75, -.75, .1), V3(.7, -1, .15), V3(.6, -1.1, .2)], .04, { seg: 10, rad: 6 }), M('#ff8a6a')); root.add(ap);
      Object.assign(parts, { small_intestine: si, large_intestine: li, appendix: ap });
    } else if (k === 'uterus') {
      const ut = mesh(blobGeo(.55, 4, .04, 1.5, 2, 1.1, 1, .7), M('#ff6fa5', { color2: '#ffb0c8', pattern: 'noise', patK: .3 }), 0, .1, 0); root.add(ut); cut.add(ut, .6);
      const cx = mesh(new THREE.CylinderGeometry(.15, .2, .5, 20), M('#ff8fb0'), 0, -.6, 0); root.add(cx);
      const tubes = new THREE.Group(), ov = new THREE.Group(); root.add(tubes, ov);
      for (const s of [-1, 1]) { tubes.add(mesh(tubeGeo([V3(s * .5, .35, 0), V3(s * .9, .5, 0), V3(s * 1.3, .3, 0), V3(s * 1.35, -.05, .1)], u => .04 + u * .05, { seg: 30, rad: 8 }), M('#ff9ac0'))); ov.add(mesh(blobGeo(.17, 3, .1, 2, s + 3, 1.3, .8, .8), M('#ffd0e0', { pattern: 'dots', patScale: 10, glow: .3 }), s * 1.05, -.12, 0)); }
      Object.assign(parts, { uterus: ut, fallopian_tubes: tubes, ovaries: ov, cervix: cx });
    }
    return { root, radius: k === 'intestine' ? 1.3 : k === 'stomach' ? 1.4 : 1.2, parts, update(t, dt, s) { cut.set(s.cut); upd(t); } };
  }
});
for (const k of ['brain', 'kidney', 'stomach', 'liver', 'eye', 'intestine', 'uterus']) alias(k, 'organ', { kind: k });
alias('human_eye', 'organ', { kind: 'eye' }); alias('intestines', 'organ', { kind: 'intestine' }); alias('female_reproductive_system', 'organ', { kind: 'uterus' });

/* ===================== HUMAN FIGURE ===================== */
defineActor('human', {
  desc: 'A glowing translucent human figure (a hologram) with the main organs inside as named parts: brain, heart, lungs, liver, stomach, kidneys, intestines, bladder. organs 0 hides the organs. Use to show where something is in the body.',
  radius: 1.9,
  params: { organs: { t: 'num', def: 1, min: 0, max: 1 }, color: { t: 'color', def: '#64c8ff' }, pose: { t: 'enum', def: 'stand', values: ['stand', 'arms_out'] } },
  parts: { brain: 'Brain', heart: 'Heart: slightly to the left in the chest.', lungs: 'Lungs in the thoracic cavity.', liver: 'Liver: upper right of the abdomen.', stomach: 'Stomach: upper left of the abdomen.', kidneys: 'Kidneys: at the back of the abdomen, either side of the spine.', intestines: 'Intestines', bladder: 'Urinary bladder', spine: 'Vertebral column', head: 'head', chest: 'chest', abdomen: 'abdomen' },
  build(p, ctx) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = -.1;
    const skin = bioMat({ color: p.color, translucent: true, alphaMin: .03, opacity: .7, rim: 1.6, rimPow: 2, glow: .02, depthWrite: false });
    const torso = mesh(latheGeo([[0, -.55], [.36, -.5], [.42, -.3], [.38, 0], [.36, .25], [.46, .55], [.42, .72], [.16, .8], [0, .82]], 40), skin); torso.scale.z = .62; body.add(torso);
    const head = mesh(new THREE.SphereGeometry(.24, 32, 24), skin, 0, 1.12, 0); head.scale.set(.9, 1.1, 1); body.add(head);
    const neck = mesh(new THREE.CylinderGeometry(.09, .11, .2, 16, 1, true), skin, 0, .88, 0); body.add(neck);
    const limb = (a, b, r0, r1) => { const d = b.clone().sub(a); const m = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 16, 1, true), skin); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); body.add(m); return m; };
    const out = p.pose === 'arms_out';
    for (const s of [-1, 1]) { const sh = V3(s * .46, .66, 0), el = out ? V3(s * .95, .62, 0) : V3(s * .55, .15, 0), wr = out ? V3(s * 1.4, .6, 0) : V3(s * .6, -.35, .05); limb(sh, el, .1, .08); limb(el, wr, .08, .06); const hip = V3(s * .2, -.5, 0), kn = V3(s * .22, -1.25, .02), an = V3(s * .22, -1.95, 0); limb(hip, kn, .15, .1); limb(kn, an, .1, .07); }
    const org = new THREE.Group(); body.add(org);
    const O = (name, geo, c, x, y, z) => { const m = mesh(geo, bioMat({ color: c, glow: .45, rim: 1 }), x, y, z); org.add(m); return m; };
    const brain = O('brain', blobGeo(.17, 3, .1, 3, 2, 1.15, .85, 1), '#ff9ac0', 0, 1.16, 0);
    const lungs = group(O('l', blobGeo(.17, 3, .05, 2, 2, .7, 1.2, .6), '#ff8fb0', -.17, .42, 0), O('r', blobGeo(.16, 3, .05, 2, 4, .7, 1.2, .6), '#ff8fb0', .17, .42, 0)); org.add(lungs);
    const heart = O('heart', blobGeo(.09, 3, .1, 2, 5, 1, 1.15, .9), '#ff3d4e', .06, .38, .1);
    const liver = O('liver', blobGeo(.15, 3, .05, 2, 2, 1.3, .6, .8), '#c2183a', -.12, .12, .05), stomach = O('stomach', blobGeo(.11, 3, .1, 2, 3, 1.1, .8, .7), '#ff9a3c', .15, .1, .08);
    const kidneys = group(O('k1', blobGeo(.06, 2, .05, 2, 1, .7, 1.1, .6), '#e0283c', -.12, -.02, -.12), O('k2', blobGeo(.06, 2, .05, 2, 2, .7, 1.1, .6), '#e0283c', .12, -.02, -.12)); org.add(kidneys);
    const intest = O('int', blobGeo(.2, 3, .1, 4, 4, 1.1, .8, .6), '#ffb0c8', 0, -.2, .05); intest.material.uniforms.uPat.value = 4;
    const bladder = O('bl', new THREE.SphereGeometry(.06, 16, 12), '#ffe45e', 0, -.45, .08);
    const spine = O('sp', new THREE.CylinderGeometry(.025, .025, 1.3, 8), '#f5f2ea', 0, .2, -.16);
    const hp = (o, m) => root.worldToLocal(m.getWorldPosition(o));
    return {
      root, radius: 1.9, parts: { brain, heart, lungs, liver, stomach, kidneys, intestines: intest, bladder, spine, head: o => hp(o, head), chest: o => o.set(0, .3, .2), abdomen: o => o.set(0, -.2, .2) },
      update(t, dt, s) { org.visible = s.organs > .01; org.scale.setScalar(Math.max(.01, ease(s.organs))); heart.scale.setScalar(1 + .1 * Math.max(0, Math.sin(t * 7.5))); lungs.scale.setScalar(1 + .04 * Math.sin(t * 1.5)); }
    };
  }
});
alias('body', 'human'); alias('human_body', 'human'); alias('person_body', 'human'); alias('hologram', 'human');
