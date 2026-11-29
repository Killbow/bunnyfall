// @ts-check
import { STORES_MAX, MATERIAL_FAMILIES, MINED_KEYS, FOOD_KEYS, PANTRY_KEYS, PLANT_GROUP_TEMPLATES } from './professionLaw.js';
import { PROVENANCE_RE, recipeById, takesQuality, MASTERWORK, RECIPES } from './recipeLaw.js';
import { MARKS_MAX } from './marksLaw.js';
import { witnessedFact, factConfirmed, material } from './nodeLaw.js';
import { tradeableRecord, boundRecord, BOAT_TEMPLATES, GOLD_PIECES_TEMPLATE, VALUE_IS_IDENTITY_TEMPLATES } from './realmTradeLaw.js';

export const MARKET_LISTING_S = 72 * 3600;
export const MARKET_ORDER_S = 7 * 86_400;
export const MARKET_LISTINGS_MAX = 30;
export const MARKET_ORDERS_MAX = 20;
export const MARKET_WORTH_MAX = MARKS_MAX;
export const MARKET_UNITS_MAX = STORES_MAX;
export const MARKET_PRICE_MAX = 1_000_000;
export const MARKET_POSTS_MAX = 60;
export const MARKET_OPS_MAX = 120;
export const MARKET_WINDOW_S = 3600;
export const MARKET_TAX_PCT = 5;
export const MARKET_TITHE_PCT = 0;
export const COURIER = Object.freeze({ load: 20, pixelsAMark: 25, least: 2, baseS: 900, pixelsAMinute: 10 });
export const MARKET_SHOWN = 100;
export const MARKET_HISTORY_SHOWN = 30;
export const MARKET_TRADES_SHOWN = 20;
export const MARKET_REPORT_MEDIANS = 20;
export const MARKET_MEDIAN_DAYS = 7;
export const MARKET_KEEP_DAYS = 90;
export const WEAR_WHOLE = 1000;
export const MARKET_VIEWS = Object.freeze([
  Object.freeze(['materials', 'Materials']), Object.freeze(['crafted', 'Crafted']), Object.freeze(['auctions', 'Auctions']),
  Object.freeze(['goods', 'Goods']), Object.freeze(['mine', 'My listings']), Object.freeze(['orders', 'Orders']),
  Object.freeze(['history', 'History']),
]);
export const CRAFTED_FAMILIES = Object.freeze([
  Object.freeze(['weapons', 'Weapons']), Object.freeze(['armour', 'Armor']), Object.freeze(['staves', 'Staves']),
  Object.freeze(['bows', 'Bows']), Object.freeze(['tools', 'Tools']), Object.freeze(['kits', 'Repair Kits']),
  Object.freeze(['furniture', 'Furniture']),
  Object.freeze(['leather', 'Leather Armor']), Object.freeze(['clothing', 'Clothing']), Object.freeze(['furnishings', 'Furnishings']),
  Object.freeze(['stonework', 'Stonework']),
  Object.freeze(['dishes', 'Dishes']),
  Object.freeze(['jewellery', 'Jewelry']),
]);
export const MARKET_FAMILIES = MATERIAL_FAMILIES;

