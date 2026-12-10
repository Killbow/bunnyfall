// @ts-check
// GRAND CITIES, Part 1: the towers that stand on a town's own ground and walls, not in a building
// (docs/superpowers/specs/2026-12-06-grand-cities-design.md). Pure, from the town's blocks alone, in the town's frame
// (block grid origin, y up, ground at 0), so every client raises the same ones:
//   - a crown on each corner tower of the walls (model 444): a spire, or a dome in the desert, on four short posts, so
//     the corner's platform keeps its head room;
//   - two round towers outside each city gate (446/447), flanking the passage, roofed with a cone in the north;
//   - round towers outside the long wall runs of cities and capitals, around the runs' piers, every few piers;
//   - a clock tower on the town's widest paved open ground, in cities and capitals of the north.
// Ground towers keep clear of every model that touches the ground, every flat (people, signs, quest markers), the
// player yards and ports, and each other; the people's walking grid is carved round them (`carveTowerFeet`). All are
// built outside the wall's walkway, so the wall top stays a path.
import { CityNavigation, NAV_CELL, HALF_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { RMB_SIDE } from '../locationLayout.js';
import { collectMiscFlats, BLOCK_FLATS_OFFSET_Y } from '../rmbFlats.js';
import { GLOBAL_SCALE } from '../meshReader.js';
import { RANK } from './towerLaw.js';
import { RUN_445 } from './wallWalk.js';

/** The classic wall pieces, and their shapes in model space (checked against ARENA2 by tools/towerLaw.test.mjs). */
export const WALL_PIECES = Object.freeze({ corner: 444, run: 445, gate: Object.freeze([446, 447]) });
export const WALL_SHAPE = Object.freeze({
  /** The corner tower's ring of merlons, [x0, z0, x1, z1], and its top; the platform inside at `platform`. */
  corner: Object.freeze({ ring: Object.freeze([-8.4, -2.7, 2.8, 8.4]), top: 14.4, platform: 12.9 }),
  /** A run: half its thickness, the walkway's half-width, its pier's middle along x, and the run's top. */
  run: Object.freeze({ half: 4.8, walk: 4.4, pier: 9.6, top: 10.85 }),
  /** The gate's passage along x. */
  gate: Object.freeze({ passage: Object.freeze([-8.1, 1.7]) }),
});

/** Every number the ground law uses. */
export const GROUND_LAW = Object.freeze({
  gate: Object.freeze({ r: [0, 0, 3.4, 3.8, 4.2], over: [0, 0, 5, 6, 7], gap: 1.2, fromRank: RANK.town }),
  /** Wall towers keep one pier in `every` (by rank), and stay `keepFrom` metres from gates and corners. */
  wall: Object.freeze({ every: [0, 0, 0, 3, 2], r: [0, 0, 0, 3.6, 4], over: [0, 0, 0, 4, 5], keepFrom: 30, fromRank: RANK.city }),
  corner: Object.freeze({ fromRank: RANK.town, post: 1.1 }),
  /** A covered wall walk (wallWalk.js) on every long run of the walls, from this rank (the desert's shaded in canvas). */
  walk: Object.freeze({ fromRank: RANK.town }),
  clock: Object.freeze({ fromRank: RANK.city, s: [0, 0, 0, 5, 6], h: [0, 0, 0, 24, 30], clear: 9, paved: 0.6, pavedWeight: 6 }),
  /** Clearances, metres: from ground models' boxes, from flats, between towers. */
  modelClear: 1, flatClear: 1.6, towerClear: 2,
  /** A flat counts as on the ground when it stands below this. */
  groundY: 2.5,
  /** A model is in a tower's way when its box starts below this (the walls' top): banners on a wall's face too. */
  modelY: 10,
  /** A blocked gate or wall tower slides along the wall, away from the passage, this far at most, in steps. */
  slide: 12, slideStep: 1,
});

/**
 * @typedef {{ kind: 'crown'|'gateTower'|'wallTower'|'clockTower'|'wallWalk', key: number|null, x: number, y: number, z: number,
 *   opts: Record<string, number|boolean|string>, foot: number }} GroundTower
 *   `foot` is the radius of ground it takes (0 for a crown, which stands on its corner tower).
 */

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const at = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];

/**
 * Every flat of a block near the ground, in the block's frame: misc flats, the records' own flats (quest and arrival
 * markers too) and scenery. Flats higher than `groundY` (torches on a wall walk, the props of a gate's room) are left
 * out: a tower on the ground does not reach them.
 */
