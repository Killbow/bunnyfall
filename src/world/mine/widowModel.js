// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S BODY (docs/superpowers/specs/2026-12-03-cavern-boss-design.md, "What
// she is") - a spider body of meshKit pieces under her paperdoll top (widowDoll.js). Local space: her middle on the
// floor at the origin, facing +z, her left +x. The body is one model; each leg is two draws of one tapered segment
// (widowLegModel, y 0..1) placed hip to knee and knee to foot by widowSegMatrix; the knee comes from her two leg
// lengths. Her ore parts (src/net/mine/mineWidowLaw.js WIDOW_PARTS) are separate models placed by widowPartAt: the leg
// plates on her front knees, the crystals on her abdomen, the core under it; each is gone once broken. Her feet keep
// inside WIDOW.bodyR, so where her law stops her body the rock stops her legs.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { MINE_ART_ARCHIVE, MINE_ORE_TINT, tintPicture } from './mineArt.js';
import { WIDOW } from '../../net/mine/mineWidowLaw.js';

// Clear of the rope's 308 (mineRopeModel.js) and the mine surfaces' 310-312 and 320-322 (mineSurfaces.js).
export const WIDOW_RECORDS = Object.freeze({ body: 330, legs: 331, parts: Object.freeze([332, 333, 334, 335, 336]) });
export const WIDOW_BODY = Object.freeze({
  thorax: Object.freeze({ c: Object.freeze([0, 1.25, 0.45]), r: 0.75 }),
  abdomen: Object.freeze({ c: Object.freeze([0, 1.45, -0.95]), r: 1.05 }),
  // where her paperdoll's waist stands
  waist: Object.freeze([0, 1.85, 0.85]),
});
export const WIDOW_LEG = Object.freeze({ thigh: 1.55, shin: 1.75, reach: 2.15, tucked: 1.5 });
// each leg's hip (front to back along her side) and its foot's rest angle off her side, toward her front
const HIP_Z = Object.freeze([0.45, 0.15, -0.15, -0.45]);
const FOOT_ANG = Object.freeze([0.96, 0.35, -0.26, -0.87]);
const HIP_X = 0.55, HIP_Y = 1.3, STRIDE = 0.2;
// the ore each kind of part is crusted with (MINE_ORE_TINT)
const PART_ORE = Object.freeze({ leg: 'metal:iron', crystal: 'ore:mithril', core: 'metal:gold' });
const PART_KIND = Object.freeze(['leg', 'leg', 'crystal', 'crystal', 'core']);
const TAU = Math.PI * 2;

const sub = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (/** @type {number[]} */ a) => Math.hypot(a[0], a[1], a[2]);
const scale = (/** @type {number[]} */ a, /** @type {number} */ k) => [a[0] * k, a[1] * k, a[2] * k];
const add = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unitOf = (/** @type {number[]} */ a) => { const l = len(a) || 1; return scale(a, 1 / l); };
const smooth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Her body: the cephalothorax under her waist, the abdomen behind, mandibles at the waist's front. */
export function widowBodyModel() {
  const kit = createMeshKit(), rec = WIDOW_RECORDS.body, { thorax, abdomen } = WIDOW_BODY;
  kit.lathe(rec, [[0, -0.6], [0.55, -0.45], [thorax.r, 0], [0.6, 0.4], [0, 0.6]], 12, { centre: [...thorax.c] });
  const r = abdomen.r;
  kit.lathe(rec, [[0, -r], [0.6 * r, -0.82 * r], [0.92 * r, -0.4 * r], [r, 0], [0.92 * r, 0.4 * r], [0.6 * r, 0.82 * r], [0, r]], 14, { centre: [...abdomen.c] });
  for (const s of [1, -1]) kit.extrude(rec, [[-0.06, -0.06], [0.06, -0.06], [0.04, 0.06], [-0.04, 0.06]], [0.18 * s, 1.0, 1.05], [0.08 * s, 0.72, 1.35]);
  return kit.pack(MINE_ART_ARCHIVE);
}

/** One leg segment, tapered, from y 0 (its root) to y 1 (its tip): drawn twice a leg by widowSegMatrix. */
export function widowLegModel() {
  const kit = createMeshKit();
  kit.lathe(WIDOW_RECORDS.legs, [[0, 0], [0.13, 0], [0.12, 0.3], [0.1, 0.7], [0.06, 1], [0, 1]], 6);
  return kit.pack(MINE_ART_ARCHIVE);
}

