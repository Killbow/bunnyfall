// @ts-check
import { hash32, spawnedMapId, spawnsDungeon, WORLD_SALT } from '../../world/spawnedDungeons.js';
import { CLIMATES } from '../../formats/mapsTables.js';

// The relay reads a mine room's pixel back with arithmetic in mineWire.js, so MINE_WIRE_SALT must equal this.
export const MINE_SALT = 7;

export const MINE_CHANCE = Object.freeze(/** @type {Record<number, number>} */ ({
  [CLIMATES.Mountain]: 0.04,
  [CLIMATES.MountainWoods]: 0.03,
  [CLIMATES.Desert]: 0.03,
  [CLIMATES.Desert2]: 0.03,
  [CLIMATES.HauntedWoodlands]: 0.02,
}));

/**
 * @param {{ px: number, py: number, climate: number, occupied: boolean }} p
 * @returns {boolean}
 */
export function mineAt({ px, py, climate, occupied }) {
  if (occupied) return false;
  const chance = MINE_CHANCE[climate] ?? 0;
  if (!(chance > 0)) return false;
  if (spawnsDungeon(WORLD_SALT, px, py)) return false;
  return hash32(MINE_SALT, px, py, 1) / 4294967296 < chance;
}

export const mineMapId = (/** @type {number} */ px, /** @type {number} */ py) => spawnedMapId(MINE_SALT, px, py);

export const mineRoomKey = (/** @type {number} */ px, /** @type {number} */ py) => `dungeon:m${mineMapId(px, py)}`;

export const mineIdOf = (/** @type {number} */ px, /** @type {number} */ py) => py * 1000 + px;
