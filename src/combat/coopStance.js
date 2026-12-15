// @ts-check
// C2/C3: what a player's pose says about them to their party: crouching (a springboard base) and a raised shield with
// its keep class (cover). One pose field `gd` (net/wire.js validPose): bit 0 crouching, bit 1 guard up, bits 2-3 the
// shield (0 Buckler .. 3 Tower). Left out at 0, so a pose without it keeps its old bytes. Numbers: balance/coop.js.
import { COOP } from './balance/coop.js';
import { DEFENCE } from './balance/defence.js';

const SHIELDS = Object.freeze(Object.keys(DEFENCE.SHIELD_GUARD.keep).map(Number));   // 109 Buckler .. 112 Tower
const S = COOP.SPRING;

/** The pose bits. @param {{ crouching?: boolean, guardUp?: boolean, shield?: number | null }} o */
export function stanceBits({ crouching = false, guardUp = false, shield = null }) {
  const cls = SHIELDS.indexOf(Number(shield));
  return (crouching ? 1 : 0) | (guardUp && cls >= 0 ? 2 | (cls << 2) : 0);
}

/** The pose bits read back: `keep` is the raised shield's share, or null with no guard up. @param {unknown} gd */
export function stanceOf(gd) {
  const n = Number.isInteger(gd) ? /** @type {number} */ (gd) : 0;
  const keep = n & 2 ? /** @type {Record<number, number>} */ (DEFENCE.SHIELD_GUARD.keep)[SHIELDS[(n >> 2) & 3]] : null;
  return { crouching: (n & 1) !== 0, guardUp: (n & 2) !== 0, keep: keep ?? null };
}

/**
 * C3: the crouching party mate a jump from `feet` springs off, or null. `mates`: party mates' poses.
 * @param {number[]} feet @param {{ id: string, feet: number[], gd?: number }[]} mates
 */
export function springBase(feet, mates) {
  let best = null, bestD = Infinity;
  for (const m of mates ?? []) {
    if (!m?.feet || !stanceOf(m.gd).crouching) continue;
    const d = Math.hypot(m.feet[0] - feet[0], m.feet[2] - feet[2]);
    if (d <= S.reachM && Math.abs(m.feet[1] - feet[1]) <= S.levelM && d < bestD) { best = m; bestD = d; }
  }
  return best;
}
