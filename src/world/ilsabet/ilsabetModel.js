// @ts-check
// THE HEART: the made level's own models, with the pictures they wear (painted in code, as the other Legend arenas'
// are). The square of the dead city, its boarded houses, the rubble between them, the Heart's ring with its eight
// lantern posts, the dry fountain at its middle and the cellar hatches are one model, walked on; the haze, the roofs of
// the city beyond and Rodney's castle on the northern skyline are drawn only; the lanterns (lit and dark), the boards
// across each door and the lantern waiting behind each one are movers stood by systems/legend/ilsabetHost.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  HEART_CENTRE, SQUARE_R, HOUSE_R, HOUSE_ANGLES, DOOR_R, LAMP_POSTS, LAMP_H, LAMP_R, HIDES, HEART_EXIT_AT, HEART_EXIT,
} from '../../systems/legend/ilsabetLaw.js';

export const ILSABET_ART = 38790;
export const ILSABET_PIC = Object.freeze({
  cobble: 0, flags: 1, plaster: 2, timber: 3, roof: 4, doorway: 5, boards: 6, iron: 7, lampLit: 8, lampDark: 9, haze: 10,
  hatch: 11, rubble: 12, castle: 13, stone: 14,
});
const SIDE = 64;
export const SKY_R = 64;
/** How deep each house stands behind its front, and how wide its front is. */
export const HOUSE_DEPTH = 4.5;
export const HOUSE_HALF_W = 3.1;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function ilsabetPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Worn cobbles, grey with the haze's violet in the cracks.
  const cobble = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = y >> 3, cx = (x + (row % 2) * 4) >> 3, gx = (x + (row % 2) * 4) & 7, gy = y & 7;
    if (gx === 0 || gy === 0) return [44, 38, 52];
    const v = 84 + hash(cx, row) * 34 + hash(x, y) * 10, edge = gx === 1 || gy === 1 ? 10 : 0;
    return [v + edge, v * 0.97 + edge, v * 1.04 + edge];
  };
  // The Heart's ring: big pale flags, laid in a circle.
  const flags = (/** @type {number} */ x, /** @type {number} */ y) => {
    const j = y % 32 < 1 || (x + (y >> 5) * 16) % 32 < 1;
    if (j) return [70, 64, 72];
    const v = 128 + hash((x + (y >> 5) * 16) >> 5, y >> 5) * 26 + hash(x, y) * 8; return [v, v * 0.96, v * 0.9];
  };
  // Grimy plaster between dark timbers.
  const plaster = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 4 || x > 59 || y < 3) return [52, 40, 32];
    const stain = Math.max(0, (y - 30) / 34) * 30, v = 128 + hash(x >> 1, y >> 1) * 18 - stain;
    return [v, v * 0.94, v * 0.84];
  };
  const timber = (/** @type {number} */ x, /** @type {number} */ y) => { const grain = Math.sin(y * 0.4 + hash(x >> 3, 1) * 6) * 8, v = 56 + grain + hash(x, y) * 10; return [v, v * 0.78, v * 0.6]; };
  const roof = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = y >> 3, j = (y & 7) === 0 || ((x + (row % 2) * 6) % 12) === 0;
    const v = j ? 30 : 54 + hash((x + (row % 2) * 6) / 12 | 0, row) * 20; return [v * 0.9, v * 0.92, v * 1.08];
  };
  // A broken-open doorway: the dark of a house with a little warm light far inside.
  const doorway = (/** @type {number} */ x, /** @type {number} */ y) => { const glow = Math.max(0, 1 - Math.hypot(x - 32, y - 44) / 26); return [14 + glow * 60, 10 + glow * 38, 12 + glow * 16]; };
  // Planks nailed across: three boards on a dark gap.
  const boards = (/** @type {number} */ x, /** @type {number} */ y) => {
    const d1 = Math.abs((y - 12) - (x - 32) * 0.18) < 6, d2 = Math.abs((y - 32) + (x - 32) * 0.22) < 6, d3 = Math.abs((y - 52) - (x - 32) * 0.12) < 6;
    if (!(d1 || d2 || d3)) return [16, 12, 12];
    const nail = (x === 8 || x === 56) && (Math.abs(y - 12) < 2 || Math.abs(y - 32) < 2 || Math.abs(y - 52) < 2);
    if (nail) return [40, 40, 44];
    const v = 92 + Math.sin(x * 0.5 + y) * 6 + hash(x, y) * 14; return [v, v * 0.76, v * 0.56];
  };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 34 + hash(x, y) * 10 + (x % 16 < 2 ? 10 : 0); return [v, v * 0.98, v * 1.05]; };
  // A lit lantern: warm panes in an iron frame. A dark one: the same frame over cold glass.
  const frame = (/** @type {number} */ x, /** @type {number} */ y) => x < 5 || x > 58 || y < 5 || y > 58 || Math.abs(x - 32) < 3;
  const lampLit = (/** @type {number} */ x, /** @type {number} */ y) => { if (frame(x, y)) return [46, 38, 30]; const k = 1 - Math.hypot(x - 32, y - 36) / 40; return [255, 190 + 60 * k, 90 + 120 * k * k]; };
  const lampDark = (/** @type {number} */ x, /** @type {number} */ y) => (frame(x, y) ? [40, 36, 34] : [36 + hash(x, y) * 8, 38, 52]);
  // The haze: violet-grey, heavier at its foot.
  const haze = (/** @type {number} */ x, /** @type {number} */ y) => { const k = y / 63, s = Math.sin(x * 0.1 + Math.sin(y * 0.17) * 2) * 0.5 + 0.5; return [60 + k * 54 + s * 14, 48 + k * 40 + s * 8, 78 + k * 60 + s * 18]; };
  const hatch = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 3 || x > 60 || y < 3 || y > 60 || Math.abs(y - 32) < 2) return [36, 30, 26];
    const v = 70 + Math.sin(x * 0.7) * 6 + hash(x >> 3, y) * 12; return [v, v * 0.8, v * 0.6];
  };
  const rubble = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 62 + hash(x >> 2, y >> 2) * 40 + hash(x, y) * 8; return [v * 0.95, v * 0.9, v]; };
  // Rodney's castle: black stone with one lit window high up.
  const castle = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (Math.abs(x - 40) < 3 && Math.abs(y - 14) < 4) return [255, 120, 200];
    const v = 20 + hash(x >> 2, y >> 1) * 10; return [v, v * 0.9, v * 1.2];
  };
  const stone = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 12), j = y % 12 < 1 || (x + row * 11) % 22 < 1, v = 100 + hash((x + row * 11) / 22 | 0, row) * 24 + hash(x, y) * 8;
    return j ? [54, 50, 56] : [v * 0.95, v * 0.93, v * 0.96];
  };
  return {
    [ILSABET_PIC.cobble]: make(cobble), [ILSABET_PIC.flags]: make(flags), [ILSABET_PIC.plaster]: make(plaster), [ILSABET_PIC.timber]: make(timber),
    [ILSABET_PIC.roof]: make(roof), [ILSABET_PIC.doorway]: make(doorway), [ILSABET_PIC.boards]: make(boards), [ILSABET_PIC.iron]: make(iron),
    [ILSABET_PIC.lampLit]: make(lampLit), [ILSABET_PIC.lampDark]: make(lampDark), [ILSABET_PIC.haze]: make(haze), [ILSABET_PIC.hatch]: make(hatch),
    [ILSABET_PIC.rubble]: make(rubble), [ILSABET_PIC.castle]: make(castle), [ILSABET_PIC.stone]: make(stone),
  };
}

