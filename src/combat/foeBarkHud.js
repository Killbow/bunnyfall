// @ts-check
// Puts the foes' written barks (combat/foeBarks.js) on the overhead speech layer the town and crew lines share.
import { foeBarks } from './foeBarks.js';
import { projectToScreen } from '../player/tapRay.js';
import { CREW_SAY_RANGE } from '../ui/navalHud.js';

export const HEAD_LIFT_M = 0.25;

/**
 * Steps the barks and adds the lines on screen to an overhead-speech point list.
 * @param {any[]} points
 * @param {{ w: number, h: number, rect: any, proj: any, view: any, eye: number[], dt: number, scene: any, playerShare?: number, pool?: Iterable<any> | null,
 *   blocked?: (key: string, head: number[]) => boolean, cut?: (at: { x: number, y: number }) => boolean }} o
 * @param {ReturnType<typeof import('./foeBarks.js').createFoeBarks>} [barks]
 */
export function foeBarkPoints(points, { w, h, rect, proj, view, eye, dt, scene, playerShare = 1, pool = null, blocked, cut }, barks = foeBarks) {
  barks.step(dt, { eye, playerShare, scene, pool });
  for (const { foe, text } of barks.lines()) {
    const feet = foe.ai.feet;
    const head = [feet[0], feet[1] + (foe.ai.height ?? 1.8) + HEAD_LIFT_M, feet[2]];
    const d = Math.hypot(head[0] - eye[0], head[1] - eye[1], head[2] - eye[2]);
    if (d > CREW_SAY_RANGE) continue;
    const at = projectToScreen(head, w, h, proj, view, rect);
    if (!at.front || at.x < -80 || at.x > w + 80 || at.y < -40 || at.y > h + 40) continue;
    if (cut?.(at)) continue;
    const key = `foe:${keyOf(foe.ai)}`;
    if (blocked?.(key, head)) continue;
    points.push({ x: at.x, y: at.y, text, name: null, who: key, kind: 'shout', distance: d });
  }
  return points;
}

const _keys = new WeakMap();
let _key = 0;
/** @param {object} ai */
function keyOf(ai) {
  let k = _keys.get(ai);
  if (k == null) { k = ++_key; _keys.set(ai, k); }
  return k;
}
