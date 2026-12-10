// @ts-check
// JAMES'S NIGHT CHASE as a made level: a location whose one block is a real town block (TVRNAL01.RMB) turned into
// dungeon records, the way the Arena's floor turns ARENADAG.RMB into one (world/arenaFloor.js). Every house, sign and
// lamp of the block stands where the exterior would stand it; the ground is the block's own tiles (a registered model,
// world/jamesChase/jamesChaseModel.js). The timber gallery, the stable and the palisade are stood by
// systems/legend/jamesChaseHost.js. The relay room is the ordinary dungeon room `dungeon:m<mapId>`, keyed by the
// party's leader, so a party shares one town.
import { layoutRmbBlock, buildGroundTilemap } from '../rmbLayout.js';
import { registerCustomModel } from '../customModels.js';
import { GLOBAL_SCALE } from '../meshReader.js';
import { ROTATION_DIVISOR, RMB_DIMENSION } from '../../formats/blocksFile.js';
import { BLOCK_FLATS_OFFSET_Y } from '../rmbFlats.js';
import {
  jamesChaseMapId, JAMES_TOWN_BLOCK, JAMES_ARRIVE, MARKET_CENTRE, GALLERY_Y, GALLERY, STABLE,
} from '../../systems/legend/jamesChaseLaw.js';
import { JAMES_GROUND_MODEL, jamesGroundModel } from './jamesChaseModel.js';

// Each must differ from every other made level: `0x7ffff000` to `0x7ffff600` are taken, and block indices 900000 to
// 900600 (with 900100 and 900101).
export const JAMES_CHASE_LOCATION_ID = 0x7ffff700;
export const JAMES_CHASE_BLOCK = 'JAMESTWN.RDB';
export const JAMES_CHASE_BLOCK_INDEX = 900700;

const S = GLOBAL_SCALE;
const MARKET_MODEL = 41218;
// The market model's footprint middle sits 0.8 m north of its origin (MARKAA00.RMB).
const MARKET_ORIGIN = Object.freeze([MARKET_CENTRE[0], 0, MARKET_CENTRE[2] - 0.8]);
// Misc flats of the block kept in the level: lamps, animals and carts. One inside the market's footprint is left out.
const KEEP_FLATS = Object.freeze([201, 210, 212]);
// An RDB flat is placed by its middle and an RMB flat by its base: half of each kept picture's height (classic sizes).
const FLAT_HALF_H = Object.freeze({
  '201:3': 0.79, '201:4': 0.72, '201:5': 0.39, '201:6': 0.38, '201:9': 0.5,
  '212:0': 1.34, '212:2': 0.8, '212:8': 0.64, '212:12': 0.45, '210:29': 2, '210:27': 0.48, '210:14': 1.03,
});
const LAMP_RANGE_M = 16;
// Lanterns the made town adds: along the gallery, at the stable and round the market. [archive, record, x, feetY, z]
const ADDED_LAMPS = Object.freeze([
  [210, 14, 52, GALLERY_Y, GALLERY.z0 - 0.2], [210, 14, 66, GALLERY_Y, GALLERY.z1 + 0.2], [210, 14, 80, GALLERY_Y, GALLERY.z0 - 0.2],
  [210, 14, 96, GALLERY_Y, 61.6],
  [210, 14, STABLE.x0 + 0.6, 0, STABLE.z1 + 0.6], [210, 14, STABLE.x1 - 0.6, 0, STABLE.z1 + 0.6],
  [210, 14, MARKET_CENTRE[0] - 7.5, 0, MARKET_CENTRE[2] + 7], [210, 14, MARKET_CENTRE[0] + 7.5, 0, MARKET_CENTRE[2] - 7],
  [210, 14, 41, 0, 3.2],
]);

/** @param {{ key: string, px: number, py: number, regionIndex?: number, regionName?: string, climate?: { worldClimate: number, climateType: number } }} o */
export function jamesChaseLocation({ key, px, py, regionIndex = -1, regionName = '', climate = { worldClimate: 227, climateType: 2 } }) {
  return {
    name: 'The Messenger\'s Town', regionIndex, regionName, locationIndex: -1, hasDungeon: true,
    climate: { worldClimate: climate.worldClimate, climateType: climate.climateType },
    mapTableData: { mapId: jamesChaseMapId(px, py), locationType: -1, dungeonType: 0, longitude: 0, latitude: 0 },
    exterior: { exteriorData: { locationId: JAMES_CHASE_LOCATION_ID } },
    dungeon: {
      recordElement: { header: { locationId: JAMES_CHASE_LOCATION_ID, unknown: 0 } },
      blocks: [{ x: 0, z: 0, blockName: JAMES_CHASE_BLOCK, isStartingBlock: true, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0 }],
    },
    jamesChase: { key, px, py },
  };
}

