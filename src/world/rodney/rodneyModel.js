// @ts-check
// THE THRONE ROOM: the made level's own models, with the pictures they wear (painted in code, as the other Legend
// arenas' are). The hall of Cromwark's castle, its marble floor, the carpet to the throne, the dais and the throne, the
// pillars and walls hung with Rodney's banners are one model, walked on; the sky over the broken roof is drawn only;
// the hoops of Nyxaratah's ward, Nyxaratah itself, the throne's crack and the three things that choose his fate are
// movers stood by systems/legend/rodneyHost.js. The rooms the staff rebuilds are world/rodney/rodneyRooms.js.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { HALL_CENTRE, HALL_R, THRONE, DAIS_R, DAIS_H, HALL_EXIT_AT, HALL_EXIT, WARD } from '../../systems/legend/rodneyLaw.js';

export const RODNEY_ART = 38800;
export const RODNEY_PIC = Object.freeze({
  marble: 0, carpet: 1, wall: 2, pillar: 3, gold: 4, banner: 5, velvet: 6, ward: 7, sky: 8, doorway: 9, wood: 10,
  guild: 11, lantern: 12, crack: 13, nyx: 14, iron: 15,
});
const SIDE = 64;
export const SKY_R = 70;
export const WALL_H = 9;
const WALL_R = HALL_R + 0.8;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square, tiling. */
export function rodneyPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  // Black and pale marble in squares, veined.
  const marble = (/** @type {number} */ x, /** @type {number} */ y) => {
    const dark = ((x >> 5) + (y >> 5)) % 2 === 0, vein = Math.abs(Math.sin(x * 0.19 + y * 0.07 + Math.sin(y * 0.3) * 1.6)) < 0.06;
    const edge = (x & 31) === 0 || (y & 31) === 0;
    if (edge) return [70, 56, 40];
    const v = dark ? 34 + hash(x, y) * 8 : 150 + hash(x, y) * 14;
    return vein ? (dark ? [86, 60, 110] : [120, 108, 126]) : dark ? [v, v * 0.92, v * 1.12] : [v, v * 0.96, v * 0.92];
  };
  // A worn red carpet with a gold border.
  const carpet = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 5 || x > 58) return [150, 110, 40];
    if (x < 8 || x > 55) return [60, 14, 18];
    const v = 108 + hash(x >> 1, y >> 1) * 22 - (Math.sin(y * 0.4) > 0.9 ? 18 : 0);
    return [v, v * 0.16, v * 0.2];
  };
  // Dark stone with the staff's violet in its joints.
  const wall = (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / 16), j = y % 16 < 1 || (x + row * 13) % 32 < 1;
    if (j) return [70, 34, 96];
    const v = 40 + hash((x + row * 13) / 32 | 0, row) * 16 + hash(x, y) * 8; return [v, v * 0.94, v * 1.1];
  };
  const pillar = (/** @type {number} */ x, /** @type {number} */ y) => { const flute = Math.abs(Math.sin(x * 0.4)) * 18, v = 60 + flute + hash(x, y) * 8; return [v, v * 0.94, v * 1.05]; };
  const gold = (/** @type {number} */ x, /** @type {number} */ y) => { const s = Math.sin(x * 0.3 + y * 0.2) * 20, v = 186 + s + hash(x, y) * 20; return [v, v * 0.76, v * 0.3]; };
  // Rodney's banner: violet with a gold staff and a crown over it.
  const banner = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 3 || x > 60) return [150, 112, 40];
    const staff = Math.abs(x - 32) < 2 && y > 14 && y < 58, crown = y > 6 && y < 14 && Math.abs(x - 32) < 10 && (y > 10 || (x - 22) % 5 < 2);
    const orb = Math.hypot(x - 32, y - 16) < 4;
    if (staff || crown) return [210, 168, 60];
    if (orb) return [230, 140, 255];
    const v = 70 + hash(x >> 2, y >> 2) * 14; return [v * 0.72, v * 0.3, v];
  };
  const velvet = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 70 + Math.sin(x * 0.3) * 10 + hash(x, y) * 10; return [v * 0.6, v * 0.18, v]; };
  // The ward: pale light, white at its heart.
  const ward = (/** @type {number} */ x, /** @type {number} */ y) => { const k = 1 - Math.abs(y - 32) / 32, s = 0.5 + 0.5 * Math.sin(x * 0.4); return [190 + 65 * k, 150 + 90 * k * s, 255]; };
  // The sky over the broken roof: deep violet, a few stars, a sickly glow at the horizon.
  const sky = (/** @type {number} */ x, /** @type {number} */ y) => {
    const k = y / 63, star = hash(x, y) > 0.985 && k < 0.7;
    if (star) return [220, 210, 255];
    return [26 + k * 70, 14 + k * 30, 46 + k * 70];
  };
  const doorway = (/** @type {number} */ x, /** @type {number} */ y) => { const glow = Math.max(0, 1 - Math.hypot(x - 32, y - 52) / 34); return [20 + glow * 120, 18 + glow * 110, 30 + glow * 100]; };
  const wood = (/** @type {number} */ x, /** @type {number} */ y) => { const g = Math.sin(y * 0.5 + hash(x >> 3, 2) * 6) * 9, v = 80 + g + hash(x, y) * 10; return [v, v * 0.66, v * 0.42]; };
  // The Adventurers Guild's banner: green with a gold quill and compass.
  const guild = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 3 || x > 60) return [150, 112, 40];
    const ring = Math.abs(Math.hypot(x - 32, y - 28) - 12) < 2, quill = Math.abs((x - 32) + (y - 28) * 0.6) < 2 && Math.abs(y - 28) < 14;
    if (ring || quill) return [214, 176, 70];
    const v = 70 + hash(x >> 2, y >> 2) * 14; return [v * 0.34, v, v * 0.4];
  };
  const lantern = (/** @type {number} */ x, /** @type {number} */ y) => { if (x < 5 || x > 58 || y < 5 || y > 58 || Math.abs(x - 32) < 3) return [46, 38, 30]; const k = 1 - Math.hypot(x - 32, y - 36) / 40; return [255, 190 + 60 * k, 90 + 120 * k * k]; };
  // A crack of light through stone.
  const crack = (/** @type {number} */ x, /** @type {number} */ y) => {
    const c = 32 + Math.sin(y * 0.35) * 9 + Math.sin(y * 0.9) * 3, d = Math.abs(x - c);
    if (d < 1.5) return [255, 240, 255];
    if (d < 4) return [220, 150, 255];
    const v = 40 + hash(x, y) * 10; return [v, v * 0.9, v * 1.15];
  };
  // Nyxaratah: black wood bound in violet.
  const nyx = (/** @type {number} */ x, /** @type {number} */ y) => { const band = y % 12 < 2; const v = 22 + hash(x, y) * 10; return band ? [170, 90, 230] : [v, v * 0.8, v * 1.2]; };
  const iron = (/** @type {number} */ x, /** @type {number} */ y) => { const v = 40 + hash(x, y) * 10 + (x % 16 < 2 ? 10 : 0); return [v, v * 0.98, v * 1.05]; };
  return {
    [RODNEY_PIC.marble]: make(marble), [RODNEY_PIC.carpet]: make(carpet), [RODNEY_PIC.wall]: make(wall), [RODNEY_PIC.pillar]: make(pillar),
    [RODNEY_PIC.gold]: make(gold), [RODNEY_PIC.banner]: make(banner), [RODNEY_PIC.velvet]: make(velvet), [RODNEY_PIC.ward]: make(ward),
    [RODNEY_PIC.sky]: make(sky), [RODNEY_PIC.doorway]: make(doorway), [RODNEY_PIC.wood]: make(wood), [RODNEY_PIC.guild]: make(guild),
    [RODNEY_PIC.lantern]: make(lantern), [RODNEY_PIC.crack]: make(crack), [RODNEY_PIC.nyx]: make(nyx), [RODNEY_PIC.iron]: make(iron),
  };
}

