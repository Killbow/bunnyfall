// @ts-check
// BUNNYFALL R6.2 (fix plan, owner decision D14a): weapon techniques are retired. A technique line already on an item
// stays in the save and stays lawful (no item-law change), and is read here as a passive of equal budget: "+N% damage"
// on that item's own blows against foes (a Gauntlets line: bare-handed blows), in the loot registry of the gear
// category (lootPowers.js lootBlow, powerCeiling.js blowRoom). New drops no longer roll the line (lootRarity.js).
//
// N is the technique's measured sustained gain: what it added to plain damage per second on one target, its multiplier
// over one plain attack once per cooldown, with the family's reference attack period measured on the production
// machine (tools/combatAudit/techniqueGain.mjs, techniquePeriods.mjs --table). Each id and band holds the gain at the
// band's two ends; a value inside the band reads on the straight line between them (the gain is linear in the value).
// tools/combatAudit/itemProgression.mjs (case techniqueLegacy) checks every line against a fresh measurement.

import { techniqueById, TECHNIQUE_BANDS } from '../combat/technique/techniqueRoster.js';
import { isBallistaItem } from '../characters/heavyGearIds.js';

/** Percent of plain damage per second at each band's [low, high] value. */
export const TECHNIQUE_PASSIVE = Object.freeze({
  volley: Object.freeze({ magic: [18.64, 21.25], rare: [21.25, 25.15], legendary: [25.15, 30.35] }),
  pierce: Object.freeze({ magic: [3.61, 5.27], rare: [5.27, 7.77], legendary: [7.77, 11.1] }),
  leap: Object.freeze({ magic: [5.99, 7.22], rare: [7.22, 9.06], legendary: [9.06, 11.53] }),
  whirlwind: Object.freeze({ magic: [2.17, 3.17], rare: [3.17, 4.67], legendary: [4.67, 6.67] }),
  shadowstep: Object.freeze({ magic: [4.83, 6.06], rare: [6.06, 7.91], legendary: [7.91, 10.37] }),
  lunge: Object.freeze({ magic: [3.52, 4.72], rare: [4.72, 6.53], legendary: [6.53, 8.93] }),
  cleave: Object.freeze({ magic: [5.57, 7.14], rare: [7.14, 9.49], legendary: [9.49, 12.62] }),
  execute: Object.freeze({ magic: [10.94, 12.3], rare: [12.3, 14.33], legendary: [14.33, 17.03] }),
  slam: Object.freeze({ magic: [0.98, 1.76], rare: [1.76, 2.95], legendary: [2.95, 4.52] }),
  crush: Object.freeze({ magic: [10.26, 12.07], rare: [12.07, 14.79], legendary: [14.79, 18.41] }),
  kick: Object.freeze({ magic: [5.01, 6.14], rare: [6.14, 7.84], legendary: [7.84, 10.11] }),
  haymaker: Object.freeze({ magic: [11.03, 12.81], rare: [12.81, 15.48], legendary: [15.48, 19.04] }),
});

const BANDS = /** @type {const} */ (['magic', 'rare', 'legendary']);
/** The band a value reads in: the bands share their ends, where both give the same number. @param {number} value */
export function techniqueBandOf(value) {
  for (const b of BANDS) if (value <= TECHNIQUE_BANDS[b][1]) return b;
  return 'legendary';
}

/**
 * The passive percent a technique line converts to, before any ceiling. 0 for anything that is not a technique.
 * @param {string} id @param {number} value
 */
export function techniquePassivePct(id, value) {
  const row = typeof id === 'string' && Object.hasOwn(TECHNIQUE_PASSIVE, id) ? TECHNIQUE_PASSIVE[/** @type {keyof typeof TECHNIQUE_PASSIVE} */ (id)] : null;
  if (!row || !Number.isFinite(value) || value < 1) return 0;
  const band = techniqueBandOf(value);
  const [lo, hi] = TECHNIQUE_BANDS[band], [at, to] = row[band];
  return Math.max(0, at + ((to - at) * (value - lo)) / (hi - lo));
}

// A Royal Ballista never took a technique (every shaft bursts, RNG-03), so its line was worth nothing and stays so.
/** @param {any} line an affix `{ id: 'technique', param, value }` @param {any} [item] the piece it is on */
export function techniqueLinePct(line, item = null) {
  if (line?.id !== 'technique' || isBallistaItem(item)) return 0;
  return techniquePassivePct(line.param, line.value);
}

const shown = (pct) => (Math.round(pct * 10) / 10).toString();
export const TECHNIQUE_RETIRED_NOTE = 'A retired weapon technique, now always on against foes.';
/** The item card's words for a line. @param {any} line @param {any} [item] */
export function techniqueLineLabel(line, item = null) {
  const name = techniqueById(line?.param)?.name ?? 'Technique';
  const bare = line?.param === 'kick' || line?.param === 'haymaker';
  return `${name}: +${shown(techniqueLinePct(line, item))}% damage${bare ? ' bare-handed' : ''}`;
}
