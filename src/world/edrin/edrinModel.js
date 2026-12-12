// @ts-check
// HALE'S POST: the made level's own models, with the pictures they wear (painted in code, as the other Legend arenas'
// are). The fort (the snowy yard, its walls and gate, the corner steps the crossbowmen stand on, the lintel Edrin
// watches from, the road and its palisades) is one model, walked on; the night sky, the standard and the braziers'
// stands are drawn only; the braziers' flames, the blight's edge on the road, the dawn's glow, the sun, the falling
// snow and Edrin's shield are movers (the sun rides on the dawn's glow) stood by systems/legend/edrinHost.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  EDRIN_CENTRE, YARD_HALF_W, NORTH_Z, SOUTH_Z, WALL_H, GATE_HALF, ROAD_HALF, ROAD_END_Z, BARRACKS, POSTS, POST_H, POST_HALF,
  BRAZIERS, STANDARD_AT, EDRIN_EXIT_AT, EDRIN_EXIT,
} from '../../systems/legend/edrinLaw.js';

export const EDRIN_ART = 38760;
export const EDRIN_PIC = Object.freeze({
  snow: 0, stone: 1, wood: 2, road: 3, dark: 4, sky: 5, iron: 6, flame: 7, blight: 8, dawn: 9, sun: 10, banner: 11,
  shield: 12, flake: 13, door: 14, palisade: 15,
});
const SIDE = 64;
export const SKY_R = 70;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function edrinPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Trodden snow: blue-white with soft drifts and footprints.
  const snow = (/** @type {number} */ x, /** @type {number} */ y) => {
    const v = 196 + Math.sin(x * 0.19 + Math.sin(y * 0.13) * 2) * 10 + hash(x, y) * 14 - (hash(x >> 3, y >> 3) > 0.86 ? 26 : 0);
    return [v * 0.93, v * 0.96, v * 1.04];
  };
  // Cold grey stone in courses, frost in the joints.
  const stone = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 12), joint = y % 12 < 1 || (x + row * 13) % 20 < 1, v = 84 + hash((x + row * 13) / 20 | 0, row) * 22 + hash(x, y) * 8;
    if (joint) return [176, 184, 196];
    return [v * 0.95, v * 0.98, v * 1.05];
  };
  const wood = (/** @type {number} */ x, /** @type {number} */ y) => { const g = Math.sin(x * 0.9 + Math.sin(y * 0.08) * 2) * 10, plank = x % 16 < 1 ? -30 : 0; const v = 74 + g + plank + hash(x, y) * 8; return [v, v * 0.74, v * 0.52]; };
  // The road: packed snow over mud, ruts down it.
  const road = (/** @type {number} */ x, /** @type {number} */ y) => {
    const rut = Math.abs(((x % 32) - 16)) < 3 ? 0.55 : 1, v = (150 + hash(x, y) * 30 + Math.sin(y * 0.5) * 6) * rut;
    return [v * 0.9, v * 0.88, v * 0.9];
  };
  const dark = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 14 + hash(x, y) * 8; return [v, v, v * 1.3]; };
  // The night: deep blue, stars thick overhead.
  const sky = (/** @type {number} */ x, /** @type {number} */ y) => {
    const st = hash(x * 3 + 7, y * 5 + 1), star = st > 0.985 ? 230 : st > 0.97 ? 140 : 0;
    return [12 + star, 16 + star, 40 + star * 0.9];
  };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 34 + hash(x, y) * 16; return [v, v * 0.95, v * 0.92]; };
  const flame = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - y / 63, w = Math.max(0, 1 - Math.abs(x - 31.5) / (6 + k * 26)); return [255, 120 + 120 * w * (1 - k), 30 + 160 * w * w * (1 - k)]; };
  // The blight: violet-black smoke with paler streaks.
  const blight = (/** @type {number} */ x, /** @type {number} */ y) => {
    const s = Math.sin(x * 0.21 + Math.sin(y * 0.15) * 3) * 0.5 + 0.5, v = 18 + s * 30 + hash(x, y) * 10;
    return [v * 1.5, v * 0.7, v * 2];
  };
  // The dawn: night blue at the top shading through rose to gold at the horizon.
  const dawn = (/** @type {number} */ x, /** @type {number} */ y) => {
    const k = y / 63, a = [12, 16, 40], b = [150, 90, 120], c = [255, 196, 110];
    const m = (/** @type {number[]} */ p, /** @type {number[]} */ q, /** @type {number} */ u) => p.map((v, i) => v + (q[i] - v) * u);
    return k < 0.45 ? m(a, b, k / 0.45) : m(b, c, (k - 0.45) / 0.55);
  };
  const sun = (/** @type {number} */ x, /** @type {number} */ y) => { const r = Math.hypot(x - 31.5, y - 31.5) / 32; return [255, 236 - r * 60, 170 - r * 90]; };
  // The Adventurers Guild's green, with a pale compass star.
  const banner = (/** @type {number} */ x, /** @type {number} */ y) => {
    const dx = x - 31.5, dy = y - 26, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), star = r < 4 + 10 * Math.pow(Math.abs(Math.cos(a * 2)), 6);
    if (star) return [226, 220, 186];
    if (y > 56 && (x >> 3) % 2) return [24, 70, 40];
    return [30 + hash(x, y) * 10, 96 + hash(x, y) * 14, 54];
  };
  // Edrin's shield: frosted blue with a white tower.
  const shield = (/** @type {number} */ x, /** @type {number} */ y) => {
    const tower = (Math.abs(x - 31.5) < 7 && y > 22 && y < 50) || (y > 16 && y <= 22 && Math.abs(x - 31.5) < 10 && (x >> 2) % 2 === 0);
    if (tower) return [222, 230, 238];
    const r = Math.hypot(x - 31.5, y - 31.5);
    return r > 29 ? [150, 150, 160] : [40, 66 + hash(x, y) * 10, 120];
  };
  const flake = () => [236, 242, 255];
  const door = (/** @type {number} */ x, /** @type {number} */ y) => { const v = (hash(x >> 2, y) - 0.5) * 6; return [10 + v, 10 + v, 16 + v]; };
  const palisade = (/** @type {number} */ x, /** @type {number} */ y) => { const stake = x % 8 < 1 ? -26 : 0, v = 66 + stake + hash(x, y) * 10 + (y < 6 ? 90 : 0); return [v, v * 0.8, v * 0.62]; };
  return {
    [EDRIN_PIC.snow]: make(snow), [EDRIN_PIC.stone]: make(stone), [EDRIN_PIC.wood]: make(wood), [EDRIN_PIC.road]: make(road),
    [EDRIN_PIC.dark]: make(dark), [EDRIN_PIC.sky]: make(sky), [EDRIN_PIC.iron]: make(iron), [EDRIN_PIC.flame]: make(flame),
    [EDRIN_PIC.blight]: make(blight), [EDRIN_PIC.dawn]: make(dawn), [EDRIN_PIC.sun]: make(sun), [EDRIN_PIC.banner]: make(banner),
    [EDRIN_PIC.shield]: make(shield), [EDRIN_PIC.flake]: make(flake), [EDRIN_PIC.door]: make(door), [EDRIN_PIC.palisade]: make(palisade),
  };
}

