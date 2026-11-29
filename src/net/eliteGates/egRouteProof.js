// @ts-check
import { egRouteOf } from './egRoute.js';

// Equals EG_ASCENT_LAW in egLaw.js and EG_HEIGHT_LAW in egWalkGraph.js.
export const EG_ROUTE_PROOF_LAW = 9;
const lawOf = (spec) => spec?.law ?? spec?.v ?? 0;
export const egRouted = (/** @type {any} */ spec) => lawOf(spec) >= EG_ROUTE_PROOF_LAW && egRouteOf(spec).line === 0;

// Motor numbers are restated, not imported, since the relay bundle has no motor; keep them equal to player/*.js.
export const EG_CLIMB_MPS = ((10 + 150 - 0.5 * (100 - 30)) / 39.5 / 3) * 0.7;
export const EG_CLIMB_HANG_M = 1.8 + 0.04;
export const EG_CLIMB_START_S = 0.6;
export const EG_GRIP_S = 6 * 0.35;
export const EG_GRIP_REGEN_S = 2.5;
export const EG_GRIP_SLACK_S = 0.1;
export const EG_CLIMB_LEDGE_MIN_M = 0.8;
export const egMantleS = (/** @type {number} */ rise, /** @type {number} */ skill) => (0.25 + 0.22 * Math.max(0, rise)) * (1.3 - 0.5 * Math.min(1, Math.max(0, skill / 100)));
export const EG_FAST_CLIMB_X = (2 * 1.4 * 1.3) / 3;
export const EG_ROUTE_FALL_MAX_M = 5;
export const EG_ROUTE_STAIR_MAX = 1;
export const EG_STAIR_DOWN_X = 1.5;
export const EG_ROUTE_COURSE_SIDE_M = 4;
export const EG_ROUTE_COURSE_RISE_M = 5;
export const EG_ROUTE_CLIMB_NEAR_M = 3;
export const EG_ROUTE_CLIMB_Y_M = 0.6;

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const max0 = (v) => (v > 0 ? v : 0);

function segD2(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, u = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
  const ex = x - (ax + dx * u), ez = z - (az + dz * u);
  return ex * ex + ez * ez;
}
/**
 * @param {any} spec
 * @param {any} link
 * @param {number[]} lo
 * @param {number[]} hi
 */
export function egRouteClimbOf(spec, link, lo, hi) {
  const all = spec?.climbs ?? [];
  if (Number.isInteger(link?.climb) && all[link.climb]) return all[link.climb];
  let best = null, bd = EG_ROUTE_CLIMB_NEAR_M * EG_ROUTE_CLIMB_NEAR_M;
  for (const c of all) {
    if (!c || !fin(c.y0) || !fin(c.y1)) continue;
    if (Math.abs(c.y0 - lo[1]) > EG_ROUTE_CLIMB_Y_M || Math.abs(c.y1 - hi[1]) > EG_ROUTE_CLIMB_Y_M) continue;
    const d = segD2(lo[0], lo[2], c.x0, c.z0, c.x1, c.z1);
    if (d <= bd) { bd = d; best = c; }
  }
  return best;
}
export function egClimbPitches(/** @type {any} */ c) {
  const rests = fin(c.d) && c.d < EG_CLIMB_LEDGE_MIN_M ? [] : (c.ledges ?? []).filter((y) => fin(y) && y > c.y0 && y < c.y1);
  const ys = [c.y0, ...[...new Set(rests)].sort((a, b) => a - b), c.y1], out = [];
  for (let k = 1; k < ys.length; k++) out.push(ys[k] - ys[k - 1]);
  return out;
}
export const egPitchWallS = (/** @type {number} */ H, climb = EG_CLIMB_MPS) => max0(H - EG_CLIMB_HANG_M) / climb;
/** @param {any} c */
export function egClimbGrip(c) {
  if (!c) return 'a climb with no face to climb';
  if (!(c.y1 > c.y0)) return `a climb from ${c.y0} m to ${c.y1} m`;
  for (const H of egClimbPitches(c)) {
    const wall = egPitchWallS(H);
    if (wall > EG_GRIP_S - EG_GRIP_SLACK_S) return `a pitch of ${H.toFixed(2)} m holds the wall ${wall.toFixed(2)} s, past the grip at Climbing 0 with fatigue spent (${EG_GRIP_S.toFixed(1)} s less ${EG_GRIP_SLACK_S})`;
  }
  return '';
}

