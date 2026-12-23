// @ts-check
// Street crimes put into the world (justice/street/streetCrimeHost.js): the save record, the watch, the tavern the
// player stands in. One line in bootWorld (scenes/world.js) creates this and registers it as a world addon.
import { createStreetCrimeHost, STREET_VENDOR } from './streetCrimeHost.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { setCrimeCommitted } from '../court.js';
import { CONTENT } from '../../mods/contentOff.js';
import { BUILDING_TYPES } from '../../world/buildingNames.js';
import { confirmDialog } from '../../ui/kit/kit.js';
import { isNight } from '../../world/worldClock.js';
import { skyMinutes, ownMinutes } from '../../world/worldTick.js';

// Registered when the module loads, so a save restored before bootWorld makes the host still reaches it.
/** @type {any} */
let kept = null;
/** @type {ReturnType<typeof createStreetCrimeHost> | null} */
let live = null;
registerModSaveData(STREET_VENDOR, {
  newSaveData: () => null,
  getSaveData: () => (live ? live.snapshot() : kept),
  restoreSaveData: (rec) => { kept = rec ?? null; live?.restore(kept); },
  newGame: () => { kept = null; live?.restore(null); },
});

/**
 * @param {{ playerEntity: any, townTalk: any, modes: () => any, drawn: () => boolean, inTown: () => boolean, mapId: () => number,
 *   livePersons?: () => any[],
 *   crimeResponse: () => void, saved?: () => void }} w
 */
export function createStreetCrimeWiring(w) {
  const host = createStreetCrimeHost({
    playerEntity: w.playerEntity,
    on: () => /** @type {boolean} */ (CONTENT.streetCrimes),
    drawn: w.drawn,
    night: () => isNight(skyMinutes() % 1440),
    now: () => ownMinutes(),
    say: (text) => w.townTalk?.say?.(text),
    confirm: (o) => confirmDialog({ ...o, danger: true }),
    crime: (crime) => { setCrimeCommitted(w.playerEntity, crime); if (w.playerEntity.crimeCommitted) w.crimeResponse(); },
    tavernHere: () => {
      const m = w.modes();
      const b = m?.mode === 'interior' ? m.interiorBuilding : null;
      if (!b || b.buildingType !== BUILDING_TYPES.Tavern) return null;
      const mapId = b.townMapId ?? w.mapId();
      return mapId ? { key: `${mapId >>> 0}:${b.buildingKey >>> 0}`, name: b.name || 'the tavern' } : null;
    },
    inTown: () => w.inTown() || w.modes()?.mode === 'interior',
    saveSoon: w.saved,
  });
  live = host;
  host.restore(kept);
  // Probe surface for headless tests (tools/streetCrimeProbe.mjs), only on the ?shot page.
  if (/[?&]shot\b/.test(globalThis.location?.search ?? '')) /** @type {any} */ (globalThis).__street = { host, people: () => w.livePersons?.() ?? [] };
  return {
    host,
    indoorFrame() { host.frame(performance.now() / 1000); },
    dispose() { if (live === host) { kept = host.snapshot(); live = null; } host.dispose(); },
  };
}
