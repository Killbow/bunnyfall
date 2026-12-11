// @ts-check
// SIFRIT'S GREY HALL: the made level's own models, with the pictures they wear (painted in code, as the other Legend
// arenas' are). The hall (flagstones, wall, dome, pillars, the herding sigil, the mummy gates, the chain anchors, the
// rift and the way out) is one model, walked on; the chains (raised and lying) and the Wabbajack itself are movers
// stood by systems/legend/aldousHost.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  ALDOUS_CENTRE, HALL_R, PILLARS, PILLAR_R, PEN_AT, PEN_R, ANCHOR_R, CHAIN_ANGLES, MUMMY_GATES, RIFT_AT, ALDOUS_EXIT_AT,
  ALDOUS_EXIT, gateAt, anchorsOf,
} from '../../systems/legend/aldousLaw.js';

export const ALDOUS_ART = 38750;
export const ALDOUS_PIC = Object.freeze({ floor: 0, stone: 1, dark: 2, sigil: 3, rift: 4, iron: 5, staff: 6, star: 7, gate: 8, door: 9, vein: 10 });
const SIDE = 64;
export const DOME_H = 9;
export const WALL_H = 6;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function aldousPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Grey flagstones, two to a picture, with dark joints.
  const floor = (/** @type {number} */ x, /** @type {number} */ y) => {
    const joint = x % 32 < 1 || y % 32 < 1, v = 78 + hash(x >> 5, y >> 5) * 18 + hash(x, y) * 10;
    return joint ? [34, 32, 38] : [v, v * 0.98, v * 1.04];
  };
  const stone = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 16), joint = y % 16 < 1 || (x + row * 11) % 24 < 1, v = 70 + hash((x + row * 11) / 24 | 0, row) * 20 + hash(x, y) * 8;
    return joint ? [30, 28, 34] : [v, v * 0.97, v * 1.05];
  };
  const dark = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 26 + hash(x, y) * 10; return [v, v * 0.9, v * 1.2]; };
  // The herding sigil: concentric violet rings and broken spokes on dark stone.
  const sigil = (/** @type {number} */ x, /** @type {number} */ y) => {
    const dx = x - 31.5, dy = y - 31.5, r = Math.hypot(dx, dy) / 31.5, a = Math.atan2(dy, dx);
    const ring = Math.abs(r - 0.92) < 0.04 || Math.abs(r - 0.7) < 0.025 || Math.abs(r - 0.35) < 0.03;
    const spoke = r > 0.35 && r < 0.7 && Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) > 0.47 && hash(Math.round(a * 4), 1) > 0.2;
    if (ring || spoke) return [176, 108, 232];
    return r > 1 ? [40, 36, 46] : [44, 38, 52];
  };
  // The rift: a violet split with a white heart.
  const rift = (/** @type {number} */ x, /** @type {number} */ y) => {
    const mid = 32 + Math.sin(y * 0.35) * 4 + Math.sin(y * 0.11) * 3, d = Math.abs(x - mid) / (3 + (1 - Math.abs(y - 32) / 32) * 9);
    if (d < 0.25) return [250, 236, 255];
    if (d < 1) return [190 * (1 - d) + 60, 90 * (1 - d) + 20, 255 * (1 - d) + 60];
    return [30, 24, 40];
  };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 40 + hash(x, y) * 18; return [v, v, v * 1.05]; };
  // The staff: dark twisted wood, and its star a hot red.
  const staff = (/** @type {number} */ x, /** @type {number} */ y) => { const v = Math.sin((x + y * 0.6) * 0.5) * 16 + hash(x, y) * 8; return [92 + v, 58 + v * 0.7, 40 + v * 0.5]; };
  const star = (/** @type {number} */ x, /** @type {number} */ y) => { const r = Math.hypot(x - 31.5, y - 31.5) / 32, k = Math.max(0, 1 - r); return [200 + 55 * k, 30 + 180 * k * k, 30 + 120 * k * k * k]; };
  const gate = (/** @type {number} */ x, /** @type {number} */ y) => { const v = (hash(x >> 2, y) - 0.5) * 6; return [10 + v, 12 + v + (63 - y) * 0.15, 10 + v]; };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => { const v = (hash(x >> 2, y) - 0.5) * 8; return [18 + v, 16 + v, 26 + v + y * 0.3]; };
  // Violet veins in the grey stone, near the rift.
  const vein = (/** @type {number} */ x, /** @type {number} */ y) => {
    const s = stone(x, y), line = Math.abs(Math.sin(x * 0.2 + Math.sin(y * 0.17) * 3) * 20 - (y - 32) * 0.6);
    return line < 1.4 ? [150, 80, 210] : s;
  };
  return {
    [ALDOUS_PIC.floor]: make(floor), [ALDOUS_PIC.stone]: make(stone), [ALDOUS_PIC.dark]: make(dark), [ALDOUS_PIC.sigil]: make(sigil),
    [ALDOUS_PIC.rift]: make(rift), [ALDOUS_PIC.iron]: make(iron), [ALDOUS_PIC.staff]: make(staff), [ALDOUS_PIC.star]: make(star),
    [ALDOUS_PIC.gate]: make(gate), [ALDOUS_PIC.door]: make(door), [ALDOUS_PIC.vein]: make(vein),
  };
}

