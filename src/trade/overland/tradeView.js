// @ts-check
// What the Trade window shows, worked out from the desk's ctx. Pure (no DOM): the window only draws it.
import { goldPiecesOf, canHoldAmount, totalWeight } from '../../items/inventory.js';
import { parseSplitAmount } from '../../items/itemTransfer.js';
import { REGION_NAMES } from '../../formats/mapsTables.js';
import { TIER_LEVEL, landGoodById, landGoodOfTemplate, unpackFrom } from './landGoods.js';
import { goodsMadeIn, buyPrice, stockToday, tierOpen, xpForTradeLevel, TRADE_LEVEL_MAX } from './tradeMarket.js';
import { quoteSale } from './tradeDesk.js';

/**
 * @typedef {import('./tradeDesk.js').DeskCtx & { costOf: (region: number) => number, cityName: (mapId: number) => string }} ViewCtx
 * @typedef {{ id: string, name: string, unit: string, units: string, price: number, tier: number, kg: number, left: number, locked: number|null, max: number }} BuyRow
 * @typedef {{ item: any, name: string, unit: string, units: string, n: number, each: number, linked: boolean, parts: { base: number, distance: number, demand: number, bargain: number, linked: boolean, local: boolean }, path: string[]|null, from: string|null }} SellRow
 * @typedef {{ city: string, good: string, pct: number, day: number }} RumorRow
 * @typedef {{ region: number, name: string, cost: number, held: boolean, canInvest: boolean, neighbours: string[] }} RegionRow
 * @typedef {'modOff'|'reach'|'persistence'|'notCity'|null} ViewNote
 * @typedef {{ level: number, xp: number, from: number, to: number|null }} TradeRank
 */

/**
 * How many to act on: `dflt` when the field is empty, the typed whole number (at least 1) clamped to `max`, or null
 * when what was typed is not such a number ("0", "-3", "abc"), so nothing is bought or sold.
 * @param {string} text @param {number} max @param {number} dflt
 * @returns {number|null}
 */
export const amountOf = (text, max, dflt) => {
  if (!String(text ?? '').trim()) return Math.max(1, Math.min(max, dflt));
  const n = parseSplitAmount(text, Number.MAX_SAFE_INTEGER);
  return n === null ? null : Math.max(1, Math.min(max, n));
};

/** @param {number} r */
export const regionName = (r) => REGION_NAMES[r] ?? `Region ${r}`;
const byName = (/** @type {string} */ a, /** @type {string} */ b) => a.localeCompare(b);
const wagonOf = (/** @type {any} */ entity) => (Array.isArray(entity?.wagonItems) ? entity.wagonItems : []);

/** @param {ViewCtx} ctx @returns {BuyRow[]} */
function buyRows(ctx) {
  const { entity, book, town, day } = ctx;
  if (!town.climate) return [];
  const gold = goldPiecesOf(entity);
  const load = totalWeight(wagonOf(entity));
  return goodsMadeIn(town.climate).map((g) => {
    const left = Math.max(0, stockToday(town.mapId, g.id, day) - book.boughtToday(town.mapId, g.id, day));
    const locked = tierOpen(g.tier, book.level()) ? null : TIER_LEVEL[g.tier];
    const price = buyPrice(g);
    const room = Math.max(0, canHoldAmount(Infinity, g.kg, ctx.wagonKg, load));
    const max = locked !== null ? 0 : Math.max(0, Math.min(left, Math.floor(gold / price), room));
    return { id: g.id, name: g.name, unit: g.unit, units: g.units, price, tier: g.tier, kg: g.kg, left, locked, max };
  });
}

/** @param {ViewCtx} ctx @returns {SellRow[]} */
function sellRows(ctx) {
  if (!ctx.town.isCity) return [];
  /** @type {SellRow[]} */
  const out = [];
  for (const item of wagonOf(ctx.entity)) {
    const good = landGoodOfTemplate(item?.templateIndex);
    const q = good ? quoteSale(ctx, item) : null;
    if (!good || !q) continue;
    const from = unpackFrom(item.tradeFrom);
    out.push({
      item, name: good.name, unit: good.unit, units: good.units, n: Math.max(1, item.stackCount ?? 1), each: q.each, linked: q.linked, parts: q.parts,
      path: q.linked && q.path ? q.path.map(regionName) : null, from: from ? regionName(from.region) : null,
    });
  }
  return out;
}

/** @param {ViewCtx} ctx @returns {RumorRow[]} */
function rumorRows(ctx) {
  return ctx.book.heardRumors()
    .sort((a, b) => b.demand - a.demand)
    .map((r) => ({ city: ctx.cityName(r.city), good: landGoodById(r.goodId)?.name ?? r.goodId, pct: Math.round(r.demand * 100), day: r.day }));
}

/** @param {ViewCtx} ctx */
function regionsOf(ctx) {
  const held = ctx.book.invested();
  const spent = ctx.book.spent(ctx.costOf);
  const earned = ctx.earnedPoints;
  /** @type {RegionRow[]} */
  const rows = [...ctx.graph.keys()].map((region) => {
    const cost = ctx.costOf(region);
    const has = held.has(region);
    return {
      region, name: regionName(region), cost, held: has, canInvest: !has && spent + cost <= earned,
      neighbours: [...(ctx.graph.get(region) ?? [])].map(regionName).sort(byName),
    };
  });
  rows.sort((a, b) => byName(a.name, b.name));
  return { earned, spent, rows };
}

/**
 * BUNNYFALL (2026-12-03, the owner: "Where do i see thr current level", "Yes add it"): the trading level and the xp
 * between this level and the next, for the window's header. `to` is null at the top level.
 * @param {{ level: () => number, xp: () => number }} book @returns {TradeRank}
 */
export function rankOf(book) {
  const level = book.level();
  return { level, xp: book.xp(), from: xpForTradeLevel(level), to: level >= TRADE_LEVEL_MAX ? null : xpForTradeLevel(level + 1) };
}

/**
 * @param {ViewCtx} ctx
 * @returns {{ buy: BuyRow[], sell: SellRow[], rumors: RumorRow[], regions: { earned: number, spent: number, rows: RegionRow[] }, notes: { buy: ViewNote, sell: ViewNote }, rank: TradeRank }}
 */
export function tradeView(ctx) {
  return {
    rank: rankOf(ctx.book),
    buy: buyRows(ctx),
    sell: sellRows(ctx),
    rumors: rumorRows(ctx),
    regions: regionsOf(ctx),
    notes: {
      buy: ctx.modOn === false ? 'modOff' : !ctx.wagonNear ? 'reach' : !ctx.persistence ? 'persistence' : null,
      sell: !ctx.town.isCity ? 'notCity' : !ctx.wagonNear ? 'reach' : null,
    },
  };
}
