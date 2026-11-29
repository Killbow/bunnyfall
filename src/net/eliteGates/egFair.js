// @ts-check
import { poseTsDiff } from '../wire.js';
import { egPieceAt, egCrossMin, EG_BODY_R, EG_SINK_GONE_M, EG_FAST_RUN_MPS } from './egSpanLaw.js';
import { EG_SPAN_RUN_MPS, EG_JUMP_G, EG_WAIT_MAX, EG_SET_MARGIN, EG_DROP_CM } from './egSpanLaw.js';
import { egRouted } from './egRouteProof.js';
import { egBridgeOf, egOnBridge } from './egSpanLaw.js';
import { segDist, egPolyIn } from './egShape.js';
import { egWallFallenZ } from './egLaw.js';
import { egTubeEdge } from './egFragLaw.js';
import { egRouteAlongAt } from './egRoute.js';
import { egStampFloors } from './egLaw.js';
import { egFeetY, egOneStorey } from './egWalkGraph.js';

export const EG_TS_KEEP = 32;
export const EG_TS_LAG_MAX_MS = 300;
export const EG_POSE_WAIT_MS = 800;
export const EG_POSE_NEAR_MS = 300;
export const EG_TRAIL_MS = 3000;
export const EG_TRAIL_MAX = 40;

export const egPoseClock = () => ({ u: 0, ts: /** @type {number|null} */ (null), offs: /** @type {number[]} */ ([]), t: -Infinity, h: 0 });
/**
 * @param {{u: number, ts: number|null, offs: number[], t: number, h?: number}} C
 * @param {unknown} ts
 * @param {number} arrival
 * @returns {number|null}
 */
export function egPoseShared(C, ts, arrival) {
  if (!Number.isInteger(ts)) { C.t = Math.max(C.t, arrival); return C.t; }
  const T = /** @type {number} */ (ts);
  if (C.ts != null) { const d = poseTsDiff(T, C.ts); if (d < 0) return null; C.u += d; }
  C.ts = T;
  C.offs.push(arrival - C.u);
  if (C.offs.length > EG_TS_KEEP) C.offs.shift();
  let off = Infinity;
  for (const o of C.offs) if (o < off) off = o;
  const h = Math.max(0, Math.min(EG_TS_LAG_MAX_MS, Number.isFinite(C.h) ? /** @type {number} */ (C.h) : 0));
  C.t = Math.min(arrival, Math.max(C.u + off - h, C.t, arrival - EG_TS_LAG_MAX_MS));
  return C.t;
}
export function egTrailPush(tr, e) {
  tr.push(e);
  while (tr.length > EG_TRAIL_MAX || (tr.length && e[0] - tr[0][0] > EG_TRAIL_MS)) tr.shift();
  return tr;
}
export function egTrailAt(tr, t) { let q = null; for (const e of tr ?? []) { if (e[0] <= t) q = e; else break; } return q; }
export function egTrailAfter(tr, t) { for (const e of tr ?? []) if (e[0] > t) return e; return null; }
export const egTrailNear = (tr, t) => (tr ?? []).some((e) => Math.abs(e[0] - t) <= EG_POSE_NEAR_MS);
export const egTrailReady = (tr, at, now) => now >= at + EG_POSE_WAIT_MS || !!egTrailAfter(tr, at);