const [CX, , CZ] = ALDOUS_CENTRE;

/** A flat disc on the floor at `at`, radius r, a hair up, wearing `pic` stretched across it. */
function disc(/** @type {any} */ kit, /** @type {number} */ pic, /** @type {readonly number[]} */ at, /** @type {number} */ r, y = 0.02, n = 32) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const p0 = [at[0] + Math.cos(a0) * r, y, at[2] + Math.sin(a0) * r], p1 = [at[0] + Math.cos(a1) * r, y, at[2] + Math.sin(a1) * r];
    kit.tri(pic, [at[0], y, at[2]], p0, p1, [0, 1, 0], true, [0.5, 0.5], [0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2], [0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2]);
  }
}

/** The walked-on hall, with `tris` for the collider (floor, wall, pillars and anchors). */
export function buildAldousHall() {
  const kit = createMeshKit(), SEG = 96, centre = [CX, 0, CZ];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2, R = HALL_R + 0.5;
    const p0 = [CX + Math.cos(a0) * R, 0, CZ + Math.sin(a0) * R], p1 = [CX + Math.cos(a1) * R, 0, CZ + Math.sin(a1) * R];
    const uv = (/** @type {number[]} */ p) => [p[0] / 4, p[2] / 4];
    kit.tri(ALDOUS_PIC.floor, centre, p0, p1, [0, 1, 0], true, uv(centre), uv(p0), uv(p1));
  }
  kit.lathe(ALDOUS_PIC.stone, [[HALL_R, WALL_H], [HALL_R, 0]], SEG, { centre, uvScale: 0.3 });
  kit.lathe(ALDOUS_PIC.dark, [[0.001, DOME_H], [HALL_R * 0.55, DOME_H - 0.8], [HALL_R * 0.85, WALL_H + 1.5], [HALL_R, WALL_H]], SEG, { centre, uvScale: 0.25 });
  // Pillars: octagonal, with a wider foot and head.
  for (let i = 0; i < PILLARS; i++) {
    const a = ((i + 0.5) / PILLARS) * Math.PI * 2, px = CX + Math.cos(a) * PILLAR_R, pz = CZ + Math.sin(a) * PILLAR_R;
    kit.lathe(ALDOUS_PIC.stone, [[0.001, WALL_H + 0.8], [0.75, WALL_H + 0.8], [0.75, WALL_H + 0.3], [0.5, WALL_H], [0.5, 0.6], [0.75, 0.3], [0.75, 0], [0.001, 0]], 8, { centre: [px, 0, pz], uvScale: 0.4 });
  }
  // Chain anchors: iron posts with a ring.
  for (let k = 0; k < CHAIN_ANGLES.length; k++) for (const a of anchorsOf(k)) {
    kit.lathe(ALDOUS_PIC.iron, [[0.001, 1.4], [0.22, 1.4], [0.22, 0.2], [0.35, 0.2], [0.35, 0], [0.001, 0]], 10, { centre: [a[0], 0, a[2]], uvScale: 1 });
  }
  const drawn = kit.pack(ALDOUS_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the herding sigil, the rift with its veins, the mummy gates and the way out. */
export function buildAldousDressing() {
  const kit = createMeshKit();
  disc(kit, ALDOUS_PIC.sigil, PEN_AT, PEN_R + 0.25);
  // The rift on the north wall, veins spreading from it.
  const [rx, , rz] = RIFT_AT;
  kit.quad(ALDOUS_PIC.vein, [rx - 5, 0.01, rz - 0.3], [rx + 5, 0.01, rz - 0.3], [rx + 5, WALL_H, rz - 0.3], [rx - 5, WALL_H, rz - 0.3], [0, 0, 1], true, [[0, 2.4], [4, 2.4], [4, 0], [0, 0]]);
  kit.quad(ALDOUS_PIC.rift, [rx - 1.4, 0.05, rz], [rx + 1.4, 0.05, rz], [rx + 1.4, 4.6, rz], [rx - 1.4, 4.6, rz], [0, 0, 1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // The mummy gates: dark arches a hand in front of the wall, framed in stone.
  for (let g = 0; g < MUMMY_GATES; g++) {
    const p = gateAt(g), a = Math.atan2(p[2] - CZ, p[0] - CX), c = Math.cos(a), s = Math.sin(a), r = HALL_R - 0.05, w = 1.1;
    const at = (/** @type {number} */ side, /** @type {number} */ y) => [CX + c * r - s * side, y, CZ + s * r + c * side];
    kit.quad(ALDOUS_PIC.gate, at(-w, 0), at(w, 0), at(w, 2.8), at(-w, 2.8), [-c, 0, -s], true);
    kit.quad(ALDOUS_PIC.stone, at(-w - 0.35, 2.8), at(w + 0.35, 2.8), at(w + 0.35, 3.3), at(-w - 0.35, 3.3), [-c, 0, -s], true);
  }
  // The way out on the south wall.
  const [ex, , ez] = ALDOUS_EXIT_AT, hw = ALDOUS_EXIT.w / 2;
  kit.quad(ALDOUS_PIC.door, [ex - hw, 0, ez - 0.02], [ex + hw, 0, ez - 0.02], [ex + hw, ALDOUS_EXIT.h, ez - 0.02], [ex - hw, ALDOUS_EXIT.h, ez - 0.02], [0, 0, -1], true);
  for (const x of [ex - hw - 0.3, ex + hw]) kit.box(ALDOUS_PIC.stone, [x, 0, ez - 0.35], [x + 0.3, ALDOUS_EXIT.h + 0.3, ez + 0.05]);
  kit.box(ALDOUS_PIC.stone, [ex - hw - 0.3, ALDOUS_EXIT.h, ez - 0.35], [ex + hw + 0.3, ALDOUS_EXIT.h + 0.3, ez + 0.05]);
  return kit.pack(ALDOUS_ART);
}

/** A chain across the hall along +x, centred at the origin, links alternating flat and upright. `sag` drops its middle. */
export function buildAldousChain(sag = 0) {
  const kit = createMeshKit(), len = 2 * ANCHOR_R, n = Math.round(len / 0.32);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * (len / n), u = x / (len / 2), y = -sag * (1 - u * u), w = 0.06, l = 0.2;
    if (i % 2) kit.box(ALDOUS_PIC.iron, [x - l, y - w, -0.02], [x + l, y + w, 0.02], { uvScale: 2 });
    else kit.box(ALDOUS_PIC.iron, [x - l, y - 0.02, -w], [x + l, y + 0.02, w], { uvScale: 2 });
  }
  return kit.pack(ALDOUS_ART);
}

/** The Wabbajack: a twisted shaft, three prongs and a red star between them; its foot at the origin, standing up. */
export function buildWabbajack() {
  const kit = createMeshKit(), H = 1.9;
  /** @type {number[][]} */ const path = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; path.push([Math.sin(t * 9) * 0.03, t * H, Math.cos(t * 9) * 0.03]); }
  kit.sweep(ALDOUS_PIC.staff, [[-0.035, -0.035], [0.035, -0.035], [0.035, 0.035], [-0.035, 0.035]], path, { uvScale: 2 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2, o = [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16];
    kit.sweep(ALDOUS_PIC.staff, [[-0.025, -0.025], [0.025, -0.025], [0.025, 0.025], [-0.025, 0.025]], [[0, H, 0], [o[0] * 0.8, H + 0.12, o[2] * 0.8], [o[0], H + 0.3, o[2]], [o[0] * 0.6, H + 0.42, o[2] * 0.6]], { uvScale: 2 });
  }
  kit.lathe(ALDOUS_PIC.star, [[0.001, H + 0.38], [0.11, H + 0.24], [0.001, H + 0.1]], 5, { centre: [0, 0, 0], uvScale: 3 });
  return kit.pack(ALDOUS_ART);
}

/** A placement: at `p`, turned by `yaw` about up, tilted by `roll` about the turned x axis, scaled by `k`. */
export function poseMatrixInto(/** @type {Float32Array|number[]} */ m, /** @type {readonly number[]} */ p, yaw = 0, roll = 0, k = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  // R_y(yaw) * R_x(roll)
  m[0] = c * k; m[1] = 0; m[2] = -s * k; m[3] = 0;
  m[4] = s * sr * k; m[5] = cr * k; m[6] = c * sr * k; m[7] = 0;
  m[8] = s * cr * k; m[9] = -sr * k; m[10] = c * cr * k; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}

/** Chain k's matrix: its line across the hall at height y. */
export function chainMatrixInto(/** @type {Float32Array|number[]} */ m, /** @type {number} */ k, /** @type {number} */ y) {
  const a = CHAIN_ANGLES[k], c = Math.cos(a), s = Math.sin(a);
  m[0] = c; m[1] = 0; m[2] = s; m[3] = 0;
  m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
  m[8] = -s; m[9] = 0; m[10] = c; m[11] = 0;
  m[12] = CX; m[13] = y; m[14] = CZ; m[15] = 1;
  return m;
}
