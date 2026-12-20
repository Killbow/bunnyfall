// @ts-check
// BUNNYFALL: how the player's own pack list is shown: a name filter and a sort order. Both only change what the list
// shows; the pack's own order (the one drag-to-reorder edits and saves) is never rewritten. While a sort other than
// "own" is on, or a filter is typed, the list is not the pack's order, so the window turns reordering off.
import { itemBaseValue } from '../items/itemTemplates.js';
import { itemWeight } from '../items/inventory.js';
import { rarityRank } from '../items/lootRarity.js';
import { getPref, setPref } from './uiPrefs.js';
import { t } from './textManager.js';

export const PACK_SORTS = Object.freeze(['own', 'name', 'value', 'weight', 'rarity']);
// 'cheap' (lowest worth first) is offered by the shop's shelf only.
const SORT_IDS = new Set([...PACK_SORTS, 'cheap']);
export const PACK_QUERY_MAX = 40;

/** @param {string} id */
export function packSortLabel(id) {
  switch (id) {
    case 'name': return t('inventory.sort.name', 'Name');
    case 'value': return t('inventory.sort.value', 'Value');
    case 'weight': return t('inventory.sort.weight', 'Weight');
    case 'rarity': return t('inventory.sort.rarity', 'Rarity');
    default: return t('inventory.sort.own', 'Your order');
  }
}

export const packSort = () => { const s = String(getPref('packSort') ?? 'own'); return PACK_SORTS.includes(s) ? s : 'own'; };
/** @param {string} id */
export const setPackSort = (id) => setPref('packSort', PACK_SORTS.includes(id) ? id : 'own');

export const packQuery = (q) => String(q ?? '').trim().toLowerCase().slice(0, PACK_QUERY_MAX);

/** The worth of one entry in the list: a stack counts every piece. */
export function packWorth(it) {
  const each = typeof it?.value === 'number' && Number.isFinite(it.value) ? it.value : itemBaseValue(it);
  return each * Math.max(1, it?.stackCount ?? 1);
}

/** The weight of one entry in the list: itemWeight already counts the whole stack. */
export const packWeight = (it) => Number(itemWeight(it)) || 0;

/**
 * The rows a pack page shows. Ties keep the pack's own order, so equal items never jump around between renders.
 * @param {any[]} items the page's items, in the pack's order
 * @param {{ query?: string, sort?: string }} view
 * @param {(it: any) => string} nameOf the name the row shows
 */
export function packViewRows(items, { query = '', sort = 'own' } = {}, nameOf = (it) => it?.name ?? '') {
  const q = packQuery(query);
  const kept = q ? items.filter((it) => String(nameOf(it) ?? '').toLowerCase().includes(q)) : items.slice();
  if (!SORT_IDS.has(sort) || sort === 'own') return kept;
  const at = new Map(kept.map((it, i) => [it, i]));
  const key = sort === 'name' ? (it) => String(nameOf(it) ?? '').toLowerCase()
    : sort === 'value' ? (it) => -packWorth(it)
      : sort === 'cheap' ? (it) => packWorth(it)
      : sort === 'weight' ? (it) => -packWeight(it)
        : (it) => -rarityRank(it);
  const keys = new Map(kept.map((it) => [it, key(it)]));
  return kept.sort((a, b) => {
    const ka = keys.get(a), kb = keys.get(b);
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return (at.get(a) ?? 0) - (at.get(b) ?? 0);
  });
}

/** True while the list shows the pack in its own order, so a drag may reorder it. */
export const packReorderable = ({ query = '', sort = 'own' } = {}) => !packQuery(query) && (sort === 'own' || !SORT_IDS.has(sort));
