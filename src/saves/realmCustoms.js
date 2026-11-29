// @ts-check
import { callInEmpireDebt, SHIP_TYPES, SHIP_INTERIOR_MAP_IDS, LOAN_AMNESTY } from '../trade/banking.js';
import { interiorSceneName, LOOT_CONTAINER_TYPES } from '../world/sceneCache.js';
import { BUILDING_KEY_0 } from '../talk/talkTopics.js';
import { firstRestorable } from './saveSlots.js';
import { deductGold } from '../justice/court.js';
import { LEVELING_CLASSIC, newCharacterLevelingSystem } from '../characters/oblivionLeveling.js';
import { levelUpSkillSumAnchor } from '../characters/advancement.js';
import { releaseCapLatch } from '../characters/levelCap.js';
import { isGoldPieces } from '../items/inventory.js';
import { crossFleetData } from '../systems/naval/fleet.js';
import { COME_SAIL_AWAY_VENDOR } from '../systems/naval/comeSailAway.js';
import { REST_ITEM, restItemsOnline } from '../systems/survival/restItems.js';
import { liquidWorthOf, stashedItemLists, carriedItemLists, liquidWealthOf, deedsOf, customsAllowance, CUSTOMS_WEALTH_BASE, CUSTOMS_WEALTH_PER_LEVEL, CUSTOMS_HOUSE_PRICE } from '../net/realmGoldLaw.js';
import { cardWorthOf, cardRecordWorth, decorOwnOf, isCardRecord, customsCardAllowance } from '../net/cardWorthLaw.js';
import { binderOf, binderDecks, collectionOf, deckHeldRefusal } from '../cards/iliacItems.js';

export { stashedItemLists, liquidWealthOf, deedsOf, customsAllowance, CUSTOMS_WEALTH_BASE, CUSTOMS_WEALTH_PER_LEVEL, CUSTOMS_HOUSE_PRICE };
const lists = (/** @type {any[]} */ ...ls) => ls.filter(Array.isArray);
// Runs in place on the realm's copy of the save, never on the offline slot, so the offline character is unchanged.
/** @param {any} snap */
export function applyCustoms(snap) {
  snap.loanAmnesty = LOAN_AMNESTY;
  // Loans are called in before the deeds cross and the allowance is measured.
  const accounts = Array.isArray(snap.bankAccounts) ? snap.bankAccounts : [];
  const call = callInEmpireDebt(accounts, { deductGold: (/** @type {number} */ n) => deductGold(snap, n) }, { cap: 0, nowMinutes: Math.floor(snap.classicMinutes ?? 0) });
  const crossed = crossDeeds(snap);
  const fleet = snap.modData && typeof snap.modData === 'object'
    ? crossFleetData(snap.modData, [...carriedItemLists(snap), ...stashedItemLists(snap)], snap.modData[COME_SAIL_AWAY_VENDOR]?.placedBoats ?? null) : 0;
  const allowance = customsAllowance(snap.level);
  const wealth = liquidWealthOf(snap);
  let excess = Math.max(0, wealth - allowance);
  const take = (/** @type {number} */ have) => { const t = Math.min(excess, Math.max(0, have)); excess -= t; return t; };
  /** @type {Set<any>} */
  const emptied = new Set();
  const takeFrom = (/** @type {any[]} */ list) => {
    for (const it of list) {
      if (!excess) return;
      const t = take(liquidWorthOf(it));
      if (!t) continue;
      if (isGoldPieces(it)) it.stackCount -= t; else it.value -= t;
      if (!liquidWorthOf(it)) emptied.add(it);
    }
  };
  // Gold is taken from stashes first, then banks (fullest first), the wagon, bag, and pack, and last the purse.
  for (const list of stashedItemLists(snap)) takeFrom(list);
  for (const a of [...accounts].sort((x, y) => (y?.accountGold ?? 0) - (x?.accountGold ?? 0))) {
    if (!excess) break;
    a.accountGold -= take(a.accountGold ?? 0);
  }
  for (const list of lists(snap.wagonItems, snap.bagItems, snap.items)) takeFrom(list);
  if (excess) snap.goldPieces = Math.max(0, (snap.goldPieces ?? 0) - take(snap.goldPieces ?? 0));
  for (const list of carriedItemLists(snap)) {
    for (let i = list.length - 1; i >= 0; i--) if (emptied.has(list[i])) list.splice(i, 1);
  }
  let restKept = 0;
  if (!restItemsOnline()) {
    const strip = (/** @type {any[]} */ list) => {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) if (REST_ITEM_IDS.has(list[i]?.templateIndex)) { list.splice(i, 1); n++; }
      return n;
    };
    const scenes = Array.isArray(snap.sceneCache?.scenes) ? snap.sceneCache.scenes : [];
    const foreign = new Set();
    for (const sc of scenes) for (const c of sc?.lootContainers ?? []) if (c?.containerType === LOOT_CONTAINER_TYPES.ShopShelves && Array.isArray(c.items)) foreign.add(c.items);
    for (const pile of snap.world?.piles ?? []) if (Array.isArray(pile?.items)) foreign.add(pile.items);
    for (const foe of snap.world?.foes ?? []) if (foe?.dead && Array.isArray(foe.items)) foreign.add(foe.items);
    for (const list of new Set([...carriedItemLists(snap), ...(Array.isArray(snap.otherItems) ? [snap.otherItems] : [])])) {
      const n = strip(list);
      if (!foreign.has(list)) restKept += n;
    }
    for (const sc of scenes) {
      const own = sc?.decorOwn && typeof sc.decorOwn === 'object' ? sc.decorOwn : null;
      for (const id of own ? Object.keys(own) : []) {
        if (!REST_ITEM_IDS.has(own[id]?.templateIndex)) continue;
        delete own[id];
        if (Array.isArray(sc.decor)) sc.decor = sc.decor.filter((/** @type {any} */ p) => p?.id !== id);
        restKept++;
      }
    }
  }
  const decks = heldDecksOf(snap);
  const cards = cardCustoms(snap);
  const decksShort = decks.filter((d) => deckHeldRefusal(d.cards, snap.items)).length;
  return { called: call.called, paid: call.paid, owed: call.owed, wealth, allowance, taken: wealth - liquidWealthOf(snap), crossed, fleet, restKept, cardsKept: cards.kept, cardWorth: cards.worth, cardAllowance: cards.allowance, decksShort };
}

