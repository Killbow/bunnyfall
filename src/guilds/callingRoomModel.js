// @ts-check
// BUNNYFALL: the Company calling rooms, built by code in metres, y up, the room's floor centre at its origin, its way
// out in the south wall (-z) and its heart against the north wall (+z). The House of Spiders' parlour is the first:
// ash stone under dark beams, the Loom against the north wall, a reading table with the House's ledger, braziers, the
// Tribunal's banners and silk in the corners. Also the calling door the hall's decorator places (CALLING_PIECES).
import { MeshBench, planarUv, prism } from '../world/galleonMesh.js';
import { meshOf, block, cushion, flameQuads, disc, UP } from '../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T } from './callingRoomArt.js';

/** @typedef {[number, number, number]} V3 */

/** The parlour's inside: half its width (x), half its depth (z), its height. */
export const ROOM_HALF_X = 3.5;
export const ROOM_HALF_Z = 4.5;
export const ROOM_H = 4.2;
const WALL = 0.3;

/** Where things stand in the room's own frame. `look` is the yaw a visitor faces on arrival (0 = +z). */
export const ROOM_SPOTS = Object.freeze({
  arrive: Object.freeze([0, 0, -3.4]),
  door: Object.freeze({ min: [-0.7, 0, -ROOM_HALF_Z - 0.05], max: [0.7, 2.4, -ROOM_HALF_Z + 0.12] }),
  loom: Object.freeze({ min: [-1.95, 0.4, 3.85], max: [1.95, 3.1, 4.2] }),
  keeper: Object.freeze([-2.35, 0, 3.0]),
  ledger: Object.freeze({ min: [1.75, 0.6, 1.0], max: [2.85, 1.0, 1.9] }),
});
/** The room's lights in its own frame: two braziers by the door, candles on the reading table, and a pale light on
 *  the Loom. Each `{ at, range, intensity, color }`. */
export const ROOM_LIGHTS = Object.freeze([
  Object.freeze({ at: Object.freeze([-2.6, 1.35, -2.7]), range: 9, intensity: 1.2, color: Object.freeze([1.0, 0.62, 0.32]) }),
  Object.freeze({ at: Object.freeze([2.6, 1.35, -2.7]), range: 9, intensity: 1.2, color: Object.freeze([1.0, 0.62, 0.32]) }),
  Object.freeze({ at: Object.freeze([2.3, 1.15, 1.45]), range: 6, intensity: 0.8, color: Object.freeze([1.0, 0.86, 0.6]) }),
  Object.freeze({ at: Object.freeze([0, 2.4, 2.6]), range: 7, intensity: 1.1, color: Object.freeze([0.92, 0.9, 1.0]) }),
]);

const STONE_TILE = Object.freeze([2, 2]);
const FLOOR_TILE = Object.freeze([1.6, 1.6]);
const WOOD_TILE = Object.freeze([1, 1]);

/** A picture laid once across a face seen from -z (u to the viewer's right, v up: the renderer's x runs to the right of a
 *  viewer looking along +z). */
const faceUv = (x0, x1, y0, y1) => (/** @type {number[]} */ p) => [(p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)];

