// @ts-check
// GRAND CITIES: a town's streets as lines, for what is set along them (infill.js: houses along a street's edge;
// propPlan.js: lanterns and the like along its kerb). Streets are the walkers' grid's road cells (ground tiles 46, 47
// and 55, weight 15 in cityNavigation.js), the same in every climate. A run is a straight line of cells beside an
// edge, all facing the same one of eight ways, in order along it. Pure.
import { NAV_CELL, HALF_CELL } from '../cityNavigation.js';

/** The road's weight in the walkers' grid. */
export const ROAD_WEIGHT = 15;

/** The eight ways, east first, counter-clockwise in (x, z): [x, z] unit vectors. */
export const WAYS = Object.freeze(Array.from({ length: 8 }, (_, k) => {
  const x = Math.cos((k * Math.PI) / 4), z = Math.sin((k * Math.PI) / 4);
  return Object.freeze([Math.abs(x) < 1e-9 ? 0 : x, Math.abs(z) < 1e-9 ? 0 : z]);
}));

/**
 * The way from a cell toward the cells `toward` says yes to, within three cells, snapped to one of the eight (an index
 * into WAYS), or -1 when there are none. @param {number} gx @param {number} gy @param {number} W @param {number} H
 * @param {(i: number) => boolean} toward
 */
export function wayToward(gx, gy, W, H, toward) {
  let sx = 0, sz = 0;
  for (let y = gy - 3; y <= gy + 3; y++) for (let x = gx - 3; x <= gx + 3; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H || !toward(y * W + x)) continue;
    const dx = x - gx, dy = y - gy, w = 1 / (dx * dx + dy * dy + 1);
    sx += dx * w; sz += dy * w;
  }
  if (Math.hypot(sx, sz) < 1e-6) return -1;
  return ((Math.round(Math.atan2(sz, sx) / (Math.PI / 4)) % 8) + 8) % 8;
}

/**
 * @typedef {{ k: number, a: number, step: number, cells: { t: number, gx: number, gy: number }[] }} StreetRun
 *   `k` the way it faces (WAYS[k] = r); `a` its line's place along r (metres, the cells' middles); `step` metres between
 *   neighbouring cells along it; `cells` in order along t = [-r.z, r.x], `t` each one's place along t
 */

/**
 * The straight runs of the cells `cells` lists, each facing `wayOf` of its cell (-1 leaves it out), split where they
 * break; runs shorter than `minLength` metres are dropped. In a fixed order (by way, line and place).
 * @param {Iterable<number>} cells grid indices @param {number} W the grid's width
 * @param {(gx: number, gy: number) => number} wayOf @param {number} [minLength]
 * @returns {StreetRun[]}
 */
export function streetRuns(cells, W, wayOf, minLength = 3) {
  /** @type {Map<string, { k: number, a: number, cells: { t: number, gx: number, gy: number }[] }>} */
  const lines = new Map();
  for (const i of cells) {
    const gx = i % W, gy = (i - gx) / W, k = wayOf(gx, gy);
    if (k < 0) continue;
    const r = WAYS[k], cx = gx * NAV_CELL + HALF_CELL, cz = gy * NAV_CELL + HALF_CELL, q = k % 2 ? NAV_CELL * Math.SQRT1_2 : NAV_CELL;
    const a = Math.round((cx * r[0] + cz * r[1]) / q), key = `${k}:${a}`;
    let line = lines.get(key);
    if (!line) lines.set(key, (line = { k, a: a * q, cells: [] }));
    line.cells.push({ t: -cx * r[1] + cz * r[0], gx, gy });
  }
  const runs = [];
  for (const key of [...lines.keys()].sort()) {
    const line = /** @type {NonNullable<ReturnType<typeof lines.get>>} */ (lines.get(key)), step = line.k % 2 ? NAV_CELL * Math.SQRT2 : NAV_CELL;
    line.cells.sort((p, q) => p.t - q.t || p.gx - q.gx);
    let run = [line.cells[0]];
    for (let i = 1; i <= line.cells.length; i++) {
      const c = line.cells[i];
      if (c && c.t - run[run.length - 1].t <= step * 1.6) { run.push(c); continue; }
      if (run.length * step >= minLength) runs.push({ k: line.k, a: line.a, step, cells: run });
      run = c ? [c] : [];
    }
  }
  return runs;
}

/** A point of a run: `along` metres along t from the origin and `out` metres along r from it. @param {StreetRun} run */
export function runPoint(run, along, out) {
  const r = WAYS[run.k];
  return [r[0] * out - r[1] * along, r[1] * out + r[0] * along];
}
