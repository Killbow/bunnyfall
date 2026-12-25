// @ts-check
// BUNNYFALL: a Duty Finder hall (dutyHall.js) as the dungeon builds it: one registered model per block (its floors,
// walls, ceilings and pillars in classic dungeon pictures) and one made RDB block per block, holding that model, the
// hall's torches and their lights, its foes' markers, the start marker and the classic way out. The blocks file a run
// is built from answers these blocks by name (dutyHallBlocks). Card: tools/codex/cards/duty-finder.md.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { registerCustomModel } from '../customModels.js';
import { DUTIES, dutyOf } from '../../net/duty/dutyLaw.js';
import { dutyHall, floorAt, hallOpening, HALL_SIDE, HALL_BLOCKS, HALL_REC, HALL_TILE_M } from './dutyHall.js';

const S = 0.025;                          // metres per RDB unit (world/meshReader.js GLOBAL_SCALE)
const units = (/** @type {number} */ m) => Math.round(m / S);
const EXIT_DOOR_MODEL = 70300;            // the classic way out (world/rdbLayout.js EXIT_DOOR_MODEL_ID)
// Made block names are eight characters and `.RDB`, apart from every classic one; indices sit past every made level's.
export const DUTY_HALL_MODEL_BASE = 864400;
export const DUTY_HALL_BLOCK_INDEX_BASE = 901000;
export const dutyHallBlockName = (/** @type {number} */ k, /** @type {number} */ b) => `DUTYH${k}${b}.RDB`;
export const dutyHallModelId = (/** @type {number} */ k, /** @type {number} */ b) => DUTY_HALL_MODEL_BASE + k * 8 + b;

const sub = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] - b[0], a[1] - b[1]];

/**
 * One block's model, in that block's own metres. `tris` is every triangle unindexed (for tests and probes).
 * @param {string} key @param {number} block
 */
export function dutyHallModel(key, block) {
  const hall = dutyHall(key);
  const kit = createMeshKit();
  if (!hall) return finish(kit);
  const ox = block * HALL_SIDE;
  const { spaces } = hall;
  spaces.forEach((s, i) => {
    if (s.block !== block) return;
    const prev = spaces[i - 1] ?? null, next = spaces[i + 1] ?? null;
    const westOpen = prev ? hallOpening(prev, s) : null, eastOpen = next ? hallOpening(s, next) : null;
    const wall = s.tex * 100 + (s.kind === 'corridor' ? HALL_REC.wall : HALL_REC.wallAlt);
    const fl = (/** @type {number} */ x) => floorAt(s, x), ce = (/** @type {number} */ x) => floorAt(s, x) + s.h;
    const c = s.chamfer;
    // The outline, counter-clockwise seen from above (x east, z south).
    const poly = c > 0
      ? [[s.x0, s.z0 + c], [s.x0 + c, s.z0], [s.x1 - c, s.z0], [s.x1, s.z0 + c], [s.x1, s.z1 - c], [s.x1 - c, s.z1], [s.x0 + c, s.z1], [s.x0, s.z1 - c]]
      : [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]];
    const mid = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
    const L = (/** @type {number[]} */ p, /** @type {number} */ y) => [p[0] - ox, y, p[1]];
    /** A wall from `a` to `b` (outline points), from `lo(x)` to `hi(x)`, facing the room. */
    const face = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {(x: number) => number} */ lo, /** @type {(x: number) => number} */ hi) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01 || (hi(a[0]) - lo(a[0]) < 0.01 && hi(b[0]) - lo(b[0]) < 0.01)) return;
      const d = sub(b, a), len = Math.hypot(d[0], d[1]), dir = [d[0] / len, d[1] / len];
      let n = [-dir[1], dir[0]];
      const toMid = sub(mid, a);
      if (n[0] * toMid[0] + n[1] * toMid[1] < 0) n = [-n[0], -n[1]];
      const ua = (a[0] * dir[0] + a[1] * dir[1]) / HALL_TILE_M, ub = (b[0] * dir[0] + b[1] * dir[1]) / HALL_TILE_M;
      const V = (/** @type {number} */ y) => y / HALL_TILE_M;
      kit.quad(wall, L(a, lo(a[0])), L(b, lo(b[0])), L(b, hi(b[0])), L(a, hi(a[0])), [n[0], 0, n[1]], true,
        [[ua, V(lo(a[0]))], [ub, V(lo(b[0]))], [ub, V(hi(b[0]))], [ua, V(hi(a[0]))]]);
    };
    /** An end wall (west or east) with the doorway cut out of it. */
    const endWall = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {{ z0: number, z1: number, y: number, h: number } | null} */ o) => {
      if (!o) { face(a, b, fl, ce); return; }
      const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]), x = a[0];
      if (o.z0 > lo + 0.01) face([x, lo], [x, o.z0], fl, ce);
      if (o.z1 < hi - 0.01) face([x, o.z1], [x, hi], fl, ce);
      const top = o.y + o.h;
      if (ce(x) > top + 0.01) face([x, Math.max(lo, o.z0)], [x, Math.min(hi, o.z1)], () => top, ce);
    };
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      if (a[0] === s.x0 && b[0] === s.x0) endWall(a, b, westOpen);
      else if (a[0] === s.x1 && b[0] === s.x1) endWall(a, b, eastOpen);
      else face(a, b, fl, ce);
    }
    // Floor and ceiling: fans over the outline.
    const T = (/** @type {number[]} */ p) => [(p[0] - ox) / HALL_TILE_M, p[1] / HALL_TILE_M];
    for (let k = 1; k + 1 < poly.length; k++) {
      const p0 = poly[0], p1 = poly[k], p2 = poly[k + 1];
      kit.tri(s.tex * 100 + HALL_REC.floor, L(p0, fl(p0[0])), L(p1, fl(p1[0])), L(p2, fl(p2[0])), [0, 1, 0], true, T(p0), T(p1), T(p2));
      kit.tri(s.tex * 100 + HALL_REC.ceiling, L(p0, ce(p0[0])), L(p1, ce(p1[0])), L(p2, ce(p2[0])), [0, -1, 0], true, T(p0), T(p1), T(p2));
    }
    for (const [x, z, w] of s.pillars) {
      kit.box(s.tex * 100 + HALL_REC.wall, [x - w - ox, fl(x), z - w], [x + w - ox, ce(x), z + w], { skip: ['top', 'bottom'], uvScale: 1 / HALL_TILE_M });
    }
  });
  return finish(kit);
}

