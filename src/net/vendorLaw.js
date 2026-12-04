// @ts-check
// Vendor listings are on no regional board; they are bought at their vendor alone and last VENDOR_LISTING_S.

import { DECOR_ID_RE } from './decorLaw.js';

export const VENDOR_STATION = 'vendor';
export const VENDOR_LISTING_S = 30 * 86_400;
export const VENDOR_STOCK_SHOWN = 60;
export const VENDOR_STOCK_MAX = VENDOR_STOCK_SHOWN;
export const VENDOR_BOARD_SHOWN = 300;
export const VENDOR_QUERY_MAX = 60;
export const VENDOR_COLD_LINE = 'The trader only deals with travelers online.';

const mapOk = (v) => Number.isSafeInteger(v) && v > 0 && v <= 0xffffffff;

export function vendorOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { map, id } = raw;
  if (!mapOk(map) || typeof id !== 'string' || !DECOR_ID_RE.test(id)) return null;
  return { map, id };
}

export const sameVendor = (a, b) => !!a && !!b && a.map === b.map && a.id === b.id;

export function vendorQuery(q) {
  return typeof q === 'string' ? q.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, VENDOR_QUERY_MAX) : '';
}

/**
 * @template {{ item?: any, owner?: string, map?: number }} R
 * @param {R[]} rows
 * @param {string} q
 * @param {{ nameOf?: (item: any) => string, townOf?: (map: number) => string }} [names]
 * @returns {R[]}
 */
export function vendorSearch(rows, q, { nameOf = () => '', townOf = () => '' } = {}) {
  const words = vendorQuery(q).split(' ').filter(Boolean);
  if (!words.length) return Array.isArray(rows) ? rows : [];
  return (Array.isArray(rows) ? rows : []).filter((r) => {
    let hay = '';
    try { hay = `${nameOf(r.item) ?? ''} ${r.owner ?? ''} ${Number.isSafeInteger(r.map) ? townOf(/** @type {number} */ (r.map)) ?? '' : ''}`.toLowerCase(); } catch { hay = ''; }
    return words.every((w) => hay.includes(w));
  });
}

export const VENDOR_REFUSAL_WORDS = Object.freeze({
  'vendor-only': 'That item is sold by a trader in a house. Buy it there.',
  'vendor-not-here': 'That item is not this trader\'s.',
  'vendor-gone': 'That trader is no longer standing.',
  'vendor-not-yours': 'Only the house\'s owner stocks its trader.',
  'vendor-stocked': 'The trader still has goods for sale. Take them back first.',
  'home-vendor-stocked': 'A trader in this house still has goods for sale. Take them back first.',
  'bad-vendor': 'That is not a trader.',
  'vendor-full': `Your traders already hold ${VENDOR_STOCK_MAX} items. Take one back, or wait for one to sell.`,
});
/** `vendor-full` with the account's own trader limit, which the shelf upgrades raise (net/counterShopLaw.js counterShelfMax). */
export const vendorFullText = (max) => `Your traders already hold ${Number.isSafeInteger(max) && max > 0 ? max : VENDOR_STOCK_MAX} items. Take one back, or wait for one to sell.`;
