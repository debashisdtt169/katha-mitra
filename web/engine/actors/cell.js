/* Cell-level actors: cell (animal/plant), nucleus, mitochondrion, chloroplast, membrane, bacterium, virus, mitosis. */
import { THREE, V3, clamp, lerp, sat, smooth, ease, col, bioMat, glowSprite, tubeGeo, blobGeo, curveOf, mesh, group, instanced, onSphere, inSphere, textSprite, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';

/* rounded box (super-ellipsoid) for plant cells and walls */
function roundBox(sx, sy, sz, e = .28, seg = 48) {
  const g = new THREE.SphereGeometry(1, seg, seg * .75 | 0), p = g.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = a => Math.sign(a) * Math.pow(Math.abs(a), e); p.setXYZ(i, f(v.x) * sx, f(v.y) * sy, f(v.z) * sz); }
  g.computeVertexNormals(); return g;
}
/* cut planes that always open toward the camera */
const _cp = V3();
function makeCutter(root, camera) {
  const list = [];
  return {
    add(m, r) { (Array.isArray(m.material) ? m.material : [m.material]).forEach(mt => mt.uniforms && list.push({ mt, r, m })); },
    set(k) {
      if (k <= .002) { for (const c of list) c.mt.uniforms.uCut.value.w = -999; return; }
      for (const c of list) { _cp.copy(camera.position); c.m.worldToLocal(_cp); _cp.y *= .25; _cp.normalize(); c.mt.uniforms.uCut.value.set(_cp.x, _cp.y, _cp.z, lerp(c.r * 1.05, -c.r * .04, ease(k))); }
    }
  };
}
const wiggle = (pts, r, amp) => pts.map(p => p.clone().add(onSphere(r, amp)));
function walk(r, n, start, step, bound) { const pts = [start.clone()]; let d = onSphere(r, 1); for (let i = 1; i < n; i++) { d.add(onSphere(r, .9)).normalize(); const nx = pts[i - 1].clone().addScaledVector(d, step); if (nx.length() > bound) { d.negate(); nx.copy(pts[i - 1]).addScaledVector(d, step); } pts.push(nx); } return pts; }

