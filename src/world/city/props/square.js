// @ts-check
// GRAND CITIES, Part 7, "Landmarks of a square" and "Across lanes" (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md):
// a fountain (an eight-sided basin, a pillar with a bowl of water, a bronze finial), a statue on a stepped plinth
// (a robed figure in bronze gone green), a market cross (three steps, a shaft and a cross head), a pillory (two posts and
// a board on a low platform), a banner pole (a crossbar and the town's crimson banner) and a string of pennants hung
// between two points. Each stands on the ground at its origin, its front toward -z, except the pennants, laid between
// the points given. Pure.
import { MeshBench, prism } from '../../galleonMesh.js';
import { meshOf, block, sphere } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE, BUNTING_COLOURS } from '../propArt.js';
import { lathe, post } from './propKit.js';
import { dome, finial } from './hall.js';

/** @typedef {import('../../galleonMesh.js').MeshBench} Bench */
const tiled = (rec) => ({ tile: [PROP_TILE[rec] ?? 1, PROP_TILE[rec] ?? 1] });

/** Every number the square's pieces share, metres. */
export const SQUARE_LAW = Object.freeze({
  fountain: Object.freeze({ r: 2.1, wall: 0.62, rim: 0.28, water: 0.48, pillar: 0.24, bowl: 0.85, bowlY: 1.55, top: 2.6 }),
  statue: Object.freeze({ plinth: 1.6, steps: 2, h: 2.3 }),
  cross: Object.freeze({ steps: 3, base: 2.4, shaft: 4.2 }),
  pole: Object.freeze({ h: 6.2, bar: 1.0, cloth: Object.freeze([0.9, 2.4]) }),
  bunting: Object.freeze({ every: 0.5, w: 0.3, drop: 0.36, sag: 0.08 }),
});