export function blockFlats(dfBlock) {
  const rmb = dfBlock?.rmbBlock, out = [];
  if (!rmb) return out;
  const low = GROUND_LAW.groundY;
  for (const f of rmb.miscFlatObjectRecords ? collectMiscFlats(dfBlock) : []) if (f.y < low) out.push([f.x, f.z]);
  for (const sub of rmb.subRecords ?? []) {
    const sx = sub.xPos * GLOBAL_SCALE, sz = -sub.zPos * GLOBAL_SCALE;
    for (const o of sub.exterior?.blockFlatObjectRecords ?? []) if ((-o.yPos + BLOCK_FLATS_OFFSET_Y) * GLOBAL_SCALE < low) out.push([o.xPos * GLOBAL_SCALE + sx, (o.zPos + RMB_SIDE / GLOBAL_SCALE) * GLOBAL_SCALE + sz]);
  }
  const scenery = rmb.fldHeader?.groundData?.groundScenery;
  if (scenery) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (scenery[x][15 - y]?.textureRecord >= 1) out.push([x * 256 * GLOBAL_SCALE, (y * 256 + 256) * GLOBAL_SCALE]);
  return out;
}

/**
 * The ground towers of a town.
 * @param {{ width: number, height: number, blocks: any[] }} loc the town's layout (locationLayout.js)
 * @param {{ rank: number, desert?: boolean, modelBox: (id: number) => number[]|null,
 *   keyOf?: (block: any, recordIndex: number) => number, skip?: Set<number>,
 *   avoidCells?: { gx: number, gy: number, nx: number, nz: number }[] }} o
 *   `modelBox` gives a model's own box [minX, minY, minZ, maxX, maxY, maxZ]; `keyOf` a wall piece's building key (its
 *   towers wear its stone); `skip` keys of ruined pieces; `avoidCells` nav-cell rects kept free (yards, ports).
 * @returns {GroundTower[]}
 */
