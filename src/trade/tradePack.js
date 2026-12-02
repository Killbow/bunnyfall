import { isBagItem } from '../net/bagLaw.js';
import { activeWagonItem } from '../travel/wagonKinds.js';
import { validLootList } from '../items/loot.js';
import { itemLongName } from '../items/itemInfo.js';
import { goodRefusal, GOOD_REFUSAL_WORDS } from '../net/marketLaw.js';
import { splitStack, addItem, itemWeight, totalWeight, carriedWeight, carryFactor, isSummoned, isGoldPieces, addGoldPieces, goldPiecesOf, GOLD_PIECE_WEIGHT_KG } from '../items/inventory.js';
import { isEquipped } from '../characters/equip.js';
import { clearLightSourceOnLeave } from '../items/itemTransfer.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { isBound, boundTradeText } from '../items/itemBound.js';
import { BOAT_TEMPLATES } from '../net/realmTradeLaw.js';
import { isLandGood } from './overland/landGoods.js';   // BUNNYFALL
import { CARGO_TEXT } from './overland/cargoLock.js';   // BUNNYFALL
import { marketArrivedText, marketBackText } from '../net/marketArrivals.js';

export const BAG_TRADE_TEXT = 'Your Materials Bag stays with you. Every General Store sells one.';
export function tradeRefusal(item) {
  if (!item) return 'That is not an item.';
  if (isEquipped(item)) return 'Unequip that first.';
  if (item.questItem) return 'Quest items cannot be traded.';
  if (isSummoned(item)) return 'Summoned items cannot be traded.';
  if (isGoldPieces(item)) return 'Offer gold with the gold box.';
  if (isBound(item)) return boundTradeText(item);
  if (BOAT_TEMPLATES.includes(item.templateIndex)) return 'Boat deeds and boat parts cannot be traded.';
  if (isBagItem(item)) return BAG_TRADE_TEXT;
  return null;
}
export const WAGON_LOADED_TRADE_TEXT = 'Empty your wagon before it changes hands.';
export const WAGON_LOADED_MARKET_WORDS = 'your wagon. Empty it first';
export function packTradeRefusal(item, entity) {
  if (isLandGood(item)) return CARGO_TEXT.leave;   // BUNNYFALL: trade goods are never traded, listed, stored or handed over
  const refusal = tradeRefusal(item);
  if (refusal) return refusal;
  return wagonLoadedHeld(item, entity) ? WAGON_LOADED_TRADE_TEXT : null;
}
export const wagonLoadedHeld = (item, entity) => !!item && item === activeWagonItem(entity?.items ?? []) && (entity?.wagonItems?.length ?? 0) > 0;

// A trade lot is clamped whole or not at all: validLootList drops bad pieces for a chest, but a trade's two sides
// hold the lot as offered.
function wholeLot(records) {
  const items = validLootList(records);
  return items && items.length === records.length ? items : null;
}

function offerWeight(entries, gold) {
  let w = gold * GOLD_PIECE_WEIGHT_KG;
  for (const e of entries) w += itemWeight({ ...e.item, stackCount: e.count });
  return w;
}

// stampIds is handed in rather than imported, because importing itemIds.js installs the item law into the wire's
// clamp for every reader of this file.
/**
 * @param {any} entity
 * @param {{ stampIds?: ((owner: { items: any[] }) => number) | null }} [o]
 */