/* ===================== CELL ===================== */
const CELL_PARTS = {
  membrane: 'Plasma membrane: a fluid lipid bilayer with proteins that controls what enters and leaves the cell (selectively permeable).',
  cytoplasm: 'Cytoplasm: the jelly-like fluid where most chemical reactions of the cell happen.',
  nucleus: 'Nucleus: holds the chromatin (DNA) and controls the cell. Surrounded by a double nuclear envelope with pores.',
  nucleolus: 'Nucleolus: a dense body inside the nucleus where ribosomal RNA is made. It has no membrane.',
  nuclear_envelope: 'Nuclear envelope: two membranes with nuclear pores that let RNA and proteins pass.',
  mitochondria: 'Mitochondria: double-membraned powerhouses that make ATP by aerobic respiration. They have their own DNA and 70S ribosomes.',
  rough_er: 'Rough endoplasmic reticulum: membrane sheets studded with ribosomes; makes and folds proteins for secretion.',
  smooth_er: 'Smooth endoplasmic reticulum: tubules without ribosomes; the major site of lipid (steroid) synthesis.',
  golgi: 'Golgi apparatus: stacks of flat cisternae that package and modify proteins and send them out in vesicles (cis face in, trans face out).',
  ribosomes: 'Ribosomes: tiny non-membrane particles that make proteins. 80S in eukaryotes, 70S in prokaryotes.',
  lysosomes: 'Lysosomes: membrane sacs full of hydrolytic enzymes (acid hydrolases) that digest worn-out parts and food.',
  centrioles: 'Centrioles: a pair of cylinders at right angles (9+0 triplets) forming the centrosome; organise the spindle in animal cells.',
  vesicles: 'Vesicles: small membrane bubbles carrying materials between the ER, Golgi and membrane.',
  vacuole: 'Vacuole: in plant cells a large central sac bounded by the tonoplast; stores sap and keeps the cell turgid.',
  chloroplasts: 'Chloroplasts: double-membraned plastids with chlorophyll in thylakoid grana, where photosynthesis happens.',
  cell_wall: 'Cell wall: a rigid outer layer of cellulose in plants that gives shape and protection.'
};
defineActor('cell', {
  desc: 'A eukaryotic cell (kind animal or plant) with every NCERT organelle as a named part. Animate cut 0→1 to open the membrane toward the camera; organelles 0 hides the inside; divide 0→1 pinches it in two.',
  radius: 2.1,
  params: {
    kind: { t: 'enum', def: 'animal', values: ['animal', 'plant'] }, cut: { t: 'num', def: 0, min: 0, max: 1 }, organelles: { t: 'num', def: 1, min: 0, max: 1 },
    divide: { t: 'num', def: 0, min: 0, max: 1 }, color: { t: 'color', def: '#5fd9ff' }, membrane: { t: 'num', def: 1, min: 0, max: 1, desc: 'membrane visibility' }, stream: { t: 'num', def: 1, min: 0, max: 3, desc: 'cytoplasmic movement' }
  },
  parts: CELL_PARTS,
  build(p, ctx) {
    const r = ctx.rng, plant = p.kind === 'plant', root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
    const cut = makeCutter(root, ctx.camera), parts = {};
    const R = plant ? 2 : 1.9;
    const memGeo = plant ? roundBox(2.05, 1.55, 1.45, .3) : blobGeo(R, 5, .07, 1.2, r() * 9, 1, .9, .95);
    const memMat = bioMat({ color: p.color, translucent: true, alphaMin: .05, opacity: .9, rim: 1.4, rimPow: 2.2, glow: .05, wobble: plant ? 0 : .04, wobbleFreq: 1.1, pattern: 'noise', patScale: 2, color2: '#b0f4ff' });
    const membrane = mesh(memGeo, memMat); membrane.renderOrder = 5; root.add(membrane); cut.add(membrane, plant ? 2.1 : R * 1.08); parts.membrane = membrane;
    const cyto = mesh(new THREE.SphereGeometry(R * .9, 24, 16), bioMat({ color: p.color, translucent: true, alphaMin: .015, opacity: .25, rim: .2, glow: .1, depthWrite: false })); inner.add(cyto); parts.cytoplasm = cyto;
    let wall = null; if (plant) { wall = mesh(roundBox(2.22, 1.72, 1.62, .26), bioMat({ color: '#9dff6a', color2: '#2e9e52', translucent: true, alphaMin: .1, opacity: .95, rim: 1.2, pattern: 'stripes', patScale: 6, patK: .5 })); root.add(wall); cut.add(wall, 2.3); parts.cell_wall = wall; }
    // nucleus
    const nuc = new THREE.Group(); nuc.position.set(plant ? -1.15 : .15, plant ? .55 : .1, plant ? .2 : 0); inner.add(nuc);
    const nr = plant ? .48 : .7;
    const env = mesh(blobGeo(nr, 4, .04, 2, 3), bioMat({ color: '#8f7bff', color2: '#d8ccff', translucent: true, alphaMin: .18, rim: 1.3, glow: .15, pattern: 'dots', patScale: 4, patK: .7 })); nuc.add(env); cut.add(env, nr * 1.05);
    const chrom = mesh(blobGeo(nr * .92, 4, .1, 3, 5), bioMat({ color: '#4b3bd6', color2: '#b9a8ff', pattern: 'folds', patScale: 3.5, patK: .9, glow: .25, rim: .6, translucent: true, opacity: .55, alphaMin: .4 })); nuc.add(chrom);
    const nucleolus = mesh(blobGeo(nr * .32, 3, .15, 2.5, 7), bioMat({ color: '#ff5cc8', glow: .5, rim: 1, wobble: .02 }), nr * .25, nr * .15, nr * .1); nuc.add(nucleolus);
    parts.nucleus = nuc; parts.nucleolus = nucleolus; parts.nuclear_envelope = env;
    // mitochondria
    const mitoG = new THREE.Group(); inner.add(mitoG); parts.mitochondria = mitoG;
    const mitoGeo = new THREE.CapsuleGeometry(.11, .34, 8, 16); mitoGeo.rotateZ(Math.PI / 2);
    const nm = plant ? 5 : 8, mitos = [];
    for (let i = 0; i < nm; i++) {
      let v; do { v = inSphere(r, R * .8); if (plant) v.set(v.x, v.y * .75, v.z * .7); } while (v.distanceTo(nuc.position) < nr + .35 || (plant && v.length() < 1.05 && false));
      if (plant) v.setLength(Math.max(v.length(), 1.15));
      const m = mesh(mitoGeo, bioMat({ color: '#ff8a3c', color2: '#ffd36b', pattern: 'stripes', patScale: 9, patK: .65, glow: .3, rim: 1, seed: i }), v.x, v.y, v.z); m.rotation.set(r() * 3, r() * 3, r() * 3); m.scale.setScalar(.85 + r() * .4); mitoG.add(m); mitos.push({ m, ph: r() * 9, base: v.clone() });
    }
    // rough ER: curved sheets wrapping the nucleus
    const rer = new THREE.Group(); nuc.add(rer); parts.rough_er = rer;
    const rerMat = bioMat({ color: '#36b6ff', color2: '#c8f0ff', pattern: 'dots', patScale: 14, patK: .8, glow: .25, rim: .9, translucent: true, opacity: .9, alphaMin: .5 });
    for (let i = 0; i < (plant ? 3 : 5); i++) { const t = mesh(new THREE.TorusGeometry(nr + .2 + i * .1, .025, 6, 60, 1.6 + r() * 1.2), rerMat); t.scale.z = 3.2; t.rotation.set(r() * .8 - .4, r() * 6, Math.PI * (.6 + r() * .6)); rer.add(t); }
    // smooth ER tubules
    const ser = new THREE.Group(); inner.add(ser); parts.smooth_er = ser;
    for (let i = 0; i < 3; i++) { const st = nuc.position.clone().add(onSphere(r, nr + .55)); ser.add(mesh(tubeGeo(walk(r, 9, st, .22, R * .8), .03, { seg: 48, rad: 6 }), bioMat({ color: '#7dff6b', glow: .3, rim: .8, seed: i }))); }
    // golgi: curved stacked cisternae
    const golgi = new THREE.Group(); golgi.position.set(plant ? .3 : -.9, plant ? -.6 : -.45, plant ? .5 : .55); golgi.rotation.set(.3, .8, -.4); inner.add(golgi); parts.golgi = golgi;
    for (let i = 0; i < 5; i++) { const w = .55 - Math.abs(i - 2) * .06; const g = new THREE.SphereGeometry(1.2, 32, 8, Math.PI / 2 - w * .8, w * 1.6, Math.PI / 2 - .12, .24); const m = mesh(g, bioMat({ color: '#ffd166', color2: '#ffef9a', glow: .35, rim: 1, pattern: 'noise', patK: .4, seed: i })); m.scale.set(1, 1, 1); m.position.set(0, 0, -1.2 + i * .07); golgi.add(m); }
    const vesG = new THREE.Group(); golgi.add(vesG); parts.vesicles = vesG;
    for (let i = 0; i < 7; i++) vesG.add(mesh(new THREE.SphereGeometry(.045 + r() * .03, 12, 8), bioMat({ color: '#ffe9a0', glow: .5, translucent: true, alphaMin: .4 }), (r() - .2) * .8, (r() - .5) * .5, -1 + r() * .5));
    // ribosomes
    const NR = 260; const ribo = instanced(new THREE.SphereGeometry(.022, 6, 4), bioMat({ color: '#9fe8ff', glow: .7, rim: .3 }), NR, (i, set) => { const v = inSphere(r, R * .85); if (plant) v.y *= .75; set(i, v.x, v.y, v.z, .7 + r() * .6); }); inner.add(ribo); parts.ribosomes = ribo;
    // lysosomes
    const lys = new THREE.Group(); inner.add(lys); parts.lysosomes = lys;
    for (let i = 0; i < (plant ? 1 : 4); i++) { const v = inSphere(r, R * .7); if (v.distanceTo(nuc.position) < nr + .25) v.setLength(R * .7); lys.add(mesh(blobGeo(.11, 2, .1, 2, i), bioMat({ color: '#c26bff', color2: '#ff9af0', pattern: 'dots', patScale: 18, glow: .4, rim: 1 }), v.x, v.y, v.z)); }
    if (!plant) {
      const cen = new THREE.Group(); cen.position.set(-.35, .75, .45); inner.add(cen); parts.centrioles = cen;
      const cm = bioMat({ color: '#3dff99', glow: .6, rim: .8, pattern: 'stripes', patScale: 30, patK: .5 });
      const c1 = mesh(new THREE.CylinderGeometry(.045, .045, .2, 9), cm), c2 = mesh(new THREE.CylinderGeometry(.045, .045, .2, 9), cm, .09, 0, 0); c2.rotation.x = Math.PI / 2; cen.add(c1, c2);
    } else {
      const vac = mesh(roundBox(1.05, .8, .85, .5, 32), bioMat({ color: '#6fb8ff', translucent: true, alphaMin: .08, opacity: .7, rim: 1, glow: .1, wobble: .03 }), .35, -.05, -.2); inner.add(vac); parts.vacuole = vac; cut.add(vac, 1.1);
      const chl = new THREE.Group(); inner.add(chl); parts.chloroplasts = chl;
      const cg = new THREE.SphereGeometry(.22, 24, 16); cg.scale(1.35, .6, .9);
      for (let i = 0; i < 11; i++) { const a = r() * TAU, b = (r() - .5) * 2; const v = V3(Math.cos(a) * 1.7, b * 1.2, Math.sin(a) * 1.3); v.x = clamp(v.x, -1.8, 1.8); chl.add(mesh(cg, bioMat({ color: '#3fe36a', color2: '#b6ff4a', pattern: 'dots', patScale: 16, patK: .8, glow: .35, rim: 1, seed: i }), v.x, v.y, v.z)); chl.children[i].rotation.set(r() * 3, r() * 3, 0); }
    }
    let rot = 0;
    return {
      root, radius: plant ? 2.4 : 2.1, parts,
      update(t, dt, s) {
        cut.set(s.cut);
        memMat.uniforms.uDiv.value.set(smooth(0, .5, s.divide), smooth(.4, .95, s.divide), smooth(.9, 1, s.divide) * .5);
        memMat.uniforms.uOpacity.value = .9 * s.membrane; if (wall) wall.material.uniforms.uOpacity.value = .95 * s.membrane;
        inner.scale.setScalar(Math.max(1e-3, ease(s.organelles))); inner.visible = s.organelles > .01;
        rot += dt * .02 * s.stream; inner.rotation.y = Math.sin(rot) * .15;
        for (const o of mitos) { o.m.position.copy(o.base).add(V3(Math.sin(t * .4 * s.stream + o.ph) * .05, Math.cos(t * .33 * s.stream + o.ph) * .05, 0)); o.m.rotation.y += dt * .1 * s.stream; }
        nucleolus.rotation.y += dt * .2; vesG.children.forEach((v, i) => v.position.x = ((t * .06 * s.stream + i * .15) % 1) * .9 - .2);
      }
    };
  }
});
alias('animal_cell', 'cell', { kind: 'animal' }); alias('plant_cell', 'cell', { kind: 'plant' }); alias('eukaryotic_cell', 'cell'); alias('eukaryote', 'cell');

