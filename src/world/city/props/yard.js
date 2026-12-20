// @ts-check
// GRAND CITIES, Part 5: the yards' pieces (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Gardens and
// yards"), so open ground between houses reads as used: a wattle fence, a picket fence and a drystone wall (each a
// 2.4 m length, laid end to end along x) with its pier, a well under a little roof, a woodpile under a lean-to, a kitchen bed, a
// washing line and a water trough. Each stands on the ground at its origin, its front toward -z. Pure.
import { MeshBench } from '../../galleonMesh.js';
import { meshOf, block, sphere } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE, CANVASES } from '../propArt.js';
import { cuboid, barrel, post, lathe } from './propKit.js';

/** @typedef {import('../../galleonMesh.js').MeshBench} Bench */
/** Every number the yard pieces share: a fence's or wall's length, the heights. */
export const YARD_LAW = Object.freeze({ run: 2.4, wattle: 1.05, picket: 1.0, wall: 0.85 });
const tiled = (rec) => ({ tile: [PROP_TILE[rec], PROP_TILE[rec]] });
const H = YARD_LAW.run / 2;

/** A wall of `rec` from x0 to x1 at z, y0 to y1, seen from both sides `t` apart, its top capped. @param {Bench} b */
function panel(b, rec, x0, x1, y0, y1, t) {
  const s = PROP_TILE[rec] ?? 1, uv = [[x0 / s, y0 / s], [x1 / s, y0 / s], [x1 / s, y1 / s], [x0 / s, y1 / s]];
  b.quad(rec, [x1, y0, t / 2], [x0, y0, t / 2], [x0, y1, t / 2], [x1, y1, t / 2], [uv[1], uv[0], uv[3], uv[2]], [0, 0, 1]);
  b.quad(rec, [x0, y0, -t / 2], [x1, y0, -t / 2], [x1, y1, -t / 2], [x0, y1, -t / 2], uv, [0, 0, -1]);
  b.quad(rec, [x0, y1, -t / 2], [x1, y1, -t / 2], [x1, y1, t / 2], [x0, y1, t / 2], [[x0 / s, 0], [x1 / s, 0], [x1 / s, t / s], [x0 / s, t / s]], [0, 1, 0]);
}

/** A wattle fence: hazel woven between three stakes, a little lean to its top. */
export function wattleFence() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  panel(b, T.wattle, -H, H, 0.06, YARD_LAW.wattle, 0.07);
  for (const x of [-H + 0.04, 0, H - 0.04]) post(b, T.bark, [x, 0, 0], [x + 0.02, YARD_LAW.wattle + 0.14, 0], 0.045);
  return meshOf(b, 'wattleFence');
}

/** A picket fence: two rails between square posts, pointed pickets on the front. */
export function picketFence() {
  const b = new MeshBench(PROP_ART_ARCHIVE), P = YARD_LAW.picket, pw = 0.085, gap = 0.075, n = Math.floor((2 * H) / (pw + gap));
  for (const x of [-H, H]) block(b, T.darkWood, [x - 0.055, 0, -0.055], [x + 0.055, P + 0.1, 0.055], tiled(T.darkWood));
  for (const y of [0.28, P - 0.22]) block(b, T.plank, [-H, y, 0.01], [H, y + 0.08, 0.05], tiled(T.plank));
  for (let i = 0; i < n; i++) {
    const x0 = -H + 0.06 + i * (pw + gap) + gap / 2, x1 = x0 + pw;
    block(b, T.plank, [x0, 0.05, -0.012], [x1, P - 0.06, 0.01], { tile: [1.2, 1.2], skip: [[0, -1, 0], [0, 1, 0]] });
    const tip = [(x0 + x1) / 2, P + 0.02], u0 = x0 / 1.2, u1 = x1 / 1.2;
    for (const [z, nz] of [[-0.012, -1], [0.01, 1]]) b.tri(T.plank, [x0, P - 0.06, z], [x1, P - 0.06, z], [tip[0], tip[1], z], [u0, 0.8], [u1, 0.8], [(u0 + u1) / 2, 0.87], [0, 0, nz]);
    for (const sx of [-1, 1]) {
      const xe = sx < 0 ? x0 : x1, a = [xe, P - 0.06, -0.012], c = [xe, P - 0.06, 0.01], t0 = [tip[0], tip[1], -0.012], t1 = [tip[0], tip[1], 0.01];
      b.quad(T.plank, a, c, t1, t0, [[0, 0], [0.02, 0], [0.02, 0.07], [0, 0.07]], [sx * 0.08, 0.06, 0]);
    }
  }
  return meshOf(b, 'picketFence');
}

