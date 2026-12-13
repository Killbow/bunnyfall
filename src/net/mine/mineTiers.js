// @ts-check
// BUNNYFALL (2026-12-12, depth tiers): A CAVERN'S THREE TIERS - Upper, Deep and Abyss, each a third of its regions
// (cavernLayout.js). The rock plug into the first region of Deep and of Abyss is a Society seal (`seal` on the plan's
// rock: 1 Deep, 2 Abyss), and one more seal shuts Vaskarra's den off from the Abyss. A seal opens at once for a miner
// whose kit ladder rung (`mk`, mineLadder.js) reaches MINE_TIER_RUNG of its tier, and then for everyone until the mine
// turns over; nobody else can break it. Vaskarra stays in reach of everyone: an old Society shaft (a rope) hangs in the
// last Upper hall and drops into the den (mineDenShaft). Deeper tiers call bigger waves and strays and wear faster.
// Pure and engine-free: the plan, the relay and the page all read it.

/** Tier names, by number. */
export const MINE_TIERS = Object.freeze(['upper', 'deep', 'abyss']);
/** The kit ladder rung a seal into each tier asks for: Iron braces for Deep, Rockbreaker for Abyss. */
export const MINE_TIER_RUNG = Object.freeze([0, 1, 3]);
/**
 * What each tier adds: creatures to a wave, creatures to a stray, and stability wear (x).
 * @type {ReadonlyArray<Readonly<{ wave: number, stray: number, wear: number }>>}
 */
export const MINE_TIER_LAW = Object.freeze([
  Object.freeze({ wave: 0, stray: 0, wear: 1 }),
  Object.freeze({ wave: 1, stray: 1, wear: 1.15 }),
  Object.freeze({ wave: 2, stray: 1, wear: 1.3 }),
]);

/** The tier of region `i` of `regionCount`: thirds, so every cavern has all three and at least two Upper regions. */
export const tierOfRegion = (/** @type {number} */ i, /** @type {number} */ regionCount) =>
  Math.max(0, Math.min(2, Math.floor((i * 3) / Math.max(1, regionCount))));

/**
 * The tier of a layout's section `s`; a dome (no `gen: 'cavern'`) is all Upper.
 * @param {{ gen?: string, sections: any[] }} layout @param {number} s
 */
export const mineTierOf = (layout, s) => (layout?.gen === 'cavern' ? tierOfRegion(s, layout.sections.length) : 0);

/** What a rung lets a miner do to a seal of tier `seal`: open it. Without the kit ladder, seals open to anyone. */
export const sealOpensFor = (/** @type {number} */ seal, /** @type {number} */ rung, /** @type {boolean} */ ladderOn) =>
  !ladderOn || rung >= (MINE_TIER_RUNG[seal] ?? Infinity);

/**
 * The den shaft: from the last Upper hall (an index into `layout.halls`) to the den's hall, or null.
 * @param {{ gen?: string, sections: any[], halls?: Array<{ s: number, den?: boolean }> }} layout
 * @returns {{ from: number, to: number } | null}
 */
export function mineDenShaft(layout) {
  const halls = layout?.halls ?? [];
  const to = halls.findIndex((h) => h.den);
  if (to < 0) return null;
  let from = -1;
  halls.forEach((h, i) => { if (!h.den && mineTierOf(layout, h.s) === 0) from = i; });
  return from >= 0 ? { from, to } : null;
}