/* ===================== NUCLEUS (close-up) ===================== */
defineActor('nucleus', {
  desc: 'A close-up nucleus: double envelope with pores, chromatin threads, nucleolus. cut opens it.',
  radius: 1.3,
  params: { cut: { t: 'num', def: 0, min: 0, max: 1 }, condense: { t: 'num', def: 0, min: 0, max: 1, desc: 'chromatin coils tighter' }, color: { t: 'color', def: '#8f7bff' } },
  parts: { envelope: 'Nuclear envelope: a double membrane continuous with the ER.', pores: 'Nuclear pores: gateways for mRNA and proteins.', chromatin: 'Chromatin: DNA wound on histone proteins (nucleosomes); condenses into chromosomes during division.', nucleolus: 'Nucleolus: makes ribosomal RNA; disappears in prophase.', nucleoplasm: 'Nucleoplasm: the fluid inside the nucleus.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = makeCutter(root, ctx.camera);
    const env = mesh(blobGeo(1.2, 5, .03, 2, 2), bioMat({ color: p.color, translucent: true, alphaMin: .12, rim: 1.5, glow: .1 })); root.add(env); cut.add(env, 1.25);
    const env2 = mesh(blobGeo(1.12, 5, .03, 2, 2), bioMat({ color: '#c8b8ff', translucent: true, alphaMin: .06, rim: .9 })); root.add(env2); cut.add(env2, 1.17);
    const pores = instanced(new THREE.TorusGeometry(.05, .018, 6, 14), bioMat({ color: '#e2d8ff', glow: .8 }), 90, (i, set) => { const v = onSphere(r, 1.2); const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), v.clone().normalize()); const e = new THREE.Euler().setFromQuaternion(q); set(i, v.x, v.y, v.z, 1, e.x, e.y, e.z); }); root.add(pores);
    const chromG = new THREE.Group(); root.add(chromG); const thr = [];
    const cols = ['#5a78ff', '#b45cff', '#3fe0ff', '#ff6fa5'];
    for (let i = 0; i < 8; i++) { const pts = walk(r, 26, inSphere(r, .6), .16, .95); const m = mesh(tubeGeo(pts, .025, { seg: 160, rad: 6 }), bioMat({ color: cols[i % 4], glow: .35, rim: .7 })); chromG.add(m); thr.push(m); }
    const nucleolus = mesh(blobGeo(.3, 3, .2, 2.5, 4), bioMat({ color: '#ff5cc8', glow: .5, rim: 1, pattern: 'dots', patScale: 10 }), .25, .2, 0); root.add(nucleolus);
    return { root, radius: 1.3, parts: { envelope: env, pores, chromatin: chromG, nucleolus, nucleoplasm: o => o.set(-.3, -.2, .2) }, update(t, dt, s) { cut.set(s.cut); chromG.scale.setScalar(1 - .45 * s.condense); thr.forEach((m, i) => { m.material.uniforms.uGlow.value = .35 + s.condense * .6; m.rotation.y = Math.sin(t * .1 + i) * .1; }); nucleolus.scale.setScalar(1 - s.condense * .9); } };
  }
});

/* ===================== MITOCHONDRION ===================== */
defineActor('mitochondrion', {
  desc: 'A mitochondrion cut open: outer membrane, folded inner membrane (cristae), matrix with its own DNA and ribosomes. atp sets how fast golden ATP sparks stream out.',
  radius: 1.6,
  params: { cut: { t: 'num', def: .6, min: 0, max: 1 }, atp: { t: 'num', def: 0, min: 0, max: 3 }, color: { t: 'color', def: '#ff8a3c' } },
  parts: { outer_membrane: 'Outer membrane: smooth and permeable to small molecules.', inner_membrane: 'Inner membrane: folded into cristae; carries the electron transport chain and ATP synthase (F0–F1 particles).', cristae: 'Cristae: infoldings of the inner membrane that increase surface area for ATP synthesis.', matrix: 'Matrix: gel inside the inner membrane where the Krebs cycle runs; contains circular DNA and 70S ribosomes.', dna: 'Mitochondrial DNA: a small circular DNA, so mitochondria are semi-autonomous.', intermembrane_space: 'Intermembrane space: the narrow gap where protons build up during electron transport.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = makeCutter(root, ctx.camera);
    const og = new THREE.CapsuleGeometry(.62, 1.5, 12, 40); og.rotateZ(Math.PI / 2); og.scale(1, 1, .82);
    const outer = mesh(og, bioMat({ color: p.color, translucent: true, alphaMin: .2, rim: 1.4, glow: .15, opacity: .95 })); root.add(outer); cut.add(outer, .62);
    const ig = new THREE.CapsuleGeometry(.54, 1.4, 12, 40); ig.rotateZ(Math.PI / 2); ig.scale(1, 1, .82);
    const inner = mesh(ig, bioMat({ color: '#ffb35e', translucent: true, alphaMin: .25, rim: 1, glow: .2, pattern: 'dots', patScale: 12, patK: .4 })); root.add(inner); cut.add(inner, .55);
    const matrix = mesh(ig.clone().scale(.97, .97, .97), bioMat({ color: '#5a1a10', translucent: true, alphaMin: .5, opacity: .5, rim: 0, glow: .3, depthWrite: false })); root.add(matrix);
    const cristae = new THREE.Group(); root.add(cristae);
    const cg = new THREE.CapsuleGeometry(.035, .55, 6, 12); cg.scale(1, 1, 7);
    for (let i = 0; i < 9; i++) { const up = i % 2 ? 1 : -1; const c = mesh(cg, bioMat({ color: '#ffd36b', color2: '#ff7a2a', pattern: 'folds', patScale: 5, patK: .6, glow: .45, rim: 1, wobble: .02, wobbleFreq: 3, seed: i }), -1.05 + i * .26, up * .2, 0); c.scale.z = .045 * (1 + r() * .2); cristae.add(c); }
    const dna = mesh(new THREE.TorusGeometry(.14, .012, 6, 40), bioMat({ color: '#5a78ff', glow: 1 }), .55, -.25, .05); dna.rotation.x = 1.2; root.add(dna);
    const ribo = instanced(new THREE.SphereGeometry(.02, 6, 4), bioMat({ color: '#9fe8ff', glow: .8 }), 40, (i, set) => set(i, (r() - .5) * 2.2, (r() - .5) * .6, (r() - .5) * .5)); root.add(ribo);
    let acc = 0;
    return {
      root, radius: 1.6, parts: { outer_membrane: outer, inner_membrane: inner, cristae, matrix: o => o.set(.2, 0, 0), dna, intermembrane_space: o => o.set(0, .58, 0) },
      update(t, dt, s) {
        cut.set(s.cut); cristae.children.forEach((c, i) => c.material.uniforms.uGlow.value = .45 + s.atp * .25 * (1 + Math.sin(t * 4 + i)));
        acc += dt * s.atp * 10; while (acc > 1) { acc--; const v = root.localToWorld(V3((Math.random() - .5) * 2, (Math.random() - .5) * .5, .1)); const d = V3(Math.random() - .5, Math.random() - .5, Math.random()).normalize(); ctx.P.spawn(v.x, v.y, v.z, d.x * .8, d.y * .8, d.z * .8, 1.6, .09, .02, '#ffd166', 1, 0, .6); }
      }
    };
  }
});
alias('mitochondria', 'mitochondrion'); alias('powerhouse', 'mitochondrion');

