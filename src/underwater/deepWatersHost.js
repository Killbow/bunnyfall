import { openDeepWaters, deepWatersLocationRects } from '../world/deepWatersClient.js';
import { inFrame } from '../world/deepWatersBake.js';
import { waterFrameOf } from '../world/etherWatersBake.js';
import { modSetting, modSettingsGeneration, MOD_SETTINGS } from '../mods/modSettings.js';
import { DeepWaterTileData } from '../world/deepWaterTileData.js';
import { sampleMeshLocalY, HOLES_RESOLUTION, TILE_WORLD_SIZE } from '../world/deepWaterFloor.js';
import { heightGridFromPositions } from '../world/oceanHoles.js';
import { DW_OCEAN_LOCAL_Y } from '../world/deepWatersPixel.js';
import { mapDataHasWater, isLocalPointWater } from '../world/deepWaterClassification.js';
import { sampleDepthMeters } from '../world/deepBathymetry.js';
import { scaledSliderValue } from '../world/deepWaterLook.js';
import { POPULATE_RADIUS } from './deepWatersEncounters.js';
import { amGroupRollOwner } from '../characters/campEncounters.js';
import { onFloatingFrame } from '../player/collider.js';
import { keepTownPaving } from '../world/city/townPaving.js';   // GRAND CITIES: a clipped tilemap keeps the town's paving

export const DEEP_WATERS_VENDOR = 'iliac-puddle-no-more';

export function deepWatersOn() { return modSetting(DEEP_WATERS_VENDOR, 'Enabled') === true; }

export const SYNC_BUILD_CHEBYSHEV_RADIUS = 1;

const clampInt = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const chebyshev = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function deepWatersSwimSettings() {
  const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
  return { swimSpeedMultiplier: Number(get('General.SwimSpeedMultiplier')), enableSwimStroke: get('General.EnableSwimStroke') === true, argonianInfiniteBreath: get('General.ArgonianInfiniteBreath') === true };
}

export function deepWatersDecorationSettings() {
  const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
  return {
    spawn: get('General.SpawnUnderwaterDecorations') === true,
    radius: Math.trunc(Number(get('General.DecorationPopulateRadius'))),
    frequency: scaledSliderValue(get('General.DecorationFrequency'), 3.75),
    maxPerTile: Math.min(2304, Math.max(64, Math.trunc(Number(get('General.MaxDecorationsPerTile'))))),
  };
}

export function deepWatersFishSettings() {
  const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
  return {
    frequency: scaledSliderValue(get('General.PassiveFishFrequency'), 3),
    maxLive: Math.min(1080, Math.max(0, Math.trunc(Number(get('General.MaxLiveFish'))))),
    waterDepth: Math.fround(Number(get('General.WaterDepth'))),
  };
}

export function deepWatersEnemySettings() {
  const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
  return {
    on: get('General.SpawnUnderwaterEnemies') === true,
    frequency: scaledSliderValue(get('General.EnemyFrequency'), 0.5),
    maxLive: Math.max(0, Math.trunc(Number(get('General.MaxLiveEnemies')))),
    waterDepth: Math.fround(Number(get('General.WaterDepth'))),
  };
}

export function deepWatersLootSettings() {
  const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
  return {
    rate: scaledSliderValue(get('General.SeafloorLootRate'), Math.fround(0.7)),
    maxLive: Math.max(0, Math.trunc(Number(get('General.MaxLiveLootObjects')))),
    clusterRate: scaledSliderValue(get('General.TreasureClusterRate'), Math.fround(0.1)),
    maxClusters: Math.max(0, Math.trunc(Number(get('General.MaxLiveTreasureClusters')))),
    cove: get('General.TreasureCove') === true,
    waterDepth: Math.fround(Number(get('General.WaterDepth'))),
  };
}

