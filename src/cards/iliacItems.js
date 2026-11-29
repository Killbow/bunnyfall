// @ts-check
import { registerCustomTemplates, setItemFields, mintCondition, registerItemUseHandler } from '../items/itemTemplates.js';
import { validBinderDeck, BINDER_DECK_NAME_MAX } from '../items/itemFields.js';
import { addItem } from '../items/inventory.js';
import { cardById, STARTER_DECK } from '../net/iliacCards.js';
import { cardRules, cardFlavor } from './iliacCardWords.js';
import { ILIAC_CARD_TEMPLATE, CARD_PACK_TEMPLATE, cardWorth } from '../net/cardWorthLaw.js';

export { ILIAC_CARD_TEMPLATE };
export const CARD_BINDER_TEMPLATE = 582;
export { CARD_PACK_TEMPLATE };
const GROUP = 'UselessItems2';
export const ILIAC_CARD_ROW = Object.freeze({
  index: ILIAC_CARD_TEMPLATE, name: 'Card', baseWeight: 0, hitPoints: 0, capacityOrTarget: 0, basePrice: 1,
  enchantmentPoints: 0, rarity: 20, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: 209, worldTextureRecord: 8,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true, hasNoEncumbrance: true,
});
export const CARD_BINDER_ROW = Object.freeze({
  index: CARD_BINDER_TEMPLATE, name: 'Card Binder', baseWeight: 0, hitPoints: 0, capacityOrTarget: 0, basePrice: 1,
  enchantmentPoints: 0, rarity: 20, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: 209, worldTextureRecord: 4,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: false, hasNoEncumbrance: true,
  bound: true, packOnly: true,
});
export const CARD_PACK_ROW = Object.freeze({
  index: CARD_PACK_TEMPLATE, name: 'Card Pack', baseWeight: 0, hitPoints: 0, capacityOrTarget: 0, basePrice: 40,
  enchantmentPoints: 0, rarity: 20, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: 209, worldTextureRecord: 8,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true, hasNoEncumbrance: true,
});
registerCustomTemplates([ILIAC_CARD_ROW, CARD_BINDER_ROW, CARD_PACK_ROW]);

export const isIliacCard = (/** @type {any} */ item) => item?.templateIndex === ILIAC_CARD_TEMPLATE && item?.group === GROUP && typeof item?.card === 'string';
export const isCardPack = (/** @type {any} */ item) => item?.templateIndex === CARD_PACK_TEMPLATE && item?.group === GROUP;
export const CARD_PACK_LINES = Object.freeze(['Five sealed Iliac Hand cards. One is rare or better.', 'Use it to open it.']);
export const isCardBinder = (/** @type {any} */ item) => item?.templateIndex === CARD_BINDER_TEMPLATE && item?.group === GROUP;
export const binderOf = (/** @type {any} */ items) => (Array.isArray(items) ? items.find(isCardBinder) ?? null : null);
export const iliacCardName = (/** @type {any} */ item) => { const c = cardById(item?.card); return c ? `Card: ${c.name}` : 'Card'; };

export function iliacCardLines(/** @type {any} */ item) {
  const c = cardById(item?.card);
  if (!c) return ['An unknown card.'];
  const kind = { unit: 'Unit', spell: 'Spell', prince: 'Prince', location: 'Location' }[c.kind] ?? c.kind;
  const tier = c.tier.charAt(0).toUpperCase() + c.tier.slice(1);
  const flavor = cardFlavor(c);
  return [`${tier} ${kind}${c.kind === 'location' ? '' : ` - costs ${c.cost}`}${c.kind === 'unit' || c.kind === 'prince' ? `, power ${c.power}` : ''}`, cardRules(c), ...(flavor ? [flavor] : [])];
}
export const BINDER_CARD_LINES = Object.freeze([
  'Holds your Iliac Hand cards and your decks.',
  'Your collection is on the Holdings page, under Collections.',
]);

export const BINDER_DECKS_MAX = 12;
export const DECK_NAME_MAX = BINDER_DECK_NAME_MAX;