const [CX, , CZ] = HEART_CENTRE;
const P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];

/** A house of the square, its front toward the Heart at angle `deg`, with a boarded window or two and a door gap. */
function house(/** @type {any} */ kit, /** @type {number} */ deg, /** @type {number} */ i) {
  const a = (deg * Math.PI) / 180, ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux;
  const front = HOUSE_R - HOUSE_DEPTH / 2, back = HOUSE_R + HOUSE_DEPTH / 2, w = HOUSE_HALF_W, h = 5.2 + hash(i, 5) * 2.2;
  const at = (/** @type {number} */ r, /** @type {number} */ s, /** @type {number} */ y) => [CX + ux * r + tx * s, y, CZ + uz * r + tz * s];
  const inward = [-ux, 0, -uz];
  // The front: plaster round a door gap at the middle (the boards and the doorway are movers and a quad behind).
  const dw = 0.75, dh = 2.3;
  kit.quad(ILSABET_PIC.plaster, at(front, -w, 0), at(front, -dw, 0), at(front, -dw, h), at(front, -w, h), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  kit.quad(ILSABET_PIC.plaster, at(front, dw, 0), at(front, w, 0), at(front, w, h), at(front, dw, h), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  kit.quad(ILSABET_PIC.plaster, at(front, -dw, dh), at(front, dw, dh), at(front, dw, h), at(front, -dw, h), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // The doorway behind the boards, set back a little.
  kit.quad(ILSABET_PIC.doorway, at(front + 0.5, -dw, 0), at(front + 0.5, dw, 0), at(front + 0.5, dw, dh), at(front + 0.5, -dw, dh), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  for (const s of [-1, 1]) kit.quad(ILSABET_PIC.timber, at(front, s * dw, 0), at(front + 0.5, s * dw, 0), at(front + 0.5, s * dw, dh), at(front, s * dw, dh), [tx * -s, 0, tz * -s], true);
  // Timbers framing the front, a boarded window each side of the door, upstairs another.
  for (const s of [-w + 0.1, -dw - 0.1, dw + 0.1, w - 0.1]) kit.quad(ILSABET_PIC.timber, at(front - 0.04, s - 0.11, 0), at(front - 0.04, s + 0.11, 0), at(front - 0.04, s + 0.11, h), at(front - 0.04, s - 0.11, h), inward, true);
  kit.quad(ILSABET_PIC.timber, at(front - 0.04, -w, dh), at(front - 0.04, w, dh), at(front - 0.04, w, dh + 0.22), at(front - 0.04, -w, dh + 0.22), inward, true);
  for (const s of [-1, 1]) {
    const c = s * (w + dw) / 2;
    kit.quad(ILSABET_PIC.boards, at(front - 0.05, c - 0.6, 1.2), at(front - 0.05, c + 0.6, 1.2), at(front - 0.05, c + 0.6, 2.2), at(front - 0.05, c - 0.6, 2.2), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  kit.quad(ILSABET_PIC.boards, at(front - 0.05, -0.7, h - 2), at(front - 0.05, 0.7, h - 2), at(front - 0.05, 0.7, h - 0.8), at(front - 0.05, -0.7, h - 0.8), inward, true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // Sides and back, and a pitched roof running away from the square.
  kit.quad(ILSABET_PIC.plaster, at(front, -w, 0), at(front, -w, h), at(back, -w, h), at(back, -w, 0), [-tx, 0, -tz], true);
  kit.quad(ILSABET_PIC.plaster, at(front, w, 0), at(front, w, h), at(back, w, h), at(back, w, 0), [tx, 0, tz], true);
  const ridge = h + 2.2 + hash(i, 6) * 0.8;
  kit.quad(ILSABET_PIC.roof, at(front - 0.4, -w - 0.3, h), at(front - 0.4, w + 0.3, h), at(HOUSE_R, w + 0.3, ridge), at(HOUSE_R, -w - 0.3, ridge), [inward[0], 1, inward[2]], true);
  kit.quad(ILSABET_PIC.roof, at(back + 0.4, -w - 0.3, h), at(back + 0.4, w + 0.3, h), at(HOUSE_R, w + 0.3, ridge), at(HOUSE_R, -w - 0.3, ridge), [ux, 1, uz], true);
  for (const s of [-1, 1]) kit.tri(ILSABET_PIC.plaster, at(front, s * w, h), at(back, s * w, h), at(HOUSE_R, s * w, ridge), [tx * s, 0, tz * s], true);
}

/** The walked-on square, its houses, the rubble between them, the ring, the posts, the fountain and the hatches, with `tris`. */
export function buildIlsabetFloor() {
  const kit = createMeshKit(), n = 64, R = HOUSE_R + HOUSE_DEPTH;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, c = [CX, 0, CZ];
    const uv = (/** @type {number[]} */ p) => [p[0] / 2, p[2] / 2];
    kit.tri(ILSABET_PIC.cobble, c, P(a1, R), P(a0, R), [0, 1, 0], true, uv(c), uv(P(a1, R)), uv(P(a0, R)));
    // The Heart's ring of pale flags, a hand above the cobbles.
    kit.quad(ILSABET_PIC.flags, P(a0, LAMP_R - 0.9, 0.02), P(a1, LAMP_R - 0.9, 0.02), P(a1, LAMP_R + 0.9, 0.02), P(a0, LAMP_R + 0.9, 0.02), [0, 1, 0], true);
  }
  HOUSE_ANGLES.forEach((d, i) => house(kit, d, i));
  // Rubble heaped across the gaps between the houses, so the square is closed; the south gap is Ysmay's door.
  for (let g = 0; g < 8; g++) {
    const a = (g * 45 * Math.PI) / 180;
    if (g === 2) continue;
    for (let j = -2; j <= 2; j++) {
      const p = P(a + j * 0.045, SQUARE_R + 1.4 + hash(g, j + 5) * 0.6), s = 0.8 + hash(g, j + 9) * 0.5, hh = 1.1 + hash(g, j + 13) * 1.6;
      kit.box(ILSABET_PIC.rubble, [p[0] - s, 0, p[2] - s], [p[0] + s, hh, p[2] + s], { uvScale: 0.5 });
    }
  }
  // The lantern posts: an iron post on a footing, its lantern set on top (a mover).
  for (const p of LAMP_POSTS) {
    kit.box(ILSABET_PIC.iron, [p[0] - 0.07, 0, p[2] - 0.07], [p[0] + 0.07, LAMP_H - 0.24, p[2] + 0.07], { uvScale: 1 });
    kit.box(ILSABET_PIC.iron, [p[0] - 0.2, LAMP_H - 0.3, p[2] - 0.2], [p[0] + 0.2, LAMP_H - 0.24, p[2] + 0.2], { uvScale: 1 });
    kit.box(ILSABET_PIC.iron, [p[0] - 0.2, 0, p[2] - 0.2], [p[0] + 0.2, 0.2, p[2] + 0.2], { uvScale: 1 });
  }
  // The dry fountain at the Heart: a low round basin, kept low so whoever stands in it shows above it.
  kit.lathe(ILSABET_PIC.stone, [[1.9, 0], [1.9, 0.45], [1.6, 0.5], [1.5, 0.2], [0.3, 0.2], [0.3, 0.9], [0.001, 0.95]], 24, { centre: [CX, 0, CZ], uvScale: 0.5 });
  // The cellar hatches, with crates and a barrel beside each.
  for (const h of HIDES) {
    const a = Math.atan2(h[2] - CZ, h[0] - CX), tx = -Math.sin(a), tz = Math.cos(a), ux = Math.cos(a), uz = Math.sin(a);
    const c = (/** @type {number} */ s, /** @type {number} */ r) => [h[0] + tx * s + ux * r, 0.03, h[2] + tz * s + uz * r];
    kit.quad(ILSABET_PIC.hatch, c(-0.8, -0.6), c(0.8, -0.6), c(0.8, 0.6), c(-0.8, 0.6), [0, 1, 0], true);
    for (const [s, r, k] of [[1.6, 0.4, 0.45], [1.7, -0.6, 0.35], [-1.6, 0.2, 0.4]]) {
      const q = c(s, r);
      kit.box(ILSABET_PIC.timber, [q[0] - k, 0, q[2] - k], [q[0] + k, k * 2, q[2] + k], { uvScale: 1 });
    }
  }
  // Ysmay's door: a frame of stone in the south gap, rubble behind it.
  const [ex, , ez] = HEART_EXIT_AT, hw = HEART_EXIT.w / 2;
  kit.box(ILSABET_PIC.stone, [ex - hw - 0.4, 0, ez - 0.3], [ex - hw, HEART_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(ILSABET_PIC.stone, [ex + hw, 0, ez - 0.3], [ex + hw + 0.4, HEART_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(ILSABET_PIC.stone, [ex - hw - 0.4, HEART_EXIT.h, ez - 0.3], [ex + hw + 0.4, HEART_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(ILSABET_PIC.rubble, [ex - hw - 3, 0, ez + 0.3], [ex + hw + 3, 3.4, ez + 1.2]);
  const drawn = kit.pack(ILSABET_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the haze, the roofs of the city beyond, Rodney's castle to the north, and Ysmay's door. */
export function buildIlsabetDressing() {
  const kit = createMeshKit();
  kit.lathe(ILSABET_PIC.haze, [[0.001, SKY_R * 0.55], [SKY_R * 0.6, SKY_R * 0.42], [SKY_R * 0.92, SKY_R * 0.15], [SKY_R, -3]], 40, { centre: [CX, 0, CZ], uvScale: 0.1 });
  // The city beyond: roofs crowding behind the square's houses, darker the farther they stand.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + hash(i, 1) * 0.1, r = HOUSE_R + 8 + hash(i, 2) * 12, w = 2.5 + hash(i, 3) * 2, h = 6 + hash(i, 4) * 9;
    const p = P(a, r);
    kit.box(ILSABET_PIC.roof, [p[0] - w, -1, p[2] - w], [p[0] + w, h, p[2] + w], { uvScale: 0.25 });
  }
  // Rodney's castle on the northern skyline, where the next chapter goes.
  const k = [CX, 0, CZ - 52];
  kit.box(ILSABET_PIC.castle, [k[0] - 10, -1, k[2] - 4], [k[0] + 10, 18, k[2] + 4], { uvScale: 0.12 });
  for (const [dx, h, w] of [[-9, 30, 2.6], [9, 27, 2.4], [-2, 38, 3.2], [4, 33, 2]]) kit.box(ILSABET_PIC.castle, [k[0] + dx - w, -1, k[2] - w], [k[0] + dx + w, h, k[2] + w], { uvScale: 0.12 });
  const [ex, , ez] = HEART_EXIT_AT, hw = HEART_EXIT.w / 2;
  kit.quad(ILSABET_PIC.doorway, [ex - hw, 0, ez - 0.31], [ex + hw, 0, ez - 0.31], [ex + hw, HEART_EXIT.h, ez - 0.31], [ex - hw, HEART_EXIT.h, ez - 0.31], [0, 0, -1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(ILSABET_ART);
}

/** A lantern, its middle at the origin: a small box of panes under a cap, lit or dark by the picture. */
export function buildIlsabetLantern(/** @type {number} */ pic) {
  const kit = createMeshKit(), w = 0.16, h = 0.24;
  kit.box(pic, [-w, -h, -w], [w, h, w], { uvScale: 1 });
  kit.box(ILSABET_PIC.iron, [-w - 0.03, h, -w - 0.03], [w + 0.03, h + 0.06, w + 0.03], { uvScale: 1 });
  kit.box(ILSABET_PIC.iron, [-0.03, h + 0.06, -0.03], [0.03, h + 0.2, 0.03], { uvScale: 1 });
  return kit.pack(ILSABET_ART);
}

/** The boards nailed across a door, facing -z from the origin (turned to face the Heart by the host). */
export function buildIlsabetBoards() {
  const kit = createMeshKit(), w = 0.85, h = 2.35;
  for (const d of [1, -1]) kit.quad(ILSABET_PIC.boards, [-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0], [0, 0, -d], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(ILSABET_ART);
}

/** Where each door's boards stand and which way they face, as [x, y, z, yaw] (yaw turns -z toward the Heart). */
export const DOOR_BOARDS = Object.freeze(HOUSE_ANGLES.map((d) => {
  const a = (d * Math.PI) / 180, r = HOUSE_R - HOUSE_DEPTH / 2 - 0.06;
  return Object.freeze([CX + Math.cos(a) * r, 0, CZ + Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a))]);
}));
/** Where the lantern left behind each door waits, just inside it. */
export const DOOR_LANTERNS = Object.freeze(HOUSE_ANGLES.map((d) => {
  const a = (d * Math.PI) / 180, r = HOUSE_R - HOUSE_DEPTH / 2 + 0.25;
  return Object.freeze([CX + Math.cos(a) * r, 0.5, CZ + Math.sin(a) * r]);
}));
/** Where a post's lantern stands: on top of the post. */
export const POST_LANTERNS = Object.freeze(LAMP_POSTS.map((p) => Object.freeze([p[0], LAMP_H, p[2]])));

/** A translation, uniform scale `k` and turn `yaw` about up into m. */
export function placeInto(/** @type {Float32Array|number[]} */ m, /** @type {readonly number[]} */ p, k = 1, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  m[0] = c * k; m[1] = 0; m[2] = -s * k; m[3] = 0;
  m[4] = 0; m[5] = k; m[6] = 0; m[7] = 0;
  m[8] = s * k; m[9] = 0; m[10] = c * k; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}

export { DOOR_R };