/** A drystone wall: fieldstone battered in toward its top, a ridge of coping stones along it. */
export function drystoneWall() {
  const b = new MeshBench(PROP_ART_ARCHIVE), W = YARD_LAW.wall, s = PROP_TILE[T.fieldstone], foot = 0.28, top = 0.2, ridge = W + 0.14;
  for (const sz of [-1, 1]) {
    const a = [sz < 0 ? -H : H, 0, sz * foot], c = [sz < 0 ? H : -H, 0, sz * foot], d = [c[0], W, sz * top], e = [a[0], W, sz * top];
    b.quad(T.fieldstone, a, c, d, e, [[a[0] / s, 0], [c[0] / s, 0], [c[0] / s, W / s], [a[0] / s, W / s]], [0, (foot - top) / W, sz]);
    // The coping: a sloped course from the wall's top to the ridge.
    const r = [c[0], ridge, 0], q = [a[0], ridge, 0];
    b.quad(T.fieldstone, e, d, r, q, [[a[0] / s, 0.7], [c[0] / s, 0.7], [c[0] / s, 0.92], [a[0] / s, 0.92]], [0, 1, sz * 1.2]);
  }
  for (const sx of [-1, 1]) {
    const x = sx * H, pts = sx < 0 ? [[x, 0, foot], [x, 0, -foot], [x, W, -top], [x, ridge, 0], [x, W, top]] : [[x, 0, -foot], [x, 0, foot], [x, W, top], [x, ridge, 0], [x, W, -top]];
    b.poly(T.fieldstone, pts, pts.map((p) => [p[2] / s, p[1] / s]), [sx, 0, 0]);
  }
  return meshOf(b, 'drystoneWall');
}

/** A drystone wall's pier, where two lengths meet at a corner or either side of a gate: a square of fieldstone battered in
 *  toward its top (it covers the walls' ends), under a flat capstone. */
export function wallPier() {
  const b = new MeshBench(PROP_ART_ARCHIVE), W = YARD_LAW.wall + 0.12, s = PROP_TILE[T.fieldstone], foot = 0.33, top = 0.27;
  for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    // A face's corners as (along, out, y), along it from one side to the other.
    const side = (a, o, y) => [nx * o - nz * a, y, nz * o + nx * a];
    const p = [side(-foot, foot, 0), side(foot, foot, 0), side(top, top, W), side(-top, top, W)];
    b.quad(T.fieldstone, p[0], p[1], p[2], p[3], [[0, 0], [(2 * foot) / s, 0], [(foot + top) / s, W / s], [(foot - top) / s, W / s]], [nx, (foot - top) / W, nz]);
  }
  block(b, T.fieldstone, [-top - 0.06, W, -top - 0.06], [top + 0.06, W + 0.1, top + 0.06], tiled(T.fieldstone));
  return meshOf(b, 'wallPier');
}

/** A round wall of `rec` from y0 to y1, `r` round, its picture laid by the metre round it; `inward` faces it in. @param {Bench} b */
function ring(b, rec, r, y0, y1, sides, inward = false) {
  const s = PROP_TILE[rec] ?? 1, step = (2 * Math.PI * r) / sides / s;
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * 2 * Math.PI, a1 = ((k + 1) / sides) * 2 * Math.PI, am = (a0 + a1) / 2;
    const p = (a, y) => [Math.cos(a) * r, y, Math.sin(a) * r], n = [Math.cos(am) * (inward ? -1 : 1), 0, Math.sin(am) * (inward ? -1 : 1)];
    const uv = [[k * step, y0 / s], [(k + 1) * step, y0 / s], [(k + 1) * step, y1 / s], [k * step, y1 / s]];
    b.quad(rec, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), uv, n);
  }
}

