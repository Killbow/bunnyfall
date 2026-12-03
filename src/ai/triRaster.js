// Triangles become the boxes the navmesh body already stamps, so that body stays untouched.
import { AGENT } from './navmesh.js';

function readTri(positions, indices, t, a, b, c) {
  const i = indices[t] * 3, j = indices[t + 1] * 3, k = indices[t + 2] * 3;
  a[0] = positions[i]; a[1] = positions[i + 1]; a[2] = positions[i + 2];
  b[0] = positions[j]; b[1] = positions[j + 1]; b[2] = positions[j + 2];
  c[0] = positions[k]; c[1] = positions[k + 1]; c[2] = positions[k + 2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz);
  return nl ? Math.abs(ny) / nl : -1;
}

/**
 * @param {Float32Array|number[]} positions
 * @param {Uint16Array|Uint32Array|number[]} indices
 * @param {object} opts
 * @returns {Array<{x0,x1,z0,z1,top,bottom,noNavTop}>}
 */
export function trianglesToColliders(positions, indices, { cs = AGENT.cs, maxSlope = AGENT.maxSlope } = {}) {
  const cosMax = 1 / Math.sqrt(1 + maxSlope * maxSlope);
  const cells = new Map();
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const cosN = readTri(positions, indices, t, a, b, c);
    if (cosN < 0) continue;
    const walk = cosN >= cosMax;
    const ix0 = Math.floor(Math.min(a[0], b[0], c[0]) / cs), ix1 = Math.floor(Math.max(a[0], b[0], c[0]) / cs);
    const iz0 = Math.floor(Math.min(a[2], b[2], c[2]) / cs), iz1 = Math.floor(Math.max(a[2], b[2], c[2]) / cs);
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const range = clipRangeY(a, b, c, ix * cs, (ix + 1) * cs, iz * cs, (iz + 1) * cs);
        if (!range) continue;
        const key = ix + ',' + iz;
        let list = cells.get(key);
        if (!list) { list = []; cells.set(key, list); }
        list.push({ y0: range[0], y1: range[1], walk });
      }
    }
  }
  const out = [];
  for (const [key, list] of cells) {
    list.sort((p, q) => p.y0 - q.y0);
    const merged = [];
    for (const r of list) {
      const last = merged[merged.length - 1];
      if (last && r.y0 <= last.y1) { if (r.y1 >= last.y1) { last.y1 = r.y1; last.walk = r.walk; } }
      else merged.push({ ...r });
    }
    const [ix, iz] = key.split(',').map(Number);
    const x0 = ix * cs, z0 = iz * cs;
    for (const r of merged) out.push({ x0, x1: x0 + cs, z0, z1: z0 + cs, top: r.y1, bottom: Math.min(r.y0, r.y1 - FLAT_EPS), noNavTop: !r.walk });
  }
  return out;
}

// A flat range gets a bottom a tenth of a millimeter under its top, because addSpan drops a box whose two voxel
// ends agree.
export const FLAT_EPS = 1e-4;

export function soupExtent(positions, indices, cs = AGENT.cs) {
  let xmn = Infinity, xmx = -Infinity, zmn = Infinity, zmx = -Infinity;
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    if (readTri(positions, indices, t, a, b, c) < 0) continue;
    xmn = Math.min(xmn, a[0], b[0], c[0]); xmx = Math.max(xmx, a[0], b[0], c[0]);
    zmn = Math.min(zmn, a[2], b[2], c[2]); zmx = Math.max(zmx, a[2], b[2], c[2]);
  }
  if (xmn === Infinity) return [];
  const x0 = Math.floor(xmn / cs) * cs, z0 = Math.floor(zmn / cs) * cs;
  const x1 = Math.floor(xmx / cs) * cs + cs, z1 = Math.floor(zmx / cs) * cs + cs;
  return [{ x0, x1, z0, z1 }];
}

export function packColliders(cols) {
  const box = new Float64Array(cols.length * 6), noNavTop = new Uint8Array(cols.length);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i], o = i * 6;
    box[o] = c.x0; box[o + 1] = c.x1; box[o + 2] = c.z0; box[o + 3] = c.z1; box[o + 4] = c.top; box[o + 5] = c.bottom;
    noNavTop[i] = c.noNavTop ? 1 : 0;
  }
  return { box, noNavTop };
}

export function unpackColliders({ box, noNavTop }) {
  const out = new Array(noNavTop.length);
  for (let i = 0; i < out.length; i++) {
    const o = i * 6;
    out[i] = { x0: box[o], x1: box[o + 1], z0: box[o + 2], z1: box[o + 3], top: box[o + 4], bottom: box[o + 5], noNavTop: noNavTop[i] === 1 };
  }
  return out;
}

// BUNNYFALL (2026-12-03, cavern shapes): the triangle clipped to the cell in two fixed buffers (a polygon cut by four
// lines has at most 7 corners) instead of new arrays and closures per cut - the same sums in the same order, so the same
// ranges, without the garbage a big cavern's 800k box cuts made.
const CLIP_A = new Float64Array(8 * 3), CLIP_B = new Float64Array(8 * 3);

// Keeps the side of the line `axis` (0 x, 2 z) = `at` that `keepHi` says (>= at when true, <= at when false).
function clipBy(src, n, dst, axis, at, keepHi) {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 3, q = ((i + 1) % n) * 3;
    const pin = keepHi ? src[p + axis] >= at : src[p + axis] <= at, qin = keepHi ? src[q + axis] >= at : src[q + axis] <= at;
    if (pin) { dst[m * 3] = src[p]; dst[m * 3 + 1] = src[p + 1]; dst[m * 3 + 2] = src[p + 2]; m++; }
    if (pin !== qin) {
      const t = (at - src[p + axis]) / (src[q + axis] - src[p + axis]);
      dst[m * 3] = src[p] + (src[q] - src[p]) * t; dst[m * 3 + 1] = src[p + 1] + (src[q + 1] - src[p + 1]) * t; dst[m * 3 + 2] = src[p + 2] + (src[q + 2] - src[p + 2]) * t;
      m++;
    }
  }
  return m;
}

function clipRangeY(a, b, c, x0, x1, z0, z1) {
  const A = CLIP_A, B = CLIP_B;
  A[0] = a[0]; A[1] = a[1]; A[2] = a[2]; A[3] = b[0]; A[4] = b[1]; A[5] = b[2]; A[6] = c[0]; A[7] = c[1]; A[8] = c[2];
  let n = clipBy(A, 3, B, 0, x0, true); if (!n) return null;
  n = clipBy(B, n, A, 0, x1, false); if (!n) return null;
  n = clipBy(A, n, B, 2, z0, true); if (!n) return null;
  n = clipBy(B, n, A, 2, z1, false); if (!n) return null;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const y = A[i * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
  return [lo, hi];
}
