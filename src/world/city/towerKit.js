// @ts-check
// GRAND CITIES, Part 1: the towers that give a town its skyline (docs/superpowers/specs/2026-12-06-grand-cities-design.md).
// Each builder returns a custom model in metres, y up, standing on the ground at its origin (the plinth runs 2 m into
// the ground for slopes), symmetric about y so it may face any way. Painted from cityArt.js; v runs up every face, so
// slates point down the roof and arches stand upright. Pure: the same numbers give the same mesh on every client.
import { MeshBench } from '../galleonMesh.js';
import { meshOf, bead } from '../decorMeshKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX as T, CITY_TILE } from './cityArt.js';

/** @typedef {[number, number, number]} V3 */
const TAU = Math.PI * 2;
const tileOf = (rec) => CITY_TILE[rec] ?? 1;
/** The corner `i` of an `n`-gon of radius `r` at height `y`. @returns {V3} */
const corner = (n, i, r, y, phase) => { const a = phase + (i / n) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
/** The phase that sets an `n`-gon's flat faces square to x and z. */
const flat = (n) => Math.PI / n;
/** The radius of an `n`-gon whose faces are `w` wide. */
const across = (n, w) => w / (2 * Math.sin(Math.PI / n));

/**
 * The sides of an `n`-gon frustum from radius `r0` at `y0` to `r1` at `y1`, a tiling picture laid by the metre: u round
 * the perimeter, v up the slant from `y0`. A zero `r1` is a cone. With `inward`, the faces look in (a parapet's inside).
 * @param {MeshBench} b @param {number} rec
 */
function frustum(b, rec, n, r0, y0, r1, y1, phase = flat(n), inward = false) {
  const t = tileOf(rec), side0 = 2 * r0 * Math.sin(Math.PI / n), side1 = 2 * r1 * Math.sin(Math.PI / n);
  const slant = Math.hypot(y1 - y0, r0 - r1) / t, v0 = y0 / t;
  for (let i = 0; i < n; i++) {
    const a = corner(n, i, r0, y0, phase), bb = corner(n, i + 1, r0, y0, phase), c = corner(n, i + 1, r1, y1, phase), d = corner(n, i, r1, y1, phase);
    const am = phase + ((i + 0.5) / n) * TAU, k = inward ? -1 : 1;
    const out = /** @type {V3} */ ([k * Math.cos(am), k * (r0 - r1) / Math.max(1e-6, Math.abs(y1 - y0)), k * Math.sin(am)]);
    const u0 = (i * side0) / t, u1 = ((i + 1) * side0) / t, mid = (u0 + u1) / 2, h1 = (side1 / t) / 2;
    if (r1 > 1e-4) b.quad(rec, a, bb, c, d, [[u0, v0], [u1, v0], [mid + h1, v0 + slant], [mid - h1, v0 + slant]], out);
    else b.tri(rec, a, bb, c, [u0, v0], [u1, v0], [mid, v0 + slant], out);
  }
}

/** A flat ring (an annulus) at `y` between `rIn` and `rOut`, facing `up` (1) or down (-1). @param {MeshBench} b */
function ring(b, rec, n, rIn, rOut, y, up = 1, phase = flat(n)) {
  const t = tileOf(rec);
  for (let i = 0; i < n; i++) {
    const a = corner(n, i, rIn, y, phase), bb = corner(n, i + 1, rIn, y, phase), c = corner(n, i + 1, rOut, y, phase), d = corner(n, i, rOut, y, phase);
    b.quad(rec, a, bb, c, d, [a, bb, c, d].map((p) => [p[0] / t, p[2] / t]), [0, up, 0]);
  }
}

/** A banded course standing `out` proud of a wall of radius `r`, from `y` up `h`: its face, its top and its soffit. */
function course(b, rec, n, r, out, y, h, phase = flat(n)) {
  frustum(b, rec, n, r + out, y, r + out, y + h, phase);
  ring(b, rec, n, r - 0.01, r + out, y + h, 1, phase);
  ring(b, rec, n, r - 0.01, r + out, y, -1, phase);
}

/**
 * A face picture laid whole on face `k` of an `n`-gon wall of radius `r`, `w` wide and from `y0` to `y1`, a hand's
 * breadth proud so it never fights the wall. `along` slides it along the face (metres from the face's middle).
 * @param {MeshBench} b
 */
function facePicture(b, rec, n, r, k, w, y0, y1, along = 0, phase = flat(n)) {
  const am = phase + ((k + 0.5) / n) * TAU, nx = Math.cos(am), nz = Math.sin(am), tx = -nz, tz = nx;
  const d = r * Math.cos(Math.PI / n) + 0.03, cx = nx * d + tx * along, cz = nz * d + tz * along;
  /** @returns {V3} */ const P = (s, y) => [cx + tx * s, y, cz + tz * s];
  b.quad(rec, P(-w / 2, y0), P(w / 2, y0), P(w / 2, y1), P(-w / 2, y1), [[1, 0], [0, 0], [0, 1], [1, 1]], [nx, 0, nz]);
}

/** A gilt finial: a stem and a ball, with a cross or a vane's arrow on top when `cross`. @param {MeshBench} b */
function finial(b, y, h = 2.4, cross = false) {
  frustum(b, T.gilt, 6, 0.12, y, 0.05, y + h);
  bead(b, T.gilt, [0, y + h * 0.45, 0], [0, 1, 0], 0.26, 0.42, 8);
  if (cross) {
    const top = y + h, arm = h * 0.22;
    frustum(b, T.gilt, 4, 0.06, top - 0.1, 0.06, top + arm * 1.4);
    b.quad(T.gilt, [-arm, top + arm * 0.6, 0.02], [arm, top + arm * 0.6, 0.02], [arm, top + arm * 0.9, 0.02], [-arm, top + arm * 0.9, 0.02], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, 1]);
    b.quad(T.gilt, [-arm, top + arm * 0.6, -0.02], [arm, top + arm * 0.6, -0.02], [arm, top + arm * 0.9, -0.02], [-arm, top + arm * 0.9, -0.02], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
  }
}

/** A square shaft `s` wide from `y0` to `y1`. @param {MeshBench} b */
const shaft = (b, rec, s, y0, y1) => frustum(b, rec, 4, across(4, s), y0, across(4, s), y1);

/**
 * A bell tower: a plinth, a square shaft in stages with lancets, an open belfry, a cornice, pinnacles at the corners
 * and a slate spire, `h` metres to the tip. With `chapel`, a village chapel's: slimmer, no pinnacles, a cross.
 * @param {{ h?: number, s?: number, chapel?: boolean, roof?: number }} [o]
 */
export function bellTower({ h = 34, s = 6, chapel = false, roof = T.slate } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s), top = h * (chapel ? 0.28 : 0.36), bel = s * (chapel ? 0.85 : 1);
  frustum(b, T.stoneDark, 4, R4 + 0.5, -2, R4 + 0.5, 1.4);
  ring(b, T.stoneDark, 4, R4, R4 + 0.5, 1.4);
  shaft(b, T.stone, s, 1.4, top);
  const stage = (top - 1.4) / (chapel ? 2 : 3);
  for (let k = 1; k < (chapel ? 2 : 3); k++) course(b, T.stoneDark, 4, R4, 0.18, 1.4 + stage * k, 0.35);
  for (let st = 1; st < (chapel ? 2 : 3); st++) for (let k = 0; k < 4; k++) facePicture(b, T.lancet, 4, R4, k, s * 0.42, 1.4 + stage * st + 0.6, 1.4 + stage * (st + 1) - 0.4);
  course(b, T.stoneDark, 4, R4, 0.22, top, 0.45);
  shaft(b, T.stone, s, top + 0.45, top + 0.45 + bel);
  for (let k = 0; k < 4; k++) facePicture(b, T.belfry, 4, R4, k, s, top + 0.45, top + 0.45 + bel);
  const eave = top + 0.45 + bel;
  course(b, T.stoneDark, 4, R4, 0.45, eave, 0.6);
  ring(b, T.stone, 4, 0, R4 + 0.01, eave + 0.6);
  const spireR = across(8, s * 0.42), spireH = h - (eave + 0.6) - 2.4;
  if (!chapel) {
    // Pinnacles: a slim shaft at each corner of the parapet and a slate needle on it.
    for (let k = 0; k < 4; k++) {
      const a = flat(4) + (k / 4) * TAU, cx = Math.cos(a) * (R4 - 0.35), cz = Math.sin(a) * (R4 - 0.35);
      translated(b, cx, 0, cz, () => { frustum(b, T.stone, 4, 0.5, eave + 0.6, 0.5, eave + 2.2, Math.PI / 4); frustum(b, roof, 4, 0.55, eave + 2.2, 0, eave + 2.2 + spireH * 0.22, Math.PI / 4); });
    }
    // Low walls between them, so the spire rises from behind a parapet.
    frustum(b, T.stone, 4, R4 + 0.01, eave + 0.6, R4 + 0.01, eave + 1.4);
    frustum(b, T.stone, 4, R4 - 0.3, eave + 0.6, R4 - 0.3, eave + 1.4, flat(4), true);
    ring(b, T.stone, 4, R4 - 0.3, R4 + 0.01, eave + 1.4);
  }
  frustum(b, roof, 8, spireR, eave + 0.6, 0, eave + 0.6 + spireH, flat(8));
  // Broaches: the square's corners slope up into the octagon, so the spire sits on the tower and does not float.
  frustum(b, roof, 4, R4 - (chapel ? 0 : 0.5), eave + 0.6, spireR * 0.7, eave + 0.6 + spireH * 0.12);
  finial(b, eave + 0.6 + spireH - 0.3, 2.7, chapel);
  return meshOf(b, chapel ? 'city chapel spire' : 'city bell tower');
}

