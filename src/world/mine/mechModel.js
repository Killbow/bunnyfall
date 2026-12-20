// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE MECH'S MODEL (docs/archive/superpowers/specs/2026-12-04-mech-companion-
// design.md, "Looks") - a four-legged walker with a gun turret, of meshKit pieces as Vaskarra's body is. Local space:
// its feet on the floor at y 0, facing +z, its left +x, unscaled (mechLooks' scale is the drawer's). The body is one
// model a step (net/mine/mineMech.js mechLooks: barrels, plates, trim, heart, crest); each leg is two draws of one
// tapered segment placed hip to knee and knee to foot (widowSegMatrix). Its pictures go to whichever renderer draws it.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { MINE_ART_ARCHIVE, MINE_ORE_TINT, tintPicture } from './mineArt.js';
import { mechLooks } from '../../net/mine/mineMech.js';

// After Vaskarra's 330-336 (widowModel.js); tools/mineArtRecords.test.mjs keeps the archive's records apart.
export const MECH_RECORDS = Object.freeze({ frame: 340, leg: 341, barrel: 342, iron: 343, silver: 344, trim: 345, heart: 346, crest: 347 });
const TAU = Math.PI * 2;
// the body box, its hips and its feet at rest
const BODY = Object.freeze({ lo: Object.freeze([-0.42, 0.72, -0.5]), hi: Object.freeze([0.42, 1.12, 0.5]) });
const HIP = Object.freeze({ x: 0.36, y: 0.82, z: 0.36 });
const FOOT = Object.freeze({ x: 0.78, z: 0.62 });
const TURRET = Object.freeze({ y: 1.12, h: 0.3, r: 0.3, z: 0.05 });
const BARREL = Object.freeze({ y: 1.3, from: 0.2, to: 1.0, r: 0.055 });
const STRIDE = 0.18, LIFT = 0.12;

const octagon = (/** @type {number} */ r) => Array.from({ length: 8 }, (_, k) => [r * Math.cos((k / 8) * TAU), r * Math.sin((k / 8) * TAU)]);
const barrelXs = (/** @type {number} */ n) => (n === 3 ? [-0.13, 0, 0.13] : n === 2 ? [-0.08, 0.08] : [0]);

/** The mech's body at step `step`: frame, turret and barrels; plates from 2, trim from 6, its heart from 7, a crest at 8. */
export function mechBodyModel(/** @type {number} */ step) {
  const kit = createMeshKit(), look = mechLooks(step), R = MECH_RECORDS;
  kit.box(R.frame, [...BODY.lo], [...BODY.hi]);
  for (const sx of [1, -1]) for (const sz of [1, -1]) kit.box(R.frame, [sx * HIP.x - 0.08, HIP.y - 0.08, sz * HIP.z - 0.08], [sx * HIP.x + 0.08, HIP.y + 0.08, sz * HIP.z + 0.08]);
  kit.lathe(R.frame, [[0, 0], [TURRET.r, 0], [TURRET.r * 0.85, TURRET.h], [0, TURRET.h]], 10, { centre: [0, TURRET.y, TURRET.z] });
  for (const x of barrelXs(look.barrels)) kit.extrude(R.barrel, octagon(BARREL.r), [x, BARREL.y, BARREL.from], [x, BARREL.y, BARREL.to]);
  if (look.plates) {
    const rec = look.plates === 'metal:silver' ? R.silver : R.iron, [x0, y0, z0] = BODY.lo, [x1, y1, z1] = BODY.hi;
    kit.box(rec, [x1, y0 + 0.04, z0 + 0.06], [x1 + 0.06, y1 - 0.04, z1 - 0.06]);
    kit.box(rec, [x0 - 0.06, y0 + 0.04, z0 + 0.06], [x0, y1 - 0.04, z1 - 0.06]);
    kit.box(rec, [x0 + 0.06, y0 + 0.06, z1], [x1 - 0.06, y1 - 0.06, z1 + 0.05]);
    if (look.trim) for (const sx of [1, -1]) kit.box(R.trim, [sx > 0 ? x1 + 0.06 : x0 - 0.09, y1 - 0.07, z0 + 0.02], [sx > 0 ? x1 + 0.09 : x0 - 0.06, y1 - 0.02, z1 - 0.02]);
  }
  if (look.heart) {
    const c = [0, 0.92, BODY.hi[2] + 0.1], r = 0.13, top = [c[0], c[1] + r, c[2]], bot = [c[0], c[1] - r, c[2]];
    const eq = Array.from({ length: 6 }, (_, k) => [c[0] + r * Math.cos((k / 6) * TAU), c[1], c[2] + 0.6 * r * Math.sin((k / 6) * TAU)]);
    for (let k = 0; k < 6; k++) { kit.tri(R.heart, eq[k], eq[(k + 1) % 6], top, c, false); kit.tri(R.heart, eq[k], eq[(k + 1) % 6], bot, c, false); }
  }
  if (look.crest) {
    const top = TURRET.y + TURRET.h;
    kit.extrude(R.crest, [[-0.03, 0], [0.03, 0], [0.03, 0.18], [-0.03, 0.32]], [0, top, TURRET.z - 0.25], [0, top, TURRET.z + 0.2]);
    for (const x of barrelXs(look.barrels)) kit.extrude(R.crest, octagon(BARREL.r + 0.02), [x, BARREL.y, BARREL.to - 0.12], [x, BARREL.y, BARREL.to - 0.04]);
  }
  return kit.pack(MINE_ART_ARCHIVE);
}

