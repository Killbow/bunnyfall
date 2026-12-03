// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): THE MINE'S LEASH (docs/superpowers/specs/2026-12-03-cavern-shapes-design.md,
// "Enemies"). A cavern's player can stand where a walking foe cannot follow - a ledge up a climb, a shelf in a chimney -
// and the motors never give up on their own (they push at the player forever). So a tracked foe that walks after a
// player who stands at least MINE_LEASH_GAP_M under or over it, and has not come a metre nearer in xz over
// MINE_LEASH_WAIT_S, flees for MINE_LEASH_FLEE_S at a walk (`ai.flee`, enemyMotor.js), then is handed its target back
// and tries again: its clock starts afresh when the flee ends.
// Review I3/I4: the player is the foe's own target - a peer it hunts, or the local player when it hunts with no target
// object; a foe after another foe or an ally, or after nobody, is left alone. When the enemies' walking map is baked
// (`reach`, the mine host's question to it), the map decides: a foe on the player's island is never sent away, and one
// on another island gets no credit for walking nearer.
// The clock runs on the frames' own seconds, so a paused game pauses it.

import { sameIsland } from '../../ai/interiorNav.js';

export const MINE_LEASH_WAIT_S = 4;
export const MINE_LEASH_FLEE_S = 7;
export const MINE_LEASH_GAP_M = 2.5;
const LEASH_GAIN_M = 1;
const LEASH_PACE = 0.8;

/**
 * @typedef {{ isPlayer?: boolean, isPeer?: boolean, feet?: number[]|null, ai?: { feet: number[] } }} LeashTarget
 * @typedef {{ dead?: boolean, ai?: { feet: number[], flies?: boolean, flee: (from: number[], seconds: number, pace?: number) => void, fleeLeft?: number, neverFlees?: boolean, target?: LeashTarget|null, targetIsLocalPlayer?: boolean, makeHostileToPlayer?: (ticks?: number, feet?: number[]|null) => void } }} LeashFoe
 */

/**
 * The feet of the player `ai` is after, or null when it is after no player.
 * @param {NonNullable<LeashFoe['ai']>} ai
 * @param {number[]} feet the local player's
 */
function aimOf(ai, feet) {
  const t = ai.target;
  if (t != null) return t.isPlayer ? (t.feet ?? feet) : null;
  // no target object: an unarmed motor hunts the local player; an armed one (targetIsLocalPlayer false) hunts nobody
  return ai.targetIsLocalPlayer === false ? null : feet;
}

/**
 * @param {{ reach?: (from: number[], to: number[]) => (boolean|null) }} [opts] whether the enemies' walking map joins
 *   two spots (null: no map, or a spot off it)
 */
export function createMineLeash({ reach = () => null } = {}) {
  /** @type {Map<LeashFoe, { from: number, waited: number, fled: boolean, target: LeashTarget|null }>} */
  const foes = new Map();
  let gone = false;
  return {
    /** A foe the mine stood (a wave's or a stray's); null (a spawn that found no spot) is ignored. */
    track(/** @type {LeashFoe|null|undefined} */ foe) {
      if (gone || !foe?.ai || foes.has(foe)) return;
      foes.set(foe, { from: Infinity, waited: 0, fled: false, target: null });
    },
    /** Each frame, with the local player's feet and the frame's seconds. */
    frame(/** @type {number[]|null} */ feet, /** @type {number} */ dt) {
      if (gone || !feet) return;
      for (const [foe, w] of foes) {
        const ai = foe.ai;
        if (foe.dead || !ai) { foes.delete(foe); continue; }
        if (ai.neverFlees || (ai.fleeLeft ?? 0) > 0) continue;
        if (w.fled) {
          // its flee is over: flee() dropped its target, so it is handed back, and the hunt starts again from here
          if (ai.target == null && w.target) ai.target = w.target;
          const back = aimOf(ai, feet);
          if (back) ai.makeHostileToPlayer?.(undefined, back);
          w.fled = false; w.target = null; w.from = Infinity; w.waited = 0;
        }
        const aim = aimOf(ai, feet);
        if (!aim || ai.flies) { w.from = Infinity; w.waited = 0; continue; }
        const d = Math.hypot(ai.feet[0] - aim[0], ai.feet[2] - aim[2]);
        const map = reach(ai.feet, aim);
        // it can walk there, or it stands on that player's level, or (with no map's word) it came a metre nearer: the
        // clock starts again
        if (map === true || Math.abs(ai.feet[1] - aim[1]) < MINE_LEASH_GAP_M || (map === null && d <= w.from - LEASH_GAIN_M)) {
          w.from = d; w.waited = 0;
          continue;
        }
        if (w.from === Infinity) { w.from = d; continue; }
        w.waited += dt;
        if (w.waited < MINE_LEASH_WAIT_S - 1e-9) continue;
        w.target = ai.target ?? null;
        ai.flee([aim[0], aim[1], aim[2]], MINE_LEASH_FLEE_S, LEASH_PACE);
        w.fled = true;
      }
    },
    /** The mine is left: no foe is touched again. */
    dispose() { gone = true; foes.clear(); },
  };
}

/**
 * The leash's `reach` over the enemies' walking map: whether two spots stand on one island of it, null while no map is
 * baked (Enhanced AI off, or not yet) or a spot is off it.
 * @param {() => any} chfOf the baked map, or null (the dungeon context's `navMesh`)
 */
export function mineNavReach(chfOf) {
  return (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const chf = chfOf();
    return chf?.mesh?.polys?.length ? sameIsland(chf, a, b) : null;
  };
}
