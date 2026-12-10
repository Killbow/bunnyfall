// @ts-check
// GRAND CITIES, the skyline (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "a covered market hall"): the
// market house that stands in a capital's or a city's largest square, a big shape that reads from across the town, as
// the market halls of Calpheon and Hernand do. An open arcade of stone arches on a low plinth (the market walks in under
// it), a limewashed, timber-framed hall jettied out over it, a tall tiled roof with gables, and a clock lantern on the
// ridge with a bronze finial. Its ground floor stays open: the arches are 2.2 m to the springing and 2 m across.
// Stands on the ground at its origin, its long sides along x, its front toward -z. Pure.
import { MeshBench, planarUv } from '../../galleonMesh.js';
import { meshOf, block, sphere } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from '../propArt.js';
import { lathe } from './propKit.js';

/** @typedef {import('../../galleonMesh.js').MeshBench} Bench */

/** Every number the hall uses, metres. */
export const HALL_LAW = Object.freeze({
  /** One bay along x; the arcade's half depth (z), the plinth's height, the piers' half width, the bays across z. A
   *  hall is 3 or 4 bays long (8.25 or 11 m). */
  bay: 2.75, halfZ: 3.5, plinth: 0.22, pier: 0.27, across: 2,
  /** The arches: springing, crown, and the frieze's top (the hall's floor). */
  spring: 2.2, crown: 2.9, frieze: 3.35,
  /** The hall: jettied out this far, its walls this high; the roof's eave overhang, pitch rise and the gables. */
  jetty: 0.35, wall: 2.6, eave: 0.45, rise: 3.4,
  /** The clock lantern on the ridge: half width, its walls' height, its spire's height, the finial. */
  lantern: 0.7, lanternWall: 1.5, spire: 1.6, finial: 0.7,
});

const tileOf = (rec) => PROP_TILE[rec] ?? 1;
const tiled = (rec) => ({ tile: [tileOf(rec), tileOf(rec)] });

/** A flat face laid with `rec` by planar projection. @param {Bench} b */
function face(b, rec, pts, n) {
  const t = tileOf(rec);
  b.poly(rec, pts, pts.map((p) => planarUv(p, n, [t, t])), n);
}

/**
 * One side of the arcade: a wall `t` thick in the plane `w = at`, from u0 to u1 along `axis` ('x' or 'z'), from the
 * plinth to the frieze, cut by `n` arches between piers. Its outward side is `out` (+1 or -1 along the other axis).
 * @param {Bench} b
 */
function arcadeSide(b, axis, at, out, u0, u1, n) {
  const L = HALL_LAW, t = L.pier * 2, y0 = L.plinth, P = (u, y, w) => (axis === 'x' ? [u, y, w] : [w, y, u]);
  const nOut = axis === 'x' ? [0, 0, out] : [out, 0, 0], nIn = nOut.map((v) => -v);
  const wOut = at + (out * t) / 2, wIn = at - (out * t) / 2, step = (u1 - u0) / n;
  for (let k = 0; k <= n; k++) {
    // The pier, its base and its capital.
    const u = u0 + k * step, lo = P(u - L.pier, y0, at - L.pier), hi = P(u + L.pier, L.spring, at + L.pier);
    block(b, T.ashlar, [Math.min(lo[0], hi[0]), y0, Math.min(lo[2], hi[2])], [Math.max(lo[0], hi[0]), L.spring, Math.max(lo[2], hi[2])], { ...tiled(T.ashlar), skip: [[0, -1, 0], [0, 1, 0]] });
    const c0 = P(u - L.pier - 0.07, L.spring - 0.12, at - L.pier - 0.07), c1 = P(u + L.pier + 0.07, L.spring, at + L.pier + 0.07);
    block(b, T.ashlar, [Math.min(c0[0], c1[0]), L.spring - 0.12, Math.min(c0[2], c1[2])], [Math.max(c0[0], c1[0]), L.spring, Math.max(c0[2], c1[2])], { ...tiled(T.ashlar), skip: [[0, 1, 0]] });
    if (k === n) break;
    // The arch between this pier and the next: a segmental curve from springing to crown, the spandrels up to the
    // frieze's foot, its soffit under it.
    const a = u + L.pier, c = u + step - L.pier, half = (c - a) / 2, mid = (a + c) / 2, rise = L.crown - L.spring;
    const R = (half * half + rise * rise) / (2 * rise), cy = L.crown - R, seg = 8;
    const curve = Array.from({ length: seg + 1 }, (_, i) => {
      const uu = a + ((c - a) * i) / seg;
      return [uu, cy + Math.sqrt(Math.max(0, R * R - (uu - mid) * (uu - mid)))];
    });
    for (let i = 0; i < seg; i++) {
      const [ua, ya] = curve[i], [ub, yb] = curve[i + 1];
      face(b, T.ashlar, [P(ua, ya, wOut), P(ub, yb, wOut), P(ub, L.crown + 0.05, wOut), P(ua, L.crown + 0.05, wOut)], nOut);
      face(b, T.ashlar, [P(ua, ya, wIn), P(ub, yb, wIn), P(ub, L.crown + 0.05, wIn), P(ua, L.crown + 0.05, wIn)], nIn);
      // The soffit faces into the arch: toward the curve's centre, below it.
      const um = (ua + ub) / 2, ym = (ya + yb) / 2, l = Math.hypot(mid - um, cy - ym), sn = P((mid - um) / l, (cy - ym) / l, 0);
      face(b, T.ashlar, [P(ua, ya, wOut), P(ub, yb, wOut), P(ub, yb, wIn), P(ua, ya, wIn)], axis === 'x' ? [sn[0], sn[1], 0] : [0, sn[1], sn[2]]);
    }
  }
  // The band over the arches, crown to frieze, out and in.
  const lo = P(u0 - L.pier, L.crown + 0.05, wIn), hi = P(u1 + L.pier, L.frieze, wOut);
  block(b, T.ashlar, [Math.min(lo[0], hi[0]), L.crown + 0.05, Math.min(lo[2], hi[2])], [Math.max(lo[0], hi[0]), L.frieze, Math.max(lo[2], hi[2])], { ...tiled(T.ashlar), skip: [[0, -1, 0]] });
}

