// @ts-check
// WILD LANDS: the water of rivers and lakes as meshes, one per map pixel, in the pixel's local frame (x east, z north,
// 6.4 a ground sample, y = units * 1.25 as the terrain grid). A reach is a ribbon: an odd number of water columns
// across (5 to 11 by width) from bank to bank, one skirt column past each bank that runs on under the ground (the bank
// hides it, so the waterline is where the carved ground meets the surface, not where the mesh stops), and a row every
// ground sample along. A segment belongs to the pixel its first point stands in, and a row is computed from the reach's
// own points only, so two pixels draw their shared row from the same numbers. A lake is a flat fan at its level. A reach
// that ends at the sea runs one row on past its end at sea level, over the sea's own sheet. Drawn by render/riverWater.js.
// More: tools/codex/cards/wild-lands-river-water.md.

import { RIVER_DEPTH, RIVER_SPEED } from './riverField.js';
import { SCALED_BEACH_ELEVATION } from './terrainSampler.js';

/** How far past each bank (samples) the skirt column runs under the ground. */
export const RIVER_SKIRT = 1.5;
const SAMPLE = 6.4, UNIT = 1.25;
const LAKE_DEPTH = 4;       // units at a lake's middle (a lake's bed is the bowl the ground already has)
const LAKE_SKIRT = 1.15;    // the lake's skirt ring, a share of its outline's reach

/** Water columns across a reach (odd, 5 to 11) by its widest point (samples). @param {number} width */
const columnsFor = (width) => Math.max(5, Math.min(11, 2 * Math.round(width / 4) + 3));

/** The channel's water depth (units) a share q of the half width out from the middle, as riverCarve cuts it. */
function depthAcross(q, deep) {
  if (q < 0.6) return deep;
  const t = Math.min(1, (q - 0.6) / 0.4);
  return deep * (1 - 0.85 * t * t * (3 - 2 * t));
}

/**
 * The water of every reach segment and lake that belongs to pixel (px, py).
 * @param {number} px @param {number} py
 * @param {{ reaches: import('./riverField.js').Reach[], lakes: import('./riverField.js').Lake[] }} net  riversNearPixel(px, py)
 * @returns {{ positions: Float32Array, flow: Float32Array, depth: Float32Array, indices: Uint32Array } | null}
 */
export function buildRiverMeshes(px, py, net) {
  const ox = px * 128, oy = (500 - py) * 128;
  const pos = [], flow = [], depth = [], idx = [];
  const mine = (gx, gy) => Math.floor(gx / 128) === px && Math.floor(gy / 128) === 500 - py;
  for (const r of net.reaches) {
    const p = r.pts, n = p.length / 5;
    if (n < 2) continue;
    let wide = 0;
    for (let k = 0; k < n; k++) if (p[5 * k + 2] > wide) wide = p[5 * k + 2];
    const C = columnsFor(wide), across = C + 2, deep = RIVER_DEPTH[r.cls];
    // the left normal at point k: the reach's direction through it (its neighbours), from its own points only
    const normalAt = (k) => {
      const a = 5 * Math.max(0, k - 1), b = 5 * Math.min(n - 1, k + 1);
      const tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], L = Math.sqrt(tx * tx + ty * ty) || 1;
      return [-ty / L, tx / L];
    };
    const mouth = r.down < 0 && p[5 * (n - 1) + 4] <= SCALED_BEACH_ELEVATION + 0.01;
    let prev = -1;   // the first vertex of the last row written for this reach in this pixel
    const row = (cx, cy, nx, ny, half, surf, fx, fy) => {
      const first = pos.length / 3;
      for (let j = 0; j < across; j++) {
        let off, d;
        if (j === 0) { off = -half - RIVER_SKIRT; d = 0; }
        else if (j === across - 1) { off = half + RIVER_SKIRT; d = 0; }
        else { off = -half + ((j - 1) * 2 * half) / (C - 1); d = depthAcross(Math.abs(off) / (half || 1), deep); }
        pos.push((cx + nx * off - ox) * SAMPLE, surf * UNIT, (cy + ny * off - oy) * SAMPLE);
        flow.push(fx, fy);
        depth.push(d * UNIT);
      }
      if (prev >= 0) for (let j = 0; j + 1 < across; j++) {
        const a = prev + j, b = prev + j + 1, c = first + j, e = first + j + 1;
        idx.push(a, c, b, b, c, e);
      }
      prev = first;
    };
    for (let k = 0; k + 1 < n; k++) {
      const a = 5 * k, b = a + 5;
      if (!mine(p[a], p[a + 1])) { prev = -1; continue; }
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], L = Math.sqrt(ux * ux + uy * uy) || 1;
      const slope = ((p[a + 4] - p[b + 4]) * UNIT) / (L * SAMPLE);
      const speed = RIVER_SPEED[r.cls] + 4 * (slope > 0 ? slope : 0), fx = (ux / L) * speed, fy = (uy / L) * speed;
      const na = normalAt(k), nb = normalAt(k + 1), steps = Math.max(1, Math.ceil(L));
      // a row at the segment's start only where no row of this reach ends there already (the last segment's end)
      for (let i = prev >= 0 ? 1 : 0; i <= steps; i++) {
        const t = i / steps, nx = na[0] + (nb[0] - na[0]) * t, ny = na[1] + (nb[1] - na[1]) * t, nl = Math.sqrt(nx * nx + ny * ny) || 1;
        row(p[a] + ux * t, p[a + 1] + uy * t, nx / nl, ny / nl, (p[a + 2] + (p[b + 2] - p[a + 2]) * t) / 2, p[a + 4] + (p[b + 4] - p[a + 4]) * t, fx, fy);
      }
      if (mouth && k + 2 === n) {
        // one row on past the mouth, over the sea's sheet
        row(p[b] + ux / L, p[b + 1] + uy / L, nb[0], nb[1], p[b + 2] / 2, p[b + 4], fx, fy);
      }
    }
  }
  for (const l of net.lakes) {
    if (!mine(l.gx, l.gy)) continue;
    const o = l.outline, m = o.length / 2, centre = pos.length / 3;
    pos.push((l.gx - ox) * SAMPLE, l.level * UNIT, (l.gy - oy) * SAMPLE); flow.push(0, 0); depth.push(Math.min(LAKE_DEPTH, l.r * 0.2) * UNIT);
    for (let k = 0; k < m; k++) {
      const x = o[2 * k], y = o[2 * k + 1];
      pos.push((x - ox) * SAMPLE, l.level * UNIT, (y - oy) * SAMPLE); flow.push(0, 0); depth.push(0.1 * UNIT);
      pos.push((l.gx + (x - l.gx) * LAKE_SKIRT - ox) * SAMPLE, l.level * UNIT, (l.gy + (y - l.gy) * LAKE_SKIRT - oy) * SAMPLE); flow.push(0, 0); depth.push(0);
    }
    for (let k = 0; k < m; k++) {
      const a = centre + 1 + 2 * k, b = centre + 1 + 2 * ((k + 1) % m);
      idx.push(centre, a, b, a, a + 1, b, b, a + 1, b + 1);
    }
  }
  if (!idx.length) return null;
  return { positions: Float32Array.from(pos), flow: Float32Array.from(flow), depth: Float32Array.from(depth), indices: Uint32Array.from(idx) };
}