/* ===================== CHLOROPLAST ===================== */
defineActor('chloroplast', {
  desc: 'A chloroplast cut open: double envelope, stroma, stacks of thylakoids (grana) joined by stroma lamellae, starch grains. light 0→1 makes the thylakoids blaze as they catch light.',
  radius: 1.7,
  params: { cut: { t: 'num', def: .6, min: 0, max: 1 }, light: { t: 'num', def: 0, min: 0, max: 1.5 }, color: { t: 'color', def: '#3fe36a' } },
  parts: { envelope: 'Envelope: an outer and an inner membrane around the chloroplast.', stroma: 'Stroma: the matrix where the dark reaction (Calvin cycle) fixes CO₂ into sugar; has DNA and 70S ribosomes.', grana: 'Grana: stacks of thylakoids, like piles of coins, where the light reaction happens.', thylakoid: 'Thylakoid: a flat membrane sac holding chlorophyll and the photosystems PS I and PS II.', lamellae: 'Stroma lamellae: flat tubules connecting grana; they have PS I but no PS II.', starch: 'Starch grains: stored product of photosynthesis.', dna: 'Chloroplast DNA: circular; chloroplasts are semi-autonomous.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = makeCutter(root, ctx.camera);
    const eg = new THREE.SphereGeometry(1, 48, 32); eg.scale(1.55, .62, 1);
    const env = mesh(eg, bioMat({ color: p.color, translucent: true, alphaMin: .15, rim: 1.4, glow: .12 })); root.add(env); cut.add(env, 1);
    const stroma = mesh(eg.clone().scale(.95, .92, .95), bioMat({ color: '#0d4a1a', translucent: true, alphaMin: .4, opacity: .55, rim: .3, glow: .3, depthWrite: false })); root.add(stroma);
    const grana = new THREE.Group(), lam = new THREE.Group(); root.add(grana, lam); const disks = [];
    const dg = new THREE.CylinderGeometry(.2, .2, .045, 28);
    const spots = [[-1, 0, -.2], [-.45, .05, .35], [.1, -.02, -.3], [.6, .04, .3], [1.05, 0, -.05], [-.2, 0, .05], [.45, -.05, -.55]];
    spots.forEach((sp, gi) => { const g = new THREE.Group(); g.position.set(...sp); grana.add(g); const n = 6 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const d = mesh(dg, bioMat({ color: '#4cff6a', color2: '#b6ff4a', glow: .3, rim: 1, pattern: 'noise', patK: .3, seed: gi * 9 + k }), 0, (k - n / 2) * .055, 0); g.add(d); disks.push(d); } });
    for (let i = 0; i < spots.length - 1; i++) { const a = V3(...spots[i]), b = V3(...spots[i + 1]); lam.add(mesh(tubeGeo([a, a.clone().lerp(b, .5).add(V3(0, .06, 0)), b], .018, { seg: 16, rad: 6 }), bioMat({ color: '#7dff6b', glow: .4 }))); }
    const starch = new THREE.Group(); root.add(starch); for (let i = 0; i < 3; i++) starch.add(mesh(blobGeo(.12, 2, .1, 2, i), bioMat({ color: '#fff1d0', glow: .2, rim: .6 }), -1.1 + i * 1.05, -.3, .3 - i * .25));
    const dna = mesh(new THREE.TorusGeometry(.1, .01, 6, 30), bioMat({ color: '#5a78ff', glow: 1 }), .3, .25, .2); root.add(dna);
    let acc = 0;
    return {
      root, radius: 1.7, parts: { envelope: env, stroma: o => o.set(.3, -.25, .5), grana, thylakoid: disks[0], lamellae: lam, starch, dna },
      update(t, dt, s) {
        cut.set(s.cut); disks.forEach((d, i) => d.material.uniforms.uGlow.value = .3 + s.light * (1.1 + .3 * Math.sin(t * 5 + i * .7)));
        acc += dt * s.light * 6; while (acc > 1) { acc--; const d = disks[Math.random() * disks.length | 0]; const v = d.getWorldPosition(V3()); ctx.P.spawn(v.x, v.y, v.z, (Math.random() - .5) * .3, .3 + Math.random() * .3, (Math.random() - .5) * .3, 1.2, .07, .01, '#d8ff8a', 1, 0, .5); }
      }
    };
  }
});
alias('chloroplasts', 'chloroplast'); alias('plastid', 'chloroplast');

