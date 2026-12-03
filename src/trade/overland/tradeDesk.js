// @ts-check
// The overland trade desk: buying a town's goods into the wagon and selling a haul in a city. Pure (no DOM, no world
// host); the Trade window passes a ctx and reads the result. Gold moves through addGoldPieces, crates through
// entity.wagonItems. Unlike the sea exchange it does not call markCounterBought: land goods never leave the wagon
// except to this desk (the cargo lock in itemTransfer.js), so there is no counter resale to cap.
import { addGoldPieces, goldPiecesOf, canHoldAmount, totalWeight, addItem } from '../../items/inventory.js';
import { TIER_LEVEL, landGoodById, landGoodOfTemplate, mintLandGood, packFrom, unpackFrom } from './landGoods.js';
import { chainLinked, chainPath } from './regionGraph.js';
import { goodsMadeIn, buyPrice, stockToday, demandOf, salePrice, tradeXpFor, tierOpen } from './tradeMarket.js';

/**
 * @typedef {{ mapId: number, region: number, px: number, py: number, climate: import('./landGoods.js').ClimateKey, isCity: boolean, prosperity: number }} DeskTown
 * @typedef {{ entity: any, book: ReturnType<typeof import('./tradeBook.js').createTradeBook>, graph: Map<number, Set<number>>, town: DeskTown, day: number, wagonNear: boolean, persistence: boolean, wagonKg: number, earnedPoints: number, modOn?: boolean }} DeskCtx
 */

const asked = (/** @type {any} */ n) => (Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1);

/**
 * @param {DeskCtx} ctx @param {string} goodId @param {number} n
 * @returns {{ ok: true, bought: number, cost: number } | { ok: false, reason: 'modOff'|'reach'|'persistence'|'tier'|'stock'|'gold'|'room'|'notMade' }}
 */
export function buyGoods(ctx, goodId, n) {
  const { entity, book, town, day } = ctx;
  if (ctx.modOn === false) return { ok: false, reason: 'modOff' };   // the cargo lock lives in Horse Cart and Cargo
  if (!ctx.wagonNear) return { ok: false, reason: 'reach' };
  if (!ctx.persistence) return { ok: false, reason: 'persistence' };
  const good = landGoodById(goodId);
  if (!good || !goodsMadeIn(town.climate).includes(good)) return { ok: false, reason: 'notMade' };
  if (!tierOpen(good.tier, book.level())) return { ok: false, reason: 'tier' };
  const left = stockToday(town.mapId, good.id, day) - book.boughtToday(town.mapId, good.id, day);
  if (left <= 0) return { ok: false, reason: 'stock' };
  const price = buyPrice(good);
  const affordable = Math.floor(goldPiecesOf(entity) / price);
  if (affordable <= 0) return { ok: false, reason: 'gold' };
  const wagon = Array.isArray(entity.wagonItems) ? entity.wagonItems : (entity.wagonItems = []);
  const room = canHoldAmount(Infinity, good.kg, ctx.wagonKg, totalWeight(wagon));
  if (room < 1) return { ok: false, reason: 'room' };
  const bought = Math.min(asked(n), left, affordable, room);
  const cost = bought * price;
  addGoldPieces(entity, -cost);
  addItem(wagon, mintLandGood(good.id, bought, packFrom(town.region, town.px, town.py)));
  book.noteBought(town.mapId, good.id, day, bought);
  return { ok: true, bought, cost };
}

/** @param {DeskCtx} ctx @param {any} item */
function priceOf(ctx, item) {
  const good = landGoodOfTemplate(item?.templateIndex);
  if (!good) return null;
  const { town, book } = ctx;
  const from = unpackFrom(item.tradeFrom);
  const linked = !!from && chainLinked(ctx.graph, book.invested(), from.region, town.region);
  const path = from ? chainPath(ctx.graph, book.invested(), from.region, town.region) : null;
  const origin = from ?? { px: town.px, py: town.py };
  const demand = demandOf(town.mapId, good.id, ctx.day, town.prosperity);
  return { good, linked, path, price: salePrice({ good, from: origin, to: town, linked, demand, level: book.level(), n: 1 }) };
}

/**
 * What one crate of this stack would fetch here, for the window.
 * @param {DeskCtx} ctx @param {any} item
 * @returns {{ each: number, linked: boolean, parts: { base: number, distance: number, demand: number, bargain: number, linked: boolean, local: boolean }, path: number[]|null } | null}
 */
export function quoteSale(ctx, item) {
  const p = priceOf(ctx, item);
  return p ? { each: p.price.each, linked: p.linked, parts: p.price.parts, path: p.path } : null;
}

/**
 * Sells min(n, stack) crates from this exact wagon stack; n omitted sells the whole stack.
 * @param {DeskCtx} ctx @param {any} item @param {number} [n]
 * BUNNYFALL (2026-12-03, the owner: "its really hard to notice how much xp you get", "I want the level up message"): the
 * answer says the trade xp the sale earned, the trading level it reached (`levelUp`, null when none; a sale that jumps
 * several levels names only the last), and the tier of goods that level opened (`unlocked`, null when none).
 * @returns {{ ok: true, sold: number, gold: number, linked: boolean, parts: object, xp: number, levelUp: number|null, unlocked: number|null } | { ok: false, reason: 'notCity'|'reach'|'missing' }}
 */
export function sellGoods(ctx, item, n) {
  const { entity, book, town } = ctx;
  if (!town.isCity) return { ok: false, reason: 'notCity' };
  if (!ctx.wagonNear) return { ok: false, reason: 'reach' };
  const wagon = entity?.wagonItems;
  if (!Array.isArray(wagon) || !wagon.includes(item)) return { ok: false, reason: 'missing' };
  const p = priceOf(ctx, item);
  if (!p) return { ok: false, reason: 'missing' };
  const have = Math.max(1, item.stackCount ?? 1);
  const sold = n === undefined ? have : Math.min(have, asked(n));
  const total = p.price.each * sold;
  if (sold >= have) wagon.splice(wagon.indexOf(item), 1);
  else item.stackCount = have - sold;
  addGoldPieces(entity, total);
  const before = book.level();
  const xp = tradeXpFor({ total, linked: p.linked, tier: p.good.tier });
  book.addXp(xp);
  const after = book.level();
  const levelUp = after > before ? after : null;
  return { ok: true, sold, gold: total, linked: p.linked, parts: p.price.parts, xp, levelUp, unlocked: levelUp === null ? null : tierOpenedBetween(before, after) };
}

/** The highest goods tier whose trading level lies in (before, after], else null. @param {number} before @param {number} after */
export function tierOpenedBetween(before, after) {
  let tier = null;
  for (const [k, lv] of Object.entries(TIER_LEVEL)) if (lv > before && lv <= after) tier = Math.max(tier ?? 0, Number(k));
  return tier;
}
