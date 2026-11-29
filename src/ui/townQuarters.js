// @ts-check
import { OPENED_SHOP_TYPES } from '../world/buildingNames.js';

export const STREET_BYTE = 0;
export const GROUND_FLAT_BYTE = 0xfb;

const byteOfType = (type) => type + 1;

const DFU_SHOP_BYTES = [1, 3, 4, 6, 7, 9, 10, 11, 13, 14];
const DFU_HOUSE_BYTES = [2, 5, 8, 17, 18, 19, 20, 21, 22, 23, 24];
export const OPENED_SHOP_BYTES = Object.freeze(OPENED_SHOP_TYPES.map(byteOfType));
export const TEMPLE_SET = Object.freeze([12, 15]);
export const SHOP_SET = Object.freeze([...DFU_SHOP_BYTES, ...OPENED_SHOP_BYTES].sort((a, b) => a - b));
export const TAVERN_BYTE = 16;
export const HOUSE_SET = Object.freeze(DFU_HOUSE_BYTES.filter((b) => !OPENED_SHOP_BYTES.includes(b)));
export const SHOWALL_SET = Object.freeze([25, 117, 224, 250, 251]);

export const QUARTERS = Object.freeze(['temple', 'shop', 'tavern', 'house']);

const TEMPLES = new Set(TEMPLE_SET);
const SHOPS = new Set(SHOP_SET);
const HOUSES = new Set(HOUSE_SET);
const SHOWALL = new Set(SHOWALL_SET);

/**
 * @param {number} byte
 * @returns {'temple'|'shop'|'tavern'|'house'|null}
 */
export function quarterOf(byte) {
  if (TEMPLES.has(byte)) return 'temple';
  if (SHOPS.has(byte)) return 'shop';
  if (byte === TAVERN_BYTE) return 'tavern';
  if (HOUSES.has(byte)) return 'house';
  return null;
}

export const isShowAllByte = (byte) => SHOWALL.has(byte);

/** @param {number|null|undefined} type */
export const quarterOfType = (type) => (type == null ? null : quarterOf(byteOfType(type)));

export const CLASSIC_ARGB = Object.freeze({
  temple: 0xffc37d45,
  shop: 0xff1855be,
  tavern: 0xff307555,
  house: 0xff283c45,
});

export const CLASSIC_SETTING = Object.freeze({
  temple: 'AutomapTempleColor',
  shop: 'AutomapShopColor',
  tavern: 'AutomapTavernColor',
  house: 'AutomapHouseColor',
});

/**
 * @param {number} argb
 * @returns {{r:number,g:number,b:number,a:number}}
 */
export const argbChannels = (argb) => ({
  a: (argb >>> 24) & 0xff,
  r: (argb >>> 16) & 0xff,
  g: (argb >>> 8) & 0xff,
  b: argb & 0xff,
});
