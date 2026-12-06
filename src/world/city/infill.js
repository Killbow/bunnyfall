// @ts-check
// GRAND CITIES, Part 6: built density (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "Crowding"). The empty
// lots along a town's streets fill with townhouses (townhouse.js) standing shoulder to shoulder, so a street reads as a
// continuous frontage. Outside only: no interior, the door shut for good (owner's call). Pure: from the town's blocks,
// its walkers' grid and what already stands, the same houses on every client. In the town's frame (x, z in metres,
// the grid's cells NAV_CELL across).
//   - Streets are the grid's road cells (ground tiles 46, 47 and 55: weight 15 in cityNavigation.js), the same in every
//     climate. Each street's edge is traced into straight runs (the cells beside it on one line, one of eight ways);
//     along a run the houses are set side by side, their fronts a step back from the street, their doors to it.
//   - A house stands on open ground: walkable, never a road, never a door's way to the street, a flat or quest marker,
//     a yard or quay (`avoid`), a flight of the raised ground (`keep`), and one level all under it.
//   - Every door keeps its way out: the shortest walk from each door to a road is kept free, three cells wide.
//   - Capitals fill most and build tallest; villages and hamlets not at all. Gaps are left now and then: an alley, a
//     garden.
import { NAV_CELL, HALF_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { TOWNHOUSE_LAW } from './townhouse.js';
import { mulberry32 } from '../../combat/bloodArt.js';

/** Every number infill uses, indexed by rank (hamlet, village, town, city, capital) where it is an array. */
export const INFILL_LAW = Object.freeze({
  /** The share of a street's frontage built, by rank (the rest stays gardens and alleys). */
  share: Object.freeze([0, 0, 0.5, 0.75, 0.9]),
  /** Storeys a townhouse may have, by rank: the pick is seeded among these. */
  storeys: Object.freeze([[], [], [2, 2, 3], [2, 2, 3, 3], [2, 3, 3, 4]]),
  /** A house two bays wide (a filler) rises no higher than this. */
  narrowStoreys: 3,
  /** A house's width in window bays, preferred first, and its depths (metres), deepest tried first. */
  bays: Object.freeze([3, 4, 5, 2]), depths: Object.freeze([10, 8.5, 7, 5.6]),
  /** The share of houses that turn their eave to the street rather than a gable (five bays always do). */
  eaveShare: 0.25,
  /** The road's weight in the walkers' grid (ground tiles 46, 47, 55). */
  road: 15,
  /** A house's front stands this far back from the road's edge, metres. */
  setback: 0.6,
  /** The ground a house takes is its footprint and this much round it, metres (kept off older walls). */
  clear: 0.2,
  /** After a house: the chance of an alley (one bay) before the next. */
  alley: 0.18,
  /** Door ways: the kept walk is this many cells either side of its line. */
  doorWay: 1,
});

/**
 * @typedef {import('./townhouse.js').TownhouseSpec} TownhouseSpec
 * @typedef {{ x: number, y: number, z: number, yaw: number, spec: TownhouseSpec, cells: number[], corners: number[][] }} InfillHouse
 *   at the middle of its ground floor; `corners` its footprint's four corners [x, z]
 */

/**
 * @param {{ loc: { width: number, height: number, blocks: any[] }, rank: number, town: number,
 *   nav: { grid: Uint8Array, width: number, height: number },
 *   doors?: { x: number, z: number, nx: number, nz: number }[], groundAt?: (x: number, z: number) => number,
 *   avoid?: number[][], spots?: number[][], keep?: Iterable<number>, stats?: Record<string, number> }} o
 *   `doors` every door of the town (middle and outward normal, the town's frame); `avoid` rects [x0, z0, x1, z1] kept
 *   free; `spots` points [x, z, r] kept free (flats, quest markers); `keep` grid cells kept free (flights)
 * @returns {{ houses: InfillHouse[], cells: number[] }} `cells`: the grid cells the houses stand on
 */
export function planInfill({ loc, rank, town, nav, doors = [], groundAt = () => 0, avoid = [], spots = [], keep = [], stats = {} }) {
  const L = INFILL_LAW, W = nav.width, H = nav.height, houses = /** @type {InfillHouse[]} */ ([]), cells = [];
  if (!(L.share[rank] > 0)) return { houses, cells };
  const no = (why) => { stats[why] = (stats[why] ?? 0) + 1; return null; };
  const rand = mulberry32((town ^ 0x1f111) >>> 0);
  const wt = (i) => nav.grid[i] >> 4;
  const cellOf = (v) => Math.floor(v / NAV_CELL);
  const inside = (gx, gy) => gx >= 0 && gy >= 0 && gx < W && gy < H;
  const isRoad = (i) => wt(i) === L.road;
  // 0 open, 1 kept free, 2 taken by a house.
  const state = new Uint8Array(W * H);
  const reserve = (x0, z0, x1, z1) => {
    for (let gy = cellOf(Math.min(z0, z1)); gy <= cellOf(Math.max(z0, z1)); gy++) for (let gx = cellOf(Math.min(x0, x1)); gx <= cellOf(Math.max(x0, x1)); gx++) if (inside(gx, gy)) state[gy * W + gx] = 1;
  };
  for (const [x0, z0, x1, z1] of avoid) reserve(x0, z0, x1, z1);
  for (const [x, z, r] of spots) reserve(x - r, z - r, x + r, z + r);
  for (const i of keep) if (i >= 0 && i < W * H) state[i] = 1;
  // Never on the town's walls and farms, nor in a graveyard.
  const townBlock = new Set(loc.blocks.filter((b) => !/^(WALL|FARM|GRVE)/i.test(b.blockName ?? '')).map((b) => `${b.x},${b.y}`));
  const inTown = (gx, gy) => townBlock.has(`${Math.floor(gx / NAV_CELLS_PER_BLOCK)},${Math.floor(gy / NAV_CELLS_PER_BLOCK)}`);

  // From every road cell outward over walkable ground: the distance in cells and the step back toward the road.
  const dist = new Int32Array(W * H).fill(-1), back = new Int32Array(W * H).fill(-1), queue = new Int32Array(W * H);
  let qh = 0, qt = 0;
  for (let i = 0; i < W * H; i++) if (isRoad(i)) { dist[i] = 0; queue[qt++] = i; }
  while (qh < qt) {
    const i = queue[qh++], gx = i % W, gy = (i - gx) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = gx + dx, y = gy + dy;
      if (!inside(x, y)) continue;
      const j = y * W + x;
      if (dist[j] >= 0 || !wt(j)) continue;
      dist[j] = dist[i] + 1; back[j] = i; queue[qt++] = j;
    }
  }
  // Every door's way to the street, kept free.
  for (const d of doors) {
    const l = Math.hypot(d.nx, d.nz) || 1, gx = cellOf(d.x + (d.nx / l) * 1.0), gy = cellOf(d.z + (d.nz / l) * 1.0);
    if (!inside(gx, gy)) continue;
    let i = gy * W + gx, guard = 0;
    while (i >= 0 && guard++ < 4096) {
      const cx = i % W, cy = (i - cx) / W;
      for (let y = cy - L.doorWay; y <= cy + L.doorWay; y++) for (let x = cx - L.doorWay; x <= cx + L.doorWay; x++) if (inside(x, y)) state[y * W + x] = 1;
      if (dist[i] <= 0) break;
      i = back[i];
    }
  }

  /** The way to the road from a cell beside it, as one of the eight ways (an index 0..7), or -1. */
  const wayToRoad = (gx, gy) => {
    let sx = 0, sz = 0;
    for (let y = gy - 3; y <= gy + 3; y++) for (let x = gx - 3; x <= gx + 3; x++) if (inside(x, y) && isRoad(y * W + x)) { const dx = x - gx, dy = y - gy, w = 1 / (dx * dx + dy * dy + 1); sx += dx * w; sz += dy * w; }
    if (Math.hypot(sx, sz) < 1e-6) return -1;
    return ((Math.round(Math.atan2(sz, sx) / (Math.PI / 4)) % 8) + 8) % 8;
  };
  const WAYS = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]).map(([x, z]) => [Math.abs(x) < 1e-9 ? 0 : x, Math.abs(z) < 1e-9 ? 0 : z]);
  /** The metres from a cell's middle along `r` to the first road cell's near side, or null. */
  const edgeFrom = (gx, gy, r) => {
    for (let s = 0; s <= 4; s += 0.1) { const x = gx * NAV_CELL + HALF_CELL + r[0] * s, z = gy * NAV_CELL + HALF_CELL + r[1] * s; if (inside(cellOf(x), cellOf(z)) && isRoad(cellOf(z) * W + cellOf(x))) return s; }
    return null;
  };

  // The runs: the cells beside a road (one step off it), grouped by their way to the road and their line across it.
  /** @type {Map<string, { k: number, a: number, cells: { t: number, gx: number, gy: number }[] }>} */
  const lines = new Map();
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) {
    const i = gy * W + gx;
    if (dist[i] !== 1 || state[i] || !inTown(gx, gy)) continue;
    const k = wayToRoad(gx, gy);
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
    line.cells.sort((p, q) => p.t - q.t);
    let run = [line.cells[0]];
    for (let i = 1; i <= line.cells.length; i++) {
      const c = line.cells[i];
      if (c && c.t - run[run.length - 1].t <= step * 1.6) { run.push(c); continue; }
      if (run.length * step >= 3) runs.push({ k: line.k, a: line.a, cells: run });
      run = c ? [c] : [];
    }
  }

  const placed = /** @type {number[][][]} */ ([]);
  /** Which house (index into `placed`, plus one) stands over each cell: the near ones are all an overlap test needs. */
  const owner = new Int32Array(W * H);
  for (const run of runs) {
    const r = WAYS[run.k], t = [-r[1], r[0]];
    // The street's edge along r: the median over the run's cells, in the run's own (along r) coordinate.
    const edges = run.cells.map((c) => { const e = edgeFrom(c.gx, c.gy, r); return e == null ? null : c.gx * NAV_CELL * r[0] + HALF_CELL * (r[0] + r[1]) + c.gy * NAV_CELL * r[1] + e; }).filter((e) => e != null).sort((p, q) => p - q);
    if (!edges.length) continue;
    const front = edges[Math.floor(edges.length / 2)] - L.setback, half = (run.k % 2 ? NAV_CELL * Math.SQRT2 : NAV_CELL) / 2;
    const t0 = run.cells[0].t - half, t1 = run.cells[run.cells.length - 1].t + half;
    let s = t0;
    while (s + L.bays.reduce((m, b) => Math.min(m, b), 9) * TOWNHOUSE_LAW.bay <= t1 + 0.5) {
      if (rand() >= L.share[rank]) { s += 2 * TOWNHOUSE_LAW.bay; no('garden'); continue; }
      const house = fitAt(s, front, r, t, t1);
      if (!house) { s += TOWNHOUSE_LAW.bay / 2; continue; }
      houses.push(house);
      placed.push(house.corners);
      for (const c of house.cells) { state[c] = 2; cells.push(c); owner[c] = placed.length; }
      s += house.spec.w + (rand() < L.alley ? TOWNHOUSE_LAW.bay : 0.02);
    }
  }
  return { houses, cells };

  /** The widest, deepest townhouse whose side starts at `s` along the run, its front on the line `front`, that fits. */
  function fitAt(s, front, r, t, tEnd) {
    const order = [...L.bays], first = Math.floor(rand() * 3);
    const tries = [...order.slice(first, 3), ...order.slice(0, first), ...order.slice(3)];
    for (const bays of tries) {
      const w = bays * TOWNHOUSE_LAW.bay;
      if (s + w > tEnd + 1.2) { no('runEnd'); continue; }
      for (const d of L.depths) {
        const got = footprint(s, w, d, front, r, t);
        if (!got) continue;
        const list = L.storeys[rank], storeys = Math.min(list[Math.floor(rand() * list.length)], bays < 3 ? L.narrowStoreys : 9);
        const gableToStreet = bays < 5 && rand() >= L.eaveShare;
        /** @type {TownhouseSpec} */
        const spec = { w, d, storeys, gableToStreet, door: (rand() - 0.5) * w * 0.8, chimney: rand() < 0.75 ? rand() : -1 };
        return { x: got.c[0], y: got.y, z: got.c[1], yaw: Math.atan2(-r[0], -r[1]), spec, cells: got.cells, corners: got.corners };
      }
    }
    return null;
  }

  /** The ground a w x d house would take, its side at `s` along t and its front on `front` along r, if it is free. */
  function footprint(s, w, d, front, r, t) {
    const a = front - d / 2, b = s + w / 2, c = [r[0] * a + t[0] * b, r[1] * a + t[1] * b], hw = w / 2, hd = d / 2, pad = L.clear;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sa, sb]) => [c[0] + r[0] * sa * hd + t[0] * sb * hw, c[1] + r[1] * sa * hd + t[1] * sb * hw]);
    const ex = Math.abs(r[0]) * hd + Math.abs(t[0]) * hw + pad, ez = Math.abs(r[1]) * hd + Math.abs(t[1]) * hw + pad, out = [];
    // Other infill: no overlap past a hair (they may touch, that is the frontage); only the houses over the cells
    // round it can overlap it.
    const near = new Set();
    for (let y = cellOf(c[1] - ez) - 1; y <= cellOf(c[1] + ez) + 1; y++) for (let x = cellOf(c[0] - ex) - 1; x <= cellOf(c[0] + ex) + 1; x++) if (inside(x, y) && owner[y * W + x]) near.add(owner[y * W + x] - 1);
    for (const k of near) if (overlaps(corners, placed[k], 0.05)) return no('infill');
    for (let y = cellOf(c[1] - ez); y <= cellOf(c[1] + ez); y++) for (let x = cellOf(c[0] - ex); x <= cellOf(c[0] + ex); x++) {
      const px = x * NAV_CELL + HALF_CELL - c[0], pz = y * NAV_CELL + HALF_CELL - c[1];
      const pa = Math.abs(px * r[0] + pz * r[1]), pb = Math.abs(px * t[0] + pz * t[1]);
      if (pa > hd + pad || pb > hw + pad) continue;
      if (!inside(x, y)) return no('edge');
      const j = y * W + x;
      if (!wt(j)) return no('wall');
      if (isRoad(j)) return no('road');
      if (state[j] === 1) return no('kept');
      if (!inTown(x, y)) return no('town');
      if (pa <= hd && pb <= hw) out.push(j);
    }
    if (!out.length) return null;
    const y0 = groundAt(c[0], c[1]);
    for (const [x, z] of corners) if (Math.abs(groundAt(x, z) - y0) > 0.05) return no('level');
    return { c, y: y0, cells: out, corners };
  }
}

/** Whether two convex quads (corners [x, z] in order) overlap by more than `tol` metres (separating axes). */
function overlaps(p, q, tol) {
  for (const poly of [p, q]) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(n[0], n[1]) || 1;
    const proj = (pts) => pts.map(([x, z]) => (x * n[0] + z * n[1]) / l);
    const pp = proj(p), qq = proj(q);
    if (Math.min(...pp) >= Math.max(...qq) - tol || Math.min(...qq) >= Math.max(...pp) - tol) return false;
  }
  return true;
}
