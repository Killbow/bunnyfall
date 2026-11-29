// @ts-check
import { segDist, egPolyIn, egPolyDist, egPolyKeep } from './egShape.js';

export const EG_RING_WALL_SIDES = 32;
const RING_ALCOVE_LAW = 10;
/**
 * @param {any} spec
 * @param {any} d
 * @param {number} k
 * @param {number} [n]
 */
export function egRingSideOpen(spec, d, k, n = EG_RING_WALL_SIDES) {
  const w = egRingSideWalls(spec, d, k, n);
  return !(w.length === 1 && w[0][0] === 0 && w[0][1] === 1);
}
export const EG_RING_DOOR = Object.freeze({ w: 2.2, h: 2.8 });
/**
 * @param {any} spec
 * @param {any} d
 * @param {number} k
 * @param {number} [n]
 * @returns {number[][]}
 */
export function egRingSideWalls(spec, d, k, n = EG_RING_WALL_SIDES) {
  const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, mid = (a0 + a1) / 2;
  if (Math.abs(Math.sin(mid)) < 0.2) return [];
  let walls = [[0, 1]];
  if (!((spec?.law ?? spec?.v ?? 0) >= RING_ALCOVE_LAW)) return walls;
  const x0 = d.x + Math.sin(a0) * d.r, z0 = d.z + Math.cos(a0) * d.r, vx = d.x + Math.sin(a1) * d.r - x0, vz = d.z + Math.cos(a1) * d.r - z0, L = Math.hypot(vx, vz);
  for (const a of spec.alcoves ?? []) {
    if (Math.abs((a.y ?? 0) - (d.y ?? 0)) >= 1 || Math.abs((a.x - x0) * vz - (a.z - z0) * vx) / L > 2) continue;
    if (spec.frags && !spec.frags.some((f) => f.cls === 'chamber' && Math.abs(f.x - d.x) < 0.01 && a.z > f.z0 && a.z < f.z1)) continue;
    const t = ((a.x - x0) * vx + (a.z - z0) * vz) / (L * L), h = EG_RING_DOOR.w / 2 / L;
    if (t + h <= 0 || t - h >= 1) continue;
    walls = walls.flatMap(([s0, s1]) => [[s0, Math.min(s1, t - h)], [Math.max(s0, t + h), s1]]).filter(([s0, s1]) => s1 - s0 > 1e-3);
  }
  return walls;
}

export const EG_STRIKE_PAD_M = 1.5;
export const EG_GROUND_UNDER_M = 0.5;
export const EG_GROUND_OVER_M = 3.0;

export const EG_HEIGHT_LAW = 9;
export const EG_STACK_M = 4;
export const egByHeight = (/** @type {any} */ spec) => (spec?.law ?? spec?.v ?? 0) >= EG_HEIGHT_LAW;
export const egFeetY = (/** @type {any} */ spec, /** @type {number|undefined} */ y) => (egByHeight(spec) && Number.isFinite(y) ? /** @type {number} */ (y) : NaN);
export const egBears = (/** @type {number} */ fy, /** @type {number} */ y) => !Number.isFinite(y) || (fy <= y + EG_GROUND_UNDER_M && y - fy <= EG_GROUND_OVER_M);
export const egOneStorey = (/** @type {number} */ a, /** @type {number} */ b) => !Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) < EG_STACK_M;
export const EG_PIECE_TOUCH_M = 0.3;
export const EG_LEVEL_M = 0.6;
export const EG_DROP_M = 4.6;
export const EG_NODE_REACH_M = 0.7;
export const EG_ROCK_M = 3;
export const EG_AIR_CLEAR_M = 1;

const _views = new WeakMap(), _graphs = new WeakMap(), _airs = new WeakMap();
const disc = (d, g) => ({ t: 'd', x: d.x, z: d.z, r: d.r, y: d.y ?? 0, g });

