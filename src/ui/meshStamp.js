export const STAMP_INK = 0xffffffff;

/**
 * @param {{positions: ArrayLike<number>, indices: ArrayLike<number>}} mesh
 * @param {number} size
 * @param {{ink?: number, pad?: number}} opts
 * @returns {{width:number, height:number, colors:Uint32Array, span:number, worldPerPx:number}}
 */
export function rasterizeTopDown(mesh, size = 128, { ink = STAMP_INK, pad = 1 } = {}) {
  const w = Math.max(1, Math.trunc(size));
  const colors = new Uint32Array(w * w);
  const empty = { width: w, height: w, colors, span: 0, worldPerPx: 0 };
  const pos = mesh?.positions ?? null;
  const idx = mesh?.indices ?? null;
  if (!pos || !idx || idx.length < 3) return empty;

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let v = 0; v < pos.length; v += 3) {
    if (pos[v] < minX) minX = pos[v];
    if (pos[v] > maxX) maxX = pos[v];
    if (pos[v + 2] < minZ) minZ = pos[v + 2];
    if (pos[v + 2] > maxZ) maxZ = pos[v + 2];
  }
  const spanX = maxX - minX, spanZ = maxZ - minZ;
  const span = Math.max(spanX, spanZ);
  if (!(span > 0)) return empty;
  const inner = w - 2 * pad;
  const k = inner / span;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const toPx = (x) => w / 2 + (x - cx) * k;
  const toPy = (z) => w / 2 - (z - cz) * k;

  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = toPx(pos[a]), ay = toPy(pos[a + 2]);
    const bx = toPx(pos[b]), by = toPy(pos[b + 2]);
    const cxp = toPx(pos[c]), cy = toPy(pos[c + 2]);
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cxp - ax);
    if (area === 0) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cxp)));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cxp)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const y1 = Math.min(w - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let py = y0; py <= y1; py++) {
      const sy = py + 0.5;
      for (let px = x0; px <= x1; px++) {
        const sx = px + 0.5;
        const w0 = (bx - ax) * (sy - ay) - (by - ay) * (sx - ax);
        const w1 = (cxp - bx) * (sy - by) - (cy - by) * (sx - bx);
        const w2 = (ax - cxp) * (sy - cy) - (ay - cy) * (sx - cxp);
        const neg = w0 <= 0 && w1 <= 0 && w2 <= 0;
        const posi = w0 >= 0 && w1 >= 0 && w2 >= 0;
        if (neg || posi) colors[py * w + px] = ink;
      }
    }
  }
  return { width: w, height: w, colors, span, worldPerPx: 1 / k };
}

export function rasterizeDisc(size = 64, { ink = STAMP_INK } = {}) {
  const w = Math.max(1, Math.trunc(size));
  const colors = new Uint32Array(w * w);
  const r = w / 2, r2 = r * r;
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx * dx + dy * dy <= r2) colors[y * w + x] = ink;
    }
  }
  return { width: w, height: w, colors };
}