/** The kit's buckets as a model: each bucket key is archive * 100 + record. @param {any} kit */
function finish(kit) {
  const m = kit.pack(0);
  const subMeshes = m.subMeshes.map((/** @type {any} */ s) => ({ ...s, textureArchive: Math.floor(s.textureRecord / 100), textureRecord: s.textureRecord % 100 }));
  const tris = new Float32Array(m.indices.length * 3);
  m.indices.forEach((/** @type {number} */ k, /** @type {number} */ j) => { tris[j * 3] = m.positions[k * 3]; tris[j * 3 + 1] = m.positions[k * 3 + 1]; tris[j * 3 + 2] = m.positions[k * 3 + 2]; });
  return { positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, subMeshes, doors: [], tris };
}

const action0 = () => ({ flags: 0, nextObjectOffset: -1, previousObjectOffset: -1, axis: 0, duration: 0, magnitude: 0 });
const NO_MODEL = { xRotation: 0, yRotation: 0, zRotation: 0, modelIndex: 0, triggerFlagStartingLock: 0, soundIndex: 0, actionOffset: 0 };
const NO_FLAT = { position: 0, textureBitfield: 0, textureArchive: 0, textureRecord: 0, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0 };
const res = (/** @type {any} */ o = {}) => ({ modelResource: { ...NO_MODEL, actionResource: action0() }, flatResource: { ...NO_FLAT }, lightResource: { unknown1: 0, unknown2: 0, radius: 0 }, ...o });

/** One made block of a duty's hall: its model, flats and lights, foe markers, and in block 0 the start and the way out.
 *  @param {string} key @param {number} block */
