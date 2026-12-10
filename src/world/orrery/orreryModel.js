// @ts-check
// CORVIN'S ORRERY: the made level's own models, with the small pictures they wear (painted in code, as James's
// timber and Sifrit's court are). The floor, rim, dais and axle are one walked-on model; each ring's arm, each hoop,
// each join, the shards' floor marks and the shards themselves are movers stood by systems/legend/orreryHost.js,
// which sets their matrices every frame (orreryMatrices below).
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  ORRERY_CENTRE, ORRERY_R, ORRERY_RIM_H, HUB_R, HUB_H, AXLE_R, AXLE_TOP, ARM_Y, RING_R, RING_TUBE, RING_LIFT,
  ORRERY_RINGS, ORRERY_EXIT_AT, ORRERY_EXIT,
} from '../../systems/legend/orreryLaw.js';

export const ORRERY_ART = 38730;
export const ORRERY_PIC = Object.freeze({ floor: 0, brass: 1, darkBrass: 2, join: 3, hot: 4, tell: 5, shard: 6, door: 7 });
const SIDE = 64;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square. */
export function orreryPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Night with stars: a deep blue ground, a few bright points and a scatter of faint ones.
  const floor = (/** @type {number} */ x, /** @type {number} */ y) => {
    const n = hash(x, y), star = hash(x >> 1, y >> 1), base = [10 + n * 6, 12 + n * 7, 30 + n * 12];
    // Stars two texels wide, so they survive the distance and the texture's smaller levels.
    if (star > 0.985) return [230, 228, 255];
    if (star > 0.96) return [120, 124, 170];
    return base;
  };
  const brass = (/** @type {number[]} */ b) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const v = Math.sin(x * 0.4 + y * 0.07) * 10 + (hash(x, y) - 0.5) * 14, edge = y < 3 || y > 60 ? 0.7 : 1;
    return b.map((c) => (c + v) * edge);
  };
  const glow = (/** @type {number[]} */ core, /** @type {number[]} */ rim) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const r = Math.hypot(x - 31.5, y - 31.5) / 32, k = Math.max(0, 1 - r);
    return core.map((c, i) => rim[i] + (c - rim[i]) * k);
  };
  // A shard's mark: dark at the middle, an amber band at the edge, a faint band inside it.
  const tell = (/** @type {number} */ x, /** @type {number} */ y) => {
    const r = Math.hypot(x - 31.5, y - 31.5) / 31.5;
    if (r > 0.86) return [255, 150 + (1 - r) * 400, 60];
    if (r > 0.55 && r < 0.6) return [170, 90, 40];
    return [24, 14, 20];
  };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => {
    const v = (hash(x >> 2, y) - 0.5) * 10;
    return [30 + v, 36 + v, 70 + v + y * 0.6];
  };
  return {
    [ORRERY_PIC.floor]: make(floor),
    [ORRERY_PIC.brass]: make(brass([176, 132, 62])),
    [ORRERY_PIC.darkBrass]: make(brass([98, 72, 38])),
    [ORRERY_PIC.join]: make(glow([255, 236, 170], [214, 150, 50])),
    [ORRERY_PIC.hot]: make(glow([255, 255, 250], [255, 214, 150])),
    [ORRERY_PIC.tell]: make(tell),
    [ORRERY_PIC.shard]: make(brass([222, 186, 110])),
    [ORRERY_PIC.door]: make(door),
  };
}

/** The walked-on model: floor, rim, the hub's dais and its axle, the way back's frame. `tris` adds a tall collider wall. */
export function buildOrreryFloor() {
  const kit = createMeshKit();
  const [cx, , cz] = ORRERY_CENTRE, SEG = 96, TILE = 6;
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * ORRERY_R, 0, cz + Math.sin(a0) * ORRERY_R], p1 = [cx + Math.cos(a1) * ORRERY_R, 0, cz + Math.sin(a1) * ORRERY_R], c = [cx, 0, cz];
    const uv = (/** @type {number[]} */ p) => [p[0] / TILE, p[2] / TILE];
    kit.tri(ORRERY_PIC.floor, c, p0, p1, [0, 1, 0], true, uv(c), uv(p0), uv(p1));
  }
  const centre = [cx, 0, cz];
  kit.lathe(ORRERY_PIC.darkBrass, [[ORRERY_R + 0.4, 0], [ORRERY_R + 0.4, ORRERY_RIM_H], [ORRERY_R, ORRERY_RIM_H], [ORRERY_R, 0]], SEG, { centre, uvScale: 0.5 });
  kit.lathe(ORRERY_PIC.darkBrass, [[HUB_R, 0], [HUB_R, HUB_H], [0, HUB_H]], 32, { centre, uvScale: 0.5 });
  kit.lathe(ORRERY_PIC.brass, [[AXLE_R, HUB_H], [AXLE_R, AXLE_TOP], [AXLE_R * 1.8, AXLE_TOP + 0.3], [0, AXLE_TOP + 0.9]], 16, { centre, uvScale: 0.5 });
  // The way back: a dark doorway in the rim's south side, framed in brass.
  const [ex, , ez] = ORRERY_EXIT_AT, w = ORRERY_EXIT.w / 2;
  kit.quad(ORRERY_PIC.door, [ex - w, 0, ez - 0.05], [ex + w, 0, ez - 0.05], [ex + w, ORRERY_EXIT.h, ez - 0.05], [ex - w, ORRERY_EXIT.h, ez - 0.05], [0, 0, -1], true);
  for (const x of [ex - w - 0.25, ex + w]) kit.box(ORRERY_PIC.brass, [x, 0, ez - 0.3], [x + 0.25, ORRERY_EXIT.h + 0.25, ez + 0.2]);
  kit.box(ORRERY_PIC.brass, [ex - w - 0.25, ORRERY_EXIT.h, ez - 0.3], [ex + w + 0.25, ORRERY_EXIT.h + 0.25, ez + 0.2]);
  const drawn = kit.pack(ORRERY_ART);
  /** @type {number[]} */
  const wall = [];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2, r = ORRERY_R - 0.05;
    const q = [[cx + Math.cos(a0) * r, -1, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, -1, cz + Math.sin(a1) * r], [cx + Math.cos(a1) * r, 40, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, 40, cz + Math.sin(a0) * r]];
    wall.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  const tris = new Float32Array(drawn.positions.length + wall.length);
  tris.set(drawn.positions); tris.set(wall, drawn.positions.length);
  return { ...drawn, tris };
}

