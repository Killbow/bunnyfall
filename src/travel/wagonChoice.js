// @ts-check
// BUNNYFALL CHOOSE-WAGON: which of the wagons a character owns is the one in use. Without a choice the best one is
// (wagonKinds.js activeWagonItem); a choice marks one wagon item `wagonPick`, kept in the save with the item.
// Chosen at a Wagon Yard's Wagonwright ("Your wagons", world/yardsPortsWorld.js chooseWagonAtYard).
import { WAGON_KINDS, isWagonItem, wagonKindOf, activeWagonItem, wagonKgLimitOf } from './wagonKinds.js';
import { totalWeight } from '../items/inventory.js';

export const WAGON_CHOICE_MAX = 9;   // one key a wagon, Digit1..Digit9

export const WAGON_CHOICE_TEXT = Object.freeze({
  title: 'Which wagon do you want to use?',
  none: 'You own no wagon.',
  one: 'You own only one wagon.',
  inUse: ' (in use)',
  best: 'Always use my best wagon',
  cancel: 'Leave it as it is',
  out: 'Send your wagon away first (Stable, or the transport window), so it is not out on the road.',
  driving: 'Get down from your wagon first.',
  cargo: 'Your wagon holds trade goods. Sell them before you change wagons.',
  heavy: (/** @type {string} */ name, /** @type {number} */ kg) => `Your cargo is too heavy for the ${name}: it holds ${kg} kg.`,
  chose: (/** @type {string} */ name) => `You now use your ${name}.`,
  bestNow: (/** @type {string} */ name) => `You now always use your best wagon, the ${name}.`,
});

export const wagonName = (/** @type {any} */ item) => WAGON_KINDS[wagonKindOf(item)].name;
/** @param {any[]|null|undefined} items */
export const ownedWagons = (items) => (items ?? []).filter(isWagonItem);

/**
 * Why the wagon in use cannot change now, or null.
 * @param {{ items: any[], wagonItems?: any[]|null, target: any, stowed: boolean, driving: boolean, cargoLocked: boolean }} o
 */
export function wagonChoiceRefusal({ items, wagonItems, target, stowed, driving, cargoLocked }) {
  if (activeWagonItem(items) === target) return null;
  if (driving) return WAGON_CHOICE_TEXT.driving;
  if (cargoLocked) return WAGON_CHOICE_TEXT.cargo;
  if (!stowed) return WAGON_CHOICE_TEXT.out;
  const kg = wagonKgLimitOf(wagonKindOf(target));
  if (totalWeight(wagonItems ?? []) > kg) return WAGON_CHOICE_TEXT.heavy(wagonName(target), kg);
  return null;
}

/** Marks `target` as the wagon in use, or with null clears every mark (the best wagon is used). @param {any[]} items @param {any|null} target */
export function chooseWagon(items, target) {
  for (const it of ownedWagons(items)) {
    if (it === target) it.wagonPick = true;
    else delete it.wagonPick;
  }
}

/** The best wagon by rank, ignoring any choice. @param {any[]} items */
export function bestWagon(items) {
  let best = null, rank = -1;
  for (const it of ownedWagons(items)) { const r = WAGON_KINDS[wagonKindOf(it)].rank; if (r > rank) { best = it; rank = r; } }
  return best;
}
