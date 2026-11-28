// The one snow runtime the exterior hosts build (worldWeather.js, exterior.js): law, controller, GPU surface, save
// record, and console command. Indoors and underground the host still calls `frame`, with `inside: true`.

import { modSettingsGeneration, modSetting } from '../mods/modSettings.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { registerCommand, gateConsoleCommand } from '../ui/consoleCommands.js';
import { pageParam } from '../platform/pageQuery.js';
import { SnowCoverage, BasicRoadsTerrain, roadCorners, snowfallSettings, winterArchiveOf, markAuthoredBlock, locationRect, isVanillaLocation, SNOWFALL_VENDOR, SNOW_MASK_ARCHIVES } from './snowfall.js';
import { SnowfallRuntime } from './snowfallRuntime.js';
import { SnowfallSurface } from '../render/snowfallSurface.js';
import { getWorldClimateSettings, worldCoordToMapPixel } from '../formats/mapsFile.js';
import { getLocationTerrainTileOrigin } from '../world/terrainTiles.js';
import { weatherFlags } from '../world/weather.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { winterGroundSnowless, dfmodGeneration } from '../mods/dfmodTextures.js';

export const SNOWFALL_COMMAND = Object.freeze({ name: 'snow_status', description: 'Print Dynamic Snow stamping and mask state.', usage: 'snow_status' });
export const snowfallOn = (search) => modSetting(SNOWFALL_VENDOR, 'Enabled') === true && pageParam('snowfall', search) !== 'off';
export const newSnowfallSaveData = () => ({ FormatVersion: 1, CellCount: 0, PackedCells: '', SnowpackFormatVersion: 0, SettlementDepth: 0, WildernessDepth: 0, PhaseProgressSeconds: 0, PhaseWasSnowing: false });

