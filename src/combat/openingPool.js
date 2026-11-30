// @ts-check
// ONE OPENING POOL (fix plan R1 S3a.8, interim until R3's opening cap). What rewards a blow on a foe that faces away
// or has not noticed you adds into one pool, applied once at the core's backstab step, capped at x4 over the plain hit:
// backstab +2 (x3), else sneak attack +1 (x2), never both; the unaware lines (short blades, Silent Death, Nocturnal's
// set, Cheap Shot, Firmament unawareDmg) add their share instead of multiplying. Blackjack's "takes the blow twice"
// rider takes only the room left. A weapon technique's multiplier counts inside the same x4 when an opener landed (the
// lead's ruling): an opening Blackjack (x1.4) lands at most x4 over the plain hit; on an aware foe it keeps its x1.4.

export const OPENING = Object.freeze({ BACKSTAB: 2, SNEAK: 1, MOST: 3 });

/**
 * `factor` is the core's opening; `mult` the technique's multiplier and `total` the whole blow over the plain hit.
 * @typedef {{ unaware: boolean, lines: number, backstab: boolean, sneak: boolean, factor: number, mult: number, total: number }} Opening
 */

/** @param {boolean} unaware @returns {Opening} */
export function newOpening(unaware = false) {
  return { unaware: !!unaware, lines: 0, backstab: false, sneak: false, factor: 1, mult: 1, total: 1 };
}

/**
 * An "unaware" line pays into the blow's pool when the blow carries one, and returns true; with no pool (estimates,
 * callers outside the core) it returns false and the line applies on its own as before.
 * @param {any} info the blow info the weapon blow mods receive
 * @param {number} share the line's bonus as a fraction (+50% -> 0.5)
 */
export function poolOpening(info, share) {
  const o = info?.opening;
  if (!o || !info.unaware) return false;
  if (Number.isFinite(share) && share > 0) o.lines += share;
  return true;
}

/**
 * The opening factor of a landed blow: the larger of backstab and sneak, plus the unaware lines, capped at x4.
 * @param {Opening} o
 */
export function openingFactor(o) {
  const lead = o.backstab ? OPENING.BACKSTAB : o.unaware ? OPENING.SNEAK : 0;
  const lines = o.unaware ? o.lines : 0;
  return 1 + Math.min(OPENING.MOST, lead + lines);
}

/**
 * The core's backstab step, pooled: rolls the backstab as DFU does (only above level 1), then applies the opening once.
 * @param {number} damage the plain landed hit @param {number} backstabbingLevel @param {() => number} rolls
 * @param {((text: string) => void) | null} say @param {Opening} o
 * @param {{ backstab: () => string, sneak: () => string }} texts
 */
export function openingBlow(damage, backstabbingLevel, rolls, say, o, texts) {
  if (backstabbingLevel > 1 && dice(backstabbingLevel, rolls())) {
    o.backstab = true;
    say?.(texts.backstab());
  }
  if (!(damage > 0)) return damage;
  o.sneak = !o.backstab && o.unaware;
  o.factor = openingFactor(o);
  o.total = o.factor * o.mult;
  if (o.sneak) say?.(texts.sneak());
  return o.factor === 1 ? damage : damage * o.factor;
}

/**
 * The multiplier a technique applies to the core's (already opened) number: its own `mult`, cut so that the opening
 * and the technique together stay within x4 over the plain hit. Never below the technique's own multiplier.
 * @param {number} mult the technique's blowMult
 * @param {Opening | null | undefined} o
 */
export function techniqueOpening(mult, o) {
  if (!o) return mult;
  o.mult = mult;
  const raw = mult * o.factor;
  o.total = o.factor > 1 ? Math.min(raw, Math.max(mult, 1 + OPENING.MOST)) : raw;
  return o.total / o.factor;
}

// The blow whose riders are being told. A rider that repeats the blow on the same unaware condition (Cutthroat's
// Blackjack, "takes the blow twice") is an unaware line too: it pays only what room the pool has left.
/** @type {Opening | null} */
let _landing = null;
/**
 * Tell a landed blow's riders with its opening in reach of `openingRoom`.
 * @template T @param {Opening | null} o @param {() => T} fn @returns {T}
 */
export function withLanding(o, fn) {
  const was = _landing;
  _landing = o;
  try { return fn(); } finally { _landing = was; }
}
/** How much of `share` (a fraction of the plain blow) an unaware rider may still add. @param {number} share */
export function openingRoom(share) {
  if (!_landing) return share;
  const o = _landing;
  return Math.max(0, Math.min(share, (1 + OPENING.MOST - o.total) / (o.mult > 0 ? o.mult : 1)));
}

/**
 * The blow without its opening (what riders that repeat the blow read): the plain hit times the technique's own mult.
 * @param {number} damage @param {Opening | null | undefined} o
 */
export const plainOfOpening = (damage, o) => (o && o.total > o.mult ? (damage * o.mult) / o.total : damage);

// Dice100.SuccessRoll as formulas.js dice100: a 1..100 roll at or below the chance.
const dice = (/** @type {number} */ chance, /** @type {number} */ r01) => Math.floor(r01 * 100) + 1 <= chance;
