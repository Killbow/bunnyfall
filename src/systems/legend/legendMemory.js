// @ts-check
// BUNNYFALL: what a character's Legend chapters remember of each other. A quest file's choices end with the quest, so a
// later chapter cannot read an earlier one's (James's badge in chapter 1, read again in chapter 6). Two quest lines,
// registered beside the others in legendActions.js:
//   legend keep <branch>     remember this quest's own choice <branch> (as its value), for the character
//   legend recall <branch>   set this quest's choice <branch> to what was remembered, or `unknown`
// Kept per character in the save, under LEGEND_MEMORY_VENDOR. A character who finished a chapter before it kept its
// choice reads `unknown`, and the later chapter offers words for that too.
import { registerModSaveData } from '../../saves/modSaveData.js';

export const LEGEND_MEMORY_VENDOR = 'bunnyfall-legend-memory';
export const LEGEND_MEMORY_MAX = 32;
export const LEGEND_UNKNOWN = 'unknown';
const WORD = /^[a-z][a-z0-9-]{0,31}$/;

/** @type {Map<string, string>} */
const kept = new Map();

/** Remember `value` under `key`; false when either is not a plain word or the book is full. */
export function legendRemember(/** @type {unknown} */ key, /** @type {unknown} */ value) {
  if (typeof key !== 'string' || typeof value !== 'string' || !WORD.test(key) || !WORD.test(value)) return false;
  if (!kept.has(key) && kept.size >= LEGEND_MEMORY_MAX) return false;
  kept.set(key, value);
  return true;
}
/** What was remembered under `key`, or null. */
export const legendRecall = (/** @type {unknown} */ key) => (typeof key === 'string' ? kept.get(key) ?? null : null);

/** The save's record, read back field by field; anything else is forgotten. @param {any} r */
export function restoreLegendMemory(r) {
  kept.clear();
  const o = r && typeof r === 'object' && r.kept && typeof r.kept === 'object' ? r.kept : {};
  for (const [k, v] of Object.entries(o)) legendRemember(k, v);
}

registerModSaveData(LEGEND_MEMORY_VENDOR, {
  newSaveData: () => ({ kept: {} }),
  getSaveData: () => ({ kept: Object.fromEntries(kept) }),
  restoreSaveData: restoreLegendMemory,
  newGame: () => { kept.clear(); },
});
