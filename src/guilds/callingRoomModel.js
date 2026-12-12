// @ts-check
// BUNNYFALL: the kit the Company calling rooms are built with (callingRooms/*.js), in metres, y up, the room's floor
// centre at its origin, its way out in the south wall (-z) and its heart against the north wall (+z): the shell, a
// door in its frame, braziers, tables. Also the calling door the hall's decorator places (CALLING_PIECES).
import { MeshBench, planarUv, prism } from '../world/galleonMesh.js';
import { meshOf, block, cushion, flameQuads, disc, UP } from '../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T } from './callingRoomArt.js';
import { RT, RT_LIGHT } from './callingRooms/roomArt.js';

/** @typedef {[number, number, number]} V3 */

/** The parlour's inside: half its width (x), half its depth (z), its height. */
export const ROOM_HALF_X = 3.5;
export const ROOM_HALF_Z = 4.5;
export const ROOM_H = 4.2;
const WALL = 0.3;

/** Where every room's arrival and way out stand, in the room's own frame (yaw 0 faces +z). */
export const ROOM_SPOTS = Object.freeze({
  arrive: Object.freeze([0, 0, -3.4]),
  door: Object.freeze({ min: [-0.7, 0, -ROOM_HALF_Z - 0.05], max: [0.7, 2.4, -ROOM_HALF_Z + 0.12] }),
});
/** A light `{ at, range, intensity, color }` in a room's frame. */
export const light = (at, range, intensity, color) => Object.freeze({ at: Object.freeze(at), range, intensity, color: Object.freeze(color) });
export const FIRE = Object.freeze([1.0, 0.62, 0.32]);
/** The two braziers' lights by the door, which every room has. */
export const DOOR_LIGHTS = Object.freeze([light([-2.6, 1.35, -2.7], 9, 1.2, FIRE), light([2.6, 1.35, -2.7], 9, 1.2, FIRE)]);

export const STONE_TILE = Object.freeze([2, 2]);
export const FLOOR_TILE = Object.freeze([1.6, 1.6]);
export const WOOD_TILE = Object.freeze([1, 1]);

/** A picture laid once across a face seen from -z (u to the viewer's right, v up: the renderer's x runs to the right of a
 *  viewer looking along +z). */
export const faceUv = (x0, x1, y0, y1) => (/** @type {number[]} */ p) => [(p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)];

/** A door with its frame, on the floor at its origin, its face towards -z. `rec` is the leaf's picture. */
export function doorInto(b, rec, { width = 1.3, height = 2.35, z = 0, facing = -1 } = {}) {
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
export function brazier(b, [x, , z]) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    prism(b, T.iron, [x + Math.cos(a) * 0.28, 0, z + Math.sin(a) * 0.28], [x + Math.cos(a) * 0.14, 0.82, z + Math.sin(a) * 0.14], 0.025, 0.025, 5);
  }
  prism(b, T.iron, [x, 0.8, z], [x, 1.0, z], 0.18, 0.34, 10, { caps: [true, false] });
  disc(b, T.wax, [x, 0.97, z], 0.3, 10, { uv: (u, v) => [0.5 + u * 0.4, 0.75 + v * 0.3] });
  flameQuads(b, T.wax, [x, 0.97, z], 0.16, 0.42);
}

/**
 * A room's shell: floor, ceiling and four walls thick enough to have an inside face, a plinth round the walls'
 * foot, beams on posts, and the way out in the south wall with a brazier each side.
 * @param {MeshBench} b @param {{ wall: number, floor: number, plinth?: number, beam?: number, ceiling?: number, door?: number, floorTile?: readonly number[], wallTile?: readonly number[], beams?: boolean }} o
 */
