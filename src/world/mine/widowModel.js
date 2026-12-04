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

// Clear of the rope's 308 (mineRopeModel.js) and the mine surfaces' 310-312 and 320-322 (mineSurfaces.js); `mark` is
// her red hourglass and eyes.
export const WIDOW_RECORDS = Object.freeze({ body: 330, legs: 331, parts: Object.freeze([332, 333, 334, 335, 336]), mark: 337 });
// thorax and abdomen: centre and half-length front to back; a narrow waist joins them
export const WIDOW_BODY = Object.freeze({
  thorax: Object.freeze({ c: Object.freeze([0, 1.25, 0.55]), r: 0.62 }),
  abdomen: Object.freeze({ c: Object.freeze([0, 1.5, -1.25]), r: 0.95 }),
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

/** A repeatable 0..1 hash of three integers. */
const hash3 = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The point on an ellipsoid of radii `R` about `c` in unit direction `d`. */
const onEllipsoid = (/** @type {number[]} */ c, /** @type {number[]} */ R, /** @type {number[]} */ d) => {
  const t = 1 / Math.hypot(d[0] / R[0], d[1] / R[1], d[2] / R[2]);
  return add(c, scale(d, t));
};

/**
 * An ellipsoid of radii `R` (x, y, z) about `c`, flat-faceted, `rings` bands top to bottom and `segs` around; `bump`
 * roughens its surface (a rock, a nugget), `rearK` stretches its back half (an egg), `flatK` its underside.
 */
function ellipsoid(/** @type {any} */ kit, /** @type {number} */ rec, /** @type {number[]} */ c, /** @type {number[]} */ R,
  { rings = 8, segs = 14, bump = 0, seed = 0, rearK = 1, flatK = 1, uvK = 1 } = {}) {
  const P = (/** @type {number} */ i, /** @type {number} */ j) => {
    const v = (j / rings) * Math.PI, u = ((i % segs) / segs) * TAU, sv = Math.sin(v);
    const d = [sv * Math.cos(u), Math.cos(v), sv * Math.sin(u)];
    const n = j === 0 || j === rings ? 1 : 1 + bump * (hash3(i % segs, j, seed) - 0.5) * 2;
    return add(c, [R[0] * d[0] * n, R[1] * d[1] * n * (d[1] < 0 ? flatK : 1), R[2] * d[2] * n * (d[2] < 0 ? rearK : 1)]);
  };
  const uv = (/** @type {number} */ i, /** @type {number} */ j) => [(i / segs) * 4 * uvK, (j / rings) * 2 * uvK];
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const a = P(i, j), b = P(i + 1, j), e = P(i + 1, j + 1), f = P(i, j + 1);
    if (j === 0) kit.tri(rec, a, e, f, c, false, uv(i, j), uv(i + 1, j + 1), uv(i, j + 1));
    else if (j === rings - 1) kit.tri(rec, a, b, f, c, false, uv(i, j), uv(i + 1, j), uv(i, j + 1));
    else kit.quad(rec, a, b, e, f, c, false, [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)]);
  }
}

/** A jagged ore nugget `r` across about `c`. */
const nugget = (/** @type {any} */ kit, /** @type {number} */ rec, /** @type {number[]} */ c, /** @type {number} */ r, /** @type {number} */ seed) =>
  ellipsoid(kit, rec, c, [r, r * 0.8, r], { rings: 3, segs: 5, bump: 0.38, seed });

/** A flat red hourglass `h` tall on her abdomen's surface, facing `d` (unit, outward). */
function hourglass(/** @type {any} */ kit, /** @type {number[]} */ at, /** @type {number[]} */ d, /** @type {number} */ h) {
  const rec = WIDOW_RECORDS.mark, right = unitOf(cross([0, 1, 0], d)), up = unitOf(cross(d, right)), o = add(at, scale(d, 0.03));
  const p = (/** @type {number} */ x, /** @type {number} */ y) => add(o, add(scale(right, x), scale(up, y)));
  const w = h * 0.36, n = h * 0.06;
  kit.quad(rec, p(-w, h / 2), p(w, h / 2), p(n, 0), p(-n, 0), d, true);
  kit.quad(rec, p(-n, 0), p(n, 0), p(w, -h / 2), p(-w, -h / 2), d, true);
}

/**
 * Her body: a low carapace under her waist with a seat her torso grows out of, fangs and four red eyes at its front,
 * a narrow waist, and an egg of an abdomen behind, spined along its back and marked with a red hourglass.
 */
