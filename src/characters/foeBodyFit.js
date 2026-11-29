import { CAPSULE_HEIGHT, CAPSULE_RADIUS } from '../player/motor.js';

export const FIT_SKIN = 0.02;
const _bead = [0, 0, 0];

export function bodyFits(collider, feet, height = CAPSULE_HEIGHT) {
  const top = feet[1] + Math.max(CAPSULE_RADIUS, height - CAPSULE_RADIUS);
  _bead[0] = feet[0]; _bead[2] = feet[2];
  for (let y = feet[1] + CAPSULE_RADIUS; ; y = Math.min(top, y + CAPSULE_RADIUS)) {
    _bead[1] = y;
    if (collider.sphereOverlaps(_bead, CAPSULE_RADIUS - FIT_SKIN)) return false;
    if (y >= top) return true;
  }
}