/** A lumpy crystal spike from the origin up `h`, `r` across, turned `a` about y. */
function spike(/** @type {any} */ kit, /** @type {number} */ rec, /** @type {number[]} */ at, /** @type {number} */ h, /** @type {number} */ r, /** @type {number} */ a) {
  const n = 5, tip = add(at, [0.15 * r * Math.cos(a), h, 0.15 * r * Math.sin(a)]);
  const ring = Array.from({ length: n }, (_, k) => { const t = a + (k / n) * TAU, q = r * (1 + 0.18 * Math.sin(k * 2.3 + a)); return add(at, [q * Math.cos(t), 0, q * Math.sin(t)]); });
  for (let k = 0; k < n; k++) kit.tri(rec, ring[k], ring[(k + 1) % n], tip, at, false);
}

/** Part `partId`'s model about the origin: a plate (legs), a crystal cluster (crystals), a gem (the core). */
export function widowPartModel(/** @type {number} */ partId) {
  const kit = createMeshKit(), rec = WIDOW_RECORDS.parts[partId], kind = PART_KIND[partId];
  if (kind === 'leg') kit.box(rec, [-0.24, -0.16, -0.1], [0.24, 0.16, 0.1]);
  else if (kind === 'crystal') { spike(kit, rec, [0, -0.1, 0], 0.7, 0.16, partId); spike(kit, rec, [0.14, -0.1, 0.06], 0.45, 0.11, partId + 2); spike(kit, rec, [-0.12, -0.1, -0.05], 0.5, 0.12, partId + 4); }
  else {
    const r = 0.36, top = [0, r, 0], bot = [0, -r, 0], eq = Array.from({ length: 6 }, (_, k) => [r * Math.cos((k / 6) * TAU), 0, r * Math.sin((k / 6) * TAU)]);
    for (let k = 0; k < 6; k++) { kit.tri(rec, eq[k], eq[(k + 1) % 6], top, [0, 0, 0], false); kit.tri(rec, eq[k], eq[(k + 1) % 6], bot, [0, 0, 0], false); }
  }
  return kit.pack(MINE_ART_ARCHIVE);
}

/**
 * A column-major matrix that draws the unit segment (y 0..1) from `a` to `b`.
 * @param {number[]} a @param {number[]} b
 */
export function widowSegMatrix(a, b) {
  const y = sub(b, a), yu = unitOf(y), x = unitOf(Math.abs(yu[1]) > 0.95 ? cross([1, 0, 0], yu) : cross([0, 1, 0], yu)), z = cross(x, yu);
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, a[0], a[1], a[2], 1];
}

/** The knee of a leg from `hip` to `foot`: thigh and shin lengths, bent up. The foot is pulled in if out of reach. */
function kneeOf(/** @type {number[]} */ hip, /** @type {number[]} */ foot0) {
  const { thigh, shin } = WIDOW_LEG;
  let foot = foot0, D = sub(foot, hip), d = len(D);
  const most = thigh + shin - 1e-3, least = Math.abs(thigh - shin) + 1e-3;
  if (d > most || d < least) { const k = (d > most ? most : least) / (d || 1); D = scale(D, k); foot = add(hip, D); d = len(D); }
  const u = scale(D, 1 / d), a = (thigh * thigh - shin * shin + d * d) / (2 * d), h = Math.sqrt(Math.max(0, thigh * thigh - a * a));
  let up = sub([0, 1, 0], scale(u, u[1]));
  if (len(up) < 1e-6) up = [1, 0, 0];
  return { knee: add(add(hip, scale(u, a)), scale(unitOf(up), h)), foot };
}

/**
 * Leg `legIndex`'s pose (0-3 her left, front to back; 4-7 her right) in phase `ph`, `t` through it, at charge speed
 * `speed` (m/s): a shuffling walk while she roams or charges (feet on the floor), reared front legs in the wind-up,
 * splayed and twitching while stuck, tucked asleep, curled up over her when dead (her host turns her over).
 * @param {string} ph @param {number} t @param {number} legIndex @param {number} speed
 * @returns {{ hip: number[], knee: number[], foot: number[] }}
 */
