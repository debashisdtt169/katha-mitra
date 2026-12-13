/* History and lab actors: person, microscope, book, labware, globe, ship, building, scroll, document. */
import { THREE, V3, clamp, lerp, sat, smooth, ease, col, hexOf, bioMat, glowSprite, tubeGeo, blobGeo, curveOf, latheGeo, mesh, group, instanced, onSphere, inSphere, textSprite, textPanel, vnoise3, fbm3, TAU } from '../kit.js';
import { defineActor, alias } from '../registry.js';
import { faceCam } from './util.js';

/* ===================== PERSON ===================== */
defineActor('person', {
  desc: 'A scientist or historical figure shown as an elegant glowing bust (no likeness) on a plinth with a name plate: name, years, role. outfit: coat | robe | modern | monk. Use for Hooke, Mendel, Darwin, Watson & Crick, Rosalind Franklin, Harvey, etc.',
  radius: 1.2,
  params: { name: { t: 'text', def: 'Scientist' }, years: { t: 'text', def: '' }, role: { t: 'text', def: '' }, color: { t: 'color', def: 'gold' }, outfit: { t: 'enum', def: 'coat', values: ['coat', 'robe', 'modern', 'monk'] }, hair: { t: 'enum', def: 'short', values: ['short', 'long', 'wig', 'bald', 'bun'] }, beard: { t: 'bool', def: false } },
  parts: { head: 'head', bust: 'shoulders', plate: 'name plate' },
  build(p, ctx) {
    const root = new THREE.Group(), C = p.color;
    const skin = bioMat({ color: '#f1d7b8', color2: col(C).getStyle(), glow: .3, rim: 1.4, rimColor: C, spec: .4 });
    const cloth = bioMat({ color: { coat: '#2a3550', robe: '#5a2a3a', modern: '#3a4a5a', monk: '#5a4630' }[p.outfit], glow: .06, rim: 1.2, rimColor: C, pattern: 'folds', patScale: 3, patK: .3, color2: '#10141c' });
    const bust = mesh(latheGeo([[0, -.55], [.62, -.55], [.66, -.3], [.55, -.05], [.22, .12], [.12, .2], [0, .22]], 40), cloth, 0, -.1, 0); bust.scale.z = .55; root.add(bust);
    const neck = mesh(new THREE.CylinderGeometry(.09, .1, .22, 16), skin, 0, .2, 0); root.add(neck);
    const head = mesh(blobGeo(.24, 4, .03, 2, 2, .86, 1.08, .95), skin, 0, .48, 0); root.add(head);
    const nose = mesh(new THREE.ConeGeometry(.035, .1, 8), skin, 0, .47, .23); nose.rotation.x = Math.PI / 2; root.add(nose);
    const hm = bioMat({ color: { short: '#3a2a20', long: '#4a3020', wig: '#e8e2d6', bald: '#3a2a20', bun: '#2a2018' }[p.hair], glow: .05, rim: 1.2, rimColor: C, pattern: 'stripes', patScale: 20, patK: .3 });
    if (p.hair !== 'bald') { const hair = mesh(new THREE.SphereGeometry(.26, 32, 16, 0, TAU, 0, p.hair === 'wig' ? 1.35 : 1.1), hm, 0, .52, -.05); hair.rotation.x = -.35; hair.scale.set(.9, 1.05, 1); root.add(hair); if (p.hair === 'long' || p.hair === 'wig') { const back = mesh(blobGeo(.22, 3, .1, 2, 3, 1.15, 1.25, .6), hm, 0, .36, -.16); root.add(back); } if (p.hair === 'bun') root.add(mesh(new THREE.SphereGeometry(.1, 16, 12), hm, 0, .56, -.24)); }
    if (p.beard) { const b = mesh(new THREE.SphereGeometry(.2, 24, 12, 0, TAU, Math.PI * .5, Math.PI * .5), hm, 0, .42, .05); b.scale.set(.85, 1, .9); root.add(b); }
    if (p.outfit === 'coat') { const col2 = mesh(new THREE.TorusGeometry(.17, .04, 8, 24), bioMat({ color: '#f5f2ea', glow: .2, rim: .8 }), 0, .1, 0); col2.rotation.x = Math.PI / 2; root.add(col2); }
    if (p.outfit === 'monk') { const hood = mesh(new THREE.TorusGeometry(.22, .07, 10, 28), cloth, 0, .14, -.02); hood.rotation.x = Math.PI / 2; root.add(hood); }
    const plinth = mesh(new THREE.CylinderGeometry(.55, .62, .25, 40), bioMat({ color: '#1a2030', glow: .05, rim: 1.2, rimColor: C }), 0, -.78, 0); root.add(plinth);
    const halo = glowSprite(C, 2.4, .18); halo.position.set(0, .2, -.4); root.add(halo);
    const bl = [{ text: p.name, size: 40, weight: 500, font: 'display', color: '#fffaf0', align: 'center' }]; if (p.years) bl.push({ text: p.years, size: 18, font: 'mono', color: hexOf(C), align: 'center', gap: 2 }); if (p.role) bl.push({ text: p.role, size: 18, color: '#cfe0ee', align: 'center', gap: 4 });
    const plate = textPanel(bl, { width: 440, height: p.role ? .66 : .5, pad: 16, bg: 'rgba(6,10,18,.7)', border: 'rgba(255,220,150,.35)' }); plate.position.set(0, -1.16, .72); plate.material.depthTest = false; plate.renderOrder = 60; root.add(plate);
    const card = new THREE.Group(); root.add(card); card.add(plate);
    return { root, radius: 1.25, parts: { head, bust, plate }, update(t, dt) { head.rotation.y = Math.sin(t * .35) * .18; head.rotation.x = Math.sin(t * .27) * .04; halo.material.opacity = .15 + .05 * Math.sin(t); faceCam(card, ctx.camera, dt, 3); } };
  }
});
alias('scientist', 'person'); alias('portrait', 'person'); alias('bust', 'person'); alias('historical_figure', 'person');