export const isJamesChase = (/** @type {any} */ loc) => typeof loc?.jamesChase?.key === 'string' && loc?.dungeon?.recordElement?.header?.locationId === JAMES_CHASE_LOCATION_ID;

const action0 = () => ({ flags: 0, nextObjectOffset: -1, previousObjectOffset: -1, axis: 0, duration: 0, magnitude: 0 });
const NO_MODEL = { xRotation: 0, yRotation: 0, zRotation: 0, modelIndex: 0, triggerFlagStartingLock: 0, soundIndex: 0, actionOffset: 0 };
const NO_FLAT = { position: 0, textureBitfield: 0, textureArchive: 0, textureRecord: 0, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0 };
const res = (/** @type {any} */ o = {}) => ({ modelResource: { ...NO_MODEL, actionResource: action0() }, flatResource: { ...NO_FLAT }, lightResource: { unknown1: 0, unknown2: 0, radius: 0 }, ...o });
const units = (/** @type {number} */ m) => Math.round(m / S);

/**
 * The block's models as dungeon placements: position and turn read off the exterior's own matrices
 * (world/rmbLayout.js), so each stands where the town would stand it. A piece tilted or scaled is left out (none in
 * TVRNAL01). Rows are `{ id, x, y, z, yRotation }` in RDB units.
 * @param {any} dfBlock
 */
export function townModelRows(dfBlock) {
  /** @type {Array<{ id: number, x: number, y: number, z: number, yRotation: number }>} */
  const rows = [];
  for (const m of layoutRmbBlock(dfBlock).models) {
    const M = m.matrix;
    const level = Math.abs(M[1]) < 1e-4 && Math.abs(M[9]) < 1e-4 && Math.abs(M[4]) < 1e-4 && Math.abs(M[6]) < 1e-4 && Math.abs(M[5] - 1) < 1e-4 && Math.abs(Math.hypot(M[0], M[8]) - 1) < 1e-4;
    if (!level) continue;
    const yawDeg = (Math.atan2(M[8], M[0]) * 180) / Math.PI;
    rows.push({ id: m.modelIdNum, x: units(M[12]), y: -units(M[13]), z: units(M[14]), yRotation: Math.round(-yawDeg * ROTATION_DIVISOR) });
  }
  rows.push({ id: MARKET_MODEL, x: units(MARKET_ORIGIN[0]), y: 0, z: units(MARKET_ORIGIN[2]), yRotation: 0 });
  return rows;
}

const inMarket = (/** @type {number} */ x, /** @type {number} */ z) => Math.abs(x - MARKET_CENTRE[0]) < 7 && Math.abs(z - MARKET_CENTRE[2]) < 7;

