// @ts-check
// THE CAUSEWAY: the made level's own models, with the pictures they wear (painted in code, as the other Legend arenas'
// are). The causeway and its round platform, the marsh, the reed banks and the circle's first stakes are one model,
// walked on; the sky, the barrier on the northern horizon, the null circle's ring, the Mageslayers' banners, their camp
// and the way out are drawn only; the stakes driven in the dark and the wrong sky are movers stood by
// systems/legend/veylHost.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  VEYL_CENTRE, CAUSE_HALF, CAUSE_NORTH_Z, CAUSE_SOUTH_Z, PLATFORM_R, CIRCLE_R, MARSH_Y, MARSH_HALF, STAKES, STAKES_FIRST,
  VEYL_EXIT_AT, VEYL_EXIT,
} from '../../systems/legend/veylLaw.js';

export const VEYL_ART = 38770;
export const VEYL_PIC = Object.freeze({
  stone: 0, marsh: 1, reed: 2, iron: 3, bronze: 4, sky: 5, barrier: 6, ring: 7, banner: 8, wrong: 9, wood: 10, canvas: 11,
  mud: 12, door: 13, mist: 14,
});
const SIDE = 64;
export const SKY_R = 80;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function veylPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Wet flagstones: grey-green slabs, dark joints with moss in them.
  const stone = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 16), jx = (x + (row % 2) * 10) % 21, joint = y % 16 < 1 || jx < 1;
    if (joint) return [34 + hash(x, y) * 10, 46 + hash(x, y) * 12, 32];
    const v = 78 + hash(((x + (row % 2) * 10) / 21) | 0, row) * 22 + hash(x, y) * 10;
    return [v * 0.92, v * 0.98, v * 0.94];
  };
  // The marsh: black water with a slow green sheen and pale reflections.
  const marsh = (/** @type {number} */ x, /** @type {number} */ y) => {
    const s = Math.sin(x * 0.17 + Math.sin(y * 0.11) * 2.5) * 0.5 + 0.5, glint = hash(x, y >> 1) > 0.985 ? 60 : 0;
    return [10 + s * 10 + glint, 22 + s * 20 + glint, 20 + s * 14 + glint];
  };
  // Reeds: tall stems, olive and straw, darker at the foot.
  const reed = (/** @type {number} */ x, /** @type {number} */ y) => {
    const stem = (x * 7 + ((x * 13) % 5)) % 6 < 2, k = y / 63;
    if (!stem) return [18 + k * 10, 24 + k * 12, 16];
    const v = 70 + hash(x, 0) * 50 - k * 30;
    return [v * 0.9, v, v * 0.5];
  };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 40 + hash(x, y) * 18 + (x % 16 < 2 ? 20 : 0); return [v * 0.95, v * 0.92, v * 0.9]; };
  const bronze = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 120 + Math.sin(y * 0.4) * 30 + hash(x, y) * 20; return [v, v * 0.7, v * 0.36]; };
  // The sky: a low grey overcast at dusk, a band of last light under it.
  const sky = (/** @type {number} */ x, /** @type {number} */ y) => {
    const k = y / 63, cloud = Math.sin(x * 0.2 + Math.sin(y * 0.3) * 2) * 8 + hash(x >> 2, y >> 2) * 10;
    return [40 + k * 34 + cloud, 42 + k * 30 + cloud, 52 + k * 22 + cloud];
  };
  // The barrier: a standing veil, faint violet with slow gold threads running up it.
  const barrier = (/** @type {number} */ x, /** @type {number} */ y) => {
    const w = Math.sin(x * 0.1 + Math.sin(y * 0.09) * 2) * 0.5 + 0.5, k = y / 63, thread = Math.abs(Math.sin(x * 0.19 + y * 0.03)) > 0.985 ? 1 : 0;
    const fade = 0.55 + 0.45 * k;
    return [(70 + w * 50 + thread * 90) * fade, (44 + w * 20 + thread * 100) * fade, (112 + w * 50 + thread * 30) * fade];
  };
  // The null circle: a ring of ash and salt worked into the stones, cut with tally marks.
  const ring = (/** @type {number} */ x, /** @type {number} */ y) => {
    const tally = x % 8 < 2 && y > 18 && y < 46, v = 168 + hash(x, y) * 40 - (tally ? 110 : 0);
    return [v, v * 0.97, v * 0.92];
  };
  // The Mageslayers' banner: black, a broken staff in white across it, a red border.
  const banner = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 3 || x > 60 || y < 3) return [120, 20, 16];
    const dx = x - 31.5, dy = y - 31.5, along = (dx + dy) / Math.SQRT2, off = Math.abs(dx - dy) / Math.SQRT2;
    const staff = off < 3.2 && Math.abs(along) < 24 && Math.abs(along) > 3;
    if (staff) return [214, 210, 196];
    return [18 + hash(x, y) * 8, 18 + hash(x, y) * 8, 20 + hash(x, y) * 8];
  };
  // The wrong sky: a dark that is not night, faintly bruised.
  const wrong = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 6 + hash(x, y) * 6 + Math.sin(x * 0.1 + y * 0.07) * 3; return [v * 1.4, v * 0.8, v * 1.6]; };
  const wood = (/** @type {number} */ x, /** @type {number} */ y) => { const g = Math.sin(x * 0.9 + Math.sin(y * 0.08) * 2) * 10; const v = 64 + g + hash(x, y) * 8; return [v, v * 0.76, v * 0.56]; };
  const canvas = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 74 + hash(x >> 1, y >> 1) * 14 + ((x + y) % 7 < 1 ? -14 : 0); return [v, v * 0.94, v * 0.8]; };
  const mud = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 40 + hash(x, y) * 16 + Math.sin(x * 0.3) * 4; return [v, v * 0.86, v * 0.6]; };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => { const v = (hash(x >> 2, y) - 0.5) * 6; return [10 + v, 12 + v, 12 + v]; };
  const mist = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 120 + Math.sin(x * 0.15 + y * 0.05) * 20 + hash(x, y) * 10; return [v * 0.86, v * 0.92, v * 0.9]; };
  return {
    [VEYL_PIC.stone]: make(stone), [VEYL_PIC.marsh]: make(marsh), [VEYL_PIC.reed]: make(reed), [VEYL_PIC.iron]: make(iron),
    [VEYL_PIC.bronze]: make(bronze), [VEYL_PIC.sky]: make(sky), [VEYL_PIC.barrier]: make(barrier), [VEYL_PIC.ring]: make(ring),
    [VEYL_PIC.banner]: make(banner), [VEYL_PIC.wrong]: make(wrong), [VEYL_PIC.wood]: make(wood), [VEYL_PIC.canvas]: make(canvas),
    [VEYL_PIC.mud]: make(mud), [VEYL_PIC.door]: make(door), [VEYL_PIC.mist]: make(mist),
  };
}

