// @ts-check
// Both ends read this file: the service decides which piece sells in which hour; the client only deals the seed.

import { foundSalePercentage } from '../items/foundMark.js';
import { conditionCostBase } from '../mods/rriRealism.js';

export const PATRON_PAY_SHARE = 0.6;
export const PATRON_ODDS = Object.freeze([Object.freeze([0.5, 0.25]), Object.freeze([0.75, 0.12]), Object.freeze([1, 0.05])]);
export const PATRON_TOWN_HOUR = 4;
export const PATRON_SELLER_HOUR = 2;
export const PATRON_SELLER_DAY_GOLD = 20_000;
export const PATRON_RECKON_HOURS = 48;
export const PATRON_HOUR_S = 3600;
export const PATRON_DAY_S = 86_400;
export const PATRON_KEEPSAKE_TEMPLATE = 1800;
/**
 * @param {number} map
 * @param {number} seed
 */
export const patronMark = (map, seed) => `patron:${map >>> 0}:${seed >>> 0}`;

/** @param {string} s */
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
// The salt wraps the key on both sides, so the draw cannot be worked out from the public listing and hour.
/**
 * @param {string} listing
 * @param {number} hour
 * @param {string} [salt]
 */
export const patronDraw = (listing, hour, salt = '') => fnv(`${salt}${listing}:${hour}:draw${salt}`) / 4294967296;
/**
 * @param {string} listing
 * @param {number} hour
 */
export const patronSeed = (listing, hour) => fnv(`${listing}:${hour}:seed`);
/**
 * @param {string} listing
 * @param {number} hour
 */
export const patronMinute = (listing, hour) => fnv(`${listing}:${hour}:minute`) % 60;

/** @param {number} r */
export function patronOdds(r) {
  if (!(r >= 0)) return 0;
  for (const [bound, odds] of PATRON_ODDS) if (r <= bound) return odds;
  return 0;
}
/** @param {number} worth */
export const patronCap = (worth) => Math.floor(Math.max(0, worth) * PATRON_PAY_SHARE);
export const PATRON_COUNTER_MARK = 'counterBought';
export const COUNTER_PAID_MARK = 'counterPaid';
export const COUNTER_VALUE_MARK = 'counterValue';
/** @param {any} item */
export const patronTakes = (item) => !!item && typeof item === 'object' && !item.questItem && !item.livingKeepsake && item.templateIndex !== PATRON_KEEPSAKE_TEMPLATE
  && item[PATRON_COUNTER_MARK] !== true && item.stolen !== true;

/** @param {any} item */
const ownPrice = (item) => {
  const v = item?.value;
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 0;
  return v * (Number.isInteger(item.stackCount) && item.stackCount > 1 ? item.stackCount : 1);
};
const CRAFT_MARKS = Object.freeze(['provenance', 'quality', 'hand', 'kitMetal', 'fieldKit', 'potent']);
const CRAFT_ROLLED = Object.freeze(['rarity', 'affixes', 'enchantments']);
/**
 * @param {any} item
 * @param {(item: any) => number} worthOf
 */
function wholeWorth(item, worthOf) {
  const worth = Math.min(worthOf({ ...item, value: 0 }), ownPrice(item));
  if (!item || !CRAFT_MARKS.some((k) => Object.prototype.hasOwnProperty.call(item, k))) return worth;
  const plain = { ...item, value: 0 };
  for (const k of CRAFT_MARKS) delete plain[k];
  // Only a crafted piece (one with provenance) loses its rolled lines; a tempered found piece has `quality` too.
  if (typeof item.provenance === 'string') for (const k of CRAFT_ROLLED) delete plain[k];
  return Math.min(worth, worthOf(plain));
}
/**
 * @param {any} item
 * @param {(item: any) => number} worthOf
 */
export function patronWorth(item, worthOf) {
  const worth = wholeWorth(item, worthOf);
  return worth > 0 ? conditionCostBase(worth, foundSalePercentage(item)) : 0;
}

/**
 * @template {{ id: string, price: number, worth: number, takes?: boolean }} L
 * @param {L[]} listings
 * @param {number} hour
 * @param {string} [salt]
 * @returns {{ l: L, draw: number }[]}
 */
export function patronCands(listings, hour, salt = '') {
  const cands = [];
  for (const l of listings) {
    if (l.takes === false || !(l.price >= 1)) continue;
    const draw = patronDraw(l.id, hour, salt);
    if (draw >= patronOdds(l.price / patronCap(l.worth))) continue;
    cands.push({ l, draw });
  }
  cands.sort((a, b) => a.draw - b.draw || (a.l.id < b.l.id ? -1 : 1));
  return cands;
}

/**
 * @param {{ id: string, seller: string, price: number, worth: number, takes?: boolean }[]} listings
 * @param {number} hour
 * @param {{ sold?: number, sellerHour?: Map<string, number>, sellerDay?: Map<string, number>, salt?: string }} [o]
 */
export function patronHour(listings, hour, { sold = 0, sellerHour = new Map(), sellerDay = new Map(), salt = '' } = {}) {
  const out = [];
  const hourN = new Map(sellerHour), dayG = new Map(sellerDay);
  let n = sold;
  for (const { l } of patronCands(listings, hour, salt)) {
    if (n >= PATRON_TOWN_HOUR) break;
    if ((hourN.get(l.seller) ?? 0) >= PATRON_SELLER_HOUR) continue;
    if ((dayG.get(l.seller) ?? 0) + l.price > PATRON_SELLER_DAY_GOLD) continue;
    out.push({ id: l.id, seller: l.seller, price: l.price, hour, minute: patronMinute(l.id, hour), seed: patronSeed(l.id, hour) });
    hourN.set(l.seller, (hourN.get(l.seller) ?? 0) + 1);
    dayG.set(l.seller, (dayG.get(l.seller) ?? 0) + l.price);
    n++;
  }
  return out;
}

/**
 * @param {number|null} last
 * @param {number} fromS
 * @param {number} nowS
 */
export function patronHours(last, fromS, nowS) {
  const cur = Math.floor(nowS / PATRON_HOUR_S);
  const first = Math.max(last != null ? last + 1 : Math.floor(fromS / PATRON_HOUR_S) + 1, cur - PATRON_RECKON_HOURS);
  const out = [];
  for (let h = first; h < cur; h++) out.push(h);
  return out;
}