/** @param {any} spec */
export function egFightView(spec) {
  if (!spec || typeof spec !== 'object') return spec;
  const had = _views.get(spec);
  if (had) return had;
  const extra = [];
  if (spec.kind === 'span') {
    for (const d of spec.islands ?? []) extra.push(disc(d, 'island'));
    for (const d of [spec.arrive, spec.end]) if (d) extra.push(disc(d, 'plate'));
  }
  for (const d of spec.discs ?? []) if (d.role === 'pillar' || d.role === 'winch') extra.push(disc(d, d.role));
  const view = extra.length ? { ...spec, fl: [...(spec.fl ?? []), ...extra] } : spec;
  _views.set(spec, view);
  return view;
}
const holds = (f, x, z, pad = 0) => (f.t === 'p' ? egPolyIn(f.poly, x, z, pad) : f.t === 'd' ? Math.hypot(x - f.x, z - f.z) <= f.r + pad : segDist(x, z, f.ax, f.az, f.bx, f.bz) <= f.hw + pad);
export const EG_SEE_STEP_M = 0.5;
export function egSeesIn(poly, ax, az, bx, bz) {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / EG_SEE_STEP_M));
  for (let k = 1; k < n; k++) if (!egPolyIn(poly, ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, EG_PIECE_TOUCH_M)) return false;
  return true;
}
function polyPortal(a, b) {
  const pts = [];
  const own = (f) => {
    if (f.t === 'p') f.poly.forEach((p, i) => { const q = f.poly[(i + 1) % f.poly.length]; pts.push([p[0], p[1]], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); });
    else if (f.t === 'd') pts.push([f.x, f.z]);
    else pts.push([f.ax, f.az], [f.bx, f.bz], [(f.ax + f.bx) / 2, (f.az + f.bz) / 2]);
  };
  own(a); own(b);
  const toward = (f, g) => { if (f.t !== 'p') return; for (const p of [...pts]) if (holds(g, p[0], p[1], EG_PIECE_TOUCH_M)) pts.push(egPolyKeep(f.poly, p[0], p[1], 0)); };
  toward(a, b); toward(b, a);
  const both = pts.filter((p) => holds(a, p[0], p[1], EG_PIECE_TOUCH_M) && holds(b, p[0], p[1], EG_PIECE_TOUCH_M));
  if (!both.length) return null;
  const mx = both.reduce((v, p) => v + p[0], 0) / both.length, mz = both.reduce((v, p) => v + p[1], 0) / both.length;
  let best = both[0], bd = Infinity;
  for (const p of both) { const d = Math.hypot(p[0] - mx, p[1] - mz); if (d < bd - 1e-9) { bd = d; best = p; } }
  return [best[0], best[1]];
}
/**
 * @param {any} view
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} [pad]
 */
export function egGroundAt(view, x, y, z, pad = 0) {
  let best = null;
  const high = Number.isFinite(y);
  for (const f of view?.fl ?? []) {
    const fy = f.y ?? 0;
    if (high && !(fy <= y + EG_GROUND_UNDER_M && y - fy <= EG_GROUND_OVER_M)) continue;
    if (!holds(f, x, z, pad)) continue;
    if (!best || (high ? fy > (best.y ?? 0) : fy < (best.y ?? 0))) best = f;
  }
  return best;
}
const cm = (v) => Math.round(v * 100) / 100;
/**
 * @param {any} view
 * @param {number} x
 * @param {number} z
 * @param {number} [y0]
 * @param {number} [none]
 */
export function egFeetAt(view, x, z, y0 = NaN, none = 0) {
  const f = (Number.isFinite(y0) ? egGroundAt(view, x, y0, z, EG_PIECE_TOUCH_M) : null) ?? egGroundAt(view, x, NaN, z, EG_PIECE_TOUCH_M);
  return cm(f ? f.y ?? 0 : Number.isFinite(y0) ? y0 : none);
}
export function egStoreyY(view, x, y, z) {
  if (!Number.isFinite(y)) return NaN;
  const f = egGroundAt(view, x, y, z, EG_PIECE_TOUCH_M);
  return f ? f.y ?? 0 : y;
}

