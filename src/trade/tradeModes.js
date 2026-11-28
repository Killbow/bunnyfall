import { calculateCost, calculateTradePrice, essentialPrice } from './shopStock.js';
import { GOLD_PIECE_WEIGHT_KG, isEnchanted } from '../items/inventory.js';
import { calculateItemRepairCost, repairRefusal } from './repairService.js';
import { itemValueOf, conditionPercentage, isAmmunition } from '../items/itemTemplates.js';
import { plateMetal } from '../items/armorMaterials.js';
import { WEAPON_MATERIALS } from '../characters/weapons.js';
import { craftedRarityWorth, socketsOf, gemWorthOf } from '../items/lootRarity.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { foundSalePercentage, isFoundMarked } from '../items/foundMark.js';
import { isCampfireKit } from '../systems/survival/items.js';
import { isFirewood } from '../systems/survival/restItems.js';
import { isPotion } from '../items/useItem.js';
import { HOLIDAYS } from '../world/holidays.js';
import { GUILDS } from '../guilds/guilds.js';
import { isBagItem } from '../net/bagLaw.js';
import { activeWagonItem } from '../travel/wagonKinds.js';
import { wagonSoldWhole } from '../travel/wagonUpkeep.js';
import { wagonUpkeepRules } from '../systems/upkeep/upkeepSwitch.js';
import { PATRON_COUNTER_MARK, COUNTER_PAID_MARK, COUNTER_VALUE_MARK } from '../net/patronLaw.js';
import { clearStolen } from '../justice/stolenGoods.js';
import {
  cureOfferMessageOffset, TRADE_MESSAGE_BASE_ID, NOT_ENOUGH_GOLD_ID,
} from '../guilds/guildServiceActions.js';
import { localizedText, formatText } from '../ui/textManager.js';

export { TRADE_MESSAGE_BASE_ID, NOT_ENOUGH_GOLD_ID };
export { GOLD_PIECE_WEIGHT_KG };

export const WINDOW_MODES = Object.freeze({
  Inventory: 0, Sell: 1, Buy: 2, Repair: 3, Identify: 4, SellMagic: 5,
});

export const MODE_ACTION_ART = Object.freeze({
  Buy: 'INVE08I0.IMG',
  Sell: 'INVE10I0.IMG',
  SellMagic: 'INVE10I0.IMG',
  Repair: 'INVE12I0.IMG',
  Identify: 'INVE14I0.IMG',
});
export const SELL_GOLD_ART = 'INVE11I0.IMG';

export const modeActionArt = (mode) => MODE_ACTION_ART[mode] ?? null;

export {
  DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID, MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID,
} from './repairService.js';

export const IDENTIFY_COST_MULTIPLIER = 25;

// An unenchanted item is always identified; the flag only matters for an enchanted one.
export const itemIsIdentified = (item) => !isEnchanted(item) || item?.isIdentified === true;

export function calculateItemIdentifyCost(baseItemValue, { holidayId = HOLIDAYS.None, reducedIdentifyCost = null } = {}) {
  if (holidayId === HOLIDAYS.Witches_Festival) return 0;
  const cost = (IDENTIFY_COST_MULTIPLIER * baseItemValue) >> 8;
  return reducedIdentifyCost ? reducedIdentifyCost(cost) : cost;
}

// An already identified item counts as a success, and magicka is spent once for the whole non-empty list, not per
// item.
export function identifySpellPass(items, chance, rolls = Math.random) {
  const list = items ?? [];
  const identified = [];
  let successCount = 0;
  for (const item of list) {
    if (itemIsIdentified(item)) { successCount++; continue; }
    if (Math.floor(rolls() * 100) < chance) {
      identified.push(item);
      successCount++;
    }
  }
  return { successCount, total: list.length, identified, spendMagicka: list.length > 0 };
}

export const NOT_ENOUGH_SPELL_POINTS_TEXT = 'You do not have enough spell points left.';
export const notEnoughSpellPointsText = () => localizedText('notEnoughSpellpointsLeft', NOT_ENOUGH_SPELL_POINTS_TEXT);

