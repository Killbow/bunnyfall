// WILD LANDS: the game's finished ground in node, for tests and probes. Loads ARENA2 (ARENA2_PATH), the climates and
// town sites as the world's boot builds them (scenes/world.js), and Hazelnut's roads from vendor/; builds landforms and
// samples pixels in ground coordinates (gx = px * 128 + x east, gy = (500 - py) * 128 + y north, heights in units).
import fs from 'node:fs';
import path from 'node:path';
import { WoodsFile } from '../src/formats/woodsFile.js';
import { MapsFile, longitudeLatitudeToMapPixel } from '../src/formats/mapsFile.js';
import { buildMapDict } from '../src/maps/mapDirectory.js';
import { dilateCoastalClimate, smoothLocationNeighbourhood } from '../src/world/terrainHelper.js';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT } from '../src/world/terrainSampler.js';
import { createLandforms, landformClimates, landformSites } from '../src/world/landforms.js';
import { locationFootprintRect } from '../src/world/terrainTiles.js';
import { waterOffPaths } from '../src/world/roadsProducer.js';

export const SPAN = HEIGHTMAP_DIMENSION - 1;
export const MAP_W = 1000, MAP_H = 500;
export const arena2 = () => process.env.ARENA2_PATH || null;

let cached = null;
/** Everything the ground needs, loaded once. */
export function loadWorld(dir = arena2()) {
  if (cached) return cached;
  const read = (f) => new Uint8Array(fs.readFileSync(path.join(dir, f)));
  const woods = new WoodsFile(); woods.load(read('WOODS.WLD'));
  const maps = new MapsFile(); maps.load(read('MAPS.BSA'), read('CLIMATE.PAK'), read('POLITIC.PAK'));
  dilateCoastalClimate(maps, 2);
  smoothLocationNeighbourhood(buildMapDict(maps), woods);
  const rows = [];
  for (let r = 0; r < maps.regionCount; r++) {
    const region = maps.getRegion(r);
    if (!region) continue;
    for (let l = 0; l < region.locationCount; l++) {
      let loc = maps.getLocation(r, l);
      if (!loc?.exterior?.exteriorData) continue;
      if (maps.locationReplaced(r, l)) loc = maps.readClassicLocation(r, l);
      if (!loc?.exterior?.exteriorData) continue;
      const p = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
      rows.push({ px: p.x, py: p.y, loc, name: String(loc.name ?? ''), region: r });
    }
  }
  const climates = landformClimates((x, y) => maps.getClimateIndex(x, y));
  const sites = landformSites(rows);
  const vend = (f) => new Uint8Array(fs.readFileSync(new URL(`../vendor/roads-hazelnut/${f}.bytes`, import.meta.url)));
  const roads = waterOffPaths({ roads: vend('roadData'), tracks: vend('trackData'), rivers: vend('riverData'), streams: vend('streamData') });
  roads.water = true; roads.smooth = true;
  cached = { woods, maps, rows, climates, sites, roads };
  return cached;
}

/**
 * Landforms as the online game builds them (the river network's mode: Hazelnut's water cuts no channel; the network,
 * when set, cuts its own); `opts` adds or overrides createLandforms options.
 */
export function landformsOf(world, opts = {}) {
  return createLandforms({ woods: world.woods, roads: world.roads, sites: world.sites, climates: world.climates, rivers: true, ...opts });
}

/** A pixel's ground in units, (SPAN + 1)^2, index y * (SPAN + 1) + x with x east and y north. */
export function pixelHeights(world, lf, px, py) {
  const n = SPAN + 1, f = sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf), out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = f(x, y) * MAX_TERRAIN_HEIGHT;
  return out;
}

/**
 * A block of k x k pixels whose south-west pixel is (px0, py0 + k - 1), stitched into one grid of (k * SPAN + 1)^2
 * samples (index y * dim + x, y north).
 */
export function blockHeights(world, lf, px0, py0, k) {
  const dim = k * SPAN + 1, out = new Float32Array(dim * dim);
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const px = px0 + i, py = py0 + k - 1 - j, h = pixelHeights(world, lf, px, py);
    for (let y = 0; y <= SPAN; y++) for (let x = 0; x <= SPAN; x++) out[(j * SPAN + y) * dim + i * SPAN + x] = h[y * (SPAN + 1) + x];
  }
  return { dim, heights: out };
}

/** A location's footprint in its pixel's local samples (x east, y north), as the shaper's site pull reads it. */
export function footprintSamples(loc) {
  const r = locationFootprintRect(loc), scale = SPAN / 128;
  return { x0: r.xMin * scale, x1: r.xMax * scale, y0: r.yMin * scale, y1: r.yMax * scale };
}

/** Pixels of a climate (CLIMATES value), a fixed stride through them so every run reads the same ground. */
export function pixelsOfClimate(world, climate, count) {
  const list = [];
  for (let py = 2; py < MAP_H - 2; py++) for (let px = 2; px < MAP_W - 2; px++) if (world.maps.getClimateIndex(px, py) === climate) list.push([px, py]);
  const step = Math.max(1, Math.floor(list.length / count)), out = [];
  for (let i = 0; i < list.length && out.length < count; i += step) out.push(list[i]);
  return out;
}

/** Map pixels where two different land climates meet (east or north neighbour). */
export function borderPixels(world, count) {
  const list = [];
  for (let py = 2; py < MAP_H - 2; py++) for (let px = 2; px < MAP_W - 2; px++) {
    const c = world.maps.getClimateIndex(px, py), e = world.maps.getClimateIndex(px + 1, py), n = world.maps.getClimateIndex(px, py - 1);
    if (c !== 223 && ((e !== c && e !== 223) || (n !== c && n !== 223))) list.push([px, py]);
  }
  const step = Math.max(1, Math.floor(list.length / count)), out = [];
  for (let i = 0; i < list.length && out.length < count; i += step) out.push(list[i]);
  return out;
}
