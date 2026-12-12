// @ts-check
// R4.2 (fix plan R4.2, 13 C4 and A5, spec A RT-05; STA-02): THE GLANCE - Dodging and Agility turn a foe's landed blow
// on the player into a glance (a quarter of it lands) instead of moving PCAAO's to-hit sum. Worn armour weight gates
// it (`1 - wornArmourKg / 28`): unarmoured and leather characters glance, plate does not. The numbers and the chance
// curve are `DEFENCE.GLANCE` / `glanceChance` in src/combat/balance/defence.js; the formula tail rolls it
// (formulas.js calculateAttackDamage), so both attack cores and every host see the same glance.
import { DEFENCE, glanceChance, GLANCE_MOST } from './balance/defence.js';
import { skillValue, SKILLS } from '../characters/skills.js';
import { liveStat } from '../characters/statMods.js';
import { equipTableOf } from '../characters/equip.js';
import { effectiveUnitWeightInKg } from '../items/inventory.js';
import { afterimageGlance } from './abilities/afterimages.js';
import { kitGlanceBonus, kitGlanced } from './kits/kitHooks.js';

/** Kilograms of armour (shields included) the entity wears. @param {any} entity */
export function wornArmourKg(entity) {
  const seen = new Set();
  let kg = 0;
  for (const it of Object.values(equipTableOf(entity) ?? {})) {
    if (!it || it.group !== 'Armor' || seen.has(it)) continue;
    seen.add(it);
    kg += effectiveUnitWeightInKg(it) || 0;
  }
  return kg;
}

/** The chance a foe's landed blow glances off this player (0..GLANCE_MOST). @param {any} entity */
// Iron Body (kits/handToHand.js) adds to it while bare-handed and moving.
export const playerGlanceChance = (entity) => Math.min(GLANCE_MOST,
  glanceChance(skillValue(entity, SKILLS.Dodging), liveStat(entity, 'agility'), wornArmourKg(entity)) + kitGlanceBonus(entity));

/**
 * A foe's landed blow at the player after the glance roll: unchanged, or `DEFENCE.GLANCE.share` of it (at least 1).
 * A player's blow, a blow at a foe or a peer, and a blow that did no damage draw no roll.
 * @param {any} attacker @param {any} target @param {number} damage @param {() => number} [rolls]
 * @param {{ glanced?: boolean }} [notes]
 */
export function glanceBlow(attacker, target, damage, rolls = Math.random, notes = null) {
  if (!(damage > 0) || !target?.isPlayer || target.peer || !attacker || attacker.isPlayer || attacker.peer) return damage;
  const chance = playerGlanceChance(target);
  if (!(chance > 0) || !(rolls() < chance)) return damage;
  if (notes) notes.glanced = true;
  afterimageGlance(target);   // a glance gives back a short blade afterimage (afterimages.js)
  kitGlanced(target);         // and builds hand-to-hand Momentum (kits/handToHand.js)
  return Math.max(1, Math.round(damage * DEFENCE.GLANCE.share));
}
