import { fetchBytes } from './shared.js';
import { loadQuestPack } from '../systems/quest/questData.js';
import { loadModRoadsPacked } from '../world/roadsPack.js';
import { prefetchWorldDataPacks } from '../mods/modWorldData.js';
import { modSetting } from '../mods/modSettings.js';
import { streetHeld } from './streetHold.js';
import { afterFirstFrame } from '../systems/afterFirstFrame.js';

export { startBootPrograms } from '../render/bootPrograms.js';

const CORE_FILES = ['ART_PAL.COL', 'BLOCKS.BSA', 'ARCH3D.BSA', 'MAPS.BSA', 'CLIMATE.PAK', 'POLITIC.PAK', 'WOODS.WLD'];
const MAGIC_FILES = ['SPELLS.STD', 'MAGIC.DEF', 'PAINT.DAT'];

const awaitedLater = (/** @type {Promise<any>} */ p) => { p.catch(() => {}); return p; };

/** @type {any} */
let reads = null;

export function startBootReads() {
  const core = awaitedLater(Promise.all(CORE_FILES.map((n) => fetchBytes(n))));
  const magic = new Map(MAGIC_FILES.map((n) => [n, awaitedLater(fetchBytes(n))]));
  const quest = awaitedLater(loadQuestPack());
  const roads = modSetting('roads-hazelnut', 'Enabled') ? loadModRoadsPacked() : Promise.resolve(null);
  prefetchWorldDataPacks();
  reads = { core, quest, roads, fetchBytes: (/** @type {string} */ n) => magic.get(n) ?? fetchBytes(n) };
}

export const bootReads = () => reads;

const ROADS_WAIT_MS = 4000;

/** The roads' read, awaited for a few seconds at most; later arrivals rebuild what was built without them. */
export function roadsBeforeFirstBuild() {
  let timer = null;
  const late = new Promise((done) => { timer = setTimeout(done, ROADS_WAIT_MS); });
  return Promise.race([reads.roads, late]).finally(() => clearTimeout(timer));
}

/** @param {{ end: () => void }} plate */
export function bootFrameDrawn(plate) {
  if (!streetHeld()) plate.end();
}

export function warmMenuChunks() {
  afterFirstFrame(() => void import('../ui/enhancedChunk.js').then((m) => m.warmEnhancedChunks()).catch(() => {}));
}
