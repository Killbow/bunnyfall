// WILD LANDS: the bakes' grid. A bake cell (u east, v north, `simR` cells a map pixel) as the map pixel and the place in
// it (0..span samples) it reads. A cell past the map's edge reads the nearest edge of the map: the land carries on flat
// beyond it, so the edge is never a cliff into nothing that the erosion bake would drain the land beside it into.

const MAP_W = 1000, MAP_H = 500;

/** @param {number} u @param {number} v @param {number} simR @param {number} span @returns {{ px: number, py: number, lx: number, ly: number }} */
export function mapCell(u, v, simR, span) {
  const k = span / simR;
  let px = Math.floor(u / simR), lx = (u - px * simR) * k;
  if (px < 0) { px = 0; lx = 0; } else if (px >= MAP_W) { px = MAP_W - 1; lx = span; }
  let r = Math.floor(v / simR), ly = (v - r * simR) * k;
  if (r < 1) { r = 1; ly = 0; } else if (r > MAP_H) { r = MAP_H; ly = span; }
  return { px, py: MAP_H - r, lx, ly };
}