const [CX] = EDRIN_CENTRE;
const X0 = CX - YARD_HALF_W, X1 = CX + YARD_HALF_W, T = 1;

/** A wall run along x or z, with merlons along its top. */
function wall(/** @type {any} */ kit, /** @type {number[]} */ lo, /** @type {number[]} */ hi, alongX = true) {
  kit.box(EDRIN_PIC.stone, lo, hi, { uvScale: 0.25 });
  const len = alongX ? hi[0] - lo[0] : hi[2] - lo[2], n = Math.floor(len / 1.6);
  for (let i = 0; i < n; i++) {
    const a = (alongX ? lo[0] : lo[2]) + (i + 0.25) * (len / n), b = a + (len / n) * 0.5;
    if (alongX) kit.box(EDRIN_PIC.stone, [a, hi[1], lo[2]], [b, hi[1] + 0.7, hi[2]], { uvScale: 0.25 });
    else kit.box(EDRIN_PIC.stone, [lo[0], hi[1], a], [hi[0], hi[1] + 0.7, b], { uvScale: 0.25 });
  }
}

/** The walked-on fort, with `tris` for the collider. */
export function buildEdrinFort() {
  const kit = createMeshKit();
  const floor = (/** @type {number} */ pic, /** @type {number} */ x0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ z1, s = 4) => kit.quad(pic, [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0], true, [[x0 / s, z0 / s], [x1 / s, z0 / s], [x1 / s, z1 / s], [x0 / s, z1 / s]]);
  floor(EDRIN_PIC.snow, X0 - 14, SOUTH_Z, X1 + 14, NORTH_Z);
  floor(EDRIN_PIC.road, CX - ROAD_HALF, NORTH_Z, CX + ROAD_HALF, ROAD_END_Z - 6);
  floor(EDRIN_PIC.snow, X0 - 14, NORTH_Z, CX - ROAD_HALF, ROAD_END_Z - 6);
  floor(EDRIN_PIC.snow, CX + ROAD_HALF, NORTH_Z, X1 + 14, ROAD_END_Z - 6);
  // The walls: north (split by the gate), south, west and east.
  wall(kit, [X0 - T, 0, NORTH_Z - T], [CX - GATE_HALF, WALL_H, NORTH_Z]);
  wall(kit, [CX + GATE_HALF, 0, NORTH_Z - T], [X1 + T, WALL_H, NORTH_Z]);
  wall(kit, [X0 - T, 0, SOUTH_Z], [X1 + T, WALL_H, SOUTH_Z + T]);
  wall(kit, [X0 - T, 0, NORTH_Z], [X0, WALL_H, SOUTH_Z], false);
  wall(kit, [X1, 0, NORTH_Z], [X1 + T, WALL_H, SOUTH_Z], false);
  // Over the gate: the lintel Edrin watches from, and its parapet.
  kit.box(EDRIN_PIC.stone, [CX - GATE_HALF, WALL_H - 1.1, NORTH_Z - T], [CX + GATE_HALF, WALL_H - 0.9, NORTH_Z + 1.4], { uvScale: 0.25 });
  kit.box(EDRIN_PIC.stone, [CX - GATE_HALF, WALL_H - 1.1, NORTH_Z - T], [CX + GATE_HALF, WALL_H, NORTH_Z - T + 0.3], { uvScale: 0.25 });
  // The gate's leaves, swung open against the wall.
  kit.box(EDRIN_PIC.wood, [CX - GATE_HALF, 0, NORTH_Z], [CX - GATE_HALF + 0.25, 3.2, NORTH_Z + 2.4], { uvScale: 0.5 });
  kit.box(EDRIN_PIC.wood, [CX + GATE_HALF - 0.25, 0, NORTH_Z], [CX + GATE_HALF, 3.2, NORTH_Z + 2.4], { uvScale: 0.5 });
  // The crossbowmen's corner steps, each with a parapet on its two outer sides.
  for (const p of POSTS) {
    kit.box(EDRIN_PIC.stone, [p[0] - POST_HALF, 0, p[2] - POST_HALF], [p[0] + POST_HALF, POST_H, p[2] + POST_HALF], { uvScale: 0.35 });
    const sx = p[0] < CX ? -1 : 1, sz = p[2] < EDRIN_CENTRE[2] ? -1 : 1;
    kit.box(EDRIN_PIC.stone, [p[0] + (sx < 0 ? -POST_HALF : POST_HALF - 0.25), POST_H, p[2] - POST_HALF], [p[0] + (sx < 0 ? -POST_HALF + 0.25 : POST_HALF), POST_H + 0.6, p[2] + POST_HALF], { uvScale: 0.35 });
    kit.box(EDRIN_PIC.stone, [p[0] - POST_HALF, POST_H, p[2] + (sz < 0 ? -POST_HALF : POST_HALF - 0.25)], [p[0] + POST_HALF, POST_H + 0.6, p[2] + (sz < 0 ? -POST_HALF + 0.25 : POST_HALF)], { uvScale: 0.35 });
  }
  // The road's palisades, and the dark at its far end.
  for (const x of [CX - ROAD_HALF - 0.3, CX + ROAD_HALF]) kit.box(EDRIN_PIC.palisade, [x, 0, ROAD_END_Z - 6], [x + 0.3, 2.4, NORTH_Z - T], { uvScale: 0.4 });
  kit.box(EDRIN_PIC.dark, [CX - ROAD_HALF, 0, ROAD_END_Z - 6.3], [CX + ROAD_HALF, 6, ROAD_END_Z - 6], { uvScale: 0.3 });
  const drawn = kit.pack(EDRIN_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the night sky, the barracks doors, the standard, the braziers' stands and the way out. */
export function buildEdrinDressing() {
  const kit = createMeshKit();
  kit.lathe(EDRIN_PIC.sky, [[0.001, SKY_R * 0.75], [SKY_R * 0.6, SKY_R * 0.55], [SKY_R * 0.92, SKY_R * 0.2], [SKY_R, -2]], 48, { centre: [CX, 0, EDRIN_CENTRE[2] - 8], uvScale: 0.08 });
  // A ring of far snow hills, dark against the sky.
  for (let i = 0; i < 36; i++) {
    const a0 = (i / 36) * Math.PI * 2, a1 = ((i + 1) / 36) * Math.PI * 2, R = SKY_R * 0.8, h0 = 5 + hash(i, 3) * 9, h1 = 5 + hash(i + 1, 3) * 9;
    const c = [CX, 0, EDRIN_CENTRE[2] - 8], p = (/** @type {number} */ a, /** @type {number} */ y) => [c[0] + Math.cos(a) * R, y, c[2] + Math.sin(a) * R];
    const am = (a0 + a1) / 2;
    kit.quad(EDRIN_PIC.dark, p(a0, -1), p(a1, -1), p(a1, h1), p(a0, h0), [-Math.cos(am), 0, -Math.sin(am)], true);
  }
  for (const d of BARRACKS) {
    const sx = d[0] < CX ? 1 : -1, x = d[0] + sx * 0.03;
    kit.quad(EDRIN_PIC.door, [x, 0, d[2] - 1.1], [x, 0, d[2] + 1.1], [x, 2.6, d[2] + 1.1], [x, 2.6, d[2] - 1.1], [sx, 0, 0], true);
  }
  // The Guild's standard by the gate.
  const [sx, , sz] = STANDARD_AT;
  kit.box(EDRIN_PIC.wood, [sx - 0.06, 0, sz - 0.06], [sx + 0.06, 3.4, sz + 0.06], { uvScale: 1 });
  kit.box(EDRIN_PIC.wood, [sx - 0.06, 3.1, sz - 0.06], [sx + 1.3, 3.2, sz + 0.06], { uvScale: 1 });
  kit.quad(EDRIN_PIC.banner, [sx + 0.08, 1.4, sz], [sx + 1.25, 1.4, sz], [sx + 1.25, 3.1, sz], [sx + 0.08, 3.1, sz], [0, 0, 1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  kit.quad(EDRIN_PIC.banner, [sx + 0.08, 1.4, sz], [sx + 1.25, 1.4, sz], [sx + 1.25, 3.1, sz], [sx + 0.08, 3.1, sz], [0, 0, -1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // The braziers: an iron bowl on three legs.
  for (const b of BRAZIERS) {
    kit.lathe(EDRIN_PIC.iron, [[0.55, 1.15], [0.5, 0.95], [0.25, 0.8], [0.001, 0.8]], 10, { centre: [b[0], 0, b[2]], uvScale: 1 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      kit.sweep(EDRIN_PIC.iron, [[-0.04, -0.04], [0.04, -0.04], [0.04, 0.04], [-0.04, 0.04]], [[b[0] + dx * 0.45, 0, b[2] + dz * 0.45], [b[0] + dx * 0.2, 0.85, b[2] + dz * 0.2]], { uvScale: 1 });
    }
  }
  const [ex, , ez] = EDRIN_EXIT_AT, hw = EDRIN_EXIT.w / 2;
  kit.quad(EDRIN_PIC.door, [ex - hw, 0, ez - 0.02], [ex + hw, 0, ez - 0.02], [ex + hw, EDRIN_EXIT.h, ez - 0.02], [ex - hw, EDRIN_EXIT.h, ez - 0.02], [0, 0, -1], true);
  return kit.pack(EDRIN_ART);
}

/** A brazier's flame: three licking tongues of fire, their feet at the origin. */
export function buildEdrinFlame() {
  const kit = createMeshKit();
  const tongue = (/** @type {number} */ dx, /** @type {number} */ dz, /** @type {number} */ h, /** @type {number} */ r) => {
    kit.lathe(EDRIN_PIC.flame, [[0.001, h], [r * 0.35, h * 0.72], [r * 0.8, h * 0.4], [r, h * 0.15], [r * 0.7, 0]], 8, { centre: [dx, 0, dz], uvScale: 1 / h });
  };
  tongue(0, 0, 1.05, 0.34); tongue(0.18, 0.1, 0.7, 0.2); tongue(-0.16, -0.12, 0.8, 0.22);
  return kit.pack(EDRIN_ART);
}

/** The blight's edge: a churning curtain across the road and over the palisades, its face at z = 0, facing +z. */
export function buildBlightEdge() {
  const kit = createMeshKit(), w = ROAD_HALF + 4;
  for (let i = 0; i < 4; i++) {
    const z = -i * 0.8, h = 7 - i;
    kit.quad(EDRIN_PIC.blight, [-w, 0, z], [w, 0, z], [w, h, z], [-w, h, z], [0, 0, 1], true, [[0, 2], [3, 2], [3, 0], [0, 0]]);
  }
  kit.box(EDRIN_PIC.blight, [-w, 0, -16], [w, 7, -3], { uvScale: 0.2 });
  return kit.pack(EDRIN_ART);
}

/** The dawn's glow: a broad band round the eastern half of the sky, facing the fort, its foot at y 0. */
export function buildDawnGlow() {
  const kit = createMeshKit(), R = SKY_R * 0.76, H = 34;
  for (let i = 0; i < 24; i++) {
    const a0 = -1.75 + (i / 24) * 3.5, a1 = -1.75 + ((i + 1) / 24) * 3.5;
    const p = (/** @type {number} */ a, /** @type {number} */ y) => [Math.cos(a) * R, y, Math.sin(a) * R];
    const am = (a0 + a1) / 2;
    kit.quad(EDRIN_PIC.dawn, p(a0, 0), p(a1, 0), p(a1, H), p(a0, H), [-Math.cos(am), 0, -Math.sin(am)], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  // The sun, due east, a little in front of the band: it rises with it.
  const r = 6, n = 24, sx = R - 4, sy = 21;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    kit.tri(EDRIN_PIC.sun, [sx, sy, 0], [sx, sy + Math.sin(a0) * r, Math.cos(a0) * r], [sx, sy + Math.sin(a1) * r, Math.cos(a1) * r], [-1, 0, 0], true, [0.5, 0.5], [0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2], [0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2]);
  }
  return kit.pack(EDRIN_ART);
}

/** Falling snow: flakes as small crossed quads, spread over the fort in a slab `h` tall, its foot at y 0. */
export function buildSnow(h = 12) {
  const kit = createMeshKit(), s = 0.045;
  for (let i = 0; i < 520; i++) {
    const x = X0 - 6 + hash(i, 1) * (2 * YARD_HALF_W + 12), z = ROAD_END_Z + hash(i, 2) * (SOUTH_Z - ROAD_END_Z + 2), y = hash(i, 3) * h;
    for (const d of [1, -1]) {
      kit.quad(EDRIN_PIC.flake, [x - s, y - s, z], [x + s, y - s, z], [x + s, y + s, z], [x - s, y + s, z], [0, 0, d], true);
      kit.quad(EDRIN_PIC.flake, [x, y - s, z - s], [x, y - s, z + s], [x, y + s, z + s], [x, y + s, z - s], [d, 0, 0], true);
    }
  }
  return kit.pack(EDRIN_ART);
}

/** Edrin's shield: a round board, face toward +z, its middle at the origin. */
export function buildEdrinShield() {
  const kit = createMeshKit(), r = 0.42, n = 20;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, uv = (/** @type {number} */ a) => [0.5 + Math.cos(a) / 2, 0.5 - Math.sin(a) / 2];
    kit.tri(EDRIN_PIC.shield, [0, 0, 0.04], [Math.cos(a0) * r, Math.sin(a0) * r, 0.04], [Math.cos(a1) * r, Math.sin(a1) * r, 0.04], [0, 0, 1], true, [0.5, 0.5], uv(a0), uv(a1));
    kit.tri(EDRIN_PIC.iron, [0, 0, -0.04], [Math.cos(a0) * r, Math.sin(a0) * r, -0.04], [Math.cos(a1) * r, Math.sin(a1) * r, -0.04], [0, 0, -1], true);
  }
  return kit.pack(EDRIN_ART);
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