export function widowLegPose(ph, t, legIndex, speed) {
  const i = legIndex & 7, k = i & 3, s = i < 4 ? 1 : -1, hip = [s * HIP_X, HIP_Y, WIDOW_BODY.thorax.c[2] + HIP_Z[k]];
  const at = (/** @type {number} */ r, /** @type {number} */ ang, /** @type {number} */ y) => [s * r * Math.cos(ang), y, r * Math.sin(ang)];
  const group = (k + (i < 4 ? 0 : 1)) % 2;
  let foot;
  if (ph === 'roam' || ph === 'charge') {
    const cycles = t * (ph === 'charge' ? 2 + Math.max(0, speed) : 3), swing = STRIDE * Math.sin(cycles * TAU + group * Math.PI);
    foot = at(WIDOW_LEG.reach, FOOT_ANG[k] + swing, 0);
  } else if (ph === 'sleep') foot = at(WIDOW_LEG.tucked, FOOT_ANG[k], 0);
  else if (ph === 'windup' && k <= 1) foot = at(1.6, FOOT_ANG[k] + 0.2, 1.6 * smooth(0, 0.5, t));
  else if (ph === 'stuck') foot = at(WIDOW.bodyR - 0.02, FOOT_ANG[k] * 0.8, k <= 1 ? 0.35 * (0.5 + 0.5 * Math.sin(t * 60 + i * 1.7)) : 0);
  // dead she lies on her back (her host turns her over): her feet below her hips here point at the roof there
  else if (ph === 'dead') foot = [s * 1.1, 0.4, WIDOW_BODY.thorax.c[2] + HIP_Z[k] * 0.8];
  else foot = at(WIDOW_LEG.reach, FOOT_ANG[k], 0);
  const r = Math.hypot(foot[0], foot[2]);
  if (r > WIDOW.bodyR) foot = [foot[0] * WIDOW.bodyR / r, foot[1], foot[2] * WIDOW.bodyR / r];
  const { knee, foot: reached } = kneeOf(hip, foot);
  return { hip, knee, foot: reached };
}

/** Where part `partId` stands on her in phase `ph`, `t` through it (local space). */
export function widowPartAt(/** @type {number} */ partId, /** @type {string} */ ph, /** @type {number} */ t) {
  const { abdomen } = WIDOW_BODY;
  if (partId === 0 || partId === 1) return widowLegPose(ph, t, partId === 0 ? 0 : 4, 0).knee;
  if (partId === 2 || partId === 3) return add([...abdomen.c], scale(unitOf([partId === 2 ? 0.45 : -0.45, 0.85, -0.1]), abdomen.r));
  return add([...abdomen.c], [0, -0.75 * abdomen.r, 0.1]);
}

/** A speckled 16 px picture in `rgb`, banded every `band` rows (0: none). */
function picture(/** @type {number[]} */ rgb, band = 0, seed = 1) {
  const side = 16, colors = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const n = ((x * 7 + y * 13 + seed * 5) % 9) * 4 - 16 + (band && y % band === 0 ? -22 : 0), i = (y * side + x) * 4;
    for (let c = 0; c < 3; c++) colors[i + c] = Math.max(0, Math.min(255, rgb[c] + n));
    colors[i + 3] = 255;
  }
  return { width: side, height: side, colors };
}

/** Her pictures by record: chitin for the body and legs, ore-tinted crust for each part. */
export function widowPictures() {
  /** @type {Record<number, { width: number, height: number, colors: Uint8Array }>} */
  const out = { [WIDOW_RECORDS.body]: picture([46, 34, 52], 0, 1), [WIDOW_RECORDS.legs]: picture([36, 28, 40], 4, 2) };
  WIDOW_RECORDS.parts.forEach((rec, id) => { out[rec] = tintPicture(picture([170, 170, 170], 0, id + 3), [...MINE_ORE_TINT[PART_ORE[PART_KIND[id]]]]).picture; });
  return out;
}

/** Her parts' glow by record (their ore shines in the dark, as a vein's does). */
export function widowPartGlows() {
  /** @type {Record<number, { width: number, height: number, colors: Uint8Array }>} */
  const out = {};
  WIDOW_RECORDS.parts.forEach((rec, id) => { out[rec] = tintPicture(picture([170, 170, 170], 0, id + 3), [...MINE_ORE_TINT[PART_ORE[PART_KIND[id]]]]).glow; });
  return out;
}