/* ===================== MEMBRANE patch ===================== */
defineActor('membrane', {
  desc: 'A patch of the fluid-mosaic plasma membrane: phospholipid bilayer (heads and tails), channel and carrier proteins, cholesterol, glycoproteins. transport: diffusion | channel | pump | none; flow sets the traffic.',
  radius: 2,
  params: { transport: { t: 'enum', def: 'channel', values: ['none', 'diffusion', 'channel', 'pump'] }, flow: { t: 'num', def: 0, min: 0, max: 3 }, color: { t: 'color', def: '#3fe0ff' }, particle: { t: 'color', def: '#ffd166' } },
  parts: { bilayer: 'Phospholipid bilayer: two layers of lipids with water-loving (hydrophilic) heads outside and water-fearing (hydrophobic) tails inside.', heads: 'Hydrophilic phosphate heads facing the water on both sides.', tails: 'Hydrophobic fatty-acid tails forming the oily core.', channel: 'Channel protein: a water-filled pore letting specific ions pass by facilitated diffusion.', pump: 'Carrier protein / pump: changes shape to carry molecules; pumps like the Na⁺–K⁺ pump use ATP (active transport).', cholesterol: 'Cholesterol: stiffens the membrane in animal cells.', glycoprotein: 'Glycoproteins: proteins with sugar chains that act as recognition tags.', outside: 'Extracellular side', inside: 'Cytoplasm side' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), NX = 26, NZ = 16, S = .15, L = [];
    const holes = [V3(-.6, 0, 0), V3(.75, 0, .1)];
    for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const x = (i - NX / 2) * S + (k % 2) * S * .5, z = (k - NZ / 2) * S; if (holes.some(h => Math.hypot(x - h.x, z - h.z) < .32)) continue; L.push({ x, z, ph: r() * 9 }); }
    const n = L.length;
    const headM = bioMat({ color: p.color, glow: .35, rim: .8 }), tailM = bioMat({ color: '#ffe08a', glow: .1, rim: .3 });
    const top = instanced(new THREE.SphereGeometry(.068, 10, 8), headM, n, (i, set) => set(i, L[i].x, .42, L[i].z));
    const bot = instanced(new THREE.SphereGeometry(.068, 10, 8), headM, n, (i, set) => set(i, L[i].x, -.42, L[i].z));
    const tg = new THREE.CylinderGeometry(.012, .012, .34, 4);
    const tt = instanced(tg, tailM, n * 2, (i, set) => { const l = L[i >> 1]; set(i, l.x + (i % 2 ? .025 : -.025), .21, l.z); });
    const tb = instanced(tg, tailM, n * 2, (i, set) => { const l = L[i >> 1]; set(i, l.x + (i % 2 ? .025 : -.025), -.21, l.z); });
    const bil = group(top, bot, tt, tb); root.add(bil);
    const channel = new THREE.Group(); channel.position.copy(holes[0]); root.add(channel);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; channel.add(mesh(new THREE.CapsuleGeometry(.09, .7, 6, 12), bioMat({ color: '#b45cff', glow: .3, rim: 1, pattern: 'noise', patK: .3, seed: i }), Math.cos(a) * .17, 0, Math.sin(a) * .17)); }
    const pump = new THREE.Group(); pump.position.copy(holes[1]); root.add(pump);
    const pa = mesh(blobGeo(.2, 3, .2, 2, 2, 1, 2.6, 1), bioMat({ color: '#ff6fa5', glow: .3, rim: 1 }), -.1, 0, 0), pb = mesh(blobGeo(.2, 3, .2, 2, 5, 1, 2.6, 1), bioMat({ color: '#ff9a3c', glow: .3, rim: 1 }), .1, 0, 0); pump.add(pa, pb);
    const chol = instanced(new THREE.CapsuleGeometry(.03, .18, 4, 8), bioMat({ color: '#ffd166', glow: .4 }), 10, (i, set) => { const l = L[(r() * n) | 0]; set(i, l.x + .07, .22, l.z + .07); }); root.add(chol);
    const glyco = new THREE.Group(); root.add(glyco);
    for (let i = 0; i < 3; i++) { const x = -1.4 + i * 1.3, z = -.6 + i * .5; glyco.add(mesh(blobGeo(.14, 2, .2, 2, i, 1, 1.8, 1), bioMat({ color: '#3dff99', glow: .3 }), x, .5, z)); const pts = [V3(x, .62, z)]; for (let k = 1; k < 5; k++) pts.push(pts[k - 1].clone().add(V3((r() - .5) * .15, .12, (r() - .5) * .15))); glyco.add(mesh(tubeGeo(pts, .02, { seg: 20, rad: 5 }), bioMat({ color: '#9bffd8', glow: .6 }))); }
    const NP = 26, pm = instanced(new THREE.SphereGeometry(.05, 10, 8), bioMat({ color: p.particle, glow: 1.2 }), NP, (i, set) => set(i, 0, 0, 0, 0)); root.add(pm);
    const pt = Array.from({ length: NP }, (_, i) => ({ u: i / NP, x: (r() - .5) * 3, z: (r() - .5) * 2 }));
    return {
      root, radius: 2.1,
      parts: { bilayer: bil, heads: top, tails: tt, channel, pump, cholesterol: chol, glycoprotein: glyco, outside: o => o.set(0, 1, 0), inside: o => o.set(0, -1, 0) },
      update(t, dt, s) {
        const set = top.userData.set, set2 = bot.userData.set;
        for (let i = 0; i < n; i++) { const l = L[i], w = Math.sin(t * 1.2 + l.ph) * .015; set(i, l.x + w, .42 + Math.sin(t + l.ph) * .01, l.z); set2(i, l.x - w, -.42, l.z); }
        top.instanceMatrix.needsUpdate = bot.instanceMatrix.needsUpdate = true;
        const k = Math.sin(t * 2.2) * .5 + .5; pa.position.x = -.1 - k * .05 * s.flow; pb.position.x = .1 + k * .05 * s.flow;
        const ps = pm.userData.set, mode = p.transport;
        for (let i = 0; i < NP; i++) { const q = pt[i]; q.u += dt * .18 * s.flow; if (q.u > 1) { q.u -= 1; q.x = (r() - .5) * 3; q.z = (r() - .5) * 2; }
          let x = q.x, z = q.z; const y = lerp(1.1, -1.1, q.u); const near = Math.abs(y) < .6;
          if (mode === 'channel' || mode === 'pump') { const h = mode === 'channel' ? holes[0] : holes[1]; const k2 = smooth(1.1, .5, Math.abs(y)); x = lerp(q.x, h.x, k2); z = lerp(q.z, h.z, k2); }
          const vis = s.flow > .01 && mode !== 'none' ? 1 : 0; ps(i, x, mode === 'pump' ? -y : y, z, vis * (near && mode === 'diffusion' ? .6 : 1)); }
        pm.instanceMatrix.needsUpdate = true;
      }
    };
  }
});
alias('plasma_membrane', 'membrane'); alias('cell_membrane', 'membrane'); alias('lipid_bilayer', 'membrane'); alias('fluid_mosaic', 'membrane');

