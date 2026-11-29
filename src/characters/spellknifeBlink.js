import { bodyFits } from './foeBodyFit.js';
import { BLINK_RADIUS } from './spellknife.js';

const DOWN = [0, -1, 0];
const MAX_BLINK = 9;
const OFFSET = 1.25;
const SAME_FLOOR = 0.9;

function clearBetween(collider, from, to) {
  const dir = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(...dir);
  if (length < 0.01) return true;
  const hit = collider.raycast([from[0], from[1] + 0.8, from[2]], dir.map((n) => n / length), length);
  return !Number.isFinite(hit) || hit >= length - 0.02;
}

function openFloor(ai, x, y, z) {
  const c = ai.collider;
  const from = [x, y + 0.8, z];
  const drop = c.surfaceHit ? c.surfaceHit(from, DOWN, 1.8)?.dist : c.raycast(from, DOWN, 1.8);
  if (!Number.isFinite(drop)) return null;
  const at = [x, from[1] - drop, z];
  const distance = Math.hypot(at[0] - ai.feet[0], at[2] - ai.feet[2]);
  if (distance < 1.15 || distance > MAX_BLINK || Math.abs(at[1] - ai.feet[1]) > SAME_FLOOR
    || !bodyFits(c, at, ai.height) || !clearBetween(c, ai.feet, at)) return null;
  return at;
}

export function spellknifeDestination(ai, target) {
  if (!ai.collider || !target || Math.abs(target[1] - ai.feet[1]) > SAME_FLOOR) return null;
  const x = target[0] - ai.feet[0], z = target[2] - ai.feet[2];
  if (Math.hypot(x, z) > MAX_BLINK) return null;
  const toward = Math.atan2(x, z);
  const side = ((ai._blowN ?? 0) & 1) ? -1 : 1;
  for (const angle of [1.8 * side, -1.8 * side, 2.7 * side, 0]) {
    const yaw = toward + angle;
    const at = openFloor(ai, target[0] + Math.sin(yaw) * OFFSET, target[1], target[2] + Math.cos(yaw) * OFFSET);
    if (at && clearBetween(ai.collider, at, target)) return at;
  }
  return null;
}

export function landSpellknifeBlink(ai, blow) {
  const [x, y, z] = blow.origin;
  const at = openFloor(ai, x, y, z);
  if (!at || Math.abs(at[1] - y) > 0.15) return false;
  ai.feet[0] = x;
  ai.feet[1] = at[1];
  ai.feet[2] = z;
  ai._standAfresh?.();
  ai.yaw = blow.yaw;
  return true;
}

export function takeSpellknifeBurst(ai, feet, now) {
  const landed = ai?._tac?.landed;
  if (!landed?.blow?.blink || landed.burstChecked || !feet || now - landed.at > 0.5) return false;
  landed.burstChecked = true;
  const at = landed.blow.origin;
  return Math.abs(feet[1] - at[1]) <= 1.2
    && Math.hypot(feet[0] - at[0], feet[2] - at[2]) <= BLINK_RADIUS
    && (!ai.collider || clearBetween(ai.collider, at, feet));
}

export const SPELLKNIFE_BURST = Object.freeze({
  name: 'Blink Burst', index: -1, element: 4, rangeType: 2, icon: 0,
  effects: [
    { type: 4, subType: 0, magnitudeBaseLow: 9, magnitudeBaseHigh: 13, magnitudeLevelBase: 0, magnitudeLevelHigh: 0,
      magnitudePerLevel: 1, chanceBase: 100, chanceMod: 0, chancePerLevel: 1 },
    { type: -1, subType: -1 }, { type: -1, subType: -1 },
  ],
});