export const MARKET_PAGED_VIEWS = Object.freeze(['crafted', 'goods', 'auctions', 'orders']);
export const MARKET_PAGES_MAX = 500;
export const marketPageOf = (n) => (Number.isSafeInteger(n) && n >= 0 && n < MARKET_PAGES_MAX ? n : 0);
export const MARKET_SORTS = Object.freeze({
  crafted: Object.freeze(['cheap', 'dear', 'new', 'quality']),
  goods: Object.freeze(['cheap', 'dear', 'new']),
  auctions: Object.freeze(['ending', 'cheap', 'dear', 'new']),
});
export const marketSortOf = (view, sort) => {
  const sorts = Object.hasOwn(MARKET_SORTS, view) ? /** @type {Record<string, ReadonlyArray<string>>} */ (MARKET_SORTS)[view] : null;
  return sorts ? (sorts.includes(sort) ? sort : sorts[0]) : null;
};
export const MARKET_QUERY_MAX = 40;
export const marketQueryOf = (q) => (typeof q === 'string' ? q.trim().toLowerCase().slice(0, MARKET_QUERY_MAX) : '');
export const searchWords = (q) => marketQueryOf(q).split(/\s+/).filter(Boolean);
const tight = (/** @type {string} */ s) => s.replace(/[\s\-'’]+/g, '');
export function wordsIn(/** @type {ReadonlyArray<string>} */ words, /** @type {string} */ text) {
  const hay = String(text ?? '').toLowerCase(), close = tight(hay);
  return words.every((w) => hay.includes(w) || close.includes(tight(w)));
}
export const marketQualityOf = (n) => (Number.isSafeInteger(n) && n > 0 && n <= MASTERWORK ? n : 0);
/**
 * @param {string} query
 * @param {ReadonlyArray<string>|null} [families]
 * @param {((r: any) => string|null)|null} [shown]
 * @returns {string[]}
 */
export function recipesNamed(query, families = null, shown = null) {
  const words = searchWords(query);
  return RECIPES.filter((r) => (!families || families.includes(r.family)) && wordsIn(words, shown ? `${r.name} ${shown(r) ?? ''}` : r.name)).map((r) => r.id);
}
export function marketRecipesOf(list) {
  if (!Array.isArray(list)) return null;
  return [...new Set(list.slice(0, 2 * RECIPES.length).filter((id) => typeof id === 'string' && !!recipeById(id)))];
}
export const MARKET_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;
export const MARKET_ID_RE = /^[A-Za-z0-9_-]{4,40}$/;

export const unitsOk = (n, max = MARKET_UNITS_MAX) => Number.isSafeInteger(n) && n >= 1 && n <= max;
export const priceOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= MARKET_PRICE_MAX;
export const wearOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= WEAR_WHOLE;
export const provenanceOk = (p) => typeof p === 'string' && PROVENANCE_RE.test(p);

export const listingFee = (worth) => Math.max(1, Math.ceil(worth / 100));
export const saleTax = (total) => Math.floor((total * MARKET_TAX_PCT) / 100);
export const saleTaxOn = (before, total) => saleTax(before + total) - saleTax(before);
export const fillTaxOn = (before, total, last = false) => { const t = saleTaxOn(before, total); return last && total >= 1 && total - t < 1 ? total - 1 : t; };
export const saleTithe = (total, pct = MARKET_TITHE_PCT) => Math.floor((Math.max(0, total) * Math.max(0, pct)) / 100);
export const saleTitheOn = (before, total, pct = MARKET_TITHE_PCT) => saleTithe(before + total, pct) - saleTithe(before, pct);
export const sellerGets = (total, tithePct = MARKET_TITHE_PCT) => total - saleTax(total) - saleTithe(total, tithePct);

export const MARKET_CURRENCIES = Object.freeze(['marks', 'gold']);
export const currencyOk = (c) => MARKET_CURRENCIES.includes(c);
export const STORE_ORIGINS = Object.freeze(['own', 'bought', 'gold']);
// Gold never becomes Drakes: gold-bought units list only for gold, and Drakes-bought units never list for gold.
export const listableOrigins = (currency) => (currency === 'gold' ? Object.freeze(['own', 'gold']) : Object.freeze(['own', 'bought']));
export const MARKET_GOLD_HELD_MAX = 10 * MARKS_MAX;
export function goldSaleOf(before, total) {
  const tax = saleTaxOn(before, total), fee = listingFee(total), tithe = saleTitheOn(before, total);
  return { tax, fee, tithe, gets: Math.max(0, total - tax - fee - tithe) };
}
export const goldText = (n) => `${Number(n).toLocaleString('en-US')} gold`;

export const hubReport = (x, y) => `${x},${y}`;
export const hubPixelOk = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y) && x >= 0 && x < 1000 && y >= 0 && y < 500;
export function parseHubReport(s) {
  const m = typeof s === 'string' ? /^(\d{1,3}),(\d{1,3})$/.exec(s) : null;
  if (!m) return null;
  const x = Number(m[1]), y = Number(m[2]);
  return hubPixelOk(x, y) ? { x, y } : null;
}
/**
 * @param {Array<{ account: string, report: string, at: number }>} rows
 * @param {{ x: number, y: number }|null} own
 */
export function hubPixel(rows, own = null) {
  const f = witnessedFact(rows, parseHubReport);
  if (f.state !== 'none' && Number.isSafeInteger(f.x)) return { x: /** @type {number} */ (f.x), y: /** @type {number} */ (f.y), confirmed: factConfirmed(f) };
  return own && hubPixelOk(own.x, own.y) ? { x: own.x, y: own.y, confirmed: false } : null;
}
export const roadPixels = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y));
export function courierFee(units, pixels) {
  const loads = Math.ceil(units / COURIER.load);
  return Math.max(COURIER.least, Math.ceil((loads * (COURIER.pixelsAMark + pixels)) / COURIER.pixelsAMark));
}
export const courierSeconds = (pixels) => COURIER.baseS + 60 * Math.ceil(pixels / COURIER.pixelsAMinute);