/** A door with its frame, on the floor at its origin, its face towards -z. `rec` is the leaf's picture. */
function doorInto(b, rec, { width = 1.3, height = 2.35, z = 0, facing = -1 } = {}) {
  const hw = width / 2, f = facing, zf = z + f * 0.06;
  // The leaf: boards, straps and pull painted on its face; its back plain.
  const leafLo = /** @type {V3} */ ([-hw, 0, Math.min(z, zf)]), leafHi = /** @type {V3} */ ([hw, height, Math.max(z, zf)]);
  const uv = f < 0 ? faceUv(-hw, hw, 0, height) : (p) => [(hw - p[0]) / width, p[1] / height];
  block(b, rec, leafLo, leafHi, { skip: [[0, 0, -f]], uv: (p, n) => (n[2] === f ? uv(p) : planarUv(p, n, WOOD_TILE)) });
  // The frame: two posts and a lintel standing proud of the leaf, and a stone step.
  const fz0 = Math.min(z - 0.02, z + f * 0.14), fz1 = Math.max(z - 0.02, z + f * 0.14);
  for (const s of [-1, 1]) block(b, T.timber, [s > 0 ? hw : -hw - 0.16, 0, fz0], [s > 0 ? hw + 0.16 : -hw, height + 0.18, fz1], { tile: WOOD_TILE });
  block(b, T.timber, [-hw - 0.22, height, fz0 - 0.02], [hw + 0.22, height + 0.26, fz1 + 0.02], { tile: WOOD_TILE });
  block(b, T.stone, [-hw - 0.1, 0, Math.min(z, z + f * 0.4)], [hw + 0.1, 0.06, Math.max(z, z + f * 0.4)], { tile: STONE_TILE });
}

/**
 * The calling door the hall's decorator places: a door in its frame, standing against a wall, on the floor at its
 * origin, its face towards -z, as every placed piece. `rec` is the leaf's picture (ROOM_TEX.doorHos and so on).
 * @param {number} rec
 */
export function callingDoorModel(rec) {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE);
  doorInto(b, rec, { z: 0.02, facing: -1 });
  // A back plate, so the door reads as set into the wall it stands against.
  block(b, T.stone, [-0.9, 0, 0.02], [0.9, 2.75, 0.1], { tile: STONE_TILE, skip: [[0, 0, 1]] });
  return meshOf(b, 'Calling Door');
}

/** A brazier: an iron bowl on three legs with embers in it. */
function brazier(b, [x, , z]) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    prism(b, T.iron, [x + Math.cos(a) * 0.28, 0, z + Math.sin(a) * 0.28], [x + Math.cos(a) * 0.14, 0.82, z + Math.sin(a) * 0.14], 0.025, 0.025, 5);
  }
  prism(b, T.iron, [x, 0.8, z], [x, 1.0, z], 0.18, 0.34, 10, { caps: [true, false] });
  disc(b, T.wax, [x, 0.97, z], 0.3, 10, { uv: (u, v) => [0.5 + u * 0.4, 0.75 + v * 0.3] });
  flameQuads(b, T.wax, [x, 0.97, z], 0.16, 0.42);
}

