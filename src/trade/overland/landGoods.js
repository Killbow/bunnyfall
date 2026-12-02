// @ts-check
import { registerCustomTemplates, setItemFields, mintCondition } from '../../items/itemTemplates.js';
import { isTradeRegion } from './regionGraph.js';

// Overland trade goods carried by land between towns. Templates run from LAND_GOODS_TEMPLATE in list order (2200 to
// 2216), so saved items depend on the LAND_GOODS order. Sea goods sit lower, at GOODS_TEMPLATE in tradeGoods.js.
export const LAND_GOODS_TEMPLATE = 2200;
export const LAND_GOODS_GROUP = 'UselessItems2';

/** @typedef {'desert'|'mountain'|'rainforest'|'swamp'|'subtropical'|'mountainWoods'|'woodland'|'hauntedWoodland'} ClimateKey */
/** @typedef {{ id: string, name: string, unit: string, units: string, base: number, kg: number, tier: 1|2|3|4, climates: readonly ClimateKey[], icon: readonly number[] }} LandGood */

/**
 * @param {string} id @param {string} name @param {string} unit @param {string} units
 * @param {number} base @param {number} kg @param {1|2|3|4} tier @param {ClimateKey[]} climates @param {number[]} icon
 * @returns {LandGood}
 */
const good = (id, name, unit, units, base, kg, tier, climates, icon) => Object.freeze({
  id, name, unit, units, base, kg, tier, climates: Object.freeze(climates), icon: Object.freeze(icon),
});

/** @type {readonly LandGood[]} */
export const LAND_GOODS = Object.freeze([
  good('timber', 'Timber', 'bundle', 'bundles', 8, 15, 1, ['woodland', 'mountainWoods', 'hauntedWoodland'], [205, 17]),
  good('salt', 'Salt', 'sack', 'sacks', 6, 12, 1, ['desert', 'subtropical'], [205, 18]),
  good('hides', 'Hides', 'bundle', 'bundles', 10, 12, 1, ['mountain', 'mountainWoods', 'swamp'], [205, 24]),
  good('clay', "Potter's Clay", 'crate', 'crates', 9, 14, 1, ['subtropical', 'rainforest', 'swamp'], [254, 63]),
  good('barley', 'Barley', 'sack', 'sacks', 7, 12, 1, ['woodland', 'subtropical'], [205, 17]),
  good('dyes', 'Dyes', 'crate', 'crates', 24, 6, 2, ['rainforest', 'swamp'], [205, 11]),
  good('copper', 'Copper Ore', 'crate', 'crates', 22, 10, 2, ['mountain', 'desert', 'mountainWoods'], [254, 63]),
  good('honey', 'Honey', 'crate', 'crates', 26, 8, 2, ['woodland', 'hauntedWoodland'], [205, 11]),
  good('linen', 'Linen', 'bolt', 'bolts', 20, 6, 2, ['subtropical', 'woodland'], [205, 21]),
  good('glass', 'Glassware', 'crate', 'crates', 55, 5, 3, ['desert', 'subtropical'], [254, 4]),
  good('furs', 'Furs', 'bundle', 'bundles', 60, 5, 3, ['mountain', 'mountainWoods', 'woodland'], [205, 24]),
  good('incense', 'Incense', 'crate', 'crates', 65, 3, 3, ['desert', 'rainforest'], [205, 18]),
  good('tinctures', 'Herbal Tinctures', 'crate', 'crates', 50, 3, 3, ['swamp', 'hauntedWoodland', 'rainforest'], [205, 11]),
  good('curios', 'Dwarven Curios', 'crate', 'crates', 180, 4, 4, ['mountain', 'desert'], [254, 70]),
  good('silverwork', 'Silverwork', 'crate', 'crates', 160, 3, 4, ['mountain', 'woodland', 'mountainWoods'], [254, 65]),
  good('saffron', 'Saffron', 'pouch', 'pouches', 200, 1, 4, ['subtropical', 'rainforest', 'desert'], [205, 18]),
  good('nightshade', 'Nightshade Essence', 'vial', 'vials', 170, 1, 4, ['hauntedWoodland', 'swamp'], [254, 8]),
]);

