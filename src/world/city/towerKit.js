// @ts-check
// GRAND CITIES, Part 1: the towers that give a town its skyline (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md).
// Each builder returns a custom model in metres, y up, standing on the ground at its origin (the plinth runs 2 m into
// the ground for slopes), symmetric about y so it may face any way. Painted from cityArt.js; v runs up every face, so
// slates point down the roof and arches stand upright. Pure: the same numbers give the same mesh on every client.
import { wallWalkMesh } from './wallWalk.js';
import { MeshBench } from '../galleonMesh.js';
import { meshOf, bead } from '../decorMeshKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX as T, CITY_TILE, noteClock } from './cityArt.js';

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

/**
 * Lifts everything built so far by `base` and fills the gap under it with a plain shaft of the tower's own section
 * (`n` sides, radius `r`), so a tower rising out of a roof meets the roof wherever it slopes. Nothing when `base` is 0.
 * @param {MeshBench} b
 */
function lift(b, base, n, r, phase = flat(n)) {
  if (!(base > 0)) return;
  for (const g of b.groups.values()) for (let i = 1; i < g.p.length; i += 3) g.p[i] += base;
  frustum(b, T.stone, n, r, 0, r, base + 0.6, phase);
}

/** A square shaft `s` wide from `y0` to `y1`. @param {MeshBench} b */
const shaft = (b, rec, s, y0, y1) => frustum(b, rec, 4, across(4, s), y0, across(4, s), y1);

/**
 * A bell tower: a plinth, a square shaft in stages with lancets, an open belfry, a cornice, pinnacles at the corners
 * and a slate spire, `h` metres to the tip. With `chapel`, a village chapel's: slimmer, no pinnacles, a cross.
 * With `base`, the tower stands on a roof: its proportions are kept over the `h - base` above it (see `lift`).
 * @param {{ h?: number, s?: number, chapel?: boolean, roof?: number, base?: number }} [o]
 */
export function bellTower({ h = 34, s = 6, chapel = false, roof = T.slate, base = 0 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s);
  h -= base;
  const top = h * (chapel ? 0.28 : 0.36), bel = s * (chapel ? 0.85 : 1);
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
  // The deck stops where the course's top ring starts (course: 1 cm inside the shaft); two faces at one level flicker.
  ring(b, T.stone, 4, 0, R4 - 0.01, eave + 0.6);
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
  lift(b, base, 4, R4);
  return meshOf(b, chapel ? 'city chapel spire' : 'city bell tower');
}

/**
 * A keep: a square tower `s` wide, lancets in two rows, a corbelled parapet with merlons, round turrets with slate
 * cones on the corners and a slate pyramid behind the parapet. `base` as for `bellTower`.
 * @param {{ h?: number, s?: number, base?: number }} [o]
 */
export function keepTower({ h = 28, s = 11, base = 0 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s), wall = h - base - 7;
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
  lift(b, base, 4, R4);
  return meshOf(b, 'city keep');
}

/** A round turret `r` in radius, `h` to its eaves, with a slate cone and a gilt finial; `base` as for `bellTower`. @param {{ h?: number, r?: number, roof?: number, base?: number }} [o] */
export function turretTower({ h = 14, r = 2.6, roof = T.slate, base = 0 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE);
  h -= base;
  frustum(b, T.stoneDark, 14, r + 0.4, -2, r + 0.4, 1.2, 0);
  ring(b, T.stoneDark, 14, r, r + 0.4, 1.2, 1, 0);
  frustum(b, T.stone, 14, r, 1.2, r, h, 0);
  for (let k = 0; k < 14; k += 7) facePicture(b, T.lancet, 14, r, k, 1.1, h * 0.55, h * 0.55 + 2.4, 0, 0);
  course(b, T.stoneDark, 14, r, 0.3, h, 0.5, 0);
  ring(b, roof, 14, 0, r + 0.6, h + 0.5, -1, 0);
  frustum(b, roof, 14, r + 0.6, h + 0.5, 0, h + 0.5 + r * 1.9, 0);
  finial(b, h + 0.3 + r * 1.9, 1.8);
  lift(b, base, 14, r, 0);
  return meshOf(b, 'city turret');
}

/** A wall tower: round, `r` in radius, `h` to a crenellated parapet, under a cone of picture `roof` when set. @param {{ h?: number, r?: number, roof?: number }} [o] */
export function wallTower({ h = 13, r = 4, roof = 0 } = {}) {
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
  if (roof) {
    // A cone over the parapet, its eaves past the merlons: the High Rock gate and wall towers (towerLaw roofs).
    const y = h + 2.9, R = r + 0.9;
    ring(b, roof, 16, 0, R, y, -1, 0);
    frustum(b, roof, 16, R, y, 0, y + R * 2.1, 0);
    finial(b, y + R * 2.1 - 0.2, 2);
  }
  return meshOf(b, 'city wall tower');
}

