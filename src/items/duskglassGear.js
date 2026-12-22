// @ts-check
// BUNNYFALL (Dusk Dungeons): Duskglass, the step past Daedric. A Duskglass piece is a Daedric piece (material 9, so
// every classic table reads it) made from a `:duskglass` recipe (net/recipeLaw.js DUSKGLASS), with one step more:
// +1 to the weapon's material modifier, +2 armour on plate, +1 on a shield, a quarter more condition, half again the
// worth, and the blue band (characters/dyes.js Duskglass). A leaf module: the combat and armour tables import it.
// Numbers (approved by the owner): docs/notes/dusk-dungeons.md.

export const DUSKGLASS_RECIPE_TAIL = ':duskglass';
export const DUSKGLASS_WEAPON_STEP = 1;
export const DUSKGLASS_PLATE_STEP = 2;
export const DUSKGLASS_SHIELD_STEP = 1;
export const DUSKGLASS_CONDITION = 1.25;
export const DUSKGLASS_VALUE = 1.5;
/** Must equal DYE_COLORS.Duskglass in characters/dyes.js (kept a copy so this file stays a leaf). */
export const DUSKGLASS_DYE = 26;

/** Whether a weapon or armour piece is Duskglass. @param {any} item */
export const isDuskglass = (item) => (item?.group === 'Weapons' || item?.group === 'Armor')
  && typeof item?.recipe === 'string' && item.recipe.endsWith(DUSKGLASS_RECIPE_TAIL) && !item.artifact;

/** The material modifier a Duskglass weapon adds over its Daedric base. @param {any} weapon */
export const duskglassWeaponStep = (weapon) => (weapon?.group === 'Weapons' && isDuskglass(weapon) ? DUSKGLASS_WEAPON_STEP : 0);

/** The armour a Duskglass piece adds over its Daedric base. @param {any} item @param {boolean} shield */
export const duskglassArmourStep = (item, shield) => (item?.group === 'Armor' && isDuskglass(item) ? (shield ? DUSKGLASS_SHIELD_STEP : DUSKGLASS_PLATE_STEP) : 0);