// Online, players within DEEP_SHARE_RADIUS of each other share one deep, hosted by the lowest id.
export const DEEP_SHARE_RADIUS = POPULATE_RADIUS;
// A player hosting the deep keeps it until a lower id comes within the radius. One not hosting it takes it only
// once every lower id is past DEEP_SHARE_HYSTERESIS radii, so pose noise cannot flip it each tick.
export const DEEP_SHARE_HYSTERESIS = 1.25;
// A former host populates no new pixel; its enemies stay until they die or their pixel is left.
export const standsTheDeep = (myId, myFeet, peers, standing = true) => amGroupRollOwner(myId, myFeet, peers, standing ? DEEP_SHARE_RADIUS : DEEP_SHARE_RADIUS * DEEP_SHARE_HYSTERESIS);

export function deepWatersEnemySettingsNear(othersNear) {
  const s = deepWatersEnemySettings();
  return othersNear > 0 ? { ...s, maxLive: Math.max(0, s.maxLive - othersNear) } : s;
}

export function deepWatersSettingsSnapshot() {
  return JSON.stringify(Object.keys(MOD_SETTINGS[DEEP_WATERS_VENDOR]?.keys ?? {}).map((k) => modSetting(DEEP_WATERS_VENDOR, k)));
}

export function deepWatersGeometrySettings() {
  return {
    waterDepth: Number(modSetting(DEEP_WATERS_VENDOR, 'General.WaterDepth')),
    spawnSurfaces: modSetting(DEEP_WATERS_VENDOR, 'General.SpawnWaterSurfaces') === true,
  };
}

export function carvedFloorLocalY(dw, lx, lz) {
  if (!dw || !dw.holes || !dw.floor) return null;
  const n = HOLES_RESOLUTION;
  const cx = Math.floor(lx / (TILE_WORLD_SIZE / n)), cz = Math.floor(lz / (TILE_WORLD_SIZE / n));
  if (cx < 0 || cz < 0 || cx >= n || cz >= n) return null;
  if (dw.holes[cz * n + cx]) return null;
  return sampleMeshLocalY(dw.floor, lx, lz);
}

export function wallColliderIndices(floor) {
  if (!floor) return null;
  const all = floor.indices, start = floor.floorGridIndexCount | 0;
  if (all.length <= start) return null;
  const out = [];
  for (let i = start; i + 12 <= all.length; i += 12) {
    for (let k = 0; k < 6; k++) out.push(all[i + k]);
  }
  return out.length ? Uint32Array.from(out) : null;
}

/** @param {object} deps
 * @param {object} deps.woods
 * @param {?Uint8Array} deps.woodsBytes
 * @param {Iterable<[number, number, object]>} deps.locations
 * @param {object} deps.maps
 * @param {object} deps.blocks
 * @param {Map<string, object>} deps.built
 * @param {(x: number, y: number) => number} deps.climateAt
 * @param {() => {x: number, y: number}} deps.currentPixel
 * @param {object} deps.collider
 * @param {(px: number, py: number, out: number[]) => number[]} deps.pixelTranslation
 * @param {() => any} [deps.floatingFrame]
 * @param {object} deps.gpu
 * @param {object} [deps.client]
 * @param {() => boolean} [deps.canRunHeavy]
 * @param {(entry: object) => void} [deps.onFloorRefreshed]
 * @param {(entry: object) => void} [deps.onSeafloorBuilt]
 * @param {() => boolean} [deps.canMutateTerrainData]
 * @param {() => number} [deps.clock]
 * @param {?object|Function|boolean} [deps.ether] */
