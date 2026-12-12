// The CPU side of buildPixel as one pure function, in its inline order, on a Worker or main thread.
// The caller runs setLocationTiles first, so the tilemap and the rect enter the job as plain data.

import { generateSamples, ghostSampler, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE } from './terrainSampler.js';
import { buildTerrainGrid, convertTilemap, surfaceHeightAt } from './terrainSurface.js';
import { riversOnField, riversNearPixel } from './riverField.js';
import { planGroundAt, planCrossing, MAX_RAMP_RUN } from './crossingPlan.js';
import { assignTiles, blendLocationTerrain, calcAvgMaxHeight, generateTileData } from './terrainTiles.js';
import { layoutNature } from './terrainNature.js';
import { jungleLayout, jungleWhole, jungleKeepOf } from './jungleNature.js';
import { maskWild } from './forest/forestLaw.js';
import { paintJungleTrails } from './jungle/jungleTrails.js';
import { paintRoads, smoothRoadHeights, pathCorners } from './roadPainter.js';
import { MAP_W } from './roadNetwork.js';
import { applyPicks } from './wodLocationLoader.js';
import { createLandforms } from './landforms.js';
import { levelLighthouseGround } from './lighthouseGround.js';
import { waterBedOf, bedHalo, bedNearEdge } from './waterBed.js';

/** @param {object} job
 * @param {object} job.woods
 * @param {number} job.px
 * @param {number} job.py
 * @param {number} [job.stride]
 * @param {Uint8Array} job.tilemap
 * @param {?object} job.locationRect
 * @param {import('./lighthouseGround.js').LighthouseGround|null} [job.lighthouseGround]
 * @param {boolean} job.hasLocation
 * @param {number} job.climateType
 * @param {?{picks:Array<{flatten:boolean, rect:object}>}} [job.wod]
 * @param {?{archive:number, hidden:boolean}} [job.forests]
 * @param {boolean} [job.landform]
 * @param {?Uint8Array} [job.sites]
 * @param {?Uint8Array} [job.climates]
 * @param {?{nine:number[], hidden?:boolean}} [job.jungle]
 * @param {?{nature:number[], type:number[]}} [job.ecotone]
 * @returns {{samples: Float32Array, tilemap: Uint8Array, positions: Float32Array, normals: Float32Array, tilemapBytes: Uint8Array, avg: number, paths: ?Uint8Array, nature: Array<{record:number,x:number,y:number,z:number}>, beach: ?Float32Array, roadside: Array<any>}} */
