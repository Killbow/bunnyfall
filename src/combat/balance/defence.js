// @ts-check
// R4 (fix plan R4.1, 13 WP-21 defence half, owner decision D2): THE DEFENCE NUMBERS - every bound R4 puts on the
// defending side, as one frozen table and the curves they use. A leaf like ./offence.js: its readers
// (src/combat/core/playerDoor.js) sit under modules balanceConfig.js imports.
import { hyperbolicAboveKnee } from './offence.js';

export const DEFENCE = Object.freeze({
  // R4.1 (D2, 13 A3/A5): the player's guards compose into one keep (percentage guard registries, shield-block share,
  // racial guard, Bulwark, evasions as expected value) and that keep passes a smooth floor: a keep down to `kneeKeep`
  // stays whole; below it the curve bends towards `floor` and reaches it only when nothing would get through.
  // The curve works on -ln(keep), where multiplying guards add, with the same hyperbola as the offence composite.
  GUARD: Object.freeze({ floor: 0.15, kneeKeep: 0.40 }),
});

const GUARD_KNEE_X = -Math.log(DEFENCE.GUARD.kneeKeep);
const GUARD_SPAN_X = Math.log(DEFENCE.GUARD.kneeKeep / DEFENCE.GUARD.floor);

/** A keep through the log-space curve: whole down to the knee, then bending towards the knee's keep x e^-span. */
const bentKeep = (/** @type {number} */ keep, /** @type {number} */ kneeX, /** @type {number} */ spanX) => {
  if (!(keep < 1)) return Number.isFinite(keep) ? keep : 1;
  if (!(keep > 0)) return Math.exp(-(kneeX + spanX));
  return Math.exp(-hyperbolicAboveKnee(-Math.log(keep), kneeX, spanX));
};

/**
 * R4.1: the composite guard keep after the floor. Monotone, whole down to 0.40, never under 0.15 (0.15 only for a keep
 * of 0). A keep above 1 (a penalty such as Atronach's Pact) passes unchanged.
 * @param {number} rawKeep  the product of every guard's keep, evasion as expected value
 */
export const guardComposite = (rawKeep) => bentKeep(rawKeep, GUARD_KNEE_X, GUARD_SPAN_X);

/** The asymptote, for readers that show or check it. */
export const GUARD_FLOOR = DEFENCE.GUARD.floor;
