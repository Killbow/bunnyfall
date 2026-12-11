// @ts-check
// INSIDE THE VEIL: the made level's own models, with the pictures they wear (painted in code, as the other Legend
// arenas' are). The floor of the old city, its broken rim and the six thread anchors are one model, walked on; the
// haze, the towers standing close round it, Ysmay's ring of light and Nyx's door are drawn only; the barrier's orbs,
// the threads, the stones raised as cover and the towers that rise and fall are movers stood by
// systems/legend/ysmayHost.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { YSMAY_CENTRE, ARENA_R, RING_R, ANCHORS, ANCHOR_H, COVER_HALF_W, YSMAY_EXIT_AT, YSMAY_EXIT } from '../../systems/legend/ysmayLaw.js';

export const YSMAY_ART = 38780;
export const YSMAY_PIC = Object.freeze({ floor: 0, stone: 1, haze: 2, light: 3, thread: 4, dim: 5, orb: 6, anchor: 7, rubble: 8, door: 9, gold: 10 });
const SIDE = 64;
export const SKY_R = 60;
export const RIM_R = ARENA_R + 1.5;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function ysmayPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // The old city's floor: pale flags with faint violet in the joints, kept dim so the warnings drawn on it stand out.
  const floor = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 16), jx = (x + (row % 2) * 8) % 16, joint = y % 16 < 1 || jx < 1;
    if (joint) return [104 + hash(x, y) * 20, 78, 138 + hash(x, y) * 20];
    const v = 92 + hash(((x + (row % 2) * 8) / 16) | 0, row) * 26 + hash(x, y) * 10;
    return [v * 0.95, v * 0.92, v * 1.04];
  };
  const stone = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 10), joint = y % 10 < 1 || (x + row * 9) % 18 < 1, v = 104 + hash((x + row * 9) / 18 | 0, row) * 26 + hash(x, y) * 8;
    return joint ? [60, 54, 72] : [v * 0.94, v * 0.92, v];
  };
  // The haze: violet, thicker at the foot, with slow pale streaks.
  const haze = (/** @type {number} */ x, /** @type {number} */ y) => {
    const k = y / 63, s = Math.sin(x * 0.12 + Math.sin(y * 0.2) * 2) * 0.5 + 0.5;
    return [70 + k * 60 + s * 20, 40 + k * 30 + s * 10, 100 + k * 70 + s * 24];
  };
  const light = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - Math.abs(y - 31.5) / 32; return [200 + 55 * k, 170 + 70 * k, 255]; };
  const thread = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - Math.abs(x - 31.5) / 32; return [255, 225 + 30 * k, 170 + 85 * k * k]; };
  const dim = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - Math.abs(x - 31.5) / 32; return [120 + 60 * k, 70 + 40 * k, 190 + 50 * k]; };
  const orb = (/** @type {number} */ x, /** @type {number} */ y) => { const r = Math.hypot(x - 31.5, y - 31.5) / 32; return [255 - r * 60, 200 - r * 150, 255]; };
  const anchor = (/** @type {number} */ x, /** @type {number} */ y) => {
    const rune = (Math.abs(x - 31.5) < 2 && y > 10 && y < 54) || (Math.abs(y - 24) < 2 && Math.abs(x - 31.5) < 10);
    if (rune) return [210, 140, 255];
    const v = 40 + hash(x, y) * 14; return [v, v * 0.9, v * 1.2];
  };
  const rubble = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 70 + hash(x >> 2, y >> 2) * 40 + hash(x, y) * 10; return [v * 0.92, v * 0.88, v]; };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 3 || x > 60 || y < 3) return [255, 206, 120];
    const v = (hash(x >> 2, y) - 0.5) * 6; return [18 + v, 10 + v, 30 + v];
  };
  const gold = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - Math.abs(y - 31.5) / 32; return [255, 200 + 40 * k, 90 + 80 * k]; };
  return {
    [YSMAY_PIC.floor]: make(floor), [YSMAY_PIC.stone]: make(stone), [YSMAY_PIC.haze]: make(haze), [YSMAY_PIC.light]: make(light),
    [YSMAY_PIC.thread]: make(thread), [YSMAY_PIC.dim]: make(dim), [YSMAY_PIC.orb]: make(orb), [YSMAY_PIC.anchor]: make(anchor),
    [YSMAY_PIC.rubble]: make(rubble), [YSMAY_PIC.door]: make(door), [YSMAY_PIC.gold]: make(gold),
  };
}

