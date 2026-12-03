// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): THE MINE'S LEASH (docs/superpowers/specs/2026-12-03-cavern-shapes-design.md,
// "Enemies"). A cavern's player can stand where a walking foe cannot follow - a ledge up a climb, a shelf in a chimney -
// and the motors never give up on their own (they push at the player forever). So a tracked foe that walks, stands at
// least MINE_LEASH_GAP_M under or over the player and has not come a metre nearer in xz over MINE_LEASH_WAIT_S flees for
// MINE_LEASH_FLEE_S at a walk (`ai.flee`, enemyMotor.js), then tries again: its clock starts afresh when the flee ends.
// The clock runs on the frames' own seconds, so a paused game pauses it.

export const MINE_LEASH_WAIT_S = 4;
export const MINE_LEASH_FLEE_S = 7;
export const MINE_LEASH_GAP_M = 2.5;
const LEASH_GAIN_M = 1;
const LEASH_PACE = 0.8;

/**
 * @typedef {{ dead?: boolean, ai?: { feet: number[], flies?: boolean, flee: (from: number[], seconds: number, pace?: number) => void, fleeLeft?: number } }} LeashFoe
 */

export function createMineLeash() {
  /** @type {Map<LeashFoe, { from: number, waited: number, fled: boolean }>} */
  const foes = new Map();
  let gone = false;
  return {
    /** A foe the mine stood (a wave's or a stray's); null (a spawn that found no spot) is ignored. */
    track(/** @type {LeashFoe|null|undefined} */ foe) {
      if (gone || !foe?.ai || foes.has(foe)) return;
      foes.set(foe, { from: Infinity, waited: 0, fled: false });
    },
    /** Each frame, with the player's feet and the frame's seconds. */
    frame(/** @type {number[]|null} */ feet, /** @type {number} */ dt) {
      if (gone || !feet) return;
      for (const [foe, w] of foes) {
        const ai = foe.ai;
        if (foe.dead || !ai) { foes.delete(foe); continue; }
        if ((ai.fleeLeft ?? 0) > 0) continue;
        const d = Math.hypot(ai.feet[0] - feet[0], ai.feet[2] - feet[2]);
        // a flee just ended, it walks, it stands on the player's level or it came a metre nearer: the clock starts again
        if (w.fled || ai.flies || Math.abs(ai.feet[1] - feet[1]) < MINE_LEASH_GAP_M || d <= w.from - LEASH_GAIN_M) {
          w.fled = false; w.from = d; w.waited = 0;
          continue;
        }
        if (w.from === Infinity) { w.from = d; continue; }
        w.waited += dt;
        if (w.waited < MINE_LEASH_WAIT_S - 1e-9) continue;
        ai.flee([feet[0], feet[1], feet[2]], MINE_LEASH_FLEE_S, LEASH_PACE);
        w.fled = true;
      }
    },
    /** The mine is left: no foe is touched again. */
    dispose() { gone = true; foes.clear(); },
  };
}
