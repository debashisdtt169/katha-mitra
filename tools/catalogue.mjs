// Writes skill/reference/actors.md + worlds list from the live engine code (run: node tools/catalogue.mjs)
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
registerHooks({ resolve(spec, ctx, next) {
  if (spec === 'three') return { url: pathToFileURL(root + '/web/vendor/three/three.module.js').href, shortCircuit: true };
  return next(spec, ctx);
}});
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ width: 10 }) }), style: {} }), fonts: { load: async () => {} } };
globalThis.window = globalThis;
const { catalogue } = await import(pathToFileURL(root + '/web/engine/actors/index.js').href);
const { WORLDS } = await import(pathToFileURL(root + '/web/engine/worlds.js').href);
const md = catalogue();
const fmtP = (k, d) => { let s = k + ':' + d.t; if (d.def !== undefined && d.def !== '' ) s += '=' + JSON.stringify(d.def); if (d.min !== undefined) s += ` [${d.min}..${d.max}]`; if (d.values) s += ' {' + d.values.join('|') + '}'; if (d.desc) s += ' (' + d.desc + ')'; return s; };
const real = md.filter(a => !a.alias), al = md.filter(a => a.alias);
const txt = real.map(a => `### ${a.name}\n${a.desc || ''}\n- params: ${Object.entries(a.params || {}).map(([k, d]) => fmtP(k, d)).join('; ') || 'none'}\n- parts: ${Object.keys(a.parts || {}).join(', ') || 'none'}`).join('\n\n')
  + '\n\n## Aliases (type: preset)\n' + al.map(a => `${a.name}→${a.alias}${Object.keys(a.preset || {}).length ? JSON.stringify(a.preset) : ''}`).join(', ');
let worlds = '\n\n## Worlds\n' + Object.entries(WORLDS).map(([k, w]) => `- **${k}**: ${w.desc || ''}`).join('\n') + '\n';
fs.writeFileSync(root + '/skill/reference/actors.md', '# Actor catalogue (generated from the engine; do not edit by hand)\n\n' + txt + worlds);
console.log('wrote', txt.length + worlds.length, 'chars');