/** One leg segment, tapered, from y 0 (its root) to y 1 (its tip): drawn twice a leg. */
export function mechLegModel() {
  const kit = createMeshKit();
  kit.lathe(MECH_RECORDS.leg, [[0, 0], [0.08, 0], [0.075, 0.5], [0.05, 1], [0, 1]], 6);
  return kit.pack(MINE_ART_ARCHIVE);
}

/**
 * Its four legs `t` seconds into a walk at `speed` m/s (still at 0): `[hip, knee, foot]` each, local space. Diagonal
 * pairs step together; a stepping foot lifts.
 * @returns {Array<[number[], number[], number[]]>}
 */
export function mechLegs(/** @type {number} */ t, /** @type {number} */ speed) {
  const out = /** @type {Array<[number[], number[], number[]]>} */ ([]);
  const moving = speed > 0.05, phase = moving ? t * (1.5 + 0.6 * Math.min(speed, 5)) * TAU : 0;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const group = sx * sz > 0 ? 0 : Math.PI, s = moving ? Math.sin(phase + group) : 0, lift = moving ? LIFT * Math.max(0, Math.cos(phase + group)) : 0;
    const hip = [sx * HIP.x, HIP.y, sz * HIP.z], foot = [sx * FOOT.x, lift, sz * FOOT.z + STRIDE * s];
    const knee = [(hip[0] + foot[0]) / 2 + sx * 0.14, (hip[1] + foot[1]) / 2 + 0.28, (hip[2] + foot[2]) / 2];
    out.push([hip, knee, foot]);
  }
  return out;
}

/** A speckled 16 px picture in `rgb`, banded every `band` rows (0: none). */
function picture(/** @type {number[]} */ rgb, band = 0, seed = 1) {
  const side = 16, colors = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const n = ((x * 5 + y * 11 + seed * 7) % 9) * 4 - 16 + (band && y % band === 0 ? -24 : 0), i = (y * side + x) * 4;
    for (let c = 0; c < 3; c++) colors[i + c] = Math.max(0, Math.min(255, rgb[c] + n));
    colors[i + 3] = 255;
  }
  return { width: side, height: side, colors };
}
const tinted = (/** @type {string} */ ore, /** @type {number} */ seed) => tintPicture(picture([170, 170, 170], 4, seed), [...MINE_ORE_TINT[/** @type {keyof typeof MINE_ORE_TINT} */ (ore)]]);

/** Its pictures by record: dark iron for the frame and legs, the metal paid with for plates, trim, heart and crest. */
export function mechPictures() {
  const R = MECH_RECORDS;
  return {
    [R.frame]: picture([88, 90, 96], 4, 1), [R.leg]: picture([70, 72, 78], 3, 2), [R.barrel]: picture([46, 46, 52], 2, 3),
    [R.iron]: tinted('metal:iron', 4).picture, [R.silver]: tinted('metal:silver', 5).picture, [R.trim]: tinted('ore:ebony', 6).picture,
    [R.heart]: tinted('ore:adamantium', 7).picture, [R.crest]: tinted('ore:orichalcum', 8).picture,
  };
}

/** Its glow by record: the heart shines. */
export function mechGlows() {
  return { [MECH_RECORDS.heart]: tinted('ore:adamantium', 7).glow };
}