/** The made block: the town's models, its kept flats and their lights, the added lanterns, the ground and the marker. */
export function jamesChaseBlock(/** @type {any} */ town) {
  /** @type {any[]} */
  const modelReferenceList = [];
  const refOf = new Map();
  /** @type {any[]} */
  const objects = [];
  let pos = 1;
  const ref = (/** @type {number} */ id) => {
    if (!refOf.has(id)) { refOf.set(id, modelReferenceList.length); modelReferenceList.push({ modelId: String(id), modelIdNum: id, description: 'TWN' }); }
    return refOf.get(id);
  };
  const model = (/** @type {number} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, yRotation = 0) => {
    objects.push({ type: 0x01, position: pos++, index: objects.length, xPos: x, yPos: y, zPos: z, resources: res({ modelResource: { ...NO_MODEL, yRotation, modelIndex: ref(id), actionResource: action0() } }) });
  };
  const flat = (/** @type {number} */ a, /** @type {number} */ r, /** @type {number} */ x, /** @type {number} */ feetY, /** @type {number} */ z) => {
    const centre = feetY + (FLAT_HALF_H[/** @type {keyof typeof FLAT_HALF_H} */ (`${a}:${r}`)] ?? 0.6);
    objects.push({ type: 0x03, position: pos++, index: objects.length, xPos: units(x), yPos: -units(centre), zPos: units(z), resources: res({ flatResource: { ...NO_FLAT, textureArchive: a, textureRecord: r } }) });
    return centre;
  };
  const light = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ range) => {
    objects.push({ type: 0x02, position: pos++, index: objects.length, xPos: units(x), yPos: -units(y), zPos: units(z), resources: res({ lightResource: { unknown1: 0, unknown2: 0, radius: Math.round(range / (3 * S)) } }) });
  };
  if (town?.rmbBlock) {
    for (const r of townModelRows(town)) model(r.id, r.x, r.y, r.z, r.yRotation);
    for (const f of town.rmbBlock.miscFlatObjectRecords ?? []) {
      if (!KEEP_FLATS.includes(f.textureArchive)) continue;
      const x = f.xPos * S, z = (f.zPos + RMB_DIMENSION) * S, feet = (-f.yPos + BLOCK_FLATS_OFFSET_Y) * S;
      if (inMarket(x, z)) continue;
      const top = flat(f.textureArchive, f.textureRecord, x, Math.max(0, feet), z);
      if (f.textureArchive === 210) light(x, top + 1.2, z, LAMP_RANGE_M);
    }
  }
  for (const [a, r, x, y, z] of ADDED_LAMPS) { const c = flat(a, r, x, y, z); light(x, c + 0.9, z, LAMP_RANGE_M); }
  // The start marker is editor flat 199.10; soundIndex 0 means no water and magnitude 0 means no castle.
  objects.push({ type: 0x03, position: pos++, index: objects.length, xPos: units(JAMES_ARRIVE[0]), yPos: -units(0.3), zPos: units(JAMES_ARRIVE[2]), resources: res({ flatResource: { ...NO_FLAT, textureArchive: 199, textureRecord: 10 } }) });
  // The ground goes last so no earlier record's position or index shifts (world/arenaFloor.js).
  model(JAMES_GROUND_MODEL, 0, 1, 0);
  return { name: JAMES_CHASE_BLOCK, position: 0, rdbBlock: { modelReferenceList, objectRootList: [{ rdbObjects: objects }] } };
}

/**
 * The town block as Daggerfall shipped it, past any world-data mod (Beautiful Cities rebuilds TVRNAL01 with a model no
 * one supplies), so every player in a party stands in the same town and James's routes clear its houses. Null where
 * the blocks file has none (then only the ground and lamps stand).
 */
export function jamesTownBlock(/** @type {any} */ real) {
  try {
    const i = real?.getBlockIndex?.(JAMES_TOWN_BLOCK) ?? -1;
    if (i < 0) return null;
    return typeof real.readClassicBlock === 'function' ? real.readClassicBlock(i) : real.getBlock(i);
  } catch { return null; }
}

export function jamesChaseBlocks(/** @type {any} */ real) {
  /** @type {any} */
  let block = null;
  const made = () => {
    if (block) return block;
    const town = jamesTownBlock(real);
    let tiles = null;
    try { tiles = town?.rmbBlock ? buildGroundTilemap(town) : null; } catch { tiles = null; }
    registerCustomModel(JAMES_GROUND_MODEL, () => jamesGroundModel(tiles));
    return (block = jamesChaseBlock(town));
  };
  return {
    getBlockIndex: (/** @type {string} */ name) => (name === JAMES_CHASE_BLOCK ? JAMES_CHASE_BLOCK_INDEX : real ? real.getBlockIndex(name) : -1),
    getBlock: (/** @type {number} */ i) => (i === JAMES_CHASE_BLOCK_INDEX ? made() : real ? real.getBlock(i) : null),
  };
}

/** @param {{ key: string, px: number, py: number, site?: any }} r @param {any} blocks */
export function jamesChaseHit(r, blocks) {
  if (!r || typeof r.key !== 'string' || !Number.isInteger(r.px) || !Number.isInteger(r.py)) return null;
  const site = r.site ?? null;
  const dfLocation = jamesChaseLocation({ key: r.key, px: r.px, py: r.py, regionIndex: site?.regionIndex ?? -1, regionName: site?.regionName ?? '', climate: site?.climate ?? undefined });
  return { dfLocation, blocksFile: jamesChaseBlocks(blocks), jamesChase: dfLocation.jamesChase, legendStage: 'james', climateBase: site?.climateBase ?? 2, season: site?.season ?? 0, group: `james:${r.key}`, door: null, dfBlock: null, recordIndex: -1 };
}
