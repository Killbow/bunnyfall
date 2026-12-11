// @ts-check
// GRIMSBANE'S DEEP HALL: the made level's own models, with the small pictures they wear (painted in code, as the
// orrery's brass and James's timber are). The hall (floor, wall, ceiling, the rock buttresses between the bays, every
// bay's mouth set and shore post, the hoist, the timber stack and the ore heap) is one walked-on model; the lamps'
// cages, the crew's names and the way out are a second, drawn only. Each bay's braces, cracks, rubble, flame and laid
// ore are movers stood by systems/legend/huldaHost.js, shown and hidden as the fight goes.
import { createMeshKit } from '../eliteGates/meshKit.js';
import {
  HULDA_CENTRE, HALL_R, BAY_R, CEIL_H, BAYS, BAY_HALF, BUTTRESS_HALF, POST_R, LAMP_R, LAMP_SIDE, LAMP_Y, TIMBER_AT, ORE_AT,
  HULDA_EXIT_AT, HULDA_EXIT, NAMES_BAY, bayAngle, bayPoint,
} from '../../systems/legend/huldaLaw.js';

export const HULDA_ART = 38740;
export const HULDA_PIC = Object.freeze({
  floor: 0, rock: 1, timber: 2, plank: 3, iron: 4, flame: 5, ore: 6, rubble: 7, crack: 8, names: 9, door: 10, rope: 11,
  // The bays' tally boards, one to six strokes cut into a plank: the numbers the plate's meters carry.
  tally: 12,
});
const SIDE = 64;
/** The ceiling rises to the shaft at the middle, where the hoist's rope goes up into the dark. */
export const SHAFT_R = 1.6;
export const CEIL_RISE = 2.5;
/** The mouth of every bay: two posts and a lintel just past the open floor. */
export const MOUTH_R = HALL_R + 0.6;
export const LINTEL_Y = 4.4;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));
const smooth = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) => {
  const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
  const w = (/** @type {number} */ a, /** @type {number} */ b) => hash(((a % (SIDE / s)) + SIDE) % (SIDE / s) | 0, ((b % (SIDE / s)) + SIDE) % (SIDE / s) | 0);
  const a = w(x0, y0), b = w(x0 + 1, y0), c = w(x0, y0 + 1), d = w(x0 + 1, y0 + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** The painted pictures, 64 px square, tiling. */
export function huldaPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Packed earth and gravel.
  const floor = (/** @type {number} */ x, /** @type {number} */ y) => {
    const n = smooth(x, y, 8) * 0.6 + hash(x, y) * 0.4, g = hash(x >> 1, y >> 1);
    const base = 58 + n * 30;
    if (g > 0.93) return [base + 40, base + 34, base + 26];
    return [base, base * 0.86, base * 0.7];
  };
  // Layered rock: strata that waver, a darker seam and fine grit.
  const rock = (/** @type {number} */ x, /** @type {number} */ y) => {
    const band = Math.sin((y + smooth(x, 0, 16) * 10) * 0.42) * 0.5 + 0.5, n = smooth(x, y, 8) * 0.5 + hash(x, y) * 0.25;
    const v = 46 + band * 18 + n * 28;
    return [v * 1.02, v * 0.92, v * 0.8];
  };
  // Timber: a grain along the post, with knots.
  const wood = (/** @type {number[]} */ b) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const grain = Math.sin(x * 0.9 + smooth(0, y, 16) * 6) * 0.5 + 0.5, knot = Math.hypot(((x + 8) % 32) - 16, ((y + 20) % 48) - 24) < 2.5 ? -30 : 0;
    const v = grain * 22 + hash(x, y) * 10 + knot;
    return [b[0] + v, b[1] + v * 0.8, b[2] + v * 0.6];
  };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 34 + hash(x, y) * 16 + smooth(x, y, 8) * 14; return [v, v * 0.95, v * 0.9]; };
  const glow = (/** @type {number[]} */ core, /** @type {number[]} */ rim) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const r = Math.hypot(x - 31.5, y - 31.5) / 32, k = Math.max(0, 1 - r);
    return core.map((c, i) => rim[i] + (c - rim[i]) * k * k);
  };
  // Ore: dark rock with copper and a few bright glints.
  const ore = (/** @type {number} */ x, /** @type {number} */ y) => {
    const g = hash(x >> 1, y >> 1), r = rock(x, y);
    if (g > 0.9) return [210, 150, 70];
    if (g > 0.8) return [140, 82, 44];
    return r.map((c) => c * 0.75);
  };
  // Rubble: blocks with dark gaps.
  const rubble = (/** @type {number} */ x, /** @type {number} */ y) => {
    const cx = (x + (y >> 4) * 7) % 16, cy = y % 16, gap = cx < 1 || cy < 1;
    const v = gap ? 18 : 52 + hash(x >> 4, y >> 4) * 30 + hash(x, y) * 10;
    return [v, v * 0.9, v * 0.78];
  };
  // A bay about to go: dark rock split by glowing cracks.
  const crack = (/** @type {number} */ x, /** @type {number} */ y) => {
    const line = Math.abs(Math.sin(x * 0.19 + Math.sin(y * 0.15) * 2.2) * 30 - (y - 32) * 0.5);
    const line2 = Math.abs(x - 32 + Math.sin(y * 0.3) * 6 + (y > 40 ? (y - 40) * 0.7 : 0));
    const k = Math.max(line < 1.6 ? 1 - line / 1.6 : 0, line2 < 1.4 ? 1 - line2 / 1.4 : 0);
    const r = rock(x, y).map((c) => c * 0.6);
    return [r[0] + k * 230, r[1] + k * 110, r[2] + k * 30];
  };
  // The crew's names: rows of cut marks, and under them a staff-shaped hollow with a sigil in it.
  const names = (/** @type {number} */ x, /** @type {number} */ y) => {
    const r = rock(x, y);
    const row = y < 34 && y % 6 < 2 && x > 4 && x < 60 && hash(x >> 1, y >> 2) > 0.3;
    const staff = y > 38 && y < 60 && Math.abs(x - 32 + (y - 38) * 0.05) < 1.6;
    const head = Math.hypot(x - 32, y - 41) < 4.5 && Math.hypot(x - 32, y - 41) > 2.8;
    const sigil = Math.abs(Math.hypot(x - 32, y - 52) - 3.5) < 0.8 || (Math.abs(x - 32) < 0.7 && y > 47 && y < 57);
    if (sigil) return [170, 120, 210];
    if (row || staff || head) return r.map((c) => c * 0.35);
    return r.map((c) => c * 1.08);
  };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => { const v = (hash(x >> 2, y) - 0.5) * 8; return [12 + v, 10 + v, 8 + v + (63 - y) * 0.2]; };
  // A tally board: n strokes cut deep into a pale plank, the fifth across the first four.
  const tally = (/** @type {number} */ n) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const b = wood([168, 128, 76])(x, y), inside = y > 14 && y < 50;
    const strokes = Math.min(4, n), first = 32 - (strokes - 1) * 5;
    let cut = false;
    for (let i = 0; i < strokes; i++) if (inside && Math.abs(x - (first + i * 10)) < 2) cut = true;
    if (n >= 5 && Math.abs((y - 32) + (x - 32) * 0.55) < 2 && x > first - 6 && x < first + 36) cut = true;
    if (n >= 6 && inside && Math.abs(x - (first + 44 - 2)) < 2) cut = true;
    return cut ? b.map((c) => c * 0.3) : b;
  };
  const rope = (/** @type {number} */ x, /** @type {number} */ y) => { const v = Math.sin((x + y) * 0.8) * 14 + hash(x, y) * 10; return [150 + v, 118 + v, 74 + v]; };
  return {
    [HULDA_PIC.floor]: make(floor),
    [HULDA_PIC.rock]: make(rock),
    [HULDA_PIC.timber]: make(wood([92, 62, 34])),
    [HULDA_PIC.plank]: make(wood([150, 110, 62])),
    [HULDA_PIC.iron]: make(iron),
    [HULDA_PIC.flame]: make(glow([255, 246, 200], [255, 150, 40])),
    [HULDA_PIC.ore]: make(ore),
    [HULDA_PIC.rubble]: make(rubble),
    [HULDA_PIC.crack]: make(crack),
    [HULDA_PIC.names]: make(names),
    [HULDA_PIC.door]: make(door),
    [HULDA_PIC.rope]: make(rope),
    ...Object.fromEntries(Array.from({ length: BAYS }, (_, i) => [HULDA_PIC.tally + i, make(tally(i + 1))])),
  };
}

