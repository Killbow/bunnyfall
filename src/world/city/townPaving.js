// @ts-check
// GRAND CITIES, Part 5: which of a town's ground tiles take the towns' paving (pavingArt.js) (docs/superpowers/specs/
// 2026-12-06-grand-cities-design.md, "Lanes and squares"). A town's ground is its blocks' own tiles, written into the
// map pixel's tilemap by setLocationTiles (terrainTiles.js); this reads the same blocks the same way and, after the
// terrain is made, gives the paving its picture by the town's rank and the part of town:
//   - a capital or a city: setts in its streets, their courses laid across the street; large flags in its squares;
//   - a town: flags in its squares, its streets as they were;
//   - a village or a hamlet: packed earth for its paving.
// A square is paving that fills a window `square` tiles across. The paving's edges toward dirt and grass (records 47
// and 55) take the edge made with the street's paving, in the same turn. Only the tilemap's picture changes: the
// walkers' grid and everything else that reads a town's ground keep its blocks' own records.
import { getLocationTerrainTileOrigin } from '../terrainTiles.js';
import { TOWN_PAVING as P, PAVING_SOURCE, GROUND_RECORDS } from './pavingArt.js';
import { RANK, townRank } from './towerLaw.js';
import { townBuildingCount } from './storeys.js';

export const PAVING_PLAN_LAW = Object.freeze({
  /** A square: paving filling a window this many tiles (6.4 m) across (a main street is three tiles wide). */
  square: 4,
  /** How far along a street to look for its run, tiles. */
  run: 6,
});
const PAVING = 46, PAVING_DIRT = 47, PAVING_GRASS = 55, TILE_DIM = 128, RMB_TILES_PER_BLOCK = 16;
const isPaving = (r) => r === PAVING || r === PAVING_DIRT || r === PAVING_GRASS;

/**
 * The town's tiles, each as its new byte for the tilemap (record << 2 | turn), or -1 where it keeps its own.
 * @param {{ width: number, height: number, recordAt: (x: number, y: number) => number, turnAt: (x: number, y: number) => number, rank: number, seed?: number }} o
 *   `recordAt` the block's own record (-1 off the town), `turnAt` its turn bits; x east, y south, tiles
 * @returns {{ bytes: Int16Array, squares: number, streets: number, edges: number }}
 */
export function pavingPlan({ width, height, recordAt, turnAt, rank, seed = 0 }) {
  const L = PAVING_PLAN_LAW, bytes = new Int16Array(width * height).fill(-1);
  const city = rank >= RANK.city, town = rank === RANK.town, village = rank <= RANK.village;
  let squares = 0, streets = 0, edges = 0;
  if (!city && !town && !village) return { bytes, squares, streets, edges };
  // Squares first: every tile of a window `square` across that is all paving (an all-46 window, summed).
  const sq = new Uint8Array(width * height), k = L.square, pure = (x, y) => (recordAt(x, y) === PAVING ? 1 : 0);
  const sum = new Int32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) sum[(y + 1) * (width + 1) + x + 1] = pure(x, y) + sum[y * (width + 1) + x + 1] + sum[(y + 1) * (width + 1) + x] - sum[y * (width + 1) + x];
  for (let y = 0; y + k <= height; y++) for (let x = 0; x + k <= width; x++) {
    const n = sum[(y + k) * (width + 1) + x + k] - sum[y * (width + 1) + x + k] - sum[(y + k) * (width + 1) + x] + sum[y * (width + 1) + x];
    if (n === k * k) for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) sq[(y + dy) * width + x + dx] = 1;
  }
  const run = (x, y, dx, dy) => { let n = 0; for (let s = 1; s <= L.run && isPaving(recordAt(x + dx * s, y + dy * s)); s++) n++; return n; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const r = recordAt(x, y), i = y * width + x, t = turnAt(x, y) & 3;
    if (!isPaving(r)) continue;
    if (village) {
      bytes[i] = ((r === PAVING ? P.earth : r === PAVING_DIRT ? P.earthDirt : P.earthGrass) << 2) | t;
      if (r === PAVING) streets++; else edges++;
      continue;
    }
    if (r === PAVING && sq[i]) { bytes[i] = (P.flags << 2) | (hash(x, y, seed) < 0.5 ? 0 : 2); squares++; continue; }
    if (!city) continue;
    if (r !== PAVING) { bytes[i] = ((r === PAVING_DIRT ? P.settsDirt : P.settsGrass) << 2) | t; edges++; continue; }
    // A street along x (east-west) has its courses across it, along z: the picture's u turned onto z (turn 1).
    const along = run(x, y, 1, 0) + run(x, y, -1, 0), across = run(x, y, 0, 1) + run(x, y, 0, -1);
    bytes[i] = (P.setts << 2) | ((along > across ? 1 : 0) + (hash(x, y, seed + 1) < 0.5 ? 0 : 2));
    streets++;
  }
  return { bytes, squares, streets, edges };
}