export function createDeepWatersHost({ woods, woodsBytes = null, locations = [], maps = null, blocks = null, built, climateAt, currentPixel, collider = null, pixelTranslation = null, floatingFrame = null, gpu = null, client = null,
  canRunHeavy = () => true, onFloorRefreshed = null, onSeafloorBuilt = null, canMutateTerrainData = () => true, clock = () => performance.now(), ether = null }) {
  const dw = client ?? openDeepWaters({ woods, woodsBytes, rects: deepWatersLocationRects(woods, locations, maps, blocks), ether });
  let bake = null;
  let disposed = false;
  const deferred = new Map();
  const urgent = new Set();
  let inFlight = null;
  let settingsGen = modSettingsGeneration();
  let geometry = deepWatersGeometrySettings();
  let snapshot = deepWatersSettingsSnapshot();
  let floorBuildVersion = 0;
  let floorChanges = 0;
  let promoteMs = 0;
  const promoteDeferred = new WeakSet();

  const keyOf = (e) => `${e.px},${e.py}`;
  const isCurrent = (e) => built.get(keyOf(e)) === e;
  const climateIn = (px, py) => { const f = waterFrameOf(px, py, ether); return (x, y) => climateAt(clampInt(x, f.x0, f.x0 + f.w - 1), clampInt(y, f.y0, f.y0 + f.h - 1)); };

  function jobFor({ px, py, samples, tilemap, tilemapBytes }) {
    const climates = new Array(9);
    const climateClamped = climateIn(px, py);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) climates[(dy + 1) * 3 + dx + 1] = climateClamped(px + dx, py + dy);
    const at = (x, y) => built.get(`${x},${y}`)?.samples ?? null;
    return {
      px, py, samples, tilemap, tilemapBytes, climates,
      neighbours: { w: at(px - 1, py), e: at(px + 1, py), s: at(px, py + 1), n: at(px, py - 1) },
      waterDepth: geometry.waterDepth, spawnSurfaces: geometry.spawnSurfaces,
    };
  }

  const centre = () => { const c = currentPixel(); return [c.x, c.y]; };

  function isDry(pixel) {
    if (!bake || bake.holdsSea?.(pixel.px, pixel.py) === false || bake.mapPixelOrCardinalNeighborHasWaterCells(pixel.px, pixel.py)) return false;
    return !mapDataHasWater({ samples: pixel.samples, tilemap: pixel.tilemap });
  }

  function promote(pixel) {
    if (!inFrame(waterFrameOf(pixel.px, pixel.py, ether), pixel.px, pixel.py) || isDry(pixel)) return Promise.resolve(null);
    return dw.buildPixel(jobFor(pixel), centre());
  }

  const wallBuckets = new Set();

  function restoreTilemap(entry) {
    if (entry._dwPatched) { gpu?.setTilemap?.(entry, entry.tilemapBytes); entry._dwPatched = false; }
  }

  function standWalls(entry, state) {
    if (state.bucket) { collider?.removeBucket(state.bucket); wallBuckets.delete(state.bucket); state.bucket = null; }
    const wall = state.floor ? wallColliderIndices(state.floor) : null;
    if (wall && collider && pixelTranslation) {
      state.bucket = `${keyOf(entry)}:deepwaters`;
      const o = [0, 0, 0];
      const t = () => pixelTranslation(entry.px, entry.py, o);
      collider.addMesh(state.bucket, state.floor.positions, wall, IDENTITY, floatingFrame ? onFloatingFrame(floatingFrame(), t) : t);
      wallBuckets.add(state.bucket);
    }
  }

  function release(entry) {
    const s = entry.deepWaters;
    if (!s) return;
    if (s.gpu) gpu?.destroy?.(s.gpu);
    if (s.bucket) { collider?.removeBucket(s.bucket); wallBuckets.delete(s.bucket); }
    entry.deepWaters = null;
    floorChanges++;
  }

  function apply(entry, result, timed = false) {
    const t0 = timed ? clock() : 0;
    try { applyNow(entry, result); } finally { if (timed) promoteMs += clock() - t0; }
    if (entry.deepWaters?.floor) {
      onSeafloorBuilt?.(entry);
      onFloorRefreshed?.(entry);
    }
  }
  function applyNow(entry, result) {
    release(entry);
    if (result?.cap?.tilemap) { keepTownPaving(result.cap.tilemap, entry.tilemapBytes); gpu?.setTilemap?.(entry, result.cap.tilemap); entry._dwPatched = true; }
    else restoreTilemap(entry);
    if (!result || (!result.floor && !result.surface && !result.ocean)) return;
    const state = {
      ocean: result.ocean, fallback: result.fallback, biomeClimateIndex: result.biomeClimateIndex,
      holes: result.holes, floor: result.floor, surface: result.surface,
      hide: !!result.cap?.hide,
      floorVersion: result.floor ? ++floorBuildVersion : 0,
      builtSamples: entry.samples,
      gpu: null, bucket: null, _tile: null,
    };
    standWalls(entry, state);
    if (gpu && (result.floor || result.surface)) state.gpu = gpu.create(entry, result);
    entry.deepWaters = state;
    floorChanges++;
  }

  function refreshAll() {
    for (const e of built.values()) deferred.set(keyOf(e), e);
  }

  dw.ready.then((b) => {
    if (disposed || !b) return;
    bake = b;
    refreshAll();
  });

  return {
    get ready() { return dw.ready; },
    get bake() { return bake; },
    get pendingCount() { return deferred.size + (inFlight ? 1 : 0); },
    get floorChanges() { return floorChanges; },

    /** @param {{px: number, py: number, samples: Float32Array, tilemap: Uint8Array, tilemapBytes: Uint8Array}} pixel */
    promoteNear(pixel) {
      if (disposed || !bake) return null;
      if (chebyshev({ x: pixel.px, y: pixel.py }, currentPixel()) > SYNC_BUILD_CHEBYSHEV_RADIUS) return null;
      return promote(pixel);
    },

    published(entry, result = undefined) {
      if (disposed) return;
      if (result !== undefined) apply(entry, result);
      else if (bake) { deferred.set(keyOf(entry), entry); promoteDeferred.add(entry); }
    },

    destroyed(entry) {
      deferred.delete(keyOf(entry));
      urgent.delete(keyOf(entry));
      release(entry);
      entry._dwPatched = false;
    },

    pump() {
      if (disposed) return false;
      let changed = false;
      const g = modSettingsGeneration();
      if (g !== settingsGen) {
        settingsGen = g;
        const next = deepWatersSettingsSnapshot();
        if (next !== snapshot) {
          snapshot = next;
          changed = true;
          geometry = deepWatersGeometrySettings();
          if (bake && canRunHeavy()) refreshAll();
        }
      }
      this._pumpBuild();
      return changed;
    },

    get promoteMs() { return promoteMs; },
    flushPromoteTiming() { promoteMs = 0; },

    floorOf(entry) {
      const s = entry?.deepWaters;
      return s?.floor ? { floor: s.floor, version: s.floorVersion, climateIndex: s.biomeClimateIndex } : null;
    },

    _pumpBuild() {
      if (disposed || !bake || inFlight || deferred.size === 0) return;
      const here = currentPixel();
      let bestKey = null, best = Infinity;
      for (const [k, e] of deferred) {
        if (!isCurrent(e)) { deferred.delete(k); urgent.delete(k); continue; }
        const d = urgent.has(k) ? -1 : chebyshev({ x: e.px, y: e.py }, here);
        if (d < best) { best = d; bestKey = k; }
      }
      if (bestKey == null) return;
      const entry = deferred.get(bestKey);
      deferred.delete(bestKey);
      urgent.delete(bestKey);
      inFlight = bestKey;
      const timed = promoteDeferred.delete(entry);
      promote(entry).then((r) => {
        if (inFlight === bestKey) inFlight = null;
        if (!disposed && isCurrent(entry)) apply(entry, r, timed);
      }, () => { if (inFlight === bestKey) inFlight = null; });
    },

    isSeafloorCurrent(entry) {
      const s = entry?.deepWaters;
      return !!(s?.floor && isCurrent(entry) && s.builtSamples === entry.samples && s.floor.vertexLocalY);
    },

    seafloorBuildVersion(entry) { const s = entry?.deepWaters; return s?.floor ? s.floorVersion : -1; },

    tryGetSeafloor(entry) { const s = entry?.deepWaters; return s?.floor ? s.floor : null; },

    /** @param {object} entry
     * @param {ArrayLike<number>} positions */
    commitSeafloorChanges(entry, positions) {
      const s = entry?.deepWaters;
      if (!s?.floor || !positions || positions.length !== s.floor.positions.length) return false;
      s.floor.positions = Float32Array.from(positions);
      heightGridFromPositions(s.floor.positions, s.floor.vertexLocalY);
      standWalls(entry, s);
      if (s.gpu) gpu?.updateFloor?.(s.gpu, s.floor);
      floorChanges++;
      return true;
    },

    refreshLoadedTile(entry, force = false) {
      if (disposed || !entry || !bake || !canMutateTerrainData()) return;
      if (!force && this.isSeafloorCurrent(entry)) return;
      const k = keyOf(entry);
      deferred.set(k, entry);
      urgent.add(k);
    },

    floorLocalY(entry, lx, lz) { return carvedFloorLocalY(entry?.deepWaters, lx, lz); },

    renderedFloorLocalY(entry, lx, lz) { const s = entry?.deepWaters; return s?.floor ? sampleMeshLocalY(s.floor, lx, lz) : null; },

    /** @param {object} entry
     * @param {number} lx
     * @param {number} lz
     * @param {number} baseY
     * @returns {?{oceanY: number, seafloorY: number, depth: number, entry: object}} */
    waterColumn(entry, lx, lz, baseY = 0) {
      const seafloorY = this.swimmableSeafloorY(entry, lx, lz, baseY);
      if (seafloorY == null) return null;
      const oceanY = baseY + DW_OCEAN_LOCAL_Y;
      const depth = oceanY - seafloorY;
      return depth > 0 ? { oceanY, seafloorY, depth, entry } : null;
    },

    swimmableSeafloorY(entry, lx, lz, baseY = 0) {
      const s = entry?.deepWaters;
      const tile = this.tileOf(entry);
      if (!s || !tile || !tile.isOceanConnected || !tile.hasDistanceField) return null;
      const fx = lx / TILE_WORLD_SIZE, fz = lz / TILE_WORLD_SIZE;
      if (fx < 0 || fx > 1 || fz < 0 || fz > 1) return null;
      if (!isLocalPointWater({ samples: entry.samples, tilemap: entry.tilemap }, fx, fz)) return null;
      if (!tile.isCarvedWaterLocal(lx, lz)) return null;
      if (s.floor) {
        const y = sampleMeshLocalY(s.floor, lx, lz);
        return y == null ? null : baseY + y;
      }
      const [nx, nz] = tile.getNoiseWorldCoords(lx, lz);
      return baseY + DW_OCEAN_LOCAL_Y - sampleDepthMeters(nx, nz, tile.getBlendedClimateBaseDepth(lx, lz), tile.getDistanceToEdgeMeters(lx, lz), geometry.waterDepth);
    },

    rawWaterColumn(entry, lx, lz, baseY = 0) {
      const s = entry?.deepWaters;
      const tile = this.tileOf(entry);
      if (!s || !tile || !tile.isOceanConnected || !tile.hasDistanceField) return null;
      const fx = lx / TILE_WORLD_SIZE, fz = lz / TILE_WORLD_SIZE;
      if (fx < 0 || fx > 1 || fz < 0 || fz > 1) return null;
      if (!isLocalPointWater({ samples: entry.samples, tilemap: entry.tilemap }, fx, fz)) return null;
      if (!tile.isCarvedWaterLocal(lx, lz)) return null;
      const oceanY = baseY + DW_OCEAN_LOCAL_Y;
      const [nx, nz] = tile.getNoiseWorldCoords(lx, lz);
      const seafloorY = baseY + DW_OCEAN_LOCAL_Y - sampleDepthMeters(nx, nz, tile.getBlendedClimateBaseDepth(lx, lz), tile.getDistanceToEdgeMeters(lx, lz), geometry.waterDepth);
      const mesh = s.floor ? sampleMeshLocalY(s.floor, lx, lz) : null;
      return { oceanY, seafloorY, renderedSeafloorY: mesh != null ? baseY + mesh : seafloorY, depth: oceanY - seafloorY, entry };
    },

    get wallBuckets() { return wallBuckets; },

    hidden(entry) { return !!entry?.deepWaters?.hide; },

    tileOf(entry) {
      const s = entry?.deepWaters;
      if (!s || !bake) return null;
      if (!s._tile) {
        s._tile = new DeepWaterTileData({
          mapPixelX: entry.px, mapPixelY: entry.py, mapData: { samples: entry.samples, tilemap: entry.tilemap },
          climateIndex: climateAt(entry.px, entry.py), climateAt: climateIn(entry.px, entry.py), bake,
        });
      }
      return s._tile;
    },

    oceanLocalY: DW_OCEAN_LOCAL_Y,

    dispose() {
      disposed = true;
      deferred.clear();
      for (const e of built.values()) release(e);
      dw.dispose();
    },
  };
}

const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