function closest(a, b) {
  const seg = (f) => (f.t === 'd' ? [f.x, f.z, f.x, f.z] : [f.ax, f.az, f.bx, f.bz]);
  const [p1x, p1z, q1x, q1z] = seg(a), [p2x, p2z, q2x, q2z] = seg(b);
  const d1x = q1x - p1x, d1z = q1z - p1z, d2x = q2x - p2x, d2z = q2z - p2z, rx = p1x - p2x, rz = p1z - p2z;
  const A = d1x * d1x + d1z * d1z, E = d2x * d2x + d2z * d2z, Fv = d2x * rx + d2z * rz;
  let s = 0, t = 0;
  const cl = (v) => Math.max(0, Math.min(1, v));
  if (A <= 1e-9 && E <= 1e-9) { s = 0; t = 0; }
  else if (A <= 1e-9) { s = 0; t = cl(Fv / E); }
  else {
    const C = d1x * rx + d1z * rz;
    if (E <= 1e-9) { t = 0; s = cl(-C / A); }
    else {
      const Bv = d1x * d2x + d1z * d2z, den = A * E - Bv * Bv;
      s = den > 1e-9 ? cl((Bv * Fv - C * E) / den) : 0;
      t = (Bv * s + Fv) / E;
      if (t < 0) { t = 0; s = cl(-C / A); } else if (t > 1) { t = 1; s = cl((Bv - C) / A); }
    }
  }
  return [p1x + d1x * s, p1z + d1z * s, p2x + d2x * t, p2z + d2z * t];
}
const radius = (f) => (f.t === 'd' ? f.r : f.hw);
export function egPortalOf(a, b) {
  if (a.t === 'p' || b.t === 'p') return polyPortal(a, b);
  const [ax, az, bx, bz] = closest(a, b), d = Math.hypot(bx - ax, bz - az), ra = radius(a), rb = radius(b);
  if (d > ra + rb + EG_PIECE_TOUCH_M) return null;
  if (d < 1e-6) return [ax, az];
  const k = Math.max(0, Math.min(d, (d - rb + ra) / 2)) / d;
  return [ax + (bx - ax) * k, az + (bz - az) * k];
}
/** @param {any} view */
export function egWalkGraph(view) {
  const had = _graphs.get(view);
  if (had) return had;
  const fl = view?.fl ?? [];
  const arches = (view?.deco ?? []).filter((d) => d.t === 'arch');
  /** @type {{ f: number, side: number }[]} */
  const rg = [];
  const archOf = fl.map((f) => (f.t === 'd' ? arches.find((d) => Math.abs(d.x - f.x) < 0.05 && Math.abs(d.z - f.z) < 0.05) ?? null : null));
  const rgOf = fl.map((f, i) => (archOf[i] ? [rg.push({ f: i, side: -1 }) - 1, rg.push({ f: i, side: 1 }) - 1] : [rg.push({ f: i, side: 0 }) - 1]));
  const regionIn = (i, z) => (archOf[i] ? rgOf[i][z < archOf[i].z ? 0 : 1] : rgOf[i][0]);
  /** @type {{ x: number, z: number, rg: number }[]} */
  const nodes = [];
  /** @type {Array<Array<[number, number]>>} */
  const adj = [];
  const node = (x, z, r) => { nodes.push({ x, z, rg: r }); adj.push([]); return nodes.length - 1; };
  const edge = (a, b, w, both = true) => { adj[a].push([b, w]); if (both) adj[b].push([a, w]); };
  const byH = egByHeight(view);
  for (let a = 0; a < fl.length; a++) for (let b = a + 1; b < fl.length; b++) {
    const A = fl[a], Bp = fl[b], dy = (A.y ?? 0) - (Bp.y ?? 0);
    if (Math.abs(dy) > EG_DROP_M) continue;
    const P = egPortalOf(A, Bp);
    if (!P) continue;
    if (byH && Math.abs(dy) > EG_LEVEL_M) {
      const hi = dy > 0 ? a : b, lo = dy > 0 ? b : a, D = egDropAt(view, hi, lo, P);
      if (D) edge(node(D[0], D[1], regionIn(hi, D[1])), node(D[2], D[3], regionIn(lo, D[3])), 0.5, false);
      continue;
    }
    const na = node(P[0], P[1], regionIn(a, P[1])), nb = node(P[0], P[1], regionIn(b, P[1]));
    if (Math.abs(dy) <= EG_LEVEL_M) edge(na, nb, 0);
    else edge(dy > 0 ? na : nb, dy > 0 ? nb : na, 0.5, false);
  }
  const at = (x, z, y, pad = EG_PIECE_TOUCH_M + 0.3) => { let k = -1; for (let i = 0; i < fl.length; i++) if (Math.abs((fl[i].y ?? 0) - y) <= EG_LEVEL_M && holds(fl[i], x, z, pad) && (k < 0 || (fl[i].y ?? 0) > (fl[k].y ?? 0))) k = i; return k; };
  const inHero = (x, z) => (view?.heroes ?? []).some((h) => x >= h.box[0] && x <= h.box[3] && z >= h.box[2] && z <= h.box[5]);
  for (const q of view?.ramps ?? []) {
    if (inHero((q.ax + q.bx) / 2, (q.az + q.bz) / 2)) continue;
    const lo = at(q.ax, q.az, q.y0), hi = at(q.bx, q.bz, q.y1);
    if (lo < 0 || hi < 0) continue;
    edge(node(q.ax, q.az, regionIn(lo, q.az)), node(q.bx, q.bz, regionIn(hi, q.bz)), Math.hypot(q.bx - q.ax, q.bz - q.az));
  }
  const ALONG = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9, 0, 1];
  const edgeFoot = (ps, y) => {
    if (ps.length < 2) return null;
    for (const t of ALONG) { const x = ps[0][0] + (ps[1][0] - ps[0][0]) * t, z = ps[0][2] + (ps[1][2] - ps[0][2]) * t, k = at(x, z, y, EG_PIECE_TOUCH_M); if (k >= 0) return [x, z, k]; }
    return null;
  };
  for (const h of view?.heroes ?? []) for (const q of h.ramps ?? []) {
    const ys = q.poly.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const lo = edgeFoot(q.poly.filter((p) => p[1] === y0), y0), hi = edgeFoot(q.poly.filter((p) => p[1] === y1), y1);
    if (!lo || !hi) continue;
    edge(node(lo[0], lo[1], regionIn(lo[2], lo[1])), node(hi[0], hi[1], regionIn(hi[2], hi[1])), Math.hypot(hi[0] - lo[0], hi[1] - lo[1]));
  }
  for (let i = 0; i < fl.length; i++) if (archOf[i]) { const d = archOf[i]; edge(node(d.x, d.z - 0.8, rgOf[i][0]), node(d.x, d.z + 0.8, rgOf[i][1]), 1.6); }
  const heroRg = (x, z, y) => { let k = -1; for (let i = 0; i < fl.length; i++) if (fl[i].t === 'p' && Math.abs((fl[i].y ?? 0) - y) <= EG_LEVEL_M && holds(fl[i], x, z, EG_PIECE_TOUCH_M) && (k < 0 || (fl[i].y ?? 0) > (fl[k].y ?? 0))) k = i; return k < 0 ? -1 : rgOf[k][0]; };
  for (const q of view?.heroes ?? []) {
    const at = q.graph.nodes.map(([x, y, z]) => { const k = heroRg(x, z, y); return k < 0 ? -1 : node(x, z, k); });
    for (const [a, b] of q.graph.edges) if (at[a] >= 0 && at[b] >= 0) edge(at[a], at[b], Math.hypot(nodes[at[b]].x - nodes[at[a]].x, nodes[at[b]].z - nodes[at[a]].z));
    for (const so of [q.sockets.in, ...q.sockets.out]) { const k = heroRg(so.x, so.z, so.y); if (k >= 0) node(so.x, so.z, k); }
  }
  for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) if (nodes[a].rg === nodes[b].rg && seesRg(view, rg, nodes[a].rg, nodes[a].x, nodes[a].z, nodes[b].x, nodes[b].z)) edge(a, b, Math.hypot(nodes[b].x - nodes[a].x, nodes[b].z - nodes[a].z));
  const G = { rg, nodes, adj, archOf };
  _graphs.set(view, G);
  return G;
}
export const EG_DROP_OUT_M = 0.5;
export const EG_DROP_STEP_M = 0.5;
function openEdges(view, f) {
  for (const q of view?.heroes ?? []) for (const [fi, g] of q.floors.entries()) {
    if (g.y !== f.y || g.poly.length !== f.poly.length || !g.poly.every((p, i) => p[0] === f.poly[i][0] && p[1] === f.poly[i][1])) continue;
    return new Set(q.open.filter((e) => e[0] === fi).map((e) => e[1]));
  }
  return null;
}
function rimOf(view, f) {
  const out = [], S = EG_DROP_STEP_M;
  if (f.t === 'd') {
    const n = Math.max(12, Math.ceil((2 * Math.PI * f.r) / S));
    for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); out.push([f.x + sx * f.r, f.z + cz * f.r, sx, cz]); }
  } else if (f.t === 'l') {
    const L = Math.hypot(f.bx - f.ax, f.bz - f.az), ux = L > 0 ? (f.bx - f.ax) / L : 0, uz = L > 0 ? (f.bz - f.az) / L : 1, n = Math.max(1, Math.ceil(L / S));
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const t = ((k + 0.5) / n) * L; out.push([f.ax + ux * t - s * uz * f.hw, f.az + uz * t + s * ux * f.hw, -s * uz, s * ux]); }
    const c = Math.max(4, Math.ceil((Math.PI * f.hw) / S)), head = Math.atan2(ux, uz);
    for (const [x, z, a0] of [[f.bx, f.bz, head - Math.PI / 2], [f.ax, f.az, head + Math.PI / 2]]) for (let k = 0; k < c; k++) { const a = a0 + ((k + 0.5) / c) * Math.PI; out.push([x + Math.sin(a) * f.hw, z + Math.cos(a) * f.hw, Math.sin(a), Math.cos(a)]); }
  } else {
    const open = openEdges(view, f), P = f.poly;
    for (let e = 0; e < P.length; e++) {
      if (open && !open.has(e)) continue;
      const p = P[e], q = P[(e + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!(L > 0)) continue;
      let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L;
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      if (egPolyIn(P, mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; }
      const n = Math.max(1, Math.ceil(L / S));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, nx, nz]); }
    }
  }
  return out;
}
export function egFloorBetween(view, x, z, y0, y1) {
  const lo = y0 + EG_LEVEL_M, hi = y1 + EG_LEVEL_M, mid = (h) => h > lo && h < hi;
  for (const f of view?.fl ?? []) if (mid(f.y ?? 0) && holds(f, x, z)) return true;
  for (const d of view?.discs ?? []) if (mid(d.y ?? 0) && Math.hypot(x - d.x, z - d.z) <= d.r) return true;
  for (const b of view?.bands ?? []) if (mid(b.y ?? 0) && z >= b.z0 && z <= b.z1 && Math.abs(x - b.x) <= b.halfW) return true;
  for (const l of view?.lanes ?? []) if (mid(l.y ?? 0) && segDist(x, z, l.ax, l.az, l.bx, l.bz) <= l.hw) return true;
  for (const q of view?.ramps ?? []) if (Math.max(q.y0, q.y1) > lo && Math.min(q.y0, q.y1) < hi && segDist(x, z, q.ax, q.az, q.bx, q.bz) <= q.hw) return true;
  for (const q of view?.caves ?? []) {
    if (Math.abs(x - q.x) > q.halfW || z < q.z0 || z > q.z1) continue;
    if (Math.max(q.y, q.yB) > lo && Math.min(q.y, q.yB) < hi) return true;
    if (!q.open && Math.max(q.y, q.yB) + q.height > y0 && Math.max(q.y, q.yB) + q.height < y1) return true;
  }
  for (const q of view?.heroes ?? []) {
    for (const g of q.floors) if (mid(g.y) && egPolyIn(g.poly, x, z)) return true;
    for (const g of q.ramps) { const ys = g.poly.map((p) => p[1]); if (Math.max(...ys) > lo && Math.min(...ys) < hi && egPolyIn(g.poly.map((p) => [p[0], p[2]]), x, z)) return true; }
    for (const c of q.ceil ?? []) if (c.y > y0 && c.y < y1 && egPolyIn(c.poly, x, z)) return true;
  }
  return false;
}
export const egStacked = (view, ax, ay, az, bx, by, bz) => (ay <= by ? egFloorBetween(view, ax, az, ay, by) : egFloorBetween(view, bx, bz, by, ay));
/**
 * @param {any} view
 * @param {number} hi
 * @param {number} lo
 * @param {number[]} P
 * @returns {number[] | null}
 */
