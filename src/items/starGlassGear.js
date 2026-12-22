// @ts-check
// BUNNYFALL (Dusk Dungeons): Star Glass, the step past Daedric. A Star Glass piece is a Daedric piece (material 9, so
// every classic table reads it) made from a `:starglass` recipe (net/recipeLaw.js STAR_GLASS), with one step more:
// +1 to the weapon's material modifier, +2 armour on plate, +1 on a shield, a quarter more condition, half again the
// worth, and the blue band (characters/dyes.js StarGlass). A leaf module: the combat and armour tables import it.
// Numbers for the owner's review: docs/notes/dusk-dungeons.md.

export const STAR_GLASS_RECIPE_TAIL = ':starglass';
export const STAR_GLASS_WEAPON_STEP = 1;
export const STAR_GLASS_PLATE_STEP = 2;
export const STAR_GLASS_SHIELD_STEP = 1;
export const STAR_GLASS_CONDITION = 1.25;
export const STAR_GLASS_VALUE = 1.5;
/** Must equal DYE_COLORS.StarGlass in characters/dyes.js (kept a copy so this file stays a leaf). */
export const STAR_GLASS_DYE = 26;

/** Whether a weapon or armour piece is Star Glass. @param {any} item */
export const isStarGlass = (item) => (item?.group === 'Weapons' || item?.group === 'Armor')
  && typeof item?.recipe === 'string' && item.recipe.endsWith(STAR_GLASS_RECIPE_TAIL) && !item.artifact;

/** The material modifier a Star Glass weapon adds over its Daedric base. @param {any} weapon */
export const starGlassWeaponStep = (weapon) => (weapon?.group === 'Weapons' && isStarGlass(weapon) ? STAR_GLASS_WEAPON_STEP : 0);

/** The armour a Star Glass piece adds over its Daedric base. @param {any} item @param {boolean} shield */
export const starGlassArmourStep = (item, shield) => (item?.group === 'Armor' && isStarGlass(item) ? (shield ? STAR_GLASS_SHIELD_STEP : STAR_GLASS_PLATE_STEP) : 0);