export const EG_FLOOR_UNDER_M = 0.5;
export const EG_FLOOR_OVER_M = 3.0;
/**
 * @param {any} spec
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function egFightFloorAt(spec, x, y, z) {
  let best = null;
  for (const f of spec?.fl ?? []) {
    const fy = f.y ?? 0;
    if (!(fy <= y + EG_FLOOR_UNDER_M && y - fy <= EG_FLOOR_OVER_M)) continue;
    if (!(f.t === 'p' ? egPolyIn(f.poly, x, z) : f.t === 'd' ? Math.hypot(x - f.x, z - f.z) <= f.r : segDist(x, z, f.ax, f.az, f.bx, f.bz) <= f.hw)) continue;
    if (!best || fy > (best.y ?? 0)) best = f;
  }
  return best;
}
/**
 * @param {any} spec
 * @param {any} bl
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function egBlowLandsOn(spec, bl, x, y, z) {
  const by = egFeetY(spec, bl?.y), H = egFeetY(spec, y);
  if (!Number.isFinite(by) || !Number.isFinite(H) || bl.on) return true;
  const f = egFightFloorAt(spec, x, H, z);
  if (!egOneStorey(f ? f.y ?? 0 : H, by)) return false;
  const ys = f ? egStampFloors(spec, bl.s?.[0], by) : null;
  return !ys || ys.includes(f.y ?? 0);
}

export const EG_RIDE_KINDS = Object.freeze(['drift', 'rail', 'drum']);
export const EG_RIDE_DOWN_M = 0.3;
export const EG_RIDE_UP_M = 0.6;
const r2 = (v) => Math.round(v * 100) / 100;
const ridden = (spec, i) => { const s = spec?.steps?.[i]; return s && s.i === i && EG_RIDE_KINDS.includes(s.kind) ? s : null; };
/**
 * @param {any} spec
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} tS
 */
export function egRideOf(spec, x, y, z, tS) {
  for (const s of spec?.steps ?? []) {
    if (!EG_RIDE_KINDS.includes(s.kind)) continue;
    const q = egPieceAt(s, tS);
    if (!q.solid) continue;
    const dx = x - (s.x + q.dx), dz = z - (s.z + q.dz), dy = y - s.y;
    if (Math.abs(dx) <= s.w / 2 + EG_BODY_R && Math.abs(dz) <= s.d / 2 + EG_BODY_R && dy >= -EG_RIDE_DOWN_M && dy <= EG_RIDE_UP_M) return [s.i, r2(dx), r2(dy), r2(dz)];
  }
  return null;
}
/**
 * @param {any} spec
 * @param {any} pl
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} tS
 */
export function egRideHolds(spec, pl, x, y, z, tS) {
  const s = Array.isArray(pl) ? ridden(spec, pl[0]) : null;
  if (!s || !(Math.abs(pl[1]) <= s.w / 2 + EG_BODY_R && Math.abs(pl[3]) <= s.d / 2 + EG_BODY_R && pl[2] >= -EG_RIDE_DOWN_M && pl[2] <= EG_RIDE_UP_M)) return false;
  if (!(y - s.y >= -EG_RIDE_DOWN_M && y - s.y <= EG_RIDE_UP_M)) return false;
  for (const t of [tS - EG_SUPPORT_LAG_S, tS, tS + EG_SUPPORT_LAG_S]) {
    const q = egPieceAt(s, t);
    if (Math.abs(x - (s.x + q.dx)) <= s.w / 2 + EG_BODY_R && Math.abs(z - (s.z + q.dz)) <= s.d / 2 + EG_BODY_R) return true;
  }
  return false;
}
export function egRideAt(spec, pl, tS) {
  const s = Array.isArray(pl) ? ridden(spec, pl[0]) : null;
  if (!s) return null;
  const q = egPieceAt(s, tS);
  return [s.x + q.dx + pl[1], s.y + pl[2], s.z + q.dz + pl[3]];
}

export const EG_SUPPORT_PAD = EG_BODY_R;
export const EG_SUPPORT_LAG_S = 0.15;
export const EG_SUPPORT_UP_M = 0.6;
export const EG_SUPPORT_DOWN_M = 1.0;
export const EG_CLIMB_NEAR_M = 3;
export const EG_HOLD = Object.freeze({ none: 0, island: 1, still: 2, piece: 3 });
const yOn = (y, fy) => y <= fy + EG_SUPPORT_UP_M && y >= fy - EG_SUPPORT_DOWN_M;
export const EG_TUBE_MOUTH_M = 3;
export const EG_TUBE_MOUTH_S = EG_WAIT_MAX + (EG_SET_MARGIN * EG_TUBE_MOUTH_M) / EG_SPAN_RUN_MPS;
export const egTubeFromMouth = (spec) => !!spec?.tube && egRouted(spec);
export const egTubeAtMouth = (spec, x, y, z) => {
  const T = spec?.tube;
  if (!egTubeFromMouth(spec) || Math.abs(y - (T.y ?? 0)) > EG_TUBE_MOUTH_M) return false;
  return Math.hypot(x - T.x, y - (T.y ?? 0), z - T.z0) <= EG_TUBE_MOUTH_M || (Math.abs(x - T.x) <= T.halfW && z >= T.z0 && z <= T.z1);
};
/**
 * @param {any} spec
 * @param {number} hw
 * @param {number} tm
 * @param {number} tMs
 */
