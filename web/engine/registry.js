/* Actor registry. Each actor is a procedural 3D model with named parts and animatable params.
   def = { desc, radius, params:{name:{t:'num'|'bool'|'enum'|'color'|'text'|'list'|'json', def, min, max, values, desc}},
           parts:{name:'what it is / does'}, build(p, ctx) -> {root, parts:{name:Object3D|fn->Vector3}, update(t,dt,s)} } */
export const ACTORS = {};
export const ALIASES = {};
export function defineActor(name, def) { ACTORS[name] = Object.assign({ name, radius: 1, params: {}, parts: {} }, def); }
/* alias: another name for an actor with preset params, e.g. alias('rbc','bloodcell',{kind:'rbc'}) */
export function alias(name, target, params = {}) { ALIASES[name] = { target, params }; }
export function resolveType(type, params = {}) {
  let t = String(type || '').trim().toLowerCase().replace(/[\s-]+/g, '_'), p = Object.assign({}, params);
  for (let i = 0; i < 3 && ALIASES[t]; i++) { const a = ALIASES[t]; p = Object.assign({}, a.params, p); t = a.target; }
  return ACTORS[t] ? { def: ACTORS[t], params: p, known: true } : { def: ACTORS.card, params: Object.assign({ title: type, text: params.text || '' }, p), known: false };
}
/* fill defaults and coerce types */
export function resolveParams(def, given = {}) {
  const out = {};
  for (const [k, s] of Object.entries(def.params)) {
    let v = given[k] !== undefined ? given[k] : s.def;
    if (s.t === 'num') { v = Number(v); if (!Number.isFinite(v)) v = s.def ?? 0; if (s.min != null) v = Math.max(s.min, v); if (s.max != null) v = Math.min(s.max, v); }
    else if (s.t === 'bool') v = v === true || v === 1 || v === 'true' || v === 'yes';
    else if (s.t === 'enum') { v = String(v ?? s.def).toLowerCase(); if (s.values && !s.values.includes(v)) v = s.def; }
    else if (s.t === 'list') v = Array.isArray(v) ? v : (v == null ? (s.def || []) : String(v).split(/\s*[,;]\s*/));
    out[k] = v;
  }
  for (const k in given) if (!(k in out)) out[k] = given[k];
  return out;
}
/* catalogue for docs and the generator prompt */
export function catalogue() {
  return Object.values(ACTORS).map(d => ({ name: d.name, desc: d.desc, radius: d.radius, params: d.params, parts: d.parts }))
    .concat(Object.entries(ALIASES).map(([n, a]) => ({ name: n, alias: a.target, preset: a.params })));
}