/**
 * The town's paving written into its map pixel's tilemap bytes (terrainSurface.js convertTile: record << 2 | turn),
 * where each tile still holds the record its block gave it. Reads the blocks as setLocationTiles does.
 * @param {any} dfLocation @param {any} mapsFile @param {any} blocksFile @param {Uint8Array} bytes the pixel's 128 by 128
 * @param {{ rank: number, seed?: number }} o
 * @returns {{ tiles: number, squares: number, streets: number, edges: number }}
 */
export function paveTown(dfLocation, mapsFile, blocksFile, bytes, { rank, seed = 0 }) {
  const N = RMB_TILES_PER_BLOCK, width = dfLocation.exterior.exteriorData.width, height = dfLocation.exterior.exteriorData.height;
  const tiles = Array.from({ length: width * height }, (_, k) => {
    const name = blocksFile.checkName(mapsFile.getRmbBlockName(dfLocation, k % width, Math.floor(k / width))), index = blocksFile.getBlockIndex(name);
    return index === -1 ? null : blocksFile.getBlock(index).rmbBlock.fldHeader.groundData.groundTiles;
  });
  const tileOf = (x, y) => {
    if (x < 0 || y < 0 || x >= width * N || y >= height * N) return null;
    return tiles[Math.floor(y / N) * width + Math.floor(x / N)]?.[x % N]?.[N - 1 - (y % N)] ?? null;
  };
  const origin = getLocationTerrainTileOrigin(dfLocation), at = (x, y) => (origin.x + x) + (origin.y + y) * TILE_DIM;
  const plan = pavingPlan({
    width: width * N, height: height * N, rank, seed,
    recordAt: (x, y) => tileOf(x, y)?.textureRecord ?? -1,
    turnAt: (x, y) => bytes[at(x, y)] ?? 0,
  });
  let n = 0;
  for (let y = 0; y < height * N; y++) for (let x = 0; x < width * N; x++) {
    const b = plan.bytes[y * width * N + x], i = at(x, y), px = origin.x + x, py = origin.y + y;
    if (b < 0 || px < 0 || py < 0 || px >= TILE_DIM || py >= TILE_DIM) continue;
    // Only where the tilemap still holds the block's own record: a later painter (a waste's burn) keeps its tile.
    if ((bytes[i] >> 2) !== tileOf(x, y)?.textureRecord) continue;
    bytes[i] = b; n++;
  }
  return { tiles: n, squares: plan.squares, streets: plan.streets, edges: plan.edges };
}

/**
 * The pixel build's call (pixelBuild.js): the town ranked as its streets are (cityStreetBuild.js), by its laid-out
 * blocks' buildings, its paving written into `bytes`.
 * @param {{ dfLocation: any, maps: any, blocks: any, loc: any, bytes: Uint8Array }} o
 */
export function paveTownPixel({ dfLocation, maps, blocks, loc, bytes }) {
  const rank = townRank({ buildings: townBuildingCount(loc) });
  return paveTown(dfLocation, maps, blocks, bytes, { rank, seed: (dfLocation.mapTableData?.mapId ?? 0) >>> 0 });
}

/**
 * The town's paving from `from` into `into`, a copy of the same tilemap made before it was paved (deep waters clips its
 * water tiles on such a copy, deepWatersHost.js): a paved tile is dry ground, so the copy holds its Daggerfall record.
 * @param {Uint8Array} into @param {Uint8Array} from
 */
export function keepTownPaving(into, from) {
  if (!into || !from || into.length !== from.length) return;
  for (let i = 0; i < from.length; i++) {
    const r = from[i] >> 2;
    if (r >= GROUND_RECORDS && (into[i] >> 2) === PAVING_SOURCE[r]) into[i] = from[i];
  }
}

/** A small hash, 0..1, of whole numbers. */
function hash(...k) {
  let h = 0x2545f491;
  for (const v of k) { h = Math.imul(h ^ (v | 0), 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; }
  return ((h >>> 0) % 100003) / 100003;
}
