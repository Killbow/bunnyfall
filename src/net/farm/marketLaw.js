// @ts-check
import { farmWeek } from '../farmProgressLaw.js';
import { contentOn } from '../../mods/contentOff.js';

const DAY = 86400;
export const MARKET_STALLS = 4;
export const STALL_MAX = 60, STALL_LOT = 10;
export const BUY_MAX = 10;
export const POT_SHARE = .1;

function hash(...xs) {
  let h = 0x811c9dc5;
  for (const x of xs) { h = Math.imul(h ^ (x | 0), 0x01000193) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; }
  return (h ^ (h >>> 15)) >>> 0;
}

export const marketDayOf = (mapId, week) => week * 7 - 3 + (hash(mapId >>> 0, 91) % 7);
export function marketToday(mapId, nowS) {
  if (!contentOn('farmMarkets')) return null;
  const day = Math.floor(nowS / DAY), week = farmWeek(nowS);
  return marketDayOf(mapId, week) === day ? { week, day, closesAt: (day + 1) * DAY } : null;
}
export const marketTomorrow = (mapId, nowS) => marketToday(mapId, nowS + DAY) !== null;
export const marketWeekday = (mapId) => hash(mapId >>> 0, 91) % 7;

export const STALL_PRICES = Object.freeze({
  'food:grain': 5, 'food:corn': 6, 'food:mushroom': 7, 'food:cabbage': 7, 'food:tomato': 8, 'food:sunseed': 8, 'food:berries': 9,
  'food:root': 7, 'food:flax': 8, 'food:gourd': 8, 'food:grapes': 10, 'food:milk': 8, 'food:apple': 6, 'food:egg': 5, 'food:meat': 12,
});
export const STALL_MATERIALS = Object.freeze(Object.keys(STALL_PRICES));
export const stallPrice = (material) => STALL_PRICES[material] ?? 0;
export const stallOk = (material) => Object.hasOwn(STALL_PRICES, material);
export function saleOf(material, qty) {
  const cost = stallPrice(material) * qty, pot = Math.floor(cost * POT_SHARE);
  return { cost, pot, company: cost - pot };
}

export const CONTESTS = Object.freeze(['sheaf', 'show']);
export const CONTESTS_LATER = Object.freeze(['pie', 'brew', 'plough', 'scythe']);
export const CONTESTS_PER_MARKET = 3;
export function marketContests(mapId, week) {
  return CONTESTS.map((c, i) => ({ c, k: hash(mapId >>> 0, week, i + 5) })).sort((a, b) => a.k - b.k || a.c.localeCompare(b.c)).slice(0, CONTESTS_PER_MARKET).map((x) => x.c);
}
const luck = (mapId, day, account, contest, span) => hash(mapId >>> 0, day, hash(...[...String(account)].map((ch) => ch.charCodeAt(0))), contest.length + contest.charCodeAt(0)) % span;
export const sheafScore = ({ care = 0, showy = false }, mapId, day, account) => Math.max(0, Math.min(6, care | 0)) * 10 + (showy ? 8 : 0) + luck(mapId, day, account, 'sheaf', 10);
export const showScore = ({ content = 0 }, mapId, day, account) => Math.round(Math.max(0, Math.min(100, content))) + luck(mapId, day, account, 'show', 10);
export const entryScore = (contest, snapshot, mapId, day, account) => (contest === 'sheaf' ? sheafScore(snapshot ?? {}, mapId, day, account) : contest === 'show' ? showScore(snapshot ?? {}, mapId, day, account) : 0);

export const RIBBONS = Object.freeze(['blue', 'red', 'white']);
export const RIBBON_WORK = Object.freeze({ blue: 100, red: 60, white: 30 });
export const RIBBON_WEEK_MAX = 3;
export const RIBBON_POT = Object.freeze({ blue: .5, red: .3, white: .2 });

export function placeEntries(entries) {
  return [...entries].sort((a, b) => b.score - a.score || (a.at ?? 0) - (b.at ?? 0) || String(a.account).localeCompare(String(b.account)))
    .slice(0, RIBBONS.length).map((e, i) => ({ ...e, ribbon: RIBBONS[i] }));
}
export const potPrize = (pot, contests, ribbon) => Math.floor(Math.floor(pot / Math.max(1, contests)) * (RIBBON_POT[ribbon] ?? 0));

export const contestKey = (c) => (CONTESTS.includes(c) ? c : null);
export const ENTRY_MAX = 1;