/** The House of Spiders' parlour. @returns {any} */
export function hosRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE), X = ROOM_HALF_X, Z = ROOM_HALF_Z, H = ROOM_H;
  // Floor, ceiling and the four walls, thick enough to have an inside face.
  block(b, T.floor, [-X - WALL, -0.2, -Z - WALL], [X + WALL, 0, Z + WALL], { tile: FLOOR_TILE, skip: [[0, -1, 0]] });
  block(b, T.stone, [-X - WALL, H, -Z - WALL], [X + WALL, H + 0.2, Z + WALL], { tile: STONE_TILE, skip: [[0, 1, 0]] });
  block(b, T.stone, [-X - WALL, 0, -Z - WALL], [-X, H, Z + WALL], { tile: STONE_TILE, skip: [[-1, 0, 0]] });
  block(b, T.stone, [X, 0, -Z - WALL], [X + WALL, H, Z + WALL], { tile: STONE_TILE, skip: [[1, 0, 0]] });
  block(b, T.stone, [-X, 0, Z], [X, H, Z + WALL], { tile: STONE_TILE, skip: [[0, 0, 1]] });
  block(b, T.stone, [-X, 0, -Z - WALL], [X, H, -Z], { tile: STONE_TILE, skip: [[0, 0, -1]] });
  // A plinth of darker stone round the foot of every wall.
  for (const [lo, hi] of [[[-X, 0, -Z], [-X + 0.12, 0.3, Z]], [[X - 0.12, 0, -Z], [X, 0.3, Z]], [[-X, 0, Z - 0.12], [X, 0.3, Z]], [[-X, 0, -Z], [-0.95, 0.3, -Z + 0.12]], [[0.95, 0, -Z], [X, 0.3, -Z + 0.12]]]) {
    block(b, T.iron, /** @type {V3} */ (lo), /** @type {V3} */ (hi), { tile: STONE_TILE });
  }
  // Beams across the ceiling, on posts at the walls.
  for (const z of [-3, -1, 1, 3]) {
    block(b, T.timber, [-X, H - 0.32, z - 0.16], [X, H, z + 0.16], { tile: WOOD_TILE, skip: [[0, 1, 0]] });
    for (const s of [-1, 1]) block(b, T.timber, [s > 0 ? X - 0.22 : -X, 0, z - 0.14], [s > 0 ? X : -X + 0.22, H - 0.32, z + 0.14], { tile: WOOD_TILE });
  }
  // Silk strung across the four upper corners: quads of web-hung stone just off each wall, the web's centre in the corner.
  const cw = 1.4, ch = 1.2, e = 0.01;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (X - e), czz = sz * (Z - e);
    // On the side wall (x), running from the corner along z.
    const side = [[cx, H, sz * Z], [cx, H, sz * (Z - cw)], [cx, H - ch, sz * (Z - cw)], [cx, H - ch, sz * Z]];
    b.poly(T.webStone, side, [[0, 1], [1, 1], [1, 1 - ch / cw], [0, 1 - ch / cw]], [-sx, 0, 0]);
    // On the end wall (z), running from the corner along x.
    const end = [[sx * X, H, czz], [sx * (X - cw), H, czz], [sx * (X - cw), H - ch, czz], [sx * X, H - ch, czz]];
    b.poly(T.webStone, end, [[0, 1], [1, 1], [1, 1 - ch / cw], [0, 1 - ch / cw]], [0, 0, -sz]);
  }
  // The way out, in the south wall.
  doorInto(b, T.door, { z: -Z + 0.001, facing: 1 });
  // The Loom: a timber frame against the north wall, the Bay's map strung across it, loose threads to the beams.
  const lz0 = 3.95, lz1 = 4.15, lx = 1.95, mapX = 1.78, mapY0 = 0.85, mapY1 = 2.63;
  for (const s of [-1, 1]) block(b, T.timber, [s > 0 ? lx - 0.16 : -lx, 0, lz0], [s > 0 ? lx : -lx + 0.16, 3.1, lz1], { tile: WOOD_TILE });
  block(b, T.timber, [-lx - 0.12, 2.72, lz0 - 0.03], [lx + 0.12, 2.94, lz1], { tile: WOOD_TILE });
  block(b, T.timber, [-lx, 0.55, lz0 - 0.03], [lx, 0.76, lz1], { tile: WOOD_TILE });
  b.poly(T.loom, [[-mapX, mapY0, lz0 + 0.06], [mapX, mapY0, lz0 + 0.06], [mapX, mapY1, lz0 + 0.06], [-mapX, mapY1, lz0 + 0.06]],
    [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
  for (let k = 0; k < 7; k++) {
    const x = -lx + 0.25 + k * ((2 * lx - 0.5) / 6);
    prism(b, T.silk, [x, 2.94, lz0 + 0.05], [x * 0.6, H - 0.32, 3.0 + (k % 2) * 0.2], 0.008, 0.008, 3, { caps: [false, false] });
  }
  for (const s of [-1, 1]) prism(b, T.iron, [s * (lx + 0.02), 3.1, (lz0 + lz1) / 2], [s * (lx + 0.02), 3.22, (lz0 + lz1) / 2], 0.05, 0.0, 6);
  // Two weights hung from the Loom's lower bar.
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    prism(b, T.silk, [x, 0.55, lz0 + 0.02], [x, 0.3, lz0 + 0.02], 0.006, 0.006, 3, { caps: [false, false] });
    prism(b, T.iron, [x, 0.3, lz0 + 0.02], [x, 0.18, lz0 + 0.02], 0.045, 0.035, 6);
  }
  // Banners of the Three on the side walls, on iron rods.
  for (const s of [-1, 1]) for (const [z0, z1] of [[-2.6, -1.4], [1.4, 2.6]]) {
    const x = s * (X - 0.03), y0 = 1.15, y1 = 3.3;
    b.poly(T.banner, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]], [-s, 0, 0]);
    prism(b, T.iron, [x - s * 0.02, y1 + 0.05, z0 - 0.1], [x - s * 0.02, y1 + 0.05, z1 + 0.1], 0.018, 0.018, 6);
    for (const z of [z0 + 0.3, z1 - 0.3]) prism(b, T.banner, [x - s * 0.005, y0, z], [x - s * 0.005, y0 - 0.22, z], 0.03, 0.0, 4);
  }
  // The reading table on the east side, its ledger open, two candles; a stool before it.
  const tx = 2.3, tz = 1.45;
  block(b, T.timber, [tx - 0.6, 0.72, tz - 0.42], [tx + 0.6, 0.8, tz + 0.42], { tile: WOOD_TILE });
  for (const [dx, dz] of [[-0.52, -0.34], [0.52, -0.34], [0.52, 0.34], [-0.52, 0.34]]) block(b, T.timber, [tx + dx - 0.04, 0, tz + dz - 0.04], [tx + dx + 0.04, 0.72, tz + dz + 0.04], { tile: WOOD_TILE });
  b.poly(T.ledger, [[tx - 0.3, 0.805, tz - 0.22], [tx + 0.3, 0.805, tz - 0.22], [tx + 0.3, 0.805, tz + 0.22], [tx - 0.3, 0.805, tz + 0.22]], [[0, 1], [0, 0], [1, 0], [1, 1]], UP);
  for (const [dx, dz] of [[-0.45, 0.3], [0.45, 0.3]]) {
    prism(b, T.wax, [tx + dx, 0.8, tz + dz], [tx + dx, 1.0, tz + dz], 0.025, 0.025, 6);
    flameQuads(b, T.wax, [tx + dx, 1.0, tz + dz], 0.02, 0.07);
  }
  cushion(b, T.cushion, [tx - 0.95, 0, tz - 0.25], [tx - 0.45, 0.45, tz + 0.25], 0.05);
  // Cushions round a low tray on the west side, where the House sits to talk.
  block(b, T.timber, [-2.65, 0.26, -0.8], [-1.75, 0.32, 0.1], { tile: WOOD_TILE });
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) block(b, T.timber, [-2.2 + dx - 0.03, 0, -0.35 + dz - 0.03], [-2.2 + dx + 0.03, 0.26, -0.35 + dz + 0.03], { tile: WOOD_TILE });
  for (const [x, z] of [[-2.2, -1.35], [-2.2, 0.65], [-1.25, -0.35]]) cushion(b, T.cushion, [x - 0.3, 0, z - 0.3], [x + 0.3, 0.18, z + 0.3], 0.05);
  // The braziers by the door.
  brazier(b, [-2.6, 0, -2.7]);
  brazier(b, [2.6, 0, -2.7]);
  return meshOf(b, 'The Open Web');
}

/** The pieces of the room a body collides with: everything but the flames and threads, as triangles. @param {any} model */
export function roomColliderOf(model) {
  const keep = model.subMeshes.filter((s) => s.textureRecord !== T.wax && s.textureRecord !== T.silk);
  let n = 0;
  for (const s of keep) n += s.primitiveCount * 3;
  const indices = new Uint32Array(n);
  let k = 0;
  for (const s of keep) for (let i = 0; i < s.primitiveCount * 3; i++) indices[k++] = model.indices[s.startIndex + i];
  return { positions: model.positions, indices };
}

/** The door picture of each calling's piece, by Company tag; a calling without its own sigil yet has plain boards. */
const DOOR_LEAF = Object.freeze({ HOS: T.doorHos });
export const callingDoorRecord = (/** @type {string} */ tag) => /** @type {Record<string, number>} */ (DOOR_LEAF)[tag] ?? T.doorPlain;
