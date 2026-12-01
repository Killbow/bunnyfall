// @ts-check
// R2 (fix plan R2.3, 13 A5/A8): THE DAMAGE PACKET - one object per damage event (blow, arrow, rider, cleave share,
// echo, splash), carrying its base number, its flags and the ordered terms that turn the base into what reaches a
// door. Each term names a registrant of modifiers.js (and so an A6 category) and an exact arithmetic step, so
// `resolveDamage` reproduces today's order and rounding step by step: R2 changes no number. The categories are
// recorded, never capped; R3 caps them here when balanceConfig.js `enforce` turns on. This module imports only the
// leaf modifiers.js: formulas.js imports it, and balanceConfig.js reads modules that import formulas.js.
import { modifierCategory } from './modifiers.js';

/**
 * @typedef {object} PacketTerm
 * @property {string} id  a registrant of modifiers.js
 * @property {'scale'|'ratio'|'mul'|'div'|'fn'} op
 *   scale: `d = round(d * k)`, or `max(1, round(d * k))` with `floor1`; applied when `when(d)` holds (else when `d > 0`
 *   or, without `positive`, always); `k` may be a function, read only when the step applies;
 *   ratio: `d = (d * k) / den`; mul: `d = d * k`; div: `d = d / k`; fn: `d = fn(d)` (a registry that composes itself)
 * @property {number | (() => number)} [k]
 * @property {(d: number) => boolean} [when]
 * @property {number} [den]
 * @property {boolean} [floor1]
 * @property {boolean} [positive]
 * @property {(d: number) => number} [fn]
 */
/**
 * @typedef {object} DamagePacket
 * @property {number} base
 * @property {PacketTerm[]} terms
 * @property {string} kind  'melee' | 'arrow' | 'spell' | ...
 * @property {string|null} source  what made it (a rider's name, 'cleave', 'echo', ...)
 * @property {boolean} secondary  a rider, cleave, echo or splash: no further riders (13 A6 row 11)
 * @property {boolean} whole  a kill, not a blow
 * @property {boolean} peer  a joiner's, applied by this owner
 * @property {number|null} cast  the cast id (ENM-16)
 * @property {number|null} [result]  what resolveDamage returned
 */

/**
 * @param {number} base
 * @param {{ kind?: string, source?: string|null, secondary?: boolean, whole?: boolean, peer?: boolean, cast?: number|null }} [flags]
 * @returns {DamagePacket}
 */
export function makePacket(base, { kind = 'melee', source = null, secondary = false, whole = false, peer = false, cast = null } = {}) {
  return { base, terms: [], kind, source, secondary, whole, peer, cast, result: null };
}

/**
 * Append a term; its id must be registered (modifiers.js), so every step has a category.
 * @param {DamagePacket} packet
 * @param {PacketTerm} term
 */
export function addTerm(packet, term) {
  if (modifierCategory(term.id) == null) throw new Error(`damagePacket: unregistered term ${term.id}`);
  packet.terms.push(term);
  return packet;
}

/**
 * The one resolution: base through every term in order. Returns the number the source hands its door.
 * @param {DamagePacket} packet
 */
export function resolveDamage(packet) {
  let d = packet.base;
  for (const t of packet.terms) {
    switch (t.op) {
      case 'scale': {
        if (!(t.when ? t.when(d) : (!t.positive || d > 0))) break;
        const k = typeof t.k === 'function' ? t.k() : t.k;
        d = t.floor1 ? Math.max(1, Math.round(d * k)) : Math.round(d * k);
        break;
      }
      case 'ratio': d = (d * /** @type {number} */ (t.k)) / t.den; break;
      case 'mul': d = d * /** @type {number} */ (t.k); break;
      case 'div': d = d / /** @type {number} */ (t.k); break;
      case 'fn': d = t.fn(d); break;
      default: throw new Error(`damagePacket: unknown op ${t.op}`);
    }
  }
  packet.result = d;
  return d;
}

/** A secondary packet (rider, cleave share, echo, splash) from a parent blow's number. */
export const secondaryPacket = (/** @type {number} */ base, /** @type {string} */ source, kind = 'melee') => makePacket(base, { kind, source, secondary: true });
