// @ts-check
// WILD LANDS: rocks across the land, read from the shape of the finished ground. A pixel is cut into 16 x 16 cells of
// 8 samples (51 m); each cell offers one seeded point, and the ground round it (a five-sample cross, then one three
// times wider) says what stands there, by the land's climate:
//   a crest (the ground falls away on every side) in the mountains: crags, and now and then spires;
//   a wall (steeper than 3 units a sample): a slab set into the band, faced outward, in walled lands;
//   the foot of a wall (level, with ground 8 units higher within 4 samples): fallen boulders;
//   a knob in the woods: a tor; a canyon floor in the desert: hoodoos (stacks); the haunted woods: shards;
//   the sea under a high coast: sea stacks; and boulders scattered thinly anywhere else.
// Rivers carry rocks in their beds, at their edges only: the widest hull that floats in the reach keeps a lane of
// 1.5 of her beam down the middle (HULL_BEAMS; Come Sail Away lists drafts, not beams). No rock stands where any of
// its footprint touches a pass lane (cliffForms.js passLane), a road or track, a river or lake (bar its own), a
// crossing, or a town's or a site's footprint. Pure and seeded: a pixel gives the same rocks on every client.
// Built through world/rockFormationClient.js as the WoD formations are, and wired by world/pixelBuild.js
// (placeLandRocks). More: tools/codex/cards/wild-lands-land-rocks.md.

import { passLane, CLIFF_DIALS } from './cliffForms.js';
import { riversOnField, riversNearPixel, riverAt, RIVER_DEPTH } from './riverField.js';
import { HULL_DRAFTS } from '../systems/naval/comeSailAwayHulls.js';
import { SCALED_BEACH_ELEVATION, TERRAIN_SIZE } from './terrainSampler.js';
import { surfaceHeightAt } from './terrainSurface.js';
import { buildFormationOffThread } from './rockFormationClient.js';
import { formationSeat } from './rockFormations.js';
import { rockFootprint } from './terrainNature.js';
import { onFloatingFrame } from '../player/collider.js';
import { roadRoom } from './roadBand.js';

export const ROCK_KINDS = Object.freeze(['crag', 'spires', 'slab', 'tor', 'boulders', 'stack', 'shard']);
/** Each hull's beam (m), Rowboat to Carrack. */
export const HULL_BEAMS = Object.freeze([1.6, 2.4, 5, 7, 9]);
const SAMPLE = 6.4, UNIT = 1.25, CELLS = 16, CELL = 128 / CELLS, LANE = CLIFF_DIALS.lane;
const SEA = SCALED_BEACH_ELEVATION;
const CLIMATE_LAND = Object.freeze({ 223: 'coast', 224: 'desert', 225: 'desert', 226: 'mountain', 227: 'wet', 228: 'wet', 229: 'wet', 230: 'mountainWoods', 231: 'woods', 232: 'haunted' });
/** The stone (rockPaint.js ROCK_LAYERS) by land: granite, mossy, sandstone, darkWet, basalt. */
const LAND_STONE = Object.freeze({ coast: 4, desert: 2, mountain: 0, wet: 3, mountainWoods: 1, woods: 0, haunted: 3 });

/** The least gap (samples) between two of the land's rocks, edge to edge: each stands alone, never in a heap. */
export const ROCK_GAP = 10;
/** The most a land rock spans (metres, w or d) and stands (metres; a sea stack rises from the sea floor). */
export const ROCK_MAX = Object.freeze({ span: 13, h: 13 });
/** The share of a formation's detail blocks a land rock takes (rockFormationMesh.js buildFormation's `detail`). */
export const ROCK_DETAIL = 0.4;

/** The lane (samples) rocks leave down a reach of class `cls`: 1.5 beams of the widest hull that floats in it. */
export function riverLaneOf(cls) {
  const depth = RIVER_DEPTH[cls] * UNIT;
  let widest = 0;
  HULL_DRAFTS.forEach((d, i) => { if (d + 0.3 <= depth) widest = i; });
  return (1.5 * HULL_BEAMS[widest]) / SAMPLE;
}