/* ===================== MICROSCOPE ===================== */
defineActor('microscope', {
  desc: 'A microscope. style: hooke (17th-century brass compound microscope with oil lamp), leeuwenhoek (tiny single-lens plate), modern (light microscope with stage and lamp). glow lights the lamp.',
  radius: 1.4,
  params: { style: { t: 'enum', def: 'hooke', values: ['hooke', 'leeuwenhoek', 'modern'] }, glow: { t: 'num', def: 1, min: 0, max: 2 } },
  parts: { eyepiece: 'Eyepiece (ocular lens).', tube: 'Body tube.', objective: 'Objective lens: magnifies the specimen.', stage: 'Stage where the specimen sits.', lamp: 'Light source.', specimen: 'The specimen (for Hooke: a thin slice of cork).' },
  build(p, ctx) {
    const root = new THREE.Group(), brass = bioMat({ color: '#d4a24a', color2: '#7a5220', pattern: 'noise', patK: .3, glow: .08, rim: 1, spec: .9 }), dark = bioMat({ color: '#2a2018', glow: .04, rim: .8 }), parts = {};
    if (p.style === 'leeuwenhoek') {
      const plate = mesh(new THREE.BoxGeometry(.5, 1.2, .04), brass); root.add(plate); const lens = mesh(new THREE.SphereGeometry(.05, 16, 12), bioMat({ color: '#e8f8ff', glow: .8, translucent: true }), 0, .35, .03); root.add(lens);
      const pin = mesh(new THREE.CylinderGeometry(.015, .015, .6, 8), brass, 0, .1, .2); root.add(pin); const spec = glowSprite('#9bffd8', .15, .9); spec.position.set(0, .35, .2); root.add(spec);
      Object.assign(parts, { eyepiece: lens, objective: lens, tube: plate, stage: pin, lamp: spec, specimen: spec });
    } else {
      const modern = p.style === 'modern';
      const base = mesh(modern ? new THREE.BoxGeometry(.9, .12, .7) : new THREE.CylinderGeometry(.55, .6, .12, 40), modern ? bioMat({ color: '#e8eef5', glow: .1, rim: .8 }) : dark, 0, -1.1, 0); root.add(base);
      const pillar = mesh(new THREE.CylinderGeometry(.05, .06, 1.1, 12), brass, modern ? -.3 : -.35, -.5, 0); root.add(pillar);
      const tube = mesh(latheGeo([[.0, -.5], [.1, -.5], [.15, -.3], [.18, .1], [.16, .4], [.12, .55], [0, .55]], 32), modern ? bioMat({ color: '#e8eef5', glow: .1, rim: .9 }) : bioMat({ color: '#6a2a1a', color2: '#d4a24a', pattern: 'stripes', patScale: 6, patK: .5, glow: .06, rim: 1 }), 0, .1, 0); tube.rotation.z = modern ? .3 : .15; root.add(tube);
      const eye = mesh(new THREE.CylinderGeometry(.07, .09, .18, 20), brass, -.1, .7, 0); root.add(eye);
      const obj = mesh(new THREE.CylinderGeometry(.04, .07, .18, 16), brass, .08, -.45, 0); root.add(obj);
      const stage = mesh(new THREE.CylinderGeometry(.3, .3, .04, 32), brass, .1, -.7, 0); if (modern) stage.geometry = new THREE.BoxGeometry(.6, .04, .5); root.add(stage);
      const spec = mesh(new THREE.CylinderGeometry(.06, .06, .02, 16), bioMat({ color: '#e2c08a', glow: .5, pattern: 'cells', patScale: 40, patK: .6, color2: '#7a5230' }), .1, -.67, 0); root.add(spec);
      const lamp = new THREE.Group(); lamp.position.set(modern ? .1 : .65, modern ? -.95 : -.65, 0); root.add(lamp);
      if (!modern) { lamp.add(mesh(latheGeo([[0, -.3], [.14, -.28], [.16, -.1], [.08, .05], [.03, .1], [0, .1]], 24), bioMat({ color: '#bff8ff', translucent: true, alphaMin: .3, rim: 1.2 }))); lamp.add(mesh(new THREE.CylinderGeometry(.18, .2, .1, 24), brass, 0, -.33, 0)); }
      const flame = glowSprite('#ffb52e', .7, .9); flame.position.y = modern ? 0 : .12; lamp.add(flame); const beam = glowSprite('#fff1d0', .4, .6); beam.position.set(.1, -.67, 0); root.add(beam);
      parts.lampLight = flame; parts.beam = beam;
      Object.assign(parts, { eyepiece: eye, tube, objective: obj, stage, lamp, specimen: spec });
    }
    const flame = parts.lampLight, beam = parts.beam; delete parts.lampLight; delete parts.beam;
    return { root, radius: 1.3, parts, update(t, dt, s) { if (flame) { flame.material.opacity = (.7 + .2 * Math.sin(t * 9) * Math.sin(t * 5.3)) * s.glow; flame.scale.setScalar(.7 * (1 + .08 * Math.sin(t * 11))); } if (beam) beam.material.opacity = .5 * s.glow; } };
  }
});
alias('hooke_microscope', 'microscope', { style: 'hooke' }); alias('light_microscope', 'microscope', { style: 'modern' }); alias('lens', 'microscope', { style: 'leeuwenhoek' });

