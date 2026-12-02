import { CAPSULE_HEIGHT } from '../player/motor.js';
import { floorLanding } from '../player/enterExit.js';

export const GUARD_DOOR_DELAY = 2;
const GUARD_SPACING = 0.8;
const DOOR_SPOTS = [[0, 0], [0, 0.85], [0, -0.85], [0.9, 0], [0.9, 0.85], [0.9, -0.85], [1.8, 0], [2.7, 0], [3.6, 0]];

export function createGuardDoorPursuit() {
  let pending = null;
  return {
    arm(guards, feet, normal) {
      pending = guards?.length ? { guards, feet: feet.slice(), normal, left: GUARD_DOOR_DELAY, claimed: false } : null;
    },
    take(dt) {
      if (!pending || pending.claimed) return null;
      pending.left -= dt;
      if (pending.left > 1e-6) return null;
      pending.claimed = true;
      return pending;
    },
    active: () => pending !== null,
    live: (ticket) => pending === ticket,
    finish(ticket) { if (pending === ticket) pending = null; },
    cancel() { pending = null; },
    offset(offset) {
      if (pending) for (let i = 0; i < 3; i++) pending.feet[i] += offset[i];
    },
  };
}

export function guardDoorSpot(collider, { feet, normal }, occupied) {
  const [nx, , nz] = normal;
  const l = Math.hypot(nx, nz) || 1;
  const x = nx / l, z = nz / l;
  const start = floorLanding(collider, feet, 1.5);
  for (const [along, side] of DOOR_SPOTS) {
    const dx = x * along - z * side, dz = z * along + x * side;
    const spot = start.slice();
    const r = collider.move(spot, dx, -0.04, dz, CAPSULE_HEIGHT);
    if (!r.grounded || Math.abs(spot[1] - start[1]) > 0.5) continue;
    if (Math.hypot(spot[0] - start[0] - dx, spot[2] - start[2] - dz) > 0.25) continue;
    if (occupied.some((p) => Math.hypot(p[0] - spot[0], p[1] - spot[1], p[2] - spot[2]) < GUARD_SPACING)) continue;
    return { spot, yaw: Math.atan2(x, z) };
  }
  return null;
}
