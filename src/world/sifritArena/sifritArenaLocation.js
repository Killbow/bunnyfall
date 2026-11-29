// @ts-check
// SIFRIT'S ARENA as a made level, the mine's way: a location whose one block holds only a start marker and torches. The
// disc, its wall and its collider are stood by systems/sifrit/sifritArenaHost.js. The relay room is the ordinary dungeon
// room `dungeon:m<mapId>`, so everyone who steps through the same hall's rift shares one arena.
import { sifritArenaMapId, ARENA_CENTRE, ARENA_R, ARENA_ARRIVE, ARENA_TORCHES } from '../../systems/sifrit/sifritArenaLaw.js';

// Each must differ from every other made level: `0x7ffff000` to `0x7ffff500` are taken.
export const SIFRIT_ARENA_LOCATION_ID = 0x7ffff600;
export const SIFRIT_ARENA_BLOCK = 'SIFARENA.RDB';
export const SIFRIT_ARENA_BLOCK_INDEX = 900600;
export const SIFRIT_ARENA_TORCH = Object.freeze({ archive: 210, record: 6 });
const UNITS_PER_M = 40;
const TORCH_UP_M = 2.6;
const TORCH_RANGE_M = 22;

/** @param {{ entry: { key: string, name?: string, px?: number, py?: number }, regionIndex?: number, regionName?: string, climate?: { worldClimate: number, climateType: number } }} o */
export function sifritArenaLocation({ entry, regionIndex = -1, regionName = '', climate = { worldClimate: 226, climateType: 2 } }) {
  const px = Number.isSafeInteger(entry.px) ? /** @type {number} */ (entry.px) : 0, py = Number.isSafeInteger(entry.py) ? /** @type {number} */ (entry.py) : 0;
  return {
    name: 'The Forbidden One\'s Court', regionIndex, regionName, locationIndex: -1, hasDungeon: true,
    climate: { worldClimate: climate.worldClimate, climateType: climate.climateType },
    mapTableData: { mapId: sifritArenaMapId(px, py), locationType: -1, dungeonType: 0, longitude: 0, latitude: 0 },
    exterior: { exteriorData: { locationId: SIFRIT_ARENA_LOCATION_ID } },
    dungeon: {
      recordElement: { header: { locationId: SIFRIT_ARENA_LOCATION_ID, unknown: 0 } },
      blocks: [{ x: 0, z: 0, blockName: SIFRIT_ARENA_BLOCK, isStartingBlock: true, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0 }],
    },
    // The hall's own record, so the elite dungeon's fight (systems/eliteDungeons/edFight.js) and its foes' scaling read this level as that hall.
    eliteDungeon: { ...entry }, elite: true,
    sifritArena: { key: entry.key, px, py },
  };
}

export const isSifritArena = (/** @type {any} */ loc) => typeof loc?.sifritArena?.key === 'string' && loc?.dungeon?.recordElement?.header?.locationId === SIFRIT_ARENA_LOCATION_ID;

const flatRes = (/** @type {number} */ archive, /** @type {number} */ record) => ({ flatResource: { textureArchive: archive, textureRecord: record, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0, position: 0 } });

// The marker's flat has soundIndex 0 and magnitude 0 because rdbLayout.js reads the water and castle flags off the first
// start marker. Lights and flats are RDB records as dungeonLights.js reads them: y is flipped and range is radius x 3.
export function sifritArenaBlock() {
  /** @type {any[]} */
  const objs = [{
    type: 0x03, position: 1, index: 0,
    xPos: Math.round(ARENA_ARRIVE[0] * UNITS_PER_M), yPos: -Math.round(0.3 * UNITS_PER_M), zPos: Math.round(ARENA_ARRIVE[2] * UNITS_PER_M),
    resources: flatRes(199, 10),
  }];
  const light = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ range) => ({
    type: 0x02, position: 0, index: 0, xPos: Math.round(x * UNITS_PER_M), yPos: Math.round(-y * UNITS_PER_M), zPos: Math.round(z * UNITS_PER_M),
    resources: { lightResource: { unknown1: 0, unknown2: 0, radius: Math.round(range / (3 / UNITS_PER_M)) } },
  });
  objs.push(light(ARENA_CENTRE[0], 6, ARENA_CENTRE[2], TORCH_RANGE_M));
  for (let i = 0; i < ARENA_TORCHES; i++) {
    const a = (i / ARENA_TORCHES) * Math.PI * 2, r = ARENA_R - 0.8, x = ARENA_CENTRE[0] + Math.cos(a) * r, z = ARENA_CENTRE[2] + Math.sin(a) * r;
    objs.push({ type: 0x03, position: 0, index: 0, xPos: Math.round(x * UNITS_PER_M), yPos: -Math.round(1.2 * UNITS_PER_M), zPos: Math.round(z * UNITS_PER_M), resources: flatRes(SIFRIT_ARENA_TORCH.archive, SIFRIT_ARENA_TORCH.record) });
    objs.push(light(x, TORCH_UP_M, z, TORCH_RANGE_M));
  }
  return { name: SIFRIT_ARENA_BLOCK, position: 0, rdbBlock: { modelReferenceList: [], objectRootList: [{ rdbObjects: objs }] } };
}

export function sifritArenaBlocks(/** @type {any} */ real) {
  const block = sifritArenaBlock();
  return {
    getBlockIndex: (/** @type {string} */ name) => (name === SIFRIT_ARENA_BLOCK ? SIFRIT_ARENA_BLOCK_INDEX : real ? real.getBlockIndex(name) : -1),
    getBlock: (/** @type {number} */ i) => (i === SIFRIT_ARENA_BLOCK_INDEX ? block : real ? real.getBlock(i) : null),
  };
}

/** @param {{ entry: any, site?: any }} r @param {any} blocks */
export function sifritArenaHit(r, blocks) {
  if (!r?.entry || typeof r.entry.key !== 'string') return null;
  const site = r.site ?? null;
  const dfLocation = sifritArenaLocation({ entry: r.entry, regionIndex: site?.regionIndex ?? -1, regionName: site?.regionName ?? '', climate: site?.climate ?? undefined });
  return { dfLocation, blocksFile: sifritArenaBlocks(blocks), sifritArena: dfLocation.sifritArena, climateBase: site?.climateBase ?? 2, season: site?.season ?? 0, group: `sifrit:${r.entry.key}`, door: null, dfBlock: null, recordIndex: -1 };
}