/** A well: a ring of fieldstone round dark water, two posts holding a winch and a bucket on its rope, a shingled roof. */
export function well() {
  const b = new MeshBench(PROP_ART_ARCHIVE), R = 0.78, r = 0.56, top = 0.82, sides = 14;
  ring(b, T.fieldstone, R, 0, top, sides);
  ring(b, T.fieldstone, r, 0.3, top, sides, true);
  // The rim, an annulus of stone, and the water low inside.
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * 2 * Math.PI, a1 = ((k + 1) / sides) * 2 * Math.PI, P = (a, rr) => [Math.cos(a) * rr, top, Math.sin(a) * rr];
    const pts = [P(a0, R), P(a1, R), P(a1, r), P(a0, r)];
    b.poly(T.fieldstone, [...pts].reverse(), [...pts].reverse().map((p) => [p[0] / 1.1, p[2] / 1.1]), [0, 1, 0]);
  }
  const water = Array.from({ length: sides }, (_, k) => { const a = -(k / sides) * 2 * Math.PI; return [Math.cos(a) * r, 0.3, Math.sin(a) * r]; });
  b.poly(T.water, water, water.map((p) => [p[0], p[2]]), [0, 1, 0]);
  // Posts, the winch with its crank, the rope and the bucket.
  const PH = 2.05, WY = 1.62;
  for (const sx of [-1, 1]) block(b, T.darkWood, [sx * (R - 0.02) - 0.06, 0.2, -0.06], [sx * (R - 0.02) + 0.06, PH, 0.06], tiled(T.darkWood));
  post(b, T.bark, [-R + 0.05, WY, 0], [R - 0.05, WY, 0], 0.07, 8);
  post(b, T.iron, [R + 0.05, WY, 0], [R + 0.2, WY, 0], 0.02, 5);
  post(b, T.iron, [R + 0.2, WY, 0], [R + 0.2, WY - 0.3, 0], 0.02, 5);
  post(b, T.sack, [0.1, WY - 0.06, 0], [0.1, 1.12, 0], 0.012, 4);
  lathe(b, T.staves, [0.1, 0.86, 0], [0, 1, 0], 0.26, [[0, 0.11], [1, 0.14]], 9, { capRec: T.lid, caps: [true, false] });
  // The roof: two pitches of boards along x over the posts, gables open.
  const eave = 1.92, ridgeY = 2.42, E = 0.62, L = R + 0.3;
  for (const sz of [-1, 1]) {
    const pts = [[-L, eave, sz * E], [L, eave, sz * E], [L, ridgeY, 0], [-L, ridgeY, 0]], len = Math.hypot(E, ridgeY - eave);
    const uv = [[0, 0], [2 * L / 1.2, 0], [2 * L / 1.2, len / 1.2], [0, len / 1.2]];
    b.quad(T.plank, pts[0], pts[1], pts[2], pts[3], uv, [0, E, sz * (ridgeY - eave)]);
    b.quad(T.plank, pts[0], pts[1], pts[2], pts[3], uv, [0, -E, -sz * (ridgeY - eave)]);
  }
  block(b, T.darkWood, [-L - 0.04, ridgeY - 0.05, -0.06], [L + 0.04, ridgeY + 0.07, 0.06], tiled(T.darkWood));
  return meshOf(b, 'well');
}

