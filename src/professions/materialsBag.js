// @ts-check
import { BAG_KG_LIMIT, BAG_WORDS, CARRIED_MAX, hasBag, isBagItem, depositOrderOk } from '../net/bagLaw.js';
import { PLANT_GROUP_TEMPLATES, FOOD_KEYS, PANTRY_KEYS, MINED_KEYS, LOOSE_ONLY_KEYS, withdrawable } from '../net/professionLaw.js';
import { material } from '../net/nodeLaw.js';
import { mintMaterialItem, withdrawIntoPack } from './profItems.js';
import { addItem, totalWeight, effectiveUnitWeightInKg, canHoldAmount, packCanHoldAmount, isSummoned, isEnchanted } from '../items/inventory.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { PATRON_COUNTER_MARK } from '../net/patronLaw.js';

/** @param {any} it */
export const counterPiece = (it) => it?.[PATRON_COUNTER_MARK] === true;

export { hasBag, isBagItem };
export function bagItemsOf(entity) {
  if (!entity) return [];
  if (!Array.isArray(entity.bagItems)) entity.bagItems = [];
  return entity.bagItems;
}

export function materialKeys() {
  const herbs = Object.entries(PLANT_GROUP_TEMPLATES).flatMap(([g, list]) => list.map((t) => `${g}:${t}`));
  return [...herbs, ...FOOD_KEYS, ...PANTRY_KEYS, ...MINED_KEYS, ...LOOSE_ONLY_KEYS].filter((k) => !!material(k));
}

/** @type {Map<string, string>|null} */
let _byItem = null;
const itemKey = (it) => `${it?.group}|${it?.templateIndex}`;
function byItem() {
  if (_byItem) return _byItem;
  const m = new Map();
  for (const key of materialKeys()) {
    if (!withdrawable(key)) continue;
    for (const cc of key.startsWith('food:') ? [true, false] : [undefined]) {
      let it = null;
      try { it = mintMaterialItem(key, cc); } catch { it = null; }
      if (it && !m.has(itemKey(it))) m.set(itemKey(it), key);
    }
  }
  // The map is cached only once it holds a row, so a lookup made before every template registers does not stick.
  if (m.size) _byItem = m;
  return m;
}
export function materialKeyOfItem(item) {
  if (!item || item.questItem || isSummoned(item) || item.equipSlot != null || isEnchanted(item) || (item.foodStage ?? 0) > 0) return null;
  return byItem().get(itemKey(item)) ?? null;
}
export const isMaterialItem = (item) => materialKeyOfItem(item) != null;

export function heldOf(entity, key, { counter = true } = {}) {
  let n = 0;
  for (const list of [entity?.items ?? [], entity?.bagItems ?? [], entity?.wagonItems ?? []]) {
    for (const it of list) if (materialKeyOfItem(it) === key && (counter || !counterPiece(it))) n += it.stackCount ?? 1;
  }
  return n;
}

export function heldKeysOf(entity) {
  const keys = new Set();
  for (const list of [entity?.items ?? [], entity?.bagItems ?? [], entity?.wagonItems ?? []]) {
    for (const it of list) { const k = materialKeyOfItem(it); if (k) keys.add(k); }
  }
  return [...keys];
}

export function unitKgOf(key) {
  const it = mintMaterialItem(key);
  return it ? effectiveUnitWeightInKg(it) : 0;
}

export const bagWeight = (entity) => totalWeight(entity?.bagItems ?? []);
export function roomFor(entity, key) {
  const kg = unitKgOf(key);
  const inBag = hasBag(entity?.items) ? Math.max(0, canHoldAmount(CARRIED_MAX, kg, BAG_KG_LIMIT, bagWeight(entity))) : 0;
  const inPack = Math.max(0, packCanHoldAmount(entity, CARRIED_MAX, kg, entityMaxEncumbrance(entity)));
  return Math.min(CARRIED_MAX, inBag + inPack);
}

/**
 * @param {any} entity
 * @param {string} key
 * @param {number} n
 * @param {{ cc?: boolean, slowRot?: boolean, noRot?: boolean }} [opts]
 */
export function mintCarried(entity, key, n, { cc, slowRot = false, noRot = false } = {}) {
  const out = { bag: 0, pack: 0, left: 0 };
  if (!entity || !Number.isSafeInteger(n) || n < 1) return out;
  if (!withdrawable(key)) { out.left = n; return out; }
  if (!Array.isArray(entity.items)) entity.items = [];
  const kg = unitKgOf(key);
  for (let i = 0; i < n; i++) {
    const item = mintMaterialItem(key, cc);
    if (!item) { out.left += n - i; break; }
    if (slowRot === true) item.slowRot = true;
    if (noRot === true && key.startsWith('food:')) item.noRot = true;
    if (hasBag(entity.items) && canHoldAmount(1, kg, BAG_KG_LIMIT, bagWeight(entity)) >= 1) { addItem(bagItemsOf(entity), item, 'back'); out.bag++; continue; }
    if (packCanHoldAmount(entity, 1, kg, entityMaxEncumbrance(entity)) >= 1) { addItem(entity.items, item, 'back'); out.pack++; continue; }
    out.left++;
  }
  return out;
}