export function egDropAt(view, hi, lo, P) {
  const A = view.fl[hi], B = view.fl[lo], yA = A.y ?? 0, yB = B.y ?? 0, air = egAirOf(view);
  let best = null, bd = Infinity;
  for (const [x, z, nx, nz] of rimOf(view, A)) {
    const lx = x + nx * EG_DROP_OUT_M, lz = z + nz * EG_DROP_OUT_M;
    if (!holds(B, lx, lz)) continue;
    if (egFloorBetween(view, lx, lz, yB, yA)) continue;
    if (air.walls.some((w) => w.length > 4 && w[4] < yA + EG_AIR_BODY_M && w[5] > yB && crosses(x, z, lx, lz, w[0], w[1], w[2], w[3]))) continue;
    const d = Math.hypot(x - P[0], z - P[1]);
    if (d < bd - 1e-9) { bd = d; best = [x, z, lx, lz]; }
  }
  return best;
}
function seesRg(view, rg, k, ax, az, bx, bz) { const f = view.fl[rg[k].f]; return f.t !== 'p' || egSeesIn(f.poly, ax, az, bx, bz); }
function inRegion(view, G, k, x, z, pad = 0) {
  const R = G.rg[k], f = view.fl[R.f];
  if (!f || !holds(f, x, z, pad)) return false;
  return R.side === 0 || (R.side < 0 ? z <= G.archOf[R.f].z + pad : z >= G.archOf[R.f].z - pad);
}
/**
 * @param {any} view
 * @param {any} G
 * @param {number} x
 * @param {number} z
 * @param {number} [y]
 * @param {number} [hint]
 */