/** A woodpile: split logs stacked under a lean-to of boards, their cut ends to the front, a chopping block beside. */
export function woodpile() {
  const b = new MeshBench(PROP_ART_ARCHIVE), X = 1.1, D = 0.45, S = 1.15;
  // The stack: log ends front and back, bark on top and at the sides.
  const s = PROP_TILE[T.logEnds];
  for (const [z, nz] of [[-D, -1], [D, 1]]) {
    const [a, c] = nz < 0 ? [-X, X] : [X, -X];
    b.quad(T.logEnds, [a, 0, z], [c, 0, z], [c, S, z], [a, S, z], [[a / s, 0], [c / s, 0], [c / s, S / s], [a / s, S / s]], [0, 0, nz]);
  }
  block(b, T.bark, [-X, S - 0.01, -D], [X, S, D], { ...tiled(T.bark), skip: [[0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]] });
  for (const sx of [-1, 1]) block(b, T.bark, [sx * X - 0.001, 0, -D], [sx * X + 0.001, S, D], { ...tiled(T.bark), skip: [[0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [-sx, 0, 0]] });
  // The lean-to: four posts, high at the back, and a pitch of boards.
  const FY = 1.55, BY = 1.95, PX = X + 0.12, PZ = D + 0.12;
  for (const x of [-PX, PX]) { post(b, T.darkWood, [x, 0, -PZ], [x, FY, -PZ], 0.05); post(b, T.darkWood, [x, 0, PZ], [x, BY, PZ], 0.05); }
  const q = [[-PX - 0.15, FY - 0.08, -PZ - 0.3], [PX + 0.15, FY - 0.08, -PZ - 0.3], [PX + 0.15, BY + 0.04, PZ + 0.1], [-PX - 0.15, BY + 0.04, PZ + 0.1]];
  const w = (2 * PX + 0.3) / 1.2, l = Math.hypot(2 * PZ + 0.4, BY - FY + 0.12) / 1.2;
  b.quad(T.plank, q[0], q[1], q[2], q[3], [[0, 0], [w, 0], [w, l], [0, l]], [0, 1, -0.4]);
  b.quad(T.plank, q[0], q[1], q[2], q[3], [[0, 0], [w, 0], [w, l], [0, l]], [0, -1, 0.4]);
  // The chopping block, a log on its end, and two logs fallen by it.
  lathe(b, T.bark, [X + 0.55, 0, -0.55], [0, 1, 0], 0.5, [[0, 0.24], [1, 0.22]], 9, { capRec: T.lid, caps: [false, true] });
  lathe(b, T.bark, [X + 0.25, 0.08, -0.95], [0.3, 0, -1], 0.6, [[0, 0.08], [1, 0.08]], 6, { capRec: T.logEnds, caps: [true, true] });
  lathe(b, T.bark, [X + 0.85, 0.08, -0.85], [-0.2, 0, -1], 0.55, [[0, 0.075], [1, 0.075]], 6, { capRec: T.logEnds, caps: [true, true] });
  return meshOf(b, 'woodpile');
}

/** A kitchen bed: a plank border round tilled soil in rows of greens, a few heads of cabbage standing up out of it. */
export function kitchenBed() {
  const b = new MeshBench(PROP_ART_ARCHIVE), X = 1.2, Z = 0.6, Y = 0.24, t = 0.05;
  for (const [lo, hi] of [[[-X, 0, -Z], [X, Y, -Z + t]], [[-X, 0, Z - t], [X, Y, Z]], [[-X, 0, -Z + t], [-X + t, Y, Z - t]], [[X - t, 0, -Z + t], [X, Y, Z - t]]]) block(b, T.plank, lo, hi, { ...tiled(T.plank), skip: [[0, -1, 0]] });
  const soil = [[-X + t, Y - 0.04, -Z + t], [-X + t, Y - 0.04, Z - t], [X - t, Y - 0.04, Z - t], [X - t, Y - 0.04, -Z + t]], s = PROP_TILE[T.crops];
  b.poly(T.crops, soil, soil.map((p) => [p[0] / s, p[2] / s]), [0, 1, 0]);
  for (let i = 0; i < 6; i++) for (const z of [-0.26, 0.26]) {
    if ((i * 7 + (z > 0 ? 3 : 0)) % 4 === 0) continue;
    sphere(b, T.leaves, [-X + 0.3 + i * 0.36, Y + 0.02, z], 1, { rings: 3, sides: 6, scale: [0.14, 0.1, 0.14] });
  }
  return meshOf(b, 'kitchenBed');
}

/** A washing line between two posts, sagging, with shirts and sheets pegged along it. */
export function washingLine() {
  const b = new MeshBench(PROP_ART_ARCHIVE), X = 1.7, Y = 1.95, sag = 0.16;
  for (const sx of [-1, 1]) post(b, T.darkWood, [sx * X, 0, 0], [sx * X, Y + 0.12, 0], 0.05);
  const at = (x) => Y - sag * (1 - (x / X) ** 2);
  for (let i = 0; i < 8; i++) { const x0 = -X + (i / 8) * 2 * X, x1 = -X + ((i + 1) / 8) * 2 * X; post(b, T.sack, [x0, at(x0), 0], [x1, at(x1), 0], 0.012, 4); }
  // The washing: linen and the awnings' coloured cloth, each hanging from two points on the rope, seen from both sides.
  const cloths = [[-1.35, 0.55, 0.62, T.linen], [-0.62, 0.42, 0.5, CANVASES[1]], [0.02, 0.7, 0.85, T.linen], [0.85, 0.48, 0.55, CANVASES[0]]];
  for (const [x0, w, h, rec] of cloths) {
    const x1 = x0 + w, y0 = at(x0) - 0.02, y1 = at(x1) - 0.02, flap = 0.04;
    const pts = [[x0, y0 - h, flap], [x1, y1 - h, flap], [x1, y1, 0], [x0, y0, 0]], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    b.quad(rec, pts[0], pts[1], pts[2], pts[3], uv, [0, 0.05, -1]);
    b.quad(rec, pts[0], pts[1], pts[2], pts[3], uv, [0, -0.05, 1]);
  }
  return meshOf(b, 'washingLine');
}

/** A water trough: a long box of boards full nearly to the brim, a pail beside it. */
export function waterTrough() {
  const b = new MeshBench(PROP_ART_ARCHIVE), X = 0.8, Z = 0.28, Y = 0.5, t = 0.05;
  cuboid(b, T.darkWood, [-X + 0.12, 0, 0], [0.06, 0.06, Z + 0.04]);
  cuboid(b, T.darkWood, [X - 0.12, 0, 0], [0.06, 0.06, Z + 0.04]);
  for (const [lo, hi] of [[[-X, 0.12, -Z], [X, Y, -Z + t]], [[-X, 0.12, Z - t], [X, Y, Z]], [[-X, 0.12, -Z + t], [-X + t, Y, Z - t]], [[X - t, 0.12, -Z + t], [X, Y, Z - t]]]) block(b, T.plank, lo, hi, tiled(T.plank));
  const top = [[-X + t, Y - 0.06, -Z + t], [-X + t, Y - 0.06, Z - t], [X - t, Y - 0.06, Z - t], [X - t, Y - 0.06, -Z + t]];
  b.poly(T.water, top, top.map((p) => [p[0], p[2]]), [0, 1, 0]);
  barrel(b, [X + 0.32, 0, -0.15], 0.34, 0.15);
  return meshOf(b, 'waterTrough');
}