export function generatePixelTerrain({ woods, px, py, stride = 1, tilemap, locationRect = null, hasLocation = false, lighthouseGround = null, climateType, roads = null, sites = null, climates = null, wod = null, forests = null, landform = false, ecotone = null, bed = false, jungle = null }) {
  const landforms = landform ? createLandforms({ woods, roads, sites, climates }) : null;
  // Tiles are classified on DFU's own samples through DFU's own blend: landforms move the ground, never a tile.
  const classic = landforms && hasLocation ? new Float32Array(HEIGHTMAP_DIMENSION * HEIGHTMAP_DIMENSION) : null;
  const samples = generateSamples(woods, px, py, HEIGHTMAP_DIMENSION, landforms, classic);
  let avg = 0;
  if (hasLocation) {
    [avg] = calcAvgMaxHeight(samples);
    blendLocationTerrain(samples, avg, locationRect);
    if (classic) blendLocationTerrain(classic, calcAvgMaxHeight(classic)[0], locationRect);
  }
  // Roads paint after the ground is classified and before the marching squares run.
  const tileData = generateTileData(classic ?? samples, px, py);
  let paths = null;
  if (roads) {
    paths = new Uint8Array(tilemap.length);
    const i = py * MAP_W + px;
    const c = (m) => (m ? pathCorners(m, px, py, MAP_W) : 0);
    paintRoads(tileData, tilemap, roads.roads[i], roads.tracks[i], hasLocation ? locationRect : null, 129, {
      river: roads.rivers ? roads.rivers[i] : 0, stream: roads.streams ? roads.streams[i] : 0, water: !!roads.water,
      corners: { road: c(roads.roads), track: c(roads.tracks), river: c(roads.rivers), stream: c(roads.streams) },
      paths,
    });
    const bridgeSpans = riversOnField() ? clearRoadUnderBridges(tilemap, samples, px, py, woods, landforms, hasLocation ? locationRect : null) : null;
    // Road smoothing runs after the paint and before the grid is built from the samples.
    if (roads.smooth !== false) smoothRoadHeights(samples, tilemap, 129, hasLocation ? locationRect : null);
    if (roads.smooth !== false && classic) smoothRoadHeights(classic, tilemap, 129, locationRect);
    if (bridgeSpans?.length && roads.smooth !== false) {
      gradeBridgeApproaches(samples, bridgeSpans, hasLocation ? locationRect : null);
      if (classic) gradeBridgeApproaches(classic, bridgeSpans, hasLocation ? locationRect : null);
    }
  }
  if (jungle) paths = paintJungleTrails(tileData, tilemap, paths, { px, py, nine: jungle.nine, whole: jungleWhole(jungle.nine), rect: hasLocation ? locationRect : null });
  assignTiles(tileData, tilemap, true);
  // World of Daggerfall smoothing runs after the tiles are assigned and before the nature layout.
  // Tiles keep the unflattened slope pattern; the grid, collision floor, and nature read the leveled ground.
  const wodResult = wod && wod.picks.length ? applyPicks(samples, wod.picks, hasLocation ? avg : 0) : null;
  if (classic && wodResult) applyPicks(classic, wod.picks);
  if (lighthouseGround) levelLighthouseGround(samples, lighthouseGround);
  const tilemapBytes = convertTilemap(tilemap);
  const grid = restrideGrid({ woods, px, py, stride, samples, landforms, bed: bed ? tilemapBytes : null });
  const placesFor = (hidden) => [
    ...(hasLocation && locationRect ? [{ ...locationRect, hide: !!hidden }] : []),
    ...(wod?.picks ?? []).filter((p) => p.hide !== false).map(({ rect: r, bounds: b }) => (b
      ? { xMin: b.xMin, xMax: b.xMax, yMin: b.yMin, yMax: b.yMax, hide: true }
      : { xMin: r.x, xMax: r.x + r.width, yMin: r.y, yMax: r.y + r.height, hide: true })),
  ];
  const natureOpts = {
    mapPixelX: px,
    mapPixelY: py,
    rawWorldHeight: woods.getHeightMapValue(px, py),
    climateType,
    locationRect: wodResult?.locationRect ?? locationRect,
    // Wild Forests read the land through the ghost sampler (seam-true) and hand back the canopy and the fallen trees.
    forests: forests ? { archive: forests.archive, pois: placesFor(forests.hidden), paths, ...(forests.wild ? { wild: true, ghost: ghostSampler(woods, px, py, HEIGHTMAP_DIMENSION, landforms), out: {} } : {}) } : null,
    ecotone,
    beach: classic,
  };
  const { flats: nature, pairs: roadside } = jungleLayout(jungle && jungleWhole(jungle.nine) ? [] : layoutNature(samples, tilemap, natureOpts), samples, tilemap,
    { ...natureOpts, jungle: jungle ? { nine: jungle.nine, pois: placesFor(jungle.hidden), paths, net: roads } : null });
  const wildOut = natureOpts.forests?.out;   // WILD FORESTS: no forest floor or fallen tree on the jungle's ground
  if (wildOut?.canopy && jungle) Object.assign(wildOut, maskWild(wildOut, jungleKeepOf(px, py, jungle.nine)));
  return { samples, tilemap, positions: grid.positions, normals: grid.normals, bed: grid.bed, tilemapBytes, avg, nature,
    paths,
    roadside,
    withRoads: !!roads,
    wodAverages: wodResult ? wodResult.averages : null,
    beach: classic,
    canopy: natureOpts.forests?.out?.canopy ?? null,
    fallen: natureOpts.forests?.out?.fallen ?? [],
  };
}

/** @param {{ woods: object, px: number, py: number, stride?: number, samples: Float32Array, landform?: boolean, roads?: ?object, sites?: ?Uint8Array, climates?: ?Uint8Array, landforms?: ?object, bed?: ?Uint8Array }} job
 * @returns {{ positions: Float32Array, normals: Float32Array, bed: ?{depths: Float32Array, sheetDepths: Float32Array, positions: Float32Array, normals: Float32Array} }} */
export function restrideGrid({ woods, px, py, stride = 1, samples, landform = false, roads = null, sites = null, climates = null, landforms = null, bed = null }) {
  const lf = landforms ?? (landform ? createLandforms({ woods, roads, sites, climates }) : null);
  const ghost = ghostSampler(woods, px, py, HEIGHTMAP_DIMENSION, lf);
  const grid = buildTerrainGrid(samples, stride, ghost);
  const halo = bed && stride === 1 && bedNearEdge(bed) ? bedHalo(ghost, px, py) : null;
  return { positions: grid.positions, normals: grid.normals, bed: bed ? gridBed(grid, bed, stride, halo) : null };
}

export function gridBed(grid, bytes, stride = 1, halo = null) {
  const carved = waterBedOf(grid, bytes, { stride, halo });
  return carved ? { depths: carved.depths, sheetDepths: carved.sheetDepths, positions: carved.ground.positions, normals: carved.ground.normals, halo } : null;
}

const WORLD_H_M = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE;
const SAMPLE_M = 6.4;

