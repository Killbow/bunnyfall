// @ts-check
// GRAND CITIES, Part 7: where a town's street pieces stand (docs/superpowers/specs/2026-12-06-grand-cities-design.md,
// "Street dressing"). Pure: from the town's blocks, its walkers' grid, its buildings and what is already there, the
// same list on every client. In the town's frame (x, z in metres, the grid's cells NAV_CELL across, y the raised ground).
//   - Doors: a shop's trade sign on a bracket beside its door, a striped awning over half of them, a wall lantern
//     beside a tavern's, temple's, bank's or hall's; a bench and barrels by a tavern, barrels by a merchant, a tub of
//     flowers by a house. A door's lane (3 m out from it) is never used.
//   - Squares: the town's largest open paved grounds (by rank) get a landmark at their middle (a fountain, a statue, a
//     market cross or a well), market stalls ringed round it, facing it, the stock of each beside it, a handcart,
//     benches, tubs and lanterns (rune lanterns in cities and capitals), a pillory and banner poles at the edge.
//   - Streets: along each kerb (streetLines.js), lanterns at a steady pace; in wide streets, tubs and benches before
//     houses and crates, barrels and sacks before shops between them, backs to the houses, never in a narrow lane.
// Every ground piece stands on open, walkable, level ground (one terrace level, off a flight), clear of flats, yards,
// quays and the clock tower's square (`avoid`), and its cells are cut out of the walkers' grid (propBuild.js).
import { NAV_CELL, HALF_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { BUILDING_TYPES as BT, isResidence } from '../buildingNames.js';
import { RANK } from './towerLaw.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { ROAD_WEIGHT, WAYS, streetRuns, wayToward, runPoint } from './streetLines.js';

/** Every number the placement uses, indexed by rank (hamlet, village, town, city, capital) where it is an array. */
export const PROP_LAW = Object.freeze({
  markets: [0, 0, 1, 1, 2], stalls: [0, 0, 3, 6, 10], stallGap: 6.5,
  /** Along a street's kerb: a lantern every so many metres (by rank), pieces every `decorEvery` metres by `decorShare`. */
  lanternEvery: [0, 0, 30, 24, 18], runeShare: [0, 0, 0, 0.25, 0.35], decorEvery: 4.8, decorShare: [0, 0.15, 0.3, 0.45, 0.55],
  /** A street gets lanterns from this width, pieces from this one (a lane of at least four metres stays). */
  streetMin: 3.5, decorMin: 5.5,
  /** A street lantern stands this far in from the road's edge. */
  kerbIn: 0.45,
  squareCore: 5, squarePaved: 6, doorLane: 3, awningShare: 0.55, tubShare: 0.3,
  /** A square's landmark at its middle, by rank: the market squares' first, then the others' in turn (squares past the
   *  markets get one too, up to `landmarks` squares). A pillory at the largest square's edge, banner poles round each
   *  market square's edge. */
  landmarks: [0, 1, 2, 3, 5], centre: [[], ['well'], ['marketCross', 'well'], ['fountain', 'statue', 'marketCross'], ['fountain', 'statue', 'fountain', 'marketCross', 'statue']],
  pillory: [0, 0, 1, 1, 1], banners: [0, 0, 0, 2, 4],
  /** A covered market hall (props/hall.js) in the largest square, by rank; it keeps `hallPad` metres of square round it. */
  hall: [0, 0, 0, 1, 1], hallPad: 1.2, hallReach: 6,
  /** A landmark or the hall tries the cells within this many of its square's middle. */
  reach: 4,
});

/** The trade a building's sign shows. */
const TRADE = Object.freeze({
  [BT.Tavern]: 'tavern', [BT.WeaponSmith]: 'smith', [BT.Armorer]: 'armourer', [BT.Alchemist]: 'alchemist', [BT.Bank]: 'bank',
  [BT.Bookseller]: 'books', [BT.Library]: 'books', [BT.GemStore]: 'gems', [BT.ClothingStore]: 'clothier',
  [BT.GeneralStore]: 'general', [BT.PawnShop]: 'general', [BT.FurnitureStore]: 'general',
});
const LIT_DOORS = /** @type {Set<number>} */ (new Set([BT.Tavern, BT.Temple, BT.Bank, BT.GuildHall, BT.Palace]));
const STOCKED = /** @type {Set<number>} */ (new Set([BT.Tavern, BT.GeneralStore, BT.WeaponSmith, BT.Armorer, BT.PawnShop]));

/** A ground piece's footprint: its middle's offset and half extents in its own frame, metres. */
export const PROP_FOOT = Object.freeze({
  stall: { c: [-0.2, -0.15], h: [2.1, 1.25] }, crates: { c: [0, -0.15], h: [0.75, 0.75] }, barrels: { c: [0, 0.05], h: [0.8, 1.0] },
  sacks: { c: [0, 0.15], h: [0.6, 0.6] }, handcart: { c: [0, -0.6], h: [0.62, 1.45] }, bench: { c: [0, 0], h: [0.85, 0.25] },
  flowerTub: { c: [0, 0], h: [0.45, 0.45] }, lanternPost: { c: [0, 0], h: [0.2, 0.2] }, runeLantern: { c: [0, 0], h: [0.2, 0.2] },
  fountain: { c: [0, 0], h: [2.15, 2.15] }, statue: { c: [0, 0], h: [1.2, 1.2] }, marketCross: { c: [0, 0], h: [1.25, 1.25] },
  well: { c: [0, 0], h: [1.15, 0.85] }, pillory: { c: [0, -0.15], h: [1.25, 1.1] }, bannerPole: { c: [0, 0], h: [0.3, 0.3] },
  marketHall: { c: [0, 0], h: [6.4, 4.4] }, marketHallSmall: { c: [0, 0], h: [5.0, 4.4] },
});

/**
 * @typedef {{ key: number, type: number|null, rects: number[][], door?: { a: number[], b: number[] } | null, normal?: number[] | null }} PropBuilding
 *   in the town's frame; `rects` [x0, z0, x1, z1]
 * @typedef {{ name: string, x: number, y: number, z: number, yaw: number, mount: 'ground'|'wall', light?: { kind: 'oil'|'rune', at: number[] } }} PropPlacement
 */

/**
 * @param {{ loc: { width: number, height: number, blocks: any[] }, rank: number, town: number,
 *   nav: { grid: Uint8Array, width: number, height: number }, buildings: PropBuilding[],
 *   groundAt?: (x: number, z: number) => number, avoid?: number[][], spots?: number[][], classicBoxes?: number[][],
 *   stats?: Record<string, number> | null }} o
 *   `nav`: the walkers' grid (cityNavigation.js, the terraces already cut); `avoid`: rects [x0, z0, x1, z1] kept free;
 *   `spots`: points [x, z, r] kept free (flats, boards, lights); `classicBoxes`: 3D classic model XZ boxes [x0, z0, x1, z1]
 *   kept clear of overhanging eaves and non-automap geometry; `stats` counts each piece's refusals by reason.
 * @returns {{ props: PropPlacement[], cells: number[], squares: { x: number, z: number, r: number }[] }} `cells`: the grid
 *   cells the ground pieces stand on; `squares` the open paved grounds, largest first (middle, reach)
 */
export function planCityProps({ loc, rank, town, nav, buildings, groundAt = () => 0, avoid = [], spots = [], classicBoxes = [], stats = null }) {
  const L = PROP_LAW, W = nav.width, H = nav.height, props = /** @type {PropPlacement[]} */ ([]), taken = new Uint8Array(W * H);
  if (rank < RANK.village) return { props, cells: [], squares: [] };
  const rand = mulberry32((town ^ 0x5eed7) >>> 0);
  const weight = (gx, gy) => (gx >= 0 && gy >= 0 && gx < W && gy < H ? nav.grid[gy * W + gx] >> 4 : 0);
  const cellOf = (v) => Math.floor(v / NAV_CELL);
  // Kept free: rects, spots and every door's lane.
  const reserve = (x0, z0, x1, z1) => { for (let gy = cellOf(z0); gy <= cellOf(z1); gy++) for (let gx = cellOf(x0); gx <= cellOf(x1); gx++) if (gx >= 0 && gy >= 0 && gx < W && gy < H) taken[gy * W + gx] = 2; };
  for (const [x0, z0, x1, z1] of avoid) reserve(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
  for (const [x, z, r] of spots) reserve(x - r, z - r, x + r, z + r);
  const doors = buildings.filter((b) => b.door && b.normal && Math.hypot(b.normal[0], b.normal[2]) > 0.5).sort((a, b) => a.key - b.key).map((b) => doorOf(b));
  for (const d of doors) {
    for (let s = 0; s <= L.doorLane; s += NAV_CELL / 2) for (let w = -d.half - 0.5; w <= d.half + 0.5; w += NAV_CELL / 2) {
      const x = d.mid[0] + d.n[0] * s + d.along[0] * w, z = d.mid[2] + d.n[2] * s + d.along[2] * w;
      reserve(x, z, x, z);
    }
  }
  // The distance from each walkable cell to the nearest unwalkable one, in cells (a chamfer pass both ways).
  const D = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) D[i] = nav.grid[i] >> 4 ? 1e9 : 0;
  const pass = (fwd) => {
    const s = fwd ? 1 : -1;
    for (let gy = fwd ? 0 : H - 1; fwd ? gy < H : gy >= 0; gy += s) for (let gx = fwd ? 0 : W - 1; fwd ? gx < W : gx >= 0; gx += s) {
      const i = gy * W + gx;
      if (!D[i]) continue;
      let d = D[i];
      const at = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) d = Math.min(d, D[y * W + x] + c); };
      at(gx - s, gy, 1); at(gx, gy - s, 1); at(gx - s, gy - s, Math.SQRT2); at(gx + s, gy - s, Math.SQRT2);
      D[i] = d;
    }
  };
  pass(true); pass(false);
  const dAt = (gx, gy) => (gx >= 0 && gy >= 0 && gx < W && gy < H ? D[gy * W + gx] : 0);
  const townBlock = new Set(loc.blocks.filter((b) => !/^(WALL|FARM)/i.test(b.blockName ?? '')).map((b) => `${b.x},${b.y}`));
  const inTown = (gx, gy) => townBlock.has(`${Math.floor(gx / NAV_CELLS_PER_BLOCK)},${Math.floor(gy / NAV_CELLS_PER_BLOCK)}`);
  /** The yaw that turns a piece's front (-z) toward (dx, dz). */
  const facing = (dx, dz) => Math.atan2(-dx, -dz);

  /** A refusal, counted by piece and reason in `stats` when given. @returns {null} */
  const no = (name, why) => { if (stats) stats[`${name} ${why}`] = (stats[`${name} ${why}`] ?? 0) + 1; return null; };
  /** The cells a ground piece would stand on, or null where it does not fit. */
  const fit = (name, x, z, yaw, { pad = 0.3, checkClassic = true } = {}) => {
    const f = PROP_FOOT[name], cs = Math.cos(yaw), sn = Math.sin(yaw);
    const cx = x + f.c[0] * cs + f.c[1] * sn, cz = z - f.c[0] * sn + f.c[1] * cs, hx = f.h[0] + pad, hz = f.h[1] + pad;
    const ex = Math.abs(hx * cs) + Math.abs(hz * sn), ez = Math.abs(hx * sn) + Math.abs(hz * cs), out = [];
    if (checkClassic && classicBoxes.length) {
      const bx0 = cx - ex, bx1 = cx + ex, bz0 = cz - ez, bz1 = cz + ez;
      for (const b of classicBoxes) {
        if (b[2] <= bx0 || b[0] >= bx1 || b[3] <= bz0 || b[1] >= bz1) continue;
        // Transform the classic box's four corners into the piece's local frame for a tight oriented test.
        let loX = Infinity, hiX = -Infinity, loZ = Infinity, hiZ = -Infinity;
        for (const [px, pz] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) {
          const lx = (px - cx) * cs - (pz - cz) * sn, lz = (px - cx) * sn + (pz - cz) * cs;
          if (lx < loX) loX = lx; if (lx > hiX) hiX = lx;
          if (lz < loZ) loZ = lz; if (lz > hiZ) hiZ = lz;
        }
        if (hiX > -hx && loX < hx && hiZ > -hz && loZ < hz) return no(name, 'classic');
      }
    }
    for (let gy = cellOf(cz - ez); gy <= cellOf(cz + ez); gy++) for (let gx = cellOf(cx - ex); gx <= cellOf(cx + ex); gx++) {
      const mx = gx * NAV_CELL + HALF_CELL - cx, mz = gy * NAV_CELL + HALF_CELL - cz, lx = mx * cs - mz * sn, lz = mx * sn + mz * cs;
      if (Math.abs(lx) > hx + HALF_CELL || Math.abs(lz) > hz + HALF_CELL) continue;
      if (!weight(gx, gy) || taken[gy * W + gx]) return no(name, !weight(gx, gy) ? 'closed' : taken[gy * W + gx] === 2 ? 'kept' : 'taken');
      out.push(gy * W + gx);
    }
    // One level: the raised ground the same under its corners and middle (never astride an edge or on a flight).
    const y = groundAt(cx, cz);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (Math.abs(groundAt(cx + sx * (hx * cs + 0) + sz * hz * sn, cz - sx * hx * sn + sz * hz * cs) - y) > 0.05) return no(name, 'uneven');
    return out.length ? { cells: out, y } : null;
  };
  const cells = [];
  const put = (name, x, z, yaw, opts) => {
    const at = fit(name, x, z, yaw, opts);
    if (!at) return null;
    for (const i of at.cells) { taken[i] = 1; cells.push(i); }
    const p = /** @type {PropPlacement} */ ({ name, x, y: at.y, z, yaw, mount: 'ground' });
    if (name === 'lanternPost') p.light = { kind: 'oil', at: [x, at.y + 3.25, z] };
    if (name === 'runeLantern') p.light = { kind: 'rune', at: [x, at.y + 3.5, z] };
    props.push(p);
    return p;
  };

  // Doors: signs, awnings and lanterns on the wall; benches, barrels and tubs on the ground beside.
  const onWall = (b, x, z) => b.rects.some(([x0, z0, x1, z1]) => x >= Math.min(x0, x1) - 0.05 && x <= Math.max(x0, x1) + 0.05 && z >= Math.min(z0, z1) - 0.05 && z <= Math.max(z0, z1) + 0.05);
  for (const d of doors) {
    const b = d.b, trade = TRADE[b.type ?? -1], r = mulberry32((town ^ Math.imul(b.key, 2654435761)) >>> 0), yaw = facing(d.n[0], d.n[2]);
    const wallAt = (w, into = 0.3) => onWall(b, d.mid[0] + d.along[0] * w - d.n[0] * into, d.mid[2] + d.along[2] * w - d.n[2] * into);
    const wallPiece = (name, w, y, light = null) => {
      const x = d.mid[0] + d.along[0] * w + d.n[0] * 0.02, z = d.mid[2] + d.along[2] * w + d.n[2] * 0.02;
      const p = /** @type {PropPlacement} */ ({ name, x, y, z, yaw, mount: 'wall' });
      if (light) p.light = light;
      props.push(p);
    };
    let side = r() < 0.5 ? -1 : 1;
    const awning = !!trade && r() < L.awningShare && wallAt(-1.25) && wallAt(1.25);
    if (awning) wallPiece(r() < 0.5 ? 'awning0' : 'awning1', 0, d.top + 0.45);
    if (trade) {
      const w = d.half + 0.55;
      if (!wallAt(side * w)) side = -side;
      if (wallAt(side * w)) wallPiece(`sign_${trade}`, side * w, d.top + (awning ? 1.6 : 1.0));
    }
    if (LIT_DOORS.has(b.type ?? -1) && wallAt(-side * (d.half + 0.45))) {
      const w = -side * (d.half + 0.45), at = [d.mid[0] + d.along[0] * w + d.n[0] * 0.48, d.top + 0.3 - 0.33, d.mid[2] + d.along[2] * w + d.n[2] * 0.48];
      wallPiece('wallLantern', w, d.top + 0.3, { kind: 'oil', at });
    }
    const ground = (name, w, out, turn = 0) => put(name, d.mid[0] + d.along[0] * w + d.n[0] * out, d.mid[2] + d.along[2] * w + d.n[2] * out, yaw + turn, { pad: 0.15, checkClassic: false });
    if (b.type === BT.Tavern) ground('bench', -side * (d.half + 1.5), 0.6) ?? ground('bench', side * (d.half + 1.5), 0.6);
    if (STOCKED.has(b.type ?? -1) && r() < 0.6) ground(r() < 0.5 ? 'barrels' : 'crates', side * (d.half + 1.6), 1.0) ?? ground('crates', -side * (d.half + 1.6), 1.0);
    if (isResidence(b.type ?? -1) && r() < L.tubShare) ground('flowerTub', side * (d.half + 0.8), 0.6);
  }

  // Squares: the open paved grounds, largest first; stalls round the middle, then the rest of the market.
  const core = [];
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) if (D[gy * W + gx] >= L.squareCore && D[gy * W + gx] < 1e9 && inTown(gx, gy) && weight(gx, gy) <= L.squarePaved) core.push(gy * W + gx);
  const seen = new Uint8Array(W * H), squares = [];
  for (const i0 of core) {
    if (seen[i0]) continue;
    const stack = [i0], comp = [];
    seen[i0] = 1;
    while (stack.length) {
      const i = /** @type {number} */ (stack.pop()), gx = i % W, gy = (i - gx) / W;
      comp.push(i);
      for (const [x, y] of [[gx + 1, gy], [gx - 1, gy], [gx, gy + 1], [gx, gy - 1]]) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const j = y * W + x;
        if (!seen[j] && D[j] >= L.squareCore && D[j] < 1e9 && weight(x, y) <= L.squarePaved) { seen[j] = 1; stack.push(j); }
      }
    }
    let sx = 0, sz = 0;
    for (const i of comp) { sx += i % W; sz += Math.floor(i / W); }
    squares.push({ n: comp.length, gx: sx / comp.length, gy: sz / comp.length });
  }
  squares.sort((a, b) => b.n - a.n || a.gx - b.gx || a.gy - b.gy);
  // Each square's landmark at its middle (the cell nearest its middle where it fits), before its market rings round it.
  const centres = L.centre[rank] ?? [];
  // The market hall first, four bays long in the largest square it fits, else three, along its longer way where both
  // fit; that square's landmark goes to the next square. Each piece tries the cells round its square's middle, nearest
  // first: a door's lane or a flat often takes the very middle.
  const around = (cx, cz, reach) => {
    const out = [];
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (i * i + j * j <= reach * reach) out.push([cx + i * NAV_CELL, cz + j * NAV_CELL, i * i + j * j]);
    return out.sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);
  };
  let hallAt = -1;
  if (L.hall[rank]) {
    const turn = Math.floor(rand() * 2) * (Math.PI / 2);
    found: for (const hall of ['marketHall', 'marketHallSmall']) for (const [k, sq] of squares.entries()) {
      const cx = sq.gx * NAV_CELL + HALF_CELL, cz = sq.gy * NAV_CELL + HALF_CELL;
      for (const [x, z] of around(cx, cz, L.hallReach)) for (const yaw of [turn, turn + Math.PI / 2]) {
        if (put(hall, x, z, yaw, { pad: L.hallPad })) { hallAt = k; break found; }
      }
    }
  }
  squares.filter((_, k) => k !== hallAt).slice(0, L.landmarks[rank]).forEach((sq, k) => {
    const name = centres[k % Math.max(1, centres.length)];
    if (!name) return;
    const cx = sq.gx * NAV_CELL + HALF_CELL, cz = sq.gy * NAV_CELL + HALF_CELL, yaw = Math.floor(rand() * 4) * (Math.PI / 2);
    for (const [x, z] of around(cx, cz, L.reach)) if (put(name, x, z, yaw, { pad: 0.6 })) break;
  });
  let stallsLeft = L.stalls[rank];
  for (const sq of squares.slice(0, L.markets[rank])) {
    const cx = sq.gx * NAV_CELL + HALF_CELL, cz = sq.gy * NAV_CELL + HALF_CELL, reach = Math.sqrt(sq.n / Math.PI) + L.squareCore + 2;
    const ring = (dMin, dMax) => {
      const out = [];
      for (let gy = Math.floor(sq.gy - reach); gy <= sq.gy + reach; gy++) for (let gx = Math.floor(sq.gx - reach); gx <= sq.gx + reach; gx++) {
        const dd = dAt(gx, gy);
        if (dd >= dMin && dd <= dMax && dd < 1e9 && Math.hypot(gx - sq.gx, gy - sq.gy) <= reach) out.push([gx * NAV_CELL + HALF_CELL, gy * NAV_CELL + HALF_CELL]);
      }
      const a0 = rand() * Math.PI * 2;
      return out.sort((p, q) => ((Math.atan2(p[1] - cz, p[0] - cx) - a0 + 8 * Math.PI) % (2 * Math.PI)) - ((Math.atan2(q[1] - cz, q[0] - cx) - a0 + 8 * Math.PI) % (2 * Math.PI)));
    };
    const placed = [];
    const far = (x, z, gap, list = placed) => list.every((p) => Math.hypot(p.x - x, p.z - z) >= gap);
    const inward = (x, z) => facing(cx - x, cz - z);
    let n = 0;
    for (const [x, z] of ring(2.5, L.squareCore + 1)) {
      if (n >= Math.ceil(stallsLeft / (L.markets[rank] - squares.indexOf(sq) || 1)) || !far(x, z, L.stallGap)) continue;
      const yaw = inward(x, z), p = put(`stall`, x, z, yaw, { pad: 0.5 });
      if (!p) continue;
      p.name = `stall${Math.floor(rand() * 4)}`;
      placed.push(p); n++;
      if (rand() < 0.6) {
        const kind = ['crates', 'barrels', 'sacks'][Math.floor(rand() * 3)], cs = Math.cos(yaw), sn = Math.sin(yaw);
        put(kind, x + 2.9 * cs, z - 2.9 * sn, yaw + (rand() - 0.5) * 0.6);
      }
    }
    stallsLeft -= n;
    const edge = ring(1, 2.2), mid = ring(2, 3.5), lamps = [];
    for (const [x, z] of mid) if (far(x, z, 6) && put('handcart', x, z, inward(x, z) + Math.PI / 2 + (rand() - 0.5) * 0.5)) break;
    let benches = 0, tubs = 0, pillories = squares.indexOf(sq) === 0 ? L.pillory[rank] : 0, banners = L.banners[rank];
    for (const [x, z] of edge) {
      if (pillories > 0 && far(x, z, 6)) { const p = put('pillory', x, z, inward(x, z), { pad: 0.4 }); if (p) { placed.push(p); pillories--; continue; } }
      if (banners > 0 && far(x, z, 9, placed.filter((p) => p.name === 'bannerPole')) && far(x, z, 2.5)) {
        const p = put('bannerPole', x, z, inward(x, z) + Math.PI / 2);
        if (p) { placed.push(p); banners--; continue; }
      }
      if (lamps.length < 4 && far(x, z, 12, lamps) && far(x, z, 3)) {
        const p = put(rank >= RANK.city ? 'runeLantern' : 'lanternPost', x, z, inward(x, z));
        if (p) { lamps.push(p); continue; }
      }
      if (benches < 3 && far(x, z, 9, placed.filter((p) => p.name === 'bench')) && far(x, z, 3)) { const p = put('bench', x, z, inward(x, z)); if (p) { placed.push(p); benches++; continue; } }
      if (tubs < 2 && far(x, z, 8, placed.filter((p) => p.name === 'flowerTub')) && far(x, z, 2.5)) { const p = put('flowerTub', x, z, 0); if (p) { placed.push(p); tubs++; } }
    }
  }

  // Streets: along each kerb (the road's cells at its edge, in straight runs), lanterns at a steady pace and, in
  // streets wide enough to give a metre up, pieces between them with their backs to the houses, facing the street.
  const isRoad = (i) => nav.grid[i] >> 4 === ROAD_WEIGHT;
  const kerbCells = [];
  for (let gy = 1; gy < H - 1; gy++) for (let gx = 1; gx < W - 1; gx++) {
    const i = gy * W + gx;
    if (isRoad(i) && !taken[i] && inTown(gx, gy) && (!isRoad(i - 1) || !isRoad(i + 1) || !isRoad(i - W) || !isRoad(i + W))) kerbCells.push(i);
  }
  const lamps = props.filter((p) => p.light && p.mount === 'ground');
  const near = (list, x, z, gap) => list.some((p) => Math.hypot(p.x - x, p.z - z) < gap);
  const nearestType = (x, z) => {
    let best = null, bd = 8;
    for (const d of doors) { const dd = Math.hypot(d.mid[0] - x, d.mid[2] - z); if (dd < bd) { bd = dd; best = d.b.type ?? -1; } }
    return best;
  };
  for (const run of streetRuns(kerbCells, W, (gx, gy) => wayToward(gx, gy, W, H, (i) => !isRoad(i)), 6)) {
    const r = WAYS[run.k], edge = run.a + HALF_CELL, mid = run.cells[Math.floor(run.cells.length / 2)];
    // The street's width here: across it from the run's middle until the road ends.
    let width = 0;
    for (; width < 30; width += 0.4) { const x = mid.gx * NAV_CELL + HALF_CELL - r[0] * width, z = mid.gy * NAV_CELL + HALF_CELL - r[1] * width, gx = cellOf(x), gy = cellOf(z); if (gx < 0 || gy < 0 || gx >= W || gy >= H || !isRoad(gy * W + gx)) break; }
    width += NAV_CELL;
    if (width < L.streetMin || !L.lanternEvery[rank]) continue;
    const t0 = run.cells[0].t - run.step / 2, t1 = run.cells[run.cells.length - 1].t + run.step / 2, yaw = facing(-r[0], -r[1]);
    const every = L.lanternEvery[rank];
    for (let s = t0 + 1 + rand() * (every - 2); s <= t1 - 0.5; s += every) {
      const [x, z] = runPoint(run, s, edge - L.kerbIn);
      if (near(lamps, x, z, every * 0.6) || near(doors.map((d) => ({ x: d.mid[0], z: d.mid[2] })), x, z, 2.5)) continue;
      const p = put(rand() < L.runeShare[rank] ? 'runeLantern' : 'lanternPost', x, z, yaw, { pad: 0.15 });
      if (p) lamps.push(p);
    }
    if (width < L.decorMin) continue;
    for (let s = t0 + 1.5; s <= t1 - 1; s += L.decorEvery) {
      if (rand() >= L.decorShare[rank]) continue;
      const [x0, z0] = runPoint(run, s, edge);
      if (near(lamps, x0, z0, 2.2)) continue;
      const t = nearestType(x0, z0), roll = rand(), shop = t != null && t >= 0 && !isResidence(t);
      const name = shop ? (roll < 0.35 ? 'crates' : roll < 0.7 ? 'barrels' : roll < 0.9 ? 'sacks' : 'handcart')
        : roll < 0.45 ? 'flowerTub' : roll < 0.75 ? 'bench' : roll < 0.9 ? 'sacks' : 'barrels';
      const f = PROP_FOOT[name], depth = name === 'handcart' ? f.h[0] : f.h[1];
      const [x, z] = runPoint(run, s, edge - depth - 0.15);
      put(name, x, z, name === 'handcart' ? yaw + Math.PI / 2 : yaw + (name === 'bench' ? 0 : (rand() - 0.5) * 0.5), { pad: 0.1 });
    }
  }
  // The squares, largest first, for the crowd (crowdPlan.js): each one's middle and the reach of its paving.
  const open = squares.map((sq) => ({ x: sq.gx * NAV_CELL + HALF_CELL, z: sq.gy * NAV_CELL + HALF_CELL, r: (Math.sqrt(sq.n / Math.PI) + L.squareCore) * NAV_CELL }));
  return { props, cells, squares: open };
}

/** A door's middle, top, half width, the way along its wall and out of it. @param {PropBuilding} b */
function doorOf(b) {
  const { a, b: c } = /** @type {{ a: number[], b: number[] }} */ (b.door), n = /** @type {number[]} */ (b.normal);
  const nl = Math.hypot(n[0], n[2]), dx = c[0] - a[0], dz = c[2] - a[2], w = Math.hypot(dx, dz) || 1;
  return {
    b, mid: [(a[0] + c[0]) / 2, Math.min(a[1], c[1]), (a[2] + c[2]) / 2], top: Math.max(a[1], c[1]), half: w / 2,
    along: [dx / w, 0, dz / w], n: [n[0] / nl, 0, n[2] / nl],
  };
}
