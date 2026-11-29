import {
  tryFindTemplate, cloneDungeon, buildDungeonName, buildGpsDungeonName, getAbyssMapId, getMidpointColor, getScaledSliderValue,
  abyssWaterLevel, isFlameEnemy, tryPickUnderwaterEnemy, isEligibleUnderwaterReplacement, enemyHash, enemyRow, isDungeonLightFixture,
  MINIMUM_AQUATIC_ENEMY_FRACTION, ABYSS_FOG_COLOR, ABYSS_AMBIENT_LIGHT, ABYSS_FOG_BLEND_AT_MIDPOINT, ABYSS_FOG_DENSITY_AT_MIDPOINT,
  ABYSS_MAGIC_LIGHT_SCALE, MAX_FLOOR_WAIT_FRAMES, PIT_RESTORE_GRACE_FRAMES, MOBILE_BEHAVIOUR,
} from '../world/oceanHoles.js';
import { worldCoordToMapPixel } from '../formats/mapsFile.js';
import { NO_WATER_LEVEL } from '../world/deepWaterSwim.js';
import { colorLerp } from '../world/mathf.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { SITE_TYPES } from '../systems/quest/place.js';

const f32 = Math.fround;
const BLACK = Object.freeze([0, 0, 0, 1]);

export function newAbyssSaveData() {
  return {
    Active: false, PitMapX: 0, PitMapY: 0, ReturnWorldX: 0, ReturnWorldZ: 0, HasReturnPitDepth: false, ReturnPitDepth: 0,
    TemplateRegionIndex: -1, TemplateLocationIndex: -1, TemplateMapX: -1, TemplateMapY: -1, DungeonName: '', RecallBinding: null,
  };
}
function bindingOf(data, anchor) {
  return {
    AnchorWorldX: anchor.worldPosX, AnchorWorldZ: anchor.worldPosZ, AnchorPosition: [...anchor.position],
    PitMapX: data.PitMapX, PitMapY: data.PitMapY, ReturnWorldX: data.ReturnWorldX, ReturnWorldZ: data.ReturnWorldZ,
    HasReturnPitDepth: data.HasReturnPitDepth, ReturnPitDepth: data.ReturnPitDepth,
    TemplateRegionIndex: data.TemplateRegionIndex, TemplateLocationIndex: data.TemplateLocationIndex,
    TemplateMapX: data.TemplateMapX, TemplateMapY: data.TemplateMapY, DungeonName: data.DungeonName,
  };
}
function restoredData(saved) {
  const d = newAbyssSaveData();
  if (!saved || typeof saved !== 'object') return d;
  for (const k of Object.keys(d)) if (k in saved) d[k] = saved[k];
  return d;
}

export function matchesRecallAnchor(binding, anchor) {
  if (!binding || !anchor || !anchor.insideDungeon || anchor.worldPosX !== binding.AnchorWorldX || anchor.worldPosZ !== binding.AnchorWorldZ) return false;
  const d = (i) => f32(f32(anchor.position[i]) - f32(binding.AnchorPosition[i]));
  const dx = d(0), dy = d(1), dz = d(2);
  return f32(f32(f32(dx * dx) + f32(dy * dy)) + f32(dz * dz)) < f32(0.01);
}

/**
 * @param {object} deps
 * @param {() => {dungeonVisualIntensity: number, dungeonVisualDarkness: number}} deps.settings
 * @param {object} deps.maps
 * @param {(siteType: number, mapId: number) => object[]} deps.siteLinks
 * @param {(mapId: number) => boolean} deps.isMainStoryDungeon
 * @param {object} deps.gps
 * @param {(worldX: number, worldZ: number) => Promise<boolean>} deps.teleportToWorld
 * @param {(name: ?string, mapId: ?number) => void} deps.renameGps
 * @param {object} deps.player
 * @param {object} deps.modes
 * @param {(mapX: number, mapY: number) => ?{position: number[], topY: number}} deps.pitEntrance
 * @param {(mapX: number, mapY: number) => ?number} deps.oceanSurfaceY
 * @param {(mapX: number, mapY: number) => ?{x: number, z: number}} deps.pitPlacement
 * @param {() => boolean} deps.terrainReady
 * @param {(text: string, seconds: number) => void} deps.hud
 * @param {() => number[]} deps.roster
 * @param {() => number} deps.nowSeconds
 */
