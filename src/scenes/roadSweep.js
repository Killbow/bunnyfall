// @ts-check
import { settlementsOf, retryModRoads } from '../world/roadsProducer.js';
import { bootReads } from './bootReads.js';
import { nearestFirstFrom } from '../world/streamingWorld.js';

export function createRoadSweep(d) {
  let roadsSweepDue = false;
  function rebuildRoadless() { roadsSweepDue = true; }
  function sweepRoadless() {
    d.dropRoadedSpawns();
    const again = [];
    for (const [, p] of [...d.built()]) if (!p.withRoads) again.push({ px: p.px, py: p.py });
    if (!again.length) return;
    const under = `${d.state().current.x},${d.state().current.y}`;
    if (d.walkMode() && d.playerSpawned() && again.some((k) => `${k.px},${k.py}` === under)) d.holdSeason(under);
    for (const k of again) d.destroyPixel(k.px, k.py, { collectLoose: false });
    d.queue().push(...again.sort(nearestFirstFrom(d.state().current)));
    console.log(`[roads] ${again.length} pixel(s) built before the network landed - rebuilt with roads`);
  }
  bootReads().roads.then((his) => {
    if (!d.basicRoadsOn) {
      console.log('[roads] Basic Roads off in the Mods pane - generating the port\'s own network');
      d.terrainGen.setRoads(settlementsOf(d.maps), d.logRoads, d.roadSwitches);
      rebuildRoadless();
      return;
    }
    if (his) { d.terrainGen.setRoadsData({ ...his, ...d.roadSwitches }, (st) => console.log(`[roads] Basic Roads, 1:1: ${st.roadPixels ?? '?'} road pixels (Hazelnut)${d.roadSwitches.water ? ', rivers and streams on' : ''}${d.roadSwitches.smooth ? '' : ', smoothing off'}`)); rebuildRoadless(); return; }
    // Online, the room ground follows the mod data, so a failed fetch retries before the game builds its own roads.
    if (d.params.has('online')) {
      retryModRoads({ onTry: (n, ms) => console.warn(`[roads] Basic Roads data did not load - asking again in ${ms / 1000} s (online: the room's network)`) }).then((late) => {
        if (late) { d.terrainGen.setRoadsData({ ...late, ...d.roadSwitches }, (st) => console.log(`[roads] Basic Roads, 1:1, landed late: ${st.roadPixels ?? '?'} road pixels (Hazelnut)`)); rebuildRoadless(); return; }
        console.warn('[roads] Basic Roads data did not load on any try - generating our own network');
        d.terrainGen.setRoads(settlementsOf(d.maps), d.logRoads, d.roadSwitches);
        rebuildRoadless();
      });
      return;
    }
    console.warn('[roads] Basic Roads data did not load - generating our own network');
    d.terrainGen.setRoads(settlementsOf(d.maps), d.logRoads, d.roadSwitches);
    rebuildRoadless();
  });
  return {
    // The sweep runs between builds: a pixel in flight must publish before its key is torn down.
    /** @param {boolean} building */
    frame(building) { if (roadsSweepDue && !building) { roadsSweepDue = false; sweepRoadless(); } },
  };
}
