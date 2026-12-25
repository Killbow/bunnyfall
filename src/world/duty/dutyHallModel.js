// @ts-check
// BUNNYFALL: a Duty Finder hall (dutyHall.js) as the dungeon builds it: one registered model per block (its floors,
// walls, ceilings, pillars and built details in its duty's pictures) and one made RDB block per block, holding that model, the
// hall's torches and their lights, its foes' markers, the start marker and the classic way out. The blocks file a run
// is built from answers these blocks by name (dutyHallBlocks). Card: tools/codex/cards/duty-finder.md.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { registerCustomModel } from '../customModels.js';
import { DUTIES, dutyOf } from '../../net/duty/dutyLaw.js';
import { dutyHall, floorAt, hallOpening, hallRoute, frameOf, pitParts, HALL_SIDE, HALL_BLOCKS } from './dutyHall.js';
import { dutyLook } from './dutyLooks.js';
import { hallDress } from './dutyHallDress.js';

const S = 0.025;                          // metres per RDB unit (world/meshReader.js GLOBAL_SCALE)
const units = (/** @type {number} */ m) => Math.round(m / S);
const EXIT_DOOR_MODEL = 70300;            // the classic way out (world/rdbLayout.js EXIT_DOOR_MODEL_ID)
// Made block names are eight characters and `.RDB`, apart from every classic one; indices sit past every made level's.
export const DUTY_HALL_MODEL_BASE = 864400;
export const DUTY_HALL_BLOCK_INDEX_BASE = 901000;
export const dutyHallBlockName = (/** @type {number} */ k, /** @type {number} */ b) => `DUTYH${k}${b}.RDB`;
export const dutyHallModelId = (/** @type {number} */ k, /** @type {number} */ b) => DUTY_HALL_MODEL_BASE + k * 8 + b;

const sub = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] - b[0], a[1] - b[1]];
const key = (/** @type {{ a: number, r: number }} */ m) => m.a * 100 + m.r;
const BAND_OFF = 0.02;                    // lava seams and friezes stand this far off their wall
const VOID_DEPTH = 14;                    // a chasm's walls go this far down, with no floor (a fall is a fall)

/** A block's corner in world metres. @param {string} k @param {number} block */
const originOf = (k, block) => { const r = hallRoute(k)[block]; return [r.gx * HALL_SIDE, r.gz * HALL_SIDE]; };

/**
 * One block's model, in that block's own metres. `tris` is every triangle unindexed (for tests and probes).
 * @param {string} dutyKey @param {number} block
 */
