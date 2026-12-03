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
import { MINE_RICH_ORES, mineOresAt, mineIsRich } from './mineDepthOres.js';

export const CAVERN_REGIONS = Object.freeze([4, 6]);
export const CAVERN_AREAS = Object.freeze([2, 4]);
export const CAVERN_HALL_R = Object.freeze([14, 26]);
export const CAVERN_HALL_H = Object.freeze([10, 22]);
export const CAVERN_GROTTO_R = Object.freeze([6, 10]);
export const CAVERN_DEN_R = Object.freeze([16, 20]);
export const CAVERN_DEN_H = 14;
export const CAVERN_LOBES = Object.freeze([1, 3]);
export const CAVERN_PILLARS = Object.freeze([0, 3]);
export const CAVERN_TUNNEL_R = Object.freeze([2.4, 3.4]);
export const CAVERN_DROP_M = Object.freeze([8, 16]);
export const CAVERN_MAX_GRADE = 0.5;
export const CAVERN_HOLES = Object.freeze([2, 4]);
export const CAVERN_ROCK_HP = Object.freeze([60, 90, 120, 160, 200, 240]);
export const CAVERN_ROCKS_MAX = 16;
export const CAVERN_WALLS = Object.freeze([6, 12]);
export const CAVERN_GAP_M = Object.freeze([18, 40]);
export const CAVERN_CLIMB_M = 4;
export const CAVERN_CLEAR_M = 3;
export const CAVERN_LEDGE_M = Object.freeze([3, 6]);
export const CAVERN_TURN = 110 * Math.PI / 180;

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
const MOUTH = Object.freeze({ id: 'mouth', x: 0, y: 0, z: 0, rx: 0, rz: 0, h: 5, reach: 4 });
const REACH = Object.freeze({ hall: 1.6, grotto: 1.1, den: 1.1 });

/**
 * @typedef {{ c: number[], rx: number, rz: number, h: number, ramp: number[][]|null }} CavernLobe
 * @typedef {{ a: number[], b: number[], r: number }} CavernPillar
 * @typedef {{ i: number, s: number, tunnel: number, at: number[], dir: number[], r: number, hp: number, side: boolean }} CavernRock
 * @typedef {{ id: string, kind: 'hall'|'grotto'|'den', side: boolean, x: number, y: number, z: number, rx: number, rz: number, h: number, reach: number, ends: Array<{ ang: number, r: number }> }} Area
 * @typedef {{ from: string, to: string, pts: number[][], r: number }} Tube
 */

