// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): THE CAVERN'S PLAN - a deep cavern as regions of big halls and small grottos
// joined by tunnels that wind in three dimensions (they climb before they drop), with ledges off the halls, rock pillars,
// loose rocks blocking the way into each deeper region, and the den at the bottom. It keeps today's MineLayout shape
// (sections = regions, chambers = areas, tunnels, rails, mouth), so the mine's brain, its veins, the haul receipts and
// the account service read it as they read a dome mine; the extras (`gen`, `kind`, `lobes`, `pillars`, `rocks`, `den`,
// `halls`, `bounds`) are the cavern's own. It is a pure function of (mine id, reset), so the page, the relay and the
// account service draw its rolls in the same order. The rock's shape is the page's alone (src/world/mine/cavernField.js).
import { gateHash } from '../gateLaw.js';
import { mineSignatureOre } from './mineRegions.js';
import { mineOresAt, mineIsRich, mineRichOre } from './mineDepthOres.js';
import { mSin, mCos, mAtan2, mAcos, mHyp } from './mineMath.js';
import { tierOfRegion } from './mineTiers.js';

export const CAVERN_REGIONS = Object.freeze([4, 6]);
export const CAVERN_AREAS = Object.freeze([2, 4]);
export const CAVERN_HALL_R = Object.freeze([14, 26]);
export const CAVERN_HALL_H = Object.freeze([10, 22]);
export const CAVERN_GROTTO_R = Object.freeze([6, 10]);
// BUNNYFALL (2026-12-03, cavern boss): the den is Vaskarra's arena (src/net/mine/mineWidowLaw.js) - round, its wall
// straight up and calm for CAVERN_DEN_WALL_M (src/world/mine/cavernField.js), so she stops where the plan's wall is.
export const CAVERN_DEN_R = Object.freeze([18, 22]);
export const CAVERN_DEN_H = 14;
export const CAVERN_DEN_WALL_M = 4;
// the den's rope stands this far in from where its tunnel meets its floor
const DEN_ROPE_IN_M = 4;
export const CAVERN_LOBES = Object.freeze([1, 3]);
export const CAVERN_PILLARS = Object.freeze([0, 3]);
export const CAVERN_TUNNEL_R = Object.freeze([2.4, 3.4]);
export const CAVERN_DROP_M = Object.freeze([8, 30]);
export const CAVERN_MAX_GRADE = 0.5;
export const CAVERN_HOLES = Object.freeze([2, 4]);
export const CAVERN_ROCK_HP = Object.freeze([60, 90, 120, 160, 200, 240]);
const ABYSS_RICH_KEY = 0x7a11;

/**
 * BUNNYFALL (2026-12-12, depth tiers): the ores a cavern's region `i` holds. A rich mine's last region holds its rich
 * ore alone; otherwise a region holds at least its tier's band (mineTiers.js: the Abyss always has platinum), and a
 * quarter of the Abyss regions also hold the mine's rich ore (a roll of its own, so no other roll moves).
 * @param {number} mineId @param {number} reset @param {number} i @param {number} regionCount
 */
export function cavernZoneOres(mineId, reset, i, regionCount) {
  if (mineIsRich(mineId, reset) && i === regionCount - 1) return [mineRichOre(mineId, reset)];
  const tier = tierOfRegion(i, regionCount), band = mineOresAt(Math.max(i, tier * 2));
  return tier === 2 && gateHash(mineId, reset, ABYSS_RICH_KEY, i) % 4 === 0 ? [...band, mineRichOre(mineId, reset)] : band;
}
export const CAVERN_ROCKS_MAX = 16;
export const CAVERN_WALLS = Object.freeze([6, 12]);
export const CAVERN_GAP_M = Object.freeze([18, 40]);
export const CAVERN_CLIMB_M = 4;
export const CAVERN_CLEAR_M = 3;
export const CAVERN_LEDGE_M = Object.freeze([3, 6]);
export const CAVERN_TURN = 110 * Math.PI / 180;
// BUNNYFALL (2026-12-03, cavern shapes): hall kinds (docs/archive/superpowers/specs/2026-12-03-cavern-shapes-design.md). A drop
// a player may jump is at most CAVERN_JUMP_M (about 15 damage); taller faces are climbed, with rest points at most
// CAVERN_REST_M apart.
export const CAVERN_JUMP_M = 8;
export const CAVERN_REST_M = 8;
export const CAVERN_SHAPES = Object.freeze(/** @type {const} */ (['bubble', 'chimney', 'ravine', 'terrace', 'sinkhole']));
export const CAVERN_SHAPE_WEIGHTS = Object.freeze([0.2, 0.2, 0.2, 0.2, 0.2]);
export const CAVERN_HOLES_MAX = 8;
export const CAVERN_TIERS = Object.freeze([1, 2]);
export const CAVERN_TIER_DROP_M = Object.freeze([4, CAVERN_JUMP_M]);
const BUILT_SHAPES = new Set(['bubble', 'terrace', 'chimney', 'ravine', 'sinkhole']);
const SHAPE_REACH = Object.freeze(/** @type {Record<string, number>} */ ({ terrace: 2.2, ravine: 1.25 }));
const TIER_AT = 0.75;
const TIER_NEXT = 0.55;
const TIER_R = 0.5;
const EDGE_M = 2.5;
// a lip's middle stands this far back from its edge: its rail (1 m wide, src/world/mine/cavernField.js) starts just behind it
const LIP_IN_M = 1.1;
// and a spot to stand (a hole, a landing, a lamp, a wall slot) keeps this clear of a lip's line
const LIP_CLEAR_M = 1.8;
const TIER_RAMP_GAP_M = 3.5;
// A chimney: a narrow, tall vertical-walled hall; shelves (rock slabs) spiral up its wall, the lowest reached by a ramp
// cut into the wall, the others climbed between.
export const CAVERN_CHIMNEY_R = Object.freeze([8, 10.5]);
export const CAVERN_CHIMNEY_H = Object.freeze([28, 36]);
const SHELF_R = 3;
const SHELF_OUT = -0.5;
// BUNNYFALL (2026-12-03, cavern shapes; review I1): the level end of a chimney's ramp, under its first shelf's rim
const SHELF_LEVEL_M = 1.5;
const SHELF_T = 1.2;
const SHELF_FIRST_M = Object.freeze([3.5, 5.5]);
const SHELF_STEP_M = Object.freeze([5, 7]);
const GROOVE_IN = 1.6;
// A ravine: a long vertical-walled hall with a crack along one long wall, `tiers[0]` deeper; the walkway beside it is the
// main floor, and a ramp cut round the crack's far tip goes down into it.
export const CAVERN_RAVINE_LONG = Object.freeze([32, 42]);
export const CAVERN_RAVINE_WIDE = Object.freeze([9.5, 12]);
const RAVINE_WALL_M = Object.freeze([7, 10]);
const CRACK_LONG = Object.freeze([0.45, 0.6]);
const CRACK_WIDE = 0.38;
// A sinkhole: a wide hall whose floor opens, by a shaft flush with one side of a lower room under its middle, onto that
// room - the hall's own lower floor, `tiers[0]` down, where its tunnels onward leave. A helical ramp winds down round
// the lower room through the rock; the shaft is climbed, its face rested every CAVERN_REST_M or less.
export const CAVERN_SINK_M = Object.freeze([15, 40]);
const SINK_HALL_R = Object.freeze([18, 26]);
const SINK_SHAFT_R = Object.freeze([3.5, 5]);
const SINK_BELOW_R = Object.freeze([6, 8.5]);
const SINK_BELOW_H = 7;
const REST_R = 2;
const REST_T = 2;
// A rest ledge's middle stands this far into the shaft (its back in the wall), and a climb face keeps this clear of doors.
const REST_IN_M = 0.5;
const FACE_CLEAR_M = 2.5;
// Stalactites: how long, how high their tips stay over a floor, how deep their roots sit in the roof, and their own keys.
export const CAVERN_DRIP_LEN = Object.freeze([1.2, 3.5]);
export const CAVERN_DRIP_CLEAR_M = 3;
const DRIP_ROOT_M = 0.4;
const DRIP_KEY = 1 << 22;
// The mine aims for its den this deep; a zone's drop shares out what is left, and the den's tunnel makes up the rest.
export const CAVERN_DEPTH_M = Object.freeze([135, 185]);
// A ramp cut down from its floor is a trench this deep at most (src/world/mine/cavernField.js), then a roofed tunnel.
export const CAVERN_TRENCH_M = 5.6;

const TAU = Math.PI * 2;
const FIRST_ROLL = 16;
const WEAK_SHARE = 0.3;
const EXTRA_HALL = 0.3;
const SIDE_GROTTO = 0.5;
const DOOR_IN = 0.75;
const PT_STEP_M = 2;
const WOBBLE_M = 5;
const PLAN_GRADE = 0.4;
const LEVEL_M = 3;
const WALL_Y = 1;
const HOLE_WALL_M = 3;
export const CAVERN_RAMP_R = 2.4;
// a trench's lips stand back from its line past the widest its walls wobble (src/world/mine/cavernField.js)
export const TRENCH_LIP_OFF_M = CAVERN_RAMP_R + 1.7;
const MOUTH = Object.freeze({ id: 'mouth', x: 0, y: 0, z: 0, rx: 0, rz: 0, h: 5, reach: 4, lo: 0, wallH: 0 });
const REACH = Object.freeze({ hall: 1.6, grotto: 1.1, den: 1.1 });

/**
 * @typedef {{ c: number[], rx: number, rz: number, h: number, ramp: number[][]|null }} CavernLobe
 * @typedef {{ a: number[], b: number[], r: number }} CavernPillar
 * @typedef {{ i: number, s: number, tunnel: number, at: number[], dir: number[], r: number, hp: number, side: boolean, seal?: number }} CavernRock
 *   seal: a Society seal into tier 1 (Deep) or 2 (Abyss), or between the den and the Abyss (mineTiers.js)
 * @typedef {{ id: string, kind: 'hall'|'grotto'|'den', side: boolean, x: number, y: number, z: number, rx: number, rz: number, h: number, reach: number, ends: Array<{ ang: number, r: number }>, lo: number, shape: string, tiers: number[], wallH: number, out?: { y: number, r: number } }} Area
 * @typedef {{ from: string, to: string, pts: number[][], r: number }} Tube
 */

