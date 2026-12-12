// @ts-check
// GRAND CITIES, the skyline (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "a covered market hall"): the
// market house that stands in a capital's or a city's largest square, a big shape that reads from across the town, as
// the market halls of Calpheon and Hernand do. An open arcade of stone arches on a low plinth (the market walks in under
// it), a limewashed, timber-framed hall jettied out over it, a tall tiled roof with gables, and a clock lantern on the
// ridge with a bronze finial. Its ground floor stays open: the arches are 2.2 m to the springing and 2 m across.
// In the desert it is a souk's covered market instead (`style` 'desert', biomeLook.js): taller pointed arches, a flat
// roof behind a crenellated parapet, a drum and a dome of glazed tiles over the middle, a little domed kiosk at each
// corner. The mountains' and swamps' halls keep the Breton shape in their own stone and roofs (biomeLook.js swaps the
// pictures), their lantern spire shingled. Stands on the ground at its origin, its long sides along x, its front toward
// -z. Pure.
import { MeshBench, planarUv } from '../../galleonMesh.js';
import { meshOf, block, sphere } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from '../propArt.js';
import { lathe } from './propKit.js';
import { noteClock } from '../cityArt.js';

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

/** The souk's numbers (the desert's hall), metres: its pointed arches' springing, crown and frieze; the flat roof's
 *  slab and overhang; the parapet's band and merlons (height, width, spacing); the drum and dome over the middle
 *  (radius as a share of the half depth, the drum's height, the dome's), the corner kiosks (half width, height, dome). */
export const SOUK_LAW = Object.freeze({
  spring: 2.4, crown: 3.7, frieze: 4.1,
  slab: 0.3, overhang: 0.12, band: 0.35, merlon: 0.45, merlonW: 0.4, merlonEvery: 0.8, wallT: 0.25,
  drum: 0.55, drumH: 1.1, domeH: 2.4, kiosk: 0.45, kioskH: 0.9, kioskDome: 0.7, finial: 0.6,
});

/** The dome's outline: [height share, radius share], swelling a little past the drum, then drawn up to a point. */
const ONION = [[0, 1], [0.12, 1.08], [0.3, 1.07], [0.5, 0.9], [0.68, 0.62], [0.84, 0.32], [0.95, 0.1], [1, 0]];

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
 * @param {{ spring: number, crown: number, frieze: number }} [A] the arches' heights (HALL_LAW's or SOUK_LAW's)
 */
