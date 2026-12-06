// @ts-check
// WILD FORESTS: a fallen tree as a generated mesh. A trunk lies along +x from 0, tapering and bending a little, its
// base resting on y 0; a fallen giant also has its torn-up root plate standing at x 0, a ragged disc of roots and soil
// taller than a walker. Pure and seeded: the same Fall gives the same mesh on every client. Textures are
// render/deadfallArt.js's under DEADFALL_ARCHIVE. Card: wild-forests-deadfall.

export const DEADFALL_ARCHIVE = 9303;
export const DEADFALL_RECORD = Object.freeze({ bark: 0, grain: 1, roots: 2 });
const SIDES = 10, BARK_M = 2;

/** @param {number} seed */
function rng(seed) {
  let s = (seed | 0) ^ 0x5bd1e995;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d); s = Math.imul(s ^ (s >>> 12), 0x297a2d39); s ^= s >>> 15;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * @param {{ kind: 'giant'|'trunk', len: number, r: number, seed: number }} f
 * @returns {{ positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint32Array, subMeshes: any[], doors: any[], solid: { positions: Float32Array, indices: Uint32Array }, plate: number }}
 */
export function buildDeadfall({ kind, len, r, seed }) {
  const rand = rng(seed);
  const groups = [[], [], []].map(() => ({ p: /** @type {number[]} */ ([]), n: /** @type {number[]} */ ([]), uv: /** @type {number[]} */ ([]) }));
  const tri = (g, a, b, c, ua, ub, uc) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9)) return;
    nx /= l; ny /= l; nz /= l;
    const G = groups[g];
    for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { G.p.push(v[0], v[1], v[2]); G.n.push(nx, ny, nz); G.uv.push(u[0], u[1]); }
  };

  // The trunk: rings every ~1.2 m along x, radius tapering to 0.55 at the tip, a gentle bend and a lumpy bark.
  const rings = Math.max(3, Math.round(len / 1.2)), bend = (rand() - 0.5) * 0.08 * len, lift = rand() * 0.04 * len;
  const ring = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, x = t * len, rr = r * (1 - 0.45 * t) * (0.94 + 0.12 * rand());
    const cz = bend * Math.sin(Math.PI * t), cy = r + lift * Math.sin(Math.PI * t) - 0.25 * r * t;
    const pts = [];
    for (let k = 0; k <= SIDES; k++) {
      const a = (2 * Math.PI * k) / SIDES, w = k === SIDES ? 0 : 0.92 + 0.16 * rand();
      pts.push([x, cy + Math.sin(a) * rr * (k === SIDES ? 1 : w), cz + Math.cos(a) * rr * (k === SIDES ? 1 : w)]);
    }
    pts[SIDES] = pts[0];
    ring.push({ x, cy, cz, rr, pts });
  }
  const circ = 2 * Math.PI * r;
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < SIDES; k++) {
      const a = ring[i].pts[k], b = ring[i].pts[k + 1], c = ring[i + 1].pts[k + 1], d = ring[i + 1].pts[k];
      const u0 = ring[i].x / BARK_M, u1 = ring[i + 1].x / BARK_M, v0 = (k / SIDES) * circ / BARK_M, v1 = ((k + 1) / SIDES) * circ / BARK_M;
      tri(0, a, c, b, [u0, v0], [u1, v1], [u0, v1]);
      tri(0, a, d, c, [u0, v0], [u1, v0], [u1, v1]);
    }
  }
  // End grain: the broken tip, and the base where no root plate covers it.
  const cap = (R, flip) => {
    const c = [R.x, R.cy, R.cz];
    for (let k = 0; k < SIDES; k++) {
      const a = R.pts[k], b = R.pts[k + 1];
      const uv = (p) => [0.5 + (p[2] - R.cz) / (2 * R.rr), 0.5 + (p[1] - R.cy) / (2 * R.rr)];
      if (flip) tri(1, c, b, a, [0.5, 0.5], uv(b), uv(a)); else tri(1, c, a, b, [0.5, 0.5], uv(a), uv(b));
    }
  };
  cap(ring[rings], false);

  // The root plate: a ragged disc in the y-z plane at x 0, a slab 0.7 m thick, earth and roots on both faces.
  let plate = 0;
  const solidP = [], solidI = [];
  const box = (x0, y0, z0, x1, y1, z1) => {
    const b = solidP.length / 3;
    for (const [x, y, z] of [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]) solidP.push(x, y, z);
    for (const q of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) solidI.push(b + q[0], b + q[1], b + q[2], b + q[0], b + q[2], b + q[3]);
  };
  if (kind === 'giant') {
    const R = 1.4 + 1.6 * r, T = 0.7, N = 14, cy = r * 0.6 + R * 0.9, ctr = [0, cy, ring[0].cz];
    const rim = [];
    for (let k = 0; k <= N; k++) {
      const a = (2 * Math.PI * k) / N, w = k === N ? 0 : 0.7 + 0.45 * rand();
      rim.push([Math.sin(a), Math.cos(a), w]);
    }
    rim[N] = rim[0];
    const at = (k, x) => [x, Math.max(0, cy + rim[k][0] * R * rim[k][2]), ctr[2] + rim[k][1] * R * rim[k][2]];
    const uv = (p) => [0.5 + (p[2] - ctr[2]) / (2 * R), 0.5 + (p[1] - cy) / (2 * R)];
    for (let k = 0; k < N; k++) {
      const fa = at(k, 0), fb = at(k + 1, 0), ba = at(k, -T), bb = at(k + 1, -T);
      tri(2, [0, cy, ctr[2]], fb, fa, [0.5, 0.5], uv(fb), uv(fa));          // the face toward the trunk
      tri(2, [-T, cy, ctr[2]], ba, bb, [0.5, 0.5], uv(ba), uv(bb));         // the face away
      tri(2, fa, fb, bb, [0, 0], [1, 0], [1, T]); tri(2, fa, bb, ba, [0, 0], [1, T], [0, T]);   // the torn edge
    }
    plate = cy + R;
    for (let k = 0; k < N; k++) plate = Math.max(plate, at(k, 0)[1]);
    plate = Math.min(plate, cy + R * 1.15);
    // The plate's solid: a slab inside the disc.
    box(-T * 0.9, 0, ctr[2] - R * 0.6, -T * 0.1, cy + R * 0.6, ctr[2] + R * 0.6);
  } else cap(ring[0], true);

  // The trunk's solid: one box per third of its length, just inside the drawn bark.
  for (let s = 0; s < 3; s++) {
    const a = ring[Math.round((s * rings) / 3)], b = ring[Math.round(((s + 1) * rings) / 3)], rr = Math.min(a.rr, b.rr) * 0.8;
    const cz0 = Math.min(a.cz, b.cz), cz1 = Math.max(a.cz, b.cz), cy = (a.cy + b.cy) / 2;
    box(a.x, Math.max(0, cy - rr), cz0 - rr, b.x, cy + rr, cz1 + rr);
  }

  const count = groups.reduce((s, g) => s + g.p.length, 0);
  const positions = new Float32Array(count), normals = new Float32Array(count), uvs = new Float32Array((count / 3) * 2);
  const subMeshes = [];
  let at = 0;
  groups.forEach((g, rec) => {
    positions.set(g.p, at); normals.set(g.n, at); uvs.set(g.uv, (at / 3) * 2);
    const tris = g.p.length / 9;
    if (tris) subMeshes.push({ textureArchive: DEADFALL_ARCHIVE, textureRecord: rec, startIndex: at / 3, primitiveCount: tris });
    at += g.p.length;
  });
  const indices = new Uint32Array(count / 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;
  // The solid never reaches past the drawn tree (a walker must not bump air).
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) { const k = i % 3; if (positions[i] < lo[k]) lo[k] = positions[i]; if (positions[i] > hi[k]) hi[k] = positions[i]; }
  for (let i = 0; i < solidP.length; i++) { const k = i % 3; solidP[i] = Math.min(hi[k], Math.max(lo[k], solidP[i])); }
  return { positions, normals, uvs, indices, subMeshes, doors: [], solid: { positions: new Float32Array(solidP), indices: new Uint32Array(solidI) }, plate };
}