const sq = (/** @type {number} */ v) => v * v;
const cm = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const cmAll = (/** @type {number[]} */ p) => p.map(cm);
const widest = (/** @type {{ rx: number, rz: number }} */ c) => Math.max(c.rx, c.rz);
const rim = (/** @type {number} */ rx, /** @type {number} */ rz, /** @type {number} */ ux, /** @type {number} */ uz) => 1 / Math.sqrt(sq(ux / rx) + sq(uz / rz));
const insideEllipse = (/** @type {Area} */ c, /** @type {number} */ x, /** @type {number} */ z, s = 1) => sq((x - c.x) / (c.rx * s)) + sq((z - c.z) / (c.rz * s)) < 1;
function angleApart(/** @type {number} */ a, /** @type {number} */ b) {
  let d = (a - b) % TAU;
  if (d < 0) d += TAU;
  return Math.min(d, TAU - d);
}
function segmentDistance(/** @type {number} */ px, /** @type {number} */ pz, /** @type {number} */ ax, /** @type {number} */ az, /** @type {number} */ bx, /** @type {number} */ bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return mHyp(px - (ax + dx * t), pz - (az + dz * t));
}
/**
 * @template T
 * @param {T} o
 * @returns {T}
 */
function freezeDeep(o) {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o)) freezeDeep(v);
    Object.freeze(o);
  }
  return o;
}
/** Points about PT_STEP_M apart along a 2D Catmull-Rom curve through `ctrl`, with their arc lengths. */
function curve(/** @type {number[][]} */ ctrl) {
  const p = [
    [2 * ctrl[0][0] - ctrl[1][0], 2 * ctrl[0][1] - ctrl[1][1]], ...ctrl,
    [2 * ctrl[ctrl.length - 1][0] - ctrl[ctrl.length - 2][0], 2 * ctrl[ctrl.length - 1][1] - ctrl[ctrl.length - 2][1]],
  ];
  const dense = [ctrl[0].slice()];
  for (let s = 1; s < p.length - 2; s++) for (let q = 1; q <= 16; q++) {
    const t = q / 16, t2 = t * t, t3 = t2 * t;
    dense.push([0, 1].map((i) => 0.5 * (2 * p[s][i] + (p[s + 1][i] - p[s - 1][i]) * t
      + (2 * p[s - 1][i] - 5 * p[s][i] + 4 * p[s + 1][i] - p[s + 2][i]) * t2
      + (3 * p[s][i] - p[s - 1][i] - 3 * p[s + 1][i] + p[s + 2][i]) * t3)));
  }
  const along = [0];
  for (let q = 1; q < dense.length; q++) along.push(along[q - 1] + mHyp(dense[q][0] - dense[q - 1][0], dense[q][1] - dense[q - 1][1]));
  const total = along[along.length - 1];
  const n = Math.max(1, Math.ceil(total / PT_STEP_M));
  const out = [], at = [];
  let q = 1;
  for (let s = 0; s <= n; s++) {
    const want = total * s / n;
    while (q < dense.length - 1 && along[q] < want) q++;
    const f = along[q] > along[q - 1] ? Math.min(1, Math.max(0, (want - along[q - 1]) / (along[q] - along[q - 1]))) : 0;
    out.push([dense[q - 1][0] + (dense[q][0] - dense[q - 1][0]) * f, dense[q - 1][1] + (dense[q][1] - dense[q - 1][1]) * f]);
    at.push(want);
  }
  return { pts: out, at, total };
}
const gradeOk = (/** @type {number[][]} */ pts) => pts.every((p, i) => i === 0 || Math.abs(p[1] - pts[i - 1][1]) <= CAVERN_MAX_GRADE * mHyp(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]) + 0.01);

const RAMP_GRADE = 0.45;
const TRENCH_LIP_M = 1.5;
const VEIN_CLEAR_M = 2.5;
// A hole stands this far (in x and z) from any room or ramp that opens lower than its floor: the rock under a drill holds.
const SOLID_M = 2.5;

/**
 * BUNNYFALL (2026-12-03, cavern shapes): A TERRACED HALL - tiers step down away from its doors, each a vertical-walled room
 * over the floor above's edge (a lipped cliff), reached by a ramp wound round its wall; past the first, clear under the floor.
 * @param {any} c the hall (an Area with `tiers`, the drops) @param {number} minR @param {() => number} roll
 * @param {Array<{ ang: number, half: number }>} doors
 * @param {Array<{ pts: number[][], r: number }>} own the tunnels into and out of the hall (no ramp's trench crosses one)
 * @param {{ rooms: any[], ramps: number[][][], lips: any[], floors: any[], tiers: any[] }} kit
 */
function terraceOf(c, minR, doors, own, kit, roll) {
  const first = roll() * TAU;
  let theta = null;
  for (let q = 0; q < 24 && theta === null; q++) {
    const th = first + q * TAU / 24;
    if (doors.every((d) => angleApart(d.ang, th) > d.half + 1)) theta = th;
  }
  if (theta === null) return;
  const ux = mCos(theta), uz = mSin(theta), R = rim(c.rx, c.rz, ux, uz), rt = TIER_R * minR;
  /** @type {{ cx: number, cz: number, r: number, y: number }|null} */
  let up = null;
  let y = c.y;
  for (let k = 0; k < c.tiers.length; k++) {
    const d = c.tiers[k];
    const off = R * (TIER_AT + k * TIER_NEXT);
    const t = { cx: c.x + ux * off, cz: c.z + uz * off, r: rt, rx: rt, rz: rt, y: y - d };
    const wallH = k === 0 ? d + 3 : d + 1;
    const h = k === 0 ? wallH + 0.5 * rt : Math.max(wallH + 0.5, Math.min(wallH + 0.5 * rt, d + c.tiers[k - 1] - 3));
    // Far enough out that rock about 1.5 m thick stands between the ramp and the tier's wall, after both are roughened.
    const s = rt + CAVERN_RAMP_R + TIER_RAMP_GAP_M;
    const psi = mAtan2((up ? up.cz : c.z) - t.cz, (up ? up.cx : c.x) - t.cx);
    const first = roll() < 0.5 ? 1 : -1;
    const dphi = d / RAMP_GRADE / s;
    const rampOn = (/** @type {number} */ side) => {
    const line = [];
    const n1 = Math.max(2, Math.ceil(dphi * s / PT_STEP_M));
    for (let q = 0; q <= n1; q++) { const f = q / n1, a = psi + side * dphi * f; line.push([t.cx + mCos(a) * s, y - d * f, t.cz + mSin(a) * s]); }
    // Level for a ramp's width before turning in, so the floor inside the turn is one height (src/world/mine/cavernField.js
    // takes the nearest leg's floor).
    const flat = (CAVERN_RAMP_R + 1.5) / s, n3 = Math.max(1, Math.ceil(flat * s / PT_STEP_M));
    for (let q = 1; q <= n3; q++) { const a = psi + side * (dphi + flat * q / n3); line.push([t.cx + mCos(a) * s, t.y, t.cz + mSin(a) * s]); }
    const end = line[line.length - 1], a1 = psi + side * (dphi + flat);
    const inn = [t.cx + mCos(a1) * rt * 0.5, t.y, t.cz + mSin(a1) * rt * 0.5];
    const n2 = Math.max(1, Math.ceil(mHyp(inn[0] - end[0], inn[2] - end[2]) / PT_STEP_M));
    for (let q = 1; q <= n2; q++) line.push([end[0] + (inn[0] - end[0]) * q / n2, t.y, end[2] + (inn[2] - end[2]) * q / n2]);
    return line;
    };
    const line = [rampOn(first), rampOn(-first)].find((l) => trenchClear(l, own) && rampsWhole(l, kit.ramps));
    if (!line) break;
    kit.rooms.push({ c: [t.cx, t.y, t.cz], rx: rt, rz: rt, h, wallH });
    kit.ramps.push(line);
    const upper = up;
    const inUpper = (/** @type {number} */ x, /** @type {number} */ z) => (upper ? mHyp(x - upper.cx, z - upper.cz) < upper.r - 1 : sq((x - c.x) / (c.rx - 1)) + sq((z - c.z) / (c.rz - 1)) < 1);
    trenchLips(kit.lips, line, (x, z) => inUpper(x, z) && mHyp(x - t.cx, z - t.cz) > rt + 0.5 && kit.tiers.every((q) => mHyp(x - q.cx, z - q.cz) > q.r + 0.5)
      && kit.ramps.every((r) => r.every((p, i) => i === 0 || Math.min(p[1], r[i - 1][1]) >= y - 1 || segmentDistance(x, z, r[i - 1][0], r[i - 1][2], p[0], p[2]) >= CAVERN_RAMP_R)));
    const N = 64, keep = [];
    for (let q = 0; q < N; q++) {
      const a = q * TAU / N, x = t.cx + mCos(a) * (rt + LIP_IN_M), z = t.cz + mSin(a) * (rt + LIP_IN_M);
      keep.push(inUpper(x, z) && mHyp(x - line[0][0], z - line[0][2]) >= 4 ? [x, y, z] : null);
    }
    for (let q = 0; q < N; q++) { const a = keep[q], b = keep[(q + 1) % N]; if (a && b) kit.lips.push({ a, b }); }
    kit.floors.push({ at: [t.cx, t.y, t.cz], r: rt, climb: false });
    kit.tiers.push(t);
    up = t; y = t.y;
  }
}

/** Lip segments round the ellipse (cx, cz, rx, rz) at height y, where `keep(x, z)` holds. */
function lipRing(/** @type {any[]} */ lips, /** @type {number} */ cx, /** @type {number} */ cz, /** @type {number} */ rx, /** @type {number} */ rz, /** @type {number} */ y, /** @type {(x: number, z: number) => boolean} */ keep) {
  const N = 64, at = [];
  for (let q = 0; q < N; q++) {
    const a = q * TAU / N, x = cx + mCos(a) * (rx + LIP_IN_M), z = cz + mSin(a) * (rz + LIP_IN_M);
    at.push(keep(x, z) ? [x, y, z] : null);
  }
  for (let q = 0; q < N; q++) { const a = at[q], b = at[(q + 1) % N]; if (a && b) lips.push({ a, b }); }
}

/**
 * Lips along both edges of a ramp cut down into the floor it leaves (src/world/mine/cavernField.js opens such a ramp as a
 * trench up to its first point's floor), where the cut is at least TRENCH_LIP_M deep and `keep(x, z)` holds.
 */
