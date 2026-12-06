// @ts-check
// WILD LANDS: the rivers past the streamed land, in the far ring (render/farRing.js). Rivers and great rivers are coarse
// ribbons and lakes fans, at their surface height and flagged as the ring's sea so they wear its water; falls of 20 m
// or more stand as white sheets at their lips, facing downstream. Streams never reach the ring. The ring draws without
// depth, cell by cell, so each triangle is filed under the ring cell its centre falls in (`cellStart`, like a CSR
// index) and drawn right after that cell's land. Frame: the ring's - x = (gx / 128 - baseX) * TERRAIN_SIZE,
// z = (gy / 128 - 500 + baseY) * TERRAIN_SIZE, y = units * STREAMING_TERRAIN_SCALE.
// More: tools/codex/cards/wild-lands-river-water.md.

import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE } from '../world/terrainSampler.js';
import { RIVER_TILE } from '../world/riverField.js';

/** The narrowest a ribbon is drawn (samples a side), so a river still reads kilometres off. */
const MIN_HALF = Object.freeze([0, 6, 9]);
/** Ribbon points at least this far apart (samples). */
const STEP = 12;
/** The least drop (metres) of a fall the ring shows. */
export const FAR_FALL_M = 20;
const LIFT = 0;     // units over the surface: none, the ring draws without depth (its cell order decides)
const WATER_RGB = [70, 96, 112], FALL_RGB = [236, 240, 242];

/**
 * @param {import('../world/riverField.js').RiverNet | null} net @param {number} baseX @param {number} baseY
 * @param {number} radius the ring's radius in map pixels
 * @returns {{ positions: Float32Array, normals: Float32Array, colors: Uint8Array, sea: Uint8Array, indices: Uint32Array, cellStart: Uint32Array }}
 */
