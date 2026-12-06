// @ts-check
// WILD LANDS: a waterfall's curtain (the Fall records of world/riverField.js). The water leaves the lip of the upper
// reach at its surface (`top`), across the fall's `width`, and drops to the plunge pool's surface (`foot`), bowing out
// downstream as it falls (a tenth of its height at the foot) and running a metre under the pool so no seam shows. Rows
// down, columns across, uv: u across (0..1), v down in metres (the shader's streaks scroll along it). The mesh is in a
// pixel's local frame as world/riverMesh.js (x east, z north, 6.4 a sample, y = units * 1.25). Drawn by
// render/waterfallFx.js, heard through audio/waterfallAudio.js. More: tools/codex/cards/wild-lands-river-water.md.

/** How far out the curtain bows at its foot, as a share of its height. */
export const FALL_BOW = 0.1;
const SAMPLE = 6.4, UNIT = 1.25, ROWS = 8, COLS = 5, SINK = 1;

/**
 * @param {import('./riverField.js').Fall} f
 * @param {number} [ox] @param {number} [oy]  the frame's origin in ground samples (a pixel's south-west corner)
 * @returns {{ positions: Float32Array, uv: Float32Array, indices: Uint32Array }}
 */
export function buildFallMesh(f, ox = 0, oy = 0) {
  const H = (f.top - f.foot) * UNIT, L = Math.sqrt(f.dirX * f.dirX + f.dirY * f.dirY) || 1, dx = f.dirX / L, dy = f.dirY / L;
  const nx = -dy, ny = dx, half = f.width / 2;
  const pos = new Float32Array((ROWS + 2) * COLS * 3), uv = new Float32Array((ROWS + 2) * COLS * 2), idx = [];
  let v = 0;
  for (let r = 0; r <= ROWS + 1; r++) {
    // the last row runs on SINK metres under the pool, straight down from the foot
    const s = r <= ROWS ? r / ROWS : 1, out = (FALL_BOW * H * (1 - (1 - s) * (1 - s))) / SAMPLE;
    const y = r <= ROWS ? f.top * UNIT - H * s : f.foot * UNIT - SINK;
    for (let c = 0; c < COLS; c++) {
      const off = -half + (c * 2 * half) / (COLS - 1);
      pos[3 * v] = (f.gx + dx * out + nx * off - ox) * SAMPLE;
      pos[3 * v + 1] = y;
      pos[3 * v + 2] = (f.gy + dy * out + ny * off - oy) * SAMPLE;
      uv[2 * v] = c / (COLS - 1);
      uv[2 * v + 1] = f.top * UNIT - y;
      v++;
    }
  }
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c + 1 < COLS; c++) {
    const a = r * COLS + c, b = a + 1, d = a + COLS, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  return { positions: pos, uv, indices: Uint32Array.from(idx) };
}

/**
 * The falls whose lip stands in pixel (px, py) and their curtains as one mesh in the pixel's frame; null with none.
 * @param {number} px @param {number} py @param {import('./riverField.js').Fall[]} falls  riversNearPixel(px, py).falls
 * @returns {{ falls: import('./riverField.js').Fall[], mesh: { positions: Float32Array, uv: Float32Array, indices: Uint32Array } } | null}
 */
export function buildPixelFalls(px, py, falls) {
  const ox = px * 128, oy = (500 - py) * 128;
  const mine = falls.filter((f) => Math.floor(f.gx / 128) === px && Math.floor(f.gy / 128) === 500 - py && f.top > f.foot);
  if (!mine.length) return null;
  const parts = mine.map((f) => buildFallMesh(f, ox, oy));
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.positions.length / 3; ni += p.indices.length; }
  const positions = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), indices = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const p of parts) {
    positions.set(p.positions, v * 3); uv.set(p.uv, v * 2);
    for (let k = 0; k < p.indices.length; k++) indices[i++] = p.indices[k] + v;
    v += p.positions.length / 3;
  }
  return { falls: mine, mesh: { positions, uv, indices } };
}