export function dutyHallBlock(key, block) {
  const k = DUTIES.findIndex((d) => d.key === key);
  const hall = dutyHall(key);
  const name = dutyHallBlockName(k, block);
  /** @type {any[]} */ const modelReferenceList = [];
  /** @type {any[]} */ const objects = [];
  let pos = 1;
  const ox = block * HALL_SIDE;
  const ref = (/** @type {number} */ id) => {
    let i = modelReferenceList.findIndex((r) => r.modelIdNum === id);
    if (i < 0) { i = modelReferenceList.length; modelReferenceList.push({ modelId: String(id), modelIdNum: id, description: 'DTY' }); }
    return i;
  };
  const model = (/** @type {number} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => objects.push({ type: 0x01, position: pos++, index: objects.length, xPos: units(x), yPos: -units(y), zPos: units(z), resources: res({ modelResource: { ...NO_MODEL, modelIndex: ref(id), actionResource: action0() } }) });
  const flat = (/** @type {number} */ a, /** @type {number} */ r, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, o = {}) => objects.push({ type: 0x03, position: pos++, index: objects.length, xPos: units(x), yPos: -units(y), zPos: units(z), resources: res({ flatResource: { ...NO_FLAT, textureArchive: a, textureRecord: r, ...o } }) });
  const light = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ range) => objects.push({ type: 0x02, position: pos++, index: objects.length, xPos: units(x), yPos: -units(y), zPos: units(z), resources: res({ lightResource: { unknown1: 0, unknown2: 0, radius: Math.round(range / (3 * S)) } }) });
  if (hall) {
    model(dutyHallModelId(k, block), 0, 0, 0);
    if (block === 0) {
      // The start marker is editor flat 199.10: soundIndex 0 means no water, magnitude 0 no castle.
      flat(199, 10, hall.arrive[0], hall.arrive[1], hall.arrive[2]);
      model(EXIT_DOOR_MODEL, hall.exitDoor[0] + 0.05, hall.exitDoor[1], hall.exitDoor[2]);
    }
    const inBlock = (/** @type {number} */ x) => x >= ox && x < ox + HALL_SIDE;
    for (const f of hall.flats) {
      if (!inBlock(f.x)) continue;
      flat(f.archive, f.record, f.x - ox, f.y, f.z);
      light(f.x - ox, f.y + f.half + 0.4, f.z, f.light);
    }
    // Foes are fixed markers (editor flat 199.16) naming their own kind.
    for (const e of hall.foes) if (inBlock(e.x)) flat(199, 16, e.x - ox, e.y, e.z, { factionOrMobileId: e.mobileType });
  }
  return { name, position: 0, rdbBlock: { modelReferenceList, objectRootList: [{ rdbObjects: objects }] } };
}

/** The blocks of a duty's row, in the dungeon's own form (a location's `dungeon.blocks`). @param {string} key */
export function dutyHallRows(key) {
  const k = DUTIES.findIndex((d) => d.key === key);
  return Array.from({ length: HALL_BLOCKS }, (_, b) => ({
    x: b, z: 0, blockName: dutyHallBlockName(k, b), isStartingBlock: b === 0, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0,
  }));
}

let registered = false;
/** Registers every duty's hall models, once (they are built when first drawn). */
export function registerDutyHallModels() {
  if (registered) return;
  registered = true;
  DUTIES.forEach((d, k) => { for (let b = 0; b < HALL_BLOCKS; b++) registerCustomModel(dutyHallModelId(k, b), () => dutyHallModel(d.key, b)); });
}

/**
 * The blocks file a run is built from: the duty halls' made blocks by name, every other name from the real file.
 * @param {any} real
 */
export function dutyHallBlocks(real) {
  registerDutyHallModels();
  /** @type {Map<number, any>} */ const made = new Map();
  const indexOf = (/** @type {string} */ name) => {
    const m = /^DUTYH(\d)(\d)\.RDB$/.exec(String(name));
    if (!m || !DUTIES[Number(m[1])] || Number(m[2]) >= HALL_BLOCKS) return -1;
    return DUTY_HALL_BLOCK_INDEX_BASE + Number(m[1]) * 8 + Number(m[2]);
  };
  return {
    getBlockIndex: (/** @type {string} */ name) => { const i = indexOf(name); return i >= 0 ? i : real ? real.getBlockIndex(name) : -1; },
    getBlock: (/** @type {number} */ i) => {
      if (i >= DUTY_HALL_BLOCK_INDEX_BASE && i < DUTY_HALL_BLOCK_INDEX_BASE + DUTIES.length * 8) {
        if (!made.has(i)) { const k = Math.floor((i - DUTY_HALL_BLOCK_INDEX_BASE) / 8), b = (i - DUTY_HALL_BLOCK_INDEX_BASE) % 8; made.set(i, dutyHallBlock(DUTIES[k].key, b)); }
        return made.get(i);
      }
      return real ? real.getBlock(i) : null;
    },
  };
}

export const dutyHallOf = (/** @type {any} */ loc) => (dutyOf(loc?.duty?.key) ? dutyHall(loc.duty.key) : null);
