// @ts-check
// What the Daily Road says: each errand's name and where to go for it, and the "Your road" line.

import { t } from '../../ui/textManager.js';
import { CONTENT } from '../../mods/contentOff.js';
import { LEGEND_MAX, LEGEND_RENOWN_GATES, legendGateXp, legendXpText } from '../../net/legendLaw.js';
import { renownForXp } from '../../net/renown.js';

/** @type {Record<string, { name: () => string, where: () => string }>} */
export const ERRAND_WORDS = {
  duty: { name: () => t('daily.errand.duty', 'Take a Duty Finder run'),
    where: () => t('daily.where.duty', 'Queue with the clerk at any Hunters\' Lodge. Going alone is fine: the bosses get weaker for smaller groups.') },
  shadow: { name: () => t('daily.errand.shadow', 'Bring down a shadow hunter'),
    where: () => t('daily.where.shadow', 'One waits on the roads round Cromwark each day. A lit Hooded Lantern from Nyx shows its tracks.') },
  engine: { name: () => t('daily.errand.engine', 'Hold an Engine Fall to the end'),
    where: () => t('daily.where.engine', 'A red star falls every two hours. Follow it on your screen and hold the circle.') },
  craftWrit: { name: () => t('daily.errand.craftWrit', 'Fill a crafting writ'),
    where: () => t('daily.where.craftWrit', 'Potion writs are at an Apothecaries\' hall, kit writs at an Artisans\' hall.') },
  gather: { name: () => t('daily.errand.gather', 'Gather five times'),
    where: () => t('daily.where.gather', 'Mine, log, pick herbs, skin or fish anywhere in the wilds.') },
  motherlode: { name: () => t('daily.errand.motherlode', 'Strike a motherlode'),
    where: () => t('daily.where.motherlode', 'Three break ground each day. Surveyors name the region a few minutes before; the Motherlode Sense perk marks them on your map.') },
  bounty: { name: () => t('daily.errand.bounty', 'Clear a Hunters\' Lodge bounty'),
    where: () => t('daily.where.bounty', 'Take a posting from the bounty board in any Hunters\' Lodge.') },
  writ: { name: () => t('daily.errand.writ', 'Deliver a Court writ'),
    where: () => t('daily.where.writ', 'Court writs are on the Work tab of a town\'s notice board.') },
};

export const errandName = (/** @type {string} */ key) => ERRAND_WORDS[key]?.name() ?? key;
export const errandWhere = (/** @type {string} */ key) => ERRAND_WORDS[key]?.where() ?? '';

/** "in 7 h" or "in 25 min" until the next day's errands. */
export function resetText(/** @type {number} */ resetsAt, /** @type {number} */ nowS) {
  const s = Math.max(0, Math.trunc(resetsAt - nowS));
  return s >= 3600 ? t('daily.reset.hours', 'New errands in {n} h.', { n: Math.floor(s / 3600) })
    : t('daily.reset.minutes', 'New errands in {n} min.', { n: Math.max(1, Math.ceil(s / 60)) });
}

/**
 * The one next step on the player's own story: a running chapter first, then the next Legend gate. Null when nothing
 * is known yet (no token mint, no Renown track).
 * @param {{ legend: number|null, xp: number|null, running: readonly string[] }} o
 */
export function yourRoadText({ legend, xp, running }) {
  const on = (/** @type {string} */ k) => /** @type {Record<string, unknown>} */ (CONTENT)[k] === true;
  const lg = on('quests.legend') ? running.find((n) => /^LG\d\d$/.test(n)) : null;
  if (lg) return t('daily.road.legendRunning', 'The Legend of the Bay, chapter {n}, is waiting in your quest book.', { n: Number(lg.slice(2)) });
  if (on('quests.embertales') && running.some((n) => /^ET\d\d$/.test(n))) return t('daily.road.embertales', 'Embertales, Chapter III, is under way in your quest book.');
  if (!on('quests.legend') || legend === null || !Number.isSafeInteger(xp)) return null;
  if (legend >= LEGEND_MAX) return t('daily.road.legendDone', 'You hold all ten Legend ranks.');
  const next = legend + 1;
  if (/** @type {number} */ (xp) >= legendGateXp(next)) return t('daily.road.legendOpen', 'Legend chapter {n} is open. Its quest starts on its own within a minute.', { n: next });
  if (next <= LEGEND_RENOWN_GATES.length) {
    return t('daily.road.renownGate', 'Legend chapter {n} opens at Renown {gate}. You are Renown {now}.', { n: next, gate: LEGEND_RENOWN_GATES[next - 1], now: renownForXp(/** @type {number} */ (xp)) });
  }
  return t('daily.road.legendXp', 'Legend chapter {n} opens with more Renown XP: {progress}.', { n: next, progress: legendXpText(/** @type {number} */ (xp)) ?? '' });
}
