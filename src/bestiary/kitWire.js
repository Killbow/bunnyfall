// @ts-check
// A kit blow's bullet pattern: the owner stamps a fresh seed on a blow whose move fires one, the wire carries it as
// `wz` (ai/puppetBlows.js), and a puppet stamps the same seed, so both build the same shots (bestiary/patterns.js).
// Card: tools/codex/cards/bestiary-moves-and-combos.md.
import { kitFileOf } from './registry.js';

/** The pattern a file's move fires (a move fires the same pattern wherever the file uses it), or null.
 *  @param {any} file @param {string} move */
export function patternOfMove(file, move) {
  const combos = [...(file?.fight?.combos ?? []), ...(file?.boss?.phases ?? []).flatMap((p) => p.combos ?? [])];   // a boss's phases too
  for (const c of combos) for (const s of c.steps) if (s.move === move && s.pattern) return s.pattern;
  return null;
}

/** The owner's stamp on a blow it begins. @param {any} b @param {any} ent @param {() => number} [roll] */
export function kitStampBlow(b, ent, roll = Math.random) {
  const p = b ? patternOfMove(kitFileOf(ent), b.kind) : null;
  if (!p) return b;
  b.pattern = p; b.seed = Math.floor(roll() * 0x100000000) >>> 0;
  return b;
}

/** A puppet's stamp from the wire's seed. @param {any} b @param {any} ent @param {number|undefined} seed */
export function kitBlowPattern(b, ent, seed) {
  const p = b && Number.isInteger(seed) ? patternOfMove(kitFileOf(ent), b.kind) : null;
  if (p) { b.pattern = p; b.seed = /** @type {number} */ (seed) >>> 0; }
  return b;
}