export function wearOf(item) {
  const max = Number(item?.maxCondition) || 0;
  if (max <= 0) return WEAR_WHOLE;
  const cur = Math.max(0, Number(item?.currentCondition) || 0);
  if (cur >= max) return WEAR_WHOLE;
  return Math.max(1, Math.min(WEAR_WHOLE - 1, Math.round((cur * WEAR_WHOLE) / max)));
}
export function wearCondition(maxCondition, wear) {
  if (!(maxCondition > 0)) return maxCondition;
  return Math.max(1, Math.min(maxCondition, Math.round((maxCondition * wear) / WEAR_WHOLE)));
}
export const wearText = (wear) => (wear >= WEAR_WHOLE ? null : `worn to ${Math.max(1, Math.min(99, Math.round(wear / 10)))}%`);

/** @param {Array<{ price: number, units: number }>} rows */
export function medianOf(rows) {
  const sorted = (rows ?? []).filter((r) => r && r.units > 0 && r.price > 0).sort((a, b) => a.price - b.price);
  const n = sorted.reduce((s, r) => s + r.units, 0);
  if (!n) return null;
  const at = (k) => { let seen = 0; for (const r of sorted) { seen += r.units; if (seen >= k) return r.price; } return sorted[sorted.length - 1].price; };
  return n % 2 ? at((n + 1) / 2) : (at(n / 2) + at(n / 2 + 1)) / 2;
}
/**
 * @param {Array<{ day: number, price: number, units: number }>} rows
 * @param {number} today
 */
export function medianLine(rows, today, days = MARKET_MEDIAN_DAYS) {
  const out = [];
  for (let d = today - days + 1; d <= today; d++) out.push(medianOf((rows ?? []).filter((r) => r.day === d)));
  return out;
}
export const medianText = (m) => (m == null ? '-' : Number.isInteger(m) ? String(m) : m.toFixed(1));

export const UNYIELDED = Object.freeze([]);
export const pieceListable = (recipeId) => CRAFTED_FAMILIES.some(([f]) => f === recipeById(recipeId)?.family);

export function marketCatalogue() {
  const herbs = Object.entries(PLANT_GROUP_TEMPLATES).flatMap(([g, ts]) => ts.map((t) => `${g}:${t}`));
  const all = [...MINED_KEYS, ...FOOD_KEYS, ...PANTRY_KEYS, ...herbs].filter((k) => !UNYIELDED.includes(k)).map((k) => material(k)).filter(Boolean);
  const order = MATERIAL_FAMILIES.map(([f]) => f);
  return all.sort((a, b) => (order.indexOf(a.family) - order.indexOf(b.family)) || (a.tier - b.tier));
}

export const marketOpen = (board, prof, marks) => board === true && prof === true && marks === true;

