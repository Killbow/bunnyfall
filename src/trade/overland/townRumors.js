// @ts-check
// Which trade rumor a town's residents pass on today: one of the strong wants of a city within RUMOR_REACH_PX,
// picked by town and day alone, so every resident of the town says the same news.
import { rumorsOf, RUMOR_REACH_PX } from './tradeMarket.js';
import { landGoodById } from './landGoods.js';

/** Days of the week (out of 7) a town's talk turns to trade. */
export const TRADE_NEWS_DAYS = 3;

/** @param {number} a @param {number} b */
const mix = (a, b) => (Math.imul((a ^ 0x9e3779b9) >>> 0, 0x85ebca6b) ^ Math.imul((b ^ 0xc2b2ae35) >>> 0, 0x27d4eb2f)) >>> 0;

/**
 * @param {{
 *   cities: readonly { mapId: number, px: number, py: number, name?: string }[],
 *   town: { mapId: number, px: number, py: number },
 *   day: number,
 *   prosperityOf: (mapId: number) => number,
 * }} o
 * @returns {{ city: number, cityName: string, goodId: string, goodName: string, demand: number } | null}
 */
export function rumorForTown({ cities, town, day, prosperityOf }) {
  const pool = [];
  for (const c of cities) {
    if (c.mapId === town.mapId || Math.hypot(c.px - town.px, c.py - town.py) > RUMOR_REACH_PX) continue;
    for (const r of rumorsOf(c.mapId, day, prosperityOf(c.mapId))) pool.push({ c, r });
  }
  if (!pool.length) return null;
  const { c, r } = pool[mix(town.mapId >>> 0, day) % pool.length];
  const good = landGoodById(r.goodId);
  if (!good) return null;
  return { city: c.mapId, cityName: c.name ?? '', goodId: r.goodId, goodName: good.name, demand: r.demand };
}

/**
 * Reports a spoken rumor to `hear` once per (day, city, good): a line stays up for many frames, and a player who walks
 * up mid-exchange still records it. `seen` is the town's own `{ key: string }` slot.
 * @param {{ key: string }} seen
 * @param {{ city: number, goodId: string, day: number }} rumor
 * @param {(r: any) => void} hear
 */
export function hearOnce(seen, rumor, hear) {
  const key = `${rumor.day}|${rumor.city}|${rumor.goodId}`;
  if (seen.key === key) return false;
  seen.key = key;
  hear(rumor);
  return true;
}
