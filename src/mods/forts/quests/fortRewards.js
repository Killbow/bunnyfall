// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, the unique rewards (FortRewards.cs): the Sword of Vocco, a Legendary record
// (fortGear.js) minted the way the bosses' first rewards are (bestiary/hooks/aldricSword.js), known and bound.
import { applyRarity, legendaryById } from '../../../items/lootRarity.js';
import '../../../items/lawShopRows.js';   // registers FORT_GEAR, so legendaryById knows the sword
import { createWeapon } from '../../../combat/enemyEquipment.js';
import { FORT_GEAR, VOCCO_SWORD_ID } from './fortGear.js';

/** The Duke's sword for the Vocco ending (null if its record is missing). */
export function makeSwordOfVocco(/** @type {any} */ _player = null, rolls = Math.random) {
  const g = /** @type {any} */ (FORT_GEAR.find((x) => x.id === VOCCO_SWORD_ID));
  const rec = legendaryById(VOCCO_SWORD_ID);
  if (!g || !rec) return null;
  const base = { group: 'Weapons', ...createWeapon(g.make.templateIndex, g.make.material, rolls) };
  const item = /** @type {any} */ (applyRarity(base, 'legendary', rolls, [rec]));
  item.isIdentified = true;
  item.bound = true;
  return item;
}
