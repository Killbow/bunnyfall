// @ts-check
// ONE OPENING POOL (fix plan R1 S3a.8; the curve is R3.1, owner decision D2). What rewards a blow on a foe that faces
// away or has not noticed you adds into one pool, applied once at the core's backstab step: backstab +2, else sneak
// attack +1, never both; the unaware lines (Silent Death, Nocturnal's set, Cheap Shot, Firmament
// unawareDmg) add their share instead of multiplying. The pool's sum passes one smooth curve (balance/offence.js
// openingComposite: whole to +100%, bending towards x3.0), so a sneak attack stays x2 and a backstab lands x2.5. A
// critical on an opened blow adds its bonus into the same pool (R3.2, D3); a weapon technique's multiplier counts
// inside it when an opener landed (the lead's ruling, never below its own value); Blackjack's "takes the blow twice"
// rider takes only what the curve still gives. One weapon lift sits after the curve: the short blade's Opportunist
// (openingAfter), which multiplies an opened blow so the bend cannot flatten it.
import { openingComposite, OPENING_MOST } from './balance/offence.js';

/** Bonuses above one: backstab, sneak, and the pool's asymptote (MOST, never reached). */
export const OPENING = Object.freeze({ BACKSTAB: 2, SNEAK: 1, MOST: OPENING_MOST - 1 });

/**
 * `factor` is the core's opening (with an opening critical's share); `bonus` the pool's sum behind it; `mult` the
 * technique's multiplier and `total` the whole blow over the plain hit. `crit` is the multiplier a critical pooled
 * into `factor` would have had on a plain blow (1 without one), so `factor / crit` is what the opening alone added.
 * `after` is an after-curve multiplier a weapon asked for (openingAfter); `lift` is that multiplier once an opener landed.
 * @typedef {{ unaware: boolean, lines: number, backstab: boolean, sneak: boolean, bonus: number, factor: number, mult: number, total: number, crit: number, after?: number, lift?: number }} Opening
 */

/** @param {boolean} unaware @returns {Opening} */
export function newOpening(unaware = false) {
  return { unaware: !!unaware, lines: 0, backstab: false, sneak: false, bonus: 0, factor: 1, mult: 1, total: 1, crit: 1, after: 1, lift: 1 };
}

/**
 * A multiplier that applies AFTER the curve once an opener (backstab or sneak attack) lands: the short blade's
 * Opportunist (meleeRework.js). Unlike a pooled line it is never flattened by the x3 bend. The largest asked wins.
 * @param {any} info the blow info the weapon blow mods receive @param {number} mult
 */
export function openingAfter(info, mult) {
  const o = info?.opening;
  if (!o || !(mult > 1)) return false;
  o.after = Math.max(o.after ?? 1, mult);
  return true;
}
// The curve as an opened blow sees it: the bend, then the after-curve lift (1 until an opener lands).
const curve = (/** @type {Opening} */ o, /** @type {number} */ bonus) => openingComposite(bonus) * (o.lift ?? 1);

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

/** The pool's sum: the larger of backstab and sneak, plus the unaware lines. @param {Opening} o */
export function openingBonus(o) {
  const lead = o.backstab ? OPENING.BACKSTAB : o.unaware ? OPENING.SNEAK : 0;
  return lead + (o.unaware ? o.lines : 0);
}
/**
 * The opening factor of a landed blow: the pool's sum through the curve (x3.0 asymptote).
 * @param {Opening} o
 */
export const openingFactor = (o) => openingComposite(openingBonus(o));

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
  o.lift = o.backstab || o.sneak ? (o.after ?? 1) : 1;
  o.bonus = openingBonus(o);
  o.factor = curve(o, o.bonus);
  o.total = o.factor * o.mult;
  if (o.sneak) say?.(texts.sneak());
  return o.factor === 1 ? damage : damage * o.factor;
}

/**
 * A critical on a blow an opener already raised: its bonus (multiplier minus one) joins the pool instead of
 * multiplying it. Returns the multiplier to apply to the opened number; without an opener, the critical's own.
 * @param {number} critMult the critical's own multiplier @param {Opening | null | undefined} o
 */
export function criticalOpening(critMult, o) {
  if (!o || !(o.factor > 1) || !(critMult > 1)) return critMult;
  const was = o.factor;
  o.crit = critMult;
  o.bonus += critMult - 1;
  o.factor = Math.max(was, curve(o, o.bonus));
  o.total = o.factor * o.mult;
  return o.factor / was;
}

/**
 * The multiplier a technique applies to the core's (already opened) number: its own `mult`, its bonus pooled with
 * the opening through the curve. Never below the technique's own multiplier.
 * @param {number} mult the technique's blowMult
 * @param {Opening | null | undefined} o
 */
export function techniqueOpening(mult, o) {
  if (!o) return mult;
  o.mult = mult;
  const raw = mult * o.factor;
  o.total = o.factor > 1 ? Math.min(raw, Math.max(mult, curve(o, o.bonus + Math.max(0, mult - 1)))) : raw;
  return o.total / o.factor;
}

/**
 * R6.3 (13 A6 category 6): the multiplier an ability blow applies to the core's opened number. `mult` is the ability's
 * one multiplier (budget, capstone power, a standing Edge Ritual); `situational` its conditional bonuses in plain-blow
 * units (rear, unaware, weak point, execution, counter, low health, marks, weapon and axe openings). They join the
 * core's pool, and pool + `mult - 1` passes the opening curve: never below `mult` (times a critical the core pooled),
 * never above the old product. A capstone past x3 alone gains nothing from an opening.
 * @param {number} mult @param {number} situational @param {Opening | null | undefined} o
 */
export function abilityOpening(mult, situational, o) {
  const factor = o && o.factor > 1 ? o.factor : 1;
  const core = factor > 1 && o ? o.bonus : 0;
  const s = Number.isFinite(situational) && situational > 0 ? situational : 0;
  const raw = factor * (mult + s);
  const pooled = core + s;
  // A critical the core pooled into this opening keeps its own channel here (D3): the floor is the unopened hit.
  const floor = mult * (factor > 1 && o && o.crit > 1 ? o.crit : 1);
  const lift = factor > 1 && o ? (o.lift ?? 1) : 1;
  const total = pooled > 0 ? Math.max(floor, Math.min(raw, openingComposite(pooled + Math.max(0, mult - 1)) * lift)) : raw;
  if (o) { o.mult = mult; o.total = total; }
  return total / factor;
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
/**
 * How much of `share` (a fraction of the blow the rider repeats: plain times the technique) an unaware rider may
 * still add: its share joins the pool and takes what the curve gives over the blow's total.
 * @param {number} share
 */
export function openingRoom(share) {
  if (!_landing || !(share > 0)) return share;
  const o = _landing;
  const m = o.mult > 0 ? o.mult : 1;
  const pooled = curve(o, o.bonus + Math.max(0, o.mult - 1) + share * m);
  return Math.max(0, Math.min(share, (pooled - o.total) / m));
}

/**
 * The blow without its opening (what riders that repeat the blow read): the plain hit times the technique's own mult.
 * @param {number} damage @param {Opening | null | undefined} o
 */
export const plainOfOpening = (damage, o) => (o && o.total > o.mult ? (damage * o.mult) / o.total : damage);

// Dice100.SuccessRoll as formulas.js dice100: a 1..100 roll at or below the chance.
const dice = (/** @type {number} */ chance, /** @type {number} */ r01) => Math.floor(r01 * 100) + 1 <= chance;