export function groundTowers(loc, { rank, desert = false, modelBox, keyOf = () => -1, skip = new Set(), avoidCells = [] }) {
  const L = GROUND_LAW, S = WALL_SHAPE, out = /** @type {GroundTower[]} */ ([]);
  if (!loc?.blocks?.length) return out;
  const mid = [(loc.width * RMB_SIDE) / 2, (loc.height * RMB_SIDE) / 2];
  /** @type {{ x0: number, z0: number, x1: number, z1: number }[]} */
  const obstacles = [];
  /** @type {number[][]} */
  const flats = [];
  const corners = [], gates = [], runs = [];
  const blocks = [...loc.blocks].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const b of blocks) {
    const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
    for (const [x, z] of blockFlats(b.dfBlock)) flats.push([b.originX + x, b.originZ + z]);
    for (const p of b.layout?.models ?? []) {
      const M = mul(origin, p.matrix), id = p.modelIdNum;
      const key = Number.isSafeInteger(p.recordIndex) ? keyOf(b, p.recordIndex) : -1;
      if (id === WALL_PIECES.corner || id === WALL_PIECES.run || WALL_PIECES.gate.includes(id)) {
        if (skip.has(key)) continue;
        const piece = { M, key, b };
        if (id === WALL_PIECES.corner) corners.push(piece); else if (id === WALL_PIECES.run) runs.push(piece); else gates.push(piece);
        continue;
      }
      const bx = modelBox(id);
      if (!bx) continue;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, y0 = Infinity;
      for (const cx of [bx[0], bx[3]]) for (const cy of [bx[1], bx[4]]) for (const cz of [bx[2], bx[5]]) {
        const w = at(M, cx, cy, cz);
        x0 = Math.min(x0, w[0]); x1 = Math.max(x1, w[0]); z0 = Math.min(z0, w[2]); z1 = Math.max(z1, w[2]); y0 = Math.min(y0, w[1]);
      }
      if (y0 < L.modelY) obstacles.push({ x0, z0, x1, z1 });
    }
  }
  const avoid = avoidCells.map((c) => ({ x0: c.gx * NAV_CELL, z0: c.gy * NAV_CELL, x1: (c.gx + c.nx) * NAV_CELL, z1: (c.gy + c.nz) * NAV_CELL }));
  const boxGap = (q, x, z) => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1));
  /** Whether a disc of radius `r` at (x, z) is clear of ground models, flats, yards and the towers so far. */
  const clear = (x, z, r) => obstacles.every((q) => boxGap(q, x, z) >= r + L.modelClear)
    && avoid.every((q) => boxGap(q, x, z) >= r)
    && flats.every(([fx, fz]) => Math.hypot(fx - x, fz - z) >= r + L.flatClear)
    && out.every((t) => !t.foot || Math.hypot(t.x - x, t.z - z) >= r + t.foot + L.towerClear);
  /** The outward sign of a piece's model z axis: away from the town's middle. */
  const outward = (M) => { const c = at(M, 0, 0, 0), n = [M[8], M[10]]; return Math.sign((c[0] - mid[0]) * n[0] + (c[2] - mid[1]) * n[1]) || 1; };

  // Corner crowns: on the merlons' top, in the middle of their ring.
  if (rank >= L.corner.fromRank) for (const { M, key } of corners) {
    const R = S.corner.ring, c = at(M, (R[0] + R[2]) / 2, S.corner.top, (R[1] + R[3]) / 2);
    out.push({ kind: 'crown', key, x: c[0], y: c[1], z: c[2], opts: { w: R[2] - R[0], post: L.corner.post, style: desert ? 'dome' : 'spire' }, foot: 0 });
  }
  // Covered wall walks: on each run's open stretch, the roof's high side out of the town. The run's own x turned so
  // that x, up and z (out) make a right-handed frame; a mirrored placement walks the stretch the other way.
  if (rank >= L.walk.fromRank) for (const { M, key } of runs) {
    const s = outward(M), ex = [M[0], M[2]], l = Math.hypot(ex[0], ex[1]), away = [M[8] * s, M[10] * s];
    if (!(l > 1e-6)) continue;
    const flip = -ex[1] * away[0] + ex[0] * away[1] < 0 ? -1 : 1, x = [(ex[0] / l) * flip, (ex[1] / l) * flip];
    const [a, c] = RUN_445.open, [u0, u1] = flip > 0 ? [a, c] : [-c, -a], w = at(M, 0, RUN_445.walk, 0);
    out.push({ kind: 'wallWalk', key, x: w[0], y: w[1], z: w[2], opts: { u0, u1, yaw: Math.atan2(-x[1], x[0]), desert }, foot: 0 });
  }
  // Gate towers: outside the wall, either side of the passage.
  const towerAt = (M, mx, r) => { const s = outward(M), w = at(M, mx, 0, s * (S.run.walk + r)); return [w[0], w[2]]; };
  /** The first clear spot sliding from `mx` along the wall by `dir`, or null. */
  const slideTo = (M, mx, dir, r) => {
    for (let d = 0; d <= L.slide + 1e-9; d += L.slideStep) { const [x, z] = towerAt(M, mx + dir * d, r); if (clear(x, z, r)) return [x, z]; }
    return null;
  };
  if (rank >= L.gate.fromRank) for (const { M, key } of gates) {
    const r = L.gate.r[rank], [p0, p1] = S.gate.passage;
    for (const [mx, dir] of [[p0 - r - L.gate.gap, -1], [p1 + r + L.gate.gap, 1]]) {
      const spot = slideTo(M, mx, dir, r);
      if (spot) out.push({ kind: 'gateTower', key, x: spot[0], y: 0, z: spot[1], opts: { r, h: S.run.top + L.gate.over[rank], desert }, foot: r });
    }
  }
  // Wall towers: the runs' piers, by wall line, one in `every`, clear of gates and corners.
  if (rank >= L.wall.fromRank && L.wall.every[rank] > 0) {
    const r = L.wall.r[rank], lines = new Map();
    for (const piece of [...runs, ...gates]) {
      const n = [Math.round(piece.M[8]), Math.round(piece.M[10])], c = at(piece.M, S.run.pier, 0, 0);
      const across = Math.abs(n[0]) > Math.abs(n[1]) ? c[0] : c[2], along = Math.abs(n[0]) > Math.abs(n[1]) ? c[2] : c[0];
      const k = `${Math.abs(n[0])},${Math.round(across / 2)}`;
      if (!lines.has(k)) lines.set(k, []);
      lines.get(k).push({ ...piece, along, c, gate: !runs.includes(piece) });
    }
    const marks = [...corners.map((q) => at(q.M, 0, 0, 0)), ...gates.map((q) => at(q.M, -3.2, 0, 0))];
    for (const k of [...lines.keys()].sort()) {
      const line = lines.get(k).sort((a, b) => a.along - b.along);
      line.forEach((piece, i) => {
        if (piece.gate || i % L.wall.every[rank] !== Math.floor(L.wall.every[rank] / 2)) return;
        if (marks.some((m) => Math.hypot(m[0] - piece.c[0], m[2] - piece.c[2]) < L.wall.keepFrom)) return;
        const spot = slideTo(piece.M, S.run.pier, -1, r) ?? slideTo(piece.M, S.run.pier, 1, r);
        if (!spot) return;
        const [x, z] = spot;
        out.push({ kind: 'wallTower', key: piece.key, x, y: 0, z, opts: { r, h: S.run.top + L.wall.over[rank], desert }, foot: r });
      });
    }
  }
  // The clock tower: on the widest paved open ground of the town's own blocks (not its walls or fields).
  // Not in the desert: a northern civic clock is out of place there, and the widest square is a palace's forecourt.
  if (rank >= L.clock.fromRank && !desert) {
    const spot = clockSpot(loc, blocks, rank, clear);
    if (spot) out.push({ kind: 'clockTower', key: null, x: spot[0], y: 0, z: spot[1], opts: { s: L.clock.s[rank], h: L.clock.h[rank] }, foot: (L.clock.s[rank] / 2) * Math.SQRT2 + 0.6 });
  }
  return out;
}