/**
 * A crown for the classic corner tower's open top (model 444): four short posts on the merlons' corners carry a
 * roof, so the platform under it stays open with head room. `w` is the side of the merlon ring; `style` 'spire'
 * (a steep slate pyramid that ends in a needle) or 'dome' (a drum and a dome of its wall's stone, for the desert). The origin is
 * the middle of the merlons' top.
 * @param {{ w?: number, post?: number, style?: 'spire'|'dome' }} [o]
 */
export function crown({ w = 11.2, post = 1.1, style = 'spire' } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), half = w / 2, pw = 0.9;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    quadBox(b, T.stone, [sx * (half - pw / 2), 0, sz * (half - pw / 2)], [1, 0], pw, pw, post);
  }
  const y = post;
  // The desert's dome is all stone, so it wears its wall's own (as the domed palaces of the south are built).
  if (style === 'dome') {
    const R = half / Math.cos(Math.PI / 8);
    frustum(b, T.stone, 8, R, y, R, y + 1.6);
    ring(b, T.stone, 8, 0, R, y, -1);
    course(b, T.stoneDark, 8, R, 0.2, y + 1.5, 0.35);
    const top = y + 1.85, H = R * 1.15, steps = 6;
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI / 2, a1 = ((i + 1) / steps) * Math.PI / 2;
      frustum(b, T.stone, 8, R * Math.cos(a0), top + H * Math.sin(a0), R * Math.cos(a1), top + H * Math.sin(a1));
    }
    ring(b, T.stone, 8, 0, R, top, -1);
    finial(b, top + H - 0.1, 2.4);
    return meshOf(b, 'city crown dome');
  }
  // The eaves overhang the merlons; the pyramid turns into a slim octagonal needle two thirds of the way up.
  const R = (half + 0.7) * Math.SQRT2, apex = w * 1.9, knee = apex * 0.58, rk = R * (1 - knee / apex);
  ring(b, T.slate, 4, 0, R, y, -1);
  frustum(b, T.slate, 4, R, y, rk, y + knee);
  frustum(b, T.slateDark, 8, rk * 0.55, y + knee - 0.2, 0, y + apex + 2.5, 0);
  ring(b, T.slate, 4, rk * 0.55, rk, y + knee, 1);
  finial(b, y + apex + 2.3, 2.2);
  return meshOf(b, 'city crown spire');
}

/** A clock tower for a town square: a square shaft, a clock on each face, a steep slate roof and an open lantern. @param {{ h?: number, s?: number }} [o] */
export function clockTower({ h = 26, s = 5 } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), R4 = across(4, s), eave = h * 0.6;
  frustum(b, T.stoneDark, 4, R4 + 0.5, -2, R4 + 0.5, 1.2);
  ring(b, T.stoneDark, 4, R4, R4 + 0.5, 1.2);
  shaft(b, T.stone, s, 1.2, eave);
  // Laid down from the clock: its face, the lancet half a metre under it, the string course a metre under the lancet
  // (no higher than 45% up). Both pictures stand 3 cm off the shaft, so a lancet reaching into the clock drew the two
  // through each other.
  const clockFoot = eave - s * 0.95, lancetTop = clockFoot - 0.5, lancetFoot = lancetTop - s * 0.8;
  course(b, T.stoneDark, 4, R4, 0.18, Math.min(eave * 0.45, lancetFoot - 1), 0.35);
  for (let k = 0; k < 4; k++) facePicture(b, T.lancet, 4, R4, k, s * 0.36, lancetFoot, lancetTop);
  for (let k = 0; k < 4; k++) facePicture(b, T.clock, 4, R4, k, s * 0.9, clockFoot, eave - 0.05);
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
  noteClock();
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

/**
 * A minaret for the desert towns: a slim octagonal shaft of whitewash, a corbelled gallery with its parapet, a
 * slimmer upper stage and a swelling lead dome with a gilt finial. `h` is the finial's foot; `base` as the bell tower.
 * @param {{ h?: number, r?: number, base?: number, dome?: number }} [o]
 */
