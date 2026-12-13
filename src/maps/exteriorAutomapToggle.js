import { arenaTownLandmark } from '../world/arenaCity.js';
import { buildingSummaries } from '../world/buildingSummaries.js';
import { createTownMapWindow, townMapDoorReady, townSheetBag } from '../ui/townMapDoor.js';
import { discoveredBuildings, restampQuestNames } from './discovery.js';
import { getLocalizedLocationName, getLocalizedRegionName } from '../ui/textManager.js';
import { hasCustomLocationPosition } from '../world/locationLayout.js';
import { isVendorWaypoint, vendorWaypointLabel, vendorWaypointVersion } from './vendorWaypoint.js';
import { mwViewFirstPerson } from '../player/mwView.js';
import { playerEntity } from '../characters/playerEntity.js';
import { questTracker } from '../ui/questTracker.js';
import { sheetHolderOf } from '../combat/weaponRig.js';
import { stampResidenceQuestNames } from '../ui/exteriorAutomapWindow.js';
import { townHomeRows } from '../ui/townMapMarks.js';
import { townQuestBuildings, townTierOn } from '../systems/quest/questGuidance.js';
import { WORLD_PER_PX } from '../ui/inkTown.js';
import { openTownGoMenu } from '../ui/townGoMenu.js';

/** @param {any} host */
export function createExteriorAutomapToggle(host) {
  const {
    built, cam, cpuModels, getGpuMesh, locationIndex, maps, onlineHomes, player, playerTravelPixel,
    questBuildingSource, state, townTalk, walkMode, weaponRig
  } = host;
  const townHere = () => {
    const px = playerTravelPixel();
    const key = `${px.x},${px.y}`;
    const dfLoc = locationIndex.get(key);
    const b = built.get(key);
    if (!dfLoc || !b?.locBlocks || !b.locOrigin) return null;
    const feet = walkMode ? player.pos : cam.pos;
    const t = state.pixelTranslation(px.x, px.y);
    const local = [feet[0] - t[0] - b.locOrigin[0], feet[1] - t[1] - b.locOrigin[1], feet[2] - t[2] - b.locOrigin[2]];
    const locId = `${dfLoc.regionIndex}:${dfLoc.name}`;
    getGpuMesh(99900).catch(() => {});
    const shownLocation = getLocalizedLocationName(dfLoc.mapTableData?.mapId, dfLoc.name);
    const summaries = buildingSummaries(dfLoc.exterior?.buildings ?? [], b.locBlocks,
      { locationName: dfLoc.name, regionName: maps.getRegionName(dfLoc.regionIndex), locationIndex: dfLoc.locationIndex ?? 0,
        shownLocationName: shownLocation, shownRegionName: getLocalizedRegionName(dfLoc.regionIndex, (i) => maps.getRegionName(i)) });
    // Residence quest names are stamped each time the plan opens, as DFU builds its nameplates once per open.
    restampQuestNames(locId, { ...questBuildingSource, currentMapID: () => dfLoc.mapTableData?.mapId ?? 0 });
    stampResidenceQuestNames(summaries, discoveredBuildings(locId), {
      getAllActiveQuestIds: host.activeQuestIds,
      getQuest: (questID) => host.questBridge?.machine.getQuest(questID) ?? null,
      isBuildingQuestResource: (mapID, key) => host.topicTree.isBuildingQuestResource(mapID, key),
    }, dfLoc.mapTableData?.mapId ?? 0);
    return { mapId: dfLoc.mapTableData?.mapId, deps: {
      holder: sheetHolderOf(() => weaponRig),
      locationName: shownLocation,
      locationId: locId,
      gridW: dfLoc.exterior.exteriorData.width, gridH: dfLoc.exterior.exteriorData.height,
      blocks: b.locBlocks.map((bl) => ({ x: bl.x, y: bl.y, autoMap: bl.dfBlock?.rmbBlock?.fldHeader?.autoMapData, landmark: arenaTownLandmark(bl.dfBlock) })),
      yards: b.merchantYards ?? null,
      ports: b.portSites ?? null,
      playerPos: () => local,
      locOrigin: [b.locOrigin[0], b.locOrigin[1], b.locOrigin[2]],
      isCustomLocation: hasCustomLocationPosition(dfLoc),
      playerYaw: () => cam.yaw,
      arrowMesh: () => cpuModels.get(99900) ?? null,
      compassArt: host.hudArt,
      buildings: () => summaries,
      directory: () => townTalk.directory,
      discovered: () => discoveredBuildings(locId),
      rename: (buildingKey, name) => host.renameMapBuilding(locId, buildingKey, name),
      where: () => ({ inLocation: true }),
      townPlayer: () => ({ x: local[0] / WORLD_PER_PX, y: local[2] / WORLD_PER_PX, yaw: cam.yaw }),
      townParty: () => host.partyOnMaps().map((m) => ({ ...m, feet: [m.feet[0] - t[0] - b.locOrigin[0], m.feet[1] - t[1] - b.locOrigin[1], m.feet[2] - t[2] - b.locOrigin[2]] })),
      townBoards: () => host.townBoardMarks(b),
      townQuestBuildings: () => (townTierOn() ? townQuestBuildings(questTracker.views, dfLoc.mapTableData?.mapId, questTracker.tracked()?.id ?? null) : []),
      townHomes: () => townHomeRows({
        buildings: summaries, mapId: dfLoc.mapTableData?.mapId, regionIndex: dfLoc.regionIndex, houses: playerEntity.houses ?? null,
        homeAt: onlineHomes ? (mapId, buildingKey) => {
          const h = onlineHomes.homeAt(mapId, buildingKey);
          return h && isVendorWaypoint(mapId, buildingKey) ? { ...h, own: false, owner: vendorWaypointLabel(h.owner) } : h;
        } : null,
      }),
      // TOWN-GO: a building's name picked on the plan offers a walk there or the tracking (travel/townGo.js).
      townTrack: () => { const tg = host.townGo; return tg?.tracked() ? { door: tg.mapDoor(), route: tg.mapRoute() } : null; },
      townTrackVersion: () => host.townGo?.version ?? 0,
      townPickBuilding: (place, at) => {
        const tg = host.townGo;
        if (!tg) return;
        const tracked = tg.isTracked(place);
        openTownGoMenu({
          name: place.name, at, tracked, metres: tg.distanceTo(place.local),
          walk: () => { if (!tracked) tg.track(place); townTalk.closeOverlay(); tg.walk(); },
          track: () => tg.track(place),
          stop: () => tg.clear(),
        });
      },
      townHomesVersion: () => (onlineHomes?.version() ?? 0) + vendorWaypointVersion() * 100_000,
    } };
  };
  const toggleExteriorAutomap = () => {
    if (townTalk.overlayActive) return;
    const here = townHere();
    if (!here) return;
    if (!townMapDoorReady()) return;
    mwViewFirstPerson();
    townTalk.showOverlay(createTownMapWindow(here.deps));
    onlineHomes?.ensure(here.mapId);
  };
  // The travel window takes this after its own open guards pass; the town key never opens the bay.
  const travelTown = () => {
    if ((host.modes?.mode ?? 'exterior') !== 'exterior') return {};
    const here = townHere();
    if (!here) return {};
    onlineHomes?.ensure(here.mapId);
    return { town: townSheetBag(here.deps), where: here.deps.where, openOnSheet: 'world' };
  };
  return { toggleExteriorAutomap, travelTown };
}
