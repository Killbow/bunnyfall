// Mobile townsfolk talk as the region's People faction under a Province, so the guild greeting ladder never runs
// for them.

import { expandMacroValues } from '../systems/quest/questMacros.js';
import { localizedText, localizedTable } from '../ui/textManager.js';

export const NO_RESPONSE_TEXT_ID = 7205;
export const MIN_NEUTRAL_REACTION = 0;
export const MIN_LIKE_REACTION = 10;
export const MIN_VERY_LIKE_REACTION = 30;
export const REFUSE_TALK_REACTION = -20;

export const OATH_BASE_TEXT_ID = 201;

// %oth reads a FactionRace for a static NPC of any race. The enum entries Skakmat, Orc, Vampire, and Fey are not
// reachable from a player race.
export const OATH_RACE_INDEX = Object.freeze({
  Nord: 0, Khajiit: 1, Redguard: 2, Breton: 3,
  Argonian: 4, WoodElf: 5, HighElf: 6, DarkElf: 7,
});

export function greetingTextId(reactionToPlayer) {
  if (reactionToPlayer >= MIN_VERY_LIKE_REACTION) return 7209;
  if (reactionToPlayer >= MIN_LIKE_REACTION) return 7208;
  if (reactionToPlayer >= MIN_NEUTRAL_REACTION) return 7207;
  return 7206;
}

export const firstName = (name) => (name ?? '').split(' ')[0];

export const honorificOf = (gender) => (gender === 'male' ? localizedText('Sir', 'Sir') : localizedText("Ma'am", "Ma'am"));

export const RACE_DISPLAY_NAME = localizedTable({
  Breton: ['breton', 'Breton'], Redguard: ['redguard', 'Redguard'], Nord: ['nord', 'Nord'], DarkElf: ['darkElf', 'Dark Elf'],
  HighElf: ['highElf', 'High Elf'], WoodElf: ['woodElf', 'Wood Elf'], Khajiit: ['khajiit', 'Khajiit'], Argonian: ['argonian', 'Argonian'],
});
export const raceDisplayName = (race) => RACE_DISPLAY_NAME[String(race ?? '').replace(/\s+/g, '')] ?? race ?? '';

export const oathTextId = (race) => OATH_BASE_TEXT_ID + (OATH_RACE_INDEX[race] ?? OATH_RACE_INDEX.Breton);

export function expandMacros(text, { playerName = '', oath = '', cityName = '', address = null } = {}) {
  return expandMacroValues(text, {
    pcf: known(address) ?? (known(playerName) && firstName(playerName)), pcn: known(playerName), cn: known(cityName), oth: oath,
  });
}

const known = (v) => (v == null || v === '' ? null : v);

export function expandAnswerRecord(raw, {
  playerName = '', oath = '', cityName = '', hint = '', key = '',
  honorific = honorificOf('male'), race = raceDisplayName('Breton'),
  femaleName = null, maleName = null,
  address = null,
} = {}) {
  return expandMacroValues(raw, {
    pcf: known(address) ?? (known(playerName) && firstName(playerName)), pcn: known(playerName), cn: known(cityName), oth: oath,
    hnt: hint, hnt2: hint, key, hnr: honorific, ra: race,
    fn: femaleName, fn2: femaleName, mn: maleName, mn2: maleName,
  });
}

/**
 * @param reaction
 * @param textVariants
 * @param npcRace
 * @param rolls
 * @returns { refused, textId, text }
 */
export function startMobileTalk({ reaction, textVariants, playerName = '', npcRace = 'Breton', cityName = '', rolls = Math.random, address = null }) {
  const pick = (id) => {
    const variants = textVariants(id) ?? [''];
    return variants[Math.floor(rolls() * variants.length)] ?? '';
  };
  if (reaction < REFUSE_TALK_REACTION) {
    return { refused: true, textId: NO_RESPONSE_TEXT_ID, text: pick(NO_RESPONSE_TEXT_ID) };
  }
  const textId = greetingTextId(reaction);
  const raw = pick(textId);
  const oath = raw.includes('%oth') ? pick(oathTextId(npcRace)) : '';
  return { refused: false, textId, text: expandMacros(raw, { playerName, oath, cityName, address }) };
}