export function egTubeEdgeIn(spec, hw, tm, tMs) {
  const T = spec?.tube;
  if (!T) return -Infinity;
  if (egRouted(spec)) return tm > 0 ? egTubeEdge(T, tMs - tm - (EG_TUBE_MOUTH_S - T.start) * 1000) : -Infinity;
  return hw > 0 ? egTubeEdge(T, tMs - hw) : -Infinity;
}

const bandFallen = (spec, b, z, hw, tMs, tm = 0) => hw > 0 && ((b.role === 'walk' && z < egWallFallenZ(spec, hw, tMs)) || (b.role === 'tube' && !!spec.tube && z < egTubeEdgeIn(spec, hw, tm, tMs)));

export const EG_VOID_DROP_M = EG_DROP_CM / 100 + 0.25;
export const egStepOffReach = (dy) => EG_SPAN_RUN_MPS * Math.sqrt((2 * Math.max(0, dy)) / EG_JUMP_G) + EG_BODY_R;
/**
 * @param {any} spec
 * @param {number} fromY
 * @param {number[]} a
 * @param {number[]} b
 */
export function egVoidCrossed(spec, fromY, a, b) {
  const V = spec?.voids;
  if (!V?.length || !a || !b || !Number.isFinite(fromY) || !(b[1] < a[1])) return null;
  for (const v of V) {
    if (!(fromY > v.y0 && b[1] <= v.y1 && a[1] >= v.y0)) continue;
    const pad = egStepOffReach(fromY - v.y0), along = (y) => { const k = (a[1] - y) / (a[1] - b[1]); return [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]; };
    const yTop = Math.min(a[1], v.y1), yFoot = Math.max(b[1], v.y0);
    for (const [x, z] of [along(yTop), along(yFoot), [b[0], b[2]]]) if (egPolyIn(v.poly, x, z, pad)) return v;
  }
  return null;
}
/**
 * @param {{ v: any }} P
 * @param {any} spec
 * @param {number} fromY
 * @param {number[]|null} a
 * @param {number[]} b
 * @param {boolean} held
 */
export function egVoidStep(P, spec, fromY, a, b, held) {
  if (!P.v && a) P.v = egVoidCrossed(spec, fromY, a, b);
  const hit = P.v && fromY - b[1] >= EG_VOID_DROP_M ? P.v : null;
  if (held || hit) P.v = null;
  return hit;
}
/**
 * @param {any} spec
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} tS
 * @param {boolean} plan
 * @param {number} hw
 * @param {number} [tm]
 */