export function egRegionAt(view, G, x, z, y = NaN, hint = -1) {
  if (hint >= 0 && hint < G.rg.length && inRegion(view, G, hint, x, z, EG_NODE_REACH_M)) return [hint, true];
  let best = -1, bestY = 0;
  const high = Number.isFinite(y);
  for (let k = 0; k < G.rg.length; k++) {
    if (!inRegion(view, G, k, x, z, 0.3)) continue;
    const fy = view.fl[G.rg[k].f].y ?? 0;
    if (high && !(fy <= y + EG_GROUND_UNDER_M && y - fy <= EG_GROUND_OVER_M)) continue;
    if (best < 0 || (high ? fy > bestY : fy < bestY)) { best = k; bestY = fy; }
  }
  if (best >= 0) return [best, true];
  let bd = Infinity;
  for (let k = 0; k < G.rg.length; k++) {
    const f = view.fl[G.rg[k].f], d = f.t === 'p' ? egPolyDist(f.poly, x, z) : f.t === 'd' ? Math.hypot(x - f.x, z - f.z) - f.r : segDist(x, z, f.ax, f.az, f.bx, f.bz) - f.hw;
    const dz = G.rg[k].side === 0 ? 0 : Math.max(0, G.rg[k].side < 0 ? z - G.archOf[G.rg[k].f].z : G.archOf[G.rg[k].f].z - z);
    if (Math.max(d, dz) < bd) { bd = Math.max(d, dz); best = k; }
  }
  return [best, false];
}
export function egKeepInRegion(view, G, k, x, z, inset = 0) {
  const R = G.rg[k], f = view.fl[R.f];
  let px = x, pz = z;
  if (f.t === 'p') [px, pz] = egPolyKeep(f.poly, x, z, inset);
  else if (f.t === 'd') {
    const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), r = Math.max(0, f.r - inset);
    if (d > r) { px = f.x + (dx / (d || 1)) * r; pz = f.z + (dz / (d || 1)) * r; }
  } else {
    const ex = f.bx - f.ax, ez = f.bz - f.az, L2 = ex * ex + ez * ez, t = L2 > 0 ? Math.max(0, Math.min(1, ((x - f.ax) * ex + (z - f.az) * ez) / L2)) : 0;
    const sx = f.ax + ex * t, sz = f.az + ez * t, d = Math.hypot(x - sx, z - sz), w = Math.max(0, f.hw - inset);
    if (d > w) { px = sx + ((x - sx) / (d || 1)) * w; pz = sz + ((z - sz) / (d || 1)) * w; }
  }
  if (R.side !== 0) { const az = G.archOf[R.f].z, m = 0.4 + inset; pz = R.side < 0 ? Math.min(pz, az - m) : Math.max(pz, az + m); }
  return [px, pz];
}
/**
 * @param {any} view
 * @param {any} b
 * @param {any} [G]
 */