/* ===================== BOOK / document ===================== */
defineActor('book', {
  desc: 'An old open book or manuscript with a title and a line of handwriting-style text on its pages (Micrographia 1665, Origin of Species 1859, Mendel’s paper 1866). open 0→1 opens it.',
  radius: 1.3,
  params: { title: { t: 'text', def: 'Micrographia' }, text: { t: 'text', def: '' }, year: { t: 'text', def: '' }, open: { t: 'num', def: 1, min: 0, max: 1 }, color: { t: 'color', def: '#7a2a20' } },
  parts: { left_page: 'left page', right_page: 'right page', cover: 'cover' },
  build(p, ctx) {
    const root = new THREE.Group(), W = 1, H = 1.36;
    const cover = bioMat({ color: p.color, color2: '#2a0a08', pattern: 'noise', patK: .4, glow: .05, rim: .9 });
    const paper = new THREE.MeshBasicMaterial({ color: 0xf1e3c4 });
    const mkPage = (blocks) => { const c = document.createElement('canvas'); c.width = 512; c.height = 700; const g = c.getContext('2d'); g.fillStyle = '#efe0bd'; g.fillRect(0, 0, 512, 700); const gr = g.createRadialGradient(256, 350, 100, 256, 350, 480); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,50,10,.35)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 700); g.fillStyle = '#3a2410'; g.textAlign = 'center'; let y = 120; for (const b of blocks) { g.font = b.f; const words = b.t.split(' '); let line = ''; for (const w of words) { if (g.measureText(line + ' ' + w).width > 400 && line) { g.fillText(line, 256, y); y += b.lh; line = w; } else line = line ? line + ' ' + w : w; } if (line) { g.fillText(line, 256, y); y += b.lh; } y += b.gap || 0; } const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }); };
    const leftM = mkPage([{ t: p.title, f: 'italic 600 54px "Newsreader", Georgia, serif', lh: 62, gap: 20 }, { t: p.year, f: '500 30px "Newsreader", Georgia, serif', lh: 40 }]);
    const rightM = mkPage([{ t: p.text || '· · ·', f: 'italic 32px "Newsreader", Georgia, serif', lh: 44 }]);
    const pivotL = new THREE.Group(), pivotR = new THREE.Group(); root.add(pivotL, pivotR);
    const pl = mesh(new THREE.PlaneGeometry(W, H), leftM, -W / 2, 0, .01); pivotL.add(pl); const cl = mesh(new THREE.BoxGeometry(W * 1.04, H * 1.04, .04), cover, -W / 2, 0, -.02); pivotL.add(cl);
    const pr = mesh(new THREE.PlaneGeometry(W, H), rightM, W / 2, 0, .01); pivotR.add(pr); const cr = mesh(new THREE.BoxGeometry(W * 1.04, H * 1.04, .04), cover, W / 2, 0, -.02); pivotR.add(cr);
    const spine = mesh(new THREE.CylinderGeometry(.04, .04, H * 1.04, 12), cover); root.add(spine);
    root.rotation.x = -.35;
    return { root, radius: 1.3, parts: { left_page: pl, right_page: pr, cover: cl }, update(t, dt, s) { const o = ease(s.open); pivotL.rotation.y = lerp(Math.PI * .98, .12, o); pivotR.rotation.y = lerp(0, -.12, o); } };
  }
});
alias('manuscript', 'book'); alias('paper', 'book'); alias('journal', 'book'); alias('document', 'book');