function arcadeSide(b, axis, at, out, u0, u1, n, A = HALL_LAW) {
  const L = { ...HALL_LAW, spring: A.spring, crown: A.crown, frieze: A.frieze }, t = L.pier * 2, y0 = L.plinth, P = (u, y, w) => (axis === 'x' ? [u, y, w] : [w, y, u]);
  const nOut = axis === 'x' ? [0, 0, out] : [out, 0, 0], nIn = nOut.map((v) => -v);
  const wOut = at + (out * t) / 2, wIn = at - (out * t) / 2, step = (u1 - u0) / n;
  for (let k = 0; k <= n; k++) {
    // The pier, its base and its capital.
    const u = u0 + k * step, lo = P(u - L.pier, y0, at - L.pier), hi = P(u + L.pier, L.spring, at + L.pier);
    block(b, T.ashlar, [Math.min(lo[0], hi[0]), y0, Math.min(lo[2], hi[2])], [Math.max(lo[0], hi[0]), L.spring, Math.max(lo[2], hi[2])], { ...tiled(T.ashlar), skip: [[0, -1, 0], [0, 1, 0]] });
    const c0 = P(u - L.pier - 0.07, L.spring - 0.12, at - L.pier - 0.07), c1 = P(u + L.pier + 0.07, L.spring, at + L.pier + 0.07);
    block(b, T.ashlar, [Math.min(c0[0], c1[0]), L.spring - 0.12, Math.min(c0[2], c1[2])], [Math.max(c0[0], c1[0]), L.spring, Math.max(c0[2], c1[2])], { ...tiled(T.ashlar), skip: [[0, 1, 0]] });
    if (k === n) break;
    // The arch between this pier and the next: a segmental curve from springing to crown (or, where the crown rises
    // higher than the arch is half wide, a pointed one of two arcs, each centred on the springing line past the
    // middle), the spandrels up to the frieze's foot, its soffit under it.
    const a = u + L.pier, c = u + step - L.pier, half = (c - a) / 2, mid = (a + c) / 2, rise = L.crown - L.spring, seg = 8;
    const e = rise > half ? (rise * rise - half * half) / (2 * half) : 0;
    const R = e > 0 ? half + e : (half * half + rise * rise) / (2 * rise), cyOf = e > 0 ? L.spring : L.crown - R;
    const centre = (uu) => (e > 0 ? (uu <= mid ? mid + e : mid - e) : mid);
    const curve = Array.from({ length: seg + 1 }, (_, i) => {
      const uu = a + ((c - a) * i) / seg, cu = centre(uu);
      return [uu, Math.min(L.crown, cyOf + Math.sqrt(Math.max(0, R * R - (uu - cu) * (uu - cu))))];
    });
    for (let i = 0; i < seg; i++) {
      const [ua, ya] = curve[i], [ub, yb] = curve[i + 1], cu = centre((ua + ub) / 2), cy = cyOf;
      face(b, T.ashlar, [P(ua, ya, wOut), P(ub, yb, wOut), P(ub, L.crown + 0.05, wOut), P(ua, L.crown + 0.05, wOut)], nOut);
      face(b, T.ashlar, [P(ua, ya, wIn), P(ub, yb, wIn), P(ub, L.crown + 0.05, wIn), P(ua, L.crown + 0.05, wIn)], nIn);
      // The soffit faces into the arch: toward the curve's centre, below it.
      const um = (ua + ub) / 2, ym = (ya + yb) / 2, l = Math.hypot(cu - um, cy - ym), sn = P((cu - um) / l, (cy - ym) / l, 0);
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

/**
 * A dome over `c` (its foot), `r` round at the foot and `h` tall along ONION, laid in `rec` tiled by the metre round
 * and up its curve (the lathe's 0..1 round would stretch a tile across the whole dome). @param {Bench} b
 */
export function dome(b, rec, c, r, h, sides = 16) {
  const t = tileOf(rec), ring = ONION.map(([f, s]) => [c[1] + f * h, s * r]);
  const arc = [0];
  for (let i = 1; i < ring.length; i++) arc.push(arc[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
  const at = (i, k) => { const a = (k / sides) * Math.PI * 2; return [c[0] + Math.cos(a) * ring[i][1], ring[i][0], c[2] + Math.sin(a) * ring[i][1]]; };
  const uv = (i, k) => [((k / sides) * 2 * Math.PI * r) / t, arc[i] / t];
  const nrm = (i, k) => {
    // Across the outline at ring i (its slope's normal in the r-y plane), turned round to k.
    const j0 = Math.max(0, i - 1), j1 = Math.min(ring.length - 1, i + 1), dy = ring[j1][0] - ring[j0][0], dr = ring[j1][1] - ring[j0][1], l = Math.hypot(dy, dr) || 1, a = (k / sides) * Math.PI * 2;
    return [Math.cos(a) * (dy / l), -dr / l, Math.sin(a) * (dy / l)];
  };
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < sides; k++) {
    const a0 = at(i, k), a1 = at(i, k + 1), b0 = at(i + 1, k), b1 = at(i + 1, k + 1), m = nrm(i, k + 0.5);
    b.tri(rec, a0, a1, b1, uv(i, k), uv(i, k + 1), uv(i + 1, k + 1), m, [nrm(i, k), nrm(i, k + 1), nrm(i + 1, k + 1)]);
    b.tri(rec, a0, b1, b0, uv(i, k), uv(i + 1, k + 1), uv(i + 1, k), m, [nrm(i, k), nrm(i + 1, k + 1), nrm(i + 1, k)]);
  }
}

/** A bronze finial: a ball and a spike `len` tall over `y` (at x, z `at`). @param {Bench} b */
export function finial(b, y, len, at = [0, 0]) {
  sphere(b, T.bronze, [at[0], y + 0.12, at[1]], 0.16, { rings: 5, sides: 8 });
  lathe(b, T.bronze, [at[0], y + 0.2, at[1]], [0, 1, 0], len, [[0, 0.05], [0.6, 0.03], [1, 0.005]], 6, { caps: [false, false] });
}

/**
 * The covered market hall, `bays` long, in the look of `style` (biomeLook.js cityStyle): the Breton hall, or the
 * desert's souk.
 * @param {number} [bays]
 * @param {string} [style]
 */
export function marketHall(bays = 4, style = 'temperate') {
  const desert = style === 'desert', A = desert ? SOUK_LAW : HALL_LAW;
  const L = HALL_LAW, b = new MeshBench(PROP_ART_ARCHIVE), hx = (L.bay * bays) / 2, hz = L.halfZ;
  const ax = hx - L.pier, az = hz - L.pier;   // the piers' middles
  // The plinth: a low ashlar platform with a step round it; the floor inside it flagged.
  block(b, T.ashlar, [-hx - 0.3, -0.3, -hz - 0.3], [hx + 0.3, L.plinth / 2, hz + 0.3], { ...tiled(T.ashlar), skip: [[0, -1, 0]] });
  block(b, T.ashlar, [-hx, L.plinth / 2, -hz], [hx, L.plinth, hz], { ...tiled(T.ashlar), skip: [[0, -1, 0]] });
  // The arcade: arches along both long sides and both ends.
  arcadeSide(b, 'x', -az, -1, -ax, ax, bays, A);
  arcadeSide(b, 'x', az, 1, -ax, ax, bays, A);
  arcadeSide(b, 'z', -ax, -1, -az, az, L.across, A);
  arcadeSide(b, 'z', ax, 1, -az, az, L.across, A);
  // The ceiling over the market: boards on joists, seen from under the arches.
  face(b, T.plank, [[-ax, A.frieze - 0.02, -az], [ax, A.frieze - 0.02, -az], [ax, A.frieze - 0.02, az], [-ax, A.frieze - 0.02, az]], [0, -1, 0]);
  for (let k = 1; k < bays * 2; k++) {
    const x = -ax + (k * 2 * ax) / (bays * 2);
    block(b, T.darkWood, [x - 0.1, A.frieze - 0.24, -az], [x + 0.1, A.frieze - 0.02, az], { tile: [1, 1], skip: [[0, 1, 0]] });
  }
  if (desert) { soukTop(b, hx, hz); return meshOf(b, 'marketHall'); }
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
  // The ridge tiles (on thatch or turf, a roll of the same).
  lathe(b, style === 'temperate' ? T.clay : T.roofTiles, [-ex, ridge - 0.04, 0], [1, 0, 0], 2 * ex, [[0, 0.14], [1, 0.14]], 6, { caps: [true, true] });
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
    // The clock picture goes on a 12-gon. `flip` keeps it reading left to right on every face.
    const cy = ridge + L.lanternWall * 0.48, r = lw * 0.62, dial = Array.from({ length: 12 }, (_, k) => P(Math.cos((k / 12) * Math.PI * 2) * r, cy + Math.sin((k / 12) * Math.PI * 2) * r));
    const off = (p, d) => [p[0] + n[0] * d, p[1], p[2] + n[2] * d];
    const du = [P(1, 0)[0] - P(0, 0)[0], P(1, 0)[2] - P(0, 0)[2]], flip = du[0] * n[2] - du[1] * n[0] < 0 ? -1 : 1;
    b.poly(T.clock, dial.map((p) => off(p, 0.04)), dial.map((p, k) => [0.5 + flip * Math.cos((k / 12) * Math.PI * 2) * 0.4, 0.5 + Math.sin((k / 12) * Math.PI * 2) * 0.4]), n);
    for (let k = 0; k < 12; k++) timber(b, dial[k], dial[(k + 1) % 12], n, 0.07, 0.05);
  }
  // The spire: four tiled faces up to a point (shingled, dark wood, where the roof is thatch or turf).
  const spireRec = style === 'temperate' ? T.roofTiles : T.darkWood;
  const top = [0, ly1 + L.spire, 0], ov = lw + 0.18, base = [[-ov, ly1, -ov], [ov, ly1, -ov], [ov, ly1, ov], [-ov, ly1, ov]];
  for (let k = 0; k < 4; k++) {
    const p = base[k], q = base[(k + 1) % 4], m = [(p[0] + q[0]) / 2, ly1, (p[2] + q[2]) / 2], sl = Math.hypot(Math.hypot(m[0], m[2]), L.spire);
    const n = [m[0] / Math.hypot(m[0], m[2]) * L.spire / sl, Math.hypot(m[0], m[2]) / sl, m[2] / Math.hypot(m[0], m[2]) * L.spire / sl];
    b.tri(spireRec, p, q, top, [0, 0], [(2 * ov) / t, 0], [ov / t, sl / t], n);
    b.tri(T.darkWood, p, q, [0, ly1, 0], [0, 0], [1, 0], [0.5, 0.5], [0, -1, 0]);
  }
  finial(b, top[1], L.finial);
  noteClock();
  return meshOf(b, 'marketHall');
}

/**
 * The souk's top over its arcade (`hx`, `hz` its half length and depth): the flat roof's slab, its crenellated
 * parapet, the drum and tiled dome over the middle with a bronze finial, a domed kiosk on each corner. @param {Bench} b
 */
function soukTop(b, hx, hz) {
  const S = SOUK_LAW, y0 = S.frieze, y1 = y0 + S.slab, ox = hx + S.overhang, oz = hz + S.overhang;
  block(b, T.plaster, [-ox, y0 - 0.05, -oz], [ox, y1, oz], tiled(T.plaster));
  // The parapet: a band round the roof's edge, merlons along it clear of the kiosks.
  const w = S.wallT, top = y1 + S.band;
  for (const s of [-1, 1]) {
    block(b, T.plaster, [-ox, y1, s > 0 ? oz - w : -oz], [ox, top, s > 0 ? oz : -oz + w], { ...tiled(T.plaster), skip: [[0, -1, 0]] });
    block(b, T.plaster, [s > 0 ? ox - w : -ox, y1, -oz + w], [s > 0 ? ox : -ox + w, top, oz - w], { ...tiled(T.plaster), skip: [[0, -1, 0]] });
  }
  const kx = ox - S.kiosk + 0.03, kz = oz - S.kiosk + 0.03, clear = 2 * S.kiosk + 0.15, mw = S.merlonW / 2;
  const merlons = (len) => { const n = Math.floor((2 * (len - clear)) / S.merlonEvery); return Array.from({ length: n + 1 }, (_, i) => -(len - clear) + (i * 2 * (len - clear)) / Math.max(1, n)); };
  for (const s of [-1, 1]) {
    for (const x of merlons(ox)) block(b, T.plaster, [x - mw, top, s > 0 ? oz - w : -oz], [x + mw, top + S.merlon, s > 0 ? oz : -oz + w], { ...tiled(T.plaster), skip: [[0, -1, 0]] });
    for (const z of merlons(oz)) block(b, T.plaster, [s > 0 ? ox - w : -ox, top, z - mw], [s > 0 ? ox : -ox + w, top + S.merlon, z + mw], { ...tiled(T.plaster), skip: [[0, -1, 0]] });
  }
  // The drum, a gilt band round its top, the dome and its finial.
  const r = hz * S.drum, d0 = y1, d1 = d0 + S.drumH;
  lathe(b, T.plaster, [0, d0, 0], [0, 1, 0], S.drumH, [[0, r], [1, r]], 16, { caps: [false, false], v: [0, S.drumH / tileOf(T.plaster)] });
  lathe(b, T.bronze, [0, d1 - 0.14, 0], [0, 1, 0], 0.14, [[0, r + 0.06], [1, r + 0.06]], 16, { caps: [true, true] });
  dome(b, T.zellige, [0, d1, 0], r + 0.04, S.domeH);
  finial(b, d1 + S.domeH - 0.05, S.finial);
  // The corner kiosks: a whitewashed box with a little dome of the same tiles.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * kx, cz = sz * kz, k = S.kiosk;
    block(b, T.plaster, [cx - k, y1, cz - k], [cx + k, y1 + S.kioskH, cz + k], { ...tiled(T.plaster), skip: [[0, -1, 0]] });
    dome(b, T.zellige, [cx, y1 + S.kioskH, cz], k * 0.92, S.kioskDome, 10);
  }
}
