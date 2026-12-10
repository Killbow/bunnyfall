// @ts-check
// Where one of Sifrit's summons stands: a spot on her ring that the classic placement accepts
// (systems/quest/sceneMount.js placeFoeFreely: short of the nearest wall, over a floor, with room for a body). A spot
// picked by angle and distance alone could land inside a wall, in the next room, or over nothing, where the summon
// falls out of the level and never reaches anyone.
import { placeFoeFreely, PLACE_FOE_DEFAULTS } from '../quest/sceneMount.js';
import { placeFoeEnv, entityOccupancy } from '../quest/questFoeHost.js';

// The loose-foe placement's count (magic/hostEnchant.js LOOSE_FOE_PLACE_ATTEMPTS).
export const ED_SUMMON_SPOT_ATTEMPTS = 12;

/**
 * Feet for a summon between `lo` and `hi` metres of `centre` (Sifrit's feet), on any bearing, clear of `foes` and of the
 * `player`'s feet; null when no try passes, and the summon waits for her next call.
 * @param {{ collider: any, centre: number[] | null, lo: number, hi: number, foes?: any[], player?: number[] | null, rolls?: () => number, attempts?: number }} o
 * @returns {number[] | null}
 */
export function edSummonSpot({ collider, centre, lo, hi, foes = [], player = null, rolls = Math.random, attempts = ED_SUMMON_SPOT_ATTEMPTS }) {
  if (!collider || !centre) return null;
  const env = placeFoeEnv({
    collider,
    // Classic placement casts from the body's centre, not the feet (magic/hostEnchant.js standLooseFoe).
    playerFeet: [centre[0], centre[1] + 0.9, centre[2]],
    playerYawRad: 0,
    fovDegrees: 0,
    rolls,
    isOccupied: entityOccupancy((f) => f.ai?.feet, () => foes, player),   // never in a foe's body or the player's
  });
  const ring = /** @type {any} */ ({ minDistance: lo, maxDistance: hi, lineOfSightCheck: false });   // its defaults type these as 5 and 20
  for (let i = 0; i < attempts; i++) {
    const s = placeFoeFreely(env, ring);
    if (s) return [s.x, s.y - PLACE_FOE_DEFAULTS.separationDistance, s.z];
  }
  return null;
}