function trenchLips(/** @type {any[]} */ lips, /** @type {number[][]} */ line, /** @type {(x: number, z: number) => boolean} */ keep) {
  const top = line[0][1], off = TRENCH_LIP_OFF_M;
  for (const sideOf of [1, -1]) {
    let prev = null;
    for (let q = 0; q < line.length; q++) {
      const a = line[Math.max(0, q - 1)], b = line[Math.min(line.length - 1, q + 1)];
      const dx = b[0] - a[0], dz = b[2] - a[2], l = mHyp(dx, dz) || 1;
      const x = line[q][0] - sideOf * dz / l * off, z = line[q][2] + sideOf * dx / l * off;
      const deep = top - line[q][1];
      const at = deep >= TRENCH_LIP_M && deep <= CAVERN_TRENCH_M && keep(x, z) ? [x, top, z] : null;
      if (prev && at) lips.push({ a: prev, b: at });
      prev = at;
    }
  }
}

/**
 * Whether a ramp cut down from its first point's floor (a trench, src/world/mine/cavernField.js) keeps clear of the
 * hall's own tunnels: where it is cut deeper than half a metre, nothing of a tunnel within the trench's height stands
 * over it, and nothing below comes near.
 */
function trenchClear(/** @type {number[][]} */ line, /** @type {Array<{ pts: number[][], r: number }>} */ own) {
  const top = line[0][1];
  return own.every((t) => t.pts.every((p) => line.every((q) => {
    if (top - q[1] < 0.5) return true;
    const flat = mHyp(p[0] - q[0], p[2] - q[2]);
    const cut = top - q[1] <= CAVERN_TRENCH_M + 1 && p[1] > q[1] - 1 && p[1] < top + t.r + 2;
    return cut ? flat >= t.r + CAVERN_RAMP_R + 1 : mHyp(flat, p[1] - q[1]) >= t.r + CAVERN_RAMP_R + 1.5;
  })));
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes; review I1): whether a ramp cut down from its first point's floor leaves the hall's
 * earlier ramps whole: where its trench is open (cut deeper than a step, CAVERN_TRENCH_M at most), no earlier ramp's walk
 * higher than its floor runs within two ramp widths - not even the last one's level end on the floor it leaves (a
 * terrace that finds no such side stops a tier short). A terrace's next ramp used to cut straight across the last one's
 * run into its tier.
 * @param {number[][]} line @param {number[][][]} ramps
 */
function rampsWhole(line, ramps) {
  const top = line[0][1];
  return ramps.every((r) => r.every((p) => line.every((q) => {
    const deep = top - q[1];
    if (deep < 0.35 || deep > CAVERN_TRENCH_M + 1 || p[1] < q[1] + 0.35) return true;
    return mHyp(p[0] - q[0], p[2] - q[2]) >= 2 * CAVERN_RAMP_R + 0.5;
  })));
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes; review I1): whether a ramp's walk and the tunnels `own` never cross one over the
 * other closer than the lower one's headroom: where they come within both their widths across the ground, they meet
 * on one level (a step at most) or stand a tunnel's height and a ramp's keel apart.
 * @param {number[][]} line
 * @param {Array<{ pts: number[][], r: number }>} own
 */
function walkClear(line, own) {
  return own.every((t) => t.pts.every((p) => line.every((q) => {
    if (mHyp(p[0] - q[0], p[2] - q[2]) >= t.r + CAVERN_RAMP_R) return true;
    const dy = Math.abs(q[1] - p[1]);
    return dy <= 0.35 || dy >= 2 * Math.max(t.r, CAVERN_RAMP_R) + 2.5;
  })));
}

/** Whether angles a0..a1 (either order) keep clear of every door by `margin` past its half-width. */
const clearOfDoors = (/** @type {Array<{ ang: number, half: number }>} */ doors, /** @type {number} */ a0, /** @type {number} */ a1, /** @type {number} */ margin) => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.05));
  for (let q = 0; q <= n; q++) { const a = a0 + (a1 - a0) * q / n; if (!doors.every((d) => angleApart(d.ang, a) > d.half + margin)) return false; }
  return true;
};

/**
 * BUNNYFALL (2026-12-03, cavern shapes): A CHIMNEY - a narrow, tall vertical-walled hall (its `wallH`). A ramp cut into
 * the wall climbs from the floor to the lowest shelf; the shelves above, rock slabs jutting from the wall, spiral up
 * the other way, each overlapping the one below in angle and at most CAVERN_REST_M over it, with a climb line up the
 * wall from each shelf to the next where the shelf above does not hang over it. The higher shelves are climb-only.
 * @param {any} c the hall (an Area) @param {Array<{ ang: number, half: number }>} doors @param {() => number} roll
 * @param {{ rooms: any[], ramps: number[][][], lips: any[], floors: any[], slabs: any[], climbs: any[], keepOff: number[][] }} kit
 */
function chimneyOf(c, doors, kit, roll) {
  const span = (/** @type {readonly number[]} */ [a, b]) => a + (b - a) * roll();
  const R = c.rx, side = roll() < 0.5 ? 1 : -1, H0 = span(SHELF_FIRST_M), s = R + GROOVE_IN;
  const ds = R + SHELF_OUT, out = SHELF_R - SHELF_OUT;
  const alpha = mAcos((R * R + ds * ds - SHELF_R * SHELF_R) / (2 * R * ds));
  // the rise ends a level SHELF_LEVEL_M short of its end, so the shelf's rim (which reaches back over the ramp's end)
  // lies on level ramp and not a step over its rising part (review I1)
  const dphi = H0 / RAMP_GRADE / s, lead = 2 / s, lv = SHELF_LEVEL_M / s;
  const first = roll() * TAU;
  let th0 = null;
  for (let q = 0; q < 24 && th0 === null; q++) {
    const t = first + q * TAU / 24;
    // the ramp from its lead-in to its end half a shelf short of the shelf's middle, and past the shelf's far edge
    // (its first metre and a half is floor by a door as much as ramp)
    if (clearOfDoors(doors, t - side * (0.5 * alpha + lv + dphi * (1 - 1.5 / H0)), t + side * 1.5 * alpha, 0.2)) th0 = t;
  }
  if (th0 === null) return;
  kit.rooms[0].wallH = c.wallH;
  const thEnd = th0 - side * 0.5 * alpha, thS = thEnd - side * (dphi + lv);
  const line = [];
  const nl = Math.max(1, Math.ceil(lead * s / PT_STEP_M));
  for (let q = 0; q < nl; q++) { const a = thS - side * lead * (1 - q / nl); line.push([c.x + mCos(a) * s, c.y, c.z + mSin(a) * s]); }
  const n1 = Math.max(2, Math.ceil(dphi * s / PT_STEP_M));
  for (let q = 0; q <= n1; q++) { const f = q / n1, a = thS + side * dphi * f; line.push([c.x + mCos(a) * s, c.y + H0 * f, c.z + mSin(a) * s]); }
  const n2 = Math.max(1, Math.ceil(SHELF_LEVEL_M / PT_STEP_M));
  for (let q = 1; q <= n2; q++) { const a = thS + side * (dphi + lv * q / n2); line.push([c.x + mCos(a) * s, c.y + H0, c.z + mSin(a) * s]); }
  // No lips on the groove: a lip's rail would fill its walkway, and a fall from it is no more than the lowest shelf's
  // height, a jump (CAVERN_JUMP_M).
  kit.ramps.push(line);
  let y = c.y + H0, th = th0;
  for (let k = 0; y <= c.y + c.wallH - 3; k++) {
    kit.slabs.push({ c: [c.x + mCos(th) * ds, y, c.z + mSin(th) * ds], r: SHELF_R, t: SHELF_T });
    const mid = [c.x + mCos(th) * (R - out / 2), y, c.z + mSin(th) * (R - out / 2)];
    kit.floors.push({ at: mid, r: out / 2, climb: k > 0 });
    if (k > 0) kit.keepOff.push([mid[0], mid[2]]);
    const next = y + span(SHELF_STEP_M);
    if (next <= c.y + c.wallH - 3) {
      const phi = th + side * 0.6 * alpha, ux = mCos(phi), uz = mSin(phi);
      kit.climbs.push({ a: [c.x + ux * R, y, c.z + uz * R], b: [c.x + ux * R, next, c.z + uz * R], n: [-ux, 0, -uz] });
    }
    y = next; th -= side * alpha;
  }
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): A RAVINE - a long vertical-walled hall with a crack (a lower room `tiers[0]`
 * deep) along the far part of one long wall; the main floor beside it is the walkway, lipped along the edge, and a ramp
 * cut round the crack's far tip goes down into it. The crack keeps off the hall's tunnels (where none fits: a bubble).
 * @param {any} c the hall (an Area with `tiers[0]`, the crack's depth) @param {() => number} roll
 * @param {Array<{ pts: number[][], r: number }>} own the tunnels into and out of the hall
 * @param {{ rooms: any[], ramps: number[][][], lips: any[], floors: any[], tiers: any[] }} kit
 */
function ravineOf(c, own, kit, roll) {
  const alongX = c.rx >= c.rz, L = Math.max(c.rx, c.rz), W = Math.min(c.rx, c.rz), d = c.tiers[0];
  const rx1 = L * (CRACK_LONG[0] + (CRACK_LONG[1] - CRACK_LONG[0]) * roll()), rz1 = CRACK_WIDE * W;
  const world = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ y) => (alongX ? [c.x + u, y, c.z + v] : [c.x + v, y, c.z + u]);
  const local = (/** @type {number[]} */ p) => (alongX ? [p[0] - c.x, p[2] - c.z] : [p[2] - c.z, p[0] - c.x]);
  // the crack's far end away from the way in first, either side; then the other end
  const inAng = c.ends[0].ang, away = -Math.sign(alongX ? mCos(inAng) : mSin(inAng)) || 1, first = roll() < 0.5 ? 1 : -1;
  for (let k = 0; k < 4; k++) {
    const e = k < 2 ? away : -away, sg = k & 1 ? -first : first;
    const uc = e * (L - 0.9 * rx1), vc = sg * (W - rz1 - 0.5);
    // the ramp: round the crack's far tip, GROOVE_IN outside it, from the walkway side (t < 0) to the wall side
    const gx = rx1 + GROOVE_IN, gz = rz1 + GROOVE_IN, at = (/** @type {number} */ t) => [uc + e * gx * mCos(t), vc + sg * gz * mSin(t)];
    const need = d / RAMP_GRADE, t0 = -0.4 * Math.PI;
    const line = [];
    let len = 0, prev = at(t0);
    line.push(world(prev[0], prev[1], c.y));
    for (let t = t0 + 0.01; t <= 0.5 * Math.PI && len < need + CAVERN_RAMP_R + 1.5; t += 0.01) {
      const p = at(t), step = mHyp(p[0] - prev[0], p[1] - prev[1]);
      if (step < PT_STEP_M && t + 0.01 <= 0.5 * Math.PI) continue;
      len += step; prev = p;
      line.push(world(p[0], p[1], c.y - d * Math.min(1, len / need)));
    }
    if (len < need + CAVERN_RAMP_R + 1.5) continue;
    const [su, sv] = local(line[0]);
    if (sq(su / (L - 2)) + sq(sv / (W - 2)) > 1) continue;
    const inCrack = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ m) => sq((u - uc) / (rx1 + m)) + sq((v - vc) / (rz1 + m)) < 1;
    const clash = own.some((t) => t.pts.some((p) => {
      const [u, v] = local(p);
      if (Math.abs(p[1] - c.y) < 6 && inCrack(u, v, t.r + 1)) return true;
      return false;
    })) || !trenchClear(line, own);
    if (clash) continue;
    kit.rooms[0].wallH = c.wallH;
    const cc = world(uc, vc, c.y - d), crx = alongX ? rx1 : rz1, crz = alongX ? rz1 : rx1;
    kit.rooms.push({ c: cc, rx: crx, rz: crz, h: d + 5, wallH: d + 3 });
    kit.ramps.push(line);
    kit.floors.push({ at: cc, r: rx1, climb: false });
    trenchLips(kit.lips, line, (x, z) => sq((x - c.x) / (c.rx - 1)) + sq((z - c.z) / (c.rz - 1)) < 1 && sq((x - cc[0]) / (crx + 0.5)) + sq((z - cc[2]) / (crz + 0.5)) > 1
      && line.every((p, i) => i === 0 || Math.min(p[1], line[i - 1][1]) >= c.y - 1 || segmentDistance(x, z, line[i - 1][0], line[i - 1][2], p[0], p[2]) >= CAVERN_RAMP_R));
    kit.tiers.push({ cx: cc[0], cz: cc[2], rx: crx, rz: crz, r: Math.min(crx, crz), y: cc[1] });
    lipRing(kit.lips, cc[0], cc[2], crx, crz, c.y, (x, z) => sq((x - c.x) / (c.rx - 1)) + sq((z - c.z) / (c.rz - 1)) < 1
      && line.every((q) => mHyp(q[0] - x, q[2] - z) >= 3.5));
    return;
  }
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): A SINKHOLE (see CAVERN_SINK_M) - a lower room under the hall's middle, its shaft
 * flush with its wall on one side for one climb line (rested by small slabs), lipped all round. The helix winds round the
 * lower room outside the ramp-and-rock gap and turns in to its floor: the first of 48 starts clear of the hall's tunnels.
 * @param {any} c the hall (an Area: `tiers[0]` the drop, `out` the lower room) @param {() => number} roll
 * @param {Array<{ pts: number[][], r: number }>} own
 * @param {{ rooms: any[], ramps: number[][][], lips: any[], floors: any[], slabs: any[], climbs: any[], shafts: any[] }} kit
 */