/**
 * The clock tower's spot: the walkable cell farthest from anything blocked (a chamfer distance over the people's
 * grid, built with the enhanced water table on every client), among cells of town blocks whose ground around is
 * mostly paved, that `clear` also accepts. Ties go to the cell nearest the town's middle.
 */
function clockSpot(loc, blocks, rank, clear) {
  const C = GROUND_LAW.clock, nav = new CityNavigation(loc.width, loc.height);
  for (const b of blocks) {
    const fld = b.dfBlock?.rmbBlock?.fldHeader;
    if (!fld?.autoMapData || !fld.groundData?.groundTiles) continue;
    const tiles = fld.groundData.groundTiles;
    nav.setBlockData(b.x, b.y, fld.autoMapData, (tx, ty) => tiles[tx][ty].textureRecord, { enhancedWater: true });
  }
  const W = nav.width, H = nav.height, D = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) D[i] = nav.grid[i] >> 4 ? 1e9 : 0;
  const pass = (y0, y1, dy, x0, x1, dx) => {
    for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) {
      const i = y * W + x;
      if (!D[i]) continue;
      const py = y - dy, px = x - dx;
      let d = D[i];
      if (py >= 0 && py < H) { d = Math.min(d, D[py * W + x] + 1); if (px >= 0 && px < W) d = Math.min(d, D[py * W + px] + Math.SQRT2); }
      if (px >= 0 && px < W) d = Math.min(d, D[y * W + px] + 1);
      if (py >= 0 && py < H && x + dx >= 0 && x + dx < W) d = Math.min(d, D[py * W + x + dx] + Math.SQRT2);
      D[i] = d;
    }
  };
  pass(0, H, 1, 0, W, 1); pass(H - 1, -1, -1, W - 1, -1, -1);
  const town = new Set(blocks.filter((b) => !/^(WALL|FARM)/i.test(b.blockName ?? '')).map((b) => `${b.x},${b.y}`));
  const need = C.clear / NAV_CELL, rr = Math.ceil(6 / NAV_CELL), mx = (loc.width * RMB_SIDE) / 2, mz = (loc.height * RMB_SIDE) / 2;
  const cand = [];
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) {
    const d = D[gy * W + gx];
    if (d < need || d >= 1e9) continue;
    if (!town.has(`${Math.floor(gx / NAV_CELLS_PER_BLOCK)},${Math.floor(gy / NAV_CELLS_PER_BLOCK)}`)) continue;
    cand.push([d, gx, gy]);
  }
  cand.sort((a, b) => b[0] - a[0] || Math.hypot(a[1] * NAV_CELL - mx, a[2] * NAV_CELL - mz) - Math.hypot(b[1] * NAV_CELL - mx, b[2] * NAV_CELL - mz));
  const half = (C.s[rank] / 2) * Math.SQRT2;
  for (const [, gx, gy] of cand) {
    let paved = 0, all = 0;
    for (let y = gy - rr; y <= gy + rr; y++) for (let x = gx - rr; x <= gx + rr; x++) {
      if (!nav.inBounds(x, y)) continue;
      const w = nav.grid[y * W + x] >> 4;
      all++;
      if (w && w <= C.pavedWeight) paved++;
    }
    if (!all || paved / all < C.paved) continue;
    const x = gx * NAV_CELL + HALF_CELL, z = gy * NAV_CELL + HALF_CELL;
    if (clear(x, z, half + 2)) return [x, z];
  }
  return null;
}

/**
 * Carves the ground towers' feet out of the people's walking grid, so nobody walks through them.
 * @param {{ grid: Uint8Array, width: number, inBounds: (x: number, y: number) => boolean }} nav
 * @param {GroundTower[]} towers in the town's frame
 */
export function carveTowerFeet(nav, towers) {
  let n = 0;
  for (const t of towers ?? []) {
    if (!(t.foot > 0)) continue;
    const r = t.foot + HALF_CELL, g0 = Math.floor((t.x - r) / NAV_CELL), g1 = Math.floor((t.x + r) / NAV_CELL);
    const h0 = Math.floor((t.z - r) / NAV_CELL), h1 = Math.floor((t.z + r) / NAV_CELL);
    for (let gy = h0; gy <= h1; gy++) for (let gx = g0; gx <= g1; gx++) {
      if (!nav.inBounds(gx, gy) || Math.hypot(gx * NAV_CELL + HALF_CELL - t.x, gy * NAV_CELL + HALF_CELL - t.z) > r) continue;
      const i = gy * nav.width + gx;
      if (nav.grid[i] !== 0) { nav.grid[i] = 0; n++; }
    }
  }
  return n;
}