/**
 * A keep: a square tower `s` wide, lancets in two rows, a corbelled parapet with merlons, round turrets with slate
 * cones on the corners and a slate pyramid behind the parapet.
 * @param {{ h?: number, s?: number }} [o]
 */
export function keepTower({ h = 28, s = 11 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s), wall = h - 7;
  frustum(b, T.stoneDark, 4, R4 + 0.7, -2, R4 + 0.7, 1.6);
  ring(b, T.stoneDark, 4, R4, R4 + 0.7, 1.6);
  shaft(b, T.stone, s, 1.6, wall);
  for (const row of [0.42, 0.7]) for (let k = 0; k < 4; k++) for (const along of [-s * 0.25, s * 0.25]) facePicture(b, T.lancet, 4, R4, k, 1.6, wall * row - 1.6, wall * row + 1.6, along);
  // Corbels: the parapet steps out on a sloped course.
  frustum(b, T.stoneDark, 4, R4, wall, R4 + 0.7, wall + 0.9);
  frustum(b, T.stone, 4, R4 + 0.7, wall + 0.9, R4 + 0.7, wall + 2.6);
  ring(b, T.stone, 4, R4 + 0.1, R4 + 0.7, wall + 2.6);
  frustum(b, T.stone, 4, R4 + 0.1, wall + 0.9, R4 + 0.1, wall + 2.6, flat(4), true);
  merlonsRound(b, 4, R4 + 0.4, wall + 2.6, 0.6, 1.2, 2.4, flat(4));
  frustum(b, T.slateDark, 4, R4 - 0.3, wall + 1.6, 0, wall + 1.6 + s * 0.55);
  for (let k = 0; k < 4; k++) {
    const a = flat(4) + (k / 4) * TAU, cx = Math.cos(a) * (R4 + 0.4), cz = Math.sin(a) * (R4 + 0.4);
    translated(b, cx, 0, cz, () => {
      frustum(b, T.stoneDark, 12, 0.4, wall - 2.4, 1.9, wall + 0.9, 0);
      frustum(b, T.stone, 12, 1.9, wall + 0.9, 1.9, wall + 4.2, 0);
      ring(b, T.stoneDark, 12, 1.9, 2.25, wall + 4.2, -1, 0);
      frustum(b, T.slate, 12, 2.25, wall + 4.2, 0, wall + 4.2 + 4.4, 0);
      finial(b, wall + 8.4, 1.4);
    });
  }
  return meshOf(b, 'city keep');
}

