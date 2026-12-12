import { withHallBytes } from './hallAutomap.js';
import { heldMapWorn } from './mapSkin.js';
// Both windows load statically: the host fills its overlay slot at once, and a dynamic import would leave it empty.
import { ExteriorAutomapWindow, preloadExteriorAutomapArt, exteriorAutomapArtLoaded } from './exteriorAutomapWindow.js';
import { HeldMapWindow } from './heldMap.js';
import { yardTownBlocks } from '../world/merchantYards/merchantYardMap.js';
import { noteFirstUse } from './tutorials.js';

export { preloadExteriorAutomapArt };

export function townMapDoorReady() {
  return heldMapWorn() || exteriorAutomapArtLoaded();
}

export function createTownMapWindow(deps = {}) {
  noteFirstUse('automap');
  if (heldMapWorn()) {
    return new HeldMapWindow({
      ...(deps.travel ?? {}),
      where: deps.where ?? (() => ({ inLocation: true })),
      openOnSheet: deps.openOnSheet ?? null,
      holder: deps.holder ?? null,
      town: townSheetBag(deps),
    });
  }
  return exteriorAutomapArtLoaded() ? new ExteriorAutomapWindow(laidOn(deps)) : null;
}

function laidOn(deps) {
  if (typeof deps.buildings === 'function') deps = { ...deps, blocks: withHallBytes(deps.blocks ?? [], deps.buildings() ?? []) };
  if (deps.ports?.length) deps = { ...deps, blocks: yardTownBlocks(deps.blocks ?? [], deps.ports) };
  if (deps.yards?.length) deps = { ...deps, blocks: yardTownBlocks(deps.blocks ?? [], deps.yards) };
  return deps;
}

export function townSheetBag(deps = {}) {
  deps = laidOn(deps);
  return {
    gridW: deps.gridW ?? 0,
    gridH: deps.gridH ?? 0,
    blocks: deps.blocks ?? [],
    buildings: deps.buildings,
    discovered: deps.discovered,
    revealAll: deps.revealAll ?? null,
    player: deps.townPlayer ?? null,
    party: deps.townParty ?? null,
    boards: deps.townBoards ?? null,
    homes: deps.townHomes ?? null,
    homesVersion: deps.townHomesVersion ?? null,
    questBuildings: deps.townQuestBuildings ?? null,
    title: deps.locationName ?? '',
    track: deps.townTrack ?? null,
    trackVersion: deps.townTrackVersion ?? null,
    pickBuilding: deps.townPickBuilding ?? null,
  };
}
