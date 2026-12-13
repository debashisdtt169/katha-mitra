/* Molecular actors: DNA (unzip + replicate), chromosome, RNA, ribosome, protein, enzyme, ATP, small molecules. */
import { THREE, V3, clamp, lerp, sat, smooth, ease, col, bioMat, glowSprite, tubeGeo, blobGeo, mesh, group, instanced, onSphere, inSphere, textSprite, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';

const BASE = { A: '#ff4a4a', T: '#ffd166', G: '#3dff99', C: '#4f7bff', U: '#ff9a3c' };
const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };

/* ===================== DNA ===================== */
defineActor('dna', {
  desc: 'A DNA double helix: two sugar-phosphate backbones and colour-coded base pairs (A–T red/yellow, G–C green/blue). unzip 0→1 opens it from the top like a zipper (helicase); copy 0→1 then builds new complementary strands on both halves (semi-conservative replication). bases shows letters.',
  radius: 1.8,
  params: {
    length: { t: 'num', def: 3.6, min: 1, max: 10 }, unzip: { t: 'num', def: 0, min: 0, max: 1 }, copy: { t: 'num', def: 0, min: 0, max: 1 }, spin: { t: 'num', def: 1, min: 0, max: 4, desc: 'turning speed' },
    letters: { t: 'bool', def: false }, seq: { t: 'text', def: '' }, color: { t: 'color', def: '#7cc8ff' }, vertical: { t: 'bool', def: true }
  },
  parts: { backbone: 'Sugar–phosphate backbone: deoxyribose sugars linked by phosphodiester bonds; the two strands run antiparallel (5′→3′ and 3′→5′).', base_pairs: 'Base pairs: adenine pairs with thymine by two hydrogen bonds, guanine with cytosine by three.', major_groove: 'Major groove, where proteins read the sequence.', fork: 'Replication fork: where helicase unwinds the helix.', new_strand: 'New strands: each built on an old template, so every daughter DNA keeps one old strand (semi-conservative).', top: 'one end', bottom: 'other end' },
  build(p, ctx) {
    const r = ctx.rng, L = p.length, root = new THREE.Group(), tilt = new THREE.Group(), helix = new THREE.Group(); root.add(tilt); tilt.add(helix); if (!p.vertical) tilt.rotation.z = Math.PI / 2;
    const hp = (o, x, y, z) => root.worldToLocal(helix.localToWorld(o.set(x, y, z)));
    const rise = .1, N = Math.max(8, Math.round(L / rise)), R = .38, twist = TAU / 10;
    const letters = (p.seq || '').toUpperCase().replace(/[^ATGC]/g, ''); const seq = Array.from({ length: N }, (_, i) => letters[i % (letters.length || 1)] || 'ATGC'[(r() * 4) | 0]);
    const phos1 = instanced(new THREE.SphereGeometry(.06, 12, 8), bioMat({ color: p.color, glow: .4, rim: 1 }), N, (i, set) => set(i, 0, 0, 0)), phos2 = instanced(new THREE.SphereGeometry(.06, 12, 8), bioMat({ color: '#b9a8ff', glow: .4, rim: 1 }), N, (i, set) => set(i, 0, 0, 0));
    const bg = new THREE.CylinderGeometry(.028, .028, 1, 8); bg.translate(0, .5, 0);
    const bm = bioMat({ glow: .45, rim: .8, color: '#ffffff' });
    const halfA = instanced(bg, bm, N, (i, set) => set(i, 0, 0, 0)), halfB = instanced(bg, bm, N, (i, set) => set(i, 0, 0, 0));
    const newA = instanced(bg, bm, N, (i, set) => set(i, 0, 0, 0, 0)), newB = instanced(bg, bm, N, (i, set) => set(i, 0, 0, 0, 0));
    const nph1 = instanced(new THREE.SphereGeometry(.055, 10, 8), bioMat({ color: '#3dff99', glow: .7, rim: 1 }), N, (i, set) => set(i, 0, 0, 0, 0)), nph2 = instanced(new THREE.SphereGeometry(.055, 10, 8), bioMat({ color: '#ffd166', glow: .7, rim: 1 }), N, (i, set) => set(i, 0, 0, 0, 0));
    for (let i = 0; i < N; i++) { const b = seq[i]; halfA.setColorAt(i, col(BASE[b])); halfB.setColorAt(i, col(BASE[PAIR[b]])); newA.setColorAt(i, col(BASE[PAIR[b]])); newB.setColorAt(i, col(BASE[b])); }
    [halfA, halfB, newA, newB].forEach(m => m.instanceColor.needsUpdate = true);
    helix.add(phos1, phos2, halfA, halfB, newA, newB, nph1, nph2);
    const tubeM1 = bioMat({ color: p.color, glow: .35, rim: 1, translucent: true, alphaMin: .7 }), tubeM2 = bioMat({ color: '#b9a8ff', glow: .35, rim: 1, translucent: true, alphaMin: .7 });
    const bb1 = new THREE.Mesh(new THREE.BufferGeometry(), tubeM1), bb2 = new THREE.Mesh(new THREE.BufferGeometry(), tubeM2); helix.add(bb1, bb2);
    const sprites = []; if (p.letters) for (let i = 0; i < N; i += 2) { const s = textSprite(seq[i] + '–' + PAIR[seq[i]], { height: .09, size: 22, font: 'mono', bg: 'rgba(0,0,0,.35)', border: 'rgba(0,0,0,0)' }); helix.add(s); sprites.push([i, s]); }
    const fork = glowSprite('#ffffff', .5, .0); helix.add(fork);
    const pA = [], pB = [], tmp = V3(); let lastSig = '', ang = 0; const Y0 = -L / 2;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(), up = V3(0, 1, 0);
    function rung(mesh, i, a, b, k) { if (k <= 0.001) { M.makeScale(0, 0, 0); mesh.setMatrixAt(i, M); return; } const d = tmp.copy(b).sub(a); const l = d.length() * k; Q.setFromUnitVectors(up, d.normalize()); S.set(1, l, 1); M.compose(a, Q, S); mesh.setMatrixAt(i, M); }
    const A = V3(), B = V3(), Am = V3(), Bm = V3();
    return {
      root, radius: Math.max(1.2, L / 2 + .2),
      parts: { backbone: bb1, base_pairs: halfA, major_groove: o => hp(o, R, 0, 0), fork: o => hp(o, fork.position.x, fork.position.y, fork.position.z), new_strand: o => hp(o, -.9, L * .3, 0), top: o => hp(o, 0, L / 2, 0), bottom: o => hp(o, 0, -L / 2, 0) },
      update(t, dt, s) {
        const op0 = s.unzip; helix.rotation.y += dt * s.spin * .35 * (1 - op0 * .8);
        const forkI = N * (1 - op0); // rungs above forkI are open
        pA.length = pB.length = 0;
        for (let i = 0; i < N; i++) {
          const op = smooth(0, 6, i - forkI);
          const y = Y0 + i * rise, a = i * twist + ang;
          A.set(Math.cos(a) * R, y, Math.sin(a) * R); B.set(Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R);
          // open: strands peel apart sideways and straighten
          const sp = op * (.5 + .9 * sat((i - forkI) / 12));
          A.x = lerp(A.x, -sp - .25, op * .9); A.z = lerp(A.z, 0, op * .8); B.x = lerp(B.x, sp + .25, op * .9); B.z = lerp(B.z, 0, op * .8);
          pA.push(A.clone()); pB.push(B.clone());
          phos1.userData.set(i, A.x, A.y, A.z); phos2.userData.set(i, B.x, B.y, B.z);
          Am.copy(A).lerp(B, .5); Bm.copy(Am);
          const gap = op * .4; const mA = A.clone().lerp(B, .5 - gap * .5), mB = B.clone().lerp(A, .5 - gap * .5);
          rung(halfA, i, A, mA, 1 - op * .45); rung(halfB, i, B, mB, 1 - op * .45);
          // replication: new strands beside each old one
          const cp = op > .5 ? smooth(0, 1, s.copy * (N + 8) - (N - i) * .9) : 0;
          const nA = A.clone().add(V3(.5, 0, 0)), nB = B.clone().add(V3(-.5, 0, 0));
          if (cp > 0) { rung(newA, i, nA, A.clone().lerp(nA, .45), cp); rung(newB, i, nB, B.clone().lerp(nB, .45), cp); nph1.userData.set(i, nA.x, nA.y, nA.z, cp); nph2.userData.set(i, nB.x, nB.y, nB.z, cp); }
          else { rung(newA, i, A, A, 0); rung(newB, i, B, B, 0); nph1.userData.set(i, 0, 0, 0, 0); nph2.userData.set(i, 0, 0, 0, 0); }
        }
        [phos1, phos2, halfA, halfB, newA, newB, nph1, nph2].forEach(m => m.instanceMatrix.needsUpdate = true);
        const sig = String(op0 * 300 | 0);
        if (sig !== lastSig) { lastSig = sig; bb1.geometry.dispose(); bb2.geometry.dispose(); bb1.geometry = tubeGeo(pA, .035, { seg: N * 2, rad: 6 }); bb2.geometry = tubeGeo(pB, .035, { seg: N * 2, rad: 6 }); }
        const fi = clamp(Math.floor(forkI), 0, N - 1); fork.position.set(0, Y0 + fi * rise, 0); fork.material.opacity = op0 > .02 && op0 < .98 ? .9 : 0;
        for (const [i, sp] of sprites) { sp.position.copy(pA[i]).lerp(pB[i], .5).add(V3(0, 0, .25)); sp.visible = s.unzip < .3; }
      }
    };
  }
});
alias('double_helix', 'dna'); alias('dna_replication', 'dna', { unzip: .6 }); alias('gene', 'dna');