/* ===================== LABWARE ===================== */
defineActor('flask', {
  desc: 'Laboratory glassware with liquid. kind: flask (conical), beaker, swan_neck (Pasteur’s S-neck flask), test_tube, petri (dish with colonies), jar (Miller–Urey style sphere). level 0..1 fill, liquid colour, bubbles rate, boil.',
  radius: 1,
  params: { kind: { t: 'enum', def: 'flask', values: ['flask', 'beaker', 'swan_neck', 'test_tube', 'petri', 'jar'] }, level: { t: 'num', def: .5, min: 0, max: 1 }, liquid: { t: 'color', def: '#3fe0ff' }, bubbles: { t: 'num', def: 0, min: 0, max: 3 }, colonies: { t: 'num', def: 0, min: 0, max: 1, desc: 'growth in a petri dish or cloudiness of broth' }, label: { t: 'text', def: '' } },
  parts: { glass: 'glass vessel', liquid: 'liquid / broth', neck: 'neck', colonies: 'microbial growth' },
  build(p, ctx) {
    const r = ctx.rng, root = new THREE.Group(), k = p.kind, glassM = bioMat({ color: '#cfefff', translucent: true, alphaMin: .04, opacity: .9, rim: 1.4, rimPow: 3, glow: .02, spec: 1 });
    const liqM = bioMat({ color: p.liquid, translucent: true, alphaMin: .55, opacity: .85, rim: .6, glow: .35 });
    const prof = { flask: [[0, -.8], [.62, -.8], [.66, -.74], [.2, .2], [.16, .3], [.16, .8], [.19, .85]], beaker: [[0, -.75], [.55, -.75], [.56, -.7], [.56, .7], [.62, .78]], test_tube: [[0, -.9], [.08, -.88], [.17, -.75], [.17, .9], [.2, .93]], jar: [[0, -.75], [.45, -.62], [.7, -.1], [.6, .4], [.2, .65], [.14, .7], [.14, .95]], swan_neck: [[0, -.75], [.45, -.62], [.7, -.1], [.6, .35], [.18, .55], [.14, .6]] }[k];
    let liquid = null, neck = null, colonies = null, glass;
    if (k === 'petri') {
      glass = group(mesh(new THREE.CylinderGeometry(.9, .9, .14, 48, 1, true), glassM), mesh(new THREE.CircleGeometry(.9, 48), glassM)); glass.children[1].rotation.x = -Math.PI / 2; glass.children[1].position.y = -.07; root.add(glass);
      liquid = mesh(new THREE.CylinderGeometry(.88, .88, .06, 48), bioMat({ color: '#ffe08a', translucent: true, alphaMin: .7, glow: .2 }), 0, -.04, 0); root.add(liquid);
      colonies = instanced(new THREE.SphereGeometry(.05, 10, 6), bioMat({ color: p.liquid, glow: .6, rim: .6 }), 60, (i, set) => { const a = r() * TAU, d = Math.sqrt(r()) * .78; set(i, Math.cos(a) * d, 0, Math.sin(a) * d, .5 + r(), 0, 0, 0, .35); }); root.add(colonies);
    } else {
      glass = mesh(latheGeo(prof, 48), glassM); root.add(glass);
      const lp = prof.filter(q => q[1] < 1).map(q => [q[0] * .94, q[1]]); const lg = latheGeo(lp, 40); liquid = mesh(lg, liqM); root.add(liquid);
      if (k === 'swan_neck') { neck = mesh(tubeGeo(curveOf([[.1, .58, 0], [.35, .9, 0], [.75, .7, 0], [.95, .25, 0], [1.2, .2, 0], [1.45, .55, 0]]), .07, { seg: 60, rad: 12 }), glassM); root.add(neck); }
      if (k === 'flask' || k === 'test_tube') neck = glass;
    }
    if (p.label) { const s = textSprite(p.label, { height: .16, size: 24, bg: 'rgba(240,230,200,.85)', color: '#2a1a08', border: 'rgba(0,0,0,0)' }); s.position.set(0, -.25, .7); root.add(s); }
    let acc = 0; const yBot = prof ? prof[0][1] : 0, yTop = prof ? Math.max(...prof.map(q => q[1])) : 0;
    return {
      root, radius: k === 'swan_neck' ? 1.2 : 1, parts: { glass, liquid, neck: neck || glass, colonies: colonies || liquid },
      update(t, dt, s) {
        if (k === 'petri') { colonies.scale.setScalar(Math.max(.001, s.colonies)); return; }
        const cut = lerp(yBot, yTop * .95, s.level); liqM.uniforms.uCut.value.set(0, 1, 0, cut); liquid.visible = s.level > .01;
        liqM.uniforms.uGlow.value = .35 + s.colonies * .3; liqM.uniforms.uAlphaMin.value = .55 + s.colonies * .4;
        acc += dt * s.bubbles * 10; while (acc > 1) { acc--; const v = root.localToWorld(V3((Math.random() - .5) * .4, yBot + .1, (Math.random() - .5) * .4)); const top = root.localToWorld(V3(0, cut, 0)); ctx.P.spawn(v.x, v.y, v.z, 0, (top.y - v.y) / 1.2, 0, 1.2, .04, .05, '#e8fbff', .8, 0, 0); }
      }
    };
  }
});
alias('beaker', 'flask', { kind: 'beaker' }); alias('test_tube', 'flask', { kind: 'test_tube' }); alias('petri_dish', 'flask', { kind: 'petri' }); alias('swan_neck_flask', 'flask', { kind: 'swan_neck' }); alias('labware', 'flask'); alias('glassware', 'flask');

