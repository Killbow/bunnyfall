// @ts-check
// Where the followed quest's outdoor marks point. A dungeon leads to its entrance door once its pixel is built, a town
// to its middle, worked out from the location's own place in its map pixel (the middle of the pixel can be a block
// or more away). Once the player is inside the town the mark is dropped, unless the journal names a building there.
import { getLocationTerrainTileOrigin } from '../../world/terrainTiles.js';
import { RMB_SIDE } from '../../world/locationLayout.js';
import { TERRAIN_SIZE } from '../../world/terrainSampler.js';

const TILE_M = TERRAIN_SIZE / 128;
// Inside a town's footprint (plus this margin) a quest that names no building has arrived.
export const TOWN_ARRIVED_MARGIN_M = 12;

/**
 * The middle of a location's blocks, in its pixel's own metres (x east, z north from the pixel's corner).
 * @param {any} dfLoc @returns {{ at: number[], half: number[] }|null}
 */
export function locationMiddleLocal(dfLoc) {
  const d = dfLoc?.exterior?.exteriorData;
  if (!d || !(d.width > 0) || !(d.height > 0)) return null;
  const o = getLocationTerrainTileOrigin(dfLoc);
  const half = [(d.width * RMB_SIDE) / 2, (d.height * RMB_SIDE) / 2];
  return { at: [o.x * TILE_M + half[0], o.y * TILE_M + half[1]], half };
}

/**
 * @param {{ view: any, here: { x: number, y: number }, feet: ArrayLike<number>|null,
 *   pixelOf: (place: any) => ({ x: number, y: number }|null), translation: (px: number, py: number) => ArrayLike<number>,
 *   locationAt: (key: string) => any, entranceAt: (key: string) => number[]|null,
 *   buildingAt: (bld: any) => number[]|null }} o
 * @returns {{ at: number[], label: string }|null}
 */
export function questWaypoint({ view, here, feet, pixelOf, translation, locationAt, entranceAt, buildingAt }) {
  const t = view?.target;
  if (!t) return null;
  if (t.building) {
    const at = buildingAt(t.building);
    if (at) return { at, label: t.buildingName || t.locationName || '' };
  }
  const place = t.find ?? t.place ?? null;
  const p = place ? pixelOf(place) : null;
  if (!p) return null;
  const key = `${p.x},${p.y}`;
  const label = t.locationName || place.locationName || '';
  if (t.kind === 'dungeon') {
    const door = entranceAt(key);
    if (door) return { at: [door[0], door[2]], label };
  }
  const tr = translation(p.x, p.y);
  const mid = locationMiddleLocal(locationAt(key));
  if (!mid) return { at: [tr[0] + TERRAIN_SIZE / 2, tr[2] + TERRAIN_SIZE / 2], label };
  const at = [tr[0] + mid.at[0], tr[2] + mid.at[1]];
  if (t.kind !== 'dungeon' && feet && here && here.x === p.x && here.y === p.y
    && Math.abs(feet[0] - at[0]) <= mid.half[0] + TOWN_ARRIVED_MARGIN_M && Math.abs(feet[2] - at[1]) <= mid.half[1] + TOWN_ARRIVED_MARGIN_M) return null;
  return { at, label };
}
