// What a player's swing sees of one foe: distance, camera view and line of sight to its capsule. The centre is always
// tested; with Hit Detection on Quality (MeleeAttacks/MeleeAttackDetection 1, DFU WeaponManager.cs:968-1057) four
// more points are tried when the centre fails: a quarter of the height above and below, half the radius to each side.
// DFU uses the camera's up and right; here "up" is world up and "side" is across the line to the foe, which is the
// same for a level look and close enough at the pitches a swing reaches.
import { getInt } from '../platform/settings.js';
import { CAPSULE_RADIUS } from '../player/motor.js';

export const meleeQuality = () => getInt('MeleeAttacks', 'MeleeAttackDetection') > 0;

/**
 * FEEL-07: how far the look ray toward a capsule's middle travels before it meets the capsule (DFU tests its ray hit
 * against the reach, WeaponManager.cs:977-985), so a short foe is reached where its body is, not at its centre.
 * The capsule stands upright; its radius is capped at half its height. An eye inside it reads 0.
 */
export function capsuleRayDistance(eye, centre, height, radius = CAPSULE_RADIUS) {
  const dx = centre[0] - eye[0], dy = centre[1] - eye[1], dz = centre[2] - eye[2];
  const D = Math.hypot(dx, dy, dz);
  if (!(D > 0)) return 0;
  const r = Math.max(0, Math.min(radius, (Number(height) || 0) / 2));
  if (!(r > 0)) return D;
  const ux = dx / D, uy = dy / D, uz = dz / D, half = Math.max(0, height / 2 - r);
  let best = Infinity;
  // The side: the ray's horizontal reach to the axis falls to r.
  const H = Math.hypot(dx, dz);
  if (H > r) {
    const t = D * (1 - r / H), y = eye[1] + uy * t;
    if (y >= centre[1] - half - 1e-9 && y <= centre[1] + half + 1e-9) best = t;
  }
  // The two end caps, as spheres.
  for (const cy of [centre[1] + half, centre[1] - half]) {
    const ox = eye[0] - centre[0], oy = eye[1] - cy, oz = eye[2] - centre[2];
    const b = ox * ux + oy * uy + oz * uz, c = ox * ox + oy * oy + oz * oz - r * r;
    if (c <= 0) return 0;
    const disc = b * b - c;
    if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t >= 0 && t < best) best = t; }
  }
  if (H <= r && Math.abs(dy) <= half) return 0;
  return Number.isFinite(best) ? best : Math.max(0, D - r);
}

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
  const dist = capsuleRayDistance(eye, centre, height, radius);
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