function groundAt(spec, x, y, z, tS, plan, hw, tm = 0) {
  const P = EG_SUPPORT_PAD + (plan ? EG_CLIMB_NEAR_M : 0), on = (fy) => plan || yOn(y, fy ?? 0);
  const D = spec?.discs ?? [], Bd = spec?.bands ?? [], Ln = spec?.lanes ?? [], R = spec?.ramps ?? [];
  for (let i = 0; i < D.length; i++) { const d = D[i]; if (Math.hypot(x - d.x, z - d.z) <= d.r + P && on(d.y)) return d.role === 'end' ? 'e' : d.role === 'arrive' ? 'a' : `d${i}`; }
  for (let i = 0; i < Bd.length; i++) { const b = Bd[i]; if (z >= b.z0 - P && z <= b.z1 + P && Math.abs(x - b.x) <= b.halfW + P && on(b.y) && !bandFallen(spec, b, z, hw, tS * 1000, tm)) return `b${i}`; }
  for (let i = 0; i < Ln.length; i++) { const l = Ln[i]; if (segDist(x, z, l.ax, l.az, l.bx, l.bz) <= l.hw + P && on(l.y)) return `l${i}`; }
  for (let i = 0; i < R.length; i++) {
    const r = R[i], dx = r.bx - r.ax, dz = r.bz - r.az, L2 = dx * dx + dz * dz, u = L2 > 0 ? Math.max(0, Math.min(1, ((x - r.ax) * dx + (z - r.az) * dz) / L2)) : 0;
    if (segDist(x, z, r.ax, r.az, r.bx, r.bz) <= r.hw + P && on(r.y0 + (r.y1 - r.y0) * u)) return `r${i}`;
  }
  const H = spec?.heroes ?? [], byHero = (spec?.law ?? 0) >= 9;
  for (let k = 0; k < H.length; k++) for (const [i, f] of H[k].floors.entries()) if (on(f.y) && egPolyIn(f.poly, x, z, P)) return byHero ? `h${k}:${i}` : `h${i}`;
  return '';
}
/**
 * @param {any} spec
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} tS
 * @param {boolean} [plan]
 * @param {number} [hw]
 * @param {Array<{h: number, g: number, from: number, until: number}>|null} [bridges]
 * @param {number} [tm]
 */
export function egSupportAt(spec, x, y, z, tS, plan = false, hw = 0, bridges = null, tm = 0) {
  const g = groundAt(spec, x, y, z, tS, plan, hw, tm);
  if (g) return g === 'e' ? EG_HOLD.still : EG_HOLD.island;
  const P = EG_SUPPORT_PAD + (plan ? EG_CLIMB_NEAR_M : 0), on = (fy) => plan || yOn(y, fy ?? 0);
  if (egBridgeHolds(spec, bridges, x, y, z, tS * 1000, plan ? Infinity : EG_SUPPORT_UP_M, plan ? Infinity : EG_SUPPORT_DOWN_M, P)) return EG_HOLD.piece;
  for (const s of spec?.steps ?? []) {
    const fy = s.y ?? 0;
    if (!plan && !(y <= fy + EG_SUPPORT_UP_M && y >= fy - (s.kind === 'sink' ? EG_SINK_GONE_M : EG_SUPPORT_DOWN_M))) continue;
    for (const t of [tS - EG_SUPPORT_LAG_S, tS, tS + EG_SUPPORT_LAG_S]) {
      const q = egPieceAt(s, t);
      if (!q.solid && !plan) continue;
      if (Math.abs(x - (s.x + q.dx)) <= s.w / 2 + P && Math.abs(z - (s.z + q.dz)) <= s.d / 2 + P) return EG_HOLD.piece;
    }
  }
  for (const a of spec?.alcoves ?? []) if (Math.hypot(x - a.x, z - a.z) <= 1.8 + P && on(a.y)) return EG_HOLD.still;
  return EG_HOLD.none;
}
export function egBridgeHolds(spec, bridges, x, y, z, tMs, up = EG_SUPPORT_UP_M, down = EG_SUPPORT_DOWN_M, pad = EG_SUPPORT_PAD) {
  for (const q of bridges ?? []) {
    if (!q || q.h !== spec?.h || !(tMs >= q.from && tMs < q.until)) continue;
    if (egOnBridge(egBridgeOf(spec, q.g), x, y, z, up, down, pad)) return true;
  }
  return false;
}
export function egFallenAt(spec, hw, x, y, z, tMs, tm = 0) {
  if (!(hw > 0)) return false;
  const over = (spec?.bands ?? []).some((b) => z >= b.z0 && z <= b.z1 && Math.abs(x - b.x) <= b.halfW && yOn(y, b.y ?? 0) && bandFallen(spec, b, z, hw, tMs, tm));
  return over && egSupportAt(spec, x, y, z, tMs / 1000, false, hw, null, tm) === EG_HOLD.none;
}