/** A round turret `r` in radius, `h` to its eaves, with a slate cone and a gilt finial. @param {{ h?: number, r?: number, roof?: number }} [o] */
export function turretTower({ h = 14, r = 2.6, roof = T.slate } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE);
  frustum(b, T.stoneDark, 14, r + 0.4, -2, r + 0.4, 1.2, 0);
  ring(b, T.stoneDark, 14, r, r + 0.4, 1.2, 1, 0);
  frustum(b, T.stone, 14, r, 1.2, r, h, 0);
  for (let k = 0; k < 14; k += 7) facePicture(b, T.lancet, 14, r, k, 1.1, h * 0.55, h * 0.55 + 2.4, 0, 0);
  course(b, T.stoneDark, 14, r, 0.3, h, 0.5, 0);
  ring(b, roof, 14, 0, r + 0.6, h + 0.5, -1, 0);
  frustum(b, roof, 14, r + 0.6, h + 0.5, 0, h + 0.5 + r * 1.9, 0);
  finial(b, h + 0.3 + r * 1.9, 1.8);
  return meshOf(b, 'city turret');
}

/** A wall tower: round, `r` in radius, `h` to a crenellated parapet. @param {{ h?: number, r?: number }} [o] */
export function wallTower({ h = 13, r = 4 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE);
  frustum(b, T.stoneDark, 16, r + 0.6, -2, r, 2.4, 0);
  frustum(b, T.stone, 16, r, 2.4, r, h, 0);
  for (let k = 0; k < 16; k += 4) facePicture(b, T.lancet, 16, r, k, 0.9, h * 0.6, h * 0.6 + 2, 0, 0);
  frustum(b, T.stoneDark, 16, r, h, r + 0.5, h + 0.8, 0);
  frustum(b, T.stone, 16, r + 0.5, h + 0.8, r + 0.5, h + 1.6, 0);
  frustum(b, T.stone, 16, r - 0.1, h + 0.8, r - 0.1, h + 1.6, 0, true);
  ring(b, T.stone, 16, r - 0.1, r + 0.5, h + 1.6, 1, 0);
  ring(b, T.stoneDark, 16, 0, r - 0.1, h + 0.8, 1, 0);
  merlonsRound(b, 16, r + 0.2, h + 1.6, 0.6, 1.1, 1.8, 0);
  return meshOf(b, 'city wall tower');
}