export function createTradePack(entity, { stampIds = null } = {}) {
  const list = () => (entity.items ??= []);
  return {
    offerable: (item) => packTradeRefusal(item, entity),

    wire(entries) {
      // Ids are stamped before the copy, so the realm finds the record that was offered.
      stampIds?.({ items: entries.map((e) => e.item) });
      const recs = entries.map(({ item, count }) => {
        const copy = JSON.parse(JSON.stringify(item));
        const have = Math.max(1, item.stackCount ?? 1);
        if (have > 1 || count > 1) copy.stackCount = count;
        return copy;
      });
      return wholeLot(recs);
    },

    unwire(records) { const items = wholeLot(records); return items && !items.some(isBound) ? items : null; },

    picks(entries) { const items = list(); return entries.map(({ item }) => items.indexOf(item)); },

    take(entries, gold) {
      const items = list();
      if (!(gold >= 0) || gold > goldPiecesOf(entity)) return null;
      for (const { item, count } of entries) {
        if (!items.includes(item) || count < 1 || count > Math.max(1, item.stackCount ?? 1) || packTradeRefusal(item, entity)) return null;
      }
      const taken = [];
      for (const { item, count } of entries) {
        const have = Math.max(1, item.stackCount ?? 1);
        if (count >= have) {
          items.splice(items.indexOf(item), 1);
          clearLightSourceOnLeave(item, entity, true);
          taken.push({ item, origin: null });
        } else {
          const picked = splitStack(items, item, count);
          if (!picked) { this.restore({ taken, gold: 0 }); return null; }
          items.splice(items.indexOf(picked), 1);
          taken.push({ item: picked, origin: item });
        }
      }
      entity.goldPieces = goldPiecesOf(entity) - gold;
      return { taken, gold };
    },

    restore(handle) {
      const items = list();
      for (const { item, origin } of handle.taken) {
        if (origin && items.includes(origin)) origin.stackCount = (origin.stackCount ?? 1) + (item.stackCount ?? 1);
        else addItem(items, item);
      }
      if (handle.gold) addGoldPieces(entity, handle.gold);
    },

    give(received, gold) {
      const items = list();
      for (const it of received) {
        if (isGoldPieces(it)) addGoldPieces(entity, it.stackCount ?? 1);
        else addItem(items, it);
      }
      if (gold) addGoldPieces(entity, gold);
    },

    fits(theirItems, theirGold, mineEntries = [], mineGold = 0) {
      const incoming = totalWeight(theirItems) + theirGold * GOLD_PIECE_WEIGHT_KG;
      const after = carriedWeight(entity) + (incoming - offerWeight(mineEntries, mineGold)) * carryFactor(entity);
      return after <= entityMaxEncumbrance(entity);
    },

    gold: () => goldPiecesOf(entity),
  };
}

/**
 * @param {any} entity
 * @param {{ kept?: (provenance: string) => boolean, say?: (text: string) => void }} [o]
 */
export function createMarketGoods(entity, { kept = () => false, say = () => {} } = {}) {
  return {
    goods() {
      const pack = createTradePack(entity);
      return (entity.items ?? []).filter((it) => it && !(typeof it.provenance === 'string' && kept(it.provenance))).map((item) => {
        const why = goodRefusal(item) ?? (pack.wire([{ item, count: Math.max(1, item.stackCount ?? 1) }])?.[0] ? null : 'shape');
        const loaded = !why && packTradeRefusal(item, entity) === WAGON_LOADED_TRADE_TEXT;
        return { item, name: itemLongName(item), why: why ? (GOOD_REFUSAL_WORDS[/** @type {keyof typeof GOOD_REFUSAL_WORDS} */ (why)] ?? why) : loaded ? WAGON_LOADED_MARKET_WORDS : null };
      });
    },
    good(/** @type {any} */ item, /** @type {number} */ count = Infinity) {
      const pack = createTradePack(entity);
      const have = Math.max(1, item?.stackCount ?? 1);
      const entries = [{ item, count: Number.isSafeInteger(count) ? Math.max(1, Math.min(have, count)) : have }];
      const pick = pack.picks(entries)[0];
      return {
        offered: pack.wire(entries)?.[0] ?? null,
        pick,
        take: () => {
          if ((entity.items ?? [])[pick] !== item || goodRefusal(item)) return null;
          const handle = pack.take(entries, 0);
          return handle ? () => pack.restore(handle) : null;
        },
      };
    },
    goodName(/** @type {any} */ rec) {
      const it = rec ? validLootList([rec])?.[0] : null;
      return it ? itemLongName(it) : 'a piece';
    },
    receive(/** @type {any} */ rec, /** @type {string | null} */ why = null) {
      const pack = createTradePack(entity);
      const items = rec ? pack.unwire([rec]) : null;
      if (!items?.length) return false;
      pack.give(items, 0);
      const name = itemLongName(items[0]);
      say(why === 'bought' ? marketArrivedText(name) : why === 'returned' ? marketBackText(name) : `${name} is in your pack.`);
      return true;
    },
  };
}