export const identifiedTallyText = (successCount, total) =>
  formatText(localizedText('totalIdentified', '{0} out of {1} identified.'), successCount, total);

// Three separate holiday rules. Callers read the holiday for the shop's region; the tavern meal uses region 0.
export function buyHolidayHalvesPrice(item, { holidayId = HOLIDAYS.None, guildFactionId = null } = {}) {
  const inGuild = guildFactionId != null;
  if (holidayId === HOLIDAYS.Merchants_Festival && !inGuild) return true;
  if (holidayId === HOLIDAYS.Tales_and_Tallow && inGuild
    && guildFactionId === GUILDS.MagesGuild.factionId) return true;
  return holidayId === HOLIDAYS.Warriors_Festival && !inGuild && item.group === 'Weapons';
}

// The holiday halving truncates and lands after the stack multiply.
export function buyItemPrice(item, { quality = 0, priceAdjustment = 1000, holidayId = HOLIDAYS.None, guildFactionId = null, online = undefined } = {}) {
  const price = calculateCost(itemValueOf(item), quality, priceAdjustment) * (item.stackCount ?? 1);
  const holiday = buyHolidayHalvesPrice(item, { holidayId, guildFactionId });
  const held = holiday ? Math.trunc(price / 2) : price;
  return (isPotion(item) || isCampfireKit(item) || isFirewood(item)) && !holiday ? essentialPrice(held, { online }) : held;
}

export function saleConditionPercentage(item, { online = isOnlinePage() } = {}) {
  if (wagonSoldWhole(item, wagonUpkeepRules())) return 100;
  if (!online) return conditionPercentage(item);
  return foundSalePercentage(item);
}

export function markCounterBought(items, { online = isOnlinePage(), price = null, holidayId = HOLIDAYS.None, guildFactionId = null } = {}) {
  for (const it of items ?? []) clearStolen(it);
  if (!online) return 0;
  const lot = (items ?? []).filter((it) => it && typeof it === 'object');
  const stackOf = (it) => (Number.isInteger(it.stackCount) && it.stackCount > 1 ? it.stackCount : 1);
  const asks = lot.map((it) => Math.max(buyItemPrice(it, { quality: 10, online, holidayId, guildFactionId }), stackOf(it)));
  const total = asks.reduce((a, b) => a + b, 0);
  const paid = typeof price === 'number' && Number.isFinite(price) && price >= 0 && total > 0;
  const pieces = lot.reduce((n, it) => n + stackOf(it), 0);
  const base = paid && /** @type {number} */ (price) >= pieces ? 1 : 0;
  const rest = paid ? /** @type {number} */ (price) - base * pieces : 0;
  lot.forEach((it, i) => {
    it[PATRON_COUNTER_MARK] = true;
    if (paid) it[COUNTER_PAID_MARK] = base + Math.floor((rest * asks[i]) / total / stackOf(it));
    const v = counterValueOf(it);
    if (Number.isFinite(v) && v >= 0) it[COUNTER_VALUE_MARK] = Math.round(v);
  });
  return lot.length;
}

export function counterValueOf(item) {
  const v = itemValueOf(item);
  if (!Number.isFinite(item?.value)) return daedricSaleValue(item, v);
  const rolled = craftedRarityWorth(item);
  return daedricSaleValue(item, rolled > 0 ? Math.max(1, v - rolled) : v);
}

export const DAEDRIC_SALE_SHARE = 0.5;
export function isDaedricGear(item) {
  if (item?.group === 'Weapons') return !isAmmunition(item) && item.material === WEAPON_MATERIALS.Daedric;
  if (item?.group === 'Armor') return plateMetal(item.material) === WEAPON_MATERIALS.Daedric;
  return false;
}
function daedricSaleValue(item, v) {
  if (!isDaedricGear(item) || !Number.isFinite(v)) return v;
  const gems = Number.isFinite(item?.value) ? socketsOf(item).reduce((n, g) => n + (g ? (gemWorthOf(g) || 0) : 0), 0) : 0;
  const own = Math.max(0, v - gems);
  return Math.max(1, Math.round(own * DAEDRIC_SALE_SHARE) + Math.min(gems, v));
}

