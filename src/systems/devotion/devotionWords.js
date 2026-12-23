// @ts-check
// BUNNYFALL: what Devotion says (net/devotionLaw.js): gods' titles, blessings, prayers and temple work.
import { t } from '../../ui/textManager.js';
import { SKILL_NAMES } from '../../characters/skills.js';
import { blessingOf, SWITCH_DAYS } from '../../net/devotionLaw.js';

const ATTR = {
  strength: () => t('devotion.attr.strength', 'Strength'), intelligence: () => t('devotion.attr.intelligence', 'Intelligence'),
  willpower: () => t('devotion.attr.willpower', 'Willpower'), agility: () => t('devotion.attr.agility', 'Agility'),
  endurance: () => t('devotion.attr.endurance', 'Endurance'), personality: () => t('devotion.attr.personality', 'Personality'),
  speed: () => t('devotion.attr.speed', 'Speed'), luck: () => t('devotion.attr.luck', 'Luck'),
};
/** @param {string} stat */
export const attrName = (stat) => ATTR[stat]?.() ?? stat;

const TITLES = {
  Akatosh: () => t('devotion.god.akatosh', 'God of Time'), Arkay: () => t('devotion.god.arkay', 'God of Birth and Death'),
  Dibella: () => t('devotion.god.dibella', 'Goddess of Beauty'), Julianos: () => t('devotion.god.julianos', 'God of Wisdom and Logic'),
  Kynareth: () => t('devotion.god.kynareth', 'Goddess of Air and Sky'), Mara: () => t('devotion.god.mara', 'Goddess of Love'),
  Stendarr: () => t('devotion.god.stendarr', 'God of Mercy'), Zenithar: () => t('devotion.god.zenithar', 'God of Work and Commerce'),
  Azura: () => t('devotion.god.azura', 'Prince of Dusk and Dawn'), Boethiah: () => t('devotion.god.boethiah', 'Prince of Plots'),
  'Clavicus Vile': () => t('devotion.god.clavicus', 'Prince of Bargains'), 'Hermaeus Mora': () => t('devotion.god.mora', 'Prince of Knowledge'),
  Hircine: () => t('devotion.god.hircine', 'Prince of the Hunt'), Malacath: () => t('devotion.god.malacath', 'Prince of the Spurned'),
  Nocturnal: () => t('devotion.god.nocturnal', 'Prince of Night and Shadow'),
};
/** @param {string} god */
export const godTitle = (god) => TITLES[god]?.() ?? '';

const signed = (n) => (n > 0 ? `+${n}` : String(n));
/** "+4 Willpower, +6 Restoration" (a Prince's price last). @param {string} god @param {number} tier */
export function blessingLine(god, tier = 1) {
  const b = blessingOf(god, tier);
  if (!b) return '';
  const stats = Object.entries(b.stats).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${signed(v)} ${attrName(k)}`);
  const skills = Object.entries(b.skills).map(([k, v]) => `${signed(v)} ${SKILL_NAMES[Number(k)]}`);
  return [stats[0], ...skills, ...stats.slice(1)].filter(Boolean).join(', ');
}

export const devotionWords = {
  templeTitle: (/** @type {string} */ god) => t('devotion.title.temple', 'Altar of {god}', { god }),
  covenTitle: () => t('devotion.title.coven', 'The Princes\' altar'),
  shrineTitle: () => t('devotion.title.shrine', 'Household shrine'),
  row: () => t('devotion.row', 'Pray'),
  noPatron: () => t('devotion.noPatron', 'You have no patron yet. Your first prayer chooses one.'),
  patron: (/** @type {string} */ god, /** @type {number} */ n) => t('devotion.patron', 'Your patron: {god}. Devotion {n}.', { god, n }),
  tier: (/** @type {number} */ tier) => t('devotion.tier', 'Blessing {tier} of 3', { tier }),
  nextTier: (/** @type {number} */ n) => t('devotion.nextTier', '{n} more devotion for a stronger blessing.', { n }),
  topTier: () => t('devotion.topTier', 'Your devotion has earned the strongest blessing.'),
  princeFlat: () => t('devotion.princeFlat', 'A Prince gives the same gift from the first day, and takes something for it.'),
  blessed: (/** @type {string} */ god, /** @type {string} */ left) => t('devotion.blessed', '{god} blesses you until midnight UTC ({left} from now).', { god, left }),
  notToday: () => t('devotion.notToday', 'You have not prayed today. A prayer blesses you until midnight UTC.'),
  howDivine: () => t('devotion.howDivine', 'Pray once a day here to keep the blessing. Each prayer adds devotion, and so does tending the altar.'),
  howPrince: () => t('devotion.howPrince', 'Pray once a day at a Witches\' Coven or a household shrine to keep the blessing.'),
  pray: () => t('devotion.pray', 'Pray'),
  prayed: () => t('devotion.prayed', 'Prayed today'),
  waitTitle: (/** @type {number} */ days) => t('devotion.waitTitle', 'You can change patron in {days, plural, one {# day} other {# days}}.', { days }),
  tend: () => t('devotion.tend', 'Tend the altar'),
  tendTitle: (/** @type {number} */ n) => t('devotion.tendTitle', 'Temple work. Your first {n} good games a day add devotion to your patron.', { n }),
  close: () => t('devotion.close', 'Close'),
  chooseAsk: (/** @type {string} */ god) => t('devotion.chooseAsk', 'Take {god} as your patron? You can change patron once every {days} days.', { god, days: SWITCH_DAYS }),
  switchAsk: (/** @type {string} */ from, /** @type {string} */ to) => t('devotion.switchAsk', 'Turn from {from} to {to}? Your devotion to {from} is kept, and you cannot change again for {days} days.', { from, to, days: SWITCH_DAYS }),
  chooseYes: () => t('devotion.chooseYes', 'Take as patron'),
  switchYes: () => t('devotion.switchYes', 'Change patron'),
  saidPrayer: (/** @type {string} */ god, /** @type {string} */ line) => t('devotion.saidPrayer', 'You pray to {god}. Blessing: {line}.', { god, line }),
  pickPrince: () => t('devotion.pickPrince', 'Choose a Prince to pray to.'),
  workLeft: (/** @type {number} */ n) => t('devotion.workLeft', '{n, plural, =0 {No more temple work counts today.} one {# more game of temple work counts today.} other {# more games of temple work count today.}}', { n }),
  workNotPatron: () => t('devotion.workNotPatron', 'Only work at your patron\'s altar adds devotion.'),
  workGained: (/** @type {number} */ score, /** @type {number} */ n) => t('devotion.workGained', 'Score {score}. +{n} devotion.', { score, n }),
  workLow: (/** @type {number} */ score) => t('devotion.workLow', 'Score {score}. Reach 50 for devotion.', { score }),
  workDayFull: (/** @type {number} */ score) => t('devotion.workDayFull', 'Score {score}. You have done all the work that counts today.', { score }),
  workNoPatron: (/** @type {number} */ score) => t('devotion.workNoPatron', 'Score {score}. This is not your patron\'s altar, so it adds no devotion.', { score }),
};

/** Hours and minutes until the next midnight UTC. @param {number} nowMs */
export function untilMidnight(nowMs) {
  const left = Math.max(0, 86_400_000 - (nowMs % 86_400_000));
  const h = Math.floor(left / 3_600_000), m = Math.floor((left % 3_600_000) / 60_000);
  return h ? t('devotion.hm', '{h} h {m} min', { h, m }) : t('devotion.m', '{m} min', { m });
}