/* ===================== GLOBE ===================== */
defineActor('globe', {
  desc: 'The Earth as a glowing globe with procedural continents and an atmosphere, plus labelled pins at lat/lon: pins [{"lat":15,"lon":-90,"label":"Galápagos"}]. focus n turns pin n toward the camera; route draws a glowing arc through the pins in order (voyages).',
  radius: 1.4,
  params: { pins: { t: 'json', def: [] }, focus: { t: 'num', def: 0, min: 0, max: 20 }, route: { t: 'num', def: 0, min: 0, max: 1 }, spin: { t: 'num', def: 1, min: 0, max: 4 }, style: { t: 'enum', def: 'earth', values: ['earth', 'hologram', 'early_earth'] } },
  parts: { earth: 'the Earth', atmosphere: 'atmosphere', '<pin label>': 'each pinned place' },
  build(p, ctx) {
    const root = new THREE.Group(), spinG = new THREE.Group(); root.add(spinG); const R = 1.2;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const img = g.createImageData(1024, 512);
    const early = p.style === 'early_earth', holo = p.style === 'hologram';
    for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) { const lon = x / 1024 * TAU, lat = (y / 512 - .5) * Math.PI; const vx = Math.cos(lat) * Math.cos(lon), vy = Math.sin(lat), vz = Math.cos(lat) * Math.sin(lon); const n = fbm3(vx * 1.6 + 3, vy * 1.6, vz * 1.6, 7) + .08 * Math.abs(vy); const land = n > .52; const i = (y * 1024 + x) * 4; let cc;
      if (holo) cc = land ? [90, 220, 255] : [6, 30, 60]; else if (early) cc = land ? [160 + n * 80, 60 + n * 40, 30] : [40, 20, 30]; else cc = land ? (Math.abs(vy) > .82 ? [235, 240, 245] : n > .62 ? [140, 120, 80] : [60 + n * 60, 130 + n * 40, 60]) : [20, 60 + n * 60, 120 + n * 60];
      img.data.set([cc[0], cc[1], cc[2], 255], i); }
    g.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const earth = mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshBasicMaterial({ map: tex, color: 0xb0b0b0 })); spinG.add(earth);
    const atm = mesh(new THREE.SphereGeometry(R * 1.06, 48, 32), bioMat({ color: early ? '#ff9a3c' : '#7cc8ff', translucent: true, alphaMin: 0, rim: 2, rimPow: 3, glow: .2, depthWrite: false })); root.add(atm);
    const pins = Array.isArray(p.pins) ? p.pins : [], parts = { earth, atmosphere: atm }, pinObj = [];
    const ll = (lat, lon, h = 1) => { const a = lat * Math.PI / 180, b = -lon * Math.PI / 180; return V3(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)).multiplyScalar(R * h); };
    pins.forEach((q, i) => { const v = ll(+q.lat || 0, +q.lon || 0); const g2 = new THREE.Group(); g2.position.copy(v); spinG.add(g2); const dot = mesh(new THREE.SphereGeometry(.035, 12, 8), bioMat({ color: q.color || 'gold', glow: 1.4 })); g2.add(dot); const halo = glowSprite(q.color || 'gold', .3, .8); g2.add(halo); pinObj.push({ g: g2, v, lat: +q.lat || 0, lon: +q.lon || 0 }); if (q.label) parts[String(q.label).toLowerCase().replace(/[^\w]+/g, '_')] = dot; });
    let routeM = null; if (pins.length > 1) { const pts = []; for (let i = 0; i < pins.length - 1; i++) for (let k = 0; k <= 16; k++) { const a = pinObj[i].v.clone().normalize(), b = pinObj[i + 1].v.clone().normalize(); const v = a.clone().lerp(b, k / 16).normalize().multiplyScalar(R * (1.02 + .12 * Math.sin(Math.PI * k / 16))); pts.push(v); } routeM = mesh(tubeGeo(pts, .012, { seg: pts.length * 2, rad: 5 }), bioMat({ color: '#ffd166', glow: 1.2 })); spinG.add(routeM); }
    let yaw = 0, pitch = .3;
    return {
      root, radius: 1.45, parts,
      update(t, dt, s) {
        const f = Math.round(s.focus); if (f > 0 && pinObj[f - 1]) { const q = pinObj[f - 1]; const ty = -q.lon * Math.PI / 180 - Math.PI / 2, tp = q.lat * Math.PI / 180 * .8; let d = ((ty + yaw * 0) - yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; yaw += d * (1 - Math.exp(-dt * 2)); pitch = lerp(pitch, tp, 1 - Math.exp(-dt * 2)); }
        else { yaw += dt * .08 * s.spin; pitch = lerp(pitch, .3, 1 - Math.exp(-dt)); }
        spinG.rotation.set(pitch, yaw, 0, 'XYZ');
        if (routeM) { const n = routeM.geometry.index.count; routeM.geometry.setDrawRange(0, Math.floor(n * sat(s.route) / 6) * 6); }
        pinObj.forEach((q, i) => q.g.scale.setScalar(1 + (f === i + 1 ? .6 + .2 * Math.sin(t * 4) : 0)));
      }
    };
  }
});
alias('earth', 'globe'); alias('world', 'globe'); alias('planet', 'globe');

