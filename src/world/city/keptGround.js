// @ts-check
// GRAND CITIES: the ground a town keeps free of anything new (infill.js townhouses, yardPlan.js yards), on its walkers'
// grid (cells NAV_CELL across, the town's frame): yards and quays and anything else `avoid` names, flats and quest
// markers (`spots`), the raised ground's flights (`keep`), and every door's way to the street, the shortest walk from
// the door to a road kept `doorWay` cells either side of its line. Also says which cells stand in the town proper (not
// its walls, farms or graveyards) and how far each walkable cell is from a road. Pure.
import { NAV_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { ROAD_WEIGHT } from './streetLines.js';

/**
 * @param {{ loc: { blocks: any[] }, nav: { grid: Uint8Array, width: number, height: number },
 *   doors?: { x: number, z: number, nx: number, nz: number }[], avoid?: number[][], spots?: number[][],
 *   keep?: Iterable<number>, doorWay?: number, road?: number }} o
 * @returns {{ state: Uint8Array, inTown: (gx: number, gy: number) => boolean, dist: Int32Array, back: Int32Array,
 *   wt: (i: number) => number, isRoad: (i: number) => boolean, inside: (gx: number, gy: number) => boolean,
 *   cellOf: (v: number) => number }}
 *   `state` 1 where kept free, else 0; `dist` the steps from a road over walkable ground (-1 none), `back` the step
 *   back toward it
 */
export function keptGround({ loc, nav, doors = [], avoid = [], spots = [], keep = [], doorWay = 1, road = ROAD_WEIGHT }) {
  const W = nav.width, H = nav.height;
  const wt = (i) => nav.grid[i] >> 4;
  const cellOf = (v) => Math.floor(v / NAV_CELL);
  const inside = (gx, gy) => gx >= 0 && gy >= 0 && gx < W && gy < H;
  const isRoad = (i) => wt(i) === road;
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
      for (let y = cy - doorWay; y <= cy + doorWay; y++) for (let x = cx - doorWay; x <= cx + doorWay; x++) if (inside(x, y)) state[y * W + x] = 1;
      if (dist[i] <= 0) break;
      i = back[i];
    }
  }
  return { state, inTown, dist, back, wt, isRoad, inside, cellOf };
}
