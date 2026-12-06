// WILD LANDS: what the bakes take from Hazelnut's map and the towns. Hazelnut's compass masks (vendor/roads-hazelnut,
// bits as src/world/pathData.js) become chains of ground points through pixel centres, corners cut by Chaikin passes as
// the travel map draws them; every location's footprint, grown by 60 m, is kept out of the rivers.
import { DIR_DELTA } from '../src/world/roadNetwork.js';
import { footprintSamples, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';

const HALF = SPAN / 2;
const centreOf = (i) => [(i % MAP_W) * SPAN + HALF, (MAP_H - Math.floor(i / MAP_W)) * SPAN + HALF];

function chaikin(pts) {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const out = [pts[0], pts[1]];
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2], by = pts[2 * i + 3];
    out.push(0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by, 0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by);
  }
  out.push(pts[2 * n - 2], pts[2 * n - 1]);
  return out;
}

/**
 * The runs of a compass mask as chains of [gx, gy] points, each run once, from an end (or any point of a loop).
 * @param {Uint8Array} mask 1000 x 500 compass bits
 * @param {{ smooth?: number }} [o] Chaikin passes (2)
 * @returns {Float32Array[]}
 */
export function hazelnutPolylines(mask, o = {}) {
  const passes = o.smooth ?? 2;
  /** @type {Map<number, Set<number>>} */
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b); };
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i];
    if (!m) continue;
    const x = i % MAP_W, y = Math.floor(i / MAP_W);
    for (const [bit, dx, dy] of DIR_DELTA) {
      if (!(m & bit)) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const j = ny * MAP_W + nx;
      link(i, j); link(j, i);
    }
  }
  const used = new Set(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), out = [];
  const walk = (start, next) => {
    const chain = [start];
    let prev = start, cur = next;
    used.add(key(start, next));
    for (;;) {
      chain.push(cur);
      const nb = adj.get(cur);
      if (nb.size !== 2) break;
      let go = -1;
      for (const j of nb) if (j !== prev && !used.has(key(cur, j))) go = j;
      if (go < 0) break;
      used.add(key(cur, go)); prev = cur; cur = go;
    }
    let pts = [];
    for (const i of chain) pts.push(...centreOf(i));
    for (let p = 0; p < passes; p++) pts = chaikin(pts);
    out.push(Float32Array.from(pts));
  };
  const nodes = [...adj.keys()].sort((a, b) => a - b);
  for (const i of nodes) if (adj.get(i).size !== 2) for (const j of [...adj.get(i)].sort((a, b) => a - b)) if (!used.has(key(i, j))) walk(i, j);
  for (const i of nodes) for (const j of [...adj.get(i)].sort((a, b) => a - b)) if (!used.has(key(i, j))) walk(i, j);
  return out;
}

/**
 * How the bakes lower Hazelnut's courses before the water runs, in the erosion bake's units (a sim cell of height is
 * 20.48 scaled units, a cell 4 samples): `depth` at the line, fading to nothing at `reach` cells. Towns are raised
 * KEEP_RAISE cells of height.
 */
export const SEED_RIVER = Object.freeze({ depth: 3, reach: 1.5 }), SEED_STREAM = Object.freeze({ depth: 1.5, reach: 1 }), KEEP_RAISE = 2;

/** Ground margin around every footprint: 60 m. */
export const KEEP_OUT_MARGIN = 60 / 6.4;

/**
 * Every location's footprint in ground coordinates, grown by KEEP_OUT_MARGIN.
 * @param {{ rows: Array<{ px: number, py: number, loc: object }> }} world
 * @returns {Array<{ gx0: number, gy0: number, gx1: number, gy1: number }>}
 */
export function keepOutRects(world) {
  const out = [];
  for (const r of world.rows) {
    if (r.px < 0 || r.py < 0 || r.px >= MAP_W || r.py >= MAP_H) continue;
    const f = footprintSamples(r.loc), ox = r.px * SPAN, oy = (MAP_H - r.py) * SPAN;
    out.push({ gx0: ox + f.x0 - KEEP_OUT_MARGIN, gx1: ox + f.x1 + 1 + KEEP_OUT_MARGIN, gy0: oy + f.y0 - KEEP_OUT_MARGIN, gy1: oy + f.y1 + 1 + KEEP_OUT_MARGIN });
  }
  return out;
}

/** True when a ground point lies in any rect. */
export function inRects(rects, gx, gy) {
  for (const r of rects) if (gx >= r.gx0 && gx <= r.gx1 && gy >= r.gy0 && gy <= r.gy1) return true;
  return false;
}