export function minaret({ h = 30, r = 2, base = 0, dome = T.lead } = {}) {
  const b = new MeshBench(CITY_ART_ARCHIVE), n = 8, R = r / Math.cos(Math.PI / n), side = (w) => 2 * w * Math.sin(Math.PI / n);
  h -= base;
  const r2 = R * 0.62, domeH = r2 * 2.6, top = h - domeH, gal = top * 0.74, Rg = R * 0.9, Ro = Rg + 0.9;
  frustum(b, T.stoneDark, n, R + 0.4, -2, R + 0.4, 1.2);
  ring(b, T.stoneDark, n, R, R + 0.4, 1.2);
  frustum(b, T.plaster, n, R, 1.2, Rg, gal - 1.2);
  for (let k = 0; k < n; k += 2) facePicture(b, T.lancet, n, R * 0.95, k + (k / 2) % 2, side(Rg) * 0.4, gal * 0.45, gal * 0.45 + 1.8);
  course(b, T.stoneDark, n, Rg, 0.2, gal * 0.3, 0.35);
  // The gallery: corbelled out, floored, walled by a low parapet.
  frustum(b, T.stoneDark, n, Rg, gal - 1.2, Ro, gal);
  ring(b, T.stone, n, r2, Ro, gal);
  frustum(b, T.plaster, n, Ro, gal, Ro, gal + 1.1);
  frustum(b, T.plaster, n, Ro - 0.15, gal, Ro - 0.15, gal + 1.1, flat(n), true);
  ring(b, T.stoneDark, n, Ro - 0.15, Ro + 0.05, gal + 1.1);
  // The upper stage and its dome.
  frustum(b, T.plaster, n, r2, gal, r2, top);
  for (let k = 0; k < n; k += 2) facePicture(b, T.lancet, n, r2, k, side(r2) * 0.55, top - 2.6, top - 0.8);
  course(b, T.stoneDark, n, r2, 0.2, top - 0.3, 0.4);
  const bulge = (t) => r2 * (1.02 + 0.32 * Math.sin(Math.min(1, t / 0.35) * Math.PI / 2)) * (t < 0.35 ? 1 : Math.cos(((t - 0.35) / 0.65) * Math.PI / 2));
  const steps = 7;
  for (let i = 0; i < steps; i++) frustum(b, dome, n, bulge(i / steps), top + (domeH * i) / steps, bulge((i + 1) / steps), top + (domeH * (i + 1)) / steps);
  ring(b, dome, n, r2, bulge(0), top, -1);
  finial(b, h - 0.1, 2.2);
  lift(b, base, n, R);
  return meshOf(b, 'city minaret');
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
  minaret: () => minaret(),
  gateTower: () => wallTower({ h: 17, r: 4, roof: T.slate }),
  crownSpire: () => crown(),
  crownDome: () => crown({ style: 'dome' }),
});

/**
 * Dresses a tower in the stone of the building it grows from: its stone faces, light and dark, take the building's
 * wall picture (a classic archive and record, as buildingProbe.js measures it), laid to repeat as often as on that
 * building. The roofs, the timber, the gilt and the face pictures (belfry, lancet, clock) keep the city art. Returns a new mesh; the given one is untouched.
 * @param {ReturnType<typeof meshOf>} mesh
 * @param {{ archive: number, record: number, tileU: number, tileV: number } | null | undefined} wall
 */
export function dressInWall(mesh, wall) {
  if (!mesh || !wall || !(wall.tileU > 0) || !(wall.tileV > 0)) return mesh;
  const uvs = Float32Array.from(mesh.uvs), su = CITY_TILE[T.stone] / wall.tileU, sv = CITY_TILE[T.stone] / wall.tileV;
  const subMeshes = mesh.subMeshes.map((sm) => {
    if (sm.textureArchive !== CITY_ART_ARCHIVE || (sm.textureRecord !== T.stone && sm.textureRecord !== T.stoneDark)) return sm;
    const seen = new Set();
    for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q++) {
      const v = mesh.indices[q];
      if (seen.has(v)) continue;
      seen.add(v); uvs[v * 2] *= su; uvs[v * 2 + 1] *= sv;
    }
    return { ...sm, textureArchive: wall.archive, textureRecord: wall.record };
  });
  return { ...mesh, uvs, subMeshes };
}

/**
 * The mesh of a placement from the tower law (towerLaw.js), dressed in its building's wall picture when it has one.
 * @param {{ kind: string, opts: Record<string, number|boolean|string>, wall?: Parameters<typeof dressInWall>[1] }} p
 */
export function towerMesh({ kind, opts, wall = null }) {
  return dressInWall(towerShape(kind, opts), wall);
}

/** @param {string} kind @param {Record<string, number|boolean|string>} opts */
function towerShape(kind, opts) {
  const o = /** @type {any} */ (opts);
  switch (kind) {
    case 'bellTower': return bellTower(o);
    case 'chapelSpire': return bellTower({ ...o, chapel: true });
    case 'keep': return keepTower(o);
    case 'turret': return turretTower(o);
    case 'cupola': return cupola(o);
    case 'wallTower': return wallTower(o);
    case 'clockTower': return clockTower(o);
    case 'minaret': return minaret(o);
    case 'gateTower': return wallTower({ ...o, roof: o.desert ? 0 : T.slate });
    case 'crown': return crown(o);
    case 'wallWalk': return wallWalkMesh(o);
    default: return null;
  }
}