function sinkholeOf(c, own, kit, roll) {
  const D = c.tiers[0], yl = c.y - D, rl = c.out.r, rs = SINK_SHAFT_R[0] + (SINK_SHAFT_R[1] - SINK_SHAFT_R[0]) * roll();
  // The climb face (the lower room's wall on the shaft's far side) stands clear of every door on the lower floor.
  const psi0 = roll() * TAU;
  let psi = psi0;
  for (let q = 0; q < 24; q++) {
    const a = psi0 + q * TAU / 24, x = c.x - mCos(a) * rl, z = c.z - mSin(a) * rl;
    if (own.every((t) => t.pts.every((p) => Math.abs(p[1] - yl) > 4 || mHyp(p[0] - x, p[2] - z) >= t.r + FACE_CLEAR_M))) { psi = a; break; }
  }
  const ux = mCos(psi), uz = mSin(psi);
  const sx = c.x - ux * (rl - rs), sz = c.z - uz * (rl - rs);
  kit.rooms.push({ c: [c.x, yl, c.z], rx: rl, rz: rl, h: SINK_BELOW_H, wallH: SINK_BELOW_H - 1 });
  kit.shafts.push({ a: [sx, yl, sz], b: [sx, c.y, sz], r: rs });
  kit.floors.push({ at: [c.x, yl, c.z], r: rl, climb: false });
  const fx = c.x - ux * rl, fz = c.z - uz * rl;
  kit.climbs.push({ a: [fx, yl, fz], b: [fx, c.y, fz], n: [ux, 0, uz] });
  const rests = Math.ceil(D / (CAVERN_REST_M - 1));
  for (let k = 1; k < rests; k++) {
    const a = psi + Math.PI + (k & 1 ? 1 : -1) * (REST_R + 0.6) / rs;
    kit.slabs.push({ c: [sx + mCos(a) * (rs - REST_IN_M), yl + D * k / rests, sz + mSin(a) * (rs - REST_IN_M)], r: REST_R, t: REST_T });
  }
  lipRing(kit.lips, sx, sz, rs, rs, c.y, (x, z) => sq((x - c.x) / (c.rx - 1)) + sq((z - c.z) / (c.rz - 1)) < 1);
  const s = rl + CAVERN_RAMP_R + TIER_RAMP_GAP_M, dphi = D / RAMP_GRADE / s, flat = (CAVERN_RAMP_R + 1.5) / s;
  const helix = (/** @type {number} */ th, /** @type {number} */ side) => {
    const line = [];
    const n1 = Math.max(2, Math.ceil(dphi * s / PT_STEP_M));
    for (let q = 0; q <= n1; q++) { const f = q / n1, a = th + side * dphi * f; line.push([c.x + mCos(a) * s, c.y - D * f, c.z + mSin(a) * s]); }
    const n3 = Math.max(1, Math.ceil(flat * s / PT_STEP_M));
    for (let q = 1; q <= n3; q++) { const a = th + side * (dphi + flat * q / n3); line.push([c.x + mCos(a) * s, yl, c.z + mSin(a) * s]); }
    const a1 = th + side * (dphi + flat), end = line[line.length - 1], inn = [c.x + mCos(a1) * rl * 0.5, yl, c.z + mSin(a1) * rl * 0.5];
    const n2 = Math.max(1, Math.ceil(mHyp(inn[0] - end[0], inn[2] - end[2]) / PT_STEP_M));
    for (let q = 1; q <= n2; q++) line.push([end[0] + (inn[0] - end[0]) * q / n2, yl, end[2] + (inn[2] - end[2]) * q / n2]);
    return line;
  };
  const first = roll() * TAU, side0 = roll() < 0.5 ? 1 : -1;
  /** @type {number[][]|null} */
  let line = null;
  // and comes into the lower room away from the climb face
  const face = (/** @type {number[][]} */ l) => l.every((p) => Math.abs(p[1] - yl) > 4 || mHyp(p[0] - (c.x - ux * rl), p[2] - (c.z - uz * rl)) >= CAVERN_RAMP_R + FACE_CLEAR_M);
  for (let q = 0; q < 48 && !line; q++) { const l = helix(first + (q >> 1) * TAU / 24, q & 1 ? -side0 : side0); if (trenchClear(l, own) && face(l)) line = l; }
  // review I1: else one whose walk never runs over or under a tunnel of the hall's within that tunnel's headroom (a
  // helix low over the lower room's way out leaves a hole in one or a roof on the other)
  for (let q = 0; q < 48 && !line; q++) { const l = helix(first + (q >> 1) * TAU / 24, q & 1 ? -side0 : side0); if (walkClear(l, own) && face(l)) line = l; }
  for (let q = 0; q < 48 && !line; q++) { const l = helix(first + (q >> 1) * TAU / 24, q & 1 ? -side0 : side0); if (face(l)) line = l; }
  if (!line) line = helix(first, side0);
  kit.ramps.push(line);
  const done = /** @type {number[][]} */ (line);
  trenchLips(kit.lips, done, (x, z) => sq((x - c.x) / (c.rx - 1)) + sq((z - c.z) / (c.rz - 1)) < 1 && mHyp(x - sx, z - sz) > rs + 1
    && done.every((p, i) => i === 0 || Math.min(p[1], done[i - 1][1]) >= c.y - 1 || segmentDistance(x, z, done[i - 1][0], done[i - 1][2], p[0], p[2]) >= CAVERN_RAMP_R));
}

/**
 * @param {number} mineId
 * @param {number} reset
 */
