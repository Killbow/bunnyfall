// @ts-check
// BUNNYFALL (2026-12-12, something big wakes): NOISE IN THE DEEP WAKES SOMETHING - each wave a cavern calls in its Deep
// workings counts 1 towards waking it and each in the Abyss 2 (mineBrain.js noise); at MINE_BIG.wakeAt it wakes where
// that wave came from, once a reset, and stays awake until it is killed. The page that holds the room's foes stands it
// with MINE_BIG.hpK times its health, off the leash, and keeps telling it where its player is, so it hunts the group
// (src/systems/mine/mineBigStand.js). Its kill pays every account in the mine a share (the `beast` find,
// mineSituations.js). Its kind is a pure roll of (mine, reset) by the tier it woke in.
import { gateHash } from '../gateLaw.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';

export const MINE_BIG = Object.freeze({ wakeAt: 6, hpK: 2.5, huntMs: 3000, stepsM: 25, stepsQuietMs: 40000, tookMax: 32 });
/** What wakes, by the tier it woke in (1 the Deep, 2 the Abyss). */
export const MINE_BIG_TYPES = Object.freeze({
  1: Object.freeze([MOBILE_TYPES.Giant, MOBILE_TYPES.IronAtronach, MOBILE_TYPES.Gargoyle]),
  2: Object.freeze([MOBILE_TYPES.Daedroth, MOBILE_TYPES.FireDaedra, MOBILE_TYPES.FleshAtronach]),
});
/** The kind that wakes in mine `mineId`'s reset `reset`, in tier `t`. */
export function mineBigType(/** @type {number} */ mineId, /** @type {number} */ reset, /** @type {number} */ t) {
  const list = MINE_BIG_TYPES[/** @type {1|2} */ (t >= 2 ? 2 : 1)];
  return list[gateHash(mineId, reset, 61) % list.length];
}
/** The depth tier its share pays at (mineFind.js): the Abyss's best table, or the Deep's. */
export const mineBigPayTier = (/** @type {number} */ t) => (t >= 2 ? 5 : 3);