/* ===================== BACTERIUM ===================== */
defineActor('bacterium', {
  desc: 'A rod-shaped bacterium (prokaryote): capsule, cell wall, membrane, nucleoid DNA, plasmids, 70S ribosomes, pili and a spinning flagellum. divide 0→1 shows binary fission. shape: rod | coccus | spiral.',
  radius: 1.4,
  params: { shape: { t: 'enum', def: 'rod', values: ['rod', 'coccus', 'spiral'] }, divide: { t: 'num', def: 0, min: 0, max: 1 }, swim: { t: 'num', def: 1, min: 0, max: 3 }, cut: { t: 'num', def: .4, min: 0, max: 1 }, color: { t: 'color', def: '#7dff6b' } },
  parts: { capsule: 'Capsule / slime layer: a sticky outer coat that protects the bacterium.', cell_wall: 'Cell wall: made of peptidoglycan (murein).', membrane: 'Plasma membrane; infoldings called mesosomes help in respiration and wall formation.', nucleoid: 'Nucleoid: a single circular DNA lying naked in the cytoplasm, no nuclear membrane.', plasmids: 'Plasmids: small extra circles of DNA carrying genes like antibiotic resistance; used as vectors in biotechnology.', ribosomes: '70S ribosomes (50S + 30S) make proteins.', flagellum: 'Flagellum: a whip of flagellin that rotates like a propeller (filament, hook, basal body).', pili: 'Pili and fimbriae: surface hairs for attachment and conjugation.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = makeCutter(root, ctx.camera), body = new THREE.Group(); root.add(body);
    let geo, gi;
    if (p.shape === 'coccus') { geo = new THREE.SphereGeometry(.6, 40, 28); gi = new THREE.SphereGeometry(.52, 40, 28); }
    else if (p.shape === 'spiral') { const pts = Array.from({ length: 30 }, (_, i) => V3(-1.2 + i / 29 * 2.4, Math.sin(i / 29 * TAU * 1.5) * .25, Math.cos(i / 29 * TAU * 1.5) * .25)); geo = tubeGeo(pts, u => .2 * Math.min(1, Math.sin(Math.PI * u) * 4), { seg: 90, rad: 16 }); gi = tubeGeo(pts, u => .16 * Math.min(1, Math.sin(Math.PI * u) * 4), { seg: 90, rad: 16 }); }
    else { geo = new THREE.CapsuleGeometry(.42, 1.3, 12, 36); geo.rotateZ(Math.PI / 2); gi = new THREE.CapsuleGeometry(.36, 1.24, 12, 36); gi.rotateZ(Math.PI / 2); }
    const capsule = mesh(geo.clone().scale(1.12, 1.18, 1.18), bioMat({ color: '#c8ffb0', translucent: true, alphaMin: .03, opacity: .6, rim: 1.2, glow: .05 })); body.add(capsule); cut.add(capsule, .55);
    const wall = mesh(geo, bioMat({ color: p.color, color2: '#2e9e52', translucent: true, alphaMin: .2, rim: 1.4, glow: .15, pattern: 'cells', patScale: 5, patK: .4 })); body.add(wall); cut.add(wall, .46);
    const mem = mesh(gi, bioMat({ color: '#3dff99', translucent: true, alphaMin: .1, rim: .8, glow: .1 })); body.add(mem); cut.add(mem, .4);
    const nuc = mesh(tubeGeo(walk(r, 40, V3(), .09, .3), .018, { seg: 200, rad: 5 }), bioMat({ color: '#5a78ff', glow: .8 })); body.add(nuc);
    const pl = new THREE.Group(); body.add(pl); for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(.07, .01, 6, 24), bioMat({ color: '#ff4fd8', glow: 1 }), -.6 + i * .55, (r() - .5) * .3, (r() - .5) * .3); t.rotation.set(r() * 3, r() * 3, 0); pl.add(t); }
    const ribo = instanced(new THREE.SphereGeometry(.02, 6, 4), bioMat({ color: '#e6fff0', glow: .8 }), 90, (i, set) => { const v = inSphere(r, .3); set(i, v.x * (p.shape === 'rod' ? 3 : 1), v.y, v.z); }); body.add(ribo);
    const pili = new THREE.Group(); body.add(pili); for (let i = 0; i < 18; i++) { const d = onSphere(r, 1); const a = d.clone().multiply(V3(p.shape === 'rod' ? 1 : .6, .45, .45)); const pts = [a, a.clone().addScaledVector(d, .22)]; pili.add(mesh(tubeGeo(pts, .006, { seg: 2, rad: 4 }), bioMat({ color: '#c8ffb0', glow: .6 }))); }
    const fl = new THREE.Group(); fl.position.x = p.shape === 'coccus' ? -.62 : -1.08; body.add(fl);
    const flPts = Array.from({ length: 50 }, (_, i) => V3(-i * .045, Math.sin(i * .5) * .09, Math.cos(i * .5) * .09)); const flag = mesh(tubeGeo(flPts, .014, { seg: 120, rad: 5 }), bioMat({ color: '#e6ffb0', glow: .7 })); fl.add(flag);
    const mats = [wall.material, mem.material, capsule.material];
    return {
      root, radius: 1.5, parts: { capsule, cell_wall: wall, membrane: mem, nucleoid: nuc, plasmids: pl, ribosomes: ribo, flagellum: fl, pili },
      update(t, dt, s) {
        cut.set(s.cut); fl.rotation.x += dt * 14 * s.swim; body.position.y = Math.sin(t * 1.3) * .03 * s.swim;
        const dv = [smooth(0, .5, s.divide), smooth(.45, .95, s.divide), smooth(.9, 1, s.divide) * .4]; for (const m of mats) m.uniforms.uDiv.value.set(...dv);
        nuc.scale.x = 1 + dv[0] * .5; pl.visible = s.divide < .5;
      }
    };
  }
});
alias('bacteria', 'bacterium'); alias('prokaryote', 'bacterium'); alias('prokaryotic_cell', 'bacterium'); alias('e_coli', 'bacterium', { shape: 'rod' }); alias('coccus', 'bacterium', { shape: 'coccus' });

