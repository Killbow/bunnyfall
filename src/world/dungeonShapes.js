// @ts-check
// Dungeon shapes: the layouts a world-sized 'medium' dungeon may take (world/smallerDungeons.js). A draw on the map id
// picks the shape and a quarter turn, so a dungeon comes out the same on every client and after every reload.
// Interior blocks (names not starting with "B") open on all four sides and border blocks close those openings, so any
// edge-joined set of cells ringed by borders is a whole dungeon. The first cell, (0, 0), is the starting block.
// Keep names and order: a name is a room tag (net/dungeonRoomTags.js), a stamp is in saves, and the draw reads this
// list in order, so renaming, reordering or reweighting moves dungeons to other shapes. Card: dungeon-shapes.

import { seededFirst } from '../weather/wind.js';

/** @typedef {{ name: string, weight: number, stamp: number, cells: ReadonlyArray<readonly [number, number]> }} DungeonShape */

// 'medium' is the original pair and keeps its own rows (smallerDungeons.js MEDIUM_LAYOUT), stamp and room. The stamps
// carry on after smallerDungeons.js MEDIUM_DISTINCT_STAMP (5); append new ones, never renumber.
/** @type {ReadonlyArray<DungeonShape>} */
export const DUNGEON_SHAPES = Object.freeze([
  { name: 'medium', weight: 1, stamp: 3, cells: [[0, 0], [1, 0]] },
  { name: 'line', weight: 1, stamp: 6, cells: [[0, 0], [1, 0], [2, 0]] },
  { name: 'bend', weight: 1, stamp: 7, cells: [[0, 0], [1, 0], [1, 1]] },
  { name: 'tee', weight: 1, stamp: 8, cells: [[0, 0], [0, 1], [-1, 1], [1, 1]] },
  { name: 'ring', weight: 1, stamp: 9, cells: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { name: 'zigzag', weight: 1, stamp: 10, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { name: 'hook', weight: 1, stamp: 11, cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { name: 'cross', weight: 1, stamp: 12, cells: [[0, 0], [0, 1], [-1, 1], [1, 1], [0, 2]] },
].map((s) => Object.freeze({ ...s, cells: Object.freeze(s.cells.map((c) => Object.freeze(/** @type {[number, number]} */ ([...c])))) })));

export const SHAPE_SALT = 0x2f6b1d93;
export const TURN_SALT = 0x51c3a7e5;

/** @param {string} name */
export const shapeNamed = (name) => DUNGEON_SHAPES.find((s) => s.name === name) ?? null;
/** True for a shape laid out by this module: every shape but the original pair. @param {unknown} name */
export const isNewShape = (name) => typeof name === 'string' && name !== 'medium' && !!shapeNamed(name);

/** @param {number} mapId */
export function shapeForMapId(mapId) {
  const total = DUNGEON_SHAPES.reduce((sum, s) => sum + s.weight, 0);
  let u = seededFirst((mapId ^ SHAPE_SALT) >>> 0) * total;
  for (const s of DUNGEON_SHAPES) {
    if (u < s.weight) return s;
    u -= s.weight;
  }
  return DUNGEON_SHAPES[0];
}

/** A quarter turn count, 0 to 3, for the map id. @param {number} mapId */
export const turnForMapId = (mapId) => Math.min(3, Math.floor(seededFirst((mapId ^ TURN_SALT) >>> 0) * 4));

/** @param {readonly [number, number]} c @param {number} turn @returns {[number, number]} */
function turned([x, z], turn) {
  const [tx, tz] = turn === 1 ? [-z, x] : turn === 2 ? [-x, -z] : turn === 3 ? [z, -x] : [x, z];
  return [tx + 0, tz + 0];   // + 0 turns a -0 into 0, so no block stands at -0
}

const SIDES = Object.freeze([[0, -1], [-1, 0], [1, 0], [0, 1]]);

/**
 * The shape's rows as smallerDungeons.js lays them: `[x, z, border]`, the interior cells first (the starting block at
 * 0,0 first of all), then a border block on every open side, in the order the interiors and their sides come.
 * @param {DungeonShape} shape @param {number} turn
 * @returns {Array<[number, number, boolean]>}
 */
export function shapeRows(shape, turn = 0) {
  const cells = shape.cells.map((c) => turned(c, turn));
  const key = (/** @type {number} */ x, /** @type {number} */ z) => `${x},${z}`;
  const taken = new Set(cells.map(([x, z]) => key(x, z)));
  /** @type {Array<[number, number, boolean]>} */
  const rows = cells.map(([x, z]) => [x, z, false]);
  for (const [x, z] of cells) {
    for (const [dx, dz] of SIDES) {
      const k = key(x + dx, z + dz);
      if (taken.has(k)) continue;
      taken.add(k);
      rows.push([x + dx, z + dz, true]);
    }
  }
  return rows;
}
