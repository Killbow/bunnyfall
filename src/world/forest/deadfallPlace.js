// @ts-check
// WILD FORESTS: seats the forest law's fallen trees (forestLaw.js deadfall) on a pixel's ground. Each lies along its
// yaw, pitched from the ground under its two ends and sunk a quarter of its radius; a piece whose line crosses a road
// or verge (`clear`), a place's rect or a rock footprint, or leaves the pixel, is dropped. Card: wild-forests-deadfall.
import { buildDeadfall } from './deadfallMesh.js';
import { surfaceHeightAt } from '../terrainSurface.js';
import { transformedAabb } from '../../render/frustum.js';
import { insideRocks } from '../terrainNature.js';
import { TERRAIN_SIZE } from '../terrainSampler.js';

/**
 * @param {Array<{ kind: 'giant'|'trunk', x: number, z: number, yaw: number, len: number, r: number, seed: number }>} fallen
 * @param {{ samples: Float32Array, clear?: ((x: number, z: number, reach: number) => boolean) | null,
 *   rects?: Array<{ x0: number, z0: number, x1: number, z1: number }>, rocks?: number[][] }} o pixel-local metres
 * @returns {Array<{ cpu: ReturnType<typeof buildDeadfall>, matrix: Float32Array, box: number[] }>}
 */
export function placeDeadfall(fallen, { samples, clear = null, rects = [], rocks = [] }) {
  const out = [];
  const ground = (x, z) => surfaceHeightAt(samples, x, z);
  for (const f of fallen ?? []) {
    const dx = Math.cos(f.yaw), dz = Math.sin(f.yaw);
    // Along the trunk, and behind it where a root plate stands.
    const along = [];
    for (let t = f.kind === 'giant' ? -0.1 : 0; t <= 1.0001; t += 0.25) along.push([f.x + dx * f.len * t, f.z + dz * f.len * t]);
    const reach = f.kind === 'giant' ? 1.4 + 1.6 * f.r : f.r + 0.5;
    const bad = along.some(([x, z]) => x < 0 || z < 0 || x > TERRAIN_SIZE || z > TERRAIN_SIZE
      || (clear && !clear(x, z, reach))
      || rects.some((q) => x > q.x0 - reach && x < q.x1 + reach && z > q.z0 - reach && z < q.z1 + reach)
      || insideRocks(rocks, x, z));
    if (bad) continue;
    const h0 = ground(f.x, f.z), h1 = ground(f.x + dx * f.len, f.z + dz * f.len);
    const pitch = Math.atan2(h1 - h0, f.len), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(-f.yaw), sy = Math.sin(-f.yaw);
    // T(x, h0 - sink, z) * Ry(-yaw) * Rz(pitch), column-major.
    const m = new Float32Array(16);
    m[0] = cy * cp; m[1] = sp; m[2] = -sy * cp;
    m[4] = -cy * sp; m[5] = cp; m[6] = sy * sp;
    m[8] = sy; m[9] = 0; m[10] = cy;
    m[12] = f.x; m[13] = h0 - 0.25 * f.r; m[14] = f.z; m[15] = 1;
    const cpu = buildDeadfall(f);
    out.push({ cpu, matrix: m, box: transformedAabb(boxOf(cpu.positions), m) });
  }
  return out;
}

/** @param {Float32Array} p */
export function boxOf(p) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { if (p[i + k] < b[k]) b[k] = p[i + k]; if (p[i + k] > b[k + 3]) b[k + 3] = p[i + k]; }
  return b;
}
