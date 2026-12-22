// @ts-check
// The shadow hunters' first rewards (their files' `rewards`): no power, only looks and keepsakes. The item is the
// hunter's garment, a bound cloak or robe in its own dye, and the trophy a keepsake for a shelf at home. The garment
// follows the character's body, as Nyx's do. Card: tools/codex/cards/shadow-hunts.md.
import { setItemFields, mintCondition } from '../../items/itemTemplates.js';
import { createWeapon } from '../../combat/enemyEquipment.js';
import { WEAPON_MATERIALS } from '../../characters/weapons.js';
import { DYE_COLORS } from '../../characters/dyes.js';

/** Each hunter's garment: men's and women's templates, its dye and its name. */
export const HUNT_GARMENTS = Object.freeze({
  'shadow-hunter-ysolde': Object.freeze({ templates: [155, 192], dye: DYE_COLORS.Grey, name: "Lampkiller's Cloak" }),
  'shadow-hunter-harrow': Object.freeze({ templates: [154, 191], dye: DYE_COLORS.DarkBrown, name: 'Greycoat' }),
  'shadow-hunter-maudrey': Object.freeze({ templates: [163, 200], dye: DYE_COLORS.White, name: 'Ashen Robes' }),
});

const bound = (/** @type {any} */ item, /** @type {string} */ name, /** @type {string} */ key) => Object.assign(item, { name, bestiaryKey: key, isIdentified: true, bound: true });

/** A hunter's garment for a body. @param {any} [_rolls] @param {{ slug?: string, gender?: string }} [who] */
export function mintHuntGarment(_rolls, { slug = '', gender = 'male' } = {}) {
  const g = /** @type {any} */ (HUNT_GARMENTS)[slug];
  if (!g) return null;
  const female = gender === 'female';
  const item = mintCondition(setItemFields({ group: female ? 'WomensClothing' : 'MensClothing', templateIndex: g.templates[female ? 1 : 0], dye: g.dye, variant: 0 }));
  return bound(item, g.name, `${slug}-garment`);
}

/** Ysolde's snuffer: the iron dagger she put out lamps with. */
const ysoldeSnuffer = () => bound({ group: 'Weapons', ...createWeapon(113, WEAPON_MATERIALS.Iron) }, "Ysolde's Snuffer", 'ysolde-snuffer');
/** Harrow's bow: the plain short bow he carried for Veyl's order. */
const harrowBow = () => bound({ group: 'Weapons', ...createWeapon(129, WEAPON_MATERIALS.Iron) }, "Harrow's Old Bow", 'harrow-bow');
/** Maudrey's beads: the prayer beads she counted confessions on. */
const maudreyBeads = () => bound(mintCondition(setItemFields({ group: 'ReligiousItems', templateIndex: 258 })), "Sister Maudrey's Beads", 'maudrey-beads');

export default Object.freeze({ item: mintHuntGarment, trophies: Object.freeze({ 'ysolde-snuffer': ysoldeSnuffer, 'harrow-bow': harrowBow, 'maudrey-beads': maudreyBeads }) });
