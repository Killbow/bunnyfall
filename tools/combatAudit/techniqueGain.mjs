// Combat audit (fix plan R6.2, D14a): the sustained gain of a retired weapon technique, the number its item line keeps
// as a passive (src/items/techniqueLegacy.js). Pure: the swing periods come from techniquePeriods.mjs, which measures
// them on the production PlayerWeapon machine in its own process.
//
// One target, plain attacks back to back with the family's reference weapon (period T). Every cooldown C one plain
// attack becomes the technique, which delivers B plain attacks' worth:
//   B = (mult x hits + wounded x WOUNDED_MEAN) x hitFactor
//   mult      techniqueMult(base, value) (techniqueRoster.js), the blow's multiplier on the rolled hit
//   hits      the arrows of a Volley (every arrow counted on the aimed foe: the line's whole budget), else 1
//   wounded   Headsman's Chop: + wounded x the foe's missing health share, WOUNDED_MEAN 0.5 over a fight
//   hitFactor min(HIT_MOST, HIT_REF + toHit) / HIT_REF: the technique's to-hit bonus over a reference 75% plain hit
// sustained gain = (B - 1) x T / C, as a share of plain damage per second.
// Leaving out: the flight time of a leap or dash (the strike is timed to land with it), fatigue, extra targets.

export const HIT_REF = 0.75;
export const HIT_MOST = 0.97;
export const WOUNDED_MEAN = 0.5;
// The reference weapon of each technique family (src/characters/weapons.js templates; 'bare' is hand-to-hand).
export const FAMILY_WEAPON = Object.freeze({ archery: 130, longBlade: 120, shortBlade: 116, axe: 128, blunt: 124, handToHand: 'bare' });

/** @param {any} t a TECHNIQUES row @param {number} value the line's rolled percent */
export function useBudget(t, value) {
  const mult = t.base * (1 + Math.max(0, value | 0) / 100);
  const hit = Math.min(HIT_MOST, HIT_REF + (t.toHit ?? 0) / 100) / HIT_REF;
  return (mult * (t.arrows ?? 1) + (t.wounded ?? 0) * WOUNDED_MEAN) * hit;
}
/** Percent of plain damage per second. @param {any} t @param {number} value @param {number} periodS */
export const sustainedGainPct = (t, value, periodS) => 100 * (useBudget(t, value) - 1) * periodS / t.cooldown;
