// @ts-check
// Merchant's Counter, Phase B: the account's trader limit follows the More shelf upgrades of the best house it owns
// (src/net/counterShopLaw.js counterShelfMax). Listings already up stay when the limit falls; new ones wait under it.
import { VENDOR_STOCK_MAX } from '../../src/net/vendorLaw.js';
import { counterRuns } from '../../src/net/counterLaw.js';
import { counterShelfMax } from '../../src/net/counterShopLaw.js';

const SHELVES = Object.freeze(['shelf1', 'shelf2']);

/** The most trader listings the account may hold. @param {any} db @param {string} player @param {() => boolean} [runs] */
export async function vendorStockMaxOf(db, player, runs = counterRuns) {
  if (!runs()) return VENDOR_STOCK_MAX;
  const { results = [] } = await db.prepare(`SELECT s.upgrades FROM counter_shops s JOIN homes h ON h.map_id = s.map_id AND h.building_key = s.building_key
    WHERE h.player = ?1 AND h.guild_id IS NULL AND s.upgrades LIKE '%shelf%'`).bind(player).all();
  let best = 0;
  for (const r of results) best = Math.max(best, String(r.upgrades).split(' ').filter((id) => SHELVES.includes(id)).length);
  return counterShelfMax(best);
}