function clearRoadUnderBridges(tilemap, samples, px, py, woods, landforms, rect = null) {
  const seen = new Set();
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    for (const c of riversNearPixel(px + ox, py + oy).crossings) seen.add(c);
  }
  if (!seen.size) return null;
  const groundAt = planGroundAt(px, py, samples, woods, landforms ? () => landforms : null);
  const spans = [];
  for (const c of seen) {
    if (c.kind === 'ford') continue;
    const cx = c.gx - px * 128, cz = c.gy - (500 - py) * 128;
    if (cx < -52 || cx > 180 || cz < -52 || cz > 180) continue;
    const plan = planCrossing(c, px, py, groundAt);
    const loS = plan.xLo / SAMPLE_M, hiS = plan.xHi / SAMPLE_M;
    const padPerp = Math.max(1.5, plan.width / (2 * SAMPLE_M) + 0.6);
    // Each deck end that meets the ground (a valley rim or a ramp's foot) has the ground graded to its planned height.
    const gradeLo = !!plan.valley || (!!plan.ramps[0] && plan.ramps[0].run < MAX_RAMP_RUN);
    const gradeHi = !!plan.valley || (!!plan.ramps[1] && plan.ramps[1].run < MAX_RAMP_RUN);
    if (gradeLo || gradeHi) {
      const halfW = c.kind === 'bridge-stone' || c.kind === 'bridge-high' ? 1.5 : 0.9;
      spans.push({ cx, cz, dx: plan.dx, dy: plan.dy, deckM: plan.deck, loS, hiS, yLo: plan.yLo, yHi: plan.yHi, gradeLo, gradeHi, halfW });
    }
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const i = y * 128 + x;
      if (tilemap[i] === 0 || (rect && x >= rect.xMin && x < rect.xMax && y >= rect.yMin && y < rect.yMax)) continue;
      const vx = x + 0.5 - cx, vy = y + 0.5 - cz;
      const along = vx * plan.dx + vy * plan.dy;
      if (along < loS || along > hiS) continue;
      const perp = Math.abs(-vx * plan.dy + vy * plan.dx);
      if (perp > padPerp) continue;
      if (surfaceHeightAt(samples, (x + 0.5) * SAMPLE_M, (y + 0.5) * SAMPLE_M) < plan.deckAt(along * SAMPLE_M) - 0.2) tilemap[i] = 0;
    }
  }
  return spans;
}

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function gradeBridgeApproaches(samples, spans, rect = null) {
  // INSIDE: one sample under the deck end too, so the ground read at the end (between samples) meets it.
  const APPROACH = 8.5, FEATHER = 2.8, INSIDE = 1;
  for (const b of spans) {
    for (const [end, yRel, ok, sign] of [[b.loS, b.yLo, b.gradeLo, -1], [b.hiS, b.yHi, b.gradeHi, 1]]) {
      if (!ok) continue;
      const target = (b.deckM + yRel) / WORLD_H_M;
      const xMin = Math.max(1, Math.floor(b.cx + b.dx * (end + sign * APPROACH * 0.5) - (APPROACH + b.halfW + FEATHER)));
      const xMax = Math.min(127, Math.ceil(b.cx + b.dx * (end + sign * APPROACH * 0.5) + (APPROACH + b.halfW + FEATHER)));
      const yMin = Math.max(1, Math.floor(b.cz + b.dy * (end + sign * APPROACH * 0.5) - (APPROACH + b.halfW + FEATHER)));
      const yMax = Math.min(127, Math.ceil(b.cz + b.dy * (end + sign * APPROACH * 0.5) + (APPROACH + b.halfW + FEATHER)));
      for (let x = xMin; x <= xMax; x++) for (let y = yMin; y <= yMax; y++) {
        if (rect && x >= rect.xMin && x < rect.xMax && y >= rect.yMin && y < rect.yMax) continue;
        const vx = x - b.cx, vy = y - b.cz;
        const along = vx * b.dx + vy * b.dy;
        const out = (along - end) * sign;
        if (out < -INSIDE || out >= APPROACH) continue;
        const perp = Math.abs(-vx * b.dy + vy * b.dx);
        if (perp >= b.halfW + FEATHER) continue;
        const wAlong = out <= 0 ? 1 : 1 - smooth01(out / APPROACH);
        const wLat = perp <= b.halfW ? 1 : 1 - smooth01((perp - b.halfW) / FEATHER);
        const edge = Math.min(x, 128 - x, y, 128 - y);
        const wEdge = edge >= 2 ? 1 : smooth01(edge / 2);
        const w = wAlong * wLat * wEdge;
        if (w <= 0) continue;
        const idx = x * 129 + y;
        samples[idx] = samples[idx] + (target - samples[idx]) * w;
      }
    }
  }
}