/* ===================== SHIP / building / scroll ===================== */
defineActor('ship', {
  desc: 'A tall sailing ship on gentle swells (HMS Beagle, voyages of discovery). sails 0→1 raises the sails.',
  radius: 1.6,
  params: { sails: { t: 'num', def: 1, min: 0, max: 1 }, name: { t: 'text', def: '' }, color: { t: 'color', def: '#7a5230' } },
  parts: { hull: 'hull', sails: 'sails', masts: 'masts' },
  build(p, ctx) {
    const root = new THREE.Group(), boat = new THREE.Group(); root.add(boat);
    const hg = new THREE.SphereGeometry(1, 40, 16, 0, TAU, Math.PI / 2, Math.PI / 2); hg.scale(1.6, .45, .42); const hull = mesh(hg, bioMat({ color: p.color, color2: '#2a1808', pattern: 'stripes', patScale: 14, patK: .4, glow: .06, rim: .9 })); boat.add(hull);
    const deck = mesh(new THREE.BoxGeometry(3.1, .04, .78), bioMat({ color: '#c89a5a', glow: .05 }), 0, 0, 0); boat.add(deck);
    const masts = new THREE.Group(), sails = new THREE.Group(); boat.add(masts, sails); const SL = [];
    [-.8, 0, .75].forEach((x, i) => { const h = i === 1 ? 2.1 : 1.7; masts.add(mesh(new THREE.CylinderGeometry(.03, .04, h, 8), bioMat({ color: '#5a3a1a' }), x, h / 2, 0)); for (let k = 0; k < 3; k++) { const w = .9 - k * .2, sh = .45; const g = new THREE.PlaneGeometry(w, sh, 8, 4); const pp = g.attributes.position; for (let j = 0; j < pp.count; j++) pp.setZ(j, Math.cos(pp.getX(j) / w * Math.PI) * .08); g.computeVertexNormals(); const s = mesh(g, bioMat({ color: '#f5ecd8', glow: .15, rim: .8, back: .9 }), x, .55 + k * .5, .05); s.rotation.y = Math.PI / 2; sails.add(s); SL.push(s); } });
    if (p.name) { const s = textSprite(p.name, { height: .18, size: 26, font: 'display' }); s.position.set(0, -.6, .5); root.add(s); }
    return { root, radius: 1.7, parts: { hull, sails, masts }, update(t, dt, s) { boat.rotation.z = Math.sin(t * .8) * .04; boat.rotation.x = Math.sin(t * .6) * .03; boat.position.y = Math.sin(t * .9) * .05; SL.forEach(sl => sl.scale.y = Math.max(.02, ease(s.sails))); } };
  }
});
alias('hms_beagle', 'ship', { name: 'HMS Beagle' }); alias('boat', 'ship');