export function cavernLayout(mineId, reset) {
  let k = FIRST_ROLL;
  const roll = () => gateHash(mineId, reset, k++) / 4294967296;
  const span = (/** @type {readonly number[]} */ [a, b]) => a + (b - a) * roll();
  const count = (/** @type {readonly number[]} */ [a, b]) => a + Math.floor(roll() * (b - a + 1));

  /** @type {Area[]} */
  const areas = [];
  /** @type {Tube[]} */
  const tubes = [];

  /** A tunnel floor from door `a` (in `from`) to door `b` (in `to`): level inside each end, climbing or not between. */
  const tubeFloor = (/** @type {Area|null} */ from, /** @type {Area} */ to, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ hump) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], chord = mHyp(dx, dz) || 1;
    const nx = -dz / chord, nz = dx / chord, m = Math.max(1, Math.floor(chord / 12));
    const ctrl = [[a[0], a[2]]];
    const offs = [];
    for (let q = 1; q <= m; q++) offs.push((roll() * 2 - 1) * WOBBLE_M);
    for (let q = 1; q <= m; q++) { const f = q / (m + 1); ctrl.push([a[0] + dx * f + nx * offs[q - 1], a[2] + dz * f + nz * offs[q - 1]]); }
    ctrl.push([b[0], b[2]]);
    const c = curve(ctrl);
    let sA = 0, sB = c.total;
    // Level a few metres short of each rim, where the noisy rock and the rising floor of the room already open out.
    const grace = (/** @type {Area} */ x) => 1 + LEVEL_M / Math.min(x.rx, x.rz);
    c.pts.forEach((p, i) => { if (from && insideEllipse(from, p[0], p[1], grace(from))) sA = Math.max(sA, c.at[i]); });
    for (let i = c.pts.length - 1; i >= 0; i--) if (insideEllipse(to, c.pts[i][0], c.pts[i][1], grace(to))) sB = Math.min(sB, c.at[i]);
    if (sB <= sA) { sA = 0; sB = c.total; }
    const yAt = (/** @type {number} */ s, /** @type {number} */ bump) => {
      const f = Math.min(1, Math.max(0, (s - sA) / (sB - sA)));
      return a[1] + (b[1] - a[1]) * f + bump * mSin(Math.PI * f);
    };
    for (const bump of [hump, 0]) {
      const pts = c.pts.map((p, i) => [p[0], yAt(c.at[i], bump), p[1]]);
      pts[0] = a.slice(); pts[pts.length - 1] = b.slice();
      if (gradeOk(pts)) return pts.map(cmAll);
    }
    return null;
  };

  // An area holds the rock from its lowest floor (`lo`: a terrace's tiers stand under its main floor) to its roof.
  const verticalApart = (/** @type {{ y: number, h: number, lo: number }} */ p, /** @type {{ y: number, h: number, lo: number }} */ q) => p.lo > q.y + q.h + 6 || p.y + p.h + 6 < q.lo;
  const clearOfAreas = (/** @type {number[][]} */ pts, /** @type {number} */ r, /** @type {Set<string>} */ skip) => {
    for (const X of [MOUTH, ...areas]) {
      if (skip.has(X.id)) continue;
      for (const p of pts) if (mHyp(p[0] - X.x, p[2] - X.z) < X.reach + r + CAVERN_CLEAR_M && p[1] > X.lo - r - CAVERN_CLEAR_M - 1 && p[1] < X.y + X.h + CAVERN_CLEAR_M) return false;
    }
    return true;
  };
  const clearOfTubes = (/** @type {number[][]} */ pts, /** @type {number} */ r, /** @type {string[]} */ ends) => {
    for (const t of tubes) {
      if (ends.includes(t.from) || ends.includes(t.to)) continue;
      const need = r + t.r + CAVERN_CLEAR_M;
      for (const p of pts) for (const q of t.pts) if (Math.abs(p[0] - q[0]) < need && Math.abs(p[2] - q[2]) < need && mHyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < need) return false;
    }
    return true;
  };
  const areaFits = (/** @type {Area} */ n) => {
    for (const X of [MOUTH, ...areas]) if (mHyp(n.x - X.x, n.z - X.z) < n.reach + X.reach + CAVERN_CLEAR_M && !verticalApart(n, X)) return false;
    for (const t of tubes) for (const p of t.pts) if (mHyp(p[0] - n.x, p[2] - n.z) < n.reach + t.r + CAVERN_CLEAR_M && p[1] > n.lo - t.r - CAVERN_CLEAR_M - 1 && p[1] < n.y + n.h + CAVERN_CLEAR_M) return false;
    return true;
  };

  /**
   * @param {Area|null} from
   * @param {{ id: string, kind: 'hall'|'grotto'|'den', side: boolean, y: number, rx: number, rz: number, h: number, shape: string, tiers: number[], wallH: number, out?: { y: number, r: number } }} shape
   * @param {number} heading
   * @param {number} turn
   * @param {number[]} avoid
   */
  const place = (from, shape, heading, turn, avoid) => {
    const fx = from ? from.x : 0, fz = from ? from.z : 0, fy = from ? (from.out ? from.out.y : from.y) : 0;
    const reach = widest(shape) * (SHAPE_REACH[shape.shape] ?? REACH[shape.kind]), r = span(CAVERN_TUNNEL_R), hump = span([-2, CAVERN_CLIMB_M]);
    const lo = shape.y - shape.tiers.reduce((n, d) => n + d, 0);
    /** @type {{ area: Area, pts: number[][], hd: number }|null} */
    let pick = null, last = null;
    for (let a = 0; a < 64 && !pick; a++) {
      const hd = a < 24 ? heading + (roll() * 2 - 1) * turn : roll() * TAU;
      if (a < 16 && avoid.some((e) => angleApart(e, hd) < Math.PI / 3)) continue;
      const ux = mCos(hd), uz = mSin(hd);
      // BUNNYFALL (2026-12-03, cavern shapes): a ravine lies along the way in, so its way in comes in at one end
      if (shape.shape === 'ravine') {
        const long = Math.max(shape.rx, shape.rz), wide = Math.min(shape.rx, shape.rz), alongX = Math.abs(ux) >= Math.abs(uz);
        shape = { ...shape, rx: alongX ? long : wide, rz: alongX ? wide : long };
      }
      // (a sinkhole's tunnels onward leave its lower room)
      const rimA = from ? (from.out ? from.out.r : rim(from.rx, from.rz, ux, uz)) : 0, rimB = rim(shape.rx, shape.rz, ux, uz);
      const drop = Math.abs(fy - shape.y);
      const gap = Math.max(span(CAVERN_GAP_M) * (1 + Math.max(0, a - 24) / 16), drop / PLAN_GRADE - (1 - DOOR_IN) * (rimA + rimB));
      const lead = from ? (from.reach - rimA) : MOUTH.reach;
      const d = rimA + Math.max(gap, lead + (reach - rimB) + CAVERN_CLEAR_M) + rimB;
      /** @type {Area} */
      const area = { id: shape.id, kind: shape.kind, side: shape.side, x: fx + ux * d, y: shape.y, z: fz + uz * d, rx: shape.rx, rz: shape.rz, h: shape.h, reach, ends: [{ ang: hd + Math.PI, r }], lo, shape: shape.shape, tiers: shape.tiers, wallH: shape.wallH, ...(shape.out ? { out: shape.out } : {}) };
      const doorA = from ? [fx + ux * DOOR_IN * rimA, fy, fz + uz * DOOR_IN * rimA] : [0, 0, 0];
      const doorB = [area.x - ux * DOOR_IN * rimB, area.y, area.z - uz * DOOR_IN * rimB];
      const pts = tubeFloor(from, area, doorA, doorB, hump);
      if (!pts) continue;
      last = { area, pts, hd };
      if (!areaFits(area)) continue;
      if (!clearOfAreas(pts, r, new Set([from ? from.id : 'mouth', area.id]))) continue;
      if (!clearOfTubes(pts, r, [from ? from.id : 'mouth', area.id])) continue;
      pick = last;
    }
    const got = pick ?? last;
    if (!got) throw new Error(`cavernLayout(${mineId}, ${reset}): no room for ${shape.id}`);
    if (from) from.ends.push({ ang: got.hd, r });
    areas.push(got.area);
    tubes.push({ from: from ? from.id : 'mouth', to: got.area.id, pts: got.pts, r: cm(r) });
    return got;
  };

  /** A hall kind by CAVERN_SHAPE_WEIGHTS; a kind not built yet stands as a bubble. */
  const shapeRoll = () => {
    let v = roll(), k = 0;
    while (k < CAVERN_SHAPES.length - 1 && v >= CAVERN_SHAPE_WEIGHTS[k]) { v -= CAVERN_SHAPE_WEIGHTS[k]; k++; }
    return BUILT_SHAPES.has(CAVERN_SHAPES[k]) ? CAVERN_SHAPES[k] : 'bubble';
  };
  // How far down a sinkhole may still go (set before each area: what is left to the aimed depth, less a little).
  let sinkRoom = 0;
  const shapeOf = (/** @type {string} */ id, /** @type {'hall'|'grotto'|'den'} */ kind, /** @type {number} */ y, side = false) => {
    if (kind === 'hall') {
      const rx = span(CAVERN_HALL_R), rz = span(CAVERN_HALL_R), h = span(CAVERN_HALL_H), shape = shapeRoll();
      const tiers = shape === 'terrace' ? Array.from({ length: count(CAVERN_TIERS) }, () => span(CAVERN_TIER_DROP_M)) : [];
      if (shape === 'chimney') {
        const R = span(CAVERN_CHIMNEY_R), wallH = Math.max(span(CAVERN_CHIMNEY_H), 2.5 * R + 1);
        return { id, kind, side, y, rx: R, rz: R, h: wallH + 0.6 * R, shape, tiers, wallH };
      }
      if (shape === 'sinkhole') {
        const R1 = span(SINK_HALL_R), R2 = span(SINK_HALL_R), D = sinkRoom > 0 ? Math.min(span(CAVERN_SINK_M), sinkRoom) : 0;
        if (D >= CAVERN_SINK_M[0]) return { id, kind, side, y, rx: R1, rz: R2, h, shape, tiers: [D], wallH: 0, out: { y: y - D, r: span(SINK_BELOW_R) } };
        return { id, kind, side, y, rx, rz, h, shape: 'bubble', tiers: [], wallH: 0 };
      }
      if (shape === 'ravine') {
        const long = span(CAVERN_RAVINE_LONG), wide = span(CAVERN_RAVINE_WIDE), alongX = roll() < 0.5, wallH = span(RAVINE_WALL_M);
        return { id, kind, side, y, rx: alongX ? long : wide, rz: alongX ? wide : long, h: wallH + 4, shape, tiers: [span(CAVERN_TIER_DROP_M)], wallH };
      }
      return { id, kind, side, y, rx, rz, h, shape, tiers, wallH: 0 };
    }
    if (kind === 'den') { const R = span(CAVERN_DEN_R); return { id, kind, side, y, rx: R, rz: R, h: CAVERN_DEN_H, shape: 'bubble', tiers: [], wallH: CAVERN_DEN_WALL_M }; }
    const rx = span(CAVERN_GROTTO_R), rz = span(CAVERN_GROTTO_R);
    return { id, kind, side, y, rx, rz, h: 4 + 0.35 * Math.max(rx, rz) + 2 * roll(), shape: 'bubble', tiers: [], wallH: 0 };
  };

  const regionCount = count(CAVERN_REGIONS);
  /** @type {Area[][]} */
  const regionAreas = [];
  /** @type {number[]} */
  const mainTubes = [];
  /** @type {Area[]} */
  const mainAreas = [];
  /** @type {Area|null} */
  let last = null;
  let heading = roll() * TAU, facing = heading;
  // BUNNYFALL (2026-12-03, cavern shapes): the depth the den is aimed at; each zone drops its share of what is left.
  const aim = span(CAVERN_DEPTH_M);
  const floorOf = (/** @type {Area|null} */ a) => (a ? (a.out ? a.out.y : a.y) : 0);
  for (let i = 0; i < regionCount; i++) {
    const n = count(CAVERN_AREAS);
    /** @type {Area[]} */
    const here = [];
    for (let j = 0; j < n; j++) {
      const kind = i === regionCount - 1 && j === n - 1 ? 'den' : j === 0 || roll() < EXTRA_HALL ? 'hall' : 'grotto';
      const left = aim + floorOf(last);
      const share = left / (regionCount - i);
      const drop = kind === 'den' ? Math.min(CAVERN_DROP_M[1], Math.max(-2, left))
        : j === 0 ? Math.min(CAVERN_DROP_M[1], Math.max(CAVERN_DROP_M[0], share * span([0.45, 0.85]))) : span([-2, 4]);
      const y = floorOf(last) - drop;
      sinkRoom = aim + y - CAVERN_DROP_M[0] * (regionCount - 1 - i) - 4;
      const placed = place(last, shapeOf(`s${i}c${j}`, kind, y), heading, last ? CAVERN_TURN : 0, []);
      if (!last) facing = placed.hd;
      heading = placed.hd;
      last = placed.area;
      here.push(placed.area);
      mainAreas.push(placed.area);
      mainTubes.push(tubes.length - 1);
    }
    if (roll() < SIDE_GROTTO) {
      const parent = here[Math.floor(roll() * (n - 1))];
      place(parent, shapeOf(`s${i}c${n}`, 'grotto', floorOf(parent) + span([-3, 3]), true), 0, Math.PI, parent.ends.map((e) => e.ang));
      here.push(areas[areas.length - 1]);
    }
    regionAreas.push(here);
  }

  const rich = mineIsRich(mineId, reset), signature = mineSignatureOre(mineId);
  const richOre = mineRichOre(mineId, reset);
  const at = (/** @type {Area} */ c, /** @type {number} */ ang, /** @type {number} */ f, /** @type {number} */ y) => [c.x + mCos(ang) * c.rx * f, y, c.z + mSin(ang) * c.rz * f];
  const halfOf = (/** @type {Area} */ c, /** @type {number} */ ang, /** @type {number} */ r) => mAtan2(r + 2, rim(c.rx, c.rz, mCos(ang), mSin(ang)));

  /**
   * @param {Area} c
   * @param {number} i
   */
  const finish = (c, i) => {
    // A tunnel wobbles once it is through its door, so its gap in the wall is cut where it really crosses the rim.
    const doors = c.ends.map((e) => ({ ang: e.ang, half: halfOf(c, e.ang, e.r) }));
    for (const t of tubes) {
      if (t.from !== c.id && t.to !== c.id) continue;
      const pts = t.from === c.id ? t.pts : [...t.pts].reverse();
      const q = pts.findIndex((p) => !insideEllipse(c, p[0], p[2]));
      if (q < 0) continue;
      const ang = mAtan2(pts[q][2] - c.z, pts[q][0] - c.x);
      doors.push({ ang, half: mAtan2(t.r + 3.5, rim(c.rx, c.rz, mCos(ang), mSin(ang))) });
      // BUNNYFALL (2026-12-03, cavern shapes): a long hall's tunnel may graze its rim on the way to its door; the wall
      // there is cut too (a slot would face the tunnel, not rock).
      for (const p of pts) {
        if (Math.abs(p[1] - c.y) > t.r + WALL_Y + 2 || mHyp(p[0] - pts[q][0], p[2] - pts[q][2]) < t.r + 4) continue;
        let near = Infinity, nearAng = 0;
        for (let s = 0; s < 72; s++) {
          const u = s * TAU / 72, d = mHyp(c.x + c.rx * mCos(u) - p[0], c.z + c.rz * mSin(u) - p[2]);
          if (d < near) { near = d; nearAng = mAtan2(c.rz * mSin(u), c.rx * mCos(u)); }
        }
        if (near < t.r + 2.5 && !insideEllipse(c, p[0], p[2])) doors.push({ ang: nearAng, half: mAtan2(t.r + 3.5, rim(c.rx, c.rz, mCos(nearAng), mSin(nearAng))) });
      }
    }
    const paths = c.ends.map((e) => { const ri = DOOR_IN * rim(c.rx, c.rz, mCos(e.ang), mSin(e.ang)); return [c.x + mCos(e.ang) * ri, c.z + mSin(e.ang) * ri]; });
    const minR = Math.min(c.rx, c.rz);
    /** @type {CavernLobe[]} */
    const lobes = [];
    /** @type {Array<{ ang: number, half: number }>} */
    const cuts = [...doors];
    /** @type {number[][]} */
    const rampFeet = [];
    // BUNNYFALL (2026-12-03, cavern shapes): THE HALL'S KIT - its open rooms, walkable ramps and rock pieces, its floors
    // (the main floor first) and the lips along its drops (src/world/mine/cavernField.js turns it into rock).
    /** @type {Array<{ c: number[], rx: number, rz: number, h: number, wallH: number, calm?: boolean }>} */
    const rooms = [{ c: [c.x, c.y, c.z], rx: c.rx, rz: c.rz, h: c.h, wallH: c.wallH, ...(c.kind === 'den' ? { calm: true } : {}) }];
    /** @type {number[][][]} */
    const ramps = [];
    /** @type {Array<{ a: number[], b: number[] }>} */
    const lips = [];
    /** @type {Array<{ at: number[], r: number, climb: boolean }>} */
    const floors = [{ at: [c.x, c.y, c.z], r: Math.max(c.rx, c.rz), climb: false }];
    /** @type {Array<{ c: number[], r: number, t: number }>} */
    const slabs = [];
    /** @type {Array<{ a: number[], b: number[], r: number }>} */
    const shafts = [];
    /** @type {Array<{ a: number[], b: number[], n: number[] }>} */
    const climbs = [];
    // The drops cut into the main floor (a terrace's tiers, a ravine's crack), and spots wall slots keep off (high holes).
    /** @type {Array<{ cx: number, cz: number, rx: number, rz: number, y: number }>} */
    const tiers = [];
    /** @type {number[][]} */
    const keepOff = [];
    const kit = { rooms, ramps, lips, floors, tiers, slabs, climbs, keepOff, shafts };
    let shape = c.shape;
    const own = tubes.filter((t) => t.from === c.id || t.to === c.id);
    if (shape === 'terrace') terraceOf(c, minR, doors, own, kit, roll);
    if (shape === 'chimney') chimneyOf(c, doors, kit, roll);
    if (shape === 'ravine') ravineOf(c, own, kit, roll);
    if (shape === 'sinkhole') sinkholeOf(c, own, kit, roll);
    // A lip stands on rock: none whose rail (LIP_IN_M either side of its line) would hang over a lower room open up to it
    // past the rim it rings, a trench ramp's lower legs (inside a ramp's turn) or a shaft.
    const onRock = (/** @type {number[]} */ p) => rooms.every((r) => r.c[1] >= p[1] - 0.5 || r.c[1] + r.h < p[1] - 1 || sq((p[0] - r.c[0]) / (r.rx + LIP_IN_M - 0.05)) + sq((p[2] - r.c[2]) / (r.rz + LIP_IN_M - 0.05)) >= 1)
      && ramps.every((r) => r[0][1] <= r[r.length - 1][1] || r.every((q, i) => i === 0 || Math.min(q[1], r[i - 1][1]) >= p[1] - 1 || segmentDistance(p[0], p[2], r[i - 1][0], r[i - 1][2], q[0], q[2]) >= TRENCH_LIP_OFF_M - 0.05))
      && shafts.every((q) => mHyp(p[0] - q.a[0], p[2] - q.a[2]) >= q.r + LIP_IN_M - 0.05);
    for (let q = lips.length - 1; q >= 0; q--) {
      const { a, b } = lips[q];
      if (![a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b].every(onRock)) lips.splice(q, 1);
    }
    // A kind that found no room for its pieces stands as a bubble, no taller than a bubble hall (a chimney's room would
    // be a spire).
    if (shape !== 'bubble' && rooms.length === 1 && !slabs.length) { shape = 'bubble'; rooms[0].wallH = 0; rooms[0].h = Math.min(c.h, CAVERN_HALL_H[1]); }
    if (c.kind === 'hall' && shape === 'bubble') {
      const want = count(CAVERN_LOBES);
      for (let l = 0; l < want; l++) {
        const rho = span([0.3, 0.45]) * minR;
        const ledge = roll() < 0.5 ? span(CAVERN_LEDGE_M) : 0;
        const lh = Math.max(ledge + 4, c.h * span([0.45, 0.7]));
        const side = roll() < 0.5 ? 1 : -1;
        const sigma = 1 + (CAVERN_RAMP_R + 1.5) / minR;
        const phi = ledge ? Math.max(0.5, ledge / (PLAN_GRADE * sigma * minR)) + rho / minR : 0;
        const half = mAtan2(1.15 * rho + 2, minR);
        let theta = null;
        for (let tries = 0; tries < 12 && theta === null; tries++) {
          const th = roll() * TAU;
          const lo = Math.min(th, th + side * phi) - half, hi = Math.max(th, th + side * phi) + half;
          const mid = (lo + hi) / 2, wide = (hi - lo) / 2;
          if (cuts.every((q) => angleApart(q.ang, mid) > q.half + wide + 0.15)) theta = th;
        }
        if (theta === null) continue;
        const lo = Math.min(theta, theta + side * phi) - half, hi = Math.max(theta, theta + side * phi) + half;
        cuts.push({ ang: (lo + hi) / 2, half: (hi - lo) / 2 });
        const rimAt = rim(c.rx, c.rz, mCos(theta), mSin(theta));
        const lc = [c.x + mCos(theta) * (rimAt + 0.2 * rho), c.y + ledge, c.z + mSin(theta) * (rimAt + 0.2 * rho)];
        /** @type {number[][]|null} */
        let ramp = null;
        if (ledge) {
          const a0 = theta + side * phi;
          const line = [at(c, a0, 0.8, c.y)];
          const out = at(c, a0, sigma, c.y);
          const n0 = Math.max(1, Math.ceil(mHyp(out[0] - line[0][0], out[2] - line[0][2]) / PT_STEP_M));
          for (let q = 1; q <= n0; q++) line.push([line[0][0] + (out[0] - line[0][0]) * q / n0, c.y, line[0][2] + (out[2] - line[0][2]) * q / n0]);
          const arcLen = Math.abs(phi) * sigma * (c.rx + c.rz) / 2;
          const n1 = Math.max(2, Math.ceil(1.4 * arcLen / PT_STEP_M));
          for (let q = 1; q <= n1; q++) { const f = q / n1; line.push(at(c, a0 + (theta - a0) * f, sigma, c.y + ledge * f)); }
          const end = line[line.length - 1];
          const n2 = Math.max(1, Math.ceil(mHyp(lc[0] - end[0], lc[2] - end[2]) / PT_STEP_M));
          for (let q = 1; q <= n2; q++) line.push([end[0] + (lc[0] - end[0]) * q / n2, lc[1], end[2] + (lc[2] - end[2]) * q / n2]);
          ramp = gradeOk(line) ? line.map(cmAll) : null;
          if (ramp) rampFeet.push([line[0][0], line[0][2], out[0], out[2]]);
        }
        const lrx = rho * span([0.85, 1.15]), lrz = rho * span([0.85, 1.15]);
        lobes.push({ c: cmAll(lc), rx: cm(lrx), rz: cm(lrz), h: cm(lh), ramp: ledge && ramp ? ramp : null });
        if (ledge && !ramp) lobes[lobes.length - 1].c[1] = cm(c.y);
        const lb = lobes[lobes.length - 1];
        rooms.push({ c: lb.c, rx: lb.rx, rz: lb.rz, h: lb.h, wallH: 0 });
        if (lb.ramp) { ramps.push(lb.ramp); floors.push({ at: lb.c, r: Math.min(lb.rx, lb.rz), climb: false }); }
      }
    }
    // The main floor: clear of the tiers' edges and of a ramp's trench where it leaves the floor.
    const dropGap = (/** @type {{ cx: number, cz: number, rx: number, rz: number }} */ t, /** @type {number} */ x, /** @type {number} */ z) => (mHyp((x - t.cx) / t.rx, (z - t.cz) / t.rz) - 1) * Math.min(t.rx, t.rz) - EDGE_M;
    // where a ramp is cut as a trench (listed from its high end, src/world/mine/cavernField.js)
    const trenches = ramps.filter((r) => r[0][1] > r[r.length - 1][1]).flatMap((r) => r.filter((q) => r[0][1] - q[1] <= CAVERN_TRENCH_M + 1));
    // off the lips' rails (src/world/mine/cavernField.js), with room to stand beside them
    const offLips = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => lips.every((l) => Math.abs(l.a[1] - y) > 1.5 || segmentDistance(x, z, l.a[0], l.a[2], l.b[0], l.b[2]) >= LIP_CLEAR_M);
    const onMain = (/** @type {number} */ x, /** @type {number} */ z) => tiers.every((t) => dropGap(t, x, z) >= 0) && offLips(x, c.y, z)
      && trenches.every((q) => mHyp(q[0] - x, q[2] - z) >= CAVERN_RAMP_R + 1.5)
      && ramps.every((r) => r.every((q) => Math.abs(q[1] - c.y) > 2.6 || mHyp(q[0] - x, q[2] - z) >= 3));
    const open = [];
    for (let s = 0; s < 72; s++) {
      const t = s * TAU / 72, world = mAtan2(c.rz * mSin(t), c.rx * mCos(t));
      const x = c.x + c.rx * mCos(t), z = c.z + c.rz * mSin(t);
      if (cuts.every((q) => angleApart(world, q.ang) > q.half) && onMain(x, z) && keepOff.every(([kx, kz]) => mHyp(kx - x, kz - z) >= VEIN_CLEAR_M + 1)) open.push(t);
    }
    const angles = open.length >= CAVERN_WALLS[0] ? open : Array.from({ length: 72 }, (_, s) => s * TAU / 72);
    const nWalls = Math.max(CAVERN_WALLS[0], Math.min(count(CAVERN_WALLS), Math.floor(angles.length / 3)));
    const from = roll() * angles.length / nWalls;
    const walls = [];
    for (let w = 0; w < nWalls; w++) {
      const t = angles[Math.floor(from + w * angles.length / nWalls) % angles.length];
      const ox = mCos(t) / c.rx, oz = mSin(t) / c.rz, len = mHyp(ox, oz);
      walls.push({ k: w, at: cmAll([c.x + c.rx * mCos(t), c.y + WALL_Y, c.z + c.rz * mSin(t)]), n: [cm(-ox / len), 0, cm(-oz / len)], weak: roll() < WEAK_SHARE });
    }
    // On a shelf: a slab's top at y holds (x, z).
    const onSlab = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => slabs.some((sl) => Math.abs(sl.c[1] - y) < 0.05 && mHyp(x - sl.c[0], z - sl.c[2]) <= sl.r - 0.8);
    // Inside a room whose floor is at y, clear of its wall.
    const inRoom = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => rooms.some((r) => Math.abs(r.c[1] - y) < 0.05
      && (r.wallH > 0 ? sq((x - r.c[0]) / (r.rx - 1.5)) + sq((z - r.c[2]) / (r.rz - 1.5)) : sq((x - r.c[0]) / (0.7 * r.rx)) + sq((z - r.c[2]) / (0.7 * r.rz))) <= 1);
    // Rock under (x, y, z): no room, tier or ramp of this chamber opens below y within reach of it.
    const solidUnder = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => rooms.every((r) => r.c[1] >= y - 0.3
      || sq((x - r.c[0]) / (r.rx + SOLID_M)) + sq((z - r.c[2]) / (r.rz + SOLID_M)) > 1)
      && ramps.every((r) => r.every((q, k) => k === 0 || Math.min(q[1], r[k - 1][1]) >= y - 0.3 || Math.max(q[1], r[k - 1][1]) < y - 8
        || segmentDistance(x, z, r[k - 1][0], r[k - 1][2], q[0], q[2]) > CAVERN_RAMP_R + SOLID_M));
    const clearSpot = (/** @type {number} */ x, /** @type {number} */ z) => walls.every((w) => mHyp(w.at[0] - x, w.at[2] - z) >= HOLE_WALL_M)
      && rampFeet.every(([ax, az, bx, bz]) => segmentDistance(x, z, ax, az, bx, bz) >= 2 + CAVERN_RAMP_R)
      && onMain(x, z) && solidUnder(x, c.y, z);
    const spots = [];
    for (let s = 0; s < 24; s++) for (const f of [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75]) {
      const t = s * TAU / 24, x = c.x + f * c.rx * mCos(t), z = c.z + f * c.rz * mSin(t);
      if (clearSpot(x, z)) spots.push([x, z]);
    }
    const want = c.kind === 'den' ? 0 : count(CAVERN_HOLES);
    const start = Math.floor(roll() * Math.max(1, spots.length));
    /** @type {Array<{ k: number, at: number[], ore: string, rich: number, f: number }>} */
    const holes = [];
    for (const [offPath, apart] of /** @type {Array<[boolean, number]>} */ ([[true, 3], [false, 3], [false, 2], [false, 1]])) {
      for (let s = 0; s < spots.length && holes.length < want; s++) {
        const [x, z] = spots[(start + s) % spots.length];
        if (offPath && !paths.every(([px, pz]) => segmentDistance(x, z, c.x, c.z, px, pz) >= 2)) continue;
        if (!holes.every((h) => mHyp(h.at[0] - x, h.at[2] - z) >= apart)) continue;
        holes.push({ k: holes.length, at: cmAll([x, c.y, z]), ore: '', rich: 0, f: 0 });
      }
    }
    // One hole on each lower floor, clear of its ramp, the other holes and the main floor's walls.
    // Climb-only floors first, highest first (the richest ore stands up there), up to CAVERN_HOLES_MAX in all.
    const lower = floors.map((_, f) => f).slice(1).sort((a, b) => Number(floors[b].climb) - Number(floors[a].climb) || floors[b].at[1] - floors[a].at[1]);
    for (const f of lower) {
      if (holes.length >= CAVERN_HOLES_MAX) break;
      const fl = floors[f], first = Math.floor(roll() * 16);
      for (let s = 0; s < 64; s++) {
        const t = ((first + s) % 16) * TAU / 16, rr = [0.2, 0.35, 0.5, 0.6][s >> 4] * fl.r;
        const x = fl.at[0] + mCos(t) * rr, z = fl.at[2] + mSin(t) * rr;
        if (!(onSlab(x, fl.at[1], z) || (inRoom(x, fl.at[1], z) && solidUnder(x, fl.at[1], z))) || !offLips(x, fl.at[1], z)) continue;
        if (!ramps.every((r) => r.every((q) => Math.abs(q[1] - fl.at[1]) > 2.6 || mHyp(q[0] - x, q[2] - z) >= 3))) continue;
        if (!holes.every((h) => mHyp(h.at[0] - x, h.at[2] - z) >= 3)) continue;
        if (!walls.every((w) => mHyp(w.at[0] - x, w.at[2] - z) >= VEIN_CLEAR_M)) continue;
        holes.push({ k: holes.length, at: cmAll([x, fl.at[1], z]), ore: '', rich: 0, f });
        break;
      }
    }
    // BUNNYFALL (2026-12-12, depth tiers): a tier's ores are at least its band's (the Abyss always holds platinum), and a
    // quarter of the Abyss regions also hold the mine's rich ore (a roll of its own, so no other roll moves)
    const ores = cavernZoneOres(mineId, reset, i, regionCount);
    for (const h of holes) {
      h.ore = ores[Math.floor(roll() * ores.length)];
      h.rich = c.side ? 3 : count([1, 3]);
    }
    if (signature && i >= 2 && !(rich && i === regionCount - 1)) for (const h of holes) if (h.k % 3 === 0) h.ore = signature;
    // What you climb for: a hole on a climb-only floor is rich, with the best ore of the zone's band.
    for (const h of holes) if (floors[h.f].climb) { h.ore = ores[ores.length - 1]; h.rich = 3; }
    /** @type {number[]|null} */
    let landing = null;
    if (c.kind === 'hall') {
      const first = Math.floor(roll() * 24);
      for (const f of [0.2, 0.3, 0.4, 0.45]) for (let s = 0; s < 24 && !landing; s++) {
        const t = ((first + s) % 24) * TAU / 24, x = c.x + f * c.rx * mCos(t), z = c.z + f * c.rz * mSin(t);
        if (!clearSpot(x, z) || !holes.every((h) => mHyp(h.at[0] - x, h.at[2] - z) >= 2.1)) continue;
        landing = cmAll([x, c.y, z]);
      }
      // No clear spot (a narrow chimney's floor): the spot standing farthest from the holes and wall slots.
      if (!landing) {
        let best = -1;
        for (const f of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) for (let s = 0; s < 24; s++) {
          const t = s * TAU / 24, x = c.x + f * c.rx * mCos(t), z = c.z + f * c.rz * mSin(t);
          const gap = Math.min(...holes.map((h) => mHyp(h.at[0] - x, h.at[2] - z)), ...walls.map((w) => mHyp(w.at[0] - x, w.at[2] - z)));
          if (gap > best && onMain(x, z)) { best = gap; landing = cmAll([x, c.y, z]); }
        }
        if (!landing) landing = cmAll([c.x, c.y, c.z]);
      }
    }
    // Where waves stand and where the lamp hangs: the middle of a plain room, as before; on a shaped hall, its landing
    // and a clear spot beside it, ringed no wider than the main floor reaches.
    const plain = shape === 'bubble' || !landing;
    const spawn = plain ? [c.x, c.y, c.z] : /** @type {number[]} */ (landing);
    let spawnR = minR;
    if (!plain) {
      const [x, , z] = spawn;
      spawnR = (1 - mHyp((x - c.x) / c.rx, (z - c.z) / c.rz)) * minR - 1;
      for (const t of tiers) spawnR = Math.min(spawnR, dropGap(t, x, z));
      for (const r of ramps) for (const q of r) if (Math.abs(q[1] - c.y) <= 2.6) spawnR = Math.min(spawnR, mHyp(q[0] - x, q[2] - z) - 3);
      spawnR = Math.min(minR, Math.max(2, spawnR));
    }
    let lamp = [c.x + 1.2, c.y, c.z];
    if (!plain) {
      const spot = spots.find(([x, z]) => mHyp(x - spawn[0], z - spawn[2]) >= 2.5 && holes.every((h) => mHyp(h.at[0] - x, h.at[2] - z) >= 2.5));
      lamp = spot ? [spot[0], c.y, spot[1]] : [spawn[0] + 1.2, c.y, spawn[2]];
    }
    // Stalactites: 2-6 hung from a hall's roof, each tip CAVERN_DRIP_CLEAR_M over the floor beneath, none over a ramp,
    // ledge, shaft or climb line. Rolled from their own keys, so they move nothing else in the plan.
    /** @type {Array<{ at: number[], len: number, r: number }>} */
    const drips = [];
    if (c.kind === 'hall') {
      const ci = regionAreas[i].indexOf(c), key = (/** @type {number} */ j) => gateHash(mineId, reset, DRIP_KEY + (i * 32 + ci) * 256 + j) / 4294967296;
      const want = 2 + Math.floor(key(0) * 5);
      /** The roof over (x, z): the highest of the rooms covering it, as the field carves them (src/world/mine/cavernField.js). */
      const roof = (/** @type {number} */ x, /** @type {number} */ z) => {
        let top = -Infinity;
        for (const r of rooms) {
          const q = mHyp((x - r.c[0]) / r.rx, (z - r.c[2]) / r.rz);
          if (q >= 0.95) continue;
          const y = r.wallH > 0
            ? (r.h - r.wallH < 2 ? r.c[1] + r.h : r.c[1] + r.wallH + Math.max(0.5, r.h - r.wallH) * Math.sqrt(1 - q * q))
            : r.c[1] + 1 + Math.max(1.5, r.h - 1) * Math.sqrt(1 - q * q);
          top = Math.max(top, y);
        }
        return top;
      };
      for (let j = 1; j < 48 && drips.length < want; j++) {
        const t = key(j * 3) * TAU, f = 0.15 + 0.5 * key(j * 3 + 1), x = c.x + mCos(t) * f * c.rx, z = c.z + mSin(t) * f * c.rz;
        if (!ramps.every((r) => r.every((q) => mHyp(q[0] - x, q[2] - z) >= CAVERN_RAMP_R + 1.5))) continue;
        if (!slabs.every((sl) => mHyp(sl.c[0] - x, sl.c[2] - z) >= sl.r + 1.5)) continue;
        if (!shafts.every((q) => mHyp(q.a[0] - x, q.a[2] - z) >= q.r + 1.5)) continue;
        if (!climbs.every((q) => segmentDistance(x, z, q.a[0], q.a[2], q.b[0], q.b[2]) >= 2.5)) continue;
        if (!drips.every((d) => mHyp(d.at[0] - x, d.at[2] - z) >= 3)) continue;
        let under = c.y;
        for (const fl of floors) if (fl.at[1] > under && mHyp(fl.at[0] - x, fl.at[2] - z) <= fl.r + 0.5) under = fl.at[1];
        const top = roof(x, z), len = Math.min(CAVERN_DRIP_LEN[0] + (CAVERN_DRIP_LEN[1] - CAVERN_DRIP_LEN[0]) * key(j * 3 + 2), top - under - CAVERN_DRIP_CLEAR_M - 0.05);
        if (len < CAVERN_DRIP_LEN[0]) continue;
        drips.push({ at: [x, top + DRIP_ROOT_M, z], len: len + DRIP_ROOT_M, r: 1.4 + 0.4 * len / CAVERN_DRIP_LEN[1] });
      }
    }
    const chamber = {
      id: c.id, kind: c.kind, c: cmAll([c.x, c.y, c.z]), rx: cm(c.rx), rz: cm(c.rz), h: cm(rooms[0].h), holes, walls, lobes, pillars: [],
      shape, rooms: rooms.map((r) => ({ c: cmAll(r.c), rx: cm(r.rx), rz: cm(r.rz), h: cm(r.h), wallH: cm(r.wallH), ...(r.calm ? { calm: true } : {}) })), ramps: ramps.map((r) => r.map(cmAll)),
      shafts: shafts.map((q) => ({ a: cmAll(q.a), b: cmAll(q.b), r: cm(q.r) })), slabs: slabs.map((sl) => ({ c: cmAll(sl.c), r: cm(sl.r), t: cm(sl.t) })), lips: lips.map((l) => ({ a: cmAll(l.a), b: cmAll(l.b) })), drips: drips.map((d) => ({ at: cmAll(d.at), len: cm(d.len), r: cm(d.r) })),
      floors: floors.map((f) => ({ at: cmAll(f.at), r: cm(f.r), climb: f.climb })), climbs: climbs.map((q) => ({ a: cmAll(q.a), b: cmAll(q.b), n: cmAll(q.n) })), spawn: cmAll(spawn), spawnR: cm(spawnR), lamp: cmAll(lamp),
    };
    return { chamber, landing };
  };

  const finished = regionAreas.map((here, i) => here.map((c) => finish(c, i)));
  const sections = finished.map((here, i) => ({ i, depth: cm(-regionAreas[i][0].y), chambers: here.map((f) => f.chamber) }));
  const halls = [];
  finished.forEach((here, s) => here.forEach((f, c) => { if (f.chamber.kind === 'hall') halls.push({ s, c, at: /** @type {number[]} */ (f.landing) }); }));
  const den = { s: regionCount - 1, c: regionAreas[regionCount - 1].findIndex((a) => a.kind === 'den') };
  // BUNNYFALL (2026-12-03, cavern boss): the den is the last hall, so a rope reaches it (src/systems/mine/mineRopes.js):
  // DEN_ROPE_IN_M on in from where its tunnel meets its floor.
  {
    const dc = finished[den.s][den.c].chamber, way = tubes.find((t) => t.to === dc.id), door = way ? way.pts[way.pts.length - 1] : dc.c;
    const dx = dc.c[0] - door[0], dz = dc.c[2] - door[2], dl = mHyp(dx, dz), f = dl > DEN_ROPE_IN_M ? DEN_ROPE_IN_M / dl : 0;
    halls.push({ s: den.s, c: den.c, at: cmAll([door[0] + dx * f, dc.c[1], door[2] + dz * f]), den: true });
  }

  const tunnels = tubes.map((t) => ({ from: t.from, to: t.to, pts: t.pts, r: t.r }));
  const areaById = new Map(areas.map((a) => [a.id, a]));
  /** @type {CavernRock[]} */
  const rocks = [];
  const rockOn = (/** @type {number} */ ti, /** @type {number} */ s, /** @type {boolean} */ side, seal = 0) => {
    const t = tunnels[ti], from = areaById.get(t.from), to = /** @type {Area} */ (areaById.get(t.to));
    const outside = t.pts.map((p, q) => q).filter((q) => !(from && insideEllipse(from, t.pts[q][0], t.pts[q][2], 1.05)) && !insideEllipse(to, t.pts[q][0], t.pts[q][2], 1.05));
    const firstIn = outside.length ? outside[0] : 1, lastIn = outside.length ? outside[outside.length - 1] : t.pts.length - 2;
    const q = Math.min(t.pts.length - 2, Math.max(1, Math.round((firstIn + lastIn) / 2)));
    const a = t.pts[q - 1], b = t.pts[q + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = mHyp(d[0], d[1], d[2]) || 1;
    rocks.push({ i: rocks.length, s, tunnel: ti, at: t.pts[q].slice(), dir: d.map((v) => v / l), r: t.r, hp: CAVERN_ROCK_HP[Math.min(s, CAVERN_ROCK_HP.length - 1)], side, ...(seal ? { seal } : {}) });
  };
  // BUNNYFALL (2026-12-12, depth tiers): the plug into the first region of a tier is that tier's Society seal
  for (let i = 1; i < regionCount; i++) {
    const tier = tierOfRegion(i, regionCount);
    rockOn(tunnels.findIndex((t) => t.to === regionAreas[i][0].id), i, false, tier > tierOfRegion(i - 1, regionCount) ? tier : 0);
  }
  regionAreas.forEach((here, i) => here.forEach((a) => { if (a.side) rockOn(tunnels.findIndex((t) => t.to === a.id), i, true); }));
  // ...and the den is sealed off from the Abyss (the old Society shaft reaches it from the Upper workings, mineTiers.js);
  // last, so every older rock keeps its number
  { const dc = finished[den.s][den.c].chamber, dt = tunnels.findIndex((t) => t.to === dc.id); if (dt >= 0) rockOn(dt, den.s, false, 2); }

  /** @type {number[][]} */
  const rails = [];
  const line = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const n = Math.max(1, Math.ceil(mHyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / PT_STEP_M));
    const out = [];
    for (let q = 1; q <= n; q++) out.push(cmAll(a.map((v, i) => v + (b[i] - v) * q / n)));
    return out;
  };
  mainTubes.forEach((ti, q) => {
    const pts = tunnels[ti].pts;
    rails.push(...(q === 0 ? pts : pts.slice(1)));
    const c = mainAreas[q], centre = [c.x, c.y, c.z];
    rails.push(...line(pts[pts.length - 1], centre));
    if (q + 1 < mainTubes.length) rails.push(...line(centre, tunnels[mainTubes[q + 1]].pts[0]));
  });

  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const grow = (/** @type {number[]} */ p, /** @type {number[]} */ pad) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - pad[i]); hi[i] = Math.max(hi[i], p[i] + pad[i]); } };
  for (const a of areas) { grow([a.x, a.lo - 1, a.z], [a.reach, 0, a.reach]); grow([a.x, a.y + a.h + 1, a.z], [a.reach, 0, a.reach]); }
  for (const t of tunnels) for (const p of t.pts) grow(p, [t.r + 2, 2, t.r + 2]), grow([p[0], p[1] + 2 * t.r, p[2]], [t.r + 2, 2, t.r + 2]);
  grow([0, 0, 0], [MOUTH.reach, 1, MOUTH.reach]);
  const bounds = { min: cmAll(lo.map((v) => v - 4)), max: cmAll(hi.map((v) => v + 4)) };

  return freezeDeep({ mineId, reset, gen: /** @type {'cavern'} */ ('cavern'), mouth: { at: [0, 0, 0], facing: cm(facing) }, sections, tunnels, rails, rocks: rocks.map((r) => ({ ...r, at: cmAll(r.at), dir: r.dir })), den, halls, bounds });
}