export function roomShell(b, { wall, floor, plinth = T.iron, beam = T.timber, ceiling = wall, door = T.door, floorTile = FLOOR_TILE, wallTile = STONE_TILE, beams = true }) {
  const X = ROOM_HALF_X, Z = ROOM_HALF_Z, H = ROOM_H;
  block(b, floor, [-X - WALL, -0.2, -Z - WALL], [X + WALL, 0, Z + WALL], { tile: floorTile, skip: [[0, -1, 0]] });
  block(b, ceiling, [-X - WALL, H, -Z - WALL], [X + WALL, H + 0.2, Z + WALL], { tile: wallTile, skip: [[0, 1, 0]] });
  block(b, wall, [-X - WALL, 0, -Z - WALL], [-X, H, Z + WALL], { tile: wallTile, skip: [[-1, 0, 0]] });
  block(b, wall, [X, 0, -Z - WALL], [X + WALL, H, Z + WALL], { tile: wallTile, skip: [[1, 0, 0]] });
  block(b, wall, [-X, 0, Z], [X, H, Z + WALL], { tile: wallTile, skip: [[0, 0, 1]] });
  block(b, wall, [-X, 0, -Z - WALL], [X, H, -Z], { tile: wallTile, skip: [[0, 0, -1]] });
  for (const [lo, hi] of [[[-X, 0, -Z], [-X + 0.12, 0.3, Z]], [[X - 0.12, 0, -Z], [X, 0.3, Z]], [[-X, 0, Z - 0.12], [X, 0.3, Z]], [[-X, 0, -Z], [-0.95, 0.3, -Z + 0.12]], [[0.95, 0, -Z], [X, 0.3, -Z + 0.12]]]) {
    block(b, plinth, /** @type {V3} */ (lo), /** @type {V3} */ (hi), { tile: STONE_TILE });
  }
  if (beams) for (const z of [-3, -1, 1, 3]) {
    block(b, beam, [-X, H - 0.32, z - 0.16], [X, H, z + 0.16], { tile: WOOD_TILE, skip: [[0, 1, 0]] });
    for (const s of [-1, 1]) block(b, beam, [s > 0 ? X - 0.22 : -X, 0, z - 0.14], [s > 0 ? X : -X + 0.22, H - 0.32, z + 0.14], { tile: WOOD_TILE });
  }
  doorInto(b, door, { z: -Z + 0.001, facing: 1 });
  brazier(b, [-2.6, 0, -2.7]);
  brazier(b, [2.6, 0, -2.7]);
}

/** A table: a top `w` by `d` at height `h`, centred on `at`, on four legs. */
export function table(b, rec, [x, , z], w, d, h = 0.8, top = 0.08) {
  block(b, rec, [x - w / 2, h - top, z - d / 2], [x + w / 2, h, z + d / 2], { tile: WOOD_TILE });
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const lx = x + dx * (w / 2 - 0.08), lz = z + dz * (d / 2 - 0.08);
    block(b, rec, [lx - 0.04, 0, lz - 0.04], [lx + 0.04, h - top, lz + 0.04], { tile: WOOD_TILE });
  }
}

/** A flat picture facing the room from its north side: `rec` across x0..x1, y0..y1 at depth z, seen looking +z. */
export function wallPicture(b, rec, x0, x1, y0, y1, z) {
  b.poly(rec, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
}

/** A flat picture on a side wall (`side` -1 west, 1 east) from z0 to z1, seen from the room. */
export function sidePicture(b, rec, side, z0, z1, y0, y1, inset = 0.03) {
  const x = side * (ROOM_HALF_X - inset);
  b.poly(rec, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], side > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]], [-side, 0, 0]);
}

/** A banner on a side wall (`side` -1 west, 1 east) between z0 and z1, on an iron rod. */
export function sideBanner(b, rec, side, z0, z1, y0 = 1.15, y1 = 3.3) {
  const x = side * (ROOM_HALF_X - 0.03);
  sidePicture(b, rec, side, z0, z1, y0, y1);
  prism(b, T.iron, [x - side * 0.02, y1 + 0.05, z0 - 0.1], [x - side * 0.02, y1 + 0.05, z1 + 0.1], 0.018, 0.018, 6);
}

/** The pieces of the room a body collides with: everything but the flames and threads, as triangles. @param {any} model */
export function roomColliderOf(model) {
  const soft = new Set([T.wax, T.silk, ...RT_LIGHT]);
  const keep = model.subMeshes.filter((s) => !soft.has(s.textureRecord));
  let n = 0;
  for (const s of keep) n += s.primitiveCount * 3;
  const indices = new Uint32Array(n);
  let k = 0;
  for (const s of keep) for (let i = 0; i < s.primitiveCount * 3; i++) indices[k++] = model.indices[s.startIndex + i];
  return { positions: model.positions, indices };
}

/** The door picture of each calling's piece, by Company tag; a calling without its own sigil yet has plain boards. */
const DOOR_LEAF = Object.freeze({ HOS: T.doorHos, TACC: RT.doorTacc, TWC: RT.doorTwc, FRAT: RT.doorFrat, STAR: RT.doorStar, ORC: RT.doorOrc });
export const callingDoorRecord = (/** @type {string} */ tag) => /** @type {Record<string, number>} */ (DOOR_LEAF)[tag] ?? T.doorPlain;