defineActor('building', {
  desc: 'A classical building with columns and a pediment (a university, academy, monastery, museum or temple). name shows on the frieze.',
  radius: 1.6,
  params: { name: { t: 'text', def: '' }, color: { t: 'color', def: '#efe5d0' }, columns: { t: 'num', def: 6, min: 2, max: 10 } },
  parts: { columns: 'columns', pediment: 'pediment', steps: 'steps' },
  build(p, ctx) {
    const root = new THREE.Group(), m = bioMat({ color: p.color, color2: '#b8a888', pattern: 'noise', patK: .25, glow: .08, rim: .9 }), n = Math.round(p.columns), W = 2.6;
    const steps = group(...[0, 1, 2].map(i => mesh(new THREE.BoxGeometry(W + .5 - i * .15, .1, 1.3 - i * .1), m, 0, -1 + i * .1, 0))); root.add(steps);
    const cols = new THREE.Group(); root.add(cols); for (let i = 0; i < n; i++) cols.add(mesh(new THREE.CylinderGeometry(.08, .09, 1.4, 16), bioMat({ color: p.color, color2: '#c8b898', pattern: 'stripes', patScale: 1, patK: 0, glow: .08, rim: .9 }), -W / 2 + .1 + i * (W - .2) / (n - 1), -.1, .4));
    const ent = mesh(new THREE.BoxGeometry(W + .1, .18, 1.05), m, 0, .68, .1); root.add(ent);
    const ped = new THREE.Shape(); ped.moveTo(-W / 2 - .1, 0); ped.lineTo(W / 2 + .1, 0); ped.lineTo(0, .5); ped.closePath(); const pg = new THREE.ExtrudeGeometry(ped, { depth: 1, bevelEnabled: false }); pg.translate(0, 0, -.4); const pedM = mesh(pg, m, 0, .77, 0); root.add(pedM);
    const wall = mesh(new THREE.BoxGeometry(W - .2, 1.4, .6), bioMat({ color: '#3a3020', glow: .1 }), 0, -.1, -.1); root.add(wall);
    if (p.name) { const s = textPanel([{ text: p.name.toUpperCase(), size: 24, font: 'display', color: '#3a2a10', align: 'center' }], { width: 600, bg: false, height: .16 }); s.position.set(0, .68, .63); root.add(s); }
    return { root, radius: 1.7, parts: { columns: cols, pediment: pedM, steps }, update() { } };
  }
});
alias('monastery', 'building'); alias('university', 'building'); alias('museum', 'building'); alias('temple', 'building');

