// @ts-check
// The order of a shop's Buy list once every shelf is gathered into one window (trade/wholeShop.js). Classic
// Daggerfall and DFU show a shelf as a flat list in the order it was stocked (DaggerfallInventoryWindow
// .FilterRemoteItems: "a flat list, as that is Daggerfall's behaviour"), and a shelf is stocked group by group in the
// order of the shop's own item-group table, then template by template within a group (shopStock.js). Gathered
// shelves would repeat that run once per shelf, so the whole list is sorted the same way instead:
//   1. item group, in the shop's table order (an Armorer: armor, then weapons); groups the table does not name
//      (extra stock, things the player sold) follow in DFU's ItemGroups order;
//   2. template, in the group's DFU order; templates outside it (mod and Bunnyfall items) after, by index;
//   3. material, lowest first (iron before steel, leather before chain);
//   4. the item's full name.
// Equal keys keep their gathered order (Array.prototype.sort is stable). Only the order changes: no price, no stock.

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