export function dutyHallModel(dutyKey, block) {
  const hall = dutyHall(dutyKey);
  const kit = createMeshKit();
  if (!hall) return finish(kit);
  const look = /** @type {any} */ (dutyLook(dutyKey));
  const [ox, oz] = originOf(dutyKey, block);
  const L = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => [x - ox, y, z - oz];
  const { spaces } = hall;
  /** A quad of one picture, tiled by its size in metres: u along the wall, v up it. */
  const wallQuad = (/** @type {any} */ mat, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ la, /** @type {number} */ lb, /** @type {number} */ ha, /** @type {number} */ hb, /** @type {number[]} */ n, off = 0) => {
    const d = sub(b, a), len = Math.hypot(d[0], d[1]), dir = [d[0] / len, d[1] / len];
    const ua = (a[0] * dir[0] + a[1] * dir[1]) / mat.w, ub = (b[0] * dir[0] + b[1] * dir[1]) / mat.w;
    const A = [a[0] + n[0] * off, a[1] + n[1] * off], B = [b[0] + n[0] * off, b[1] + n[1] * off];
    kit.quad(key(mat), L(A[0], la, A[1]), L(B[0], lb, B[1]), L(B[0], hb, B[1]), L(A[0], ha, A[1]), [n[0], 0, n[1]], true,
      [[ua, la / mat.h], [ub, lb / mat.h], [ub, hb / mat.h], [ua, ha / mat.h]]);
  };
  /** A box of one picture (a lid picture on top, whole, when given); faces named in `skip` are left out. */
  const matBox = (/** @type {any} */ mat, /** @type {number[]} */ lo, /** @type {number[]} */ hi, /** @type {string[]} */ skip, /** @type {any} */ lid = null) => {
    const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
    const side = (/** @type {string} */ nm, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => { if (!skip.includes(nm)) wallQuad(mat, a, b, y0, y0, y1, y1, n); };
    side('nz', [x0, z0], [x1, z0], [0, -1]); side('pz', [x0, z1], [x1, z1], [0, 1]);
    side('nx', [x0, z0], [x0, z1], [-1, 0]); side('px', [x1, z0], [x1, z1], [1, 0]);
    const cap = (/** @type {number} */ y, /** @type {number} */ up, /** @type {any} */ m, /** @type {boolean} */ whole) => {
      const uv = (/** @type {number} */ x, /** @type {number} */ z) => (whole ? [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)] : [x / m.w, z / m.h]);
      kit.quad(key(m), L(x0, y, z0), L(x1, y, z0), L(x1, y, z1), L(x0, y, z1), [0, up, 0], true, [uv(x0, z0), uv(x1, z0), uv(x1, z1), uv(x0, z1)]);
    };
    if (!skip.includes('top')) cap(y1, 1, lid ?? mat, !!lid);
    if (!skip.includes('bottom')) cap(y0, -1, mat, false);
  };
  spaces.forEach((s, i) => {
    if (s.block !== block) return;
    const prev = spaces[i - 1] ?? null, next = spaces[i + 1] ?? null;
    const opens = [prev && hallOpening(prev, s), next && hallOpening(s, next)].filter(Boolean);
    const fl = (/** @type {number} */ x, /** @type {number} */ z) => floorAt(s, x, z), ce = (/** @type {number} */ x, /** @type {number} */ z) => floorAt(s, x, z) + s.h;
    const c = s.chamfer, pit = s.pit;
    const bottom = pit ? s.y0 - (pit.kind === 'void' ? VOID_DEPTH : pit.depth ?? 0.5) : 0;
    const wlo = pit ? () => bottom : fl;   // a room with a sunk floor has its walls go down to the bottom
    // The outline seen from above (x east, z south).
    const poly = c > 0
      ? [[s.x0, s.z0 + c], [s.x0 + c, s.z0], [s.x1 - c, s.z0], [s.x1, s.z0 + c], [s.x1, s.z1 - c], [s.x1 - c, s.z1], [s.x0 + c, s.z1], [s.x0, s.z1 - c]]
      : [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]];
    const mid = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
    /** A wall from `a` to `b` (outline points), from `lo` to `hi`, facing the room; `band` adds the look's seams. */
    const face = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {(x: number, z: number) => number} */ lo, /** @type {(x: number, z: number) => number} */ hi, band = true) => {
      const la = lo(a[0], a[1]), lb = lo(b[0], b[1]), ha = hi(a[0], a[1]), hb = hi(b[0], b[1]);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01 || (ha - la < 0.01 && hb - lb < 0.01)) return;
      const d = sub(b, a), len = Math.hypot(d[0], d[1]);
      let n = [-d[1] / len, d[0] / len];
      const toMid = sub(mid, a);
      if (n[0] * toMid[0] + n[1] * toMid[1] < 0) n = [-n[0], -n[1]];
      wallQuad(s.wall, a, b, la, lb, ha, hb, n);
      if (!band) return;
      if (look.lava) wallQuad(look.lava.mat, a, b, la, lb, la + look.lava.band, lb + look.lava.band, n, BAND_OFF);
      if (look.mat.frieze && s.kind !== 'corridor') wallQuad(look.mat.frieze, a, b, ha - 1.6, hb - 1.6, ha, hb, n, BAND_OFF);
    };
    /** A wall on one of the box's sides, with the doorway of an opening in that plane cut out of it. */
    const sideWall = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {'x'|'z'} */ axis, /** @type {number} */ at) => {
      const o = opens.find((q) => q && q.axis === axis && Math.abs(q.at - at) < 1e-6);
      if (!o) { face(a, b, wlo, ce); return; }
      const t = axis === 'x' ? 1 : 0, lo = Math.min(a[t], b[t]), hi = Math.max(a[t], b[t]);
      const P = (/** @type {number} */ v) => (axis === 'x' ? [at, v] : [v, at]);
      if (o.lo > lo + 0.01) face(P(lo), P(o.lo), wlo, ce);
      if (o.hi < hi - 0.01) face(P(o.hi), P(hi), wlo, ce);
      const top = o.y + o.h;
      face(P(Math.max(lo, o.lo)), P(Math.min(hi, o.hi)), () => top, ce, false);
    };
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      if (a[0] === b[0] && (a[0] === s.x0 || a[0] === s.x1)) sideWall(a, b, 'x', a[0]);
      else if (a[1] === b[1] && (a[1] === s.z0 || a[1] === s.z1)) sideWall(a, b, 'z', a[1]);
      else face(a, b, wlo, ce);
    }
    // Floor and ceiling: fans over the outline, or the pieces of a sunk floor and a lifted ceiling.
    const T = (/** @type {number[]} */ p, /** @type {any} */ m) => [(p[0] - ox) / m.w, (p[1] - oz) / m.h];
    const fan = (/** @type {number[][]} */ pts, /** @type {any} */ m, /** @type {(p: number[]) => number} */ yAt, /** @type {number} */ up) => {
      const q = pts.filter((p, j) => j === 0 || Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) > 1e-6);
      for (let k = 1; k + 1 < q.length; k++) kit.tri(key(m), L(q[0][0], yAt(q[0]), q[0][1]), L(q[k][0], yAt(q[k]), q[k][1]), L(q[k + 1][0], yAt(q[k + 1]), q[k + 1][1]), [0, up, 0], true, T(q[0], m), T(q[k], m), T(q[k + 1], m));
    };
    const fr = frameOf(s);
    const rect = (/** @type {number[]} */ [u0, u1, v0, v1]) => [fr.at(u0, v0), fr.at(u1, v0), fr.at(u1, v1), fr.at(u0, v1)];
    if (pit) {
      const parts = /** @type {any} */ (pitParts(s)), sunkMat = pit.mat ?? look.lava?.mat ?? s.floor;
      for (const r of [...parts.landings, ...(parts.walk ? [parts.walk] : [])]) fan(rect(r), s.floor, () => s.y0, 1);
      if (pit.kind !== 'void') for (const r of parts.sunk) fan(rect(r), sunkMat, () => bottom, 1);
      // The sides of the sunk parts: the landings' edges and the walkway's sides, from the bottom up to the floor.
      const side = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => wallQuad(s.wall, a, b, bottom, bottom, s.y0, s.y0, n);
      const vn = (/** @type {number} */ sg) => (s.axis === 'x' ? [0, sg] : [sg, 0]), un = (/** @type {number} */ sg) => (s.axis === 'x' ? [sg, 0] : [0, sg]);
      for (const [u0, u1, v0, v1] of parts.sunk) {
        side(fr.at(u0, v0), fr.at(u0, v1), un(1));
        side(fr.at(u1, v0), fr.at(u1, v1), un(-1));
      }
      if (parts.walk) {
        const [u0, u1, v0, v1] = parts.walk;
        side(fr.at(u0, v0), fr.at(u1, v0), vn(-1));
        side(fr.at(u0, v1), fr.at(u1, v1), vn(1));
      }
    } else fan(poly, s.floor, (p) => fl(p[0], p[1]), 1);
    if (s.lantern > 0) {
      // A lifted middle: the ceiling round it, a shaft up and a higher ceiling (a vault or a lantern).
      const m = Math.max(c, 3), ix0 = s.x0 + m, ix1 = s.x1 - m, iz0 = s.z0 + m, iz1 = s.z1 - m, top = s.y0 + s.h, hi = top + s.lantern;
      const yc = () => top;
      fan([[ix0, s.z0], [ix1, s.z0], [ix1, iz0], [ix0, iz0]], s.ceiling, yc, -1);
      fan([[ix0, iz1], [ix1, iz1], [ix1, s.z1], [ix0, s.z1]], s.ceiling, yc, -1);
      fan([[s.x0, iz0], [ix0, iz0], [ix0, iz1], [s.x0, iz1]], s.ceiling, yc, -1);
      fan([[ix1, iz0], [s.x1, iz0], [s.x1, iz1], [ix1, iz1]], s.ceiling, yc, -1);
      fan([[s.x0, s.z0 + c], [s.x0 + c, s.z0], [ix0, s.z0], [ix0, iz0], [s.x0, iz0]], s.ceiling, yc, -1);
      fan([[s.x1 - c, s.z0], [s.x1, s.z0 + c], [s.x1, iz0], [ix1, iz0], [ix1, s.z0]], s.ceiling, yc, -1);
      fan([[s.x1, s.z1 - c], [s.x1 - c, s.z1], [ix1, s.z1], [ix1, iz1], [s.x1, iz1]], s.ceiling, yc, -1);
      fan([[s.x0 + c, s.z1], [s.x0, s.z1 - c], [s.x0, iz1], [ix0, iz1], [ix0, s.z1]], s.ceiling, yc, -1);
      const shaft = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => wallQuad(s.wall, a, b, top, top, hi, hi, n);
      shaft([ix0, iz0], [ix1, iz0], [0, 1]); shaft([ix0, iz1], [ix1, iz1], [0, -1]);
      shaft([ix0, iz0], [ix0, iz1], [1, 0]); shaft([ix1, iz0], [ix1, iz1], [-1, 0]);
      fan([[ix0, iz0], [ix1, iz0], [ix1, iz1], [ix0, iz1]], s.ceiling, () => hi, -1);
    } else fan(poly, s.ceiling, (p) => ce(p[0], p[1]), -1);
    for (const [x, z, w, ph] of s.pillars) {
      const y = fl(x, z);
      matBox(look.mat.pillar, [x - w, y, z - w], [x + w, ph ? y + ph : y + s.h, z + w], ph ? ['bottom'] : ['top', 'bottom']);
    }
  });
  // The look's built details (dutyHallDress.js) whose middle is in this block.
  const inBlock = (/** @type {number} */ x, /** @type {number} */ z) => x >= ox && x < ox + HALL_SIDE && z >= oz && z < oz + HALL_SIDE;
  const dress = hallDress(dutyKey, spaces);
  for (const bx of dress.boxes) if (inBlock((bx.lo[0] + bx.hi[0]) / 2, (bx.lo[2] + bx.hi[2]) / 2)) matBox(bx.mat, bx.lo, bx.hi, bx.skip, bx.lid ?? null);
  for (const p of dress.panels) {
    const c = [(p.p[0][0] + p.p[2][0]) / 2, (p.p[0][2] + p.p[2][2]) / 2];
    if (!inBlock(c[0], c[1])) continue;
    const Q = (/** @type {number[]} */ q) => L(q[0], q[1], q[2]);
    kit.quad(key(p.mat), Q(p.p[0]), Q(p.p[1]), Q(p.p[2]), Q(p.p[3]), p.n, true, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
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
  const [ox, oz] = originOf(key, block);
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
      flat(199, 10, hall.arrive[0] - ox, hall.arrive[1], hall.arrive[2] - oz);
      model(EXIT_DOOR_MODEL, hall.exitDoor[0] + 0.05 - ox, hall.exitDoor[1], hall.exitDoor[2] - oz);
    }
    const inBlock = (/** @type {number} */ x, /** @type {number} */ z) => x >= ox && x < ox + HALL_SIDE && z >= oz && z < oz + HALL_SIDE;
    for (const f of hall.flats) {
      if (!inBlock(f.x, f.z)) continue;
      flat(f.archive, f.record, f.x - ox, f.y, f.z - oz);
      // A light just over a standing flame, or at the foot of a hanging one (never up in the ceiling).
      if (f.light) light(f.x - ox, f.hang ? f.y - f.half + 0.3 : f.y + f.half + 0.4, f.z - oz, f.light);
    }
    // Foes are fixed markers (editor flat 199.16) naming their own kind.
    for (const e of hall.foes) if (inBlock(e.x, e.z)) flat(199, 16, e.x - ox, e.y, e.z - oz, { factionOrMobileId: e.mobileType });
  }
  return { name, position: 0, rdbBlock: { modelReferenceList, objectRootList: [{ rdbObjects: objects }] } };
}

/** The blocks of a duty's row, in the dungeon's own form (a location's `dungeon.blocks`). @param {string} key */
export function dutyHallRows(key) {
  const k = DUTIES.findIndex((d) => d.key === key), route = hallRoute(key);
  return Array.from({ length: HALL_BLOCKS }, (_, b) => ({
    x: route[b].gx, z: route[b].gz, blockName: dutyHallBlockName(k, b), isStartingBlock: b === 0, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0,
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