/** Trading level needed to buy a tier. */
export const TIER_LEVEL = Object.freeze({ 1: 1, 2: 10, 3: 20, 4: 35 });
/** Daily crates per good per town, by tier. */
export const TIER_STOCK = Object.freeze({ 1: 40, 2: 20, 3: 10, 4: 5 });

/** @type {Readonly<Record<number, ClimateKey>>} */
const CLIMATE_KEYS = Object.freeze({
  224: 'desert', 225: 'desert', 226: 'mountain', 227: 'rainforest', 228: 'swamp',
  229: 'subtropical', 230: 'mountainWoods', 231: 'woodland', 232: 'hauntedWoodland',
});
/** @param {number} climateIndex @returns {ClimateKey|null} */
export const climateKeyOf = (climateIndex) => CLIMATE_KEYS[climateIndex] ?? null;

export const landGoodById = (/** @type {string} */ id) => LAND_GOODS.find((g) => g.id === id) ?? null;
export const landGoodTemplate = (/** @type {string} */ id) => { const i = LAND_GOODS.findIndex((g) => g.id === id); return i < 0 ? null : LAND_GOODS_TEMPLATE + i; };
export const landGoodOfTemplate = (/** @type {any} */ t) => (Number.isInteger(t) && t >= LAND_GOODS_TEMPLATE && t < LAND_GOODS_TEMPLATE + LAND_GOODS.length ? LAND_GOODS[t - LAND_GOODS_TEMPLATE] : null);
export const isLandGood = (/** @type {any} */ item) => !!landGoodOfTemplate(item?.templateIndex);

export const LAND_GOODS_ROWS = Object.freeze(LAND_GOODS.map((g, i) => Object.freeze({
  index: LAND_GOODS_TEMPLATE + i, name: g.name, baseWeight: g.kg, hitPoints: 1, capacityOrTarget: 0, basePrice: g.base,
  enchantmentPoints: 0, rarity: 2 + g.tier, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: g.icon[0], worldTextureRecord: g.icon[1], playerTextureArchive: 0,
  playerTextureRecord: 0, stackable: true,
})));
// itemLaw.js imports this module so these templates are registered.
registerCustomTemplates(LAND_GOODS_ROWS);

/**
 * Packs where a crate was bought into one item-field integer: region 0..61, then the town's pixel position (for region
 * 0, the Alik'r Desert, that is just py * 1000 + px).
 * @param {number} region @param {number} px @param {number} py
 */
export const packFrom = (region, px, py) => region * 1_000_000 + py * 1000 + px;

/**
 * @param {any} n
 * @returns {{ region: number, px: number, py: number } | null} null unless n is a safe non-negative integer from a trade region
 *   (0..61 except 31, the sea)
 */
export function unpackFrom(n) {
  if (!Number.isSafeInteger(n) || n < 0) return null;
  const region = Math.floor(n / 1_000_000);
  if (!isTradeRegion(region)) return null;
  const rest = n % 1_000_000;
  return { region, px: rest % 1000, py: Math.floor(rest / 1000) };
}

/**
 * Mints a stack of a land good bought at `from` (a packFrom value; the validated item field tradeFrom). Crates from
 * different origins never merge (stacksWith in inventory.js). Throws on an unknown good id.
 * @param {string} id @param {number} n @param {number} from
 */
export function mintLandGood(id, n, from) {
  const templateIndex = landGoodTemplate(id);
  if (templateIndex == null) throw new Error(`unknown land good: ${id}`);
  const item = mintCondition(setItemFields({ group: LAND_GOODS_GROUP, templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: Math.max(1, n | 0) }));
  item.tradeFrom = from;
  return item;
}