/** @param {...number} ns */
function seedOf(...ns) {
  let h = 0x2545f491;
  for (const n of ns) { h ^= n | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return (h ^ (h >>> 15)) >>> 0;
}
/** @param {number} seed */
function rng(seed) {
  let s = seed || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/**
 * @typedef {{ kind: string, gx: number, gy: number, w: number, d: number, h: number, yaw: number, seed: number, stone: number, river?: boolean }} LandRock
 *   gx, gy the centre (ground samples); w, d, h metres (w along yaw); yaw radians about y from +x toward +z
 */

/**
 * @param {number} px @param {number} py
 * @param {(gx: number, gy: number) => number} groundAt  the finished ground (units)
 * @param {(gx: number, gy: number) => number} climateAt  the climate index there
 * @param {{ footprints?: Array<{ xMin: number, xMax: number, yMin: number, yMax: number }>, roadClear?: (x: number, z: number, r: number) => boolean }} [o]
 *   footprints in the pixel's samples (y north); roadClear(x, z, r) in the pixel's metres: true when no road is within r
 * @returns {LandRock[]}
 */
export function landRocksIn(px, py, groundAt, climateAt, { footprints = [], roadClear = null } = {}) {
  const ox = px * 128, oy = (500 - py) * 128;
  const near = riversOnField() ? riversNearPixel(px, py) : null;
  /** @type {LandRock[]} */
  const out = [];
  const R = (w, d) => Math.hypot(w, d) / 2 / SAMPLE;
  const clear = (gx, gy, rad, river) => {
    for (let k = -1; k < 8; k++) {
      const x = k < 0 ? gx : gx + rad * Math.cos((k * Math.PI) / 4), y = k < 0 ? gy : gy + rad * Math.sin((k * Math.PI) / 4);
      if (passLane(x, y, LANE.spacing, LANE.width) < 1) return false;
      if (!river && near && riverAt(x, y)) return false;
    }
    const lx = gx - ox, ly = gy - oy;
    for (const f of footprints) if (lx >= f.xMin - rad - 2 && lx <= f.xMax + 1 + rad + 2 && ly >= f.yMin - rad - 2 && ly <= f.yMax + 1 + rad + 2) return false;
    if (near) for (const c of near.crossings) if (Math.hypot(gx - c.gx, gy - c.gy) < c.span / 2 + rad + 2) return false;
    if (roadClear && !roadClear(lx * SAMPLE, ly * SAMPLE, (rad + 0.5) * SAMPLE)) return false;
    return true;
  };
  const apart = (r) => { for (const o of out) if (!o.river && Math.hypot(o.gx - r.gx, o.gy - r.gy) < R(o.w, o.d) + R(r.w, r.d) + ROCK_GAP) return false; return true; };
  const add = (r) => { if (clear(r.gx, r.gy, R(r.w, r.d), !!r.river) && (r.river || apart(r))) out.push(r); };

  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const seed = seedOf(px, py, i, j), r = rng(seed);
    const gx = ox + (i + 0.15 + 0.7 * r()) * CELL, gy = oy + (j + 0.15 + 0.7 * r()) * CELL;
    const land = CLIMATE_LAND[climateAt(gx, gy)] ?? 'woods', stone = LAND_STONE[land];
    const h0 = groundAt(gx, gy), at = (d, dx, dy) => groundAt(gx + d * dx, gy + d * dy);
    const e = at(2, 1, 0), w = at(2, -1, 0), n = at(2, 0, 1), s = at(2, 0, -1);
    const sx = (e - w) / 4, sy = (n - s) / 4, slope = Math.hypot(sx, sy), curv = (e + w + n + s - 4 * h0) / 4;
    const far = [at(6, 1, 0), at(6, -1, 0), at(6, 0, 1), at(6, 0, -1), at(6, 0.7071, 0.7071), at(6, -0.7071, 0.7071), at(6, 0.7071, -0.7071), at(6, -0.7071, -0.7071)];
    const farCurv = (far[0] + far[1] + far[2] + far[3] - 4 * h0) / 4, farMax = Math.max(...far);
    let rise = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]]) rise = Math.max(rise, at(4, dx, dy) - h0);
    const roll = r(), size = r(), yaw = r() * Math.PI * 2, rock = (kind, wM, dM, hM, yw = yaw) => add({ kind, gx, gy, w: wM, d: dM, h: hM, yaw: yw, seed, stone });
    if (h0 < SEA) {
      if (farMax > SEA + 16 && roll < 0.25) rock('stack', 5 + 5 * size, 4 + 5 * size, (SEA - h0) * UNIT + 5 + 8 * r());
      continue;
    }
    const walled = land === 'mountain' || land === 'mountainWoods' || land === 'woods' || land === 'desert';
    if (slope > 3 && walled) {
      // set into the band and faced outward: its length along the wall (across the downhill direction)
      if (roll < 0.2) rock('slab', 5 + 6 * size, 2 + 2 * r(), Math.min(9, 3 + slope * UNIT), Math.atan2(sx, -sy));
    } else if ((land === 'mountain' || land === 'mountainWoods') && curv < -0.8 && farCurv < -1.5) {
      if (roll < 0.2) rock(r() < 0.25 ? 'spires' : 'crag', 6 + 7 * size, 5 + 6 * r(), 5 + 8 * r());
    } else if (land !== 'wet' && land !== 'coast' && slope < 1 && rise > 8) {
      if (roll < 0.3) rock('boulders', 3 + 3 * size, 3 + 3 * r(), 1.2 + 1.3 * r());
    } else if ((land === 'woods' || land === 'mountainWoods') && curv < -0.4 && slope < 2) {
      if (roll < 0.12) rock('tor', 4 + 4 * size, 4 + 4 * r(), 2.5 + 3 * r());
    } else if (land === 'desert' && (curv > 0.5 || (far.reduce((a, b) => a + b, 0) / 8) - h0 > 10)) {
      if (roll < 0.15) rock('stack', 3 + 3 * size, 3 + 3 * r(), 5 + 7 * r());
    } else if (land === 'haunted') {
      if (roll < 0.05) rock('shard', 3 + 3 * size, 3 + 3 * r(), 3 + 5 * r());
    } else if (roll < (land === 'mountain' ? 0.05 : land === 'wet' ? 0.015 : 0.025)) rock('boulders', 2.5 + 3 * size, 2.5 + 3 * r(), 1 + r());
  }

  // Rocks in river beds: at the edges, clear of the boats' lane.
  if (near) for (const reach of near.reaches) {
    const p = reach.pts, lane = riverLaneOf(reach.cls), deep = RIVER_DEPTH[reach.cls] * UNIT;
    for (let k = 0; k + 1 < p.length / 5; k++) {
      const ax = p[5 * k], ay = p[5 * k + 1], dx = p[5 * k + 5] - ax, dy = p[5 * k + 6] - ay, L = Math.hypot(dx, dy) || 1;
      // a chance every 4 samples along the reach, where the point is this pixel's
      for (let t = 0; t < L; t += 4) {
        const x = ax + (dx / L) * t, y = ay + (dy / L) * t;
        if (Math.floor(x / 128) !== px || Math.floor(y / 128) !== 500 - py) continue;
        const seed = seedOf(px, py, Math.round(x * 4), Math.round(y * 4), 77), r = rng(seed);
        if (r() > 0.3) continue;
        const half = (p[5 * k + 2] + (p[5 * k + 7] - p[5 * k + 2]) * (t / L)) / 2, size = 2 + 2 * r(), rad = R(size, size * 0.8);
        const band = half - lane / 2 - 2 * rad;
        if (!(band > 0)) continue;
        const side = r() < 0.5 ? -1 : 1, off = lane / 2 + rad + r() * band;
        add({ kind: 'boulders', gx: x + (-dy / L) * off * side, gy: y + (dx / L) * off * side, w: size, d: size * 0.8, h: deep + 0.4 + 1.2 * r(), yaw: r() * Math.PI * 2, seed, stone: 3, river: true });
      }
    }
  }
  return out;
}

