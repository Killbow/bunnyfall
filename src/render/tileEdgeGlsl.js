// @ts-check
// Off Point the ground's tile arrays repeat, so a tile's edge blends with the tile's own opposite edge: right where a copy
// of the same tile lies next to it, wrong where the picture holds two grounds. A road's flank is paving and dirt or grass,
// and a marching-squares transition is two kinds of ground, so the repeat drew a thin line of the other ground along the
// joint. On such a tile, an edge whose neighbour is not the same tile in the same turn holds the tile's own coordinate
// inside the tile, as the clamp does. Copies of one tile, and every single-ground tile, keep the repeat. Under Point the
// arrays clamp (`uGroundClamped`) and the coordinate passes through unchanged.
//
// A neighbour off the pixel's tilemap is read as the tile itself, so a two-ground tile on a map pixel's border keeps the
// repeat on that edge. TERRAIN_FS in renderer.js and EL_TERRAIN_FS in enhancedLighting.js both take this text.
import { createLookupTable } from '../world/terrainTiles.js';
import { SHORE_FAMILIES } from '../world/waterCorners.js';
import { ROAD_TILES, TILE, TRACK_TILES } from '../world/roadPainter.js';
import { TOWN_PAVING } from '../world/city/pavingArt.js';

const RECORDS = 64;

/** The ground records whose picture holds two grounds: every record the terrain's marching squares, the river and the
 *  road and track painters write, except the four pure grounds and the road's paving; and the towns' paving edges. */
export function twoGroundRecords() {
  const written = new Set();
  for (const raw of createLookupTable()) written.add(raw & 0x3f);
  for (const family of SHORE_FAMILIES) for (const r of family) written.add(r);
  for (const table of [ROAD_TILES, TRACK_TILES]) for (const row of table) for (const r of row ?? []) written.add(r);
  for (const r of [TOWN_PAVING.settsDirt, TOWN_PAVING.settsGrass, TOWN_PAVING.earthDirt, TOWN_PAVING.earthGrass]) written.add(r);
  const pure = new Set([TILE.water, TILE.dirt, TILE.grass, TILE.stone, TILE.road]);
  return [...written].filter((r) => r < RECORDS && !pure.has(r)).sort((a, b) => a - b);
}

/** The records' flags as two 32-bit words: bit `record & 31` of word `record >> 5`. */
export function twoGroundWords() {
  const words = [0, 0];
  for (const r of twoGroundRecords()) words[r >> 5] = (words[r >> 5] | (1 << (r & 31))) >>> 0;
  return words;
}

/**
 * The chunk: `vec2 tileEdgeHold(vec2 f, ivec2 cell, uint data, vec2 gx, vec2 gy)`, the tile's own coordinate `f` (0..1
 * across the tile, before its turn) held off each edge where it must not wrap. `gx`/`gy` are the screen gradients of the
 * unwrapped coordinate, in tiles. It reads uTilemap, uTileArr and uGroundClamped (render/waterBedGlsl.js), so it goes
 * after the water bed's chunk. The margin is half a texel up close; at a distance it is the footprint, which covers the
 * coarser mip level and the anisotropic taps. It is at most half the tile.
 */
export function tileEdgeGlsl() {
  const words = twoGroundWords().map((w) => `${w}u`).join(', ');
  return `
const highp uint TE_TWO_GROUNDS[2] = uint[2](${words});
bool teTwoGrounds(highp uint d) { highp uint r = d >> 2u; return ((TE_TWO_GROUNDS[r >> 5u] >> (r & 31u)) & 1u) == 1u; }
highp uint teCell(highp ivec2 c) { return texelFetch(uTilemap, clamp(c, ivec2(0), ivec2(127)), 0).r; }
vec2 tileEdgeHold(vec2 f, highp ivec2 cell, highp uint data, vec2 gx, vec2 gy) {
  if (uGroundClamped > 0.5 || !teTwoGrounds(data)) return f;
  vec2 texel = 1.0 / vec2(textureSize(uTileArr, 0).xy);
  vec2 margin = min(max(0.5 * texel, max(abs(gx), abs(gy))), vec2(0.5));
  vec2 low = vec2(teCell(cell + ivec2(-1, 0)) == data ? 0.0 : margin.x, teCell(cell + ivec2(0, -1)) == data ? 0.0 : margin.y);
  vec2 high = vec2(teCell(cell + ivec2(1, 0)) == data ? 0.0 : margin.x, teCell(cell + ivec2(0, 1)) == data ? 0.0 : margin.y);
  return clamp(f, low, vec2(1.0) - high);
}`;
}
