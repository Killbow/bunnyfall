// @ts-check
// Spells that the Item Maker can lay as Cast When Held but that SPELLS.STD does not hold: Bunnyfall's own Clairvoyance
// and Featherweight. A piece stores a classic one-byte param, so each gets a negative param that no SPELLS.STD index
// uses (they run 1 to 99, and -1 is the "no setting" param). A leaf over bunnySpellLaw.js, so enchantments.js can read
// it without pulling in the spell maker.

import { CLAIRVOYANCE_TYPE, FEATHERWEIGHT_TYPE } from './bunnySpellLaw.js';

export const ITEM_SPELL_PARAM = Object.freeze({ clairvoyance: -100, featherweight: -101 });

// Icons and settings match the ready-made spells in bunnySpells.js; a held effect lasts as long as the piece is worn,
// so its duration only shows on the spell card.
const SETTINGS = Object.freeze({
  durationBase: 1, durationMod: 1, durationPerLevel: 1, chanceBase: 1, chanceMod: 1, chancePerLevel: 1,
  magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1,
});
const EMPTY = Object.freeze({ ...SETTINGS, type: -1, subType: -1 });
const ROWS = Object.freeze({
  [ITEM_SPELL_PARAM.clairvoyance]: { name: 'Clairvoyance', icon: 75, type: CLAIRVOYANCE_TYPE },
  [ITEM_SPELL_PARAM.featherweight]: { name: 'Featherweight', icon: 81, type: FEATHERWEIGHT_TYPE },
});

/**
 * The spell record a Cast When Held param of this module names, made fresh each call, or null.
 * @param {number} param
 */
export function itemOnlySpell(param) {
  const row = Object.hasOwn(ROWS, param) ? ROWS[/** @type {keyof typeof ROWS} */ (param)] : null;
  if (!row) return null;
  return {
    name: row.name, element: 4, rangeType: 0, icon: row.icon, cost: 0, index: param, custom: true,
    effects: [{ ...SETTINGS, type: row.type, subType: 255 }, { ...EMPTY }, { ...EMPTY }],
  };
}

/**
 * The spell a Cast When Held piece casts: one of this module's, else the SPELLS.STD record.
 * @param {number} param
 * @param {Map<number, any>|null|undefined} spellsByIndex
 */
export const heldSpellRecord = (param, spellsByIndex) => itemOnlySpell(param) ?? spellsByIndex?.get?.(param) ?? null;
