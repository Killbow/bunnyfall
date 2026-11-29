import { calculateCost } from './shopStock.js';
import { templateByIndex, TRANSPORT_HORSE, TRANSPORT_SMALL_CART } from '../items/itemTemplates.js';
import { isEnchantedItem } from '../magic/enchantments.js';
import { MINUTES_PER_DAY, MINUTES_PER_HOUR } from '../world/gameDate.js';
import { getBool } from '../platform/settings.js';
import { conditionBasedPricesOn, conditionRepairCostBase } from '../mods/rriRealism.js';
import { localizedText } from '../ui/textManager.js';
import { stampLayout, layoutStampOfMapId, recordStands } from '../world/layoutPins.js';
import { spendOwnMends } from '../items/foundMark.js';

export const REPAIR_COST_SCALE = 1 / 3;
export function calculateItemRepairCost(baseItemValue, shopQuality, condition, max, opts = {}) {
  const cost = dfuItemRepairCost(baseItemValue, shopQuality, condition, max, { ...opts, instantRepairs: false });
  return cost > 0 ? Math.max(1, Math.round(cost * REPAIR_COST_SCALE)) : cost;
}
export function dfuItemRepairCost(baseItemValue, shopQuality, condition, max, { reducedRepairCost = null, priceAdjustment = 1000, instantRepairs = getBool('Controls', 'InstantRepairs') } = {}) {
  if (condition === max) return 0;
  let cost = conditionBasedPricesOn() ? conditionRepairCostBase(baseItemValue, condition, max, instantRepairs) : Math.trunc(10 * baseItemValue / 100);
  if (cost < 1) cost = 1;
  cost = calculateCost(cost, shopQuality, priceAdjustment);
  return reducedRepairCost ? reducedRepairCost(cost) : cost;
}

// Repair time is in classic minutes: damage * MINUTES_PER_DAY / 1000, where DFU uses seconds, with a floor of one
// day.
export function calculateItemRepairTime(condition, max) {
  const damage = max - condition;
  const repairTime = Math.trunc(damage * MINUTES_PER_DAY / 1000);
  return Math.max(repairTime, MINUTES_PER_DAY);
}

export const isBeingRepaired = (item) => item?.repairData != null;
export const isBeingRepairedAt = (item, buildingKey, mapId = null) => isBeingRepaired(item)
  && (recordStands(item.repairData) ? item.repairData.buildingKey === buildingKey : mapId != null && item.repairData.mapId === mapId);
export const repairTimeDone = (item) => (item.repairData?.timeStarted ?? 0) + (item.repairData?.repairTime ?? 0);
export const isRepairFinished = (item, nowMinutes) => isBeingRepaired(item) && repairTimeDone(item) <= nowMinutes;

// item.repairData exists only while the item is being repaired, and it saves with the plain item JSON.
export function leaveForRepair(item, buildingKey, repairTime, nowMinutes, mapId = 0) {
  if (isBeingRepaired(item)) return;
  item.repairData = { buildingKey, timeStarted: nowMinutes, repairTime };
  if (mapId) stampLayout(Object.assign(item.repairData, { mapId }), layoutStampOfMapId(mapId));
}

export function collectRepaired(item) { delete item.repairData; }

export const daysUntil = (timeMinutes, nowMinutes) => Math.ceil((timeMinutes - nowMinutes) / MINUTES_PER_DAY);

export const MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID = 33;
export const DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID = 24;
export const CANNOT_BE_REPAIRED_TEXT = 'This cannot be repaired.';
export const INTERRUPT_REPAIR_TEXT = "Take back that item before it's repaired?";
export const cannotBeRepairedText = () => localizedText('cannotBeRepaired', CANNOT_BE_REPAIRED_TEXT);
export const interruptRepairText = () => localizedText('interruptRepair', INTERRUPT_REPAIR_TEXT);
export const TRANSPORT_CANNOT_BE_REPAIRED_TEXT = 'A smith does not repair horses or wagons. A town\u2019s Wagon Yard repairs wagons.';
export function repairRefusal(item, { allowMagicRepairs = false } = {}) {
  if (item?.templateIndex === TRANSPORT_HORSE || item?.templateIndex === TRANSPORT_SMALL_CART) return 'transport';
  if (isEnchantedItem(item) && !allowMagicRepairs) return 'magic';
  if (templateByIndex(item.templateIndex)?.isNotRepairable) return 'notRepairable';
  if ((item.currentCondition ?? 0) === (item.maxCondition ?? 0)) return 'undamaged';
  return null;
}