/** @param {any} snap */
export function cardCustoms(snap) {
  const allowance = customsCardAllowance(snap?.level);
  const worth = cardWorthOf(snap);
  let over = worth - allowance, kept = 0;
  if (over <= 0) return { kept, worth, allowance };
  const pack = Array.isArray(snap.items) ? snap.items : null;
  /** @type {Map<string, number>} */
  const need = new Map();
  for (const d of binderDecks(binderOf(pack))) {
    const n = new Map();
    for (const id of d.cards) n.set(id, (n.get(id) ?? 0) + 1);
    for (const [id, k] of n) need.set(id, Math.max(need.get(id) ?? 0, k));
  }
  const have = collectionOf(pack);
  const unit = (/** @type {any} */ rec) => cardRecordWorth({ ...rec, stackCount: 1 });
  /** @type {{ rec: any, inPack: boolean, left: () => boolean, takeOne: () => void }[]} */
  const held = [];
  for (const { scene, id, rec } of decorOwnOf(snap)) {
    if (!(unit(rec) > 0)) continue;
    held.push({
      rec, inPack: false, left: () => scene.decorOwn?.[id] === rec,
      takeOne: () => {
        if ((rec.stackCount ?? 1) > 1) { rec.stackCount -= 1; return; }
        delete scene.decorOwn[id];
        if (Array.isArray(scene.decor)) scene.decor = scene.decor.filter((/** @type {any} */ p) => p?.id !== id);
      },
    });
  }
  for (const list of carriedItemLists(snap)) {
    for (const rec of list) {
      if (!(unit(rec) > 0)) continue;
      held.push({
        rec, inPack: list === pack, left: () => list.includes(rec),
        takeOne: () => { if ((rec.stackCount ?? 1) > 1) rec.stackCount -= 1; else list.splice(list.indexOf(rec), 1); },
      });
    }
  }
  // The sort is stable: within a worth, the decor goes first, then the lists' own order.
  held.sort((a, b) => unit(b.rec) - unit(a.rec));
  // Within a worth, copies no binder deck needs go first, and a card outside the pack is always spare.
  const spare = (/** @type {any} */ h) => !h.inPack || !isCardRecord(h.rec) || (have.get(h.rec.card) ?? 0) > (need.get(h.rec.card) ?? 0);
  for (let i = 0; i < held.length && over > 0;) {
    const w = unit(held[i].rec);
    let j = i;
    while (j < held.length && unit(held[j].rec) === w) j++;
    for (const sparesOnly of [true, false]) {
      for (let k = i; k < j && over > 0; k++) {
        const h = held[k];
        while (over > 0 && h.left() && (!sparesOnly || spare(h))) {
          h.takeOne();
          if (h.inPack && isCardRecord(h.rec)) have.set(h.rec.card, (have.get(h.rec.card) ?? 1) - 1);
          over -= w;
          kept++;
        }
      }
    }
    i = j;
  }
  return { kept, worth, allowance };
}
const heldDecksOf = (/** @type {any} */ snap) => binderDecks(binderOf(snap?.items)).filter((d) => !deckHeldRefusal(d.cards, snap?.items));
const REST_ITEM_IDS = new Set(Object.values(REST_ITEM));