export function widowBodyModel() {
  const kit = createMeshKit(), rec = WIDOW_RECORDS.body, { thorax, abdomen, waist } = WIDOW_BODY;
  ellipsoid(kit, rec, [...thorax.c], [0.7, 0.42, thorax.r], { rings: 8, segs: 16, flatK: 0.7 });
  // the seat: where her woman's half rises out of the carapace
  kit.lathe(rec, [[0, 1.4], [0.32, 1.45], [0.3, 1.62], [0.22, 1.8], [0.17, waist[1] + 0.02], [0, waist[1] + 0.04]], 10, { centre: [waist[0], 0, waist[2]] });
  // the waist
  ellipsoid(kit, rec, [0, 1.36, (thorax.c[2] - thorax.r + abdomen.c[2] + abdomen.r) / 2], [0.2, 0.18, 0.24], { rings: 5, segs: 8 });
  const AR = [0.92, 0.84, abdomen.r];
  ellipsoid(kit, rec, [...abdomen.c], AR, { rings: 10, segs: 18, rearK: 1.0, bump: 0.025, seed: 7 });
  // spines along the back of her abdomen, behind the crystals
  [[0, 0.62, -0.78], [0, 0.32, -0.95], [0.3, 0.5, -0.81], [-0.3, 0.5, -0.81]].forEach((d, k) => {
    const u = unitOf(d), at = onEllipsoid([...abdomen.c], AR, u);
    spike(kit, rec, add(at, scale(u, -0.05)), 0.32 - 0.05 * k, 0.07, k);
  });
  // her red hourglass, on the rear slope of the abdomen
  const back = unitOf([0, 0.05, -1]);
  hourglass(kit, onEllipsoid([...abdomen.c], AR, back), back, 0.55);
  // fangs: a thick base and a curved tip each side, under the carapace's front
  const front = thorax.c[2] + thorax.r;
  for (const s of [1, -1]) {
    kit.extrude(rec, [[-0.09, -0.09], [0.09, -0.09], [0.08, 0.09], [-0.08, 0.09]], [0.14 * s, 1.12, front - 0.12], [0.13 * s, 0.94, front + 0.06]);
    kit.extrude(rec, [[-0.06, -0.06], [0.06, -0.06], [0.03, 0.06], [-0.03, 0.06]], [0.13 * s, 0.94, front + 0.06], [0.05 * s, 0.8, front - 0.02]);
  }
  // four red eyes on the carapace's brow
  for (const [x, y, z, r] of [[0.11, 1.5, front - 0.1, 0.075], [-0.11, 1.5, front - 0.1, 0.075], [0.26, 1.47, front - 0.17, 0.06], [-0.26, 1.47, front - 0.17, 0.06]]) {
    ellipsoid(kit, WIDOW_RECORDS.mark, [x, y, z], [r, r, r], { rings: 3, segs: 6 });
  }
  return kit.pack(MINE_ART_ARCHIVE);
}

/** One leg segment, tapered, from y 0 (its root) to y 1 (its tip): drawn twice a leg by widowSegMatrix. */
export function widowLegModel() {
  const kit = createMeshKit();
  // a knob at the joint, a long taper to a hooked point
  kit.lathe(WIDOW_RECORDS.legs, [[0, -0.02], [0.12, -0.01], [0.17, 0.05], [0.13, 0.12], [0.115, 0.4], [0.09, 0.75], [0.05, 0.95], [0, 1]], 8);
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
  // her knees crusted with iron: a big jagged nugget and smaller ones clinging round it
  if (kind === 'leg') {
    nugget(kit, rec, [0, 0.02, 0], 0.2, 11 + partId);
    [[0.17, -0.04, 0.06, 0.12], [-0.15, 0.06, -0.05, 0.13], [0.04, 0.14, -0.13, 0.1], [-0.05, -0.1, 0.15, 0.11], [0.12, 0.1, 0.12, 0.08]]
      .forEach(([x, y, z, r], k) => nugget(kit, rec, [x, y, z], r, 20 + 7 * partId + k));
  }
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

/**
 * A 32 px tiling picture in `rgb`: smooth mottling `amp` deep over `cell` px, a fine grain `grain` deep, and soft dark
 * bands every `band` rows (0: none), as chitin or crusted ore.
 */
function picture(/** @type {number[]} */ rgb, { band = 0, seed = 1, cell = 8, amp = 12, grain = 2 } = {}) {
  const side = 32, colors = new Uint8Array(side * side * 4), m = side / cell;
  const at = (/** @type {number} */ gx, /** @type {number} */ gy) => hash3(((gx % m) + m) % m, ((gy % m) + m) % m, seed) * 2 - 1;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(0, 1, fx - x0), ty = smooth(0, 1, fy - y0);
    const v = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
    const b = band ? -14 * Math.pow(0.5 + 0.5 * Math.cos((y / band) * TAU), 6) : 0;
    const n = v * amp + (hash3(x, y, seed + 99) * 2 - 1) * grain + b, i = (y * side + x) * 4;
    for (let c = 0; c < 3; c++) colors[i + c] = Math.max(0, Math.min(255, Math.round(rgb[c] + n)));
    colors[i + 3] = 255;
  }
  return { width: side, height: side, colors };
}
// crusted ore: rougher than chitin, so it reads as rock; `base` sets how bright its ore comes up under the tint
const crust = (/** @type {number} */ seed, base = 170) => picture([base, base, base], { seed, cell: 4, amp: 34, grain: 10 });
// her iron knees are dark, rough iron (a pale tint and the ore's glow would read as snow)
const partCrust = (/** @type {number} */ id) => crust(id + 3, PART_KIND[id] === 'leg' ? 95 : 170);

/** Her pictures by record: chitin for the body and legs, ore-tinted crust for each part. */
export function widowPictures() {
  /** @type {Record<number, { width: number, height: number, colors: Uint8Array }>} */
  const out = {
    [WIDOW_RECORDS.body]: picture([44, 32, 52], { seed: 1 }),
    [WIDOW_RECORDS.legs]: picture([34, 26, 40], { seed: 2, band: 8 }),
    [WIDOW_RECORDS.mark]: picture([196, 24, 28], { seed: 5, amp: 10 }),
  };
  WIDOW_RECORDS.parts.forEach((rec, id) => { out[rec] = tintPicture(partCrust(id), [...MINE_ORE_TINT[PART_ORE[PART_KIND[id]]]]).picture; });
  return out;
}

/** Her parts' glow by record (their ore shines in the dark, as a vein's does). */
export function widowPartGlows() {
  /** @type {Record<number, { width: number, height: number, colors: Uint8Array }>} */
  const out = {};
  WIDOW_RECORDS.parts.forEach((rec, id) => { out[rec] = tintPicture(partCrust(id), [...MINE_ORE_TINT[PART_ORE[PART_KIND[id]]]]).glow; });
  // her eyes and hourglass glow a dim red, so the dark shows where she is
  out[WIDOW_RECORDS.mark] = picture([120, 10, 12], { seed: 6, amp: 6 });
  return out;
}