export function egWayOn(view, b, G = egWalkGraph(view)) {
  const wn = Number.isInteger(b.wn) && b.wn >= 0 ? G.nodes[b.wn] ?? null : null;
  if (!wn || (b.mv && Math.abs(b.mv.tx - wn.x) <= 0.011 && Math.abs(b.mv.tz - wn.z) <= 0.011)) return;
  if (Math.hypot(wn.x - b.x, wn.z - b.z) <= EG_NODE_REACH_M) { b.fr = wn.rg; b.y = cm(view.fl[G.rg[wn.rg].f]?.y ?? 0); }
  b.wn = -1;
}
/**
 * @param {any} view
 * @param {any} b
 * @param {number} gx
 * @param {number} gz
 * @param {number} [gy]
 * @param {number} [inset]
 * @returns {[number, number, boolean]}
 */
export function egWalkNext(view, b, gx, gz, gy = NaN, inset = 0) {
  if (!view?.fl?.length) return [gx, gz, true];
  const G = egWalkGraph(view);
  const wi = Number.isInteger(b.wn) ? b.wn : -1;
  let wn = wi >= 0 ? G.nodes[wi] ?? null : null;
  if (wn && Math.hypot(wn.x - b.x, wn.z - b.z) <= EG_NODE_REACH_M) { b.fr = wn.rg; wn = null; }
  b.wn = -1;
  const [from] = egRegionAt(view, G, b.x, b.z, Number.isFinite(b.y) ? b.y : NaN, Number.isInteger(b.fr) ? b.fr : -1);
  b.fr = from;
  const to = b.pinned ? from : egRegionAt(view, G, gx, gz, Number.isFinite(gy) ? gy : egFeetY(view, b.y))[0];
  const goal = egKeepInRegion(view, G, to, gx, gz, inset);
  const sees = (k, ax, az, bx, bz) => seesRg(view, G.rg, k, ax, az, bx, bz);
  if (to === from && sees(from, b.x, b.z, goal[0], goal[1])) return [goal[0], goal[1], true];
  const N = G.nodes.length, dist = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), done = new Array(N).fill(false);
  for (let i = 0; i < N; i++) if (G.nodes[i].rg === from && sees(from, b.x, b.z, G.nodes[i].x, G.nodes[i].z)) dist[i] = Math.hypot(G.nodes[i].x - b.x, G.nodes[i].z - b.z);
  if (wn && dist[wi] > Math.hypot(wn.x - b.x, wn.z - b.z)) dist[wi] = Math.hypot(wn.x - b.x, wn.z - b.z);
  let end = -1, endCost = Infinity;
  for (;;) {
    let u = -1;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] >= endCost) break;
    done[u] = true;
    if (G.nodes[u].rg === to && sees(to, G.nodes[u].x, G.nodes[u].z, goal[0], goal[1])) { const c = dist[u] + Math.hypot(goal[0] - G.nodes[u].x, goal[1] - G.nodes[u].z); if (c < endCost) { endCost = c; end = u; } }
    for (const [v, w] of G.adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  if (end < 0) { const p = egKeepInRegion(view, G, from, gx, gz, inset); return [p[0], p[1], true]; }
  const path = [];
  for (let u = end; u >= 0; u = prev[u]) path.unshift(u);
  for (const u of path) {
    const n = G.nodes[u];
    if (Math.hypot(n.x - b.x, n.z - b.z) > EG_NODE_REACH_M) { b.wn = u; return [n.x, n.z, false]; }
    b.fr = n.rg;
  }
  return [goal[0], goal[1], true];
}
/**
 * @param {any} view
 * @param {any} b
 * @returns {[number, number] | null}
 */
