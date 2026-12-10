// @ts-check
// BUNNYFALL: the made level a Legend arena stands in, for the arenas built from nothing (Odile's hall, Corvin's
// orrery). Like Sifrit's court (world/sifritArena/sifritArenaLocation.js), the location's one block holds only what the
// dungeon pipeline must read from records: classic furniture models, flats, lights and the start marker. The floor,
// the walls and every moving piece are the host's own mesh, stood into the built context with `standStageMesh` before
// the start marker is read. The relay room is the ordinary dungeon room of the location's map id, keyed by the party's
// leader (systems/legend/legendBus.js legendRoomKey), so a party shares one arena.
import { GLOBAL_SCALE } from '../meshReader.js';
import { spawnedMapId } from '../spawnedDungeons.js';
import { identity } from '../mat4.js';

const S = GLOBAL_SCALE;
const units = (/** @type {number} */ m) => Math.round(m / S);

/** The pixel a party's arena is keyed by: one room for everyone who follows the same leader. */
export function legendStagePixel(/** @type {string|null|undefined} */ key) {
  let h = 2166136261 >>> 0;
  for (const ch of String(key || 'solo')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return { px: h % 1000, py: (h >>> 10) % 500 };
}

/**
 * @typedef {{ stage: string, id: number, block: string, blockIndex: number, salt: number, name: string }} LegendStageIds
 * Each must differ from every other made level: location ids `0x7ffff000` to `0x7ffff700`, block indices 900000 to
 * 900700 (with 900100 and 900101), and the salts 7, 11 and 12 are taken.
 */

/** @param {LegendStageIds} ids @param {{ key: string, px: number, py: number, site?: any }} r */
export function legendStageLocation(ids, { key, px, py, site = null }) {
  const climate = site?.climate ?? { worldClimate: 227, climateType: 2 };
  return {
    name: ids.name, regionIndex: site?.regionIndex ?? -1, regionName: site?.regionName ?? '', locationIndex: -1, hasDungeon: true,
    climate: { worldClimate: climate.worldClimate, climateType: climate.climateType },
    mapTableData: { mapId: spawnedMapId(ids.salt, px, py), locationType: -1, dungeonType: 0, longitude: 0, latitude: 0 },
    exterior: { exteriorData: { locationId: ids.id } },
    dungeon: {
      recordElement: { header: { locationId: ids.id, unknown: 0 } },
      blocks: [{ x: 0, z: 0, blockName: ids.block, isStartingBlock: true, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0 }],
    },
    legendStage: { stage: ids.stage, key, px, py },
  };
}

/** Whether a location is the named stage's made level. */
export const isLegendStage = (/** @type {LegendStageIds} */ ids, /** @type {any} */ loc) =>
  loc?.legendStage?.stage === ids.stage && typeof loc?.legendStage?.key === 'string' && loc?.dungeon?.recordElement?.header?.locationId === ids.id;

const action0 = () => ({ flags: 0, nextObjectOffset: -1, previousObjectOffset: -1, axis: 0, duration: 0, magnitude: 0 });
const NO_MODEL = { xRotation: 0, yRotation: 0, zRotation: 0, modelIndex: 0, triggerFlagStartingLock: 0, soundIndex: 0, actionOffset: 0 };
const NO_FLAT = { position: 0, textureBitfield: 0, textureArchive: 0, textureRecord: 0, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0 };
const res = (/** @type {any} */ o = {}) => ({ modelResource: { ...NO_MODEL, actionResource: action0() }, flatResource: { ...NO_FLAT }, lightResource: { unknown1: 0, unknown2: 0, radius: 0 }, ...o });

/**
 * The block: classic models (`yaw` in degrees, turning as the dungeon turns a record), flats placed by their middle,
 * lights, then the start marker (editor flat 199.10). Positions in metres, dungeon axes.
 * @param {string} name
 * @param {{ models?: Array<{ id: number, at: readonly number[], yaw?: number }>, flats?: Array<{ archive: number, record: number, at: readonly number[] }>,
 *   lights?: Array<{ at: readonly number[], range: number }>, start: readonly number[] }} o
 */
export function legendStageBlock(name, { models = [], flats = [], lights = [], start }) {
  /** @type {any[]} */ const modelReferenceList = [];
  const refOf = new Map();
  /** @type {any[]} */ const objects = [];
  let pos = 1;
  const ref = (/** @type {number} */ id) => {
    if (!refOf.has(id)) { refOf.set(id, modelReferenceList.length); modelReferenceList.push({ modelId: String(id), modelIdNum: id, description: 'LGD' }); }
    return refOf.get(id);
  };
  const xyz = (/** @type {readonly number[]} */ at) => ({ xPos: units(at[0]), yPos: -units(at[1]), zPos: units(at[2]) });
  for (const m of models) {
    const yRotation = Math.round(-(m.yaw ?? 0) * (2048 / 360));
    objects.push({ type: 0x01, position: pos++, index: objects.length, ...xyz(m.at), resources: res({ modelResource: { ...NO_MODEL, yRotation, modelIndex: ref(m.id), actionResource: action0() } }) });
  }
  for (const f of flats) objects.push({ type: 0x03, position: pos++, index: objects.length, ...xyz(f.at), resources: res({ flatResource: { ...NO_FLAT, textureArchive: f.archive, textureRecord: f.record } }) });
  for (const l of lights) objects.push({ type: 0x02, position: pos++, index: objects.length, ...xyz(l.at), resources: res({ lightResource: { unknown1: 0, unknown2: 0, radius: Math.round(l.range / (3 * S)) } }) });
  // soundIndex 0 means no water and magnitude 0 means no castle.
  objects.push({ type: 0x03, position: pos++, index: objects.length, xPos: units(start[0]), yPos: -units(start[1] + 0.3), zPos: units(start[2]), resources: res({ flatResource: { ...NO_FLAT, textureArchive: 199, textureRecord: 10 } }) });
  return { name, position: 0, rdbBlock: { modelReferenceList, objectRootList: [{ rdbObjects: objects }] } };
}

/** The blocks file the dungeon pipeline reads: the real one, with the stage's block answered from `made`. */
export function legendStageBlocks(/** @type {LegendStageIds} */ ids, /** @type {any} */ real, /** @type {() => any} */ made) {
  /** @type {any} */ let block = null;
  return {
    getBlockIndex: (/** @type {string} */ name) => (name === ids.block ? ids.blockIndex : real ? real.getBlockIndex(name) : -1),
    getBlock: (/** @type {number} */ i) => (i === ids.blockIndex ? (block ??= made()) : real ? real.getBlock(i) : null),
  };
}

/** The world's transition record for an ask (`{ key, px, py, site? }`), or null. */
export function legendStageHit(/** @type {LegendStageIds} */ ids, /** @type {any} */ r, /** @type {any} */ blocks, /** @type {() => any} */ made) {
  if (!r || typeof r.key !== 'string' || !Number.isInteger(r.px) || !Number.isInteger(r.py)) return null;
  const site = r.site ?? null;
  const dfLocation = legendStageLocation(ids, { key: r.key, px: r.px, py: r.py, site });
  return { dfLocation, blocksFile: legendStageBlocks(ids, blocks, made), legendStage: ids.stage, climateBase: site?.climateBase ?? 2, season: site?.season ?? 0, group: `${ids.stage}:${r.key}`, door: null, dfBlock: null, recordIndex: -1 };
}

/**
 * Uploads a made model's painted pictures and stands it into a built context: drawn as a mover and, with `tris`,
 * walked on. Returns the GPU mesh (for `object.matrix` moves and the teardown), or null.
 * @param {any} ctx @param {any} renderer
 * @param {{ art: number, pictures: Record<string|number, any>, model: any, bucket?: string|null, label: string, matrix?: Float32Array|number[], noShadow?: boolean }} o
 */
export function standStageMesh(ctx, renderer, { art, pictures, model, bucket = null, label, matrix = identity(), noShadow = false }) {
  let mesh = null;
  try {
    for (const [rec, pic] of Object.entries(pictures)) renderer?.uploadTexture?.(art, Number(rec), pic);
    mesh = renderer?.createMesh?.(model) ?? null;
  } catch (e) { console.warn(`[${label}] the model would not build`, /** @type {any} */ (e)?.message ?? e); }
  /** @type {any} */ const draw = mesh ? { gpu: mesh, object: { matrix }, hidden: false, noShadow, texRemap: null } : null;
  if (draw) ctx.dynamicDraws?.push(draw);
  if (bucket && model.tris) {
    const seq = new Uint32Array(model.tris.length / 3);
    for (let k = 0; k < seq.length; k++) seq[k] = k;
    try { ctx.collider?.addMesh?.(bucket, model.tris, seq, identity()); } catch (e) { console.warn(`[${label}] its collider`, /** @type {any} */ (e)?.message ?? e); }
  }
  ctx.addTeardown?.(() => { try { if (mesh) renderer?.destroyMesh?.(mesh); } catch { } });
  return draw;
}

/** An exit door record for a made level: a box `w` x `h` standing at `at`, pressed from the side `normal` faces. */
export function legendStageExitDoor(/** @type {readonly number[]} */ at, /** @type {{ w: number, h: number }} */ size, /** @type {{ x: number, y: number, z: number }} */ normal) {
  return {
    matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, at[0], at[1], at[2], 1],
    centre: { x: 0, y: size.h / 2, z: 0 }, size: { x: size.w, y: size.h, z: 1 },
    normal,
    legendStage: true,
  };
}
