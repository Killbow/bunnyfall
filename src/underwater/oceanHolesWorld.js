import { centreFromFeet } from '../characters/enemyAnchor.js';
import { PLAYER_TARGET } from '../characters/enemyTargets.js';
import { playerEntity } from '../characters/playerEntity.js';
import { getWorldClimateSettings } from '../formats/mapsFile.js';
import { latchModLoaded } from '../mods/modSettings.js';
import { onFloatingFrame } from '../player/collider.js';
import { DeepWatersRenderer } from '../render/deepWatersRender.js';
import { OceanHolesRenderer } from '../render/oceanHolesRender.js';
import {
  decodePng, hasTextureReplacement, preloadTextureRecord, textureReplacementEnabled,
} from '../render/textureReplacement.js';
import { warmPrograms } from '../render/warmPrograms.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { INTERIOR_SEASON } from '../world/climateSwaps.js';
import { TILE_WORLD_SIZE_F32 } from '../world/deepWaterFloor.js';
import {
  canRunHeavyRuntimeWork, canRunLightRuntimeWork, canMutateTerrainData as dwCanMutateTerrainData, onTransientReset,
  setPostTransitionRefresh,
} from '../world/deepWaterRuntime.js';
import { isMainStoryDungeon } from '../world/dungeonTextures.js';
import { ETHER_REGION } from '../world/etherPlaces.js';
import { slicedEtherRects } from '../world/etherWatersBake.js';
import { OCEAN_HOLES_VENDOR, placementFraction } from '../world/oceanHoles.js';
import { createMiasma, miasmaReach } from '../world/oceanHolesMiasma.js';
import { billboardSize, classicBillboardSize } from '../world/rmbFlats.js';
import { locationRectReader } from '../world/terrainTiles.js';
import { clearEdgeBlackPixels } from '../world/underwaterDecorations.js';
import { alignFloorEnemyY, enemyRoster, mustSpawnOnFloor } from '../world/underwaterEnemies.js';
import { createDecorTextureSource, createUnderwaterDecorations } from './deepWatersDecor.js';
import { createEnemySpawner, ENEMY_ATTEMPTS_PER_PIXEL_PER_TICK } from './deepWatersEncounters.js';
import { createDeepWatersFish, createFishPictures } from './deepWatersFish.js';
import {
  createFishItem, fishPictureUrl, installDeepWatersFishIcons, normalizeFishItems,
} from './deepWatersFishItems.js';
import {
  createDeepWatersHost, DEEP_SHARE_RADIUS, DEEP_WATERS_VENDOR, deepWatersDecorationSettings,
  deepWatersEnemySettingsNear, deepWatersFishSettings, deepWatersOn,
} from './deepWatersHost.js';
import { createOceanHolesAbyss } from './oceanHolesAbyss.js';
import { createOceanHoles, oceanHolesOn } from './oceanHolesHost.js';
import { ohLootUpgrades } from './ohLootHost.js';

let _ohLootOff = null;