/* ===================== CHROMOSOME ===================== */
defineActor('chromosome', {
  desc: 'A metaphase chromosome: two sister chromatids joined at the centromere, banded. condense 0→1 coils it from loose chromatin; split 0→1 pulls the chromatids apart. paired shows a homologous pair (one from each parent).',
  radius: 1.3,
  params: { condense: { t: 'num', def: 1, min: 0, max: 1 }, split: { t: 'num', def: 0, min: 0, max: 1 }, paired: { t: 'bool', def: false }, color: { t: 'color', def: '#ff4fd8' }, color2: { t: 'color', def: '#3fe0ff' }, centromere: { t: 'enum', def: 'metacentric', values: ['metacentric', 'submetacentric', 'acrocentric', 'telocentric'] } },
  parts: { chromatid: 'Sister chromatid: one of two identical copies made in S phase.', centromere: 'Centromere: the primary constriction holding the chromatids; kinetochores form here.', arm: 'Chromosome arm (p = short, q = long).', telomere: 'Telomere: the protective end of the chromosome.', homologue: 'Homologous chromosome: same genes, one from the mother and one from the father.' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), c = { metacentric: .5, submetacentric: .36, acrocentric: .14, telocentric: .02 }[p.centromere] ?? .5;
    const mk = (color, side) => { const H = 1.6, cy = H / 2 - c * H; const pts = [V3(side * .2, H / 2, 0), V3(side * .1, cy + .25, 0), V3(side * .05, cy, 0), V3(side * .1, cy - .25, 0), V3(side * .2, -H / 2, 0)]; const g = tubeGeo(pts, u => { const d = Math.abs(u - c); return .14 * (.45 + .55 * Math.pow(Math.min(1, d * 4), .5)) * (1 - Math.pow(Math.abs(2 * u - 1), 12) * .5); }, { seg: 48, rad: 14, tension: .4 }); return mesh(g, bioMat({ color, color2: '#ffffff', pattern: 'stripes', patScale: 7, patK: .45, glow: .4, rim: 1.1 })); };
    const one = (color, x) => { const g = new THREE.Group(), a = mk(color, -1), b = mk(color, 1); g.add(a, b); g.position.x = x; root.add(g); return { g, a, b }; };
    const X1 = one(p.color, p.paired ? -.55 : 0); const X2 = p.paired ? one(p.color2, .55) : null;
    const loose = mesh(tubeGeo(Array.from({ length: 60 }, () => inSphere(r, .8)), .02, { seg: 300, rad: 5 }), bioMat({ color: p.color, glow: .5 })); root.add(loose);
    const cen = glowSprite('#ffffff', .25, .6); cen.position.y = .8 - c * 1.6; X1.g.add(cen);
    return {
      root, radius: p.paired ? 1.4 : 1.1,
      parts: { chromatid: X1.a, centromere: o => o.set(X1.g.position.x, .8 - c * 1.6, 0), arm: o => o.set(X1.g.position.x - .2, .6, 0), telomere: o => o.set(X1.g.position.x - .2, .8, 0), homologue: X2 ? X2.g : X1.g },
      update(t, dt, s) {
        const k = ease(s.condense); for (const X of [X1, X2]) { if (!X) continue; X.g.scale.setScalar(Math.max(.01, k)); X.a.position.x = -s.split * .6; X.b.position.x = s.split * .6; X.a.rotation.z = -s.split * .3; X.b.rotation.z = s.split * .3; }
        loose.visible = k < .98; loose.scale.setScalar(1 - k * .9); loose.rotation.y = t * .1; root.rotation.y = Math.sin(t * .3) * .25;
      }
    };
  }
});
alias('chromosomes', 'chromosome'); alias('homologous_pair', 'chromosome', { paired: true }); alias('chromatid', 'chromosome');

