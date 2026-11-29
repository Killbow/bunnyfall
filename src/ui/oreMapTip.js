// @ts-check
import { VEIN_TABLES, DUNGEON_VEINS, deepClimateOres, regionSignature, UNCONFIRMED_VEIN_TIER, WITNESS, groundConfirmed } from '../net/nodeLaw.js';
import { kingdomOf, KINGDOMS } from '../net/kingdomLaw.js';
import { minedMaterial } from '../net/professionLaw.js';
import { materialLabel } from '../professions/profItems.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { t, formatMessage, intlLocale } from './textManager.js';

export const ORE_TIP_TITLE = 'Ore here';
const WITNESS_RULE = 'Witnessed once {n} players with accounts at least a week old gather here';
export const ORE_WITNESS_RULE = formatMessage(WITNESS_RULE, { n: WITNESS.confirm });
const WITNESSED = 'Every vein can appear here';
const NONE_HELD = 'No veins here require witnesses';
const NOT_YET = 'Not yet witnessed: no {ores} here for now';
const ONLY_WITNESSED = '{ores} only on witnessed ground';
const DEEP_WITNESSED = '{ores} in witnessed dungeons';
const DEEP_ONLY = '{ores} only in witnessed dungeons';

export const oreWord = (key) => materialLabel(key).replace(/ Ore$/, '');
const orList = (words) => {
  if (words.length < 2) return words.join('');
  const loc = intlLocale();
  if (!String(loc).startsWith('en')) { try { return new Intl.ListFormat(loc, { type: 'disjunction' }).format(words); } catch { } }
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
};
const tierOf = (key) => minedMaterial(key)?.tier ?? 0;

/** @param {{ climate: number, region?: number|null, fact?: { state: string }|null, surveyed?: boolean }} p */
export function oreMapTip({ climate, region = null, fact = null, surveyed = false }) {
  const table = VEIN_TABLES[climate];
  if (!table) return null;
  const sig = Number.isInteger(region) ? regionSignature(region) : null;
  const words = (keys) => keys.map(oreWord).join(', ');
  const lines = [t('ore.tip.veins', 'Veins: {ores}', { ores: words(table) }), t('ore.tip.dungeons', 'Dungeons: {ores}', { ores: words(DUNGEON_VEINS) })];
  if (sig) {
    const crown = kingdomOf(region);
    const owner = crown ? KINGDOMS[crown].name : REGION_NAMES[/** @type {number} */ (region)] ?? t('ore.tip.thisLand', 'This land');
    lines.push(t('ore.tip.own', '{owner}\'s signature ore: {ore}', { owner, ore: oreWord(sig.ore) }));
  }
  const held = [...new Set([...(surveyed ? [] : table.filter((k) => tierOf(k) > UNCONFIRMED_VEIN_TIER)), ...(sig ? [sig.ore] : [])])].map(oreWord);
  const deep = deepClimateOres(climate).map(oreWord);
  const deepWord = deep.length ? t('ore.tip.deepWitnessed', DEEP_WITNESSED, { ores: orList(deep) }) : null;
  const withDeep = (ground) => (deepWord ? t('ore.tip.both', '{ground}. {deep}', { ground, deep: deepWord }) : ground);
  const rule = t('ore.tip.rule', WITNESS_RULE, { n: WITNESS.confirm });
  if (groundConfirmed(fact)) lines.push(t('ore.tip.witnessed', WITNESSED));
  else if (!held.length) lines.push(...(deep.length ? [t('ore.tip.deepOnly', DEEP_ONLY, { ores: orList(deep) }), rule] : [t('ore.tip.none', NONE_HELD)]));
  else lines.push(withDeep(fact ? t('ore.tip.notYet', NOT_YET, { ores: orList(held) }) : t('ore.tip.onlyWitnessed', ONLY_WITNESSED, { ores: orList(held) })), rule);
  return { title: t('ore.tip.title', ORE_TIP_TITLE), lines };
}