export function egWalkFeet(view, b) {
  if (!view?.fl?.length || !Number.isInteger(b?.fr) || b.fr < 0) return null;
  const G = egWalkGraph(view), at = (k) => cm(view.fl[G.rg[k]?.f]?.y ?? 0), n = Number.isInteger(b.wn) && b.wn >= 0 ? G.nodes[b.wn] ?? null : null;
  return [at(b.fr), at(n ? n.rg : b.fr)];
}
export function egArchCut(view, ax, az, bx, bz, y = NaN) {
  let best = null, bt = Infinity;
  const H = egFeetY(view, y);
  for (const d of (view?.deco ?? []).filter((q) => q.t === 'arch')) {
    if ((az - d.z) * (bz - d.z) >= 0 || Math.abs(bz - az) < 1e-9) continue;
    if (Number.isFinite(H) && !(H + EG_AIR_BODY_M > (d.y ?? 0) && H < (d.y ?? 0) + (d.h ?? 0))) continue;
    const t = (d.z - az) / (bz - az), x = ax + (bx - ax) * t;
    if (Math.abs(x - d.x) <= d.w / 2 || Math.abs(x - d.x) > d.r + 1) continue;
    if (t < bt) { bt = t; best = [ax + (bx - ax) * t, d.z]; }
  }
  return best;
}