const [CX, , CZ] = YSMAY_CENTRE;

/** A tower of the old city: stacked courses with a broken top, its foot at `at`. */
function tower(/** @type {any} */ kit, /** @type {number[]} */ at, /** @type {number} */ h, /** @type {number} */ w, /** @type {number} */ seed) {
  const [x, y, z] = at;
  kit.box(YSMAY_PIC.stone, [x - w, y, z - w], [x + w, y + h, z + w], { uvScale: 0.25 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed, bx = x + Math.cos(a) * w * 0.55, bz = z + Math.sin(a) * w * 0.55, bh = 0.6 + hash(seed * 10 | 0, i) * 2.2;
    kit.box(YSMAY_PIC.stone, [bx - w * 0.4, y + h, bz - w * 0.4], [bx + w * 0.4, y + h + bh, bz + w * 0.4], { uvScale: 0.25 });
  }
}

/** The walked-on floor, its rim and the anchors, with `tris` for the collider. */
export function buildYsmayFloor() {
  const kit = createMeshKit(), n = 48, R = RIM_R + 1;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
    const uv = (/** @type {number[]} */ p) => [p[0] / 4, p[2] / 4], c = [CX, 0, CZ];
    kit.tri(YSMAY_PIC.floor, c, P(a1, R), P(a0, R), [0, 1, 0], true, uv(c), uv(P(a1, R)), uv(P(a0, R)));
    // The broken rim: rubble walls round the floor, open to the south where Nyx's door stands.
    const am = (a0 + a1) / 2, south = Math.abs(am - Math.PI / 2) < 0.12;
    if (south) continue;
    const h = 1.6 + hash(i, 3) * 2.6;
    kit.quad(YSMAY_PIC.rubble, P(a0, RIM_R), P(a1, RIM_R), P(a1, RIM_R, h), P(a0, RIM_R, h), [-Math.cos(am), 0, -Math.sin(am)], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    kit.quad(YSMAY_PIC.rubble, P(a0, RIM_R, h), P(a1, RIM_R, h), P(a1, RIM_R + 0.8, h), P(a0, RIM_R + 0.8, h), [0, 1, 0], true);
  }
  // The thread anchors: iron posts cut with runes.
  for (const a of ANCHORS) kit.box(YSMAY_PIC.anchor, [a[0] - 0.28, 0, a[2] - 0.28], [a[0] + 0.28, ANCHOR_H + 0.3, a[2] + 0.28], { uvScale: 1 });
  // Nyx's door frame in the gap of the rim.
  const [ex, , ez] = YSMAY_EXIT_AT, hw = YSMAY_EXIT.w / 2;
  kit.box(YSMAY_PIC.stone, [ex - hw - 0.4, 0, ez - 0.3], [ex - hw, YSMAY_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(YSMAY_PIC.stone, [ex + hw, 0, ez - 0.3], [ex + hw + 0.4, YSMAY_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(YSMAY_PIC.stone, [ex - hw - 0.4, YSMAY_EXIT.h, ez - 0.3], [ex + hw + 0.4, YSMAY_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(YSMAY_PIC.rubble, [ex - hw - 3, 0, ez + 0.3], [ex + hw + 3, 4, ez + 1]);
  const drawn = kit.pack(YSMAY_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the haze, the towers standing close, Ysmay's ring of light and Nyx's door. */
export function buildYsmayDressing() {
  const kit = createMeshKit();
  kit.lathe(YSMAY_PIC.haze, [[0.001, SKY_R * 0.6], [SKY_R * 0.6, SKY_R * 0.45], [SKY_R * 0.92, SKY_R * 0.16], [SKY_R, -3]], 40, { centre: [CX, 0, CZ], uvScale: 0.1 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, r = RIM_R + 4 + hash(i, 1) * 8;
    if (Math.abs(a % (Math.PI * 2) - Math.PI / 2) < 0.25) continue;
    tower(kit, [CX + Math.cos(a) * r, -1, CZ + Math.sin(a) * r], 7 + hash(i, 2) * 12, 1.4 + hash(i, 4) * 1.4, i);
  }
  // Ysmay's ring: a band of light on the floor (the strands standing round her are buildYsmayCage, a mover).
  const n = 40, P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    kit.quad(YSMAY_PIC.light, P(a0, RING_R), P(a1, RING_R), P(a1, RING_R - 0.4), P(a0, RING_R - 0.4), [0, 1, 0], true);
  }
  const [ex, , ez] = YSMAY_EXIT_AT, hw = YSMAY_EXIT.w / 2;
  kit.quad(YSMAY_PIC.door, [ex - hw, 0, ez - 0.31], [ex + hw, 0, ez - 0.31], [ex + hw, YSMAY_EXIT.h, ez - 0.31], [ex - hw, YSMAY_EXIT.h, ez - 0.31], [0, 0, -1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(YSMAY_ART);
}

/** The strands of light standing round Ysmay like the bars of a cage, far enough apart that she shows between them;
 * centred on the origin, feet at 0. They sink into the floor when she becomes a door. */
export function buildYsmayCage() {
  const kit = createMeshKit(), strands = 16, sw = 0.035;
  for (let i = 0; i < strands; i++) {
    const a = ((i + 0.5) / strands) * Math.PI * 2, h = 2.6 + hash(i, 7) * 1.2, tx = -Math.sin(a) * sw, tz = Math.cos(a) * sw;
    const b = [Math.cos(a) * (RING_R - 0.2), 0, Math.sin(a) * (RING_R - 0.2)];
    for (const d of [1, -1]) kit.quad(YSMAY_PIC.light, [b[0] - tx, 0.02, b[2] - tz], [b[0] + tx, 0.02, b[2] + tz], [b[0] + tx, h, b[2] + tz], [b[0] - tx, h, b[2] - tz], [d * Math.cos(a), 0, d * Math.sin(a)], true, [[0.45, 1], [0.55, 1], [0.55, 0], [0.45, 0]]);
  }
  return kit.pack(YSMAY_ART);
}

/** One of the barrier's orbs: a small round of light, its middle at the origin. */
export function buildYsmayOrb() {
  const kit = createMeshKit(), r = 0.32;
  kit.lathe(YSMAY_PIC.orb, [[0.001, r], [r * 0.7, r * 0.7], [r, 0], [r * 0.7, -r * 0.7], [0.001, -r]], 8, { centre: [0, 0, 0], uvScale: 1 });
  return kit.pack(YSMAY_ART);
}

/** A thread: two crossed strips one unit long along +z from the origin, a unit wide (scaled by beamInto). */
export function buildYsmayThread(/** @type {number} */ pic) {
  const kit = createMeshKit();
  for (const d of [1, -1]) {
    kit.quad(pic, [-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1], [0, d, 0], true, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    kit.quad(pic, [0, -0.5, 0], [0, 0.5, 0], [0, 0.5, 1], [0, -0.5, 1], [d, 0, 0], true, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  return kit.pack(YSMAY_ART);
}

/** A stone of the city raised as cover: a broken slab, its foot at the origin, its face toward -z. */
export function buildYsmayCover() {
  const kit = createMeshKit(), w = COVER_HALF_W;
  kit.box(YSMAY_PIC.stone, [-w, 0, -0.4], [w, 2.4, 0.4], { uvScale: 0.4 });
  kit.box(YSMAY_PIC.stone, [-w * 0.7, 2.4, -0.35], [w * 0.2, 3, 0.35], { uvScale: 0.4 });
  return kit.pack(YSMAY_ART);
}

/** A tower of the city the staff keeps raising and dropping, its foot at the origin. */
export function buildYsmayTower() {
  const kit = createMeshKit();
  tower(kit, [0, 0, 0], 9, 1.6, 3);
  return kit.pack(YSMAY_ART);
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

/** A beam from a to b, `w` wide: the thread model's +z stretched along a to b. */
export function beamInto(/** @type {Float32Array|number[]} */ m, /** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ w) {
  const z = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(z[0], z[1], z[2]) || 1, uz = z.map((v) => v / len);
  // A side axis level with the ground, and an up axis square to both.
  let x = [uz[2], 0, -uz[0]];
  const xl = Math.hypot(x[0], x[2]) || 1; x = x.map((v) => v / xl);
  const y = [uz[1] * x[2] - uz[2] * x[1], uz[2] * x[0] - uz[0] * x[2], uz[0] * x[1] - uz[1] * x[0]];
  m[0] = x[0] * w; m[1] = x[1] * w; m[2] = x[2] * w; m[3] = 0;
  m[4] = y[0] * w; m[5] = y[1] * w; m[6] = y[2] * w; m[7] = 0;
  m[8] = z[0]; m[9] = z[1]; m[10] = z[2]; m[11] = 0;
  m[12] = a[0]; m[13] = a[1]; m[14] = a[2]; m[15] = 1;
  return m;
}