export function buildFarRivers(net, baseX, baseY, radius) {
  const side = 2 * radius + 1, cells = (side - 1) * (side - 1);
  const pos = [], nrm = [], col = [], sea = [], tris = [];   // tris: [cell, a, b, c]
  const x0 = baseX - radius + 0.5, x1 = baseX + radius + 0.5;   // the ring's vertices, in map x
  const fz = (gy) => (gy / RIVER_TILE - 500 + baseY);           // in pixels, the ring's z / TERRAIN_SIZE
  const z0 = -radius + 0.5, z1 = radius + 0.5;                    // the ring's vertices, in z / TERRAIN_SIZE
  const inside = (gx, gy) => { const x = gx / RIVER_TILE, z = fz(gy); return x >= x0 && x <= x1 && z >= z0 && z <= z1; };
  const clampX = (x) => Math.max((x0 - baseX) * TERRAIN_SIZE, Math.min((x1 - baseX) * TERRAIN_SIZE, x));
  const clampZ = (z) => Math.max(z0 * TERRAIN_SIZE, Math.min(z1 * TERRAIN_SIZE, z));
  const vertex = (gx, gy, units, rgb, wet, n = [0, 1, 0]) => {
    pos.push(clampX((gx / RIVER_TILE - baseX) * TERRAIN_SIZE), units * STREAMING_TERRAIN_SCALE, clampZ(fz(gy) * TERRAIN_SIZE));
    nrm.push(n[0], n[1], n[2]); col.push(rgb[0], rgb[1], rgb[2]); sea.push(wet ? 255 : 0);
    return pos.length / 3 - 1;
  };
  // the ring cell a ground point falls in: cell i spans the vertices i and i + 1
  const cellOf = (gx, gy) => {
    const i = Math.floor(gx / RIVER_TILE - x0), j = Math.floor(radius - fz(gy) + 0.5);
    return i >= 0 && j >= 0 && i < side - 1 && j < side - 1 ? j * (side - 1) + i : -1;
  };
  const tri = (a, b, c) => {
    const k = cellOf((pos[3 * a] + pos[3 * b] + pos[3 * c]) / 3 / TERRAIN_SIZE * RIVER_TILE + baseX * RIVER_TILE,
      ((pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2]) / 3 / TERRAIN_SIZE + 500 - baseY) * RIVER_TILE);
    if (k >= 0) tris.push(k, a, b, c);
  };
  if (net) {
    // the records in the ring's tiles
    const reaches = new Set(), lakes = new Set(), falls = new Set();
    for (let px = baseX - radius - 1; px <= baseX + radius + 1; px++) {
      for (let py = baseY - radius - 1; py <= baseY + radius + 1; py++) {
        const t = net.tiles.get(px * 65536 + (500 - py));
        if (!t) continue;
        for (const r of t.reaches) if (net.reaches[r].cls > 0) reaches.add(r);
        for (const l of t.lakes) lakes.add(l);
        for (const f of t.falls) falls.add(f);
      }
    }
    for (const ri of reaches) {
      const r = net.reaches[ri], p = r.pts, keep = [];
      for (let k = 0; k < p.length; k += 5) {
        const last = keep.length ? keep[keep.length - 1] : -1;
        if (last < 0 || k === p.length - 5 || Math.hypot(p[k] - p[last], p[k + 1] - p[last + 1]) >= STEP) keep.push(k);
      }
      let prev = null;
      for (let q = 0; q < keep.length; q++) {
        const k = keep[q], a = keep[Math.max(0, q - 1)], b = keep[Math.min(keep.length - 1, q + 1)];
        if (!inside(p[k], p[k + 1])) { prev = null; continue; }
        let dx = p[b] - p[a], dy = p[b + 1] - p[a + 1];
        const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const h = Math.max(p[k + 2] / 2, MIN_HALF[r.cls] ?? 6), u = p[k + 4] + LIFT;
        const l = vertex(p[k] - dy * h, p[k + 1] + dx * h, u, WATER_RGB, true), rr = vertex(p[k] + dy * h, p[k + 1] - dx * h, u, WATER_RGB, true);
        if (prev) { tri(prev[0], prev[1], rr); tri(prev[0], rr, l); }
        prev = [l, rr];
      }
    }
    for (const li of lakes) {
      const lk = net.lakes[li];
      if (!inside(lk.gx, lk.gy)) continue;
      const u = lk.level + LIFT, c = vertex(lk.gx, lk.gy, u, WATER_RGB, true), ring = [];
      const o = lk.outline;
      if (o.length >= 6) for (let k = 0; k < o.length; k += 2) ring.push(vertex(o[k], o[k + 1], u, WATER_RGB, true));
      else for (let k = 0; k < 12; k++) ring.push(vertex(lk.gx + lk.r * Math.cos((k * Math.PI) / 6), lk.gy + lk.r * Math.sin((k * Math.PI) / 6), u, WATER_RGB, true));
      for (let k = 0; k < ring.length; k++) tri(c, ring[k], ring[(k + 1) % ring.length]);
    }
    for (const fi of falls) {
      const f = net.falls[fi];
      if ((f.top - f.foot) * STREAMING_TERRAIN_SCALE < FAR_FALL_M || !inside(f.gx, f.gy)) continue;
      const h = Math.max(2, f.width / 2), ax = -f.dirY * h, ay = f.dirX * h, n = [f.dirX, 0, f.dirY];
      const a = vertex(f.gx + ax, f.gy + ay, f.top, FALL_RGB, false, n), b = vertex(f.gx - ax, f.gy - ay, f.top, FALL_RGB, false, n);
      const c = vertex(f.gx - ax, f.gy - ay, f.foot, FALL_RGB, false, n), d = vertex(f.gx + ax, f.gy + ay, f.foot, FALL_RGB, false, n);
      tri(a, b, c); tri(a, c, d);
    }
  }
  // file the triangles by cell
  const cellStart = new Uint32Array(cells + 1);
  for (let t = 0; t < tris.length; t += 4) cellStart[tris[t] + 1] += 3;
  for (let k = 0; k < cells; k++) cellStart[k + 1] += cellStart[k];
  const indices = new Uint32Array(cellStart[cells]), at = cellStart.slice(0, cells);
  for (let t = 0; t < tris.length; t += 4) { const o = at[tris[t]]; indices[o] = tris[t + 1]; indices[o + 1] = tris[t + 2]; indices[o + 2] = tris[t + 3]; at[tris[t]] += 3; }
  return {
    positions: Float32Array.from(pos), normals: Float32Array.from(nrm), colors: Uint8Array.from(col), sea: Uint8Array.from(sea),
    indices, cellStart,
  };
}