// Runs beside applyCustoms at the Bring online door and at the realm boot, not inside applyCustoms.
/** @param {any} snap */
export function crossLeveling(snap) {
  let parkedChanged = false;
  const pst = snap?.parkedRespec?.state;
  if (pst && typeof pst === 'object') {
    const pSys = newCharacterLevelingSystem(pst.levelingSystem, { online: true });
    if ((pst.levelingSystem ?? LEVELING_CLASSIC) !== pSys) {
      pst.levelingSystem = pSys;
      pst.levelProgress = 0;
      pst.levelRollUp = 0;
      const pLvl = Number.isFinite(pst.level) ? pst.level : 1;
      releaseCapLatch(pst);
      const pTarget = pst.readyToLevelUp === true ? pLvl + 1 : pLvl;
      if (Number.isFinite(pst.currentLevelUpSkillSum)) {
        pst.startingLevelUpSkillSum = levelUpSkillSumAnchor(pst.currentLevelUpSkillSum, pTarget);
      }
      parkedChanged = true;
    }
  }
  const system = newCharacterLevelingSystem(snap.levelingSystem, { online: true });
  if ((snap.levelingSystem ?? LEVELING_CLASSIC) === system) return parkedChanged;
  snap.levelingSystem = system;
  snap.levelProgress = 0;
  snap.levelRollUp = 0;
  const level = Number.isFinite(snap.level) ? snap.level : 1;
  releaseCapLatch(snap);
  const target = snap.readyToLevelUp === true ? level + 1 : level;
  if (Number.isFinite(snap.currentLevelUpSkillSum)) {
    snap.startingLevelUpSkillSum = levelUpSkillSumAnchor(snap.currentLevelUpSkillSum, target);
  }
  return true;
}

const crossPieces = (/** @type {any} */ room) => {
  for (const p of Array.isArray(room?.decor) ? room.decor : []) if (p && !p.item) p.paid = 0;
};

// A crossed deed is marked and its pieces pay nothing back, so the realm's bank never buys it.
/** @param {any} snap */
export function crossDeeds(snap) {
  /** @type {string[]} */
  const crossed = [];
  for (const deed of deedsOf(snap)) {
    if (deed.slot) deed.slot.crossed = true;
    else snap.shipCrossed = true;
    crossPieces(deed.room);
    crossed.push(deed.slot ? 'house' : 'ship');
  }
  return crossed;
}

// A deed returns only when the offline save owns it and the realm save still holds its room; the realm's own stays.
/**
 * @param {any} realm
 * @param {any} offline
 */
export function reclaimCustomsDeeds(realm, offline) {
  /** @type {{ houses: string[], ship: boolean, pieces: number }} */
  const back = { houses: [], ship: false, pieces: 0 };
  if (!realm || typeof realm !== 'object' || !offline || typeof offline !== 'object') return back;
  const permanent = new Set(Array.isArray(realm.sceneCache?.permanentScenes) ? realm.sceneCache.permanentScenes : []);
  const roomIn = (/** @type {any} */ snap, /** @type {string} */ name) => (Array.isArray(snap.sceneCache?.scenes) ? snap.sceneCache.scenes : []).find((/** @type {any} */ sc) => sc?.sceneName === name) ?? null;
  const piecesBack = (/** @type {string} */ name) => {
    const ours = roomIn(realm, name), theirs = roomIn(offline, name);
    if (!ours || !Array.isArray(theirs?.decor)) return;
    if (!Array.isArray(ours.decor)) ours.decor = [];
    const standing = new Set(ours.decor.map((/** @type {any} */ p) => p?.id));
    for (const p of theirs.decor) {
      if (!p || p.item || standing.has(p.id)) continue;
      ours.decor.push({ ...p, paid: 0 });
      back.pieces++;
    }
  };
  const houses = Array.isArray(realm.houses) ? realm.houses : [];
  const theirs = Array.isArray(offline.houses) ? offline.houses : [];
  for (let region = 0; region < theirs.length && region < houses.length; region++) {
    const slot = theirs[region];
    if (!(slot?.buildingKey > 0)) continue;
    const name = interiorSceneName(slot.mapId, slot.buildingKey);
    if (!permanent.has(name) || houses[region]?.buildingKey > 0) continue;
    houses[region] = { ...houses[region], regionIndex: region, location: slot.location ?? '', mapId: slot.mapId, buildingKey: slot.buildingKey, crossed: true };
    delete houses[region].layout;
    if (typeof slot.layout === 'string' && slot.layout) houses[region].layout = slot.layout;
    piecesBack(name);
    back.houses.push(slot.location ?? '');
  }
  const ship = offline.ownedShip ?? SHIP_TYPES.None;
  if (ship !== SHIP_TYPES.None && (realm.ownedShip ?? SHIP_TYPES.None) === SHIP_TYPES.None) {
    const name = interiorSceneName(SHIP_INTERIOR_MAP_IDS[ship], BUILDING_KEY_0);
    if (permanent.has(name)) {
      realm.ownedShip = ship;
      realm.shipCrossed = true;
      piecesBack(name);
      back.ship = true;
    }
  }
  return back;
}

