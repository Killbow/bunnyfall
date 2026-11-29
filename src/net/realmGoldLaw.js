// @ts-check
// Realm gold law shared by the client and the account service (server-account/src/realm.js).
// Payment follows the order of deductGold in src/justice/court.js; the Worker bundles no client code.
import { decorSaleBack } from './decorLaw.js';

// Equal to LETTER_OF_CREDIT_TEMPLATE in src/items/inventory.js.
export const REALM_LETTER_TEMPLATE = 275;
// The name equals the row for template 275 in src/characters/itemTemplates.json.
export const realmLetterOfCredit = (/** @type {number} */ value) => ({ group: 'MiscItems', templateIndex: REALM_LETTER_TEMPLATE, name: 'Letter of Credit', value, stackCount: 1 });

const whole = (/** @type {unknown} */ v) => (Number.isSafeInteger(v) && /** @type {number} */ (v) > 0 ? /** @type {number} */ (v) : 0);
// Equal to EMPIRE_ACCOUNT_REGION in src/trade/banking.js, which the account Worker does not bundle.
export const REALM_EMPIRE_ACCOUNT = 17;
export const accountOfSave = (/** @type {any} */ save, /** @type {unknown} */ region) =>
  (Number.isSafeInteger(region) && /** @type {number} */ (region) >= 0 && Array.isArray(save?.bankAccounts)
    ? save.bankAccounts[REALM_EMPIRE_ACCOUNT] ?? save.bankAccounts[/** @type {number} */ (region)] ?? null : null);
const accountsOfSave = (/** @type {any} */ save, /** @type {unknown} */ region) => {
  const empire = accountOfSave(save, region);
  if (!empire) return [];
  return [empire, ...save.bankAccounts.filter((/** @type {any} */ a) => a !== empire && !!a && typeof a === 'object')];
};

export function payableOf(/** @type {any} */ save, /** @type {unknown} */ region = null) {
  const coins = whole(save?.goldPieces);
  const letters = (Array.isArray(save?.items) ? save.items : []).filter((it) => it?.templateIndex === REALM_LETTER_TEMPLATE).reduce((s, it) => s + whole(it.value), 0);
  const bank = accountsOfSave(save, region).reduce((s, a) => s + whole(a.accountGold), 0);
  return coins + letters + bank;
}

/**
 * @param {any} save
 * @param {number} amount
 * @param {unknown} [region]
 */
export function payFromSave(save, amount, region = null) {
  if (!Number.isSafeInteger(amount) || amount < 0 || !save || typeof save !== 'object') return false;
  if (payableOf(save, region) < amount) return false;
  const purse = whole(save.goldPieces);
  if (amount <= purse) { save.goldPieces = purse - amount; return true; }
  let owed = amount;
  const items = Array.isArray(save.items) ? save.items : [];
  for (;;) {
    const loc = items.find((it) => it?.templateIndex === REALM_LETTER_TEMPLATE && whole(it.value) > 0);
    if (!loc) break;
    const worth = whole(loc.value);
    if (owed < worth) { loc.value = worth - owed; owed = 0; break; }
    owed -= worth;
    items.splice(items.indexOf(loc), 1);
  }
  if (owed > 0) {
    if (owed <= purse) { save.goldPieces = purse - owed; owed = 0; } else { owed -= purse; save.goldPieces = 0; }
  }
  for (const a of accountsOfSave(save, region)) {
    if (!(owed > 0)) break;
    const take = Math.min(owed, whole(a.accountGold));
    a.accountGold = whole(a.accountGold) - take;
    owed -= take;
  }
  return owed === 0;
}

export function creditSave(/** @type {any} */ save, /** @type {number} */ amount, /** @type {{ bank?: number | null, letter?: unknown }} */ { bank = null, letter = false } = {}) {
  if (!Number.isSafeInteger(amount) || amount < 0 || !save || typeof save !== 'object') return false;
  const a = bank == null ? null : accountOfSave(save, bank);
  if (a) a.accountGold = whole(a.accountGold) + amount;
  else if (letter === true) {
    (Array.isArray(save.items) ? save.items : (save.items = [])).unshift(realmLetterOfCredit(amount));
    if (Number.isSafeInteger(save.lightSourceIndex) && save.lightSourceIndex >= 0) save.lightSourceIndex += 1;
  } else save.goldPieces = whole(save.goldPieces) + amount;
  return true;
}

// The wealth measure lives here and src/saves/realmCustoms.js re-exports it, so the client cap and the
// service first-save check count the same.

export const CUSTOMS_WEALTH_BASE = 20_000;
export const CUSTOMS_WEALTH_PER_LEVEL = 10_000;
export const customsAllowance = (/** @type {number} */ level) => CUSTOMS_WEALTH_BASE + CUSTOMS_WEALTH_PER_LEVEL * Math.max(1, Math.trunc(level) || 1);
export const REALM_BIRTH_LEVEL = 1;
export const REALM_BIRTH_WEALTH_MAX = 10_000;

// Equal to GOLD_TEMPLATE in src/items/inventory.js.
const COINS_TEMPLATE = 276;
const isCoins = (/** @type {any} */ it) => it?.group === 'Currency' && it?.templateIndex === COINS_TEMPLATE;
const isLetter = (/** @type {any} */ it) => it?.templateIndex === REALM_LETTER_TEMPLATE;
export const liquidWorthOf = (/** @type {any} */ it) => (isCoins(it) ? Math.max(0, it?.stackCount ?? 0) : isLetter(it) ? Math.max(0, it?.value ?? 0) : 0);
const lists = (/** @type {any[]} */ ...ls) => ls.filter(Array.isArray);
// The three vendor keys below name per-mod save slots. They equal COME_SAIL_AWAY_VENDOR in
// src/systems/naval/comeSailAway.js, NAVAL_SAVE_VENDOR in src/systems/naval/navalHost.js,
// and REVENANT_SAVE in src/revenants/revenant.js.
const CSA_VENDOR = 'come-sail-away';
export const NAVAL_VENDOR = 'NavalCombat';
export const REVENANT_VENDOR = 'Revenant';