/** @param {any} shared */
export function createOceanHolesWorld(shared) {
  const {
    _etherTemplates, blocks, built, collider, etherSea, getTexture, locationIndex, maps, ohTeleportToWorld,
    renderer, woodsBytes,
  } = shared;
  const dwRender = deepWatersOn() ? new DeepWatersRenderer(renderer) : null;
  latchModLoaded(DEEP_WATERS_VENDOR, !!dwRender);
  if (dwRender) renderer.prepareTerrainClip();
  if (dwRender) void warmPrograms(dwRender.warmSteps());
  shared._dwOverlayUp = () => false;
  const deepWaters = dwRender ? createDeepWatersHost({
    woods: shared.woods, woodsBytes,
    locations: [...locationIndex].map(([k, loc]) => { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1), loc]; }),
    maps, blocks, built,
    climateAt: (x, y) => maps.getClimateIndex(x, y),
    currentPixel: () => shared.state.current,
    collider, pixelTranslation: (px, py, o) => shared.state.pixelTranslation(px, py, o), floatingFrame: () => shared.state,
    gpu: { create: (entry, result) => shared.dwCreate(entry, result), destroy: (h) => dwRender.destroy(h), setTilemap: shared.dwSetTilemap, updateFloor: (h, f) => dwRender.updateFloor(h, f) },
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, shared.dwPlaying()),
    onFloorRefreshed: (e) => dwDecor?.onFloorRefreshed(e),
    onSeafloorBuilt: (e) => shared.oceanHoles?.seafloorBuilt(e),
    canMutateTerrainData: () => dwCanMutateTerrainData(performance.now() / 1000, shared.dwPlaying()),
    ether: etherSea ? slicedEtherRects(_etherTemplates, locationRectReader(maps, blocks, { regionIndex: ETHER_REGION, locationIndex: -1000 })) : null,
  }) : null;
  shared.oceanHoles = null;
  shared.ohAbyss = null;
  const dwDecor = deepWaters ? createUnderwaterDecorations({
    terrainAt: (x, y) => built.get(`${x},${y}`) ?? null,
    currentPixel: () => shared.state.current,
    settings: () => deepWatersDecorationSettings(),
    canRunLight: () => canRunLightRuntimeWork(shared.dwPlaying()),
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, shared.dwPlaying()),
    promoteMs: () => deepWaters.promoteMs,
    floorOf: (e) => deepWaters.floorOf(e),
    textures: createDecorTextureSource({
      getTexture, scaledSize: classicBillboardSize, replacementSize: billboardSize,
      replacementsOn: textureReplacementEnabled, hasReplacement: (a, r, f) => hasTextureReplacement(a, r, f),
      loadReplacement: (a, r, f) => preloadTextureRecord(a, r, f), createTexture: (frames) => dwRender.createDecorationTexture(frames),
    }),
    gpu: { create: (e, groups) => dwRender.createDecorations(groups), destroy: (h) => dwRender.destroyDecorations(h) },
    worldPoint: (e, l) => { const t = shared.state.pixelTranslation(e.px, e.py, [0, 0, 0]); return [t[0] + l[0], t[1] + l[1], t[2] + l[2]]; },
    now: () => performance.now() / 1000,
  }) : null;
  if (dwDecor) {
    onTransientReset(() => dwDecor.reset());
    setPostTransitionRefresh(() => dwDecor.refreshPlayerArea());
  }
  const ohRender = deepWaters && oceanHolesOn(true) ? new OceanHolesRenderer(dwRender) : null;
  if (ohRender) void warmPrograms(ohRender.warmSteps());
  shared._ohTime = 0;
  shared.oceanHoles = ohRender ? createOceanHoles({
    deepWaters, decor: dwDecor, built,
    pixelTranslation: (px, py) => shared.state.pixelTranslation(px, py, [0, 0, 0]),
    hasLocation: (e) => locationIndex.has(`${e.px},${e.py}`),
    worldClimateOf: (e) => maps.getClimateIndex(e.px, e.py),
    pits: { create: (e, pit) => ohCreatePit(e, pit), destroy: (h) => ohDestroyPit(h) },
    onEnterPit: (x, y) => { shared.ohAbyss?.tryEnterPit(x, y); },
    now: () => shared._ohTime,
    inside: () => (shared.modes?.mode ?? 'exterior') !== 'exterior',
  }) : null;
  
  const _ohDungeons = new WeakMap();
  shared._ohGpsName = null;
  shared.ohAbyss = shared.oceanHoles ? createOceanHolesAbyss({
    settings: () => shared.oceanHoles.settings,
    maps: { get regionCount() { return maps.regionCount; }, locationCount: (r) => maps.getRegion(r)?.locationCount ?? 0, location: (r, i) => maps.getLocation(r, i) },
    siteLinks: (siteType, mapId) => shared.questBridge?.machine?.getSiteLinks(siteType, mapId) ?? [],
    isMainStoryDungeon,
    gps: {
      worldX: () => shared.ohGpsWorld().x, worldZ: () => shared.ohGpsWorld().z,
      currentMapPixel: () => shared.playerTravelPixel(),
      currentLocation: () => { const p = shared.playerTravelPixel(); return locationIndex.get(`${p.x},${p.y}`) ?? null; },
    },
    teleportToWorld: ohTeleportToWorld,
    renameGps: (name, mapId) => { const p = shared.playerTravelPixel(); shared._ohGpsName = name ? { key: `${p.x},${p.y}`, name, mapId } : null; },
    player: {
      isInside: () => (shared.modes?.mode ?? 'exterior') !== 'exterior',
      isInsideDungeon: () => shared.modes?.mode === 'dungeon',
      isSwimming: () => !!shared.player.isPlayerSwimming,
      anchor: () => { const a = playerEntity.anchorPosition; return a ? { insideDungeon: !!a.insideDungeon, worldPosX: a.nativeX, worldPosZ: a.nativeZ, position: a.local ?? [0, 0, 0] } : null; },
      teleportedIntoDungeon: () => !!playerEntity.playerTeleportedIntoDungeon,
      isRespawning: () => shared._respawning || shared._recalling,
      loadInProgress: () => shared._loading,
      placeFeet: ([x, y, z]) => { shared.player.spawn(x, y, z); shared.playerSpawned = true; shared.cam.pos = shared.player.eyeAt(); },
      placeCentreY: (y) => { shared.player.spawn(shared.player.pos[0], y - shared.player.height / 2, shared.player.pos[2]); shared.cam.pos = shared.player.eyeAt(); },
      clearFallingDamage: () => { shared.player.falling = false; shared.player.fallStart = shared.player.pos[1]; },
    },
    modes: {
      enterAbyss: (clone) => {
        const ci = maps.getClimateIndex(shared.state.current.x, shared.state.current.y);
        return shared.modes?.enterAbyss?.(clone, { climateBase: getWorldClimateSettings(ci).climateType, season: INTERIOR_SEASON }) ?? false;
      },
      dungeon: () => shared.ohDungeonOf(shared.modes?.dungeonCtx) ?? shared.ohLayingOutOf(shared.modes?.layingOutLocation),
    },
    pitEntrance: (x, y) => { const e = built.get(`${x},${y}`); return e ? shared.oceanHoles.entranceOf(e) : null; },
    oceanSurfaceY: (x, y) => (built.has(`${x},${y}`) ? shared.state.pixelTranslation(x, y, [0, 0, 0])[1] + deepWaters.oceanLocalY : null),
    pitPlacement: (x, y) => {
      const t = shared.state.pixelTranslation(x, y, [0, 0, 0]);
      return { x: Math.fround(t[0] + Math.fround(placementFraction(x, y, 88) * TILE_WORLD_SIZE_F32)), z: Math.fround(t[2] + Math.fround(placementFraction(x, y, 90) * TILE_WORLD_SIZE_F32)) };
    },
    terrainReady: () => { const p = shared.playerTravelPixel(); return built.has(`${p.x},${p.y}`); },
    hud: (text, seconds) => shared.townTalk.say(text, seconds),
    roster: () => enemyRoster(),
    nowSeconds: () => shared._ohTime,
  }) : null;
  if (shared.ohAbyss) registerModSaveData(OCEAN_HOLES_VENDOR, shared.ohAbyss);
  _ohLootOff?.();
  _ohLootOff = null;
  if (shared.ohAbyss) _ohLootOff = ohLootUpgrades(shared.ohAbyss, () => playerEntity);
  function ohCreatePit(entry, pit) {
    const h = { entry, pit, miasma: createMiasma({ count: pit.miasma.count, height: pit.miasma.height, radius: pit.miasma.radius }), bucket: `${entry.px},${entry.py}:oceanhole` };
    const [sx, sy, sz] = pit.entrance.size;
    const x = pit.marker.localX, y = pit.entrance.y, z = pit.marker.localZ;
    const bx = sx / 2, by = sy / 2, bz = sz / 2;
    const pos = [x - bx, y - by, z - bz, x + bx, y - by, z - bz, x + bx, y + by, z - bz, x - bx, y + by, z - bz,
      x - bx, y - by, z + bz, x + bx, y - by, z + bz, x + bx, y + by, z + bz, x - bx, y + by, z + bz];
    const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
    const o = [0, 0, 0];
    collider.addMesh(h.bucket, pos, idx, _ohIdentity, onFloatingFrame(shared.state, () => shared.state.pixelTranslation(entry.px, entry.py, o)));
    const b = entry._box, reach = miasmaReach(pit.miasma), c = [x, pit.miasma.y, z];
    if (b) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], c[i] + reach[i]); b[3 + i] = Math.max(b[3 + i], c[i] + reach[3 + i]); }
    return h;
  }
  function ohDestroyPit(h) { if (h?.bucket) collider.removeBucket(h.bucket); h.bucket = null; }
  const _ohIdentity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const dwFishPictures = deepWaters ? createFishPictures({
    fetchBytes: async (name) => { const res = await fetch(fishPictureUrl(name)); if (!res.ok) throw new Error(`${name}: ${res.status}`); return new Uint8Array(await res.arrayBuffer()); },
    decode: decodePng, clean: clearEdgeBlackPixels, createTexture: (frames) => dwRender.createDecorationTexture(frames),
  }) : null;
  let _dwFishInventoryAt = 0;
  const dwEnemies = deepWaters ? createEnemySpawner({
    settings: () => deepWatersEnemySettingsNear(shared.exteriorFoes.deepPuppetsNear(shared.player.feetAt(), DEEP_SHARE_RADIUS)),
    pixelOrigin: (e) => shared.state.pixelTranslation(e.px, e.py, [0, 0, 0]),
    spawnEnemy: (req, failed) => dwStandFoe(req, failed),
  }) : null;
  function dwStandFoe({ pos, type, team = null }, failed = () => {}) {
    const o = { foe: null, gone: false };
    const drop = () => { o.gone = true; if (o.foe) shared.exteriorFoes.removeFoe(o.foe); };
    const floor = mustSpawnOnFloor(type);
    shared.exteriorFoes.spawnFoe(type, pos, { yaw: 0, loose: true, transient: true, managed: true, team, transformY: (h) => (floor ? alignFloorEnemyY(pos[1], h) : pos[1]) }).then((f) => {
      if (!f) { o.gone = true; failed(); return; }
      if (o.gone) { shared.exteriorFoes.removeFoe(f); return; }
      o.foe = f;
      f.ai.makeEnemyHostileToAttacker?.(PLAYER_TARGET, shared.walkMode ? [...shared.player.pos] : null);
    }, () => { o.gone = true; failed(); });
    return {
      destroyed: () => o.gone || !!o.foe?.dead,
      position: () => (o.foe ? centreFromFeet(o.foe.ai.feet, o.foe.idleH) : pos),
      destroy: drop,
      hide: drop,
    };
  }
  const dwFish = deepWaters ? createDeepWatersFish({
    settings: deepWatersFishSettings,
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, shared.dwPlaying()),
    exteriorWaterContext: () => shared.dwPlaying() && !shared._dwFishInside,
    playerPosition: () => (shared.dwPlaying() ? shared.dwPlayerObjectPosition() : null),
    loadedPixels: () => built.values(),
    isWaterPixel: (e) => { const t = deepWaters.tileOf(e); return !!t && t.isOceanConnected && t.hasDistanceField; },
    pixelOrigin: (e) => shared.state.pixelTranslation(e.px, e.py, [0, 0, 0]),
    keyOf: (e) => `${e.px},${e.py}`,
    climateIndexOf: (e) => e.deepWaters?.biomeClimateIndex ?? 0,
    pictures: dwFishPictures,
    makeItem: createFishItem,
    enemies: dwEnemies ? { spawner: dwEnemies, canPopulate: dwEnemies.canPopulate, get attempts() { return shared._standsTheDeep() ? ENEMY_ATTEMPTS_PER_PIXEL_PER_TICK : 0; } } : null,
    updateInventoryState: () => {
      if (shared._dwFishTime < _dwFishInventoryAt) return;
      _dwFishInventoryAt = shared._dwFishTime + 2;
      normalizeFishItems(playerEntity.items ?? []);
      normalizeFishItems(playerEntity.wagonItems ?? []);
    },
  }) : null;
  if (dwFish) {
    dwFishPictures.start();
    installDeepWatersFishIcons();
    onTransientReset(() => dwFish.reset());
  }
  shared._dwFishTime = 0; shared._dwFishFrameCount = 0; shared._dwFishInside = false;
  const _dwRubble = new Map();
  const _dwRubbleCarry = new Map();
  const _groundBefore = new Map();
  function dwFreeRubble(r) {
    if (r.gone) return;
    r.gone = true;
    if (r.h) { dwDecor.destroyBatch(r.h); r.h = null; }
    const list = _dwRubble.get(r.entry);
    const i = list ? list.indexOf(r) : -1;
    if (i >= 0) list.splice(i, 1);
    if (list && !list.length) _dwRubble.delete(r.entry);
  }
  return {
    _dwRubble, _dwRubbleCarry, _groundBefore, _ohDungeons, deepWaters, dwDecor, dwEnemies, dwFish, dwFishPictures,
    dwFreeRubble, dwRender, dwStandFoe, ohRender,
  };
}
