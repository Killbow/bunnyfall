// @ts-check
// Shapes and bounds both ends read for the Materials Bag. The service keeps a carried count per character and
// material (prof_carried). A deposit moves at most that count, which is first cut down to what the client says it
// holds.
import { STORES_MAX, WITHDRAW_MAX } from './professionLaw.js';

export const BAG_TEMPLATE = 600;
export const BAG_KG_LIMIT = 300;
export const BAG_BASE_PRICE = 250;
export const BAG_ROW = Object.freeze({
  index: BAG_TEMPLATE, name: 'Materials Bag', baseWeight: 1, hitPoints: 0, capacityOrTarget: 0, basePrice: BAG_BASE_PRICE,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: 205, worldTextureRecord: 44,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: false, hasNoEncumbrance: true,
});

export const isBagItem = (item) => item?.templateIndex === BAG_TEMPLATE && item?.group === 'UselessItems2';
export const hasBag = (items) => Array.isArray(items) && items.some(isBagItem);
export const holdsOtherBag = (lists, item = null) => (lists ?? []).some((l) => Array.isArray(l) && l.some((x) => x !== item && isBagItem(x)));

export const BAG_CAPACITY = Object.freeze({ kg: BAG_KG_LIMIT, name: 'Your Materials Bag' });

export const CARRIED_MAX = STORES_MAX;
export const CARRIED_ROW_DAYS = 30;
export const DEPOSIT_MAX = WITHDRAW_MAX;
export const CARRIED_ORIGINS = Object.freeze(['own', 'bought', 'gold']);
// A count is cut gold first, then bought, then own: the order a withdrawal fills the pack in.
export const CLAMP_ORDER = Object.freeze(['gold', 'bought', 'own']);
export const DEPOSIT_ORDERS = Object.freeze({ all: CLAMP_ORDER, spend: Object.freeze(['bought', 'own']), work: Object.freeze(['bought', 'own']) });
export const depositOrderOk = (o) => typeof o === 'string' && Object.hasOwn(DEPOSIT_ORDERS, o);
export const looseOrder = (o) => o === 'work';
// The Stores' fourth origin; migration 0097_loose_origin.sql adds it.
export const LOOSE_ORIGIN = 'loose';
export const WRIT_ORIGINS = Object.freeze(['own', 'bought']);
// A station spends loose units first, then bought, then own.
export const STATION_ORIGINS = Object.freeze([LOOSE_ORIGIN, 'bought', 'own']);

export const heldOk = (n) => Number.isSafeInteger(n) && n >= 0 && n <= CARRIED_MAX * 10;
export const seenOk = (n) => Number.isSafeInteger(n) && n >= 0 && n <= CARRIED_MAX * CARRIED_ORIGINS.length;

export function clampCarried(c, held) {
  const out = { own: Math.max(0, c?.own | 0), bought: Math.max(0, c?.bought | 0), gold: Math.max(0, c?.gold | 0) };
  let over = out.own + out.bought + out.gold - Math.max(0, held | 0);
  for (const o of CLAMP_ORDER) {
    if (over <= 0) break;
    const cut = Math.min(over, out[o]);
    out[o] -= cut;
    over -= cut;
  }
  return out;
}
export const carriedTotal = (c) => (c?.own | 0) + (c?.bought | 0) + (c?.gold | 0);
export const carriedSpendable = (c) => (c?.own | 0) + (c?.bought | 0);

export const carriedUsable = (c, held) => carriedSpendable(clampCarried(c, held));
export const carriedWorkable = (c, held) => Math.max(0, Math.max(0, held | 0) - clampCarried(c, held).gold);

export function goodsWhere(d) {
  if (d?.carry !== true) return 'to your Stores';
  const put = d.put ?? { bag: 0, pack: 0, left: 0 };
  const p = { ...put, pack: (put.pack | 0) + (put.over | 0) };
  const left = `left where ${p.left === 1 ? 'it was' : 'they were'} gathered`;
  if (!(p.bag > 0) && !(p.pack > 0) && p.left > 0) return `- all ${left}: no room in your bag or pack`;
  const to = p.bag > 0 && p.pack > 0 ? 'to your bag and pack' : p.pack > 0 ? 'to your pack' : 'to your bag';
  const said = (put.over | 0) > 0 ? `${to} · your pack is over its weight` : to;
  return p.left > 0 ? `${said} · ${p.left} ${left}: no room` : said;
}

const STAYS_WHY = Object.freeze({
  room: 'no room in your bag or pack',
  busy: 'another withdrawal was still being counted',
  kept: 'take them out once it has',
});
export function madeWhere(p) {
  if (!p || typeof p !== 'object') return '';
  const bag = p.bag | 0, pack = p.pack | 0, stored = Math.max(0, p.stored | 0), coming = Math.max(0, p.coming | 0);
  const to = bag > 0 && pack > 0 ? 'Into your bag and pack' : pack > 0 ? 'Into your pack' : bag > 0 ? 'Into your bag' : '';
  const said = [];
  if (coming) said.push(`${coming} on ${coming === 1 ? 'its' : 'their'} way from your Stores: the counting-house has not answered yet`);
  if (stored) {
    const stay = `${stored} ${stored === 1 ? 'stays' : 'stay'} in your Stores`;
    said.push(p.why === 'refused' ? stay : `${stay}: ${STAYS_WHY[p.why] ?? STAYS_WHY.room}`);
  }
  if (!said.length) return to ? `${to}.` : '';
  const line = to ? `${to} - ${said.join('; ')}.` : `${said.join('; ')}.`;
  return p.why === 'refused' && stored && typeof p.text === 'string' && p.text ? `${line} ${p.text}` : line;
}

export const movedFirstText = (r) => {
  const n = Number(r?.moved) || 0;
  return n > 0 ? ` ${n} of the materials went into your Stores first. Your next try uses them from there.` : '';
};

export const BAG_WORDS = Object.freeze({
  name: BAG_ROW.name,
  where: 'Gathered goods go into your Materials Bag, then your pack. Every General Store sells the bag.',
  onlyMaterials: 'Only crafting materials go in the Materials Bag.',
  second: 'You already have a Materials Bag.',
  none: 'You have no Materials Bag. Every General Store sells one.',
  notEmpty: 'Empty your Materials Bag first.',
  reward: 'Choose your reward first, then open your Materials Bag.',
  noRoom: 'No room in your bag or pack',
  overWeight: 'Your pack is over its weight. Put materials in your Stores in any town, or carry them in a Materials Bag.',
  town: 'Your Stores are kept in town. Go to any town to put materials in or take them out.',
});