/**
 * Builds a pixel's rocks into its batch, its colliders and its rock footprints (trees keep off them).
 * @param {{ px: number, py: number, key: any, samples: any, addStatic: Function, late: { add: Function }, state: any,
 *   maps: any, layer?: number | null, locationRect?: any, wodPicks?: any[] | null, roads?: any, rocks: any[],
 *   keepOff?: any, breather?: any }} at
 *   layer: the pixel's rock-paint stone (the cliffs' own); locationRect and wodPicks' rects in the pixel's tiles;
 *   keepOff: one more footprint in the pixel's samples no rock stands on (a mine mouth's clearing)
 */
export async function placeLandRocks({ px, py, key, samples, addStatic, late, state, maps, layer = null, locationRect = null, wodPicks = null, roads = null, rocks, keepOff = null, breather = null }) {
  const footprints = [locationRect, keepOff, ...(wodPicks ?? []).map((p) => ({ xMin: p.rect.x, xMax: p.rect.x + p.rect.width, yMin: p.rect.y, yMax: p.rect.y + p.rect.height }))].filter(Boolean);
  const roadClear = roads ? (x, z, r) => roadRoom(roads, px, py, x, z, r) >= r : null;
  const climateOf = (x, y) => maps.getClimateIndex(x, y);
  const ox = px * 128, oy = (500 - py) * 128;
  const metres = (x, z) => surfaceHeightAt(samples, Math.max(0, Math.min(TERRAIN_SIZE, x)), Math.max(0, Math.min(TERRAIN_SIZE, z)));
  const ground = (gx, gy) => metres((gx - ox) * SAMPLE, (gy - oy) * SAMPLE) / UNIT;
  const climateAt = (gx, gy) => climateOf(Math.floor(gx / 128), 500 - Math.floor(gy / 128));
  const translation = onFloatingFrame(state, () => state.pixelTranslation(px, py, [0, 0, 0]));
  const list = landRocksIn(px, py, ground, climateAt, { footprints, roadClear });
  // Every rock is asked for before the first is placed, so the workers build them side by side.
  const asked = [];
  for (const r of list) {
    const x = (r.gx - ox) * SAMPLE, z = (r.gy - oy) * SAMPLE;
    const { gC, root, ground } = formationSeat(r.w, r.d, r.h, x, z, metres, r.yaw);
    asked.push({ x, z, gC, cpu: buildFormationOffThread({ w: r.w, d: r.d, h: r.h, layer: layer ?? r.stone, root, ground, seed: r.seed, kind: r.kind, detail: ROCK_DETAIL }) });
    await breather?.breathe();
  }
  for (let i = 0; i < list.length; i++) {
    const r = list[i], { x, z, gC } = asked[i], c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    const cpu = await (breather ? breather.wait(asked[i].cpu) : asked[i].cpu);
    // y up; the formation's x turned to the yaw (x toward +z as yaw grows), not mirrored
    const matrix = new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, gC, z, 1]);
    const solid = cpu.solid ?? cpu;
    addStatic(cpu, matrix, false, null);
    late.add(key, solid.positions, solid.indices, matrix, { translation });
    const foot = rockFootprint(solid.positions, solid.indices, matrix, samples);
    if (foot) rocks.push(foot);
    await breather?.breathe();
  }
  return list.length;
}