/** @param {any} snap */
export function stashedItemLists(snap) {
  const out = [];
  for (const scene of Array.isArray(snap?.sceneCache?.scenes) ? snap.sceneCache.scenes : []) {
    for (const c of scene?.lootContainers ?? []) out.push(...lists(c?.items));
    for (const pile of scene?.droppedPiles ?? []) out.push(...lists(pile?.items));
    for (const held of Object.values(scene?.decorItems ?? {})) out.push(...lists(held));
  }
  const world = snap?.world;
  for (const pile of [...(world?.piles ?? []), ...(world?.droppedLoot ?? [])]) out.push(...lists(pile?.items));
  for (const foe of world?.foes ?? []) if (foe?.dead) out.push(...lists(foe.items));
  const csa = snap?.modData?.[CSA_VENDOR];
  for (const boat of csa?.placedBoats ?? []) out.push(...lists(boat?.Items));
  out.push(...lists(...Object.values(csa?.packedCargoes ?? {})));
  const party = snap?.modData?.[NAVAL_VENDOR]?.party?.party;
  for (const c of Array.isArray(party) ? party : []) out.push(...lists(c?.items));
  const feud = snap?.modData?.[REVENANT_VENDOR]?.list;
  for (const r of Array.isArray(feud) ? feud : []) if (r?.sworn && !r.defeated) out.push(...lists(r.companion?.items));
  for (const r of Array.isArray(feud) ? feud : []) if (r?.sworn && !r.defeated && r.companion?.gear && typeof r.companion.gear === 'object') out.push(...lists(Object.values(r.companion.gear).filter((it) => it && typeof it === 'object')));
  return out;
}
export const carriedItemLists = (/** @type {any} */ snap) => [...stashedItemLists(snap), ...lists(snap?.wagonItems), ...lists(snap?.bagItems), ...lists(snap?.items)];

export const CUSTOMS_HOUSE_PRICE = 100_000;
// DEED_SELL_MULT, SHIP_PRICES, and shipSellPrice equal the same names in src/trade/banking.js.
const DEED_SELL_MULT = 0.85;
const SHIP_PRICES = Object.freeze([100000, 200000]);
const shipSellPrice = (/** @type {number} */ ship) => Math.trunc((ship >= 0 ? SHIP_PRICES[ship] : 0) * DEED_SELL_MULT);
const ownedShipType = (/** @type {any} */ player) => player?.ownedShip ?? -1;
const ownsShip = (/** @type {any} */ player) => ownedShipType(player) !== -1;
// Equal to SHIP_INTERIOR_MAP_IDS in src/trade/banking.js.
const SHIP_INTERIOR_MAP_IDS = Object.freeze([1050578, 2102157]);
const BUILDING_KEY_0 = 1 << 24;
// The same name as interiorSceneName in src/world/sceneCache.js, which files a ship's room.
const interiorSceneName = (/** @type {number} */ mapId, /** @type {number} */ buildingKey) => `DaggerfallInterior [MapID=${mapId}, BuildingKey=${buildingKey}]`;

/**
 * @param {any} snap
 * @returns {{ slot: any, room: any, value: number }[]}
 */
export function deedsOf(snap) {
  const scenes = Array.isArray(snap?.sceneCache?.scenes) ? snap.sceneCache.scenes : [];
  const roomOf = (/** @type {string} */ name) => scenes.find((s) => s?.sceneName === name) ?? null;
  const deeds = [];
  if (ownsShip(snap) && !snap.shipCrossed) {
    const ship = ownedShipType(snap);
    deeds.push({ slot: null, room: roomOf(interiorSceneName(SHIP_INTERIOR_MAP_IDS[ship], BUILDING_KEY_0)), value: shipSellPrice(ship) });
  }
  for (const slot of Array.isArray(snap?.houses) ? snap.houses : []) {
    if (slot?.buildingKey > 0 && !slot.crossed) deeds.push({ slot, room: roomOf(interiorSceneName(slot.mapId, slot.buildingKey)), value: Math.trunc(CUSTOMS_HOUSE_PRICE * DEED_SELL_MULT) });
  }
  for (const d of deeds) d.value += decorSaleBack(d.room?.decor);
  return deeds;
}

export function liquidWealthOf(/** @type {any} */ snap) {
  const purse = Math.max(0, snap?.goldPieces ?? 0);
  const banks = (Array.isArray(snap?.bankAccounts) ? snap.bankAccounts : []).reduce((s, a) => s + Math.max(0, a?.accountGold ?? 0), 0);
  const items = carriedItemLists(snap).reduce((s, list) => s + list.reduce((t, it) => t + liquidWorthOf(it), 0), 0);
  const deeds = deedsOf(snap).reduce((s, d) => s + d.value, 0);
  return purse + banks + items + deeds;
}

/**
 * @param {{ pay: (n: number) => ((() => void) | void), credit?: (n: number) => void }} wallet
 * @param {number} n
 */
export function walletReserve(wallet, n) {
  let undo = /** @type {(() => void) | null} */ (null), paid = false, done = false;
  const back = () => {
    if (!paid || done) return;
    done = true;
    if (undo) undo(); else wallet.credit?.(n);
  };
  const reserve = () => { const u = wallet.pay(n); undo = typeof u === 'function' ? u : null; paid = true; return back; };
  return { reserve, back };
}