/** An n-sided ring wall from r0 (inner) to r1 (outer), y0 to y1, its top laid flat; `inner` paints its inner face. @param {Bench} b */
function ringWall(b, rec, n, r0, r1, y0, y1, phase = Math.PI / 8) {
  const P = (k, r, y) => { const a = phase + (k / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const t = PROP_TILE[rec] ?? 1;
  for (let k = 0; k < n; k++) {
    const am = phase + ((k + 0.5) / n) * Math.PI * 2, out = [Math.cos(am), 0, Math.sin(am)], side = (2 * r1 * Math.sin(Math.PI / n)) / t;
    b.quad(rec, P(k, r1, y0), P(k + 1, r1, y0), P(k + 1, r1, y1), P(k, r1, y1), [[0, y0 / t], [side, y0 / t], [side, y1 / t], [0, y1 / t]], out);
    if (r0 > 0) b.quad(rec, P(k, r0, y0), P(k + 1, r0, y0), P(k + 1, r0, y1), P(k, r0, y1), [[0, y0 / t], [side, y0 / t], [side, y1 / t], [0, y1 / t]], [-out[0], 0, -out[2]]);
    const top = [P(k, r1, y1), P(k + 1, r1, y1), P(k + 1, r0, y1), P(k, r0, y1)];
    b.poly(rec, top, top.map((p) => [p[0] / t, p[2] / t]), [0, 1, 0]);
  }
}

/** A flat n-gon of `rec` at y, r across. @param {Bench} b */
function disc(b, rec, n, r, y, phase = Math.PI / 8, uvScale = 1) {
  const pts = Array.from({ length: n }, (_, k) => { const a = phase - (k / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  b.poly(rec, pts, pts.map((p) => [p[0] / uvScale, p[2] / uvScale]), [0, 1, 0]);
}

/** A fountain: an eight-sided ashlar basin round still water, a pillar carrying a bowl of water, a bronze finial. */
export function fountain() {
  const F = SQUARE_LAW.fountain, b = new MeshBench(PROP_ART_ARCHIVE);
  ringWall(b, T.ashlar, 8, F.r - F.rim, F.r, 0, F.wall);
  disc(b, T.water, 8, F.r - F.rim + 0.01, F.water, Math.PI / 8, 1.6);
  lathe(b, T.ashlar, [0, F.water - 0.05, 0], [0, 1, 0], F.bowlY - F.water + 0.05, [[0, F.pillar * 1.5], [0.15, F.pillar], [0.85, F.pillar * 0.8], [1, F.pillar * 1.3]], 10, { caps: [false, false] });
  // The bowl: wide and shallow, its lip, water in it.
  lathe(b, T.ashlar, [0, F.bowlY, 0], [0, 1, 0], 0.34, [[0, F.pillar * 1.2], [0.4, F.bowl * 0.8], [1, F.bowl]], 12, { caps: [false, false] });
  disc(b, T.water, 12, F.bowl - 0.05, F.bowlY + 0.3, 0, 1.6);
  lathe(b, T.bronze, [0, F.bowlY + 0.3, 0], [0, 1, 0], F.top - F.bowlY - 0.3, [[0, 0.12], [0.35, 0.07], [0.7, 0.16], [1, 0.02]], 8, { caps: [false, false] });
  return meshOf(b, 'fountain');
}

/** A robed figure in bronze, `h` tall, standing at its foot's middle `c`, a raised right arm. @param {Bench} b */
function figure(b, c, h) {
  const k = h / 2.3, at = (x, y, z) => [c[0] + x * k, c[1] + y * k, c[2] + z * k];
  lathe(b, T.bronze, at(0, 0, 0), [0, 1, 0], 1.45 * k, [[0, 0.42 * k], [0.5, 0.3 * k], [0.85, 0.24 * k], [1, 0.27 * k]], 10, { caps: [false, false] });
  lathe(b, T.bronze, at(0, 1.45, 0), [0, 1, 0], 0.4 * k, [[0, 0.27 * k], [0.7, 0.3 * k], [1, 0.1 * k]], 10, { caps: [false, true] });
  sphere(b, T.bronze, at(0, 2.0, 0), 0.17 * k, { rings: 5, sides: 8, scale: [1, 1.15, 1] });
  // The right arm raised high (a sword held up), the left down at the side, holding the robe.
  prism(b, T.bronze, at(0.26, 1.72, 0), at(0.42, 2.25, -0.08), 0.07 * k, 0.06 * k, 6, { smooth: true });
  prism(b, T.bronze, at(0.42, 2.25, -0.08), at(0.46, 2.95, -0.12), 0.025 * k, 0.012 * k, 4, { smooth: true });
  prism(b, T.bronze, at(-0.27, 1.72, 0), at(-0.33, 1.15, -0.06), 0.07 * k, 0.06 * k, 6, { smooth: true });
}

/** A statue: a robed bronze figure on a stepped ashlar plinth. */
export function statue() {
  const S = SQUARE_LAW.statue, b = new MeshBench(PROP_ART_ARCHIVE);
  block(b, T.ashlar, [-1.15, 0, -1.15], [1.15, 0.28, 1.15], tiled(T.ashlar));
  block(b, T.ashlar, [-0.85, 0.28, -0.85], [0.85, 0.5, 0.85], tiled(T.ashlar));
  block(b, T.ashlar, [-0.62, 0.5, -0.62], [0.62, S.plinth - 0.14, 0.62], tiled(T.ashlar));
  block(b, T.ashlar, [-0.74, S.plinth - 0.14, -0.74], [0.74, S.plinth, 0.74], tiled(T.ashlar));
  figure(b, [0, S.plinth, 0], S.h);
  return meshOf(b, 'statue');
}

/** A market cross: three eight-sided steps, a tapering shaft, a little gabled head and its cross; in the desert
 *  (`style`, biomeLook.js) the head carries a little dome of glazed tiles and a bronze finial instead. */
export function marketCross(style = 'temperate') {
  const C = SQUARE_LAW.cross, b = new MeshBench(PROP_ART_ARCHIVE);
  for (let i = 0; i < C.steps; i++) ringWall(b, T.ashlar, 8, 0, C.base * (1 - i * 0.24) / 2 + 0.01, i * 0.24, (i + 1) * 0.24);
  const y0 = C.steps * 0.24;
  lathe(b, T.ashlar, [0, y0, 0], [0, 1, 0], 0.4, [[0, 0.42], [1, 0.3]], 8, { caps: [false, true] });
  prism(b, T.ashlar, [0, y0 + 0.4, 0], [0, y0 + 0.4 + C.shaft, 0], 0.2, 0.15, 8, { caps: [false, true], tileV: 1.2 });
  const yh = y0 + 0.4 + C.shaft;
  block(b, T.ashlar, [-0.26, yh, -0.26], [0.26, yh + 0.5, 0.26], tiled(T.ashlar));
  if (style === 'desert') {
    dome(b, T.zellige, [0, yh + 0.5, 0], 0.3, 0.55, 10);
    finial(b, yh + 1, 0.45);
    return meshOf(b, 'marketCross');
  }
  block(b, T.bronze, [-0.05, yh + 0.5, -0.05], [0.05, yh + 1.25, 0.05], tiled(T.bronze));
  block(b, T.bronze, [-0.3, yh + 0.92, -0.05], [0.3, yh + 1.02, 0.05], tiled(T.bronze));
  return meshOf(b, 'marketCross');
}

/** A pillory: a plank platform, a post, the hinged board with its three holes, an iron hasp. */
export function pillory() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  block(b, T.plank, [-1.2, 0, -0.9], [1.2, 0.36, 0.9], tiled(T.plank));
  // Two uprights and the board between them, its two halves meeting at the holes (a neck between two wrists).
  for (const x of [-0.82, 0.82]) block(b, T.darkWood, [x - 0.08, 0.36, -0.08], [x + 0.08, 2.05, 0.08], tiled(T.darkWood));
  block(b, T.darkWood, [-0.9, 1.3, -0.07], [0.9, 1.56, 0.07], tiled(T.darkWood));
  block(b, T.darkWood, [-0.9, 1.56, -0.07], [0.9, 1.84, 0.07], tiled(T.darkWood));
  block(b, T.darkWood, [-0.95, 2.05, -0.1], [0.95, 2.17, 0.1], tiled(T.darkWood));
  for (const [x, r] of [[-0.42, 0.06], [0, 0.09], [0.42, 0.06]]) block(b, T.iron, [x - r, 1.56 - r, -0.08], [x + r, 1.56 + r, -0.07], tiled(T.iron));
  block(b, T.iron, [0.6, 1.5, -0.085], [0.7, 1.62, 0.085], tiled(T.iron));
  // Two steps up onto it, at the front.
  block(b, T.plank, [-0.5, 0, -1.25], [0.5, 0.18, -0.9], tiled(T.plank));
  return meshOf(b, 'pillory');
}

/** A banner pole: a dark pole with a gilt knob, a crossbar, and the banner hanging from it toward -z and +z (both sides). */
export function bannerPole() {
  const P = SQUARE_LAW.pole, b = new MeshBench(PROP_ART_ARCHIVE), [w, h] = P.cloth;
  post(b, T.darkWood, [0, 0, 0], [0, P.h, 0], 0.07, 8);
  sphere(b, T.bronze, [0, P.h + 0.08, 0], 0.11, { rings: 4, sides: 8 });
  post(b, T.darkWood, [-P.bar / 2, P.h - 0.35, -0.09], [P.bar / 2, P.h - 0.35, -0.09], 0.03, 6);
  const top = P.h - 0.38, foot = top - h, z = -0.1;
  // The cloth bellies a little: three strips, the middle one forward.
  const xs = [-w / 2, -w / 6, w / 6, w / 2], dz = [0, -0.06, -0.06, 0];
  for (let i = 0; i < 3; i++) {
    const a = [xs[i], top, z + dz[i]], c = [xs[i + 1], top, z + dz[i + 1]], d = [xs[i + 1], foot, z + dz[i + 1] - 0.03], e = [xs[i], foot, z + dz[i] - 0.03];
    const u0 = i / 3, u1 = (i + 1) / 3, uv = [[u0, 1], [u1, 1], [u1, 0], [u0, 0]];
    b.quad(T.banner, a, c, d, e, uv, [0, 0, -1]);
    b.quad(T.banner, a, c, d, e, uv, [0, 0, 1]);
  }
  return meshOf(b, 'bannerPole');
}

/**
 * A string of pennants from `a` to `b` (x, y, z), sagging in the middle by `sag` of its length: a cord and pennants
 * hanging from it, each a colour of the bunting picture by its place (seeded), seen from both sides.
 * @param {number[]} a @param {number[]} c @param {number} seed
 */
export function buntingString(a, c, seed = 0) {
  const L = SQUARE_LAW.bunting, b = new MeshBench(PROP_ART_ARCHIVE), span = Math.hypot(c[0] - a[0], c[2] - a[2]);
  const at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - L.sag * span * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t];
  const n = Math.max(2, Math.round(span / L.every)), side = [-(c[2] - a[2]) / span, 0, (c[0] - a[0]) / span];
  for (let i = 0; i < n; i++) post(b, T.darkWood, at(i / n), at((i + 1) / n), 0.012, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, dt = (L.w / 2) / span, p = at(t - dt), q = at(t + dt), m = at(t), tip = [m[0], m[1] - L.drop, m[2]];
    const k = ((Math.imul((seed + i * 7919) >>> 0, 2654435761) >>> 24) % BUNTING_COLOURS), u0 = (k + 0.15) / BUNTING_COLOURS, u1 = (k + 0.85) / BUNTING_COLOURS;
    b.tri(T.bunting, p, q, tip, [u0, 1], [u1, 1], [(u0 + u1) / 2, 0], side);
    b.tri(T.bunting, p, q, tip, [u0, 1], [u1, 1], [(u0 + u1) / 2, 0], [-side[0], 0, -side[2]]);
  }
  return meshOf(b, 'bunting');
}