/** @typedef {{ i: number, kind: string, road: number, from: number[], to: number[], rise: number, plan: number, len: number, climb: any, steps: any[], z0: number, z1: number }} Leg */
/** @type {WeakMap<object, Leg[][]>} */
const _legs = new WeakMap();
export function egRouteSpanSteps(/** @type {any} */ spec, /** @type {number[]} */ A, /** @type {number[]} */ B, road = 0) {
  const z0 = Math.min(A[2], B[2]), z1 = Math.max(A[2], B[2]), y0 = Math.min(A[1], B[1]) - EG_ROUTE_COURSE_RISE_M, y1 = Math.max(A[1], B[1]) + EG_ROUTE_COURSE_RISE_M;
  const dz = B[2] - A[2], dx = B[0] - A[0];
  if (dz === 0 && dx !== 0) {
    const x0 = Math.min(A[0], B[0]), x1 = Math.max(A[0], B[0]);
    return (spec?.steps ?? []).filter((s) => (s.road ?? 0) === road && s.hd % 2 === 1 && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1 && Math.abs(s.z - A[2]) <= EG_ROUTE_COURSE_SIDE_M);
  }
  return (spec?.steps ?? []).filter((s) => {
    if ((s.road ?? 0) !== road || s.hd % 2 === 1 || s.z < z0 || s.z > z1 || s.y < y0 || s.y > y1) return false;
    const x = dz !== 0 ? A[0] + ((B[0] - A[0]) * (s.z - A[2])) / dz : A[0];
    return Math.abs(s.x - x) <= EG_ROUTE_COURSE_SIDE_M;
  });
}
/**
 * @param {any} spec
 * @param {number} [road]
 * @returns {Leg[]}
 */
export function egRouteLegs(spec, road = 0) {
  let kept = _legs.get(spec);
  if (!kept) {
    const R = egRouteOf(spec);
    kept = [0, 1].map((r) => R.ways[r].map((i, k) => {
      const l = R.links[i], from = R.nodes[R.paths[r][k]], to = R.nodes[R.paths[r][k + 1]];
      const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], plan = Math.sqrt(dx * dx + dz * dz);
      const kind = l.kind ?? 'walk', len = fin(l.len) && l.len >= 0 ? l.len : Math.sqrt(dx * dx + dy * dy + dz * dz), lr = Math.max(0, Math.min(2, (l.road ?? 0) | 0));
      const lo = dy >= 0 ? from : to, hi = dy >= 0 ? to : from;
      return { i, kind, road: lr, from, to, rise: dy, plan, len, climb: kind === 'climb' ? egRouteClimbOf(spec, l, lo, hi) : null,
        steps: kind === 'span' ? egRouteSpanSteps(spec, from, to, lr) : [], z0: Math.min(from[2], to[2]), z1: Math.max(from[2], to[2]) };
    }));
    _legs.set(spec, kept);
  }
  return kept[road === 1 ? 1 : 0];
}
export function egRouteRoads(/** @type {any} */ spec) {
  return egRouteLegs(spec, 1).some((g) => g.road === 1) ? [0, 1] : [0];
}

/** @param {Leg} g */
export function egLegRefusal(g) {
  const h = Math.abs(g.rise);
  if (g.kind === 'walk' || g.kind === 'bridge' || g.kind === 'span') return '';
  if (g.kind === 'stair') {
    const plan = Math.sqrt(max0(g.len * g.len - h * h));
    return h > EG_ROUTE_STAIR_MAX * plan + 1e-9 ? `a stair of ${h.toFixed(2)} m over ${plan.toFixed(2)} m, steeper than the motor walks` : '';
  }
  if (g.kind === 'drop') return g.rise > 1e-9 ? 'a Drop taken upward' : h > EG_ROUTE_FALL_MAX_M ? `a Drop of ${h.toFixed(2)} m, past the ${EG_ROUTE_FALL_MAX_M} m a fall is billed at` : '';
  if (g.kind === 'climb') return g.rise < -1e-9 ? 'a climb taken downward' : egClimbGrip(g.climb);
  return `a link of kind '${g.kind}'`;
}
/**
 * @param {Leg} g
 * @param {any} B
 */
export function egClimbSeconds(g, B) {
  const P = g.climb ? egClimbPitches(g.climb) : [max0(g.rise)];
  let s = g.plan / B.run;
  P.forEach((H, k) => {
    if (k > 0 && B.rest) s += (egPitchWallS(P[k - 1]) / EG_GRIP_S) * EG_GRIP_REGEN_S;
    s += B.start + max0(H - EG_CLIMB_HANG_M) / B.climb + B.mantle(H);
  });
  return s;
}
export const egLegGripOwed = (/** @type {Leg} */ g) => {
  if (g.kind !== 'climb') return 0;
  const P = g.climb ? egClimbPitches(g.climb) : [max0(g.rise)];
  return (egPitchWallS(P[P.length - 1]) / EG_GRIP_S) * EG_GRIP_REGEN_S;
};
/**
 * @param {Leg} g
 * @param {any} B
 */
export function egLegSeconds(g, B) {
  const h = Math.abs(g.rise), fall = Math.sqrt((2 * h) / B.g);
  if (g.kind === 'stair') {
    const plan = Math.sqrt(max0(g.len * g.len - h * h));
    if (g.rise >= 0) return plan > 0 ? (plan * plan + h * h) / (plan * B.run) : Infinity;
    return Math.max(plan / (B.run * B.down), fall);
  }
  if (g.kind === 'drop') return Math.max(g.plan / B.run, fall);
  if (g.kind === 'climb') return egClimbSeconds(g, B);
  return g.len / B.run;
}
