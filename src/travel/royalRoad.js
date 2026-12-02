// @ts-check
// The Royal Caravan on the road (phase D). In harness its body pitches by its pole, held at the collars over the
// ground under the team, not by the ground under its one axle. Its rig is measured against the game's own city gate
// (tools/royalGateProbe.mjs); one that can't pass is parked outside a walled city, never shrunk.
import { NORMAL_GROUND_OFFSET } from './horseCartLaw.js';
import { MEASURED } from '../world/wagonModels.js';
import { royalRuns } from '../net/royalWagon/royalWagonLaw.js';
import { t } from '../ui/textManager.js';

/**
 * The unit up vector of a body whose pole is held at `yokeY` over `hitchGround`. The body turns about its axle,
 * NORMAL_GROUND_OFFSET over `axleGround`; level, its pole's end stands `yokeY` over flat ground `length` ahead. Its
 * pitch comes from the axle-to-yoke line, its roll from `axleNormal`'s sideways part.
 * @param {number[]} axleGround
 * @param {number[]} hitchGround
 * @param {number[]} axleNormal
 * @param {number} length
 * @param {number} yokeY
 */
export function poleHeldUp(axleGround, hitchGround, axleNormal, length, yokeY) {
  const n = Math.hypot(axleNormal[0], axleNormal[1], axleNormal[2]) || 1;
  const nx = axleNormal[0] / n, ny = axleNormal[1] / n, nz = axleNormal[2] / n;
  const dx = hitchGround[0] - axleGround[0], dz = hitchGround[2] - axleGround[2], d = Math.hypot(dx, dz);
  if (!(d > 1e-6) || !(length > 1e-6)) return ny > 0 ? [nx, ny, nz] : [0, 1, 0];
  const fx = dx / d, fz = dz / d;
  const lift = yokeY - NORMAL_GROUND_OFFSET;
  const pitch = Math.atan2(hitchGround[1] - axleGround[1] + lift, d) - Math.atan2(lift, length);
  // The sideways axis is level and square to the pole, so the roll turns the pitched up vector toward it.
  const sx = fz, sz = -fx;
  const roll = Math.asin(Math.max(-1, Math.min(1, nx * sx + nz * sz)));
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  return [-fx * sp * cr + sx * sr, cp * cr, -fz * sp * cr + sz * sr];
}

/** How far the rear of a rig `L` long runs inside the track of its front on a turn of radius `R` (both metres). */
export const offTrack = (/** @type {number} */ R, /** @type {number} */ L) => R - Math.sqrt(Math.max(0, R * R - L * L));

// Printed by tools/royalGateProbe.mjs from the open city gate (rmbLayout.js CITY_GATE_OPEN_MODEL_ID): the narrowest
// clear width between its open leaves and their bars, from the ground to its clear height, and that height (the lintel).
// The rig is 4.5 m wide and 5 m high: with ROYAL_GATE_MARGIN on each side and ROYAL_GATE_HEADROOM over its crown it
// passes (5.05 m under a 5.075 m lintel), so the park rules below stay a fallback for a smaller gate.
export const CITY_GATE_CLEAR = Object.freeze({ width: 8.125, height: 5.075 });
// The side margin, on each side of the rig.
export const ROYAL_GATE_MARGIN = 0.2;
// The headroom over the crown (ruling D6: the measured lintel is exact, so a few centimetres do).
export const ROYAL_GATE_HEADROOM = 0.05;

/** @param {{ overX: number, crownY: number }} [m] @param {{ width: number, height: number }} [gate] */
export const rigFitsGate = (m = MEASURED.royal, gate = CITY_GATE_CLEAR) =>
  2 * m.overX + 2 * ROYAL_GATE_MARGIN <= gate.width && m.crownY + ROYAL_GATE_HEADROOM <= gate.height;

/**
 * What the gate rule does with my caravan now: nothing, park it where it stands (its team has passed a city wall), or
 * park it at the town's edge (its cabin stands inside the walls, after a journey or a teleport).
 * @param {{ kind: string | null, pulled: boolean, walk: boolean, hitchWalled: boolean, cabinWalled: boolean, fits?: boolean, runs?: boolean }} o
 * @returns {'none' | 'parkHere' | 'parkAtEdge'}
 */
export function royalGateVerdict({ kind, pulled, walk, hitchWalled, cabinWalled, fits = rigFitsGate(), runs = royalRuns() }) {
  if (!(runs && kind === 'royal' && pulled && walk && !fits)) return 'none';
  if (cabinWalled) return 'parkAtEdge';
  return hitchWalled ? 'parkHere' : 'none';
}

export const ROYAL_ROAD_TEXT = Object.freeze({
  get gate() { return t('royal.road.gate', 'The Royal Caravan is too big for the city gate. You leave it parked outside the walls.'); },
  get edge() { return t('royal.road.edge', 'The Royal Caravan cannot stand inside the walls. It waits for you outside the town.'); },
});