/** A timber on a wall: a dark oak strip from p to q, `w` wide, standing `proud` off the wall along n. @param {Bench} b */
function timber(b, p, q, n, w = 0.16, proud = 0.03) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d);
  if (!(l > 1e-6)) return;
  // The strip's side: across d in the wall's plane.
  const s = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]].map((v) => (v / l) * (w / 2));
  const o = n.map((v) => v * proud), at = (r, k) => [r[0] + s[0] * k + o[0], r[1] + s[1] * k + o[1], r[2] + s[2] * k + o[2]];
  const t = tileOf(T.darkWood), uv = [[0, 0], [l / t, 0], [l / t, w / t], [0, w / t]];
  b.poly(T.darkWood, [at(p, -1), at(q, -1), at(q, 1), at(p, 1)], uv, n);
  // The two edges, so a timber seen along the wall keeps its depth.
  for (const k of [-1, 1]) {
    const e0 = [p[0] + s[0] * k, p[1] + s[1] * k, p[2] + s[2] * k], e1 = [q[0] + s[0] * k, q[1] + s[1] * k, q[2] + s[2] * k];
    b.poly(T.darkWood, [e0, e1, at(q, k), at(p, k)], [[0, 0], [l / t, 0], [l / t, 0.05], [0, 0.05]], s.map((v) => v * k));
  }
}

/** One wall of the hall: plaster from (u0..u1) at w, y0..y1, framed: sill, plate, studs, a rail, braces at the ends,
 *  windows between the studs. @param {Bench} b */
function hallWall(b, axis, w, out, u0, u1, y0, y1, windows) {
  const P = (u, y) => (axis === 'x' ? [u, y, w] : [w, y, u]), n = axis === 'x' ? [0, 0, out] : [out, 0, 0];
  face(b, T.plaster, [P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1)], n);
  timber(b, P(u0, y0 + 0.1), P(u1, y0 + 0.1), n, 0.22);
  timber(b, P(u0, y1 - 0.1), P(u1, y1 - 0.1), n, 0.22);
  const studs = Math.max(2, Math.round((u1 - u0) / 1.3)), step = (u1 - u0) / studs, rail = y0 + (y1 - y0) * 0.38;
  for (let k = 0; k <= studs; k++) timber(b, P(u0 + k * step, y0 + 0.1), P(u0 + k * step, y1 - 0.1), n, k === 0 || k === studs ? 0.24 : 0.16);
  for (let k = 0; k < studs; k++) {
    const a = u0 + k * step, c = a + step, end = k === 0 || k === studs - 1;
    timber(b, P(a, rail), P(c, rail), n, 0.14);
    if (end) { if (k === 0) timber(b, P(a, rail), P(c, y1 - 0.1), n, 0.14); else timber(b, P(c, rail), P(a, y1 - 0.1), n, 0.14); continue; }
    if (!windows) { timber(b, P(a, y0 + 0.1), P(c, rail), n, 0.12); continue; }
    // A window: leaded glass set a little in, a dark frame round it.
    const m = (a + c) / 2, hw = Math.min(0.42, step / 2 - 0.2), wy0 = rail + 0.2, wy1 = y1 - 0.35;
    const g = [P(m - hw, wy0), P(m + hw, wy0), P(m + hw, wy1), P(m - hw, wy1)].map((p) => [p[0] + n[0] * 0.035, p[1], p[2] + n[2] * 0.035]);
    b.poly(T.glass, g, [[0, 0], [1, 0], [1, 1], [0, 1]], n);
    timber(b, P(m - hw, wy0), P(m + hw, wy0), n, 0.08, 0.05);
    timber(b, P(m - hw, wy1), P(m + hw, wy1), n, 0.08, 0.05);
    timber(b, P(m - hw, wy0), P(m - hw, wy1), n, 0.08, 0.05);
    timber(b, P(m + hw, wy0), P(m + hw, wy1), n, 0.08, 0.05);
    timber(b, P(m, wy0), P(m, wy1), n, 0.05, 0.05);
  }
}

