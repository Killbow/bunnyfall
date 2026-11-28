// @ts-check
// Card worth and the customs allowance for cards, shared by the client and the account service.
import { cardById, STARTER_DECK } from './iliacCards.js';
import { carriedItemLists } from './realmGoldLaw.js';

export const ILIAC_CARD_TEMPLATE = 581;
export const CARD_WORTH = Object.freeze({ common: 5, magic: 20, rare: 75, legendary: 300, aetheric: 1200, artifact: 2500, gilded: 5000 });
export const cardWorth = (/** @type {any} */ id) => CARD_WORTH[cardById(id)?.tier] ?? 0;
export const isCardRecord = (/** @type {any} */ rec) => rec?.templateIndex === ILIAC_CARD_TEMPLATE && typeof rec?.card === 'string';
export const CARD_PACK_TEMPLATE = 583;
export const isPackRecord = (/** @type {any} */ rec) => rec?.templateIndex === CARD_PACK_TEMPLATE;
// The mean worth of a pack's five cards from PACK_SLOT_TIERS and PACK_TOP_TIERS in src/cards/cardSources.js,
// rounded up.
export const CARD_PACK_WORTH = 171;
const stackOf = (/** @type {any} */ rec) => Math.max(1, Math.trunc(rec.stackCount ?? 1) || 1);
export const cardRecordWorth = (/** @type {any} */ rec) => (isCardRecord(rec) ? cardWorth(rec.card) * stackOf(rec) : isPackRecord(rec) ? CARD_PACK_WORTH * stackOf(rec) : 0);
/**
 * @param {any} snap
 * @returns {{ scene: any, id: string, rec: any }[]}
 */
export function decorOwnOf(snap) {
  const out = [];
  for (const scene of Array.isArray(snap?.sceneCache?.scenes) ? snap.sceneCache.scenes : []) {
    const own = scene?.decorOwn && typeof scene.decorOwn === 'object' ? scene.decorOwn : null;
    for (const id of own ? Object.keys(own) : []) if (own[id] && typeof own[id] === 'object') out.push({ scene, id, rec: own[id] });
  }
  return out;
}
export function cardWorthOf(/** @type {any} */ snap) {
  let n = 0;
  for (const list of carriedItemLists(snap)) for (const rec of list) n += cardRecordWorth(rec);
  for (const { rec } of decorOwnOf(snap)) n += cardRecordWorth(rec);
  return n;
}
export function cardPacksOf(/** @type {any} */ snap) {
  let n = 0;
  for (const list of carriedItemLists(snap)) for (const rec of list) if (isPackRecord(rec)) n += stackOf(rec);
  for (const { rec } of decorOwnOf(snap)) if (isPackRecord(rec)) n += stackOf(rec);
  return n;
}
export const STARTER_DECK_WORTH = STARTER_DECK.reduce((s, id) => s + cardWorth(id), 0);
export const CUSTOMS_CARD_WORTH_PER_LEVEL = 150;
export const customsCardAllowance = (/** @type {number} */ level) => STARTER_DECK_WORTH + CUSTOMS_CARD_WORTH_PER_LEVEL * Math.max(1, Math.trunc(level) || 1);

export function cardCountsOf(/** @type {any} */ snap) {
  const n = new Map();
  for (const list of carriedItemLists(snap)) for (const rec of list) if (isCardRecord(rec)) n.set(rec.card, (n.get(rec.card) ?? 0) + Math.max(1, Math.trunc(rec.stackCount ?? 1) || 1));
  return n;
}
export function deckShortOf(/** @type {any} */ snap, /** @type {string[]} */ deck) {
  const have = cardCountsOf(snap), want = new Map();
  for (const id of deck) want.set(id, (want.get(id) ?? 0) + 1);
  for (const [id, k] of want) if ((have.get(id) ?? 0) < k) return id;
  return null;
}