function listOf(entity, role) {
  if (role === 'bag') return hasBag(entity?.items) ? bagItemsOf(entity) : (entity.items ??= []);
  if (role === 'wagon') return (entity.wagonItems ??= []);
  return (entity.items ??= []);
}

/**
 * @param {any} entity
 * @param {string} key
 * @param {number} n
 * @param {string|null} [stamp]
 * @param {string|null} [order]
 */
export function takeCarried(entity, key, n, stamp = null, order = null, { counter = false } = {}) {
  /** @type {{ role: string, item: any, count: number, whole: boolean }[]} */
  const moves = [];
  let left = Math.max(0, n | 0);
  // Counter pieces are taken last, and only for a station's own put-in.
  for (const marked of counter ? [false, true] : [false]) for (const [role, list] of /** @type {[string, any[]][]} */ ([['bag', bagItemsOf(entity)], ['items', entity?.items ?? []], ['wagon', entity?.wagonItems ?? []]])) {
    for (let i = list.length - 1; i >= 0 && left > 0; i--) {
      const it = list[i];
      if (materialKeyOfItem(it) !== key || counterPiece(it) !== marked) continue;
      const count = it.stackCount ?? 1;
      const take = Math.min(left, count);
      if (take === count) { list.splice(i, 1); moves.push({ role, item: it, count, whole: true }); } else { it.stackCount = count - take; moves.push({ role, item: it, count: take, whole: false }); }
      left -= take;
    }
  }
  const taken = moves.reduce((a, m) => a + m.count, 0);
  if (stamp && taken > 0) (entity.bagTakes ??= {})[stamp] = { material: key, qty: taken, ...(depositOrderOk(order) ? { order } : {}) };
  const back = () => {
    for (const m of moves.reverse()) {
      const list = listOf(entity, m.role);
      if (m.whole) addItem(list, m.item, 'back');
      else if (list.includes(m.item)) m.item.stackCount = (m.item.stackCount ?? 1) + m.count;
      else addItem(list, { ...m.item, stackCount: m.count }, 'back');
    }
    moves.length = 0;
    if (stamp && entity?.bagTakes) delete entity.bagTakes[stamp];
  };
  return { taken, back };
}

export const bagTakesOf = (entity) => (entity?.bagTakes && typeof entity.bagTakes === 'object' ? entity.bagTakes : {});

/**
 * @param {any} entity
 * @param {string} key
 * @param {number} n
 * @param {{ cc?: boolean, slowRot?: boolean, noRot?: boolean }} [opts]
 */
export function giveCarried(entity, key, n, opts = {}) {
  const got = mintCarried(entity, key, n, opts);
  let over = 0;
  if (got.left > 0 && withdrawable(key)) over = withdrawIntoPack(entity, key, got.left, opts.cc, { slowRot: opts.slowRot === true, noRot: opts.noRot === true });
  return { bag: got.bag, pack: got.pack, over };
}

export function bagStoreRefusal(item) {
  return isMaterialItem(item) ? null : { reason: 'bagOnlyMaterials', text: BAG_WORDS.onlyMaterials };
}

export const bagMayLeave = (entity) => !(entity?.bagItems?.length > 0);

/** @param {any} entity */
export function emptyBagIntoPack(entity) {
  const out = { moved: 0, left: 0 };
  const bag = entity?.bagItems;
  if (!Array.isArray(bag) || !bag.length) return out;
  if (!Array.isArray(entity.items)) entity.items = [];
  // Pieces that are not materials move first, so a full pack never leaves them in the bag.
  const order = [...bag].sort((a, b) => (isMaterialItem(a) ? 1 : 0) - (isMaterialItem(b) ? 1 : 0));
  for (const it of order) {
    const count = it.stackCount ?? 1;
    const kg = effectiveUnitWeightInKg(it);
    const fit = kg > 0 ? Math.max(0, Math.min(count, packCanHoldAmount(entity, count, kg, entityMaxEncumbrance(entity)))) : count;
    if (fit >= count) {
      bag.splice(bag.indexOf(it), 1);
      addItem(entity.items, it, 'back');
    } else if (fit > 0) {
      it.stackCount = count - fit;
      addItem(entity.items, { ...it, stackCount: fit }, 'back');
    }
    out.moved += fit;
    out.left += count - fit;
  }
  return out;
}