/** A clock tower for a town square: a square shaft, a clock on each face, a steep slate roof and an open lantern. @param {{ h?: number, s?: number }} [o] */
export function clockTower({ h = 26, s = 5 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s), eave = h * 0.6;
  frustum(b, T.stoneDark, 4, R4 + 0.5, -2, R4 + 0.5, 1.2);
  ring(b, T.stoneDark, 4, R4, R4 + 0.5, 1.2);
  shaft(b, T.stone, s, 1.2, eave);
  course(b, T.stoneDark, 4, R4, 0.18, eave * 0.45, 0.35);
  for (let k = 0; k < 4; k++) facePicture(b, T.lancet, 4, R4, k, s * 0.36, eave * 0.45 + 1, eave * 0.45 + 1 + s * 0.8);
  for (let k = 0; k < 4; k++) facePicture(b, T.clock, 4, R4, k, s * 0.9, eave - s * 0.95, eave - 0.05);
  course(b, T.stoneDark, 4, R4, 0.4, eave, 0.5);
  ring(b, T.slate, 4, 0, R4 + 0.6, eave + 0.5, -1);
  const roofTop = eave + 0.5 + s * 1.3;
  frustum(b, T.slate, 4, R4 + 0.6, eave + 0.5, across(4, 1.6), roofTop);
  // The lantern: four posts under a lead cap, the bell's shadow between them.
  for (let k = 0; k < 4; k++) {
    const a = flat(4) + (k / 4) * TAU;
    translated(b, Math.cos(a) * across(4, 1.3), 0, Math.sin(a) * across(4, 1.3), () => frustum(b, T.timber, 4, 0.12, roofTop, 0.12, roofTop + 1.8, Math.PI / 4));
  }
  ring(b, T.lead, 4, 0, across(4, 1.6), roofTop + 1.8, -1);
  frustum(b, T.lead, 8, across(8, 0.9), roofTop + 1.8, 0, roofTop + 3.6, flat(8));
  finial(b, roofTop + 3.4, 1.6);
  return meshOf(b, 'city clock tower');
}