// The longest job stretches to longest + (total - longest) / 2, and a job already committed never gets shorter.
export function updateRepairTimes(items, { commit = false, nowMinutes = 0, buildingKey = 0, mapId = 0, instantRepairs = false } = {}) {
  const out = new Map();
  if (instantRepairs) return out;
  let totalRepairTime = 0, longestRepairTime = 0;
  let itemLongestTime = null;
  const previous = new Map();
  for (const item of items) {
    const repairDone = isBeingRepaired(item) ? isRepairFinished(item, nowMinutes) : item.currentCondition === item.maxCondition;
    if (repairDone) continue;
    if (isBeingRepaired(item)) previous.set(item, item.repairData.repairTime);
    const repairTime = calculateItemRepairTime(item.currentCondition, item.maxCondition);
    if (commit && !isBeingRepaired(item)) leaveForRepair(item, buildingKey, repairTime, nowMinutes, mapId);
    totalRepairTime += repairTime;
    if (repairTime > longestRepairTime) { longestRepairTime = repairTime; itemLongestTime = item; }
    if (commit) item.repairData.repairTime = repairTime;
    out.set(item, repairTime);
  }
  if (itemLongestTime) {
    const modifiedLongestTime = longestRepairTime + Math.trunc((totalRepairTime - longestRepairTime) / 2);
    if (commit) itemLongestTime.repairData.repairTime = modifiedLongestTime;
    out.set(itemLongestTime, modifiedLongestTime);
  }
  for (const [item, prev] of previous) {
    const clamped = Math.max(out.get(item) ?? prev, prev);
    if (commit) item.repairData.repairTime = clamped;
    out.set(item, clamped);
  }
  return out;
}

export function repairJobsAt(entity, buildingKey, nowMinutes, mapId = null) {
  const out = [];
  for (const item of entity.otherItems ?? []) {
    if (!isBeingRepaired(item) || isBeingRepairedAt(item, buildingKey, mapId)) out.push(item);
    if (isRepairFinished(item, nowMinutes)) repairWhole(item);
  }
  return out;
}

/**
 * @param {any} item
 * @returns {any}
 */
export function repairWhole(item) {
  spendOwnMends(item);
  item.currentCondition = item.maxCondition;
  return item;
}

export function repairCountdown(item, nowMinutes, estimateMinutes = null) {
  if (isBeingRepaired(item)) {
    const doneAt = repairTimeDone(item);
    return { done: doneAt <= nowMinutes, doneAt, minutesLeft: Math.max(0, doneAt - nowMinutes), estimate: false };
  }
  if (item.currentCondition === item.maxCondition) return null;
  const time = estimateMinutes ?? calculateItemRepairTime(item.currentCondition, item.maxCondition);
  return { done: false, doneAt: nowMinutes + time, minutesLeft: time, estimate: true };
}
export function repairCountdownText(c) {
  if (!c) return null;
  if (c.done) return 'Ready';
  const days = Math.ceil(c.minutesLeft / MINUTES_PER_DAY);
  const hours = Math.max(1, Math.ceil(c.minutesLeft / MINUTES_PER_HOUR));
  const span = c.minutesLeft >= MINUTES_PER_DAY ? `${days} day${days === 1 ? '' : 's'}` : `${hours} hour${hours === 1 ? '' : 's'}`;
  return c.estimate ? `About ${span}` : `Ready in ${span}`;
}

export function repairStatusLabel(item, nowMinutes, estimateMinutes = null) {
  const repairDone = isBeingRepaired(item) ? isRepairFinished(item, nowMinutes) : item.currentCondition === item.maxCondition;
  if (repairDone) return localizedText('repairDone', 'DONE');
  const doneAt = isBeingRepaired(item)
    ? repairTimeDone(item)
    : nowMinutes + (estimateMinutes ?? calculateItemRepairTime(item.currentCondition, item.maxCondition));
  return localizedText('repairDays', '%d days').replaceAll('%d', String(daysUntil(doneAt, nowMinutes)));
}