/* ===================== RNA / ribosome / translation ===================== */
defineActor('rna', {
  desc: 'A single-stranded mRNA with codons (A U G C bases). read 0→1 runs a ribosome along it building a chain of amino acid beads (translation). show_ribosome toggles the ribosome.',
  radius: 2,
  params: { seq: { t: 'text', def: 'AUGGCCUUUGGAUAA' }, read: { t: 'num', def: 0, min: 0, max: 1 }, show_ribosome: { t: 'bool', def: true }, letters: { t: 'bool', def: true } },
  parts: { mrna: 'Messenger RNA: a copy of a gene read in triplets called codons, from 5′ to 3′.', codon: 'Codon: three bases coding for one amino acid. AUG is the start codon (methionine); UAA, UAG, UGA stop.', ribosome: 'Ribosome: the large and small subunits clamp the mRNA and join amino acids by peptide bonds.', polypeptide: 'Polypeptide: the growing chain of amino acids that folds into a protein.', trna: 'tRNA: an adapter carrying an amino acid, matching its anticodon to the codon.' },
  build(p, ctx) {
    const seq = (p.seq || 'AUGGCCUUUGGAUAA').toUpperCase().replace(/T/g, 'U').replace(/[^AUGC]/g, ''), n = seq.length, step = .18, L = n * step, root = new THREE.Group();
    const strand = mesh(tubeGeo(Array.from({ length: 20 }, (_, i) => V3(-L / 2 + i / 19 * L, Math.sin(i * .8) * .04, 0)), .03, { seg: 80, rad: 6 }), bioMat({ color: '#ff9a3c', glow: .5, rim: 1 })); root.add(strand);
    const bases = new THREE.Group(); root.add(bases);
    for (let i = 0; i < n; i++) { const b = mesh(new THREE.CylinderGeometry(.03, .03, .26, 8), bioMat({ color: BASE[seq[i]], glow: .5 }), -L / 2 + (i + .5) * step, .14, 0); bases.add(b); if (p.letters) { const s = textSprite(seq[i], { height: .12, size: 24, font: 'mono', bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)' }); s.position.set(b.position.x, .38, 0); bases.add(s); } }
    const ribo = new THREE.Group(); root.add(ribo);
    const big = mesh(blobGeo(.42, 4, .12, 2, 3, 1.2, .8, 1), bioMat({ color: '#4f7bff', glow: .3, rim: 1.2, translucent: true, alphaMin: .5 }), 0, .45, 0), small = mesh(blobGeo(.3, 4, .12, 2, 6, 1.2, .6, 1), bioMat({ color: '#3fe0ff', glow: .3, rim: 1.2, translucent: true, alphaMin: .5 }), 0, -.15, 0); ribo.add(big, small);
    const chain = new THREE.Group(); root.add(chain); const AA = ['#ff6fa5', '#ffd166', '#3dff99', '#b45cff', '#7cc8ff', '#ff9a3c'];
    const beads = Array.from({ length: Math.floor(n / 3) }, (_, i) => { const m = mesh(new THREE.SphereGeometry(.09, 14, 10), bioMat({ color: AA[i % AA.length], glow: .5, rim: 1 })); chain.add(m); return m; });
    const trna = mesh(new THREE.ConeGeometry(.08, .35, 8), bioMat({ color: '#9bffd8', glow: .6 })); root.add(trna);
    return {
      root, radius: Math.max(1.4, L / 2 + .3), parts: { mrna: strand, codon: o => o.set(-L / 2 + step * 1.5, .2, 0), ribosome: ribo, polypeptide: chain, trna },
      update(t, dt, s) {
        ribo.visible = p.show_ribosome; const x = -L / 2 + s.read * (L - step * 3) + step * 1.5; ribo.position.x = x;
        const made = Math.floor(s.read * beads.length + .001);
        beads.forEach((b, i) => { b.visible = i < made; const k = made - i; b.position.set(x - .1 - Math.sin(k * .9) * .15 - k * .02, .85 + k * .17, Math.cos(k * .9) * .15); });
        trna.position.set(x + .05, .55 + Math.sin(t * 3) * .05, .2); trna.visible = s.read > 0 && s.read < 1 && p.show_ribosome;
      }
    };
  }
});
alias('mrna', 'rna'); alias('translation', 'rna'); alias('ribosome', 'rna', { seq: 'AUGGCC', read: .3 });

/* ===================== protein / enzyme / ATP / molecule ===================== */
defineActor('protein', {
  desc: 'A folded protein shown as a chain of amino-acid beads; fold 0→1 folds it from a straight chain into a compact globule (primary → tertiary structure).',
  radius: 1.2,
  params: { fold: { t: 'num', def: 1, min: 0, max: 1 }, count: { t: 'num', def: 40, min: 8, max: 120 }, color: { t: 'color', def: '#ff6fa5' }, helix: { t: 'bool', def: true } },
  parts: { chain: 'Polypeptide chain: amino acids joined by peptide bonds (primary structure).', helix: 'Alpha helix: a coil held by hydrogen bonds (secondary structure).', globule: 'Tertiary structure: the whole chain folded into a 3D shape that gives the protein its function.' },
  build(p, ctx) {
    const r = ctx.rng, n = Math.round(p.count), root = new THREE.Group(), straight = [], folded = [];
    for (let i = 0; i < n; i++) straight.push(V3(-1.6 + i / (n - 1) * 3.2, 0, 0));
    let cur = V3(); for (let i = 0; i < n; i++) { if (p.helix && i > 6 && i < 20) { const a = (i - 6) * 1.7; folded.push(V3(Math.cos(a) * .18 - .2, (i - 13) * .05, Math.sin(a) * .18)); } else { cur = i === 0 ? inSphere(r, .4) : folded[i - 1].clone().add(onSphere(r, .16)); if (cur.length() > .6) cur.setLength(.6); folded.push(cur.clone()); } }
    const AA = ['#ff6fa5', '#ffd166', '#3dff99', '#b45cff', '#7cc8ff', '#ff9a3c'];
    const beads = instanced(new THREE.SphereGeometry(.07, 12, 8), bioMat({ color: '#ffffff', glow: .45, rim: 1 }), n, (i, set) => set(i, 0, 0, 0)); for (let i = 0; i < n; i++) beads.setColorAt(i, col(AA[(i * 7) % AA.length])); beads.instanceColor.needsUpdate = true; root.add(beads);
    const link = new THREE.Mesh(new THREE.BufferGeometry(), bioMat({ color: p.color, glow: .4, rim: .6 })); root.add(link); let last = -1; const pts = Array.from({ length: n }, () => V3());
    return {
      root, radius: lerp(1.2, 1.7, 1 - p.fold), parts: { chain: link, helix: o => o.set(-.2, 0, 0), globule: beads },
      update(t, dt, s) {
        const f = s.fold; for (let i = 0; i < n; i++) { const k = ease(sat(f * 1.4 - (i / n) * .4)); pts[i].copy(straight[i]).lerp(folded[i], k); beads.userData.set(i, pts[i].x, pts[i].y, pts[i].z); } beads.instanceMatrix.needsUpdate = true;
        if (Math.abs(f - last) > .003) { last = f; link.geometry.dispose(); link.geometry = tubeGeo(pts, .025, { seg: n * 3, rad: 5 }); }
        root.rotation.y = t * .15;
      }
    };
  }
});
alias('polypeptide', 'protein'); alias('antibody', 'protein', { count: 60 });

defineActor('enzyme', {
  desc: 'An enzyme with an active site and its substrate (lock and key / induced fit). bind 0→1 docks the substrate, react 0→1 splits it into two products that drift away.',
  radius: 1.3,
  params: { bind: { t: 'num', def: 0, min: 0, max: 1 }, react: { t: 'num', def: 0, min: 0, max: 1 }, color: { t: 'color', def: '#4f7bff' }, substrate: { t: 'color', def: '#ffd166' }, inhibitor: { t: 'bool', def: false } },
  parts: { enzyme: 'Enzyme: a protein catalyst that lowers activation energy and is not used up.', active_site: 'Active site: the pocket whose shape fits the substrate.', substrate: 'Substrate: the molecule the enzyme acts on.', products: 'Products released after the reaction.', inhibitor: 'Competitive inhibitor: resembles the substrate and blocks the active site (e.g. malonate for succinic dehydrogenase).' },
  build(p, ctx) {
    const root = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(1, 64, 48, .55, TAU - 1.1), bioMat({ color: p.color, color2: '#9fd8ff', glow: .2, rim: 1.2, pattern: 'noise', patK: .4, wobble: .05, back: .8 })); body.rotation.y = -Math.PI / 2 - 0; root.add(body);
    const sub = new THREE.Group(); root.add(sub);
    const sa = mesh(new THREE.SphereGeometry(.26, 24, 16), bioMat({ color: p.inhibitor ? '#ff4a4a' : p.substrate, glow: .5, rim: 1 })), sb = mesh(new THREE.SphereGeometry(.26, 24, 16), bioMat({ color: p.inhibitor ? '#ff4a4a' : '#ff9a3c', glow: .5, rim: 1 })); sa.position.y = .22; sb.position.y = -.22; sub.add(sa, sb);
    const site = V3(.62, 0, 0);
    return {
      root, radius: 1.4, parts: { enzyme: body, active_site: o => o.copy(site), substrate: sub, products: o => o.set(2, 0, 0), inhibitor: sub },
      update(t, dt, s) {
        const b = ease(s.bind), rx = p.inhibitor ? 0 : ease(s.react);
        sub.position.set(lerp(2.4, .65, b), lerp(.6, 0, b) + Math.sin(t * 1.5) * .05 * (1 - b), 0);
        sa.position.set(rx * 1.2, .22 + rx * .9, rx * .3); sb.position.set(rx * 1.4, -.22 - rx * .8, -rx * .3);
        body.scale.set(1, 1 - b * .06 * (1 - rx), 1); body.material.uniforms.uGlow.value = .2 + b * (1 - rx) * .5;
      }
    };
  }
});
alias('active_site', 'enzyme'); alias('lock_and_key', 'enzyme');

defineActor('atp', {
  desc: 'An ATP molecule: adenine, ribose and three phosphate groups. split 0→1 snaps off the last phosphate with a flash of energy (ATP → ADP + Pi).',
  radius: 1.1,
  params: { split: { t: 'num', def: 0, min: 0, max: 1 }, labels: { t: 'bool', def: true } },
  parts: { adenine: 'Adenine: a nitrogen base.', ribose: 'Ribose: a 5-carbon sugar.', phosphates: 'Three phosphate groups; the bonds between them are high-energy bonds.', last_phosphate: 'The terminal phosphate, released as Pi to give energy.' },
  build(p, ctx) {
    const root = new THREE.Group(); const ad = mesh(new THREE.CylinderGeometry(.3, .3, .12, 6), bioMat({ color: '#4f7bff', glow: .4, rim: 1 }), -.9, 0, 0); ad.rotation.x = Math.PI / 2; root.add(ad);
    const rib = mesh(new THREE.CylinderGeometry(.24, .24, .12, 5), bioMat({ color: '#3dff99', glow: .4, rim: 1 }), -.35, 0, 0); rib.rotation.x = Math.PI / 2; root.add(rib);
    const ph = [0, 1, 2].map(i => { const m = mesh(new THREE.SphereGeometry(.17, 20, 14), bioMat({ color: '#ffd166', glow: .5, rim: 1 }), .15 + i * .38, 0, 0); root.add(m); return m; });
    const bond = mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 8), bioMat({ color: '#fff1d0', glow: .3 }), -.2, 0, 0); bond.rotation.z = Math.PI / 2; root.add(bond);
    if (p.labels) [['Adenine', -.9], ['Ribose', -.35], ['P  P  P', .53]].forEach(([t, x]) => { const s = textSprite(t, { height: .14, size: 24, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)' }); s.position.set(x, -.42, 0); root.add(s); });
    let flashed = false;
    return {
      root, radius: 1.2, parts: { adenine: ad, ribose: rib, phosphates: ph[1], last_phosphate: ph[2] },
      update(t, dt, s) {
        const k = ease(s.split); ph[2].position.set(.91 + k * .9, k * .5, 0); ph[2].material.uniforms.uGlow.value = .5 + Math.sin(k * Math.PI) * 2;
        if (s.split > .3 && !flashed) { flashed = true; const v = ph[2].getWorldPosition(V3()); ctx.P.burst(v, '#ffe45e', 30, .9, .08, 1); ctx.sfx('zap', .6); } if (s.split < .1) flashed = false;
        root.rotation.x = Math.sin(t * .4) * .3;
      }
    };
  }
});
alias('adp', 'atp', { split: 1 });

const MOLS = {
  water: { atoms: [['O', 0, 0, 0], ['H', .45, .33, 0], ['H', -.45, .33, 0]], bonds: [[0, 1], [0, 2]] },
  co2: { atoms: [['C', 0, 0, 0], ['O', .62, 0, 0], ['O', -.62, 0, 0]], bonds: [[0, 1], [0, 2]] },
  o2: { atoms: [['O', -.3, 0, 0], ['O', .3, 0, 0]], bonds: [[0, 1]] },
  glucose: { ring: 6, atoms: [], bonds: [] },
  amino_acid: { atoms: [['C', 0, 0, 0], ['N', -.6, .2, 0], ['C', .6, .2, 0], ['O', 1, .55, 0], ['O', .9, -.2, 0], ['H', 0, -.55, 0], ['R', 0, .6, .35]], bonds: [[0, 1], [0, 2], [2, 3], [2, 4], [0, 5], [0, 6]] }
};
const ATOM = { O: ['#ff4a4a', .24], H: ['#f5f2ea', .15], C: ['#5b6573', .22], N: ['#4f7bff', .22], R: ['#3dff99', .26], P: ['#ffb52e', .26] };
defineActor('molecule', {
  desc: 'A small ball-and-stick molecule: water, co2, o2, glucose (ring), amino_acid. Good for reactants and products.',
  radius: .9,
  params: { kind: { t: 'enum', def: 'water', values: Object.keys(MOLS) }, label: { t: 'text', def: '' } },
  parts: { atoms: 'atoms (red O, white H, grey C, blue N)', bonds: 'covalent bonds' },
  build(p) {
    const root = new THREE.Group(), atoms = new THREE.Group(), bonds = new THREE.Group(); root.add(atoms, bonds); const M = MOLS[p.kind];
    let A = M.atoms.slice(), Bn = M.bonds.slice();
    if (M.ring) { A = []; Bn = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; A.push([i === 5 ? 'O' : 'C', Math.cos(a) * .5, Math.sin(a) * .5, 0]); Bn.push([i, (i + 1) % 6]); } for (let i = 0; i < 5; i++) { const a = i / 6 * TAU; A.push(['O', Math.cos(a) * .9, Math.sin(a) * .9, (i % 2 ? .25 : -.25)]); Bn.push([i, 6 + i]); } }
    const P = A.map(([e, x, y, z]) => { const [c, rr] = ATOM[e] || ATOM.C; atoms.add(mesh(new THREE.SphereGeometry(rr, 24, 16), bioMat({ color: c, glow: .25, rim: 1, spec: .6 }), x, y, z)); return V3(x, y, z); });
    for (const [i, j] of Bn) { const a = P[i], b = P[j], d = b.clone().sub(a); const m = mesh(new THREE.CylinderGeometry(.05, .05, d.length(), 8), bioMat({ color: '#e8eef5', glow: .1 })); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); bonds.add(m); }
    if (p.label) { const s = textSprite(p.label, { height: .18, size: 26, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)' }); s.position.y = -.85; root.add(s); }
    return { root, radius: M.ring ? 1.1 : .8, parts: { atoms, bonds }, update(t) { root.rotation.y = t * .3; root.rotation.x = Math.sin(t * .2) * .3; } };
  }
});
alias('water', 'molecule', { kind: 'water' }); alias('co2', 'molecule', { kind: 'co2' }); alias('carbon_dioxide', 'molecule', { kind: 'co2' }); alias('oxygen', 'molecule', { kind: 'o2' }); alias('o2', 'molecule', { kind: 'o2' }); alias('glucose', 'molecule', { kind: 'glucose' }); alias('amino_acid', 'molecule', { kind: 'amino_acid' });
