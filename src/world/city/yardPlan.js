// @ts-check
// GRAND CITIES, Part 5: yards and gardens (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "Gardens and
// yards"). Open ground left between a town's houses becomes used: fenced kitchen gardens, work yards with a woodpile and
// a washing line, and the odd well, so a block's back lots read as lived in, not left over. Pure: from the walkers'
// grid and what already stands (run after the townhouses, before the street pieces), the same lots on every client. In
// the town's frame (x, z metres, cells NAV_CELL across); pieces from props/yard.js and props/market.js.
//   - A lot is a rectangle of whole cells, every one walkable, not a road, not kept free (keptGround.js: door ways,
//     flats, flights, yards and quays), in the town proper and on one level; no road touches it, a house or wall stands
//     within two cells of it (between houses, never out in a field), and lots keep a cell apart.
//   - Fences run round a garden or a yard in whole 2.4 m lengths, a gate left in the side nearest the street; a
//     drystone wall has a pier at each corner and either side of its gate.
//   - Villages and hamlets have the most room and the most gardens; a few wells in every town.
import { NAV_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { keptGround } from './keptGround.js';
import { YARD_LAW } from './props/yard.js';
import { mulberry32 } from '../../combat/bloodArt.js';

/** Every number the yard planner uses, by rank (hamlet, village, town, city, capital) where it is an array. */
export const YARD_PLAN_LAW = Object.freeze({
  /** Lots a town may have, by rank; wells among them at most. */
  lots: Object.freeze([6, 12, 18, 24, 30]), wells: Object.freeze([1, 2, 2, 3, 4]),
  /** Lots in a block at most, so they spread through the town. */
  perBlock: 3,
  /** A lot's size in cells (x by z), tried largest first: room for a fence of 3 by 2, 2 by 3 or 2 by 2 lengths. */
  sizes: Object.freeze([[5, 4], [4, 5], [4, 4]]),
  /** A lot stands by a house: at least `built` built cells within `reach` cells of its edge. */
  reach: 2, built: 4,
  /** A lot's ground may differ this much in height, metres. */
  level: 0.25,
  /** The fence stands this far inside the lot's edge, metres. */
  inset: 0.2,
  /** The share of lots that are kitchen gardens (the rest work yards), and the fence each rank favours. */
  garden: 0.55,
  fences: Object.freeze([['drystoneWall', 'wattleFence'], ['wattleFence', 'drystoneWall', 'wattleFence'], ['wattleFence', 'wattleFence', 'picketFence', 'drystoneWall'],
    ['picketFence', 'wattleFence', 'picketFence', 'drystoneWall'], ['picketFence', 'picketFence', 'wattleFence', 'drystoneWall']]),
  /** Random spots tried per lot wanted. */
  tries: 900,
});

/**
 * @typedef {{ name: string, x: number, y: number, z: number, yaw: number, solid: boolean }} YardPiece
 * @typedef {{ x: number, z: number, w: number, d: number, kind: 'garden'|'yard'|'well', gate: number[] | null }} YardLot
 *   `w` along x, `d` along z, metres; `gate` the middle of its gate
 */

/**
 * @param {{ loc: { width: number, height: number, blocks: any[] }, rank: number, town: number,
 *   nav: { grid: Uint8Array, width: number, height: number }, doors?: { x: number, z: number, nx: number, nz: number }[],
 *   groundAt?: (x: number, z: number) => number, avoid?: number[][], spots?: number[][], keep?: Iterable<number>,
 *   style?: string, stats?: Record<string, number> }} o  `style` the town's (biomeLook.js cityStyle): the desert's yards are walled in stone
 * @returns {{ pieces: YardPiece[], lots: YardLot[], cells: number[] }} `cells` the grid cells the lots take
 */
export function planYards({ loc, rank, town, nav, doors = [], groundAt = () => 0, avoid = [], spots = [], keep = [], style = 'temperate', stats = {} }) {
  const L = YARD_PLAN_LAW, W = nav.width, H = nav.height, pieces = /** @type {YardPiece[]} */ ([]), lots = /** @type {YardLot[]} */ ([]), cells = [];
  const want = L.lots[rank] ?? 0;
  if (!(want > 0)) return { pieces, lots, cells };
  const no = (why) => { stats[why] = (stats[why] ?? 0) + 1; };
  const rand = mulberry32((town ^ 0x7a2d5) >>> 0);
  const { state, inTown, dist, wt, isRoad } = keptGround({ loc, nav, doors, avoid, spots, keep });
  // Summed-area tables over open cells, road cells and built cells (a wall, a house), so a rectangle's test is four
  // lookups.
  const open = new Int32Array((W + 1) * (H + 1)), road = new Int32Array((W + 1) * (H + 1)), built = new Int32Array((W + 1) * (H + 1));
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) {
    const i = gy * W + gx, o = (gy + 1) * (W + 1) + gx + 1;
    const ok = wt(i) > 0 && !isRoad(i) && !state[i] && inTown(gx, gy) ? 1 : 0;
    open[o] = ok + open[o - 1] + open[o - (W + 1)] - open[o - W - 2];
    road[o] = (isRoad(i) ? 1 : 0) + road[o - 1] + road[o - (W + 1)] - road[o - W - 2];
    built[o] = (!wt(i) && inTown(gx, gy) ? 1 : 0) + built[o - 1] + built[o - (W + 1)] - built[o - W - 2];
  }
  const sum = (t, x0, y0, x1, y1) => t[y1 * (W + 1) + x1] - t[y0 * (W + 1) + x1] - t[y1 * (W + 1) + x0] + t[y0 * (W + 1) + x0];
  const taken = new Uint8Array(W * H), perBlock = new Map();
  const blocks = loc.blocks.filter((b) => !/^(WALL|FARM|GRVE)/i.test(b.blockName ?? ''));
  if (!blocks.length) return { pieces, lots, cells };
  let wells = 0;
  for (let k = 0; k < L.tries * want && lots.length < want; k++) {
    // A spot in one of the town's blocks, then the largest lot that fits with its corner there.
    const b = blocks[Math.floor(rand() * blocks.length)], gx = b.x * NAV_CELLS_PER_BLOCK + Math.floor(rand() * NAV_CELLS_PER_BLOCK), gy = b.y * NAV_CELLS_PER_BLOCK + Math.floor(rand() * NAV_CELLS_PER_BLOCK);
    const bk = `${b.x},${b.y}`;
    if ((perBlock.get(bk) ?? 0) >= L.perBlock) continue;
    for (const [cw, ch] of L.sizes) {
      const x1 = gx + cw, y1 = gy + ch;
      if (gx < 1 || gy < 1 || x1 + 1 > W || y1 + 1 > H) continue;
      if (sum(open, gx, gy, x1, y1) !== cw * ch) { no('ground'); continue; }
      if (sum(road, gx - 1, gy - 1, x1 + 1, y1 + 1) > 0) { no('road'); continue; }
      // Between houses, not out in a field: something built stands within reach of it.
      if (gx < L.reach || gy < L.reach || x1 + L.reach > W || y1 + L.reach > H || sum(built, gx - L.reach, gy - L.reach, x1 + L.reach, y1 + L.reach) < L.built) { no('field'); continue; }
      let clash = false;
      for (let y = gy - 1; y <= y1 && !clash; y++) for (let x = gx - 1; x <= x1 && !clash; x++) if (taken[y * W + x]) clash = true;
      if (clash) { no('lot'); continue; }
      const x0m = gx * NAV_CELL, z0m = gy * NAV_CELL, x1m = x1 * NAV_CELL, z1m = y1 * NAV_CELL, hs = [];
      for (const [x, z] of [[x0m, z0m], [x1m, z0m], [x1m, z1m], [x0m, z1m], [(x0m + x1m) / 2, (z0m + z1m) / 2]]) hs.push(groundAt(x, z));
      if (Math.max(...hs) - Math.min(...hs) > L.level) { no('level'); continue; }
      // Taken: the lot, and a cell round it so the next keeps apart.
      for (let y = gy; y < y1; y++) for (let x = gx; x < x1; x++) { taken[y * W + x] = 1; cells.push(y * W + x); }
      perBlock.set(bk, (perBlock.get(bk) ?? 0) + 1);
      const kind = wells < (L.wells[rank] ?? 0) && rand() < 0.2 ? 'well' : rand() < L.garden ? 'garden' : 'yard';
      if (kind === 'well') wells++;
      lots.push(dress({ gx, gy, cw, ch, x0m, z0m, x1m, z1m, kind }));
      break;
    }
  }
  return { pieces, lots, cells };

  /** The lot's pieces into `pieces`; the lot. */
  function dress({ gx, gy, cw, ch, x0m, z0m, x1m, z1m, kind }) {
    const cx = (x0m + x1m) / 2, cz = (z0m + z1m) / 2, put = (name, x, z, yaw, solid = true) => pieces.push({ name, x, y: groundAt(x, z), z, yaw, solid });
    if (kind === 'well') {
      put('well', cx, cz, rand() < 0.5 ? 0 : Math.PI / 2);
      put('waterTrough', cx + 2.1, cz + (rand() < 0.5 ? -1 : 1) * 1.6, Math.PI / 2);
      return { x: cx, z: cz, w: x1m - x0m, d: z1m - z0m, kind, gate: null };
    }
    // The fence: whole lengths that fit inside the lot, round its middle.
    const R = YARD_LAW.run, nu = Math.floor((x1m - x0m - 2 * L.inset) / R), nv = Math.floor((z1m - z0m - 2 * L.inset) / R), hu = (nu * R) / 2, hv = (nv * R) / 2;
    // The desert walls its yards in stone (no timber to fence with): the draw is taken all the same, so the lots and
    // what they hold stay those of any other town.
    const choices = L.fences[rank] ?? L.fences[2], drawn = choices[Math.floor(rand() * choices.length)], fence = style === 'desert' ? 'drystoneWall' : drawn;
    // The gate in the side whose outside lies nearest a road (the fewest steps over walkable ground).
    const sides = [
      { n: [0, -1], cellsOut: range(gx, gx + cw).map((x) => (gy - 1) * W + x) },
      { n: [0, 1], cellsOut: range(gx, gx + cw).map((x) => (gy + ch) * W + x) },
      { n: [-1, 0], cellsOut: range(gy, gy + ch).map((yy) => yy * W + gx - 1) },
      { n: [1, 0], cellsOut: range(gy, gy + ch).map((yy) => yy * W + gx + cw) },
    ].map((s) => { const ds = s.cellsOut.map((i) => dist[i]).filter((d) => d > 0); return { ...s, d: ds.length ? Math.min(...ds) : Infinity }; });
    const gateSide = sides.reduce((a, s) => (s.d < a.d ? s : a));
    let gate = null;
    for (const s of sides) {
      const alongX = s.n[1] !== 0, n = alongX ? nu : nv, half = alongX ? hu : hv, gateAt = s === gateSide ? Math.floor(n / 2) : -1;
      for (let i = 0; i < n; i++) {
        const t = -half + R / 2 + i * R, x = alongX ? cx + t : cx + s.n[0] * hu, z = alongX ? cz + s.n[1] * hv : cz + t;
        if (i === gateAt) { gate = [x, z]; continue; }
        put(fence, x, z, alongX ? 0 : Math.PI / 2);
      }
    }
    // A wall is thick: a pier at each corner (else the two ends leave a square bite out of it) and either side of the
    // gate; a gate in a side two lengths long ends on a corner, whose pier it shares.
    if (fence === 'drystoneWall') {
      const at = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [cx + a * hu, cz + c * hv]);
      if (gate) for (const k of [-1, 1]) at.push([gate[0] + (gateSide.n[1] !== 0 ? (k * R) / 2 : 0), gate[1] + (gateSide.n[0] !== 0 ? (k * R) / 2 : 0)]);
      at.forEach(([x, z], i) => { if (!at.slice(0, i).some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.01)) put('wallPier', x, z, 0); });
    }
    // What the lot holds: its long way `u`, its short way `v`; the back (away from the gate) for the woodpile.
    const longX = hu >= hv, u = longX ? [1, 0] : [0, 1], v = longX ? [0, 1] : [1, 0], Hu = longX ? hu : hv, Hv = longX ? hv : hu;
    const at = (a, c) => [cx + u[0] * a + v[0] * c, cz + u[1] * a + v[1] * c], yawU = longX ? 0 : Math.PI / 2;
    if (kind === 'garden') {
      const us = Hu >= 3.6 ? [-Hu / 2, Hu / 2] : [0], skip = Math.floor(rand() * 5);
      let k = 0;
      for (const a of us) for (const c of [-Hv / 2 + 0.2, Hv / 2 - 0.2]) { if (k++ === skip && us.length > 1) continue; const [x, z] = at(a * 0.9, c * 0.85); put('kitchenBed', x, z, yawU); }
    } else {
      // The woodpile against the back, facing in; the washing line across the middle; a few crates by the gate.
      const back = gateSide.n[0] * v[0] + gateSide.n[1] * v[1] > 0 ? -1 : 1, [wx, wz] = at((rand() - 0.5) * (Hu - 2.4), back * (Hv - 1.0));
      put('woodpile', wx, wz, Math.atan2(-(v[0] * -back), -(v[1] * -back)));
      if (Hu >= 2.3) { const [lx, lz] = at(0, -back * 0.5); put('washingLine', lx, lz, yawU, false); }
      if (rand() < 0.5) { const [kx, kz] = at((rand() < 0.5 ? -1 : 1) * (Hu - 0.9), -back * (Hv - 0.9)); put(rand() < 0.5 ? 'crates' : 'barrels', kx, kz, rand() * Math.PI * 2); }
    }
    return { x: cx, z: cz, w: x1m - x0m, d: z1m - z0m, kind, gate };
  }
}

const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
