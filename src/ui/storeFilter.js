// @ts-check
import { PACK_PAGES, pageOf } from './packPages.js';
import { isMaterialItem } from '../professions/materialsBag.js';
import { RARITIES, RARITY_ORDER, rarityOf } from '../items/lootRarity.js';
import { materialName, metalLabel, itemSaysMaterial } from '../items/itemInfo.js';
import { t } from './textManager.js';

export const STORE_FILTER_KINDS = Object.freeze(new Set(['wagon', 'storage', 'bag', 'container']));
export const STORE_FILTERS = Object.freeze([['all', 'All'], ['materials', 'Materials'], ...PACK_PAGES]);
const IDS = new Set(STORE_FILTERS.map(([id]) => id));
export const freshStoreFilter = (kind = null) => ({ kind, cat: 'all', rarity: 'all', material: 'all', query: '' });

export const storeFilterAccepts = (it, cat) => (!IDS.has(cat) || cat === 'all' ? true : cat === 'materials' ? isMaterialItem(it) : pageOf(it) === cat);

const RARITY_IDS = new Set(RARITY_ORDER);
export const storeRarityAccepts = (it, rarity) => !RARITY_IDS.has(rarity) || rarityOf(it) === rarity;

export const storeQuery = (q) => String(q ?? '').trim().toLowerCase().slice(0, 40);

/**
 * @param {any[]} items
 * @param {{ cat?: string, rarity?: string, material?: string, query?: string }} filter
 * @param {(it: any) => string} nameOf
 */
export function filterStore(items, { cat = 'all', rarity = 'all', material = 'all', query = '' } = {}, nameOf = (it) => it?.name ?? '') {
  const q = storeQuery(query);
  return items.filter((it) => storeFilterAccepts(it, cat) && storeRarityAccepts(it, rarity) && storeMaterialAccepts(it, material) && (!q || String(nameOf(it) ?? '').toLowerCase().includes(q)));
}

/**
 * @param {any[]} items
 * @param {string} chosen
 * @returns {{ id: string, label: string, count: number }[]}
 */
export function storeFilterOptions(items, chosen = 'all') {
  const out = [];
  for (const [id, label] of STORE_FILTERS) {
    const count = id === 'all' ? items.length : items.filter((it) => storeFilterAccepts(it, id)).length;
    if (id === 'all' || count > 0 || id === chosen) out.push({ id, label, count });
  }
  return out;
}

/**
 * @param {any[]} items
 * @param {string} chosen
 * @returns {{ id: string, label: string, count: number }[]}
 */
export function storeRarityOptions(items, chosen = 'all') {
  const counts = new Map();
  for (const it of items) {
    const id = rarityOf(it);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const out = [{ id: 'all', label: t('inventory.store.rarityMenu', 'Rarity'), count: items.length }];
  for (const id of RARITY_ORDER) {
    const count = counts.get(id) ?? 0;
    if (count > 0 || id === chosen) out.push({ id, label: RARITIES[id].label, count });
  }
  return out;
}

const MATERIAL_ORDER = Object.freeze(['Leather', 'Chain', 'Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);
const MATERIAL_IDS = new Set(MATERIAL_ORDER);
export function storeMaterialOf(it) {
  // A metal the card withholds is not filterable, or the filter would say what the card does not.
  if (!itemSaysMaterial(it)) return '';
  const name = materialName(it);
  return MATERIAL_IDS.has(name) ? name : '';
}
export const storeMaterialAccepts = (it, material) => !MATERIAL_IDS.has(material) || storeMaterialOf(it) === material;

/**
 * @param {any[]} items
 * @param {string} chosen
 * @returns {{ id: string, label: string, count: number }[]}
 */
export function storeMaterialOptions(items, chosen = 'all') {
  const counts = new Map();
  for (const it of items) {
    const id = storeMaterialOf(it);
    if (!id) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const out = [{ id: 'all', label: t('inventory.store.materialMenu', 'Material'), count: items.length }];
  for (const id of MATERIAL_ORDER) {
    const count = counts.get(id) ?? 0;
    if (count > 0 || id === chosen) out.push({ id, label: metalLabel(id), count });
  }
  return out;
}
