// BUNNYFALL (2026-12-03, deep caverns): a test helper - straight-down and straight-up rays against meshed cavern chunks,
// through a 2 m grid over the ground so a test can cast thousands of them.
const CELL = 2;

/** @param {Array<{ model: { positions: Float32Array, subMeshes: Array<{ textureRecord: number, startIndex: number, primitiveCount: number }> } }>} chunks */
export function createRayGrid(chunks) {
  /** @type {Map<string, Array<{ p: Float32Array, i: number, rec: number }>>} */
  const grid = new Map();
  for (const { model } of chunks) for (const s of model.subMeshes) for (let t = 0; t < s.primitiveCount; t++) {
    const i = (s.startIndex + t * 3) * 3, p = model.positions;
    const xs = [p[i], p[i + 3], p[i + 6]], zs = [p[i + 2], p[i + 5], p[i + 8]];
    for (let gx = Math.floor(Math.min(...xs) / CELL); gx <= Math.floor(Math.max(...xs) / CELL); gx++) for (let gz = Math.floor(Math.min(...zs) / CELL); gz <= Math.floor(Math.max(...zs) / CELL); gz++) {
      const key = `${gx},${gz}`;
      let list = grid.get(key);
      if (!list) grid.set(key, list = []);
      list.push({ p, i, rec: s.textureRecord });
    }
  }
  /** The heights where the vertical line through (x, z) meets a triangle, with the triangle's record. */
  const hits = (/** @type {number} */ x, /** @type {number} */ z) => {
    const out = [];
    for (const { p, i, rec } of grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      out.push({ y: u * p[i + 1] + v * p[i + 4] + w * p[i + 7], rec });
    }
    return out;
  };
  return {
    /** Distance down from `at` to the first surface, or Infinity past `max`. */
    down(/** @type {number[]} */ at, max = 10) {
      let best = Infinity, rec = -1;
      for (const h of hits(at[0], at[2])) { const d = at[1] - h.y; if (d >= 0 && d < best && d <= max) { best = d; rec = h.rec; } }
      return { d: best, rec };
    },
    /** Distance up from `at` to the first surface, or Infinity past `max`. */
    up(/** @type {number[]} */ at, max = 30) {
      let best = Infinity;
      for (const h of hits(at[0], at[2])) { const d = h.y - at[1]; if (d >= 0 && d < best && d <= max) best = d; }
      return best;
    },
  };
}
