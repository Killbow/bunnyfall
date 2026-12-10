// @ts-check

import { ENCHANTMENT_TYPES as T } from '../formats/magicDef.js';
import { enchantmentParamName } from '../magic/enchantmentCatalogue.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { localizedText, localizedTextList } from '../ui/textManager.js';
import { spellRecordOfIndex } from './loot.js';
import { strikeLevelNote } from './strikeLevel.js';

export const itemPowers = () => localizedTextList('itemPowers', [
  'Cast when used:', 'Cast when held:', 'Cast when strikes:', 'Extra spell pts', 'Potent vs',
  'Regens health', 'Vampiric effect', 'Increased weight allowance', 'Repairs objects', 'Absorbs spells',
  'Enhances skill', 'Feather weight', 'Strengthens armor', 'Improves talents', 'Good rep with',
  'Soul bound', 'Item deteriorates', 'User takes damage', 'Vision problems', 'Walking problems',
  'Low damage vs', 'Health leech', 'Bad reactions from', 'Extra weight', 'Weakens armor', 'Bad rep with',
]);

const enemyGroupNames = () => localizedTextList('enemyGroupNames', ['undead', 'Daedra', 'humanoids', 'animals']);
const repWithGroups = () => localizedTextList('repWithGroups', ['Commoners', 'Merchants', 'Scholars', 'Nobility', 'Underworld', 'All']);
const PARAM_LISTS = Object.freeze({
  [T.ExtraSpellPts]: () => localizedTextList('extraSpellPtsTimes', ['during Winter', 'during Spring', 'during Summer', 'during Fall', 'during Full Moon',
    'during Half Moon', 'during New Moon', 'near undead', 'near daedra', 'near humanoids', 'near animals']),
  [T.PotentVs]: enemyGroupNames,
  [T.LowDamageVs]: enemyGroupNames,
  [T.RegensHealth]: () => localizedTextList('regensHealthTimes', ['all the time', 'in sunlight', 'in darkness']),
  [T.VampiricEffect]: () => localizedTextList('vampiricEffectRanges', ['at range', 'when strikes']),
  [T.IncreasedWeightAllowance]: () => localizedTextList('increasedWeightAllowances', ['25% additional', '50% additional']),
  [T.ImprovesTalents]: () => localizedTextList('improvedTalents', ['hearing', 'athleticism', 'adrenaline rush']),
  [T.GoodRepWith]: repWithGroups,
  [T.BadRepWith]: repWithGroups,
  [T.ItemDeteriorates]: () => localizedTextList('itemDeteriorateLocations', ['all the time', 'in sunlight', 'in holy places']),
  [T.UserTakesDamage]: () => localizedTextList('userTakesDamageLocations', ['in sunlight', 'in holy places']),
  [T.HealthLeech]: () => localizedTextList('healthLeechStopConditions', ['whenever used', 'unless used daily', 'unless used weekly']),
  [T.BadReactionsFrom]: () => localizedTextList('badReactionFromEnemyGroups', ['humanoids', 'animals', 'Daedra']),
});

export const POWERS_UNKNOWN_TEXT = 'Powers unknown.';
export const ARTIFACT_POWERS_TEXT_BASE = 8700;

// Like Daggerfall Unity, the spell comes from all of SPELLS.STD by index, not from the list the item maker offers
// for that power. The catalog names cover the time before the registry loads.
const CAST_WHEN_KEYS = Object.freeze(['CastWhenUsed', 'CastWhenHeld', 'CastWhenStrikes']);
const castSpellName = (id) => spellRecordOfIndex(id)?.name
  || CAST_WHEN_KEYS.map((k) => enchantmentParamName(k, id)).find(Boolean) || '';

// "Cast when strikes: Ice Bolt", or with several spells "Cast when strikes, in turn: Ice Bolt, Fire Storm".
/** @param {string} head @param {string[]} names */
export function strikeLine(head, names) {
  if (names.length < 2) return `${head} ${names[0] ?? ''}`;
  return `${localizedText('castWhenStrikesInTurn', 'Cast when strikes, in turn:')} ${names.join(', ')}`;
}

/**
 * @param {any} item
 * @param {{ identified?: boolean, lines?: (id: number) => any[] }} [io]
 * @returns {string[]}
 */
export function magicPowersLines(item, { identified = true, lines = null } = {}) {
  if (!item) return [];
  if (item.artifact) {
    if (((item.artifactIndexBitfield ?? 0) & 1) === 0) return [];
    const rows = lines?.(ARTIFACT_POWERS_TEXT_BASE + (item.artifactIndexBitfield >> 1)) ?? [];
    return rows.map((r) => (typeof r === 'string' ? r : r?.text ?? '')).filter((t) => t.length);
  }
  if (!identified) return [localizedText('powersUnknown', POWERS_UNKNOWN_TEXT)];
  const powers = itemPowers();
  const out = [];
  // Cast When Strikes rows fold into one line: the distinct spells, cast in turn, one per swing (enchantments.js).
  let strikeAt = -1;
  const strikeNames = [];
  const strikeSeen = new Set();
  for (const e of item.enchantments ?? []) {
    // Daggerfall Unity stops at the first None, and 65535 is how an old save reads None as unsigned.
    if (!e || e.type === T.None || e.type === 65535 || e.type == null) break;
    const first = `${powers[e.type] ?? ''} `;
    if (e.type === T.CastWhenStrikes) {
      if (strikeAt < 0) { strikeAt = out.length; out.push(''); }
      if (!strikeSeen.has(e.param)) { strikeSeen.add(e.param); strikeNames.push(castSpellName(e.param) || 'ERROR'); }
      continue;
    }
    const list = PARAM_LISTS[e.type]?.();
    if (e.type === T.SoulBound && e.param !== -1) out.push(first + enchantmentParamName('SoulBound', e.param) + (item.soulBoundReleased ? ' (released)' : ''));
    else if (list) out.push(first + (list[e.param] ?? ''));
    else if (e.type === T.EnhancesSkill) out.push(first + (SKILL_NAMES[e.param] ?? ''));
    else if (e.type <= T.CastWhenStrikes) out.push(first + (castSpellName(e.param) || 'ERROR'));
    else out.push(first);
  }
  if (strikeAt >= 0) out[strikeAt] = strikeLine(powers[T.CastWhenStrikes] ?? '', strikeNames) + strikeLevelNote(item);
  return out.map((t) => t.trimEnd());
}