/** Ring k's arm in the hub's own frame (origin at the hub, +x out to the ring): along the arm, and the rod down to the hoop's crown. */
export function buildOrreryArm(/** @type {number} */ k) {
  const kit = createMeshKit(), o = ORRERY_RINGS[k].orbit, t = 0.13, crown = 2 * RING_R + RING_LIFT;
  kit.box(ORRERY_PIC.darkBrass, [AXLE_R, ARM_Y - t, -t], [o + t, ARM_Y + t, t]);
  kit.box(ORRERY_PIC.brass, [o - 0.07, crown - 0.05, -0.07], [o + 0.07, ARM_Y - t, 0.07]);
  return kit.pack(ORRERY_ART);
}

/** A hoop in its own frame: centred at the origin, standing in the y-z plane (its low point at y = -RING_R). */
export function buildOrreryHoop() {
  const kit = createMeshKit(), N = 64, t = RING_TUBE;
  /** @type {number[][]} */ const path = [];
  for (let i = 0; i < N; i++) { const b = (i / N) * Math.PI * 2; path.push([0, RING_R * Math.cos(b), RING_R * Math.sin(b)]); }
  kit.sweep(ORRERY_PIC.brass, [[-t, -t], [t, -t], [t, t], [-t, t]], path, { closed: true, uvScale: 0.5 });
  // A thin inner band, engraved: the hoop reads as an instrument, not a hoop of wire.
  /** @type {number[][]} */ const inner = path.map((p) => [0, p[1] * 0.9, p[2] * 0.9]);
  kit.sweep(ORRERY_PIC.darkBrass, [[-0.05, -0.04], [0.05, -0.04], [0.05, 0.04], [-0.05, 0.04]], inner, { closed: true, uvScale: 0.5 });
  return kit.pack(ORRERY_ART);
}

/** A join: a clamp round the hoop, centred at the origin. `hot` wears the struck picture. */
export function buildOrreryJoin(/** @type {boolean} */ hot) {
  const kit = createMeshKit(), s = 0.3;
  kit.box(hot ? ORRERY_PIC.hot : ORRERY_PIC.join, [-s, -s * 0.8, -s * 0.8], [s, s * 0.8, s * 0.8], { uvScale: 1 / (2 * s) });
  return kit.pack(ORRERY_ART);
}

/** A shard's floor mark: a disc of radius 1 at the origin, a hair over the floor (scaled by its matrix). */
export function buildOrreryTell() {
  const kit = createMeshKit(), N = 32;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    const p0 = [Math.cos(a0), 0.03, Math.sin(a0)], p1 = [Math.cos(a1), 0.03, Math.sin(a1)];
    kit.tri(ORRERY_PIC.tell, [0, 0.03, 0], p0, p1, [0, 1, 0], true, [0.5, 0.5], [0.5 + p0[0] / 2, 0.5 + p0[2] / 2], [0.5 + p1[0] / 2, 0.5 + p1[2] / 2]);
  }
  return kit.pack(ORRERY_ART);
}

/** A falling shard: a long brass splinter, point down, its tip at the origin. */
export function buildOrreryShard() {
  const kit = createMeshKit(), w = 0.28, h = 1.8, top = [0, h, 0], tip = [0, 0, 0], mid = h * 0.35;
  const ring = [[w, mid, 0], [0, mid, w], [-w, mid, 0], [0, mid, -w]];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4], out = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
    kit.tri(ORRERY_PIC.shard, tip, a, b, [out[0], -0.3, out[2]], true);
    kit.tri(ORRERY_PIC.shard, top, b, a, [out[0], 0.3, out[2]], true);
  }
  return kit.pack(ORRERY_ART);
}

// ---- matrices (column-major, as the renderer reads them)

/** About the hub by angle `a`, then out to `x` along the arm, up `y`, then turned about the arm's tangent by `tilt`. */
export function ringMatrixInto(/** @type {Float32Array|number[]} */ m, /** @type {number} */ a, x = 0, y = 0, tilt = 0) {
  const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
  // R_y(a) * T(x, y, 0) * R_z(tilt): local x -> (c, 0, s), local z -> (-s, 0, c).
  m[0] = c * ct; m[1] = st; m[2] = s * ct; m[3] = 0;
  m[4] = -c * st; m[5] = ct; m[6] = -s * st; m[7] = 0;
  m[8] = -s; m[9] = 0; m[10] = c; m[11] = 0;
  m[12] = ORRERY_CENTRE[0] + c * x; m[13] = y; m[14] = ORRERY_CENTRE[2] + s * x; m[15] = 1;
  return m;
}

/** A plain placement: at `p`, turned by `a` about up, scaled by `k` across the floor. */
export function placeMatrixInto(/** @type {Float32Array|number[]} */ m, /** @type {number[]} */ p, a = 0, k = 1) {
  const c = Math.cos(a), s = Math.sin(a);
  m[0] = c * k; m[1] = 0; m[2] = s * k; m[3] = 0;
  m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
  m[8] = -s * k; m[9] = 0; m[10] = c * k; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}
