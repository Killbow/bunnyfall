// @ts-check
// Co-op throw (C4): the thrown player's client predicts its own arc and decides. The arc follows the motor's launch
// (motor.techniqueLaunch: velY `up`, a fixed air velocity `along`, GRAVITY), sampled against the collider's floor.
// Fall damage needs no special case: the motor measures a fall from where the flight began, so a level landing deals
// nothing and a drop is measured from the launch height. Refused: no floor under the arc, a drop that would hurt,
// a landing in water, or the motor's own states (techniqueLaunch). Numbers: balance/coop.js.
import { COOP } from './balance/coop.js';
import { GRAVITY, FALL_DAMAGE_THRESHOLD } from '../player/motor.js';

const T = COOP.THROW;
const DOWN = Object.freeze([0, -1, 0]);

/** A unit ground direction from a yaw (the motor's convention: x = sin, z = cos). @param {number} yaw */
export const throwDir = (yaw) => [Math.sin(yaw), Math.cos(yaw)];

/**
 * The predicted flight from `feet` along `dir` ([x, z], unit): where it lands, the worst drop below the launch
 * height under the arc, and whether any sample found no floor.
 * @param {any} collider @param {number[]} feet @param {number[]} dir
 */
export function predictThrow(collider, feet, dir, { along = T.along, up = T.up, dt = T.sampleS } = {}) {
  const p = [feet[0], feet[1], feet[2]];
  let vy = up, worst = 0;
  const floorAt = (x, y, z) => {
    const o = [x, y + 0.5, z];
    const d = collider?.surfaceHit ? collider.surfaceHit(o, DOWN, 200)?.dist : collider?.raycast?.(o, DOWN, 200);
    return Number.isFinite(d) ? o[1] - d : null;
  };
  for (let t = 0; t < T.flightMaxS; t += dt) {
    vy -= GRAVITY * dt;   // as the motor steps it: gravity first, then the move
    p[0] += dir[0] * along * dt; p[2] += dir[1] * along * dt;
    p[1] += vy * dt;
    const floor = floorAt(p[0], Math.max(p[1], feet[1]), p[2]);
    if (floor == null) return { land: null, worstDrop: Infinity, void: true };
    worst = Math.max(worst, feet[1] - floor);
    if (vy < 0 && p[1] <= floor) return { land: [p[0], floor, p[2]], worstDrop: worst, void: false };
  }
  return { land: null, worstDrop: worst, void: true };
}

/**
 * Why a throw is refused on the thrown client, or null to accept.
 * @param {{ party: boolean, dist: number, coolLeft?: number, flight?: ReturnType<typeof predictThrow> | null, waterY?: number | null }} o
 * @returns {null | 'party' | 'far' | 'busy' | 'void' | 'drop' | 'water'}
 */
export function throwRefusal({ party, dist, coolLeft = 0, flight = null, waterY = null }) {
  if (!party) return 'party';
  if (!(dist <= T.reachM + T.slackM)) return 'far';
  if (coolLeft > 0) return 'busy';
  if (!flight) return null;
  if (flight.void || !flight.land) return 'void';
  if (flight.worstDrop > FALL_DAMAGE_THRESHOLD) return 'drop';
  if (waterY != null && flight.land[1] < waterY) return 'water';
  return null;
}