const cm = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const cmAll = (/** @type {number[]} */ p) => p.map(cm);
const widest = (/** @type {{ rx: number, rz: number }} */ c) => Math.max(c.rx, c.rz);
const rim = (/** @type {number} */ rx, /** @type {number} */ rz, /** @type {number} */ ux, /** @type {number} */ uz) => 1 / Math.sqrt((ux / rx) ** 2 + (uz / rz) ** 2);
const insideEllipse = (/** @type {Area} */ c, /** @type {number} */ x, /** @type {number} */ z, s = 1) => ((x - c.x) / (c.rx * s)) ** 2 + ((z - c.z) / (c.rz * s)) ** 2 < 1;
function angleApart(/** @type {number} */ a, /** @type {number} */ b) {
  let d = (a - b) % TAU;
  if (d < 0) d += TAU;
  return Math.min(d, TAU - d);
}
function segmentDistance(/** @type {number} */ px, /** @type {number} */ pz, /** @type {number} */ ax, /** @type {number} */ az, /** @type {number} */ bx, /** @type {number} */ bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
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
  for (let q = 1; q < dense.length; q++) along.push(along[q - 1] + Math.hypot(dense[q][0] - dense[q - 1][0], dense[q][1] - dense[q - 1][1]));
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
const gradeOk = (/** @type {number[][]} */ pts) => pts.every((p, i) => i === 0 || Math.abs(p[1] - pts[i - 1][1]) <= CAVERN_MAX_GRADE * Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]) + 0.01);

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
    const dx = b[0] - a[0], dz = b[2] - a[2], chord = Math.hypot(dx, dz) || 1;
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
      return a[1] + (b[1] - a[1]) * f + bump * Math.sin(Math.PI * f);
    };
    for (const bump of [hump, 0]) {
      const pts = c.pts.map((p, i) => [p[0], yAt(c.at[i], bump), p[1]]);
      pts[0] = a.slice(); pts[pts.length - 1] = b.slice();
      if (gradeOk(pts)) return pts.map(cmAll);
    }
    return null;
  };

  const verticalApart = (/** @type {{ y: number, h: number }} */ p, /** @type {{ y: number, h: number }} */ q) => p.y > q.y + q.h + 6 || p.y + p.h + 6 < q.y;
  const clearOfAreas = (/** @type {number[][]} */ pts, /** @type {number} */ r, /** @type {Set<string>} */ skip) => {
    for (const X of [MOUTH, ...areas]) {
      if (skip.has(X.id)) continue;
      for (const p of pts) if (Math.hypot(p[0] - X.x, p[2] - X.z) < X.reach + r + CAVERN_CLEAR_M && p[1] > X.y - r - CAVERN_CLEAR_M - 1 && p[1] < X.y + X.h + CAVERN_CLEAR_M) return false;
    }
    return true;
  };
  const clearOfTubes = (/** @type {number[][]} */ pts, /** @type {number} */ r, /** @type {string[]} */ ends) => {
    for (const t of tubes) {
      if (ends.includes(t.from) || ends.includes(t.to)) continue;
      const need = r + t.r + CAVERN_CLEAR_M;
      for (const p of pts) for (const q of t.pts) if (Math.abs(p[0] - q[0]) < need && Math.abs(p[2] - q[2]) < need && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < need) return false;
    }
    return true;
  };
  const areaFits = (/** @type {Area} */ n) => {
    for (const X of [MOUTH, ...areas]) if (Math.hypot(n.x - X.x, n.z - X.z) < n.reach + X.reach + CAVERN_CLEAR_M && !verticalApart(n, X)) return false;
    for (const t of tubes) for (const p of t.pts) if (Math.hypot(p[0] - n.x, p[2] - n.z) < n.reach + t.r + CAVERN_CLEAR_M && p[1] > n.y - t.r - CAVERN_CLEAR_M - 1 && p[1] < n.y + n.h + CAVERN_CLEAR_M) return false;
    return true;
  };

  /**
   * @param {Area|null} from
   * @param {{ id: string, kind: 'hall'|'grotto'|'den', side: boolean, y: number, rx: number, rz: number, h: number }} shape
   * @param {number} heading
   * @param {number} turn
   * @param {number[]} avoid
   */
  const place = (from, shape, heading, turn, avoid) => {
    const fx = from ? from.x : 0, fz = from ? from.z : 0, fy = from ? from.y : 0;
    const reach = widest(shape) * REACH[shape.kind], r = span(CAVERN_TUNNEL_R), hump = span([-2, CAVERN_CLIMB_M]);
    /** @type {{ area: Area, pts: number[][], hd: number }|null} */
    let pick = null, last = null;
    for (let a = 0; a < 64 && !pick; a++) {
      const hd = a < 24 ? heading + (roll() * 2 - 1) * turn : roll() * TAU;
      if (a < 16 && avoid.some((e) => angleApart(e, hd) < Math.PI / 3)) continue;
      const ux = Math.cos(hd), uz = Math.sin(hd);
      const rimA = from ? rim(from.rx, from.rz, ux, uz) : 0, rimB = rim(shape.rx, shape.rz, ux, uz);
      const drop = Math.abs(fy - shape.y);
      const gap = Math.max(span(CAVERN_GAP_M) * (1 + Math.max(0, a - 24) / 16), drop / PLAN_GRADE - (1 - DOOR_IN) * (rimA + rimB));
      const lead = from ? (from.reach - rimA) : MOUTH.reach;
      const d = rimA + Math.max(gap, lead + (reach - rimB) + CAVERN_CLEAR_M) + rimB;
      /** @type {Area} */
      const area = { id: shape.id, kind: shape.kind, side: shape.side, x: fx + ux * d, y: shape.y, z: fz + uz * d, rx: shape.rx, rz: shape.rz, h: shape.h, reach, ends: [{ ang: hd + Math.PI, r }] };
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

  const shapeOf = (/** @type {string} */ id, /** @type {'hall'|'grotto'|'den'} */ kind, /** @type {number} */ y, side = false) => {
    if (kind === 'hall') return { id, kind, side, y, rx: span(CAVERN_HALL_R), rz: span(CAVERN_HALL_R), h: span(CAVERN_HALL_H) };
    if (kind === 'den') { const R = span(CAVERN_DEN_R); return { id, kind, side, y, rx: R, rz: R, h: CAVERN_DEN_H }; }
    const rx = span(CAVERN_GROTTO_R), rz = span(CAVERN_GROTTO_R);
    return { id, kind, side, y, rx, rz, h: 4 + 0.35 * Math.max(rx, rz) + 2 * roll() };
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
  for (let i = 0; i < regionCount; i++) {
    const n = count(CAVERN_AREAS);
    /** @type {Area[]} */
    const here = [];
    for (let j = 0; j < n; j++) {
      const kind = i === regionCount - 1 && j === n - 1 ? 'den' : j === 0 || roll() < EXTRA_HALL ? 'hall' : 'grotto';
      const y = (last ? last.y : 0) - (j === 0 ? span(CAVERN_DROP_M) : span([-2, 4]));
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
      place(parent, shapeOf(`s${i}c${n}`, 'grotto', parent.y + span([-3, 3]), true), 0, Math.PI, parent.ends.map((e) => e.ang));
      here.push(areas[areas.length - 1]);
    }
    regionAreas.push(here);
  }

  const rich = mineIsRich(mineId, reset), signature = mineSignatureOre(mineId);
  const richOre = MINE_RICH_ORES[gateHash(mineId, reset, 10) % MINE_RICH_ORES.length];
  const at = (/** @type {Area} */ c, /** @type {number} */ ang, /** @type {number} */ f, /** @type {number} */ y) => [c.x + Math.cos(ang) * c.rx * f, y, c.z + Math.sin(ang) * c.rz * f];
  const halfOf = (/** @type {Area} */ c, /** @type {number} */ ang, /** @type {number} */ r) => Math.atan2(r + 2, rim(c.rx, c.rz, Math.cos(ang), Math.sin(ang)));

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
      const ang = Math.atan2(pts[q][2] - c.z, pts[q][0] - c.x);
      doors.push({ ang, half: Math.atan2(t.r + 3.5, rim(c.rx, c.rz, Math.cos(ang), Math.sin(ang))) });
    }
    const paths = c.ends.map((e) => { const ri = DOOR_IN * rim(c.rx, c.rz, Math.cos(e.ang), Math.sin(e.ang)); return [c.x + Math.cos(e.ang) * ri, c.z + Math.sin(e.ang) * ri]; });
    const minR = Math.min(c.rx, c.rz);
    /** @type {CavernLobe[]} */
    const lobes = [];
    /** @type {Array<{ ang: number, half: number }>} */
    const cuts = [...doors];
    /** @type {number[][]} */
    const rampFeet = [];
    if (c.kind === 'hall') {
      const want = count(CAVERN_LOBES);
      for (let l = 0; l < want; l++) {
        const rho = span([0.3, 0.45]) * minR;
        const ledge = roll() < 0.5 ? span(CAVERN_LEDGE_M) : 0;
        const lh = Math.max(ledge + 4, c.h * span([0.45, 0.7]));
        const side = roll() < 0.5 ? 1 : -1;
        const sigma = 1 + (CAVERN_RAMP_R + 1.5) / minR;
        const phi = ledge ? Math.max(0.5, ledge / (PLAN_GRADE * sigma * minR)) + rho / minR : 0;
        const half = Math.atan2(1.15 * rho + 2, minR);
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
        const rimAt = rim(c.rx, c.rz, Math.cos(theta), Math.sin(theta));
        const lc = [c.x + Math.cos(theta) * (rimAt + 0.2 * rho), c.y + ledge, c.z + Math.sin(theta) * (rimAt + 0.2 * rho)];
        /** @type {number[][]|null} */
        let ramp = null;
        if (ledge) {
          const a0 = theta + side * phi;
          const line = [at(c, a0, 0.8, c.y)];
          const out = at(c, a0, sigma, c.y);
          const n0 = Math.max(1, Math.ceil(Math.hypot(out[0] - line[0][0], out[2] - line[0][2]) / PT_STEP_M));
          for (let q = 1; q <= n0; q++) line.push([line[0][0] + (out[0] - line[0][0]) * q / n0, c.y, line[0][2] + (out[2] - line[0][2]) * q / n0]);
          const arcLen = Math.abs(phi) * sigma * (c.rx + c.rz) / 2;
          const n1 = Math.max(2, Math.ceil(1.4 * arcLen / PT_STEP_M));
          for (let q = 1; q <= n1; q++) { const f = q / n1; line.push(at(c, a0 + (theta - a0) * f, sigma, c.y + ledge * f)); }
          const end = line[line.length - 1];
          const n2 = Math.max(1, Math.ceil(Math.hypot(lc[0] - end[0], lc[2] - end[2]) / PT_STEP_M));
          for (let q = 1; q <= n2; q++) line.push([end[0] + (lc[0] - end[0]) * q / n2, lc[1], end[2] + (lc[2] - end[2]) * q / n2]);
          ramp = gradeOk(line) ? line.map(cmAll) : null;
          if (ramp) rampFeet.push([line[0][0], line[0][2], out[0], out[2]]);
        }
        const lrx = rho * span([0.85, 1.15]), lrz = rho * span([0.85, 1.15]);
        lobes.push({ c: cmAll(lc), rx: cm(lrx), rz: cm(lrz), h: cm(lh), ramp: ledge && ramp ? ramp : null });
        if (ledge && !ramp) lobes[lobes.length - 1].c[1] = cm(c.y);
      }
    }
    /** @type {CavernPillar[]} */
    const pillars = [];
    if (c.kind === 'hall') {
      const want = count(CAVERN_PILLARS);
      for (let p = 0; p < want; p++) for (let tries = 0; tries < 10; tries++) {
        const ang = roll() * TAU, f = span([0.3, 0.65]), pr = span([1, 2.5]);
        const q = at(c, ang, f, c.y);
        if (!paths.every(([px, pz]) => segmentDistance(q[0], q[2], c.x, c.z, px, pz) >= pr + 3)) continue;
        if (!rampFeet.every(([ax, az, bx, bz]) => segmentDistance(q[0], q[2], ax, az, bx, bz) >= pr + 3)) continue;
        if (!pillars.every((o) => Math.hypot(o.a[0] - q[0], o.a[2] - q[2]) >= pr + o.r + 2)) continue;
        pillars.push({ a: cmAll([q[0], c.y - 1, q[2]]), b: cmAll([q[0], c.y + c.h + 1, q[2]]), r: cm(pr) });
        break;
      }
    }
    const open = [];
    for (let s = 0; s < 72; s++) {
      const t = s * TAU / 72, world = Math.atan2(c.rz * Math.sin(t), c.rx * Math.cos(t));
      if (cuts.every((q) => angleApart(world, q.ang) > q.half)) open.push(t);
    }
    const angles = open.length >= CAVERN_WALLS[0] ? open : Array.from({ length: 72 }, (_, s) => s * TAU / 72);
    const nWalls = Math.max(CAVERN_WALLS[0], Math.min(count(CAVERN_WALLS), Math.floor(angles.length / 3)));
    const from = roll() * angles.length / nWalls;
    const walls = [];
    for (let w = 0; w < nWalls; w++) {
      const t = angles[Math.floor(from + w * angles.length / nWalls) % angles.length];
      const ox = Math.cos(t) / c.rx, oz = Math.sin(t) / c.rz, len = Math.hypot(ox, oz);
      walls.push({ k: w, at: cmAll([c.x + c.rx * Math.cos(t), c.y + WALL_Y, c.z + c.rz * Math.sin(t)]), n: [cm(-ox / len), 0, cm(-oz / len)], weak: roll() < WEAK_SHARE });
    }
    const clearSpot = (/** @type {number} */ x, /** @type {number} */ z) => walls.every((w) => Math.hypot(w.at[0] - x, w.at[2] - z) >= HOLE_WALL_M)
      && pillars.every((p) => Math.hypot(p.a[0] - x, p.a[2] - z) - p.r >= 2.05)
      && rampFeet.every(([ax, az, bx, bz]) => segmentDistance(x, z, ax, az, bx, bz) >= 2 + CAVERN_RAMP_R);
    const spots = [];
    for (let s = 0; s < 24; s++) for (const f of [0.15, 0.25, 0.35, 0.45, 0.55]) {
      const t = s * TAU / 24, x = c.x + f * c.rx * Math.cos(t), z = c.z + f * c.rz * Math.sin(t);
      if (clearSpot(x, z)) spots.push([x, z]);
    }
    const want = c.kind === 'den' ? 0 : count(CAVERN_HOLES);
    const start = Math.floor(roll() * Math.max(1, spots.length));
    /** @type {Array<{ k: number, at: number[], ore: string, rich: number }>} */
    const holes = [];
    for (const [offPath, apart] of /** @type {Array<[boolean, number]>} */ ([[true, 3], [false, 3], [false, 2], [false, 1]])) {
      for (let s = 0; s < spots.length && holes.length < want; s++) {
        const [x, z] = spots[(start + s) % spots.length];
        if (offPath && !paths.every(([px, pz]) => segmentDistance(x, z, c.x, c.z, px, pz) >= 2)) continue;
        if (!holes.every((h) => Math.hypot(h.at[0] - x, h.at[2] - z) >= apart)) continue;
        holes.push({ k: holes.length, at: cmAll([x, c.y, z]), ore: '', rich: 0 });
      }
    }
    const ores = rich && i === regionCount - 1 ? [richOre] : mineOresAt(i);
    for (const h of holes) {
      h.ore = ores[Math.floor(roll() * ores.length)];
      h.rich = c.side ? 3 : count([1, 3]);
    }
    if (signature && i >= 2 && !(rich && i === regionCount - 1)) for (const h of holes) if (h.k % 3 === 0) h.ore = signature;
    /** @type {number[]|null} */
    let landing = null;
    if (c.kind === 'hall') {
      const first = Math.floor(roll() * 24);
      for (const f of [0.2, 0.3, 0.4, 0.45]) for (let s = 0; s < 24 && !landing; s++) {
        const t = ((first + s) % 24) * TAU / 24, x = c.x + f * c.rx * Math.cos(t), z = c.z + f * c.rz * Math.sin(t);
        if (!clearSpot(x, z) || !holes.every((h) => Math.hypot(h.at[0] - x, h.at[2] - z) >= 2)) continue;
        landing = cmAll([x, c.y, z]);
      }
      if (!landing) landing = cmAll([c.x, c.y, c.z]);
    }
    return { chamber: { id: c.id, kind: c.kind, c: cmAll([c.x, c.y, c.z]), rx: cm(c.rx), rz: cm(c.rz), h: cm(c.h), holes, walls, lobes, pillars }, landing };
  };

  const finished = regionAreas.map((here, i) => here.map((c) => finish(c, i)));
  const sections = finished.map((here, i) => ({ i, depth: cm(-regionAreas[i][0].y), chambers: here.map((f) => f.chamber) }));
  const halls = [];
  finished.forEach((here, s) => here.forEach((f, c) => { if (f.chamber.kind === 'hall') halls.push({ s, c, at: /** @type {number[]} */ (f.landing) }); }));
  const den = { s: regionCount - 1, c: regionAreas[regionCount - 1].findIndex((a) => a.kind === 'den') };

  const tunnels = tubes.map((t) => ({ from: t.from, to: t.to, pts: t.pts, r: t.r }));
  const areaById = new Map(areas.map((a) => [a.id, a]));
  /** @type {CavernRock[]} */
  const rocks = [];
  const rockOn = (/** @type {number} */ ti, /** @type {number} */ s, /** @type {boolean} */ side) => {
    const t = tunnels[ti], from = areaById.get(t.from), to = /** @type {Area} */ (areaById.get(t.to));
    const outside = t.pts.map((p, q) => q).filter((q) => !(from && insideEllipse(from, t.pts[q][0], t.pts[q][2], 1.05)) && !insideEllipse(to, t.pts[q][0], t.pts[q][2], 1.05));
    const firstIn = outside.length ? outside[0] : 1, lastIn = outside.length ? outside[outside.length - 1] : t.pts.length - 2;
    const q = Math.min(t.pts.length - 2, Math.max(1, Math.round((firstIn + lastIn) / 2)));
    const a = t.pts[q - 1], b = t.pts[q + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
    rocks.push({ i: rocks.length, s, tunnel: ti, at: t.pts[q].slice(), dir: d.map((v) => v / l), r: t.r, hp: CAVERN_ROCK_HP[Math.min(s, CAVERN_ROCK_HP.length - 1)], side });
  };
  for (let i = 1; i < regionCount; i++) rockOn(tunnels.findIndex((t) => t.to === regionAreas[i][0].id), i, false);
  regionAreas.forEach((here, i) => here.forEach((a) => { if (a.side) rockOn(tunnels.findIndex((t) => t.to === a.id), i, true); }));

  /** @type {number[][]} */
  const rails = [];
  const line = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / PT_STEP_M));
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
  for (const a of areas) { grow([a.x, a.y - 1, a.z], [a.reach, 0, a.reach]); grow([a.x, a.y + a.h + 1, a.z], [a.reach, 0, a.reach]); }
  for (const t of tunnels) for (const p of t.pts) grow(p, [t.r + 2, 2, t.r + 2]), grow([p[0], p[1] + 2 * t.r, p[2]], [t.r + 2, 2, t.r + 2]);
  grow([0, 0, 0], [MOUTH.reach, 1, MOUTH.reach]);
  const bounds = { min: cmAll(lo.map((v) => v - 4)), max: cmAll(hi.map((v) => v + 4)) };

  return freezeDeep({ mineId, reset, gen: /** @type {'cavern'} */ ('cavern'), mouth: { at: [0, 0, 0], facing: cm(facing) }, sections, tunnels, rails, rocks: rocks.map((r) => ({ ...r, at: cmAll(r.at), dir: r.dir })), den, halls, bounds });
}
