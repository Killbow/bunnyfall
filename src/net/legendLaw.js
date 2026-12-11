// @ts-check
// BUNNYFALL: Legend ranks, the long goal on top of Renown. Shared by the client and the account service: no DOM,
// no network, no clock.
//
// A character earns Legend 1 to 10 one at a time. Each rank opens when its gate is reached and is earned only by
// finishing that chapter of "The Legend of the Bay". Legend 1 to 5 open at Renown 10, 20, 30, 40 and 50. Legend 6 to
// 10 each open after another RENOWN_XP_PER_LEGEND XP past Renown 50 (what Renown 40 to 50 costs), which is why a
// track keeps XP past 50 up to RENOWN_XP_KEEP.
import { renownXpFor, renownForXp, groupedXp, RENOWN_MAX, RENOWN_XP_MAX, RENOWN_XP_PER_LEGEND, RENOWN_XP_KEEP, RENOWN_LEGEND_PAST_MAX } from './renown.js';

export const LEGEND_MAX = 10;
export const LEGEND_RENOWN_GATES = Object.freeze([10, 20, 30, 40, 50]);
export const LEGEND_XP_PER_RANK = RENOWN_XP_PER_LEGEND;

if (LEGEND_RENOWN_GATES.length + RENOWN_LEGEND_PAST_MAX !== LEGEND_MAX || LEGEND_RENOWN_GATES.at(-1) !== RENOWN_MAX) {
  throw new Error('legendLaw: the Renown gates and the ranks past Renown 50 must add up to LEGEND_MAX');
}

/** A stored rank: a whole number from 0 (none yet) to LEGEND_MAX. */
export const legendRankOf = (/** @type {unknown} */ v) => (Number.isSafeInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= LEGEND_MAX ? /** @type {number} */ (v) : 0);

/** The Renown XP a track needs before chapter `rank` opens (rank 1 to LEGEND_MAX). */
export function legendGateXp(/** @type {number} */ rank) {
  const r = Math.max(1, Math.min(LEGEND_MAX, Math.trunc(Number(rank) || 1)));
  const gates = LEGEND_RENOWN_GATES.length;
  return r <= gates ? renownXpFor(LEGEND_RENOWN_GATES[r - 1]) : RENOWN_XP_MAX + (r - gates) * LEGEND_XP_PER_RANK;
}

/** The chapter a track may play next: held + 1 once its gate is reached, else null (also once Legend 10 is held). */
export function legendChapterOpen(/** @type {number} */ xp, /** @type {number} */ held) {
  const next = legendRankOf(held) + 1;
  if (next > LEGEND_MAX) return null;
  const x = Number.isFinite(xp) ? Math.trunc(xp) : 0;
  return x >= legendGateXp(next) ? next : null;
}

/** How a track stands past Renown 50: the XP into the next gate, the XP that gate costs, and the rank it opens. */
export function legendXpProgress(/** @type {number} */ xp) {
  const x = Number.isFinite(xp) ? Math.max(0, Math.min(RENOWN_XP_KEEP, Math.trunc(xp))) : 0;
  if (x < RENOWN_XP_MAX) return null;
  const gates = LEGEND_RENOWN_GATES.length;
  for (let r = gates + 1; r <= LEGEND_MAX; r++) {
    const gate = legendGateXp(r);
    if (x < gate) {
      const from = legendGateXp(r - 1);
      return { rank: r, into: x - from, need: gate - from, frac: (x - from) / (gate - from) };
    }
  }
  return { rank: LEGEND_MAX, into: 0, need: 0, frac: 1 };
}

export function legendXpText(/** @type {number} */ xp) {
  const p = legendXpProgress(xp);
  if (!p) return null;
  if (p.need <= 0) return 'All Legend XP earned';
  return `${groupedXp(p.into)} / ${groupedXp(p.need)} Legend XP`;
}

/** The next total at which a track's standing changes (a Renown level or a Legend gate), or null when none is left. */
export function renownNextMarkXp(/** @type {number} */ xp) {
  const x = Number.isFinite(xp) ? Math.max(0, Math.trunc(xp)) : 0;
  const level = renownForXp(x);
  if (level < RENOWN_MAX) return renownXpFor(level + 1);
  const p = legendXpProgress(x);
  return p && p.need > 0 ? x - p.into + p.need : null;
}

// The titles an account holds for the highest Legend rank any of its characters reached (players.legend_best), read by
// titlesHeld (server-account/src/titles.js). Each rank's chapter adds its title here when it is built.
/** @type {ReadonlyArray<readonly [number, string]>} */
export const LEGEND_TITLES = Object.freeze([
  Object.freeze(/** @type {const} */ ([1, 'unsealed'])),
  Object.freeze(/** @type {const} */ ([2, 'lastverse'])),
  Object.freeze(/** @type {const} */ ([3, 'starbreaker'])),
  Object.freeze(/** @type {const} */ ([4, 'shorer'])),
  Object.freeze(/** @type {const} */ ([5, 'wabbajack'])),
  Object.freeze(/** @type {const} */ ([6, 'relief'])),
  Object.freeze(/** @type {const} */ ([7, 'spellsworn'])),
  Object.freeze(/** @type {const} */ ([8, 'veilbreaker'])),
  Object.freeze(/** @type {const} */ ([9, 'mourner'])),
  Object.freeze(/** @type {const} */ ([10, 'legendofthebay'])),
]);
export const legendTitlesFor = (/** @type {unknown} */ best) => LEGEND_TITLES.filter(([rank]) => legendRankOf(best) >= rank).map(([, id]) => id);

// The auras the same rank grants (aurasHeld, server-account/src/titles.js): Legend 3, 5, 8, 9 and 10 each add one when
// their chapter is built.
/** @type {ReadonlyArray<readonly [number, string]>} */
export const LEGEND_AURAS = Object.freeze([Object.freeze(/** @type {const} */ ([3, 'orreryturning']))]);
export const legendAurasFor = (/** @type {unknown} */ best) => LEGEND_AURAS.filter(([rank]) => legendRankOf(best) >= rank).map(([, id]) => id);