export { EG_FAST_RUN_MPS };
export const EG_FAIR_RUN_X = 1.1;
export const EG_FAIR_CARRY_MPS = 4;
export const EG_FAIR_SNAP_M = 2.5;
export const EG_FAIR_WIN_MS = 500;
export const EG_CAST_NEAR_M = 3;
export const EG_AIR_MAX_S = 2.5;
export const EG_FALL_M = 3;
export const EG_BLIND_MS = 400;
export const EG_FAIR_BLIND_MAX = 0.3;
/**
 * @param {ReturnType<typeof egFairNew>} A
 * @param {number[]} L
 * @param {{x: number, y: number, z: number}} p
 * @param {number} hold
 */
export const egStillGap = (A, L, p, hold) => !!hold && !!A.sup && A.sup[0] === L[0] && Math.hypot(p.x - L[1], p.y - L[2], p.z - L[3]) <= EG_FAIR_SNAP_M;
// Equals EG_FAIR_WIRE_WORDS in net/wire.js, which imports no law of the Spire.
export const EG_FAIR_WORDS = Object.freeze(['blind', 'speed', 'air', 'void']);
export const EG_FAIR_SPAN_MIN_MS = 2000;
export const EG_FAIR_REPEAT_MS = 5000;

/**
 * @param {number} h
 * @param {number} [hw]
 */
export const egFairNew = (h, hw = 0) => ({ h, hw, last: /** @type {number[]|null} */ (null), sup: /** @type {number[]|null} */ (null), isl: /** @type {number[]|null} */ (null), airAt: 0, airBrk: 0,
  win: /** @type {number[]|null} */ (null), brk: 0, brks: 0, why: '', refuse: 0, fast: 0, blind: 0, span: 0, from: 0, cross: 0, cblind: 0, road: 0, wake: 0,
  far: /** @type {number|null} */ (null), fnew: 0, seen: /** @type {string[]} */ ([]), atEnd: 0 });

function broke(A, why, t) {
  A.brk++; A.brks++; A.why = why;
  if (A.brks >= 2) A.refuse = t + EG_FAIR_REPEAT_MS;
}
/**
 * @param {ReturnType<typeof egFairNew>} A
 * @param {any} spec
 * @param {{x: number, y: number, z: number, ride?: boolean, cl?: boolean}} p
 * @param {number} t
 * @param {Array<{h: number, g: number, from: number, until: number}>|null} [bridges]
 */