export function tradeCost(mode, staged = [], {
  quality = 0, priceAdjustment = 1000, holidayId = HOLIDAYS.None,
  guildFactionId = null, reducedRepairCost = null, reducedIdentifyCost = null,
  usingIdentifySpell = false, isBeingRepaired = () => false, online = undefined,
} = {}) {
  let cost = 0;
  let modeActionEnabled = false;
  let pieces = 0;
  let resale = null;
  const live = online ?? isOnlinePage();
  const sold = (item, c, stack) => {
    if (!live) return;
    const now = counterValueOf(item);
    for (const [i, paid] of Array.isArray(item.socketBought) ? item.socketBought : []) {
      const w = gemWorthOf(socketsOf(item)[i]);
      if (paid == null || !(w > 0) || !(now > 0)) continue;
      resale ??= { cost: 0, paid: 0 };
      resale.cost += Math.round((c * Math.min(w, now)) / now);
      resale.paid += paid;
    }
    if (item[PATRON_COUNTER_MARK] !== true || !Number.isInteger(item[COUNTER_PAID_MARK])) return;
    resale ??= { cost: 0, paid: 0 };
    const was = item[COUNTER_VALUE_MARK];
    resale.cost += Number.isInteger(was) && was < now && now > 0 ? Math.round((c * was) / now) : c;
    resale.paid += item[COUNTER_PAID_MARK] * stack;
  };
  for (const item of staged) {
    const stack = item.stackCount ?? 1;
    switch (mode) {
      case 'Buy':
        modeActionEnabled = true;
        cost += buyItemPrice(item, { quality, priceAdjustment, holidayId, guildFactionId });
        pieces += stack;
        break;
      case 'Sell': {
        modeActionEnabled = true;
        // DFU passes the condition into a slot its CalculateCost never reads; the condition-prices mod's override
        // reads it.
        const c = calculateCost(counterValueOf(item), quality, priceAdjustment, saleConditionPercentage(item, { online })) * stack;
        cost += c;
        sold(item, c, stack);
        break;
      }
      case 'SellMagic': {
        // SellMagic does not multiply by the stack, as in DFU, so a stack fences for the price of one.
        modeActionEnabled = true;
        const fenced = live && isFoundMarked(item) ? saleConditionPercentage(item, { online: true }) : -1;
        const c = calculateCost(counterValueOf(item), quality, priceAdjustment, fenced);
        cost += c;
        sold(item, c, stack);
        break;
      }
      case 'Repair':
        if (isBeingRepaired(item)) break;
        modeActionEnabled = true;
        cost += calculateItemRepairCost(itemValueOf(item), quality, item.currentCondition ?? 0, item.maxCondition ?? 0,
          { reducedRepairCost, priceAdjustment }) * stack;
        pieces += stack;
        break;
      case 'Identify':
        if (itemIsIdentified(item)) break;
        modeActionEnabled = true;
        // The Identify spell is free, so the mode action still enables on a list that costs nothing.
        if (!usingIdentifySpell) {
          cost += calculateItemIdentifyCost(item.value, { holidayId, reducedIdentifyCost });
        }
        break;
      default:
        break;
    }
  }
  return resale ? { cost, modeActionEnabled, pieces, resale } : { cost, modeActionEnabled, pieces };
}

export const MIN_PRICE_PER_PIECE = 1;

