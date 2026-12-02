// @ts-check
import { MELEE_DISTANCE } from './enemyMotor.js';
import { CAPSULE_HEIGHT } from '../player/motor.js';

// A water-bound enemy still counts while it can bite a player at the water's edge.
export const SHORE_REACH = MELEE_DISTANCE + 1;

export function foeInWater(f, seaY) {
  const ai = f?.ai;
  if (!ai) return false;
  if (ai.swims) return true;
  const y = ai.feet?.[1];
  return Number.isFinite(y) && Number.isFinite(seaY) && y + (ai.centreOffset ?? 0) < seaY;
}

/** @param {any} f @param {number[] | null} feet the local player's feet */
export function strandedSwimmer(f, feet) {
  const ai = f?.ai;
  if (!ai?.swims || !ai.feet || !feet) return false;
  const dy = ai.feet[1] + (ai.centreOffset ?? 0) - (feet[1] + CAPSULE_HEIGHT / 2);
  return Math.hypot(ai.feet[0] - feet[0], dy, ai.feet[2] - feet[2]) > SHORE_REACH;
}

/**
 * @param {Iterable<any>} foes
 * @param {{ aboard: boolean, seaY: number, swimming?: boolean, feet?: number[] | null }} at
 */
export function markFoeReach(foes, { aboard, seaY, swimming = false, feet = null }) {
  for (const f of foes) {
    if (f?.ai) f.ai.unreachable = (!!aboard && foeInWater(f, seaY)) || (!aboard && !swimming && strandedSwimmer(f, feet));
  }
}