/** A cupola for a hall's ridge: an octagon with lancets under a copper dome, `r` across its faces' middles. @param {{ r?: number }} [o] */
export function cupola({ r = 1.6 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R8 = r / Math.cos(Math.PI / 8), side = 2 * R8 * Math.sin(Math.PI / 8);
  frustum(b, T.lead, 8, R8 + 0.3, 0, R8 + 0.3, 0.6);
  ring(b, T.lead, 8, R8, R8 + 0.3, 0.6);
  frustum(b, T.plaster, 8, R8, 0.6, R8, 3.2);
  for (let k = 0; k < 8; k++) facePicture(b, T.lancet, 8, R8, k, side * 0.9, 0.7, 3.1);
  course(b, T.stoneDark, 8, R8, 0.25, 3.2, 0.3);
  const rings = 5;
  for (let i = 0; i < rings; i++) {
    const a0 = (i / rings) * Math.PI / 2, a1 = ((i + 1) / rings) * Math.PI / 2, rr = R8 + 0.25;
    frustum(b, T.copper, 8, rr * Math.cos(a0), 3.5 + rr * 1.2 * Math.sin(a0), rr * Math.cos(a1), 3.5 + rr * 1.2 * Math.sin(a1));
  }
  finial(b, 3.5 + (R8 + 0.25) * 1.2 - 0.1, 1.5);
  return meshOf(b, 'city cupola');
}

/** Merlons round an `n`-gon parapet of radius `r`: blocks `w` wide, `d` deep and `mh` tall, one every `pitch`. @param {MeshBench} b */
function merlonsRound(b, n, r, y, d, mh, pitch, phase) {
  const per = 2 * r * Math.sin(Math.PI / n), each = Math.max(1, Math.floor(per / pitch));
  for (let k = 0; k < n; k++) {
    const a = corner(n, k, r, y, phase), c = corner(n, k + 1, r, y, phase);
    for (let m = 0; m < each; m++) {
      const t = (m + 0.5) / each, w = Math.min(pitch * 0.5, per / each * 0.55), ux = (c[0] - a[0]) / per, uz = (c[2] - a[2]) / per;
      const mx = a[0] + (c[0] - a[0]) * t, mz = a[2] + (c[2] - a[2]) * t;
      quadBox(b, T.stone, [mx, y, mz], [ux, uz], w, d, mh);
    }
  }
}

/** An upright box `w` along (ux, uz), `d` across and `h` tall, its foot's middle at `at`. @param {MeshBench} b */
function quadBox(b, rec, at, [ux, uz], w, d, h) {
  const nx = -uz, nz = ux, t = tileOf(rec);
  /** @returns {V3} */ const P = (s, q, y) => [at[0] + ux * s + nx * q, at[1] + y, at[2] + uz * s + nz * q];
  const faces = /** @type {Array<[V3, V3[]]>} */ ([
    [[nx, 0, nz], [P(-w / 2, d / 2, 0), P(w / 2, d / 2, 0), P(w / 2, d / 2, h), P(-w / 2, d / 2, h)]],
    [[-nx, 0, -nz], [P(w / 2, -d / 2, 0), P(-w / 2, -d / 2, 0), P(-w / 2, -d / 2, h), P(w / 2, -d / 2, h)]],
    [[ux, 0, uz], [P(w / 2, d / 2, 0), P(w / 2, -d / 2, 0), P(w / 2, -d / 2, h), P(w / 2, d / 2, h)]],
    [[-ux, 0, -uz], [P(-w / 2, -d / 2, 0), P(-w / 2, d / 2, 0), P(-w / 2, d / 2, h), P(-w / 2, -d / 2, h)]],
    [[0, 1, 0], [P(-w / 2, -d / 2, h), P(w / 2, -d / 2, h), P(w / 2, d / 2, h), P(-w / 2, d / 2, h)]],
  ]);
  for (const [n, pts] of faces) {
    const wide = Math.hypot(pts[1][0] - pts[0][0], pts[1][2] - pts[0][2]) / t, tall = (pts[3][1] - pts[0][1]) / t || d / t;
    b.quad(rec, pts[0], pts[1], pts[2], pts[3], [[0, 0], [wide, 0], [wide, tall], [0, tall]], n);
  }
}

/** Runs `fn` with every corner it adds moved by (x, y, z). @param {MeshBench} b */
function translated(b, x, y, z, fn) {
  const before = new Map([...b.groups].map(([k, g]) => [k, g.p.length]));
  fn();
  for (const [k, g] of b.groups) for (let i = before.get(k) ?? 0; i < g.p.length; i += 3) { g.p[i] += x; g.p[i + 1] += y; g.p[i + 2] += z; }
}

/** Every tower, by name, for the sheet and the placement law. */
export const CITY_TOWERS = Object.freeze({
  bellTower: () => bellTower(),
  chapelSpire: () => bellTower({ h: 19, s: 4, chapel: true }),
  keep: () => keepTower(),
  turret: () => turretTower(),
  wallTower: () => wallTower(),
  clockTower: () => clockTower(),
  cupola: () => cupola(),
});
