// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): THE CAVERN'S MESH - naive surface nets over the rock field
// (cavernField.js), one global grid cut into chunks. A chunk owns the grid points [start, start + chunk) on each axis
// and reads one more layer of samples each side, so two chunks build their shared vertices from the same samples and
// meet without cracks. Each face winds so (b - a) x (c - a) points into the open air (the world pass culls back faces,
// meshKit.js); vertices carry the field's smoothed normal for the light, and each triangle takes its texture record
// from its own slope (0 wall, 1 floor, 2 ceiling, as mineModel.js) and its texture from the plane it most faces, half
// a texture a metre. Triangles are not shared, so a record's run is one contiguous range of the index buffer.

export const CAVERN_CELL_M = 1;
export const CAVERN_CHUNK_M = 32;
export const CAVERN_TRI_BUDGET = 300000;
const GRID_SHIFT_M = 0.005;
const UV = 0.5;
const WALL = 0, FLOOR = 1, CEILING = 2;
const FLOOR_Y = 0.6, CEILING_Y = -0.5;
// Skipping: each point of a block lies within 2.6 cells of the block's middle (BLOCK 4, middle 1.5 in), and every cell
// that touches the block within 3.5; the field climbs at most about 1.5 a cell, so a middle reading past DEEP leaves no
// crossing in those cells, and the block's points can take the middle's reading (the test checks the mesh is the same).
const BLOCK = 4, MID = 1.5, DEEP = 7;

/**
 * @typedef {{ positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint32Array, subMeshes: Array<{ textureRecord: number, startIndex: number, primitiveCount: number }> }} CavernModel
 * @typedef {{ bounds: { min: number[], max: number[] }, sample: (x: number, y: number, z: number) => number, occupied?: (lo: number[], hi: number[]) => boolean }} Field
 */

// The 12 edges of a cell, as pairs of corner numbers (corner bit 1 = +x, 2 = +y, 4 = +z).
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/**
 * @param {Field} field
 * @param {{ cell?: number, chunk?: number, skip?: boolean }} [o] skip: leave unsampled the blocks whose middle lies deep in
 *   rock or air (the output is the same either way; false is for the test that says so)
 * @returns {Array<{ key: string, model: CavernModel }>}
 */
export function meshCavern(field, { cell = CAVERN_CELL_M, chunk = CAVERN_CHUNK_M, skip = true } = {}) {
  const { min, max } = field.bounds;
  // BUNNYFALL (2026-12-03, cavern shapes): the grid's planes sit half a centimetre off the whole centimetres the plan's
  // floors stand at: a floor lying on a plane of samples reads zero there, and the faint dips where parts join tip some of
  // those samples open, folding slivers into the floor.
  const o = min.map((v, a) => Math.floor(v / cell) * cell + (a === 1 ? GRID_SHIFT_M : 0));
  const N = [0, 1, 2].map((i) => Math.max(1, Math.ceil((max[i] - o[i]) / cell)));
  const cs = Math.max(1, Math.round(chunk / cell));
  const C = N.map((n) => Math.ceil(n / cs));
  const out = [];
  for (let ck = 0; ck < C[2]; ck++) for (let cj = 0; cj < C[1]; cj++) for (let ci = 0; ci < C[0]; ci++) {
    const start = [ci * cs, cj * cs, ck * cs], end = [0, 1, 2].map((a) => Math.min(start[a] + cs, N[a]));
    const lo = start.map((v, a) => o[a] + (v - 1) * cell), hi = end.map((v, a) => o[a] + (v + 1) * cell);
    if (field.occupied && !field.occupied(lo, hi)) continue;
    const model = meshChunk(field, o, cell, start, end, skip);
    if (model) out.push({ key: `${ci},${cj},${ck}`, model });
  }
  return out;
}

/**
 * @param {Field} field
 * @param {number[]} o the grid's origin
 * @param {number} cell
 * @param {number[]} start
 * @param {number[]} end
 * @returns {CavernModel|null}
 */