export function reclaimFromDevice(/** @type {any} */ realm, /** @type {unknown} */ origin, { find = firstRestorable } = {}) {
  if (typeof origin !== 'string' || !origin) return null;
  const offline = find((/** @type {any} */ e) => e?.snap?.characterId === origin)?.snap ?? null;
  return offline ? reclaimCustomsDeeds(realm, offline) : null;
}

export function reclaimLines(/** @type {{ houses: string[], ship: boolean, pieces: number } | null} */ back) {
  if (!back || (!back.houses.length && !back.ship)) return [];
  const where = back.houses.map((l) => (l ? `your house in ${l}` : 'your house'));
  const what = [...(back.ship ? ['your ship'] : []), ...where].join(' and ');
  return [`Customs had kept back ${what}. ${back.houses.length + (back.ship ? 1 : 0) > 1 ? 'They are' : 'It is'} yours again, with every piece in ${back.houses.length + (back.ship ? 1 : 0) > 1 ? 'them' : 'it'}. The realm's bank does not buy back what came through customs.`];
}

export const LEVELING_CROSS_LINE = Object.freeze({
  before: 'Online characters level the classic way: this character will level by its skills from here on, starting from its current level.',
  after: 'Online, this character levels the classic way, by its skills.',
  switched: 'Online characters now level the classic way: you will level by your skills from here on, starting from your current level.',
});

export const CUSTOMS_PROMISE = Object.freeze([
  'Your online homes and your guild place come with you.',
  'Your offline character stays exactly as it is, loans and gold included, and keeps playing offline.',
  'A character comes into the realm once.',
]);

export function customsLines({ called, owed, wealth, allowance, taken, crossed = [], fleet = 0, restKept = 0, cardsKept = 0, cardWorth: cardsWorth = 0, cardAllowance = 0, decksShort = 0 }, { before = false } = {}) {
  const lines = [];
  if (called > 0) {
    lines.push(before
      ? (owed > 0 ? `Customs will call in ${called} gold of loans. ${owed} can’t be paid and falls due.` : `Customs will call in ${called} gold of loans and pay them from your bank and purse.`)
      : (owed > 0 ? `Customs called in ${called} gold of loans. ${owed} couldn’t be paid and falls due.` : `Customs called in ${called} gold of loans, and they are paid.`));
  }
  if (taken > 0) {
    lines.push(before
      ? `You carry ${wealth} gold, but the realm lets a character of this level bring ${allowance}. ${taken} will stay behind.`
      : `You carried ${wealth} gold, but the realm lets a character of this level bring ${allowance}. ${taken} stays behind.`);
  }
  const houses = crossed.filter((d) => d === 'house').length;
  const what = [crossed.includes('ship') ? 'your ship' : '', houses > 1 ? `${houses} houses` : houses ? 'your house' : ''].filter(Boolean).join(' and ');
  if (what) lines.push(`${what[0].toUpperCase()}${what.slice(1)} ${before ? 'will come' : 'came'} with you, every piece in ${crossed.length > 1 ? 'them' : 'it'}. The realm’s bank doesn’t buy back what comes through customs.`);
  if (fleet > 0) lines.push(`${fleet === 1 ? 'Your boat' : `Your ${fleet} boats`} ${before ? 'will come' : 'came'} with you. No shipyard in the realm buys a boat that comes through customs.`);
  if (restKept > 0) lines.push(`Your rest supplies ${before ? 'will stay' : 'stayed'} with your offline character. They are not yet sold in the realm.`);
  if (cardsKept > 0) lines.push(`Your cards are worth ${cardsWorth} gold, but the realm lets a character of this level bring ${cardAllowance}. ${cardsKept} ${cardsKept === 1 ? 'card' : 'cards'}, the dearest, ${before ? 'will stay' : 'stayed'} with your offline character.`);
  if (decksShort > 0) lines.push(`${decksShort === 1 ? 'One deck' : `${decksShort} decks`} in your binder ${before ? 'will name' : decksShort === 1 ? 'names' : 'name'} cards that ${before ? 'stay' : 'stayed'} behind. The table only deals a deck when your binder holds every card it names.`);
  if (!lines.length) lines.push(before ? 'Customs finds nothing to settle.' : 'Customs found nothing to settle.');
  return before ? [...lines, ...CUSTOMS_PROMISE] : lines;
}
