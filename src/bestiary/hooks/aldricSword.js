// @ts-check
// Sir Aldric the Drowned's first rewards (his file's `rewards`): the item, Aldric's Sword, Restored (a Legendary
// record in bestiary/bossGear.js, known to the item law), and the trophy, Sir Aldric's Helm, a bound helm to hang at
// home. Both are bound to the character who earned them. Card: tools/codex/cards/bestiary-boss-rewards.md.
import { applyRarity, legendaryById } from '../../items/lootRarity.js';
import '../../items/lawShopRows.js';   // registers BOSS_GEAR's records, so legendaryById knows the sword
import { createWeapon } from '../../combat/enemyEquipment.js';
import { setItemFields, mintCondition } from '../../items/itemTemplates.js';
import { ARMOR_ENUM } from '../../combat/enemyEquipment.js';
import { ARMOR_MATERIAL } from '../../items/armorMaterials.js';
import { BOSS_GEAR } from '../bossGear.js';

export const ALDRIC_SWORD_ID = 'aldrics-sword';
export const ALDRIC_HELM_KEY = 'aldric-helm';
export const ALDRIC_HELM_NAME = "Sir Aldric's Helm";

/** The restored sword: its make, Legendary from its own record alone, known and bound. */
export function mintAldricSword(rolls = Math.random) {
  const g = /** @type {any} */ (BOSS_GEAR.find((x) => x.id === ALDRIC_SWORD_ID));
  const base = { group: 'Weapons', ...createWeapon(g.make.templateIndex, g.make.material, rolls) };
  const rec = legendaryById(ALDRIC_SWORD_ID);
  const item = /** @type {any} */ (applyRarity(base, 'legendary', rolls, rec ? [rec] : []));
  item.isIdentified = true;
  item.bound = true;
  return item;
}

/** The trophy: his father's old iron helm, bound, for a stand at home. */
export function mintAldricHelm() {
  const item = /** @type {any} */ (mintCondition(setItemFields({ group: 'Armor', templateIndex: ARMOR_ENUM.Helm, material: ARMOR_MATERIAL.Iron })));
  item.name = ALDRIC_HELM_NAME;
  item.bestiaryKey = ALDRIC_HELM_KEY;
  item.isIdentified = true;
  item.bound = true;
  return item;
}

export default Object.freeze({ item: mintAldricSword, trophies: Object.freeze({ [ALDRIC_HELM_KEY]: mintAldricHelm }) });