const artUrl = (name) => new URL(`art/snowfall/${name}`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;
async function defaultMasks() {
  return Promise.all(SNOW_MASK_ARCHIVES.map(async (a) => {
    const r = await fetch(artUrl(`snow_surface_masks_${a}.bytes`));
    if (!r.ok) throw new Error(`snow_surface_masks_${a}.bytes: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  }));
}
async function defaultAlbedo() {
  const r = await fetch(artUrl('snow_albedo.png'));
  if (!r.ok) throw new Error(`snow_albedo.png: ${r.status}`);
  return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/**
 * @typedef {object} SnowGround
 * @property {(x: number, z: number) => any} pixelAt
 * @property {(ring: number) => any[]} pixelsNear
 * @property {(x: number, y: number) => any} pixelOn
 * @property {(p: any, out: number[]) => number[]} translation
 * @property {(p: any, lx: number, lz: number) => number} height
 * @property {(p: any, lx: number, lz: number, out: number[]) => number[]} normal
 * @property {(p: any) => Uint8Array} tileMap
 * @property {(p: any) => number} climate
 * @property {(p: any) => { x: number, y: number }} mapPixel
 * @property {(p: any) => any} [stamp]
 * @property {(p: any, lx: number, lz: number) => boolean} [bare]
 * @property {(p: any) => ({ roads: number, roadCorners: number, paths: number, pathCorners: number, authored: ArrayLike<boolean>, rect: any }|null)} [roads]
 * @property {(x: number, z: number) => number[]} toGlobal
 * @property {(minX: number, minZ: number, maxX: number, maxZ: number) => any[]} settlements
 * @property {number} [size]
 * @property {number} [terrainDistance]
 */

let standing = null;

export function createSnowfallHost({ gl = null, renderer = null, enhanced = false, ground = null, loadMasks = defaultMasks, loadAlbedo = defaultAlbedo } = {}) {
  standing?.dispose();
  let gen = -1, settings = snowfallSettings();
  let runtime = null, surface = null, pending = null, failed = false, asked = false, disposed = false;
  let wasInside = null, lastFrame = null, gameSecondsNow = 0, frameNo = 0, nextPrune = 0;
  let roadStatus = 'not sampled';
  let climateNow = -1, desertNow = false, doorNow = -1;
  let broken = false;
  let completePending = false;
  const promotions = [];
  const tiles = new WeakMap();
  const byPixel = new Map();
  const bodies = new Map();
  let lying = new Set();
  const size = ground?.size ?? 819.2;

  function readSettings() {
    const g = modSettingsGeneration();
    if (g !== gen) { gen = g; settings = snowfallSettings(); runtime?.applySettings(settings); }
    return settings;
  }

  function terrainOf(p) {
    if (!p) return null;
    const had = tiles.get(p);
    if (had && had.seen === frameNo) return had;
    const stamp = ground.stamp?.(p) ?? 0;
    if (had && had.stamp === stamp) { had.seen = frameNo; return had; }
    const px = ground.mapPixel(p);
    let roadsMade = false, roads = null;
    const cs = getWorldClimateSettings(ground.climate(p));
    const winterArchive = winterArchiveOf(cs);
    // A snowless winter set and a desert ground count as bare, so no snow lies on them.
    const snowless = cs?.climateType === 0 || winterGroundSnowless(winterArchive);
    const t = {
      mapX: px.x, mapY: px.y, size, stamp, seen: frameNo, replaced: false,
      tileMap: ground.tileMap(p),
      winterArchive,
      origin: (out) => ground.translation(p, out),
      height: (lx, lz) => ground.height(p, lx, lz),
      normal: (lx, lz, out) => ground.normal(p, lx, lz, out),
      bare: snowless ? () => true : ground.bare ? (lx, lz) => ground.bare(p, lx, lz) : undefined,
      get roads() {
        if (!roadsMade) {
          roadsMade = true;
          try {
            const net = ground.roads?.(p) ?? null;
            if (!net) roadStatus = 'absent/disabled';
            else if (t.tileMap?.length === 16384) { roads = new BasicRoadsTerrain(t.mapX, t.mapY, t.tileMap, net.authored, net, net.rect ?? { xMin: 0, xMax: 0, yMin: 0, yMax: 0 }); roadStatus = 'ready'; }
            else roadStatus = 'promoted terrain unavailable';
          } catch (e) { roads = null; roadStatus = `classification unavailable: ${e?.message ?? e}`; }
        }
        return roads;
      },
    };
    tiles.set(p, t);
    const key = `${t.mapX},${t.mapY}`;
    const was = had ?? byPixel.get(key) ?? null;
    byPixel.set(key, t);
    // Promotion events never come from the runtime's own frame, so one found while a build asks for a tile is heard
    // when that frame is done (flushPromotions). The old tile reaches the runtime through `promotions` alone.
    if (was && was !== t) { t.replaced = true; if (runtime) promotions.push(t, was); }
    return t;
  }
  function flushPromotions(now) {
    for (let i = 0; i < promotions.length; i += 2) runtime?.terrainPromoted(promotions[i], now, promotions[i + 1]);
    promotions.length = 0;
  }
  const world = ground && {
    terrainAt: (x, z) => terrainOf(ground.pixelAt(x, z)),
    terrainsNear: (ring) => ground.pixelsNear(ring).map(terrainOf).filter(Boolean),
    terrainsIn: (minX, minZ, maxX, maxZ) => {
      const b = snowPixelBox(minX, minZ, maxX, maxZ), out = [];
      for (let y = b.y0; y <= b.y1; y++) {
        for (let x = b.x0; x <= b.x1; x++) { const t = terrainOf(ground.pixelOn?.(x, y) ?? null); if (t && t.mapX === x && t.mapY === y) out.push(t); }
      }
      return out;
    },
    toGlobal: (x, z) => ground.toGlobal(x, z),
    settlements: (a, b, c, d) => ground.settlements(a, b, c, d),
    footprints: () => [],
    get terrainDistance() { return ground.terrainDistance ?? 3; },
  };

  function bodiesOf(list) {
    lying = new Set();
    for (const c of list ?? []) {
      lying.add(c.key);
      if (bodies.has(c.key)) continue;
      const [gx, gz] = world.toGlobal(c.pos[0], c.pos[2]);
      const key = c.key;
      const h = { id: key, x: gx, z: gz, alive: () => lying.has(key) };
      bodies.set(key, h);
      runtime.enemyDied(h);
    }
    for (const k of bodies.keys()) if (!lying.has(k)) bodies.delete(k);
  }

  let snowReady = null, albedoIn = null;
  function makeSurface() {
    snowReady = null;
    try {
      renderer.prepareTerrainSnow?.();
      surface = new SnowfallSurface(gl, renderer);
      if (albedoIn) surface.setAlbedo(albedoIn);
    } catch (e) { surface?.dispose(); surface = null; console.warn('[snowfall] the snow surface would not build - the snow is kept, never drawn:', e?.message ?? e); }
  }

  function start() {
    if (asked || !enhanced || !world) return;
    asked = true;
    Promise.all([Promise.resolve().then(() => loadMasks()), gl ? Promise.resolve().then(() => loadAlbedo()) : null])
      .then(([masks, albedo]) => {
        if (disposed) return;
        runtime = new SnowfallRuntime({ world, coverage: new SnowCoverage(masks), settings: readSettings() });
        if (gl && renderer) {
          albedoIn = albedo;
          snowReady = renderer.startTerrainSnow?.() ?? (() => true);
          if (snowReady()) makeSurface();
        }
        if (pending) { runtime.restoreSaveData(pending, 0); pending = null; }
        completePending = true;
      })
      .catch((e) => { failed = true; console.warn('[snowfall] the surface masks would not load - the snow stands nowhere:', e?.message ?? e); });
  }

  registerModSaveData(SNOWFALL_VENDOR, {
    newSaveData: newSnowfallSaveData,
    getSaveData: () => (runtime ? runtime.writeSaveData(newSnowfallSaveData()) : (pending ?? newSnowfallSaveData())),
    restoreSaveData: (data) => {
      const d = data ?? newSnowfallSaveData();
      if (!runtime) { pending = d; return; }
      runtime.beginSession();
      if (!runtime.restoreSaveData(d, 0)) console.warn('[Dynamic Snow] ignored malformed or unsupported persistent track data.');
      completePending = true;
    },
    newGame: () => { pending = null; if (runtime) { runtime.beginSession(); completePending = true; } },
  });
  registerCommand(SNOWFALL_COMMAND.name, SNOWFALL_COMMAND.description, SNOWFALL_COMMAND.usage, () => (runtime
    ? runtime.status(lastFrame, { climate: lastFrame ? climateNow : null, ambient: renderer?.ambientLight ?? null, surface: !!surface, uploads: surface?.localUploads ?? 0, roads: roadStatus })
    : 'Dynamic Snow controller is not initialized.'));
  gateConsoleCommand(SNOWFALL_COMMAND.name, () => enhanced && snowfallOn());

  function tick(f) {
    frameNo++;
    const s = readSettings();
    const inside = !!f.inside;
    if (wasInside !== null && inside !== wasInside) runtime.worldReset();
    wasInside = inside;
    const ci = f.climate ?? 0;
    if (ci !== climateNow || dfmodGeneration() !== doorNow) {
      climateNow = ci; doorNow = dfmodGeneration();
      const cs = getWorldClimateSettings(ci);
      desertNow = cs?.climateType === 0 || winterGroundSnowless(winterArchiveOf(cs));
    }
    const enabled = s.enabled && snowfallOn();
    bodiesOf(typeof f.corpses === 'function' ? f.corpses() : f.corpses);
    const npcs = f.npcs;
    // Under the overworld no snow is drawn, so the controller gets no player. The snowpack and refill still follow
    // the event clock, and the GPU share waits for the first frame that draws.
    const overworld = !!f.overworld;
    const frame = {
      now: f.now, inside, enabled, player: enabled && !overworld ? f.player ?? null : null,
      rawPlayer: f.player ?? null,
      winter: !!f.winter, desert: desertNow, snowing: weatherFlags(f.weather).snowing, gameSeconds: gameSecondsNow,
      get npcs() { return (typeof npcs === 'function' ? npcs() : npcs) ?? []; },
      get corpses() { return [...bodies.values()]; },
    };
    lastFrame = frame;
    if (completePending) { completePending = false; runtime.completeSession(gameSecondsNow, frame.snowing, f.now); }
    runtime.frame(frame);
    flushPromotions(f.now);
    // The GPU share runs outdoors only; indoors and under the overworld the uploads wait, and changes stay marked.
    if (!inside && !overworld) surface?.sync(runtime, f.now);
    if (f.now >= nextPrune) {
      nextPrune = f.now + 5;
      const near = new Set(world.terrainsNear(Math.max(4, (world.terrainDistance ?? 3) + 1)).map((t) => `${t.mapX},${t.mapY}`));
      for (const k of byPixel.keys()) if (!near.has(k)) byPixel.delete(k);
      flushPromotions(f.now);
    }
  }

  const host = {
    get runtime() { return runtime; },
    get surface() { return surface; },
    get failed() { return failed; },
    frame(f) {
      if (!enhanced || !world || disposed || broken) return;
      gameSecondsNow = Math.floor(f.seconds ?? 0);
      start();
      if (!runtime) return;
      if (snowReady?.()) makeSurface();
      try { tick(f); } catch (e) {
        broken = true; surface?.dispose(); surface = null;
        console.warn('[snowfall] a snow frame threw - the snow stops here, its save kept:', e?.stack ?? e);
      }
    },
    promoted(p) {
      if (!runtime || !p || broken) return;
      const fresh = !tiles.has(p);
      const t = terrainOf(p);
      if (t && fresh && !t.replaced) runtime.terrainPromoted(t, lastFrame?.now ?? 0, null);
      flushPromotions(lastFrame?.now ?? 0);
    },
    enemyDied(corpse) { runtime?.enemyDied(corpse); },
    draw(outside = null) {
      if (!surface || !runtime || broken) return false;
      try { return surface.draw(runtime, outside); } catch (e) {
        console.warn('[snowfall] the snow would not draw - its surface is let go:', e?.message ?? e);
        surface.dispose(); surface = null;
        return false;
      }
    },
    offsetOrigin(offset) { runtime?.offsetOrigin(offset); },
    worldReset() { runtime?.worldReset(); },
    dispose() { disposed = true; surface?.dispose(); surface = null; if (standing === host) standing = null; },
  };
  standing = host;
  return host;
}

export function snowfallNetwork(net, x, y) {
  if (!net) return null;
  const at = (a, px) => (px >= 0 && px < 1000 && y >= 0 && y < 500 ? a[px + y * 1000] : 0);
  return {
    roads: at(net.roads, x), paths: at(net.tracks, x),
    roadCorners: roadCorners(at(net.roads, x - 1), at(net.roads, x + 1)),
    pathCorners: roadCorners(at(net.tracks, x - 1), at(net.tracks, x + 1)),
  };
}

export function authoredTiles(location, mapsFile, blocksFile, authored = new Uint8Array(16384)) {
  const o = getLocationTerrainTileOrigin(location);
  const { width, height } = location.exterior.exteriorData;
  for (let i = 0; i < height; i++) {
    for (let j = 0; j < width; j++) {
      const name = blocksFile.checkName(mapsFile.getRmbBlockName(location, j, i));
      const index = blocksFile.getBlockIndex(name);
      if (index === -1) throw new Error(`Authored block unavailable: ${name}`);
      markAuthoredBlock(authored, blocksFile.getBlock(index).rmbBlock.fldHeader.groundData.groundTiles, o.x + j * 16, o.y + i * 16);
    }
  }
  return authored;
}

export function settlementsIn(at, minX, minZ, maxX, maxZ) {
  const { x0, x1, y0, y1 } = snowPixelBox(minX, minZ, maxX, maxZ);
  const out = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const loc = at(x, y);
      const d = loc?.exterior?.exteriorData;
      if (loc && isVanillaLocation(loc.mapTableData?.locationType ?? Infinity) && d?.width && d?.height) out.push(locationRect(x, y, getLocationTerrainTileOrigin(loc), d.width, d.height));
    }
  }
  return out;
}

export function snowPixelBox(minX, minZ, maxX, maxZ) {
  const a = worldCoordToMapPixel(Math.trunc(minX * 40), Math.trunc(minZ * 40)), b = worldCoordToMapPixel(Math.trunc(maxX * 40), Math.trunc(maxZ * 40));
  return {
    x0: Math.max(0, Math.min(999, Math.min(a.x, b.x))), x1: Math.max(0, Math.min(999, Math.max(a.x, b.x))),
    y0: Math.max(0, Math.min(499, Math.min(a.y, b.y))), y1: Math.max(0, Math.min(499, Math.max(a.y, b.y))),
  };
}