// Buy and Repair haggle as a purchase, Sell and SellMagic as a sale, and Identify is not haggled. A purchase asks
// at least MIN_PRICE_PER_PIECE for each piece, and a sale is never floored.
export function getTradePrice(mode, cost, quality, skills, pieces = cost > 0 ? 1 : 0, resale = null) {
  switch (mode) {
    case 'Buy':
    case 'Repair':
      return Math.max(pieces * MIN_PRICE_PER_PIECE, calculateTradePrice(cost, quality, skills, false));
    case 'Sell':
    case 'SellMagic': {
      const whole = calculateTradePrice(cost, quality, skills, true);
      if (!(resale?.cost > 0) || calculateTradePrice(resale.cost, quality, skills, true) <= resale.paid) return whole;
      return Math.min(whole, calculateTradePrice(Math.max(0, cost - resale.cost), quality, skills, true) + resale.paid);
    }
    case 'Identify':
      return cost;
    default:
      throw new Error(`Unexpected windowMode: ${mode}`);
  }
}

// The haggle bands are the temple's cure offer bands; the sell modes use the next three records.
export function tradeMessageOffset(mode, cost, tradePrice) {
  const band = cureOfferMessageOffset(cost, tradePrice);
  return (mode === 'Sell' || mode === 'SellMagic') ? band + 3 : band;
}

export function tradeDecision(mode, { cost, tradePrice, gold = 0 }) {
  const textId = TRADE_MESSAGE_BASE_ID + tradeMessageOffset(mode, cost, tradePrice);
  const selling = mode === 'Sell' || mode === 'SellMagic';
  if (!selling && gold < tradePrice) {
    return { kind: 'notEnoughGold', textIds: [textId, NOT_ENOUGH_GOLD_ID], price: tradePrice };
  }
  return { kind: 'offer', textId, price: tradePrice };
}

export const LETTER_OF_CREDIT_TEXT = 'You are paid with a letter of credit.';
export const letterOfCreditText = () => localizedText('letterOfCredit', LETTER_OF_CREDIT_TEXT);

// Proceeds are weighed before they are paid, and a purse past max encumbrance is paid as a letter of credit.
export function sellProceeds(tradePrice, { carriedWeightKg = 0, maxEncumbranceKg = Infinity } = {}) {
  const goldWeight = tradePrice * GOLD_PIECE_WEIGHT_KG;
  return (carriedWeightKg + goldWeight <= maxEncumbranceKg)
    ? { kind: 'gold', amount: tradePrice }
    : { kind: 'letterOfCredit', amount: tradePrice };
}

export function localListAccepts(mode, item, { accepts = () => true, enchanted = () => false } = {}) {
  if (mode === 'Sell') return accepts(item);
  if (mode === 'SellMagic') return enchanted(item);
  return true;
}

export const sellGuardOf = (entity) => ({
  wagonLoaded: (entity?.wagonItems ?? []).length > 0,
  bagLoaded: (entity?.bagItems ?? []).length > 0,
  usedWagon: activeWagonItem(entity?.items ?? []),
});
export function localClickDecision(mode, item, {
  inBasket = () => false, allowMagicRepairs = false, usingIdentifySpell = false,
  wagonLoaded = false, usedWagon = null, bagLoaded = false,
} = {}) {
  switch (mode) {
    case 'Sell':
    case 'SellMagic':
      if (isBagItem(item) && bagLoaded) return { kind: 'refuse', refusal: 'bagLoaded' };
      // Selling the cart while a wagon is loaded is dropped silently, and a horse still sells.
      if (item.group === 'Transportation' && wagonLoaded && usedWagon === item) return { kind: 'ignore' };
      return { kind: 'stage' };
    case 'Repair': {
      const refusal = repairRefusal(item, { allowMagicRepairs });
      if (!refusal) return { kind: 'stage' };
      return { kind: 'refuse', refusal };
    }
    case 'Identify':
      return (!itemIsIdentified(item) || usingIdentifySpell)
        ? { kind: 'stage' }
        : { kind: 'refuse', refusal: 'identified' };
    case 'Buy':
      return inBasket(item) ? { kind: 'unstage' } : { kind: 'ignore' };
    default:
      return { kind: 'ignore' };
  }
}

export const DOESNT_NEED_IDENTIFY = 'This does not need to be identified.';
export const doesntNeedIdentifyText = () => localizedText('doesntNeedIdentify', DOESNT_NEED_IDENTIFY);