defineActor('scroll', {
  desc: 'An unrolling parchment scroll with a heading and text: a law, a declaration, a quotation, a historical source. open 0→1 unrolls it.',
  radius: 1.3,
  params: { title: { t: 'text', def: '' }, text: { t: 'text', def: '' }, open: { t: 'num', def: 1, min: 0, max: 1 } },
  parts: { parchment: 'the scroll' },
  build(p, ctx) {
    const root = new THREE.Group(); const bl = []; if (p.title) bl.push({ text: p.title, size: 38, font: 'display', weight: 600, color: '#3a2410', align: 'center' }); if (p.text) bl.push({ text: p.text, size: 24, font: 'display', color: '#4a3018', align: 'center', gap: 12, lh: 1.4 });
    if (!bl.length) bl.push({ text: ' ', size: 20 });
    const panel = textPanel(bl, { width: 520, height: 1.4, bg: '#e9d6ad', border: 'rgba(120,80,30,.6)', pad: 34 }); root.add(panel);
    const rm = bioMat({ color: '#c8a46a', color2: '#7a5230', pattern: 'stripes', patScale: 12, patK: .3, glow: .08, rim: .8 }); const w = panel.userData.panel.w, h = panel.userData.panel.h;
    const top = mesh(new THREE.CylinderGeometry(.07, .07, w * 1.08, 20), rm), bot = top.clone(); top.rotation.z = bot.rotation.z = Math.PI / 2; root.add(top, bot);
    return { root, radius: Math.max(w, h) * .6, parts: { parchment: panel }, update(t, dt, s) { const o = ease(s.open); panel.scale.y = Math.max(.01, o); top.position.y = h / 2 * o + .04; bot.position.y = -h / 2 * o - .04; faceCam(root, ctx.camera, dt, 3); } };
  }
});
alias('parchment', 'scroll'); alias('quote', 'scroll'); alias('letter', 'scroll');