export function egFairPose(A, spec, p, t, bridges = null) {
  if (![p.x, p.y, p.z, t].every(Number.isFinite)) return;
  const L = A.last;
  const hold = p.ride ? EG_HOLD.piece : egSupportAt(spec, p.x, p.y, p.z, t / 1000, false, A.hw ?? 0, bridges, A.tm ?? 0) || (p.cl && egSupportAt(spec, p.x, p.y, p.z, t / 1000, true, 0, bridges) ? EG_HOLD.piece : EG_HOLD.none);
  A.last = [t, p.x, p.y, p.z];
  A.vz = 0;
  if (!A.from) A.from = t;
  if (!L) { if (hold) { A.sup = [t, p.x, p.y, p.z]; if (hold === EG_HOLD.island) A.isl = [p.x, p.z]; } farther(A, spec, p, t, hold); return; }
  const dt = t - L[0];
  if (!(dt > 0)) return;
  A.span += dt;
  let fair = true;
  if (dt > EG_BLIND_MS && !egStillGap(A, L, p, hold)) {
    A.blind += dt; A.win = null; A.airAt = hold ? 0 : t; A.airBrk = 0; A.vp = null;
  } else {
    const d = Math.hypot(p.x - L[1], p.z - L[3]);
    const fell = !!A.sup && L[2] < A.sup[2] - EG_FALL_M;
    const home = (q) => !!q && Math.hypot(p.x - q[0], p.z - q[1]) <= EG_CAST_NEAR_M;
    const back = hold === EG_HOLD.island && egRouteAlongAt(spec, p.x, p.y, p.z) < egRouteAlongAt(spec, L[1], L[2], L[3]) - EG_FAIR_SNAP_M;
    if (fell || (d > EG_FAIR_SNAP_M && hold && (back || home(A.isl) || (A.sup && home([A.sup[1], A.sup[3]]))))) A.win = null;
    else {
      const w = (A.win ??= [0, 0]);
      w[0] += d; w[1] += dt;
      if (w[0] > (EG_FAST_RUN_MPS * EG_FAIR_RUN_X + EG_FAIR_CARRY_MPS) * (Math.max(w[1], EG_FAIR_WIN_MS) / 1000) + EG_FAIR_SNAP_M) { broke(A, 'speed', t); fair = false; A.win = null; }
      else if (w[1] >= EG_FAIR_WIN_MS) { A.fast = Math.max(A.fast, Math.round((w[0] / (w[1] / 1000)) * 100)); A.win = null; }
    }
    if (hold) { A.airAt = 0; A.airBrk = 0; }
    else {
      if (!A.airAt) A.airAt = A.sup ? Math.max(A.sup[0], L[0]) : L[0];
      const falling = !!A.sup && p.y < A.sup[2] - EG_FALL_M;
      if (!falling && !A.airBrk && (t - A.airAt) / 1000 > EG_AIR_MAX_S) { A.airBrk = 1; broke(A, 'air', t); fair = false; }
    }
    if (A.sup && egVoidStep((A.vp ??= { v: null }), spec, A.sup[2], [L[1], L[2], L[3]], [p.x, p.y, p.z], !!hold)) {
      A.vz = 1; A.vd = egRouteAlongAt(spec, A.sup[1], A.sup[2], A.sup[3]); broke(A, 'void', t); fair = false;
    }
  }
  if (hold) A.sup = [t, p.x, p.y, p.z];
  if (hold === EG_HOLD.island && fair && !(A.vd != null && egRouteAlongAt(spec, p.x, p.y, p.z) > A.vd + EG_FAIR_SNAP_M)) { A.brk = 0; A.isl = [p.x, p.z]; A.vd = null; }
  farther(A, spec, p, t, hold);
}
/**
 * @param {ReturnType<typeof egFairNew>} A
 * @param {any} spec
 * @param {{x: number, y: number, z: number}} p
 * @param {number} t
 * @param {number} hold
 */
function farther(A, spec, p, t, hold) {
  if (!hold || A.brk !== 0) return;
  const at = egRouteAlongAt(spec, p.x, p.y, p.z);
  if (A.far == null || at > A.far) A.far = at;
  if (hold !== EG_HOLD.island) return;
  const g = groundAt(spec, p.x, p.y, p.z, t / 1000, false, A.hw ?? 0, A.tm ?? 0);
  if (!g || g === 'a' || (A.seen ??= []).includes(g)) return;
  A.seen.push(g); A.fnew = t;
}
export const egFairBlind = (A) => !!A && A.span >= EG_FAIR_SPAN_MIN_MS && A.blind / A.span > EG_FAIR_BLIND_MAX;
export const egFairOk = (A) => !A || (A.brk === 0 && !egFairBlind(A));
export const egFairRefuses = (A, now) => !!A && now < A.refuse;
export function egFairCross(A, t, road = 0) {
  if (!A || A.cross || !A.from) return;
  A.cross = Math.max(1, t - A.from); A.cblind = A.span > 0 ? A.blind / A.span : 0; A.road = road;
}
export function egCrossMinMs(spec, road = 0) {
  if (!spec?.arrive || !spec?.end) return 0;
  return egCrossMin(spec, road);
}
/**
 * @param {ReturnType<typeof egFairNew>|null} A
 * @param {any} spec
 */
export function egFairMeasure(A, spec) {
  if (!A || !A.span) return null;
  return [Math.round(A.cross / 100), Math.round(egCrossMinMs(spec, A.road) / 100), Math.round(100 * (A.cross ? A.cblind : A.blind / A.span)), A.brks, A.fast, A.wake ? 1 : 0];
}