const [CX, , CZ] = VEYL_CENTRE;
const KERB = 0.25;

/** One stake with its bell, its foot at the origin. */
function stakeInto(/** @type {any} */ kit, /** @type {number[]} */ at, h = 1.7) {
  const [x, , z] = at;
  kit.sweep(VEYL_PIC.iron, [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], [[x, -0.4, z], [x, h, z]], { uvScale: 1 });
  kit.box(VEYL_PIC.iron, [x - 0.2, h - 0.08, z - 0.03], [x + 0.2, h - 0.02, z + 0.03], { uvScale: 1 });
  kit.lathe(VEYL_PIC.bronze, [[0.001, h - 0.1], [0.06, h - 0.14], [0.11, h - 0.3], [0.14, h - 0.38]], 10, { centre: [x + 0.16, 0, z], uvScale: 1 });
}

/** The walked-on causeway, platform and marsh, with `tris` for the collider. */
export function buildVeylCauseway() {
  const kit = createMeshKit();
  const floor = (/** @type {number} */ pic, /** @type {number} */ x0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ z1, y = 0, s = 4) => kit.quad(pic, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], true, [[x0 / s, z0 / s], [x1 / s, z0 / s], [x1 / s, z1 / s], [x0 / s, z1 / s]]);
  // The marsh bed, shallow enough to wade.
  floor(VEYL_PIC.marsh, CX - MARSH_HALF, CAUSE_SOUTH_Z + 4, CX + MARSH_HALF, CAUSE_NORTH_Z - 6, MARSH_Y, 6);
  // The causeway: flagstones on a low kerb, north and south of the platform.
  for (const [z0, z1] of [[CAUSE_SOUTH_Z, CZ + PLATFORM_R - 1], [CZ - PLATFORM_R + 1, CAUSE_NORTH_Z]]) {
    floor(VEYL_PIC.stone, CX - CAUSE_HALF, z0, CX + CAUSE_HALF, z1);
    for (const sx of [-1, 1]) {
      const x = CX + sx * CAUSE_HALF;
      kit.quad(VEYL_PIC.mud, [x, MARSH_Y, z1], [x, MARSH_Y, z0], [x, 0, z0], [x, 0, z1], [sx, 0, 0], true);
      kit.box(VEYL_PIC.stone, sx < 0 ? [x, 0, Math.min(z0, z1)] : [x - 0.3, 0, Math.min(z0, z1)], sx < 0 ? [x + 0.3, KERB, Math.max(z0, z1)] : [x, KERB, Math.max(z0, z1)], { uvScale: 0.4 });
    }
  }
  // The platform: a round of flagstones, its edge dropping to the water.
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
    const uv = (/** @type {number[]} */ p) => [p[0] / 4, p[2] / 4];
    const c = [CX, 0, CZ], p0 = P(a0, PLATFORM_R), p1 = P(a1, PLATFORM_R);
    kit.tri(VEYL_PIC.stone, c, p1, p0, [0, 1, 0], true, uv(c), uv(p1), uv(p0));
    const am = (a0 + a1) / 2;
    kit.quad(VEYL_PIC.mud, P(a0, PLATFORM_R, MARSH_Y), P(a1, PLATFORM_R, MARSH_Y), p1, p0, [Math.cos(am), 0, Math.sin(am)], true);
  }
  // The circle's first stakes, each with its bell.
  for (let i = 0; i < STAKES_FIRST; i++) stakeInto(kit, /** @type {number[]} */ ([...STAKES[i]]));
  // Reed banks round the marsh's edge, thick enough to stop at.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, R = MARSH_HALF - 1.5 + hash(i, 7) * 2, x = CX + Math.cos(a) * R * 0.95, z = CZ + Math.sin(a) * R * 1.35;
    if (Math.abs(x - CX) < CAUSE_HALF + 2) continue;
    kit.box(VEYL_PIC.reed, [x - 1.6, MARSH_Y, z - 1.6], [x + 1.6, 2.4 + hash(i, 9), z + 1.6], { uvScale: 0.3 });
  }
  // The ends: a barricade of stakes across the causeway to the north, the bank behind the way out to the south.
  kit.box(VEYL_PIC.iron, [CX - 9, MARSH_Y, CAUSE_NORTH_Z - 0.6], [CX + 9, 2.2, CAUSE_NORTH_Z - 0.3], { uvScale: 0.5 });
  for (let i = 0; i < 18; i++) {
    const x = CX - 8.5 + i;
    kit.sweep(VEYL_PIC.iron, [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], [[x, MARSH_Y, CAUSE_NORTH_Z - 0.2], [x + 0.25, 2.8, CAUSE_NORTH_Z + 0.4]], { uvScale: 1 });
  }
  kit.box(VEYL_PIC.mud, [CX - 9, MARSH_Y, CAUSE_SOUTH_Z + 0.1], [CX + 9, 3.4, CAUSE_SOUTH_Z + 1]);
  const drawn = kit.pack(VEYL_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the sky and its hills, the barrier, the circle's ring, the banners, the camp and the way out. */
export function buildVeylDressing() {
  const kit = createMeshKit();
  kit.lathe(VEYL_PIC.sky, [[0.001, SKY_R * 0.7], [SKY_R * 0.6, SKY_R * 0.5], [SKY_R * 0.92, SKY_R * 0.18], [SKY_R, -3]], 48, { centre: [CX, 0, CZ], uvScale: 0.08 });
  // Far marsh and low hills round the horizon, dark against the sky.
  for (let i = 0; i < 40; i++) {
    const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2, R = SKY_R * 0.82, h0 = 2 + hash(i, 3) * 6, h1 = 2 + hash(i + 1, 3) * 6;
    const p = (/** @type {number} */ a, /** @type {number} */ y) => [CX + Math.cos(a) * R, y, CZ + Math.sin(a) * R], am = (a0 + a1) / 2;
    kit.quad(VEYL_PIC.mud, p(a0, -1), p(a1, -1), p(a1, h1), p(a0, h0), [-Math.cos(am), 0, -Math.sin(am)], true);
  }
  // The barrier: a standing veil across the northern horizon, where the causeway is going.
  for (let i = 0; i < 14; i++) {
    const span = 1.1, a0 = -Math.PI / 2 - span / 2 + (i / 14) * span, a1 = -Math.PI / 2 - span / 2 + ((i + 1) / 14) * span, R = SKY_R * 0.9;
    const p = (/** @type {number} */ a, /** @type {number} */ y) => [CX + Math.cos(a) * R, y, CZ + Math.sin(a) * R], am = (a0 + a1) / 2;
    kit.quad(VEYL_PIC.barrier, p(a0, 1), p(a1, 1), p(a1, 22), p(a0, 22), [-Math.cos(am), 0, -Math.sin(am)], true, [[i / 4, 1], [(i + 1) / 4, 1], [(i + 1) / 4, 0], [i / 4, 0]]);
  }
  // The null circle's ring, just over the stones.
  const n = 48, rIn = CIRCLE_R - 0.25, rOut = CIRCLE_R + 0.2;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, P = (/** @type {number} */ a, /** @type {number} */ r) => [CX + Math.cos(a) * r, 0.015, CZ + Math.sin(a) * r];
    kit.quad(VEYL_PIC.ring, P(a0, rOut), P(a1, rOut), P(a1, rIn), P(a0, rIn), [0, 1, 0], true, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // The Mageslayers' banners at the platform's north side, either side of the causeway.
  for (const sx of [-1, 1]) {
    const x = CX + sx * (CAUSE_HALF + 0.6), z = CZ - PLATFORM_R + 1.6;
    kit.box(VEYL_PIC.wood, [x - 0.07, 0, z - 0.07], [x + 0.07, 4.2, z + 0.07], { uvScale: 1 });
    kit.box(VEYL_PIC.wood, [x - 0.8, 3.9, z - 0.05], [x + 0.8, 4, z + 0.05], { uvScale: 1 });
    for (const d of [1, -1]) kit.quad(VEYL_PIC.banner, [x - 0.75, 1.6, z], [x + 0.75, 1.6, z], [x + 0.75, 3.9, z], [x - 0.75, 3.9, z], [0, 0, d], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  // Their camp in the shallows south of the platform: two low tents, closed at both ends.
  for (const sx of [-1, 1]) {
    const x = CX + sx * (CAUSE_HALF + 4.5), z = CZ + PLATFORM_R + 7, hw = 1, hl = 1.3, top = 1.5;
    const a = [x - hw, MARSH_Y, z - hl], b = [x + hw, MARSH_Y, z - hl], c = [x + hw, MARSH_Y, z + hl], d = [x - hw, MARSH_Y, z + hl];
    const top0 = [x, top, z - hl], top1 = [x, top, z + hl];
    kit.quad(VEYL_PIC.canvas, a, d, top1, top0, [-1, 0.6, 0], true);
    kit.quad(VEYL_PIC.canvas, c, b, top0, top1, [1, 0.6, 0], true);
    kit.tri(VEYL_PIC.canvas, b, a, top0, [0, 0, -1], true);
    kit.tri(VEYL_PIC.door, d, c, top1, [0, 0, 1], true);
  }
  // Low mist lying on the water.
  for (let i = 0; i < 14; i++) {
    const x = CX + (hash(i, 1) - 0.5) * 2 * (MARSH_HALF - 4), z = CZ + (hash(i, 2) - 0.5) * 2 * (MARSH_HALF + 2);
    if (Math.abs(x - CX) < CAUSE_HALF + 1.5) continue;
    for (const d of [1, -1]) kit.quad(VEYL_PIC.mist, [x - 4, MARSH_Y + 0.05, z], [x + 4, MARSH_Y + 0.05, z], [x + 4, MARSH_Y + 0.6, z], [x - 4, MARSH_Y + 0.6, z], [0, 0, d], true);
  }
  const [ex, , ez] = VEYL_EXIT_AT, hw = VEYL_EXIT.w / 2;
  kit.quad(VEYL_PIC.door, [ex - hw, 0, ez - 0.02], [ex + hw, 0, ez - 0.02], [ex + hw, VEYL_EXIT.h, ez - 0.02], [ex - hw, VEYL_EXIT.h, ez - 0.02], [0, 0, -1], true);
  kit.box(VEYL_PIC.wood, [ex - hw - 0.2, 0, ez - 0.2], [ex - hw, VEYL_EXIT.h + 0.2, ez], { uvScale: 1 });
  kit.box(VEYL_PIC.wood, [ex + hw, 0, ez - 0.2], [ex + hw + 0.2, VEYL_EXIT.h + 0.2, ez], { uvScale: 1 });
  kit.box(VEYL_PIC.wood, [ex - hw - 0.2, VEYL_EXIT.h, ez - 0.2], [ex + hw + 0.2, VEYL_EXIT.h + 0.2, ez], { uvScale: 1 });
  return kit.pack(VEYL_ART);
}

/** A stake driven in the dark: its foot at the origin. */
export function buildVeylStake() {
  const kit = createMeshKit();
  stakeInto(kit, [0, 0, 0]);
  return kit.pack(VEYL_ART);
}

/** The wrong sky: a dome inside the sky, drawn only while the dark lasts. */
export function buildWrongSky() {
  const kit = createMeshKit(), R = SKY_R * 0.66;
  kit.lathe(VEYL_PIC.wrong, [[0.001, R * 0.7], [R * 0.6, R * 0.5], [R * 0.92, R * 0.18], [R, -3]], 32, { centre: [0, 0, 0], uvScale: 0.1 });
  return kit.pack(VEYL_ART);
}

/** A translation, uniform scale `k` and turn `yaw` about up into m. */
export function placeInto(/** @type {Float32Array|number[]} */ m, /** @type {readonly number[]} */ p, k = 1, yaw = 0, ky = k) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  m[0] = c * k; m[1] = 0; m[2] = -s * k; m[3] = 0;
  m[4] = 0; m[5] = ky; m[6] = 0; m[7] = 0;
  m[8] = s * k; m[9] = 0; m[10] = c * k; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}
