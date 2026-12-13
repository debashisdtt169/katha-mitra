/* helpers shared by actor files */
import { THREE, V3, col } from '../kit.js';
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion();
/* turn a flat object (card, chart) to face the camera, smoothly */
export function faceCam(obj, camera, dt, k = 5) {
  _q0.copy(obj.quaternion); obj.lookAt(camera.position); _q1.copy(obj.quaternion);
  if (!obj.userData.faced) { obj.userData.faced = true; return; }
  obj.quaternion.copy(_q0).slerp(_q1, 1 - Math.exp(-dt * k));
}
/* resolve "id", "id.part" or [x,y,z] to a world position */
export function worldPoint(ctx, ref, out = V3()) {
  if (Array.isArray(ref)) return out.set(+ref[0] || 0, +ref[1] || 0, +ref[2] || 0);
  if (!ref) return null;
  const s = String(ref), i = s.indexOf('.'), id = i < 0 ? s : s.slice(0, i), part = i < 0 ? null : s.slice(i + 1);
  const a = ctx.find(id); if (!a || a === ctx.actor) return null;
  if (part) return a.partPos(part, out);
  return out.copy(a.node.position);
}
export const shown = (a) => !a || a.vt > 0;
/* name a list item for use as a part key */
export const key = s => String(s).replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').toLowerCase() || 'item';
/* split "1665: Hooke sees cells" into [1665, "Hooke sees cells"] */
export function splitItem(it) {
  if (it && typeof it === 'object') return [String(it.year ?? it.k ?? it.title ?? it.name ?? ''), String(it.label ?? it.text ?? it.v ?? '')];
  const s = String(it), m = s.match(/^\s*([^:–—]{1,24})\s*[:–—]\s*(.+)$/); return m ? [m[1].trim(), m[2].trim()] : ['', s];
}
export const C = (c, d) => col(c, d);