export function mintIliacCard(/** @type {string} */ id, count = 1) {
  if (!cardById(id) || !(Number.isInteger(count) && count >= 1)) return null;
  const it = mintCondition(setItemFields({ group: GROUP, templateIndex: ILIAC_CARD_TEMPLATE }));
  it.card = id;
  it.stackCount = count;
  it.value = cardWorth(id);
  return it;
}
export function mintCardPack(count = 1) {
  const it = mintCondition(setItemFields({ group: GROUP, templateIndex: CARD_PACK_TEMPLATE }));
  it.stackCount = Math.max(1, Math.trunc(count) || 1);
  return it;
}
// A binder item stores only its decks, each a name and a list of card ids.
export function mintBinder(/** @type {{name: string, cards: string[]}[]} */ decks = []) {
  const it = mintCondition(setItemFields({ group: GROUP, templateIndex: CARD_BINDER_TEMPLATE }));
  it.decks = decks.map((d) => ({ name: String(d.name).slice(0, DECK_NAME_MAX), cards: d.cards.slice() }));
  return it;
}

export function collectionOf(/** @type {any} */ items) {
  const out = new Map();
  for (const it of Array.isArray(items) ? items : []) if (isIliacCard(it)) out.set(it.card, (out.get(it.card) ?? 0) + Math.max(1, it.stackCount ?? 1));
  return out;
}
export function deckHeldRefusal(/** @type {string[]} */ cards, /** @type {any} */ items) {
  const have = collectionOf(items), need = new Map();
  for (const id of cards) need.set(id, (need.get(id) ?? 0) + 1);
  for (const [id, n] of need) if ((have.get(id) ?? 0) < n) return 'not held';
  return null;
}
export function binderDecks(/** @type {any} */ binder) {
  return Array.isArray(binder?.decks) ? binder.decks.filter(validBinderDeck).slice(0, BINDER_DECKS_MAX) : [];
}
export function cleanBinders(/** @type {any} */ items) {
  for (const it of Array.isArray(items) ? items : []) {
    if (isIliacCard(it)) { const w = cardWorth(it.card); if (w > 0 && it.value !== w) it.value = w; continue; }
    if (!isCardBinder(it)) continue;
    const ok = binderDecks(it);
    if (!Array.isArray(it.decks) || ok.length !== it.decks.length) it.decks = ok;
  }
}
export function setBinderDeck(/** @type {any} */ binder, /** @type {number} */ i, /** @type {{name: string, cards: string[]}} */ deck) {
  if (!isCardBinder(binder)) return false;
  const decks = binderDecks(binder);
  if (!(Number.isInteger(i) && i >= 0 && i <= decks.length) || (i === decks.length && decks.length >= BINDER_DECKS_MAX)) return false;
  decks[i] = { name: String(deck.name || 'Deck').slice(0, DECK_NAME_MAX), cards: deck.cards.slice() };
  binder.decks = decks;
  return true;
}
export function dropBinderDeck(/** @type {any} */ binder, /** @type {number} */ i) {
  const decks = binderDecks(binder);
  if (!isCardBinder(binder) || !decks[i]) return false;
  binder.decks = decks.filter((_, k) => k !== i);
  return true;
}

export function giveBinder(/** @type {any} */ entity) {
  if (!entity || typeof entity !== 'object') return 0;
  if (!Array.isArray(entity.items)) entity.items = [];
  if (binderOf(entity.items)) return 0;
  addItem(entity.items, mintBinder([{ name: 'Starter Deck', cards: [...STARTER_DECK] }]));
  const n = new Map();
  for (const id of STARTER_DECK) n.set(id, (n.get(id) ?? 0) + 1);
  for (const [id, count] of n) { const c = mintIliacCard(id, count); if (c) addItem(entity.items, c); }
  return 1;
}
// A save whose binderGift is below this gives its character a binder once, unless it already has one.
export const BINDER_GIFT = 1;
export function giveBinderGift(/** @type {any} */ entity) {
  if (!entity || typeof entity !== 'object') return 0;
  if ((Number.isSafeInteger(entity.binderGift) ? entity.binderGift : 0) >= BINDER_GIFT) return 0;
  entity.binderGift = BINDER_GIFT;
  return giveBinder(entity);
}
export function giveBinderAtChargen(/** @type {any} */ entity) {
  if (!entity || typeof entity !== 'object') return 0;
  const n = giveBinder(entity);
  entity.binderGift = BINDER_GIFT;
  return n;
}

registerItemUseHandler(CARD_BINDER_TEMPLATE, (item) => ({ kind: 'binder', item }));