/** The covered market hall, `bays` long. */
export function marketHall(bays = 4) {
  const L = HALL_LAW, b = new MeshBench(PROP_ART_ARCHIVE), hx = (L.bay * bays) / 2, hz = L.halfZ;
  const ax = hx - L.pier, az = hz - L.pier;   // the piers' middles
  // The plinth: a low ashlar platform with a step round it; the floor inside it flagged.
  block(b, T.ashlar, [-hx - 0.3, -0.3, -hz - 0.3], [hx + 0.3, L.plinth / 2, hz + 0.3], { ...tiled(T.ashlar), skip: [[0, -1, 0]] });
  block(b, T.ashlar, [-hx, L.plinth / 2, -hz], [hx, L.plinth, hz], { ...tiled(T.ashlar), skip: [[0, -1, 0]] });
  // The arcade: arches along both long sides and both ends.
  arcadeSide(b, 'x', -az, -1, -ax, ax, bays);
  arcadeSide(b, 'x', az, 1, -ax, ax, bays);
  arcadeSide(b, 'z', -ax, -1, -az, az, L.across);
  arcadeSide(b, 'z', ax, 1, -az, az, L.across);
  // The ceiling over the market: boards on joists, seen from under the arches.
  face(b, T.plank, [[-ax, L.frieze - 0.02, -az], [ax, L.frieze - 0.02, -az], [ax, L.frieze - 0.02, az], [-ax, L.frieze - 0.02, az]], [0, -1, 0]);
  for (let k = 1; k < bays * 2; k++) {
    const x = -ax + (k * 2 * ax) / (bays * 2);
    block(b, T.darkWood, [x - 0.1, L.frieze - 0.24, -az], [x + 0.1, L.frieze - 0.02, az], { tile: [1, 1], skip: [[0, 1, 0]] });
  }
  // The hall over it, jettied out: its floor's edge, its four framed walls.
  const jx = hx + L.jetty, jz = hz + L.jetty, y0 = L.frieze, y1 = y0 + L.wall;
  block(b, T.darkWood, [-jx, y0 - 0.18, -jz], [jx, y0, jz], { tile: [1, 1] });
  for (let k = 0; k <= bays; k++) {
    // A curved bracket under the jetty over each pier, both long sides.
    const x = -ax + (k * 2 * ax) / bays;
    for (const s of [-1, 1]) timber(b, [x, L.frieze - 0.7, s * hz], [x, y0 - 0.18, s * jz], [1, 0, 0], 0.16, 0);
  }
  hallWall(b, 'x', -jz, -1, -jx, jx, y0, y1, true);
  hallWall(b, 'x', jz, 1, -jx, jx, y0, y1, true);
  hallWall(b, 'z', -jx, -1, -jz, jz, y0, y1, false);
  hallWall(b, 'z', jx, 1, -jz, jz, y0, y1, false);
  // The roof: two tiled pitches along x from the eaves to the ridge, gables at the ends.
  const ex = jx + L.eave, ez = jz + L.eave, ridge = y1 + L.rise, eaveY = y1 - (L.eave / jz) * L.rise, t = tileOf(T.roofTiles);
  for (const s of [-1, 1]) {
    const pts = [[-ex, eaveY, s * ez], [ex, eaveY, s * ez], [ex, ridge, 0], [-ex, ridge, 0]], slope = Math.hypot(ez, ridge - eaveY);
    const n = [0, ez, s * (ridge - eaveY)].map((v) => v / slope);
    b.poly(T.roofTiles, pts, [[-ex / t, 0], [ex / t, 0], [ex / t, slope / t], [-ex / t, slope / t]], n);
    b.poly(T.darkWood, pts, pts.map((p) => [p[0], p[2]]), n.map((v) => -v));   // the boards under the eaves
    // The fascia at the eave.
    timber(b, [-ex, eaveY - 0.12, s * ez], [ex, eaveY - 0.12, s * ez], [0, 0, s], 0.24, 0);
  }
  for (const s of [-1, 1]) {
    // The gable: plaster to the ridge, a king post and two braces, the bargeboards along the verges.
    // The wall's top meets the roof's underside at y1 over the wall (the eave hangs lower, out past it).
    const n = [s, 0, 0], x = s * jx;
    face(b, T.plaster, [[x, y1, -jz], [x, y1, jz], [x, ridge, 0]], n);
    timber(b, [x, y1, 0], [x, ridge - 0.15, 0], n, 0.22);
    timber(b, [x, y1 + 0.1, -jz * 0.7], [x, ridge - 0.9, 0], n, 0.16);
    timber(b, [x, y1 + 0.1, jz * 0.7], [x, ridge - 0.9, 0], n, 0.16);
    timber(b, [x, y1 + 0.1, -jz], [x, y1 + 0.1, jz], n, 0.2);
    for (const z of [-1, 1]) timber(b, [s * ex, eaveY, z * ez], [s * ex, ridge, 0], n, 0.28, 0.05);
  }
  // The ridge tiles.
  lathe(b, T.clay, [-ex, ridge - 0.04, 0], [1, 0, 0], 2 * ex, [[0, 0.14], [1, 0.14]], 6, { caps: [true, true] });
  // The clock lantern: a square tower on the ridge, a clock face on each long side, louvred above, a tiled spire,
  // a bronze ball and spike.
  const lw = L.lantern, ly0 = ridge - 0.6, ly1 = ridge + L.lanternWall;
  block(b, T.plaster, [-lw, ly0, -lw], [lw, ly1, lw], { ...tiled(T.plaster), skip: [[0, -1, 0], [0, 1, 0]] });
  for (const [n, P] of /** @type {Array<[number[], (u: number, y: number) => number[]]>} */ ([
    [[0, 0, -1], (u, y) => [u, y, -lw]], [[0, 0, 1], (u, y) => [u, y, lw]], [[-1, 0, 0], (u, y) => [-lw, y, u]], [[1, 0, 0], (u, y) => [lw, y, u]],
  ])) {
    for (const u of [-lw, lw]) timber(b, P(u * 0.92, ly0), P(u * 0.92, ly1), n, 0.14);
    timber(b, P(-lw, ly1 - 0.08), P(lw, ly1 - 0.08), n, 0.16);
    timber(b, P(-lw, ridge + 0.02), P(lw, ridge + 0.02), n, 0.12);
    // The clock: a cream dial, a gilt ring, two hands.
    const cy = ridge + L.lanternWall * 0.48, r = lw * 0.62, dial = Array.from({ length: 12 }, (_, k) => P(Math.cos((k / 12) * Math.PI * 2) * r, cy + Math.sin((k / 12) * Math.PI * 2) * r));
    const off = (p, d) => [p[0] + n[0] * d, p[1], p[2] + n[2] * d];
    b.poly(T.ashlar, dial.map((p) => off(p, 0.04)), dial.map((p, k) => [0.5 + Math.cos((k / 12) * Math.PI * 2) * 0.4, 0.5 + Math.sin((k / 12) * Math.PI * 2) * 0.4]), n);
    for (let k = 0; k < 12; k++) timber(b, dial[k], dial[(k + 1) % 12], n, 0.07, 0.05);
    timber(b, P(0, cy), P(0, cy + r * 0.8), n, 0.06, 0.06);
    timber(b, P(0, cy), P(r * 0.55, cy - r * 0.2), n, 0.06, 0.06);
  }
  // The spire: four tiled faces up to a point.
  const top = [0, ly1 + L.spire, 0], ov = lw + 0.18, base = [[-ov, ly1, -ov], [ov, ly1, -ov], [ov, ly1, ov], [-ov, ly1, ov]];
  for (let k = 0; k < 4; k++) {
    const p = base[k], q = base[(k + 1) % 4], m = [(p[0] + q[0]) / 2, ly1, (p[2] + q[2]) / 2], sl = Math.hypot(Math.hypot(m[0], m[2]), L.spire);
    const n = [m[0] / Math.hypot(m[0], m[2]) * L.spire / sl, Math.hypot(m[0], m[2]) / sl, m[2] / Math.hypot(m[0], m[2]) * L.spire / sl];
    b.tri(T.roofTiles, p, q, top, [0, 0], [(2 * ov) / t, 0], [ov / t, sl / t], n);
    b.tri(T.darkWood, p, q, [0, ly1, 0], [0, 0], [1, 0], [0.5, 0.5], [0, -1, 0]);
  }
  sphere(b, T.bronze, [0, top[1] + 0.12, 0], 0.16, { rings: 5, sides: 8 });
  lathe(b, T.bronze, [0, top[1] + 0.2, 0], [0, 1, 0], L.finial, [[0, 0.05], [0.6, 0.03], [1, 0.005]], 6, { caps: [false, false] });
  return meshOf(b, 'marketHall');
}
