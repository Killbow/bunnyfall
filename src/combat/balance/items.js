// @ts-check
// R5.3 (fix plan R5.3, 13 C7 / A6 / A7): THE ITEM NUMBERS - what one piece may add to a blow, what a worn set of pieces
// may add together, and what an artifact may pay back. They live in this leaf, with no import, because lootRarity.js,
// lootPowers.js (which imports lootRarity.js), heirloom.js and artifactEffects.js all read them; balanceConfig.js shows
// them as BALANCE.ITEMS.

export const ITEMS = Object.freeze({
  // A weapon's roll stage (its affix and gem damage lines, its heirloom generations, its craft hardness) is at most
  // x2.0 over the template roll: the owner's gear budget (13 Part A A4) for what one piece does before the blow
  // composite. The heirloom, the last factor of the stage, takes what the other two leave (heirloom.js).
  ROLL_MOST: 2.0,
  // A worn-together cap per loot line kind: the sum of every worn piece's lines counts up to this (lootPowers.js reads
  // them; the item card names them, EQP-08). Thorns are points back a hit, the rest percents.
  WEARER_CAPS: Object.freeze({ thorns: 10, leech: 10, focus: 30, castSpeed: 30, potency: 30, wellspring: 10 }),
  // An artifact's reflection (Ring of Namira) pays back at most this share of the blow that struck, never the last
  // point of the striker's health (13 A6 row 11: a reflect is a rider, at most half its parent; EQP-09).
  REFLECT_MOST: 0.5,
  EXTRA_SPELL_POINTS_CAP: Object.freeze({ base: 150, perLevel: 10, max: 600 }),
});

/** Returns the maximum bonus magicka granted by ExtraSpellPoints items at `level`. */
export function extraSpellPointsCap(level) {
  const lv = Math.max(1, Math.trunc(Number(level) || 1));
  const c = ITEMS.EXTRA_SPELL_POINTS_CAP;
  return Math.min(c.max, c.base + c.perLevel * lv);
}
