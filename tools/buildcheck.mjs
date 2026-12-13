// Builds every actor of every film headlessly (no GPU) and runs a few update frames, to catch model crashes.
// Usage: node tools/buildcheck.mjs [story.json ...]   (default: all films)
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
registerHooks({ resolve(spec, ctx, next) {
  if (spec === 'three') return { url: pathToFileURL(root + '/web/vendor/three/three.module.js').href, shortCircuit: true };
  return next(spec, ctx);
}});
const ctx2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s => ({ width: String(s).length * 10 })) : k === 'createImageData' ? ((w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })) : k === 'getImageData' ? ((x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })) : (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => (t[k] = v, true) });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, style: {} }), fonts: { load: async () => {} } };
globalThis.window = globalThis;
const kit = await import(pathToFileURL(root + '/web/engine/kit.js').href);
const { resolveType, resolveParams } = await import(pathToFileURL(root + '/web/engine/registry.js').href);
await import(pathToFileURL(root + '/web/engine/actors/index.js').href);
const THREE = await import(pathToFileURL(root + '/web/vendor/three/three.module.js').href);
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['stories/builtin', 'stories/mine'].flatMap(d => fs.existsSync(root + '/' + d) ? fs.readdirSync(root + '/' + d).filter(f => f.endsWith('.json')).map(f => root + '/' + d + '/' + f) : []);
const camera = new THREE.PerspectiveCamera(40, 1.6, .1, 200); camera.position.set(0, 1, 8); camera.updateMatrixWorld();
const P = { spawn() {}, burst() {} };
let bad = 0;
for (const f of files) {
  const s = JSON.parse(fs.readFileSync(f, 'utf8')); const errs = [];
  s.scenes.forEach((sc, i) => (sc.actors || []).forEach(a => {
    const r = resolveType(a.type, a.params); const p = resolveParams(r.def, r.params);
    const st = {}; for (const [k, d] of Object.entries(r.def.params)) if (d.t === 'num' || d.t === 'bool') st[k] = +p[k];
    const fake = { id: a.id, partPos: (n, o) => o || new THREE.Vector3(), R: 1, node: new THREE.Group() };
    const ctx = { actor: fake, rng: kit.rng(7), P, U: kit.U, camera, sfx() {}, world: () => 'void', find: () => null, time: () => 1 };
    try {
      const b = r.def.build(p, ctx); b.root.updateMatrixWorld(true);
      for (let t = 0; t < 4; t++) b.update && b.update(t * .4, .4, st, fake);
      if (!r.known) errs.push(`scene ${i + 1}: unknown type ${a.type} (card)`);
    } catch (e) { errs.push(`scene ${i + 1}: ${a.type} → ${e.message} @ ${(e.stack || '').split('\n')[1]?.trim()}`); }
  }));
  if (errs.some(e => !e.includes('(card)'))) bad++;
  console.log((errs.length ? '✗ ' : '✓ ') + path.basename(f) + (errs.length ? '\n   ' + errs.join('\n   ') : ''));
}
process.exit(bad ? 1 : 0);