function meshChunk(field, o, cell, start, end, skip) {
  // Local point p stands for global grid point start - 1 + p, for p in [0, S).
  const S = end.map((e, a) => e - start[a] + 2);
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => (z * S[1] + y) * S[0] + x;
  const vals = new Float32Array(S[0] * S[1] * S[2]);
  // Blocks of BLOCK points on the global grid: one whose middle reads past DEEP takes that reading for all its points.
  const b0 = start.map((v) => Math.floor((v - 1) / BLOCK)), B = S.map((n, a) => Math.floor((start[a] - 2 + n) / BLOCK) - b0[a] + 1);
  const block = new Float32Array(B[0] * B[1] * B[2]);
  for (let k = 0; k < B[2]; k++) for (let j = 0; j < B[1]; j++) for (let i = 0; i < B[0]; i++) {
    const v = skip ? field.sample(o[0] + ((b0[0] + i) * BLOCK + MID) * cell, o[1] + ((b0[1] + j) * BLOCK + MID) * cell, o[2] + ((b0[2] + k) * BLOCK + MID) * cell) : 0;
    block[(k * B[1] + j) * B[0] + i] = Math.abs(v) > DEEP ? v : 0;
  }
  let neg = 0;
  const bi = S.map((n, a) => Int32Array.from({ length: n }, (_, p) => Math.floor((start[a] - 1 + p) / BLOCK) - b0[a]));
  let n = 0;
  // Each row of points along x: 1 all open, 2 all rock, 3 both. Cells and edges between rows of one kind are skipped.
  const rows = new Uint8Array(S[1] * S[2]);
  for (let z = 0; z < S[2]; z++) for (let y = 0; y < S[1]; y++) {
    const row = (bi[2][z] * B[1] + bi[1][y]) * B[0];
    let kind = 0;
    for (let x = 0; x < S[0]; x++, n++) {
      const v = block[row + bi[0][x]] || field.sample(o[0] + (start[0] - 1 + x) * cell, o[1] + (start[1] - 1 + y) * cell, o[2] + (start[2] - 1 + z) * cell);
      vals[n] = v;
      if (v < 0) { neg++; kind |= 1; } else kind |= 2;
    }
    rows[z * S[1] + y] = kind;
  }
  const same = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => a !== 3 && a === b && a === c && a === d;
  if (neg === 0 || neg === vals.length) return null;

  // One vertex in each cell the surface crosses: the mean of its edges' crossings, with the field's normal there.
  const cellAt = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => (z * (S[1] - 1) + y) * (S[0] - 1) + x;
  const vert = new Int32Array((S[0] - 1) * (S[1] - 1) * (S[2] - 1)).fill(-1);
  /** @type {number[]} */
  const vp = [], vn = [];
  const corner = [0, 0, 0, 0, 0, 0, 0, 0];
  const off = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c & 1) + ((c >> 1) & 1) * S[0] + ((c >> 2) & 1) * S[0] * S[1]);
  for (let z = 0; z < S[2] - 1; z++) for (let y = 0; y < S[1] - 1; y++) {
    const r = z * S[1] + y;
    if (same(rows[r], rows[r + 1], rows[r + S[1]], rows[r + S[1] + 1])) continue;
    for (let x = 0; x < S[0] - 1; x++) {
      const base = at(x, y, z);
      let mask = 0;
      for (let c = 0; c < 8; c++) { const v = vals[base + off[c]]; corner[c] = v; if (v < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of EDGES) {
        const va = corner[a], vb = corner[b];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        sx += (a & 1) + (((b & 1) - (a & 1)) * t);
        sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t);
        sz += ((a >> 2) & 1) + ((((b >> 2) & 1) - ((a >> 2) & 1)) * t);
        n++;
      }
      const px = o[0] + (start[0] - 1 + x + sx / n) * cell, py = o[1] + (start[1] - 1 + y + sy / n) * cell, pz = o[2] + (start[2] - 1 + z + sz / n) * cell;
      // The field's slope across the cell, from its corners.
      const gx = corner[1] + corner[3] + corner[5] + corner[7] - corner[0] - corner[2] - corner[4] - corner[6];
      const gy = corner[2] + corner[3] + corner[6] + corner[7] - corner[0] - corner[1] - corner[4] - corner[5];
      const gz = corner[4] + corner[5] + corner[6] + corner[7] - corner[0] - corner[1] - corner[2] - corner[3];
      const gl = Math.hypot(gx, gy, gz) || 1;
      vert[cellAt(x, y, z)] = vp.length / 3;
      vp.push(px, py, pz);
      vn.push(-gx / gl, -gy / gl, -gz / gl);
    }
  }

  /** @type {number[][]} */
  const tris = [[], [], []];
  const emit = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number[]} */ toward) => {
    const ax = vp[a * 3], ay = vp[a * 3 + 1], az = vp[a * 3 + 2];
    const ux = vp[b * 3] - ax, uy = vp[b * 3 + 1] - ay, uz = vp[b * 3 + 2] - az, wx = vp[c * 3] - ax, wy = vp[c * 3 + 1] - ay, wz = vp[c * 3 + 2] - az;
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    if (nx * toward[0] + ny * toward[1] + nz * toward[2] < 0) { const s = b; b = c; c = s; nx = -nx; ny = -ny; nz = -nz; }
    const up = ny / l;
    tris[up > FLOOR_Y ? FLOOR : up < CEILING_Y ? CEILING : WALL].push(a, b, c, nx / l, up, nz / l);
  };
  // 1 when the face a, b, c, wound toward the open side, leans against the field's normals at its corners.
  const folds = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number[]} */ toward) => {
    const ax = vp[a * 3], ay = vp[a * 3 + 1], az = vp[a * 3 + 2];
    const ux = vp[b * 3] - ax, uy = vp[b * 3 + 1] - ay, uz = vp[b * 3 + 2] - az, wx = vp[c * 3] - ax, wy = vp[c * 3 + 1] - ay, wz = vp[c * 3 + 2] - az;
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * toward[0] + ny * toward[1] + nz * toward[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const mx = vn[a * 3] + vn[b * 3] + vn[c * 3], my = vn[a * 3 + 1] + vn[b * 3 + 1] + vn[c * 3 + 1], mz = vn[a * 3 + 2] + vn[b * 3 + 2] + vn[c * 3 + 2];
    return nx * mx + ny * my + nz * mz < 0 ? 1 : 0;
  };
  // Each owned grid edge the surface crosses joins the four cells around it.
  const step = [1, S[0], S[0] * S[1]], cstep = [1, S[0] - 1, (S[0] - 1) * (S[1] - 1)];
  const dir = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], back = [[-1, 0, 0], [0, -1, 0], [0, 0, -1]];
  for (let z = 1; z < S[2] - 1; z++) for (let y = 1; y < S[1] - 1; y++) {
    const r = z * S[1] + y;
    if (same(rows[r], rows[r], rows[r + 1], rows[r + S[1]])) continue;
    for (let x = 1; x < S[0] - 1; x++) {
      const p = at(x, y, z), v0 = vals[p], cp = cellAt(x, y, z);
      for (let a = 0; a < 3; a++) {
        if ((v0 < 0) === (vals[p + step[a]] < 0)) continue;
        // The open side is the one with the negative sample; the face looks toward it.
        const toward = v0 < 0 ? back[a] : dir[a];
        const du = cstep[(a + 1) % 3], dw = cstep[(a + 2) % 3];
        const q00 = vert[cp - du - dw], q10 = vert[cp - dw], q11 = vert[cp], q01 = vert[cp - du];
        if (q00 < 0 || q10 < 0 || q11 < 0 || q01 < 0) continue;
        // Split the quad along the diagonal whose two halves both face the open side (a fold shows as one that doesn't).
        if (folds(q00, q10, q11, toward) + folds(q00, q11, q01, toward) <= folds(q10, q11, q01, toward) + folds(q10, q01, q00, toward)) {
          emit(q00, q10, q11, toward);
          emit(q00, q11, q01, toward);
        } else {
          emit(q10, q11, q01, toward);
          emit(q10, q01, q00, toward);
        }
      }
    }
  }
  const count = tris[0].length + tris[1].length + tris[2].length;
  if (!count) return null;
  const nTri = count / 6;
  const positions = new Float32Array(nTri * 9), normals = new Float32Array(nTri * 9), uvs = new Float32Array(nTri * 6), indices = new Uint32Array(nTri * 3);
  const subMeshes = [];
  let v = 0;
  for (let rec = 0; rec < 3; rec++) {
    const list = tris[rec], first = v;
    for (let i = 0; i < list.length; i += 6) {
      const fx = Math.abs(list[i + 3]), fy = Math.abs(list[i + 4]), fz = Math.abs(list[i + 5]);
      for (let k = 0; k < 3; k++) {
        const q = list[i + k] * 3;
        const px = vp[q], py = vp[q + 1], pz = vp[q + 2];
        positions[v * 3] = px; positions[v * 3 + 1] = py; positions[v * 3 + 2] = pz;
        normals[v * 3] = vn[q]; normals[v * 3 + 1] = vn[q + 1]; normals[v * 3 + 2] = vn[q + 2];
        if (fy >= fx && fy >= fz) { uvs[v * 2] = px * UV; uvs[v * 2 + 1] = pz * UV; }
        else if (fx >= fz) { uvs[v * 2] = pz * UV; uvs[v * 2 + 1] = py * UV; }
        else { uvs[v * 2] = px * UV; uvs[v * 2 + 1] = py * UV; }
        indices[v] = v;
        v++;
      }
    }
    if (v > first) subMeshes.push({ textureRecord: rec, startIndex: first, primitiveCount: (v - first) / 3 });
  }
  return { positions, normals, uvs, indices, subMeshes };
}