const [CX, , CZ] = HULDA_CENTRE;
const polar = (/** @type {number} */ a, /** @type {number} */ r) => [CX + Math.cos(a) * r, CZ + Math.sin(a) * r];
/** A post from the floor to `top`, square, `w` wide, standing at [x, z]. */
const post = (/** @type {any} */ kit, /** @type {number} */ pic, /** @type {number[]} */ at, /** @type {number} */ top, w = 0.36) =>
  kit.box(pic, [at[0] - w / 2, 0, at[1] - w / 2], [at[0] + w / 2, top, at[1] + w / 2], { uvScale: 0.6 });
/** A beam between two points on the floor plan at height y, `w` thick. */
const beam = (/** @type {any} */ kit, /** @type {number} */ pic, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ y, w = 0.32) =>
  kit.extrude(pic, [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]], [a[0], y, a[1]], [b[0], y, b[1]], { uvScale: 0.6 });

/** The walked-on hall, with `tris` for the collider. */
export function buildHuldaHall() {
  const kit = createMeshKit(), SEG = 96, TILE = 4, centre = [CX, 0, CZ];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2, R = BAY_R + 0.5;
    const p0 = [CX + Math.cos(a0) * R, 0, CZ + Math.sin(a0) * R], p1 = [CX + Math.cos(a1) * R, 0, CZ + Math.sin(a1) * R];
    const uv = (/** @type {number[]} */ p) => [p[0] / TILE, p[2] / TILE];
    kit.tri(HULDA_PIC.floor, centre, p0, p1, [0, 1, 0], true, uv(centre), uv(p0), uv(p1));
  }
  // The back wall, facing in; the ceiling, rising to the shaft; the shaft going up out of sight.
  kit.lathe(HULDA_PIC.rock, [[BAY_R, CEIL_H], [BAY_R, 0]], SEG, { centre, uvScale: 0.35 });
  kit.lathe(HULDA_PIC.rock, [[SHAFT_R, CEIL_H + CEIL_RISE], [HALL_R * 0.6, CEIL_H + CEIL_RISE * 0.55], [BAY_R, CEIL_H]], SEG, { centre, uvScale: 0.3 });
  kit.lathe(HULDA_PIC.rock, [[SHAFT_R, CEIL_H + 30], [SHAFT_R, CEIL_H + CEIL_RISE]], 16, { centre, uvScale: 0.3 });
  // The buttresses between the bays: rock from the open floor's edge back into the wall.
  for (let j = 0; j < BAYS; j++) {
    const c = bayAngle(j) + Math.PI / BAYS, n = 4;
    /** @type {number[][]} */ const poly = [];
    for (let i = 0; i <= n; i++) poly.push(polar(c - BUTTRESS_HALF + (2 * BUTTRESS_HALF * i) / n, HALL_R));
    for (let i = n; i >= 0; i--) poly.push(polar(c - BUTTRESS_HALF * 1.15 + (2.3 * BUTTRESS_HALF * i) / n, BAY_R + 0.4));
    kit.prism(HULDA_PIC.rock, poly, 0, CEIL_H + 0.6, { top: false, uvScale: 0.35 });
  }
  // Each bay: a mouth set (two posts and a lintel) and the shore post with its cap board against the roof.
  for (let k = 0; k < BAYS; k++) {
    const a = bayAngle(k), half = MOUTH_R * Math.tan(BAY_HALF) - 0.5;
    const L = bayPoint(k, MOUTH_R, 0, -half), R = bayPoint(k, MOUTH_R, 0, half);
    post(kit, HULDA_PIC.timber, [L[0], L[2]], LINTEL_Y, 0.42);
    post(kit, HULDA_PIC.timber, [R[0], R[2]], LINTEL_Y, 0.42);
    beam(kit, HULDA_PIC.timber, [L[0], L[2]], [R[0], R[2]], LINTEL_Y + 0.2, 0.42);
    const P = bayPoint(k, POST_R, 0), capL = bayPoint(k, POST_R, 0, -2.2), capR = bayPoint(k, POST_R, 0, 2.2), roof = CEIL_H - 0.25;
    post(kit, HULDA_PIC.timber, [P[0], P[2]], roof, 0.4);
    beam(kit, HULDA_PIC.timber, [capL[0], capL[2]], [capR[0], capR[2]], roof + 0.05, 0.3);
    // Rails out of the bay towards the middle, for the carts that are long gone.
    for (const side of [-0.55, 0.55]) {
      const r0 = bayPoint(k, MOUTH_R - 4, 0, side), r1 = bayPoint(k, BAY_R - 0.6, 0, side);
      kit.extrude(HULDA_PIC.iron, [[-0.05, 0], [0.05, 0], [0.05, 0.08], [-0.05, 0.08]], [r0[0], 0, r0[2]], [r1[0], 0, r1[2]], { caps: false, uvScale: 1 });
    }
    void a;
  }
  // The hoist at the middle: four legs, a crossbeam and the drum over the shaft.
  const legs = [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]];
  for (const [x, z] of legs) post(kit, HULDA_PIC.timber, [CX + x, CZ + z], 5.2, 0.34);
  beam(kit, HULDA_PIC.timber, [CX - 1.6, CZ - 1.4], [CX + 1.6, CZ - 1.4], 5.3);
  beam(kit, HULDA_PIC.timber, [CX - 1.6, CZ + 1.4], [CX + 1.6, CZ + 1.4], 5.3);
  kit.extrude(HULDA_PIC.timber, Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * Math.PI * 2) * 0.45, Math.sin((i / 10) * Math.PI * 2) * 0.45]), [CX, 5.6, CZ - 1.4], [CX, 5.6, CZ + 1.4], { uvScale: 0.6 });
  // The timber stack: planks crosswise, three courses.
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) {
    const y = c * 0.2, along = c % 2 === 0, o = (i - 1.5) * 0.4;
    const lo = along ? [TIMBER_AT[0] - 1.3, y, TIMBER_AT[2] + o - 0.16] : [TIMBER_AT[0] + o - 0.16, y, TIMBER_AT[2] - 1.3];
    const hi = along ? [TIMBER_AT[0] + 1.3, y + 0.18, TIMBER_AT[2] + o + 0.16] : [TIMBER_AT[0] + o + 0.16, y + 0.18, TIMBER_AT[2] + 1.3];
    kit.box(HULDA_PIC.plank, lo, hi, { uvScale: 0.7 });
  }
  // The ore heap: a low lumpy cone.
  kit.lathe(HULDA_PIC.ore, [[0.001, 1.1], [0.6, 0.95], [1.1, 0.55], [1.5, 0.12], [1.6, 0]], 14, { centre: [ORE_AT[0], 0, ORE_AT[2]], uvScale: 0.7 });
  const drawn = kit.pack(HULDA_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the lamps' chains and cages, the crew's names, the hoist's rope and bucket, the way out. */
export function buildHuldaDressing() {
  const kit = createMeshKit();
  for (let k = 0; k < BAYS; k++) {
    const L = bayPoint(k, LAMP_R, 0, LAMP_SIDE), top = LINTEL_Y + 0.1, cage = 0.22;
    kit.box(HULDA_PIC.iron, [L[0] - 0.03, LAMP_Y + cage, L[2] - 0.03], [L[0] + 0.03, top, L[2] + 0.03], { uvScale: 2 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.box(HULDA_PIC.iron, [L[0] + dx * cage - 0.025, LAMP_Y - cage, L[2] + dz * cage - 0.025], [L[0] + dx * cage + 0.025, LAMP_Y + cage, L[2] + dz * cage + 0.025], { uvScale: 2 });
    kit.box(HULDA_PIC.iron, [L[0] - cage - 0.03, LAMP_Y + cage, L[2] - cage - 0.03], [L[0] + cage + 0.03, LAMP_Y + cage + 0.06, L[2] + cage + 0.03], { uvScale: 2 });
    kit.box(HULDA_PIC.iron, [L[0] - cage - 0.03, LAMP_Y - cage - 0.06, L[2] - cage - 0.03], [L[0] + cage + 0.03, LAMP_Y - cage, L[2] + cage + 0.03], { uvScale: 2 });
  }
  // Each bay's tally board, nailed to its lintel facing the middle.
  for (let k = 0; k < BAYS; k++) {
    const a = bayAngle(k), c = Math.cos(a), s = Math.sin(a), r = MOUTH_R - 0.24, w = 0.55, y0 = LINTEL_Y - 0.15, y1 = LINTEL_Y + 0.55;
    const at = (/** @type {number} */ side, /** @type {number} */ y) => [CX + c * r - s * side, y, CZ + s * r + c * side];
    kit.quad(HULDA_PIC.tally + k, at(w, y0), at(-w, y0), at(-w, y1), at(w, y1), [-c, 0, -s], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  // The names on the far bay's back wall, a hand in front of the rock.
  const a = bayAngle(NAMES_BAY), c = Math.cos(a), s = Math.sin(a), r = BAY_R - 0.06, w = 2.6;
  const at = (/** @type {number} */ side, /** @type {number} */ y) => [CX + c * r - s * side, y, CZ + s * r + c * side];
  kit.quad(HULDA_PIC.names, at(-w, 0.4), at(w, 0.4), at(w, 4.6), at(-w, 4.6), [-c, 0, -s], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // The rope up the shaft and the bucket hanging on it.
  kit.box(HULDA_PIC.rope, [CX - 0.04, 2.2, CZ - 0.04], [CX + 0.04, CEIL_H + 20, CZ + 0.04], { uvScale: 2 });
  kit.lathe(HULDA_PIC.timber, [[0.001, 1.4], [0.42, 1.4], [0.36, 2.2], [0.001, 2.2]], 10, { centre: [CX, 0, CZ], uvScale: 0.8 });
  // The way out: a dark tunnel mouth framed in timber.
  const [ex, , ez] = HULDA_EXIT_AT, hw = HULDA_EXIT.w / 2;
  kit.quad(HULDA_PIC.door, [ex - hw, 0, ez - 0.02], [ex + hw, 0, ez - 0.02], [ex + hw, HULDA_EXIT.h, ez - 0.02], [ex - hw, HULDA_EXIT.h, ez - 0.02], [0, 0, -1], true);
  for (const x of [ex - hw - 0.3, ex + hw]) kit.box(HULDA_PIC.timber, [x, 0, ez - 0.35], [x + 0.3, HULDA_EXIT.h + 0.3, ez + 0.05]);
  kit.box(HULDA_PIC.timber, [ex - hw - 0.3, HULDA_EXIT.h, ez - 0.35], [ex + hw + 0.3, HULDA_EXIT.h + 0.3, ez + 0.05]);
  return kit.pack(HULDA_ART);
}

// ---- the movers, each in a bay's own frame: x out along the bay's axis from the shore post's foot, z across it.

/** The braces of a bay that holds: two raking shores from high on the post down to the floor, and a waling board. */
export function buildHuldaBrace() {
  const kit = createMeshKit(), w = 0.2;
  for (const side of [-1, 1]) {
    kit.extrude(HULDA_PIC.plank, [[-w, -w / 2], [w, -w / 2], [w, w / 2], [-w, w / 2]], [-0.1, 3.6, side * 0.25], [-2.2, 0.05, side * 2.1], { uvScale: 0.7 });
    kit.box(HULDA_PIC.plank, [-2.5, 0, side * 2.1 - 0.3], [-1.9, 0.18, side * 2.1 + 0.3], { uvScale: 0.7 });
  }
  kit.box(HULDA_PIC.plank, [-0.95, 1.6, -1.3], [-0.75, 1.9, 1.3], { uvScale: 0.7 });
  kit.box(HULDA_PIC.plank, [0.22, 0, -2.6], [0.42, 4.2, -2.3], { uvScale: 0.7 });
  kit.box(HULDA_PIC.plank, [0.22, 0, 2.3], [0.42, 4.2, 2.6], { uvScale: 0.7 });
  return kit.pack(HULDA_ART);
}

/** The cracks on a weak bay's back wall: a glowing split a hand in front of the rock. */
export function buildHuldaCrack() {
  const kit = createMeshKit(), x = BAY_R - POST_R - 0.1;
  kit.quad(HULDA_PIC.crack, [x, 0.2, -2.6], [x, 0.2, 2.6], [x, 5.2, 2.6], [x, 5.2, -2.6], [-1, 0, 0], true);
  return kit.pack(HULDA_ART);
}

/** A caved bay: a slope of rubble from its back wall out past its mouth. */
export function buildHuldaRubble() {
  const kit = createMeshKit();
  const blocks = [
    [-3.6, 1.8, 0, 1.4], [-2.6, 1.4, -2.2, 1.6], [-2.8, 1.6, 2.4, 1.5], [-1.2, 2.6, -1, 2.2], [-1, 2.4, 1.6, 2], [0.6, 3.4, 0, 2.6],
    [1.8, 4.4, -2, 2.4], [2, 4.2, 2.2, 2.5], [3, 5.6, 0, 2.4], [-4.4, 0.8, -1.2, 1], [-4.2, 0.7, 1.6, 1.1], [0.2, 2.4, -3.4, 1.4], [0.4, 2.2, 3.6, 1.5],
  ];
  for (const [x, h, z, s] of blocks) kit.box(HULDA_PIC.rubble, [x - s / 2, 0, z - s / 2], [x + s / 2, h, z + s / 2], { uvScale: 0.6 });
  return kit.pack(HULDA_ART);
}

/** A lamp's flame: a small glowing core inside the cage (at the origin). */
export function buildHuldaFlame() {
  const kit = createMeshKit(), s = 0.13;
  kit.box(HULDA_PIC.flame, [-s, -s * 1.3, -s], [s, s * 1.3, s], { uvScale: 1 / (2 * s) });
  return kit.pack(HULDA_ART);
}

/** Ore laid at a post's foot to call her: a few warm lumps (at the origin). */
export function buildHuldaBait() {
  const kit = createMeshKit();
  for (const [x, z, s] of [[-0.6, -0.3, 0.34], [-0.5, 0.35, 0.3], [-0.95, 0, 0.28], [-0.8, 0.6, 0.22]]) kit.box(HULDA_PIC.ore, [x - s / 2, 0, z - s / 2], [x + s / 2, s * 0.9, z + s / 2], { uvScale: 1.4 });
  return kit.pack(HULDA_ART);
}

/** A bay's frame: its shore post's foot, turned so x points out along the bay. */
export function bayMatrixInto(/** @type {Float32Array|number[]} */ m, /** @type {number} */ k, r = POST_R, side = 0, y = 0, scale = 1) {
  const a = bayAngle(k), c = Math.cos(a), s = Math.sin(a), p = bayPoint(k, r, y, side);
  m[0] = c * scale; m[1] = 0; m[2] = s * scale; m[3] = 0;
  m[4] = 0; m[5] = scale; m[6] = 0; m[7] = 0;
  m[8] = -s * scale; m[9] = 0; m[10] = c * scale; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}
