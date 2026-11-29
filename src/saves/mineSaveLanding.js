// @ts-check
import { MINE_SALT } from '../net/mine/mineSites.js';

// Equals 'dungeon:' plus MINE_LOCATION_ID in world/mine/mineLocation.js.
export const MINE_LOCATION_KEY = 'dungeon:2147480832';
export const CORNER_PIXEL = Object.freeze({ x: 0, y: 499 });
const MAP_W = 1000, MAP_H = 500;

export const LANDING_TEXT = Object.freeze({
  mine: 'You fell asleep in the mine and wake at its mouth. Someone carried you out while you were away.',
  'lost-mine': 'The mine you saved in could not be found, so you wake at the start of the realm.',
  stranded: 'Your last position was lost in the far corner of the sea, so you wake at the start of the realm.',
});

const pixelOk = (/** @type {any} */ p) => !!p && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x < MAP_W && p.y >= 0 && p.y < MAP_H;
const isCorner = (/** @type {any} */ p) => !pixelOk(p) || (p.x === CORNER_PIXEL.x && p.y === CORNER_PIXEL.y);

export function mineSiteOfMapId(/** @type {unknown} */ mapId) {
  if (!Number.isSafeInteger(mapId) || /** @type {number} */ (mapId) < 0) return null;
  const n = /** @type {number} */ (mapId) >>> 0;
  if (n >>> 20 !== MINE_SALT) return null;
  const id = n & 0xfffff, p = { x: id % 1000, y: Math.floor(id / 1000) };
  return pixelOk(p) ? p : null;
}

export function dungeonHomeOf(/** @type {any} */ loc, /** @type {(lon: number, lat: number) => { x: number, y: number }} */ toPixel) {
  const m = loc?.mine;
  if (m && pixelOk({ x: m.px, y: m.py })) return { pixel: { x: m.px, y: m.py }, mapId: loc.mapTableData?.mapId ?? null, mine: true };
  const mt = loc?.mapTableData;
  if (!mt || !Number.isFinite(mt.longitude) || !Number.isFinite(mt.latitude)) return null;
  const p = toPixel(mt.longitude, mt.latitude);
  return { pixel: { x: p.x, y: p.y }, mapId: mt.mapId ?? null };
}

/**
 * @param {any} extras
 * @param {{ startCell: { x: number, y: number } }} o
 * @returns {{ pixel: { x: number, y: number }, why: 'mine' | 'lost-mine' | 'stranded' } | null}
 */
export function savedLanding(extras, { startCell }) {
  const key = String(extras?.locationKey ?? '');
  const d = extras?.dungeon;
  const site = mineSiteOfMapId(d?.mapId);
  if (key === MINE_LOCATION_KEY || (key.startsWith('dungeon:') && site)) {
    if (site) return { pixel: site, why: 'mine' };
    return { pixel: { x: startCell.x, y: startCell.y }, why: 'lost-mine' };
  }
  if (key.startsWith('dungeon:') && d?.pixel && isCorner(d.pixel)) return { pixel: { x: startCell.x, y: startCell.y }, why: 'stranded' };
  const w = extras?.world;
  if (key === 'world' && w && (isCorner(w.pixel) || !Number.isFinite(w.nativeX) || !Number.isFinite(w.nativeZ))) return { pixel: { x: startCell.x, y: startCell.y }, why: 'stranded' };
  return null;
}