/* ===================== VIRUS ===================== */
defineActor('virus', {
  desc: 'A virus. kind: corona (spiky envelope), phage (bacteriophage T4: head, tail, tail fibres), hiv (envelope, conical capsid, RNA), tmv (rod of tobacco mosaic virus).',
  radius: 1.1,
  params: { kind: { t: 'enum', def: 'corona', values: ['corona', 'phage', 'hiv', 'tmv'] }, color: { t: 'color', def: '' }, cut: { t: 'num', def: 0, min: 0, max: 1 } },
  parts: { capsid: 'Capsid: the protein coat made of capsomeres.', genome: 'Genetic material: either DNA or RNA, never both.', envelope: 'Envelope: a lipid membrane taken from the host cell.', spikes: 'Spike glycoproteins: bind to receptors on host cells.', tail: 'Tail sheath: contracts to inject DNA into the bacterium.', tail_fibres: 'Tail fibres: grip the bacterial cell wall.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), cut = makeCutter(root, ctx.camera), parts = {}; const k = p.kind;
    const C = p.color || { corona: '#ff5cf0', phage: '#3fe0ff', hiv: '#ff9a3c', tmv: '#b6ff4a' }[k];
    if (k === 'phage') {
      const head = mesh(new THREE.IcosahedronGeometry(.42, 0), bioMat({ color: C, glow: .3, rim: 1.2, translucent: true, alphaMin: .5 })); head.scale.y = 1.35; head.position.y = .62; root.add(head); cut.add(head, .5);
      const dna = mesh(tubeGeo(walk(r, 30, V3(0, .62, 0), .07, .25), .015, { seg: 120, rad: 5 }), bioMat({ color: '#ff4fd8', glow: 1 })); root.add(dna);
      const tail = mesh(new THREE.CylinderGeometry(.08, .08, .7, 16), bioMat({ color: '#9fe8ff', glow: .3, pattern: 'stripes', patScale: 18, patK: .6 }), 0, -.05, 0); root.add(tail);
      const plate = mesh(new THREE.CylinderGeometry(.2, .2, .05, 6), bioMat({ color: '#9fe8ff', glow: .3 }), 0, -.42, 0); root.add(plate);
      const fib = new THREE.Group(); root.add(fib); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = V3(Math.cos(a), 0, Math.sin(a)); fib.add(mesh(tubeGeo([V3(0, -.42, 0).addScaledVector(d, .18), V3(0, -.3, 0).addScaledVector(d, .55), V3(0, -.85, 0).addScaledVector(d, .7)], .012, { seg: 16, rad: 4, tension: 0 }), bioMat({ color: '#c8f0ff', glow: .5 }))); }
      Object.assign(parts, { capsid: head, genome: dna, tail, tail_fibres: fib });
    } else if (k === 'tmv') {
      const rod = mesh(new THREE.CylinderGeometry(.18, .18, 2, 32, 1, true), bioMat({ color: C, glow: .3, rim: 1, pattern: 'stripes', patScale: 14, patK: .6, translucent: true, alphaMin: .6 })); rod.rotation.z = Math.PI / 2; root.add(rod); cut.add(rod, .2);
      const rna = mesh(tubeGeo(Array.from({ length: 80 }, (_, i) => V3(-1 + i / 79 * 2, Math.sin(i * .6) * .1, Math.cos(i * .6) * .1)), .012, { seg: 240, rad: 4 }), bioMat({ color: '#ff4fd8', glow: 1 })); root.add(rna);
      Object.assign(parts, { capsid: rod, genome: rna });
    } else {
      const R = .7; const env = mesh(blobGeo(R, 4, .04, 3, r() * 9), bioMat({ color: C, color2: '#ffffff', glow: .25, rim: 1.2, pattern: 'dots', patScale: 6, patK: .3, translucent: k === 'hiv', alphaMin: .35 })); root.add(env); cut.add(env, R);
      const sg = k === 'corona' ? new THREE.CylinderGeometry(.03, .015, .26, 6) : new THREE.SphereGeometry(.06, 10, 8);
      const spikes = instanced(sg, bioMat({ color: k === 'corona' ? '#ffd166' : '#ffe08a', glow: .6 }), 46, (i, set) => { const v = onSphere(r, R + .12); const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), v.clone().normalize()); const e = new THREE.Euler().setFromQuaternion(q); set(i, v.x, v.y, v.z, 1, e.x, e.y, e.z); });
      root.add(spikes); if (k === 'corona') { const tips = instanced(new THREE.SphereGeometry(.06, 10, 8), bioMat({ color: '#ffd166', glow: .8 }), 46, (i, set) => { }); spikes.add(tips); for (let i = 0; i < 46; i++) { const M = new THREE.Matrix4(); spikes.getMatrixAt(i, M); const v = V3().setFromMatrixPosition(M); v.setLength(R + .26); tips.userData.set(i, v.x, v.y, v.z); } tips.instanceMatrix.needsUpdate = true; }
      Object.assign(parts, { envelope: env, spikes });
      if (k === 'hiv') { const cap = mesh(new THREE.ConeGeometry(.22, .6, 24, 1, true), bioMat({ color: '#ffd166', glow: .4, rim: 1 })); cap.rotation.z = .5; root.add(cap); parts.capsid = cap; }
      const gen = mesh(tubeGeo(walk(r, 26, V3(), .08, .35), .016, { seg: 120, rad: 5 }), bioMat({ color: '#ff4fd8', glow: 1 })); root.add(gen); parts.genome = gen;
    }
    return { root, radius: k === 'tmv' ? 1.1 : 1, parts, update(t, dt, s) { cut.set(s.cut); root.rotation.y = t * .15; root.position.y = Math.sin(t * .8) * .04; } };
  }
});
alias('coronavirus', 'virus', { kind: 'corona' }); alias('bacteriophage', 'virus', { kind: 'phage' }); alias('phage', 'virus', { kind: 'phage' }); alias('hiv', 'virus', { kind: 'hiv' }); alias('tmv', 'virus', { kind: 'tmv' });