export const EG_AIR_BODY_M = 2;
/** @param {any} spec */
export function egAirOf(spec) {
  const had = _airs.get(spec);
  if (had) return had;
  /** @type {number[][]} */
  const walls = [], ways = [];
  const C = EG_AIR_CLEAR_M, byH = egByHeight(spec);
  const wall = (/** @type {number[]} */ w, /** @type {number} */ y0, /** @type {number} */ y1) => walls.push(byH ? [...w, y0, y1] : w);
  for (const q of spec?.caves ?? []) {
    if (q.open) continue;
    const y0 = Math.min(q.y, q.yB), y1 = Math.max(q.y, q.yB) + q.height;
    for (const s of [-1, 1]) {
      const x0 = q.x + s * q.halfW, x1 = q.x + s * (q.halfW + EG_ROCK_M);
      wall([x0, q.z0, x0, q.z1], y0, y1); wall([x1, q.z0, x1, q.z1], y0, y1); wall([x0, q.z0, x1, q.z0], y0, y1); wall([x0, q.z1, x1, q.z1], y0, y1);
      ways.push([x1 + s * C, q.z0 - C], [x1 + s * C, q.z1 + C]);
    }
    ways.push([q.x, q.z0 - C], [q.x, q.z1 + C]);
  }
  for (const d of spec?.deco ?? []) {
    if (d.t === 'arch') {
      for (const s of [-1, 1]) wall([d.x + s * (d.w / 2), d.z, d.x + s * (d.r + 2), d.z], d.y ?? 0, (d.y ?? 0) + (d.h ?? 0));
      ways.push([d.x, d.z - C], [d.x, d.z + C]);
    } else if (d.t === 'wall') {
      for (let k = 0; k < EG_RING_WALL_SIDES; k++) {
        const a0 = (k / EG_RING_WALL_SIDES) * Math.PI * 2, a1 = ((k + 1) / EG_RING_WALL_SIDES) * Math.PI * 2;
        const x0 = d.x + Math.sin(a0) * d.r, z0 = d.z + Math.cos(a0) * d.r, x1 = d.x + Math.sin(a1) * d.r, z1 = d.z + Math.cos(a1) * d.r;
        for (const [t0, t1] of egRingSideWalls(spec, d, k)) wall([x0 + (x1 - x0) * t0, z0 + (z1 - z0) * t0, x0 + (x1 - x0) * t1, z0 + (z1 - z0) * t1], d.y ?? 0, (d.y ?? 0) + (d.h ?? 0));
      }
      for (const s of [-1, 1]) ways.push([d.x, d.z + s * (d.r - C)], [d.x, d.z + s * (d.r + C)]);
    }
  }
  for (const q of spec?.heroes ?? []) {
    const open = new Set(q.open.map((e) => `${e[0]}:${e[1]}`));
    q.floors.forEach((f, fi) => {
      const top = Math.min(q.box[4], ...(q.ceil ?? []).map((c) => c.y).filter((y) => y > f.y));
      f.poly.forEach((p, e) => { if (!open.has(`${fi}:${e}`)) { const n = f.poly[(e + 1) % f.poly.length]; wall([p[0], p[1], n[0], n[1]], f.y, top); } });
    });
    ways.push([q.sockets.in.x, q.sockets.in.z - C], [q.sockets.in.x, q.sockets.in.z + C]);
    for (const o of q.sockets.out) ways.push([o.x, o.z - C], [o.x, o.z + C]);
  }
  const A = { walls, ways, sees: /** @type {boolean[][]} */ ([]), at: /** @type {Map<number, boolean[][]>} */ (new Map()) };
  A.sees = ways.map((p) => ways.map((q) => egAirClear(A, p[0], p[1], q[0], q[1])));
  _airs.set(spec, A);
  return A;
}
function seesAt(A, y) {
  if (!Number.isFinite(y) || !A.walls.some((w) => w.length > 4)) return A.sees;
  const k = Math.round(y * 2) / 2;
  let s = A.at.get(k);
  if (!s) { s = A.ways.map((p) => A.ways.map((q) => egAirClear(A, p[0], p[1], q[0], q[1], k))); A.at.set(k, s); }
  return s;
}
function crosses(ax, az, bx, bz, cx, cz, dx, dz) {
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const d1 = o(cx, cz, dx, dz, ax, az), d2 = o(cx, cz, dx, dz, bx, bz), d3 = o(ax, az, bx, bz, cx, cz), d4 = o(ax, az, bx, bz, dx, dz);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}
export function egAirClear(air, ax, az, bx, bz, y = NaN) {
  for (const w of air.walls) if ((w.length < 6 || !Number.isFinite(y) || (y + EG_AIR_BODY_M > w[4] && y < w[5])) && crosses(ax, az, bx, bz, w[0], w[1], w[2], w[3])) return false;
  return true;
}
/**
 * @param {any} spec
 * @param {number} fx
 * @param {number} fz
 * @param {number} tx
 * @param {number} tz
 * @param {number} [y]
 * @returns {[number, number]}
 */
export function egAirNext(spec, fx, fz, tx, tz, y = NaN) {
  const A = egAirOf(spec), H = egFeetY(spec, y), sees = seesAt(A, H);
  if (!A.walls.length || egAirClear(A, fx, fz, tx, tz, H)) return [tx, tz];
  const W = A.ways, N = W.length, dist = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), done = new Array(N).fill(false);
  for (let i = 0; i < N; i++) if (egAirClear(A, fx, fz, W[i][0], W[i][1], H)) dist[i] = Math.hypot(W[i][0] - fx, W[i][1] - fz);
  let end = -1, endCost = Infinity;
  for (;;) {
    let u = -1;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] >= endCost) break;
    done[u] = true;
    if (egAirClear(A, W[u][0], W[u][1], tx, tz, H)) { const c = dist[u] + Math.hypot(tx - W[u][0], tz - W[u][1]); if (c < endCost) { endCost = c; end = u; } }
    for (let v = 0; v < N; v++) if (v !== u && sees[u][v]) { const c = dist[u] + Math.hypot(W[v][0] - W[u][0], W[v][1] - W[u][1]); if (c < dist[v]) { dist[v] = c; prev[v] = u; } }
  }
  if (end < 0) return [tx, tz];
  let u = end;
  while (prev[u] >= 0) u = prev[u];
  return [W[u][0], W[u][1]];
}
export function egAirKeep(spec, x, z, y = NaN) {
  const H = egFeetY(spec, y);
  for (const q of spec?.caves ?? []) {
    if (q.open || z < q.z0 || z > q.z1) continue;
    if (Number.isFinite(H) && !(H + EG_AIR_BODY_M > Math.min(q.y, q.yB) && H < Math.max(q.y, q.yB) + q.height)) continue;
    const d = x - q.x;
    if (Math.abs(d) > q.halfW && Math.abs(d) < q.halfW + EG_ROCK_M) return [q.x + Math.sign(d) * Math.max(0, q.halfW - 0.6), z];
  }
  return [x, z];
}