export const AUCTION_S = 24 * 3600;
export const AUCTION_RAISE_PCT = 5;
export const AUCTION_LATE_S = 120;
export const AUCTION_ADD_S = 120;
export const AUCTION_BID_MAX = MARKS_MAX;
export const bidOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= AUCTION_BID_MAX;
export const auctionNext = (high, opening) => (high == null ? opening : high + Math.max(1, Math.ceil((high * AUCTION_RAISE_PCT) / 100)));
export const auctionEnd = (endsAt, atS) => (endsAt - atS < AUCTION_LATE_S ? endsAt + AUCTION_ADD_S : endsAt);
export const AUCTION_GRACE_S = 7 * 86_400;
export const auctionable = (recipeId, quality) => quality === MASTERWORK && pieceListable(recipeId) && takesQuality(/** @type {any} */ (recipeById(recipeId)));

// A listed piece's record must fit the market routes' 4 KiB body (MAX_BODY_BYTES in server-account/src/service.js).
export const GOOD_RECORD_MAX = 2048;
export const MARKET_HELD_MAX = 64;
// Equals ARROW_TEMPLATE in src/items/inventory.js.
export const GOOD_ARROW_TEMPLATE = 131;
export const GOODS_FAMILIES = Object.freeze([
  Object.freeze(['weapons', 'Weapons']), Object.freeze(['armour', 'Armor']), Object.freeze(['clothing', 'Clothing']),
  Object.freeze(['jewellery', 'Jewelry and gems']), Object.freeze(['other', 'Everything else']),
]);
export const GOOD_GROUP_FAMILIES = Object.freeze([
  Object.freeze(['Weapons', 'weapons']), Object.freeze(['Armor', 'armour']),
  Object.freeze(['MensClothing', 'clothing']), Object.freeze(['WomensClothing', 'clothing']),
  Object.freeze(['Jewellery', 'jewellery']), Object.freeze(['Gems', 'jewellery']),
]);
export function goodFamily(rec) {
  return GOOD_GROUP_FAMILIES.find(([group]) => group === rec?.group)?.[1] ?? 'other';
}
let _storesForms = /** @type {Set<string>|null} */ (null);
export function storesForm(rec) {
  if (!_storesForms) {
    const keys = [...MINED_KEYS, ...Object.entries(PLANT_GROUP_TEMPLATES).flatMap(([g, ts]) => ts.map((t) => `${g}:${t}`))];
    _storesForms = new Set(keys.map((k) => material(k)).filter((m) => m && Number.isSafeInteger(m.templateIndex))
      .map((m) => (m.group ? `${m.group}:${m.templateIndex}` : `*:${m.templateIndex}`)));
  }
  return _storesForms.has(`${rec?.group}:${rec?.templateIndex}`) || _storesForms.has(`*:${rec?.templateIndex}`);
}
/** @param {any} rec */
export function goodRefusal(rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec) || !Number.isSafeInteger(rec.templateIndex)) return 'shape';
  if (rec.equipSlot != null) return 'worn';
  if (rec.locked === true) return 'locked';
  if (rec.questItem) return 'quest';
  if ((rec.timeForItemToDisappear ?? 0) !== 0) return 'summoned';
  if (boundRecord(rec)) return 'bound';
  if (rec.templateIndex === GOLD_PIECES_TEMPLATE && rec.group === 'Currency') return 'gold';
  if (VALUE_IS_IDENTITY_TEMPLATES.includes(rec.templateIndex)) return 'letter';
  if (BOAT_TEMPLATES.includes(rec.templateIndex)) return 'boat';
  if (rec.templateIndex === GOOD_ARROW_TEMPLATE) return 'arrows';
  if (storesForm(rec)) return 'stores';
  if (!tradeableRecord(rec)) return 'shape';
  let text = null;
  try { text = JSON.stringify(rec); } catch { return 'shape'; }
  return text.length > GOOD_RECORD_MAX ? 'large' : null;
}
export const GOOD_REFUSAL_WORDS = Object.freeze({
  shape: 'not an item the market knows',
  worn: 'worn - take it off first',
  locked: 'locked - unlock it first',
  quest: 'a quest\'s',
  summoned: 'summoned',
  bound: 'bound to you',
  gold: 'gold sells as gold',
  letter: 'a letter of credit is gold',
  boat: 'a boat\'s',
  arrows: 'arrows go in a quiver',
  stores: 'a Stores material, sold only from your Stores',
  large: 'too much to write on a board',
});
