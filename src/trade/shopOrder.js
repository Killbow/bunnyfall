// @ts-check
// The order of a shop's Buy list once every shelf is gathered into one window (trade/wholeShop.js): item group,
// template, material, then name, the way one classic shelf is stocked. Only the order changes: no price, no stock.
// Notes: docs/notes/trade.md.

import { SHOP_ITEM_GROUPS, GROUP_NAMES } from './shopStock.js';
import { GROUP_TEMPLATE_INDICES } from '../items/itemTemplates.js';
import { itemLongName } from '../items/itemInfo.js';

/** DFU ItemGroups id of each group name. */
const GROUP_ID = Object.freeze(Object.fromEntries(Object.entries(GROUP_NAMES).map(([id, name]) => [name, Number(id)])));
const UNKNOWN = 1e6;

/**
 * The rank of each group for one shop type: its table's groups first, in table order.
 * @param {number|null|undefined} buildingType
 * @returns {Map<string, number>}
 */
function groupRanks(buildingType) {
  const ranks = new Map();
  const pairs = (buildingType != null && SHOP_ITEM_GROUPS[buildingType]) || [];
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    const name = GROUP_NAMES[pairs[i]];
    if (!name || ranks.has(name)) continue;
    ranks.set(name, ranks.size);
    // A clothing table entry stands for both cuts (the shelf swaps to the player's gender).
    const twin = name === 'MensClothing' ? 'WomensClothing' : name === 'WomensClothing' ? 'MensClothing' : null;
    if (twin && !ranks.has(twin)) ranks.set(twin, ranks.get(name));
  }
  return ranks;
}

/**
 * A comparator for a shop's gathered Buy list.
 * @param {number|null|undefined} buildingType the shop's building type (SHOP_ITEM_GROUPS key)
 * @param {{ nameOf?: (item: any) => string }} [opts]
 * @returns {(a: any, b: any) => number}
 */
export function shopItemOrder(buildingType, { nameOf = (it) => itemLongName(it) } = {}) {
  const ranks = groupRanks(buildingType);
  /** @type {WeakMap<object, [number, number, number, number, string]>} */
  const keys = new WeakMap();
  const keyOf = (it) => {
    let k = keys.get(it);
    if (k) return k;
    const group = it?.group ?? '';
    const groupRank = ranks.has(group) ? /** @type {number} */ (ranks.get(group)) : ranks.size + (GROUP_ID[group] ?? UNKNOWN);
    const listed = GROUP_TEMPLATE_INDICES[group]?.indexOf(it?.templateIndex) ?? -1;
    const templateRank = listed >= 0 ? listed : UNKNOWN;
    const template = Number(it?.templateIndex) || 0;
    const material = Number(it?.material) || 0;
    let name = '';
    try { name = String(nameOf(it) ?? ''); } catch { name = String(it?.name ?? ''); }
    k = [groupRank, templateRank, template, material, name];
    keys.set(it, k);
    return k;
  };
  return (a, b) => {
    const ka = keyOf(a), kb = keyOf(b);
    for (let i = 0; i < 4; i++) if (ka[i] !== kb[i]) return /** @type {number} */ (ka[i]) - /** @type {number} */ (kb[i]);
    return ka[4] < kb[4] ? -1 : ka[4] > kb[4] ? 1 : 0;
  };
}