const [CX, , CZ] = HALL_CENTRE;
const P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
/** The angle of the way in (south, +z) and of the throne (north, -z), in the P() sense. */
export const SOUTH = Math.PI / 2;
export const NORTH = -Math.PI / 2;
const gap = (/** @type {number} */ a, /** @type {number} */ g) => Math.abs(Math.atan2(Math.sin(a - SOUTH), Math.cos(a - SOUTH))) < g;

/** The walked-on hall: floor, carpet, dais and throne, pillars, walls and banners, the doorway, with `tris`. */
export function buildRodneyHall() {
  const kit = createMeshKit(), n = 64;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, c = [CX, 0, CZ];
    const uv = (/** @type {number[]} */ p) => [p[0] / 4, p[2] / 4];
    kit.tri(RODNEY_PIC.marble, c, P(a1, WALL_R), P(a0, WALL_R), [0, 1, 0], true, uv(c), uv(P(a1, WALL_R)), uv(P(a0, WALL_R)));
  }
  // The carpet from the door to the dais.
  kit.quad(RODNEY_PIC.carpet, [CX - 1.2, 0.015, CZ + WALL_R], [CX + 1.2, 0.015, CZ + WALL_R], [CX + 1.2, 0.015, THRONE[2] + DAIS_R - 0.2], [CX - 1.2, 0.015, THRONE[2] + DAIS_R - 0.2], [0, 1, 0], true,
    [[0, 0], [1, 0], [1, (WALL_R + CZ - THRONE[2] - DAIS_R) / 2.4], [0, (WALL_R + CZ - THRONE[2] - DAIS_R) / 2.4]]);
  // The dais: two low steps of marble edged in gold.
  kit.lathe(RODNEY_PIC.gold, [[DAIS_R, 0], [DAIS_R, DAIS_H / 2], [DAIS_R - 0.5, DAIS_H / 2], [DAIS_R - 0.5, DAIS_H], [0.001, DAIS_H]], 40, { centre: [THRONE[0], 0, THRONE[2]], uvScale: 0.5 });
  // The throne: a velvet seat in a gold frame, its back tall enough to be seen from the door.
  const [tx, , tz] = THRONE, y0 = DAIS_H;
  kit.box(RODNEY_PIC.gold, [tx - 0.9, y0, tz - 0.5], [tx + 0.9, y0 + 0.55, tz + 0.5], { uvScale: 1 });
  kit.box(RODNEY_PIC.velvet, [tx - 0.75, y0 + 0.55, tz - 0.45], [tx + 0.75, y0 + 0.65, tz + 0.45], { uvScale: 1 });
  kit.box(RODNEY_PIC.gold, [tx - 0.95, y0, tz - 0.75], [tx + 0.95, y0 + 3.4, tz - 0.5], { uvScale: 0.5 });
  kit.box(RODNEY_PIC.velvet, [tx - 0.7, y0 + 0.65, tz - 0.5], [tx + 0.7, y0 + 3.0, tz - 0.46], { uvScale: 0.5 });
  for (const s of [-1, 1]) {
    kit.box(RODNEY_PIC.gold, [tx + s * 0.95 - 0.12, y0, tz - 0.5], [tx + s * 0.95 + 0.12, y0 + 1.1, tz + 0.5], { uvScale: 1 });
    kit.box(RODNEY_PIC.gold, [tx + s * 0.95 - 0.16, y0 + 3.4, tz - 0.78], [tx + s * 0.95 + 0.16, y0 + 3.9, tz - 0.46], { uvScale: 1 });
  }
  kit.box(RODNEY_PIC.gold, [tx - 0.2, y0 + 3.4, tz - 0.78], [tx + 0.2, y0 + 4.2, tz - 0.46], { uvScale: 1 });
  // The walls: a ring of dark stone with the doorway to the south; pillars between banners.
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2, am = (a0 + a1) / 2;
    const inward = [-Math.cos(am), 0, -Math.sin(am)];
    if (gap(am, 0.09)) {
      // Over the doorway: the wall above its lintel only.
      kit.quad(RODNEY_PIC.wall, P(a0, WALL_R, HALL_EXIT.h + 0.4), P(a1, WALL_R, HALL_EXIT.h + 0.4), P(a1, WALL_R, WALL_H), P(a0, WALL_R, WALL_H), inward, true, [[0, 0], [1.4, 0], [1.4, 2], [0, 2]]);
      continue;
    }
    kit.quad(RODNEY_PIC.wall, P(a0, WALL_R), P(a1, WALL_R), P(a1, WALL_R, WALL_H), P(a0, WALL_R, WALL_H), inward, true, [[0, 0], [1.4, 0], [1.4, 4.5], [0, 4.5]]);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + Math.PI / 12;
    if (gap(a, 0.2)) continue;
    const p = P(a, WALL_R - 0.6);
    kit.box(RODNEY_PIC.pillar, [p[0] - 0.45, 0, p[2] - 0.45], [p[0] + 0.45, WALL_H + 0.6, p[2] + 0.45], { uvScale: 0.5 });
    kit.box(RODNEY_PIC.gold, [p[0] - 0.6, 0, p[2] - 0.6], [p[0] + 0.6, 0.4, p[2] + 0.6], { uvScale: 1 });
    kit.box(RODNEY_PIC.gold, [p[0] - 0.6, WALL_H + 0.2, p[2] - 0.6], [p[0] + 0.6, WALL_H + 0.6, p[2] + 0.6], { uvScale: 1 });
    // A banner of his between this pillar and the next.
    const b = a + Math.PI / 12, q0 = P(b - 0.07, WALL_R - 0.05, 2.4), q1 = P(b + 0.07, WALL_R - 0.05, 2.4);
    if (gap(b, 0.2)) continue;
    kit.quad(RODNEY_PIC.banner, q0, q1, [q1[0], 7.4, q1[2]], [q0[0], 7.4, q0[2]], [-Math.cos(b), 0, -Math.sin(b)], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  // The doorway out, framed in gold.
  const [ex, , ez] = HALL_EXIT_AT, hw = HALL_EXIT.w / 2;
  kit.box(RODNEY_PIC.gold, [ex - hw - 0.4, 0, ez - 0.4], [ex - hw, HALL_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(RODNEY_PIC.gold, [ex + hw, 0, ez - 0.4], [ex + hw + 0.4, HALL_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(RODNEY_PIC.gold, [ex - hw - 0.4, HALL_EXIT.h, ez - 0.4], [ex + hw + 0.4, HALL_EXIT.h + 0.4, ez + 0.3], { uvScale: 0.5 });
  kit.box(RODNEY_PIC.wall, [ex - hw - 2, 0, ez + 0.3], [ex + hw + 2, HALL_EXIT.h + 0.6, ez + 1.2], { uvScale: 0.5 });
  const drawn = kit.pack(RODNEY_ART);
  return { ...drawn, tris: new Float32Array(drawn.positions) };
}

/** What is only drawn: the sky over the broken roof, the doorway's light, and Selantha's case for the Wabbajack. */
export function buildRodneyDressing() {
  const kit = createMeshKit();
  kit.lathe(RODNEY_PIC.sky, [[0.001, SKY_R * 0.6], [SKY_R * 0.6, SKY_R * 0.45], [SKY_R * 0.92, SKY_R * 0.18], [SKY_R, -3]], 40, { centre: [CX, 0, CZ], uvScale: 0.08 });
  // Broken roof beams across the top of the walls.
  for (const dz of [-8, -2, 4, 10]) kit.box(RODNEY_PIC.wood, [CX - 14, WALL_H + 0.4, CZ + dz - 0.35], [CX + 14, WALL_H + 1.1, CZ + dz + 0.35], { uvScale: 0.5 });
  const [ex, , ez] = HALL_EXIT_AT, hw = HALL_EXIT.w / 2;
  kit.quad(RODNEY_PIC.doorway, [ex - hw, 0, ez - 0.41], [ex + hw, 0, ez - 0.41], [ex + hw, HALL_EXIT.h, ez - 0.41], [ex - hw, HALL_EXIT.h, ez - 0.41], [0, 0, -1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(RODNEY_ART);
}

/** The hoops of the ward round the throne, from the floor up: radius and height of each. */
export const HOOPS = Object.freeze(Array.from({ length: WARD }, (_, k) => Object.freeze({ r: 3.1 - k * 0.32, y: 0.8 + k * 0.62 })));

/** One hoop of the ward, its middle at the origin: a ribbon of light, seen from inside and out. */
export function buildRodneyHoop(/** @type {number} */ r) {
  const kit = createMeshKit(), n = 40, h = 0.09;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (/** @type {number} */ a, /** @type {number} */ y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const out = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
    kit.quad(RODNEY_PIC.ward, p(a0, -h), p(a1, -h), p(a1, h), p(a0, h), out, true);
    kit.quad(RODNEY_PIC.ward, p(a0, -h), p(a1, -h), p(a1, h), p(a0, h), [-out[0], 0, -out[2]], true);
  }
  // Four ribs of light rising from the hoop toward the one above, so the ward reads as a cage.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r, t = [-Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05];
    for (const d of [1, -1]) kit.quad(RODNEY_PIC.ward, [x - t[0], 0, z - t[2]], [x + t[0], 0, z + t[2]], [x * 0.9 + t[0], 0.62, z * 0.9 + t[2]], [x * 0.9 - t[0], 0.62, z * 0.9 - t[2]], [Math.cos(a) * d, 0, Math.sin(a) * d], true);
  }
  return kit.pack(RODNEY_ART);
}

/** Nyxaratah, foot at the origin: a black staff bound in violet, a cracked orb at its head. */
export function buildNyxaratah() {
  const kit = createMeshKit(), H = 2.1;
  kit.box(RODNEY_PIC.nyx, [-0.05, 0, -0.05], [0.05, H, 0.05], { uvScale: 2 });
  kit.lathe(RODNEY_PIC.ward, [[0.001, H + 0.42], [0.16, H + 0.26], [0.13, H + 0.08], [0.001, H]], 8, { centre: [0, 0, 0], uvScale: 3 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    kit.box(RODNEY_PIC.nyx, [Math.cos(a) * 0.16 - 0.025, H - 0.1, Math.sin(a) * 0.16 - 0.025], [Math.cos(a) * 0.16 + 0.025, H + 0.32, Math.sin(a) * 0.16 + 0.025], { uvScale: 2 });
  }
  return kit.pack(RODNEY_ART);
}

/** The crack down the back of the throne, facing +z from the origin. */
export function buildThroneCrack() {
  const kit = createMeshKit(), w = 0.66, h = 2.3;
  kit.quad(RODNEY_PIC.crack, [-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0], [0, 0, 1], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(RODNEY_ART);
}

/** A banner on a pole, foot at the origin, facing +z: the Guild's (pic guild). */
export function buildFateBanner() {
  const kit = createMeshKit();
  kit.box(RODNEY_PIC.wood, [-0.05, 0, -0.05], [0.05, 3.1, 0.05], { uvScale: 2 });
  kit.box(RODNEY_PIC.gold, [-0.6, 2.9, -0.04], [0.6, 3.0, 0.04], { uvScale: 2 });
  for (const d of [1, -1]) kit.quad(RODNEY_PIC.guild, [-0.55, 1.3, 0.05 * d], [0.55, 1.3, 0.05 * d], [0.55, 2.9, 0.05 * d], [-0.55, 2.9, 0.05 * d], [0, 0, d], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  return kit.pack(RODNEY_ART);
}

/** The reeve's lantern on its post, foot at the origin. */
export function buildFateLantern() {
  const kit = createMeshKit(), w = 0.2, h = 0.3, y = 1.75;
  kit.box(RODNEY_PIC.iron, [-0.06, 0, -0.06], [0.06, y - h, 0.06], { uvScale: 1 });
  kit.box(RODNEY_PIC.lantern, [-w, y - h, -w], [w, y + h, w], { uvScale: 1 });
  kit.box(RODNEY_PIC.iron, [-w - 0.03, y + h, -w - 0.03], [w + 0.03, y + h + 0.06, w + 0.03], { uvScale: 1 });
  return kit.pack(RODNEY_ART);
}

/** Selantha's case for the Wabbajack, foot at the origin: a lectern of dark wood. */
export function buildStaffCase() {
  const kit = createMeshKit();
  kit.box(RODNEY_PIC.wood, [-0.35, 0, -0.25], [0.35, 0.95, 0.25], { uvScale: 1 });
  kit.box(RODNEY_PIC.gold, [-0.42, 0.95, -0.3], [0.42, 1.02, 0.3], { uvScale: 1 });
  return kit.pack(RODNEY_ART);
}

/** A translation, uniform scale `k` and turn `yaw` about up into m. */
export function placeInto(/** @type {Float32Array|number[]} */ m, /** @type {readonly number[]} */ p, k = 1, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  m[0] = c * k; m[1] = 0; m[2] = -s * k; m[3] = 0;
  m[4] = 0; m[5] = k; m[6] = 0; m[7] = 0;
  m[8] = s * k; m[9] = 0; m[10] = c * k; m[11] = 0;
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1;
  return m;
}