/* ===================== MITOSIS ===================== */
export const MITOSIS_PHASES = ['Interphase', 'Prophase', 'Metaphase', 'Anaphase', 'Telophase', 'Cytokinesis'];
defineActor('mitosis', {
  desc: 'A dividing animal cell that plays the whole of mitosis as phase goes 0→5: 0 interphase, 1 prophase (chromatin condenses, envelope breaks), 2 metaphase (chromosomes on the equator, spindle attached), 3 anaphase (sister chromatids pulled to poles), 4 telophase (new nuclei), 5 cytokinesis (two daughter cells). Use with interact steps on phase.',
  radius: 2.3,
  params: { phase: { t: 'num', def: 0, min: 0, max: 5 }, pairs: { t: 'num', def: 2, min: 1, max: 4, desc: 'homologous pairs (2 pairs = 4 chromosomes)' }, color: { t: 'color', def: '#5fd9ff' } },
  parts: { membrane: 'Cell membrane: it pinches in at the middle during cytokinesis (cleavage furrow).', nucleus: 'Nuclear envelope: breaks down in late prophase and re-forms in telophase.', chromosomes: 'Chromosomes: each made of two identical sister chromatids joined at the centromere.', centromere: 'Centromere and kinetochore: where spindle fibres attach.', spindle: 'Spindle fibres: microtubules from the centrosomes that move the chromosomes.', poles: 'Spindle poles with centrioles (asters).', equator: 'Metaphase plate: the equator where chromosomes line up.', daughter_cells: 'Two daughter cells, each with the same number of chromosomes as the parent (2n → 2n).' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), n = Math.round(p.pairs) * 2;
    const memMat = bioMat({ color: p.color, translucent: true, alphaMin: .05, rim: 1.4, glow: .05, wobble: .03, pattern: 'noise', patScale: 2, color2: '#b0f4ff' });
    const membrane = mesh(blobGeo(1.75, 5, .04, 1.2, 4), memMat); membrane.renderOrder = 5; root.add(membrane);
    const envM = () => bioMat({ color: '#8f7bff', color2: '#d8ccff', translucent: true, alphaMin: .15, rim: 1.2, glow: .12, pattern: 'dots', patScale: 4, patK: .6 });
    const env = mesh(new THREE.SphereGeometry(.85, 40, 28), envM()); root.add(env);
    const envL = mesh(new THREE.SphereGeometry(.55, 32, 24), envM()), envR = mesh(new THREE.SphereGeometry(.55, 32, 24), envM()); envL.position.x = -1.75; envR.position.x = 1.75; root.add(envL, envR);
    // chromatin threads
    const chromatin = new THREE.Group(); root.add(chromatin);
    for (let i = 0; i < 6; i++) chromatin.add(mesh(tubeGeo(walk(r, 24, inSphere(r, .4), .14, .7), .018, { seg: 140, rad: 5 }), bioMat({ color: i % 2 ? '#5a78ff' : '#b45cff', glow: .4, rim: .6 })));
    const chrL = chromatin.clone(), chrR = chromatin.clone(); chrL.scale.setScalar(.62); chrR.scale.setScalar(.62); chrL.position.x = -1.75; chrR.position.x = 1.75; root.add(chrL, chrR);
    // chromosomes: X = two chromatids
    const cols = ['#ff4fd8', '#ff6fa5', '#3fe0ff', '#7cc8ff', '#ffd166', '#ffb52e', '#3dff99', '#b6ff4a'];
    const chromG = new THREE.Group(); root.add(chromG); const chs = [];
    const len = [.62, .62, .44, .44, .52, .52, .36, .36];
    for (let i = 0; i < n; i++) {
      const L = len[i] * .9, c = cols[i], half = L / 2;
      const mk = side => { const pts = [V3(side * .1, -half, 0), V3(side * .025, 0, 0), V3(side * .1, half, 0)]; const g = tubeGeo(pts, u => .07 * (.5 + .5 * Math.pow(Math.abs(2 * u - 1), .45)), { seg: 30, rad: 10, tension: .3 }); return mesh(g, bioMat({ color: c, glow: .45, rim: 1, pattern: 'stripes', patScale: 14, patK: .35, seed: i })); };
      const A = new THREE.Group(), B = new THREE.Group(); A.add(mk(-1)); B.add(mk(1)); const grp = new THREE.Group(); grp.add(A, B); chromG.add(grp);
      const start = inSphere(r, .45); const eq = V3(0, (i - (n - 1) / 2) * .34, (r() - .5) * .25);
      chs.push({ grp, A, B, start, eq, rot: r() * 3, ph: r() * 9 });
    }
    // spindle
    const poleL = new THREE.Group(), poleR = new THREE.Group(); poleL.position.x = -1.55; poleR.position.x = 1.55; root.add(poleL, poleR);
    for (const pl of [poleL, poleR]) { pl.add(glowSprite('#9bffd8', .9, .7)); const cm = bioMat({ color: '#3dff99', glow: .8 }); const c1 = mesh(new THREE.CylinderGeometry(.035, .035, .14, 9), cm), c2 = c1.clone(); c2.rotation.x = Math.PI / 2; pl.add(c1, c2); }
    const fibM = new THREE.LineBasicMaterial({ color: col('#9bffd8'), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
    const fibGeo = new THREE.BufferGeometry(); const NF = n * 2 + 24; const fpos = new Float32Array(NF * 6); fibGeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); const fib = new THREE.LineSegments(fibGeo, fibM); fib.frustumCulled = false; root.add(fib);
    const astral = Array.from({ length: 12 }, () => onSphere(r, .5));
    const P1 = V3(), P2 = V3();
    return {
      root, radius: 2.3,
      parts: { membrane, nucleus: env, chromosomes: chromG, centromere: o => o.copy(chs[0] ? chs[0].grp.position : V3()), spindle: fib, poles: poleL, equator: o => o.set(0, 0, 0), daughter_cells: o => o.set(1.7, 0, 0) },
      update(t, dt, s) {
        const ph = s.phase;
        const cond = smooth(.45, 1.35, ph) * (1 - smooth(4.05, 4.7, ph)), envK = 1 - smooth(1.05, 1.7, ph), env2 = smooth(4.1, 4.8, ph);
        const align = smooth(1.5, 2.35, ph), sep = smooth(2.75, 3.8, ph), spin = smooth(1.15, 1.85, ph) * (1 - smooth(3.95, 4.5, ph));
        memMat.uniforms.uDiv.value.set(smooth(2.8, 4, ph), smooth(4, 4.85, ph), smooth(4.7, 5, ph) * .45);
        env.material.uniforms.uOpacity.value = envK; env.visible = envK > .01; env.scale.setScalar(1 + (1 - envK) * .15);
        for (const e of [envL, envR]) { e.visible = env2 > .01; e.material.uniforms.uOpacity.value = env2; e.scale.setScalar(.6 + .4 * env2); }
        envL.position.x = -1.75 - smooth(4.7, 5, ph) * .25; envR.position.x = -envL.position.x; chrL.position.x = envL.position.x; chrR.position.x = envR.position.x;
        chromatin.visible = cond < .98 && ph < 2; chromatin.scale.setScalar(Math.max(.01, (1 - cond) * .95 + .05)); chromatin.rotation.y = t * .05;
        chrL.visible = chrR.visible = env2 > .3; chrL.scale.setScalar(.62 * Math.max(.05, env2)); chrR.scale.copy(chrL.scale);
        let fi = 0; const setF = (a, b) => { if (fi >= NF) return; fpos.set([a.x, a.y, a.z, b.x, b.y, b.z], fi * 6); fi++; };
        chs.forEach((c, i) => {
          const g = c.grp; g.visible = cond > .02; g.scale.setScalar(Math.max(.02, cond));
          const jit = V3(Math.sin(t * .7 + c.ph), Math.cos(t * .6 + c.ph), Math.sin(t * .5 + c.ph * 2)).multiplyScalar(.03 * (1 - align));
          g.position.copy(c.start).lerp(c.eq, align).add(jit); g.rotation.set(0, lerp(c.rot, 0, align), lerp(c.rot * .7, 0, align));
          const dx = .06 + sep * 1.25 + smooth(4, 4.8, ph) * .1; c.A.position.x = -dx + .06; c.B.position.x = dx - .06;
          c.A.rotation.z = -sep * 1.25 * (1 - smooth(3.8, 4.4, ph) * .5); c.B.rotation.z = sep * 1.25 * (1 - smooth(3.8, 4.4, ph) * .5);
          c.A.position.y = c.B.position.y = 0;
          if (spin > .02) { c.A.getWorldPosition(P1); root.worldToLocal(P1); c.B.getWorldPosition(P2); root.worldToLocal(P2); const L = poleL.position, R = poleR.position; setF(L.clone(), L.clone().lerp(P1, spin)); setF(R.clone(), R.clone().lerp(P2, spin)); }
        });
        if (spin > .02) for (let i = 0; i < 12; i++) { const pl = i < 6 ? poleL : poleR; const d = astral[i]; setF(pl.position.clone(), pl.position.clone().addScaledVector(d, spin * .9)); }
        for (let j = fi; j < NF; j++) fpos.fill(0, j * 6, j * 6 + 6);
        fibGeo.attributes.position.needsUpdate = true; fibM.opacity = .55 * spin + .001; fib.visible = spin > .01;
        const pk = smooth(.6, 1.4, ph) * (1 - smooth(4.4, 5, ph)); poleL.visible = poleR.visible = pk > .02;
        const pd = lerp(.35, 1.55, smooth(.6, 1.6, ph)) + smooth(2.8, 4, ph) * .9; poleL.position.set(-pd, lerp(.5, 0, smooth(.6, 1.6, ph)), 0); poleR.position.set(pd, lerp(.5, 0, smooth(.6, 1.6, ph)), 0);
        poleL.scale.setScalar(Math.max(.01, pk)); poleR.scale.setScalar(Math.max(.01, pk));
      }
    };
  }
});
alias('cell_division', 'mitosis'); alias('dividing_cell', 'mitosis');
