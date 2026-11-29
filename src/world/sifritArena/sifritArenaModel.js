// @ts-check
// The arena's disc and wall as one model, and the two small pictures they wear (made in code, like the mine's).
import { ARENA_CENTRE, ARENA_R, ARENA_WALL_H, ARENA_SIDES } from '../../systems/sifrit/sifritArenaLaw.js';

export const SIFRIT_ARENA_ART = 38700;
export const SIFRIT_ARENA_FLOOR_RECORD = 0;
export const SIFRIT_ARENA_WALL_RECORD = 1;
const SIDE = 64;
const FLOOR_TILE_M = 5;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };

/** Dark flagstones with a violet cast, joints between the slabs; and a taller, darker course for the wall. */
export function sifritArenaPictures() {
  const make = (/** @type {number} */ slabs, /** @type {number[]} */ base, /** @type {number[]} */ joint) => {
    const colors = new Uint8Array(SIDE * SIDE * 4), cell = SIDE / slabs;
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const i = (y * SIDE + x) * 4, sx = Math.floor(x / cell), sy = Math.floor(y / cell);
      const edge = x % cell < 1 || y % cell < 1, v = (hash(sx, sy) - 0.5) * 22 + (hash(x, y) - 0.5) * 8;
      const c = edge ? joint : base.map((b) => b + v);
      colors[i] = Math.max(0, Math.min(255, c[0])); colors[i + 1] = Math.max(0, Math.min(255, c[1])); colors[i + 2] = Math.max(0, Math.min(255, c[2])); colors[i + 3] = 255;
    }
    return { width: SIDE, height: SIDE, colors };
  };
  return { floor: make(4, [74, 66, 86], [34, 28, 44]), wall: make(8, [48, 42, 60], [22, 18, 30]) };
}

/**
 * The model, in dungeon coordinates, double-sided so no winding is ever wrong. `tris` is the same triangles unindexed, for the collider.
 * @returns {{ positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint32Array, subMeshes: any[], tris: Float32Array }}
 */
export function buildSifritArenaModel() {
  /** @type {number[]} */ const pos = [], nor = [], uv = [], idx = [];
  /** @type {number[]} */ const sub = [];
  const push = (/** @type {number[]} */ p, /** @type {number[]} */ n, /** @type {number[]} */ t) => { pos.push(...p); nor.push(...n); uv.push(...t); return pos.length / 3 - 1; };
  const tri = (/** @type {number[][]} */ P, /** @type {number[]} */ n, /** @type {number[][]} */ T) => {
    for (const flip of [false, true]) {
      const order = flip ? [0, 2, 1] : [0, 1, 2], nn = flip ? [-n[0], -n[1], -n[2]] : n;
      const base = order.map((k) => push(P[k], nn, T[k]));
      idx.push(...base);
    }
  };
  const [cx, , cz] = ARENA_CENTRE;
  const floorStart = idx.length;
  for (let i = 0; i < ARENA_SIDES; i++) {
    const a0 = (i / ARENA_SIDES) * Math.PI * 2, a1 = ((i + 1) / ARENA_SIDES) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * ARENA_R, 0, cz + Math.sin(a0) * ARENA_R], p1 = [cx + Math.cos(a1) * ARENA_R, 0, cz + Math.sin(a1) * ARENA_R], c = [cx, 0, cz];
    const t = (/** @type {number[]} */ p) => [p[0] / FLOOR_TILE_M, p[2] / FLOOR_TILE_M];
    tri([c, p1, p0], [0, 1, 0], [t(c), t(p1), t(p0)]);
  }
  const floorEnd = idx.length;
  for (let i = 0; i < ARENA_SIDES; i++) {
    const a0 = (i / ARENA_SIDES) * Math.PI * 2, a1 = ((i + 1) / ARENA_SIDES) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * ARENA_R, z0 = cz + Math.sin(a0) * ARENA_R, x1 = cx + Math.cos(a1) * ARENA_R, z1 = cz + Math.sin(a1) * ARENA_R;
    const nx = -Math.cos((a0 + a1) / 2), nz = -Math.sin((a0 + a1) / 2), len = Math.hypot(x1 - x0, z1 - z0), w = len / 3, h = ARENA_WALL_H / 3;
    tri([[x0, 0, z0], [x1, 0, z1], [x1, ARENA_WALL_H, z1]], [nx, 0, nz], [[0, 0], [w, 0], [w, h]]);
    tri([[x0, 0, z0], [x1, ARENA_WALL_H, z1], [x0, ARENA_WALL_H, z0]], [nx, 0, nz], [[0, 0], [w, h], [0, h]]);
  }
  const wallEnd = idx.length;
  sub.push(floorStart, floorEnd, wallEnd);
  const tris = new Float32Array(idx.length * 3);
  idx.forEach((k, j) => { tris[j * 3] = pos[k * 3]; tris[j * 3 + 1] = pos[k * 3 + 1]; tris[j * 3 + 2] = pos[k * 3 + 2]; });
  return {
    positions: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), indices: new Uint32Array(idx), tris,
    subMeshes: [
      { textureArchive: SIFRIT_ARENA_ART, textureRecord: SIFRIT_ARENA_FLOOR_RECORD, startIndex: floorStart, primitiveCount: (floorEnd - floorStart) / 3 },
      { textureArchive: SIFRIT_ARENA_ART, textureRecord: SIFRIT_ARENA_WALL_RECORD, startIndex: floorEnd, primitiveCount: (wallEnd - floorEnd) / 3 },
    ],
  };
}
