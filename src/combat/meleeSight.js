// What a player's swing sees of one foe: distance, camera view and line of sight to its capsule. The centre is always
// tested; with Hit Detection on Quality (MeleeAttacks/MeleeAttackDetection 1, DFU WeaponManager.cs:968-1057) four
// more points are tried when the centre fails: a quarter of the height above and below, half the radius to each side.
// DFU uses the camera's up and right; here "up" is world up and "side" is across the line to the foe, which is the
// same for a level look and close enough at the pitches a swing reaches.
import { getInt } from '../platform/settings.js';
import { CAPSULE_RADIUS } from '../player/motor.js';

export const meleeQuality = () => getInt('MeleeAttacks', 'MeleeAttackDetection') > 0;

/**
 * @param {number[]} eye
 * @param {number[]} centre the capsule's middle
 * @param {{ height: number, radius?: number, inView: ((p: number[]) => boolean) | null,
 *   raycast: (from: number[], dir: number[], max: number) => number, quality?: boolean }} o
 * @returns {{ dist: number, inView: boolean, losClear: boolean }}
 */
export function meleeSight(eye, centre, { height, radius = CAPSULE_RADIUS, inView, raycast, quality = meleeQuality() }) {
  const clear = (p) => {
    const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2];
    const d = Math.hypot(dx, dy, dz), l = d || 1;
    const hit = raycast(eye, [dx / l, dy / l, dz / l], d);
    return !Number.isFinite(hit) || hit >= d - 1e-3;
  };
  const seen = (p) => (inView ? !!inView(p) : false);
  const dist = Math.hypot(centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]);
  let view = seen(centre), los = clear(centre);
  if (quality && (!view || !los)) {
    const hx = centre[0] - eye[0], hz = centre[2] - eye[2], hl = Math.hypot(hx, hz) || 1;
    const up = height * 0.25, side = radius * 0.5, sx = (-hz / hl) * side, sz = (hx / hl) * side;
    const points = [
      [centre[0], centre[1] + up, centre[2]], [centre[0], centre[1] - up, centre[2]],
      [centre[0] + sx, centre[1], centre[2] + sz], [centre[0] - sx, centre[1], centre[2] - sz],
    ];
    if (!view) view = points.some(seen);
    if (view && !los) los = points.some(clear);
  }
  return { dist, inView: view, losClear: los };
}
