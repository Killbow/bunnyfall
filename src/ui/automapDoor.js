import { heldMapWorn } from './mapSkin.js';
import { AutomapWindow, preloadAutomapArt, automapArtLoaded } from './automapWindow.js';
import { HeldMapWindow } from './heldMap.js';
import { noteFirstUse } from './tutorials.js';

export { preloadAutomapArt };

export function automapDoorReady() {
  return heldMapWorn() || automapArtLoaded();
}

export function createAutomapWindow(deps = {}) {
  noteFirstUse('automap');
  if (heldMapWorn()) {
    return new HeldMapWindow({
      where: deps.where ?? (() => ({ insideDungeon: !deps.insideBuilding, insideBuilding: !!deps.insideBuilding })),
      holder: deps.holder ?? null,
      automap: {
        record: deps.record,
        model: () => deps.model ?? null,
        player: deps.player,
        startMarker: deps.startMarker ?? null,
        insideBuilding: !!deps.insideBuilding,
        title: deps.title ?? deps.dungeonName ?? '',
        party: deps.party ?? null,
        portals: deps.portals ?? null,
        fires: deps.fires ?? null,
        echoes: deps.echoes ?? null,
        quests: deps.quests ?? null,
      },
    });
  }
  return automapArtLoaded() ? new AutomapWindow(deps) : null;
}