export function createOceanHolesAbyss(deps) {
  const { settings, maps, siteLinks, isMainStoryDungeon, gps, teleportToWorld, renameGps, player, modes, pitEntrance, oceanSurfaceY,
    pitPlacement, terrainReady, hud, roster, nowSeconds, waitFrame = () => new Promise((r) => requestAnimationFrame(() => r())) } = deps;
  let data = newAbyssSaveData();
  let buildingAbyss = false;
  let entryPending = false;
  let transitioning = false;
  let nextNameRefresh = 0;
  const underwaterEnemyTypes = () => roster() ?? [];
  const siteLinkCount = (mapId) => (siteLinks(SITE_TYPES.Dungeon, mapId) ?? []).length;

  const abyssMapId = () => getAbyssMapId(data.PitMapX, data.PitMapY);
  const gpsName = () => buildGpsDungeonName(data.DungeonName, data.PitMapX, data.PitMapY);

  function isLoadedTemplateDungeon(regionIndex = data.TemplateRegionIndex, locationIndex = data.TemplateLocationIndex) {
    const d = modes.dungeon();
    if (!player.isInsideDungeon() || !d) return false;
    const loc = d.location();
    return loc.regionIndex === regionIndex && loc.locationIndex === locationIndex;
  }
  function isPlayerAtTemplateLocation() {
    if (data.TemplateMapX >= 0 && data.TemplateMapY >= 0) {
      const p = gps.currentMapPixel();
      return p.x === data.TemplateMapX && p.y === data.TemplateMapY;
    }
    const loc = gps.currentLocation();
    return !!loc && loc.regionIndex === data.TemplateRegionIndex && loc.locationIndex === data.TemplateLocationIndex;
  }
  function isBoundAbyssDungeon(d = isLoadedTemplateDungeon() ? modes.dungeon() : null) {
    if (!d || !isPlayerAtTemplateLocation()) return false;
    const loc = d.location();
    if (loc.regionIndex !== data.TemplateRegionIndex || loc.locationIndex !== data.TemplateLocationIndex) return false;
    return d.summaryName() === data.DungeonName && d.summaryId() === abyssMapId();
  }

  function clearAbyssState() {
    data.Active = false;
    buildingAbyss = false;
    entryPending = false;
    transitioning = false;
    modes.dungeon()?.setBlockWaterLevel?.(NO_WATER_LEVEL);
    renameGps(null, null);
  }

  function captureCurrentRecallBinding(anchor = null) {
    const d = modes.dungeon();
    if (!data.Active || !d || !isBoundAbyssDungeon(d)) return;
    anchor ??= player.anchor();
    if (anchor && anchor.insideDungeon && anchor.worldPosX === gps.worldX() && anchor.worldPosZ === gps.worldZ() && !matchesRecallAnchor(data.RecallBinding, anchor)) {
      data.RecallBinding = bindingOf(data, anchor);
    }
  }
  function refreshRecallBinding() {
    const anchor = player.anchor();
    if (data.Active) captureCurrentRecallBinding(anchor);
    else if (data.RecallBinding && !matchesRecallAnchor(data.RecallBinding, anchor)) data.RecallBinding = null;
  }
  function applyRecallBinding(b) {
    Object.assign(data, {
      PitMapX: b.PitMapX, PitMapY: b.PitMapY, ReturnWorldX: b.ReturnWorldX, ReturnWorldZ: b.ReturnWorldZ,
      HasReturnPitDepth: b.HasReturnPitDepth, ReturnPitDepth: b.ReturnPitDepth, TemplateRegionIndex: b.TemplateRegionIndex,
      TemplateLocationIndex: b.TemplateLocationIndex, TemplateMapX: b.TemplateMapX, TemplateMapY: b.TemplateMapY, DungeonName: b.DungeonName,
    });
    data.RecallBinding = null;
  }
  function reactivateRecalledAbyss() {
    const b = data.RecallBinding;
    const d = modes.dungeon();
    if (!data.Active && d && player.teleportedIntoDungeon() && b && isLoadedTemplateDungeon(b.TemplateRegionIndex, b.TemplateLocationIndex)) {
      applyRecallBinding(b);
      data.Active = true;
      prepareAbyssDungeon(d, true);
    }
  }
  function isPendingAbyssRecall() {
    const b = data.RecallBinding;
    const d = modes.dungeon();
    if (!player.isRespawning() || player.loadInProgress()) return false;
    if (!matchesRecallAnchor(b, player.anchor()) || !d) return false;
    if (b.TemplateMapX >= 0 && b.TemplateMapY >= 0) {
      const p = gps.currentMapPixel();
      if (p.x !== b.TemplateMapX || p.y !== b.TemplateMapY) return false;
    }
    const loc = d.location();
    return loc.regionIndex === b.TemplateRegionIndex && loc.locationIndex === b.TemplateLocationIndex;
  }

  function waterizeDungeon(d) {
    const start = d?.startMarkerY?.();
    if (d == null || start == null) return;
    const level = abyssWaterLevel(start, d.maxMeshTopY(), d.originY());
    d.setAllBlockWaterLevels(level);
    if (modes.dungeon() === d) d.setBlockWaterLevel(level);
  }
  function renameDungeon(d, dungeonName) {
    if (!d || !dungeonName) return;
    d.rename(dungeonName, abyssMapId());
  }
  function renameGpsLocation(dungeonName) {
    if (!dungeonName) return;
    renameGps(dungeonName, abyssMapId());
  }

  function processAbyssEnemy(d, foe, allowReplacement, aquaticOnly = false) {
    if (!foe || !foe.entity || foe.dead) return;
    const type = foe.mobileType;
    if (isFlameEnemy(type)) { d.destroyFoe(foe); return; }
    if (!allowReplacement) return;
    const row = enemyRow(type);
    // The mod's own class range; a custom class such as 384-398 is treated as a monster.
    const flag = foe.isClass && type >= 128 && type <= 146;
    const flag2 = flag ? (row?.behaviour === MOBILE_BEHAVIOUR.General || row?.behaviour === MOBILE_BEHAVIOUR.Guard) : row?.behaviour === MOBILE_BEHAVIOUR.General;
    if (!foe.loadID || foe.questSpawn || !foe.demo || (!aquaticOnly && underwaterEnemyTypes().includes(type))
      || (aquaticOnly && row?.behaviour === MOBILE_BEHAVIOUR.Aquatic) || type === MOBILE_TYPES.DaedraSeducer || !flag2 || row?.noShadow || row?.glowColor) return;
    const num = enemyHash(data.PitMapX, data.PitMapY, foe.loadID);
    if (!aquaticOnly && !flag && num % 3 !== 0) return;
    const hash = aquaticOnly || flag ? num : Math.floor(num / 3);
    const pick = tryPickUnderwaterEnemy(hash, flag && !aquaticOnly, aquaticOnly, underwaterEnemyTypes());
    if (pick == null) return;
    d.replaceFoe(foe, pick, { wasHumanoid: flag });
  }
  function processAbyssEnemies(d, allowReplacement) {
    for (const foe of d.foes()) processAbyssEnemy(d, foe, allowReplacement);
    ensureAquaticEnemyQuota(d);
  }
  function ensureAquaticEnemyQuota(d) {
    if (!d) return;
    const alive = () => d.foes().filter((f) => f.entity && !f.dead && (f.entity.health ?? 0) > 0 && !isFlameEnemy(f.mobileType));
    let num = 0, num2 = 0;
    for (const f of alive()) { num++; if (enemyRow(f.mobileType)?.behaviour === MOBILE_BEHAVIOUR.Aquatic) num2++; }
    const num3 = Math.ceil(f32(num * MINIMUM_AQUATIC_ENEMY_FRACTION));
    for (let j = 0; j < 2 && num2 < num3; j++) {
      for (const f of d.foes()) {
        if (num2 >= num3) break;
        if (!f.entity || f.dead || (f.entity.health ?? 0) <= 0 || isFlameEnemy(f.mobileType) || enemyRow(f.mobileType)?.behaviour === MOBILE_BEHAVIOUR.Aquatic) continue;
        const wasHumanoid = !!f.abyssWasHumanoid;
        if ((j === 0 && wasHumanoid) || (j === 1 && !wasHumanoid)) continue;
        processAbyssEnemy(d, f, true, true);
        if (enemyRow(f.retypedTo ?? f.mobileType)?.behaviour === MOBILE_BEHAVIOUR.Aquatic) num2++;
      }
    }
  }

  function prepareAbyssDungeon(d, allowEnemyReplacement = false) {
    if (!d) return;
    waterizeDungeon(d);
    renameDungeon(d, data.DungeonName);
    renameGpsLocation(gpsName());
    d.removeQuestResources();
    d.removeLightFixtures(isDungeonLightFixture);
    processAbyssEnemies(d, allowEnemyReplacement);
    return d.settle?.();
  }

  async function tryEnterPit(mapPixelX, mapPixelY) {
    if (transitioning || entryPending || data.Active) return false;
    if (player.isInside() || !player.isSwimming()) return false;
    const found = tryFindTemplate(mapPixelX, mapPixelY, maps, siteLinkCount, isMainStoryDungeon);
    if (!found) { hud('The darkness below refuses to open.', 3); return false; }
    const { template, savePosition } = found;
    const dungeonName = buildDungeonName(mapPixelX, mapPixelY);
    const clone = cloneDungeon(template, dungeonName);
    const tp = worldCoordToMapPixel(savePosition.x, savePosition.y);
    const recallBinding = data.RecallBinding;
    let hasReturnPitDepth = false, num = 0;
    const at = pitEntrance(mapPixelX, mapPixelY);
    const sea = oceanSurfaceY(mapPixelX, mapPixelY);
    if (at && sea != null) {
      num = f32(sea - at.topY);
      hasReturnPitDepth = num > 0.5;
    }
    data = {
      Active: false, PitMapX: mapPixelX, PitMapY: mapPixelY, ReturnWorldX: gps.worldX(), ReturnWorldZ: gps.worldZ(),
      HasReturnPitDepth: hasReturnPitDepth, ReturnPitDepth: num,
      TemplateRegionIndex: template.regionIndex, TemplateLocationIndex: template.locationIndex, TemplateMapX: tp.x, TemplateMapY: tp.y,
      DungeonName: dungeonName, RecallBinding: recallBinding,
    };
    transitioning = true;
    entryPending = true;
    let moved = false;
    try { moved = await teleportToWorld(savePosition.x, savePosition.y); }
    catch (e) { console.warn('[ocean-holes] the descent\'s teleport failed - the swimmer stays at the pit:', e?.message ?? e); }
    if (!moved) { entryPending = false; transitioning = false; return false; }
    renameGpsLocation(gpsName());
    buildingAbyss = true;
    let entered = false;
    try {
      entered = await modes.enterAbyss(clone);
    } catch (e) {
      console.warn('[ocean-holes] the abyss\'s door threw - the swimmer goes back to the pit:', e?.message ?? e);
    } finally {
      buildingAbyss = false;
      if (!data.Active && !entryPending) transitioning = false;
    }
    // A door refusal that raised no failure event is answered as one, or the swimmer stays entering forever. A
    // respawn that took the door owns the move, so no teleport back races it.
    if (!entered && entryPending) {
      if (player.isRespawning()) { entryPending = false; buildingAbyss = false; transitioning = false; data.Active = false; renameGps(null, null); }
      else await transitionFailed();
    }
    return data.Active;
  }
  // The teleport waits a frame so it never starts inside the door machinery that raised the failure.
  async function transitionFailed() {
    entryPending = false;
    buildingAbyss = false;
    data.Active = false;
    renameGps(null, null);
    try {
      await waitFrame();
      await teleportToWorld(data.ReturnWorldX, data.ReturnWorldZ);
      await restoreOceanPosition(data.ReturnWorldX, data.ReturnWorldZ, false);
    } catch (e) {
      transitioning = false;
      console.warn('[ocean-holes] the way back from a door that never opened failed - the swimmer stays where it left them:', e?.message ?? e);
    }
  }

  async function restoreOceanPosition(worldX, worldZ, returnToPit) {
    const pixel = returnToPit ? { x: data.PitMapX, y: data.PitMapY } : worldCoordToMapPixel(worldX, worldZ);
    let entrance = null, surface = null, place = null;
    for (let i = 0; i < MAX_FLOOR_WAIT_FRAMES; i++) {
      if (Math.abs(gps.worldX() - worldX) <= 4 && Math.abs(gps.worldZ() - worldZ) <= 4 && terrainReady()) {
        surface = oceanSurfaceY(pixel.x, pixel.y);
        entrance = pitEntrance(pixel.x, pixel.y);
        if (surface != null && (!returnToPit || entrance || (data.HasReturnPitDepth && i >= PIT_RESTORE_GRACE_FRAMES))) break;
      }
      await waitFrame();
    }
    await waitFrame();
    await waitFrame();
    if (returnToPit && surface != null) entrance = pitEntrance(pixel.x, pixel.y) ?? entrance;
    if (returnToPit && surface != null && (entrance || data.HasReturnPitDepth)) {
      let x, z, top;
      if (entrance) { [x, , z] = entrance.position; top = entrance.topY; }
      else {
        const p = pitPlacement(data.PitMapX, data.PitMapY);
        x = p.x; z = p.z; top = f32(surface - data.ReturnPitDepth);
      }
      place = [x, f32(top + 0.25), z];
    }
    if (place) player.placeFeet(place);
    else if (surface != null) player.placeCentreY(f32(surface - 0.1));
    player.clearFallingDamage();
    transitioning = false;
  }

  return {
    update() {
      if (data.Active && isLoadedTemplateDungeon() && !isPlayerAtTemplateLocation()) clearAbyssState();
      reactivateRecalledAbyss();
      refreshRecallBinding();
      const t = nowSeconds();
      if (data.Active && t >= nextNameRefresh) {
        nextNameRefresh = t + 1;
        if (isBoundAbyssDungeon()) {
          const d = modes.dungeon();
          if (d && player.isInsideDungeon()) renameDungeon(d, data.DungeonName);
          renameGpsLocation(gpsName());
        }
      }
    },
    /**
     * @param {{fogColor: number[], dungeonAmbient: number[]}} saved
     * @param {number} dungeonAmbientLightScale
     */
    presentation(saved, dungeonAmbientLightScale) {
      if (!data.Active || !isBoundAbyssDungeon()) return null;
      const s = settings();
      const midpoint = colorLerp(saved.fogColor, ABYSS_FOG_COLOR, ABYSS_FOG_BLEND_AT_MIDPOINT);
      const ambient = getMidpointColor(s.dungeonVisualDarkness, saved.dungeonAmbient, ABYSS_AMBIENT_LIGHT, BLACK);
      return {
        fogColor: getMidpointColor(s.dungeonVisualDarkness, saved.fogColor, midpoint, BLACK),
        fogDensityMax: getScaledSliderValue(s.dungeonVisualIntensity, ABYSS_FOG_DENSITY_AT_MIDPOINT),
        dungeonAmbient: ambient,
        renderAmbient: [f32(ambient[0] * dungeonAmbientLightScale), f32(ambient[1] * dungeonAmbientLightScale), f32(ambient[2] * dungeonAmbientLightScale), f32(ambient[3] * dungeonAmbientLightScale)],
        indirect: 0, magicLightScale: ABYSS_MAGIC_LIGHT_SCALE, torchOff: true,
      };
    },
    tryEnterPit,
    onDungeonSet(d) {
      if (!buildingAbyss || !d) return undefined;
      waterizeDungeon(d);
      renameDungeon(d, data.DungeonName);
      processAbyssEnemies(d, true);
      return d.settle?.();
    },
    onDungeonEntered(d) {
      if (!entryPending) {
        if (data.Active && !isBoundAbyssDungeon()) clearAbyssState();
        return;
      }
      entryPending = false;
      transitioning = false;
      data.Active = true;
      prepareAbyssDungeon(d);
      hud(`You descend into ${data.DungeonName}.`, 4);
    },
    onDungeonExited() {
      if (!data.Active) return false;
      if (player.isRespawning()) { clearAbyssState(); return false; }
      captureCurrentRecallBinding();
      const x = data.ReturnWorldX, z = data.ReturnWorldZ, name = data.DungeonName;
      data.Active = false;
      entryPending = false;
      transitioning = true;
      renameGps(null, null);
      modes.dungeon()?.setBlockWaterLevel?.(NO_WATER_LEVEL);
      const back = waitFrame().then(() => teleportToWorld(x, z)).then(() => restoreOceanPosition(x, z, true))
        .catch((e) => { transitioning = false; console.warn('[ocean-holes] the way back to the pit failed - the swimmer stays where the door left them:', e?.message ?? e); });
      hud(`You rise from ${name}.`, 3);
      return back;
    },
    onTransitionFailed() {
      if (!entryPending) return false;
      return transitionFailed();
    },
    onRespawnerComplete() {
      if (!data.Active) return;
      if (player.loadInProgress() || !isBoundAbyssDungeon()) clearAbyssState();
    },
    onEnemySpawned(d, foe) {
      if (player.loadInProgress() || !shouldAffectDungeon(d)) return undefined;
      processAbyssEnemy(d, foe, true);
      if (!buildingAbyss) ensureAquaticEnemyQuota(d);
      return d.settle?.();
    },
    shouldUpgradeLoot() { return buildingAbyss || (data.Active && isBoundAbyssDungeon()) || isPendingAbyssRecall(); },
    onNewGame() { data = newAbyssSaveData(); buildingAbyss = false; entryPending = false; transitioning = false; renameGps(null, null); },
    onMapPixelChanged() { if (entryPending || (data.Active && isBoundAbyssDungeon())) renameGpsLocation(gpsName()); },
    newSaveData: () => newAbyssSaveData(),
    getSaveData() { refreshRecallBinding(); return JSON.parse(JSON.stringify(data)); },
    restoreSaveData(saved) {
      data = restoredData(saved);
      buildingAbyss = false;
      entryPending = false;
      transitioning = false;
      if (!data.Active) { renameGps(null, null); return; }
      if (!isLoadedTemplateDungeon()) { data.Active = false; renameGps(null, null); return; }
      const d = modes.dungeon();
      prepareAbyssDungeon(d);
      waitFrame().then(() => { if (data.Active && player.isInsideDungeon()) prepareAbyssDungeon(modes.dungeon()); });
    },
    loadRebuilds: (saved) => buildingAbyss || entryPending || data.Active || !!saved?.Active,
    get data() { return data; },
    get active() { return data.Active; },
    get transitioning() { return transitioning; },
    get entering() { return entryPending; },
    returnPoint: () => (data.Active ? { worldX: data.ReturnWorldX, worldZ: data.ReturnWorldZ, pixel: { x: data.PitMapX, y: data.PitMapY } } : null),
    standAtPit: (r) => restoreOceanPosition(r.worldX, r.worldZ, true),
    get buildingAbyss() { return buildingAbyss; },
    isBoundAbyssDungeon: () => isBoundAbyssDungeon(),
    ensureAquaticEnemyQuota,
    processAbyssEnemy,
    isEligibleUnderwaterReplacement,
  };

  function shouldAffectDungeon(d) {
    if (!buildingAbyss && (!data.Active || !isBoundAbyssDungeon())) return false;
    return !!d && modes.dungeon() === d;
  }
}
