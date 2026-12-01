// @ts-check
// The overland market law: what a good costs, what a town wants today, what a haul pays, and the trading level. Pure
// and seeded from (town, good, day), so every client sees the same board. day = floor(worldMinutes / 1440).

import { mulberry32 } from '../../combat/bloodArt.js';
import { hashKey } from '../../net/wire.js';
import { LAND_GOODS, TIER_LEVEL, TIER_STOCK } from './landGoods.js';

/** @typedef {import('./landGoods.js').LandGood} LandGood */
/** @typedef {import('./landGoods.js').ClimateKey} ClimateKey */
/** @typedef {{ px: number, py: number }} Pt */

export const MARKET_SALT = 0x7a4d1e;
export const DEMAND_MIN = 0.7;
export const DEMAND_MAX = 1.5;
export const DIST_PER_PX = 0.004;
export const DIST_BONUS_MAX = 1.0;
export const BARGAIN_PER_LEVEL = 0.01;
/** An unlinked sale (not back to the town a crate was bought for) pays this share. */
export const LINK_PAY = 0.3;
export const RUMOR_AT = 1.3;
export const RUMOR_MAX = 2;
export const RUMOR_REACH_PX = 60;
export const TRADE_LEVEL_MAX = 50;

/** @param {ClimateKey} climate @returns {LandGood[]} */
export const goodsMadeIn = (climate) => LAND_GOODS.filter((g) => g.climates.includes(climate));

/** @param {LandGood} good */
export const buyPrice = (good) => good.base;

/** Crates a town has of a good today (what the player bought is subtracted by the caller). @param {number|string} _mapId @param {string} goodId @param {number} _day */
export function stockToday(_mapId, goodId, _day) {
  const g = LAND_GOODS.find((x) => x.id === goodId);
  return g ? TIER_STOCK[g.tier] : 0;
}

/** The day's own seeded want, 0.7..1.5, nudged by prosperity, with nothing carried from yesterday. */
function seededDemand(/** @type {number|string} */ cityMapId, /** @type {string} */ goodId, /** @type {number} */ day, prosperity = 50) {
  const r = mulberry32((hashKey(`${cityMapId}|${goodId}`) ^ Math.imul((day | 0) + 1, 0x9e3779b1) ^ MARKET_SALT) >>> 0);
  const seeded = DEMAND_MIN + r() * (DEMAND_MAX - DEMAND_MIN);
  return Math.min(DEMAND_MAX, Math.max(DEMAND_MIN, seeded + (prosperity - 50) / 500));
}

/** The (up to two) strongest seeded wants of a day. @param {number|string} cityMapId @param {number} day @param {number} prosperity */
function seededRumors(cityMapId, day, prosperity) {
  return LAND_GOODS
    .map((g) => ({ goodId: g.id, demand: seededDemand(cityMapId, g.id, day, prosperity) }))
    .filter((x) => x.demand >= RUMOR_AT)
    .sort((a, b) => b.demand - a.demand)
    .slice(0, RUMOR_MAX);
}

/**
 * How much a town wants a good today, 0.7..1.5, nudged by prosperity. A rumor is true for its day and the next, so a
 * good among yesterday's rumors is wanted at least as much as yesterday.
 * @param {number|string} cityMapId @param {string} goodId @param {number} day @param {number} [prosperity]
 */
export function demandOf(cityMapId, goodId, day, prosperity = 50) {
  const today = seededDemand(cityMapId, goodId, day, prosperity);
  const rumor = seededRumors(cityMapId, (day | 0) - 1, prosperity).find((x) => x.goodId === goodId);
  return rumor ? Math.max(today, rumor.demand) : today;
}

/** @param {Pt} from @param {Pt} to */
export const distanceBonus = (from, to) => Math.min(DIST_BONUS_MAX, Math.hypot(to.px - from.px, to.py - from.py) * DIST_PER_PX);

/** @param {number} level */
export const bargainOf = (level) => level * BARGAIN_PER_LEVEL;

/**
 * A sale nearer than this (straight-line map pixels) to where the crate was bought pays at most the buy price: no
 * profit without a road.
 */
export const MIN_HAUL_PX = 10;

/**
 * @param {{ good: LandGood, from: Pt, to: Pt, linked: boolean, demand: number, level: number, n: number }} o
 * @returns {{ each: number, total: number, parts: { base: number, distance: number, demand: number, bargain: number, linked: boolean, local: boolean } }}
 */
export function salePrice({ good, from, to, linked, demand, level, n }) {
  const local = Math.hypot(to.px - from.px, to.py - from.py) < MIN_HAUL_PX;
  const parts = { base: good.base, distance: distanceBonus(from, to), demand, bargain: bargainOf(level), linked, local };
  const raw = Math.max(1, Math.floor(parts.base * (1 + parts.distance) * parts.demand * (1 + parts.bargain) * (linked ? 1 : LINK_PAY)));
  const each = local ? Math.min(raw, buyPrice(good)) : raw;
  return { each, total: each * Math.max(0, n | 0), parts };
}

/**
 * The (up to two) goods a town wants most today, only if the want is strong.
 * @param {number|string} cityMapId @param {number} day @param {number} [prosperity]
 * @returns {{ goodId: string, demand: number }[]}
 */
export function rumorsOf(cityMapId, day, prosperity = 50) {
  return seededRumors(cityMapId, day, prosperity);
}

/** A rumor holds for the day it was heard and the next. @param {number} rumorDay @param {number} day */
export const rumorFresh = (rumorDay, day) => day - rumorDay >= 0 && day - rumorDay <= 1;

/** @param {{ total: number, linked: boolean, tier: number }} o */
export const tradeXpFor = ({ total, linked, tier }) => Math.floor(total / 10 * (linked ? 1 : 0.5) * (1 + (tier - 1) * 0.25));

/** @param {number} n */
export const xpForTradeLevel = (n) => (n >= 2 ? 25 * n * n : 0);

/** @param {number} xp */
export function tradeLevelOf(xp) {
  let level = 1;
  while (level < TRADE_LEVEL_MAX && xp >= xpForTradeLevel(level + 1)) level++;
  return level;
}

/** @param {1|2|3|4} tier @param {number} level */
export const tierOpen = (tier, level) => level >= TIER_LEVEL[tier];
