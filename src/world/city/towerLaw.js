// @ts-check
// GRAND CITIES, Part 1: where a town's towers stand (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md).
// Pure and shared: the same buildings give the same towers on every client. This first law grows every tower out of
// the building it belongs to, inside that building's own footprint, so no tower ever stands on a street, before a
// door or on a quest site: a temple's bell tower rises through its roof, a palace gains a keep over its hall and
// turrets at its corners, a guild hall a cupola on its ridge. Towers on open ground (the square's clock tower, the
// walls' towers) come with their own law.
import { BUILDING_TYPES as B } from '../buildingNames.js';

/** Town ranks, low to high. */
export const RANK = Object.freeze({ hamlet: 0, village: 1, town: 2, city: 3, capital: 4 });

/** Every number the law uses. */
export const TOWER_LAW = Object.freeze({
  /** A rank by the count of buildings with a record (houses, shops, temples), at least this many. */
  rankFrom: Object.freeze({ village: 12, town: 40, city: 110, capital: 260 }),
  /** Clearance kept between a tower and the walls of the footprint it rises in, metres. */
  inset: 0.6,
  /** Bell towers: the shaft's width by rank (capped by the footprint), the height over the roof by rank. */
  bell: Object.freeze({ side: [0, 3.6, 5, 6, 7], over: [0, 12, 20, 25, 30], minSide: 3 }),
  /** The palace: the keep's width and height over the roof; turrets' radius and their eaves over the roof. */
  keep: Object.freeze({ side: 11, minSide: 6, over: 16, fromRank: 2, maxRidge: 24 }),
  turret: Object.freeze({ r: 2.2, over: 6, fromRank: 3 }),
  /** The guild hall's cupola: the radius, and how far it sinks into the ridge. */
  cupola: Object.freeze({ r: 1.5, sink: 0.7, fromRank: 2, minSide: 5 }),
  /** Desert towns (the spec's Hammerfell row): minarets instead of bell towers and palace turrets, by rank. */
  minaret: Object.freeze({ r: [0, 1.5, 1.7, 1.9, 2.1], over: [0, 12, 18, 22, 26], palaceOver: 14 }),
  /**
   * Corner turrets on the largest halls and houses of cities and capitals: the share of those buildings that get one
   * by rank (the biggest first, by the side of their largest square), the radius, the eaves over the roof.
   */
  manor: Object.freeze({ share: [0, 0, 0, 0.04, 0.06], r: 1.7, over: 5, minSide: 8, minRoof: 7 }),
  /**
   * A keep with no room on the ground rises from the roof instead (perched), where the roof under its whole square is
   * at least this high: well over any door, so the doors below stay as they are.
   */
  perchFrom: 5,
  /** The grid's cell for the perched keep's search (each cell casts a ray on the roof), metres. */
  perchCell: 0.8,
  /** How far a tower's shaft keeps from every door of its building, metres (a door must never open into a tower). */
  doorClear: 3,
  /** The footprint grid's cell, metres (the walled rects are scanned in rows this tall). */
  cell: 0.4,
});
/** The climate bases (climateSwaps.js) and the style of towers each gets. */
const STYLE_OF_CLIMATE = Object.freeze({ 0: 'desert', 100: 'north', 300: 'north', 400: 'north' });
/** @param {number|undefined} climate a climate base, or a climate type within one (base + offset) */
export function towerStyle(climate) {
  if (climate == null) return 'north';
  return STYLE_OF_CLIMATE[Math.floor((Number(climate) || 0) / 100) * 100] ?? 'north';
}
/** The kinds dressed in their building's wall picture. */
const DRESSED = new Set(['keep', 'turret']);
/** Building types that may carry a corner turret in a city: the trades with big halls and the larger houses. */
const MANOR_TYPES = /** @type {Set<number>} */ (new Set([B.Bank, B.Library, B.Tavern, B.Alchemist, B.Armorer, B.WeaponSmith, B.GeneralStore, B.House1, B.House2, B.House3, B.House4, B.House5, B.House6]));

/**
 * The rank of a town from its location type and its count of buildings.
 * @param {{ buildings: number, locationType?: number }} town
 */
export function townRank({ buildings }) {
  const f = TOWER_LAW.rankFrom;
  return buildings >= f.capital ? RANK.capital : buildings >= f.city ? RANK.city : buildings >= f.town ? RANK.town : buildings >= f.village ? RANK.village : RANK.hamlet;
}

/** A small hash of whole numbers, 0..1. @param {...number} k */
export function towerHash(...k) {
  let h = 0x2545f491;
  for (const v of k) { h = Math.imul(h ^ (v | 0), 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; }
  return (h >>> 0) / 4294967296;
}

/**
 * @typedef {{ key: number, type: number|null, box: number[], rects?: number[][], doors?: number[][] }} TownBuilding
 *   `box` is [minX, minY, minZ, maxX, maxY, maxZ], `rects` the footprint's walled rects [x0, z0, x1, z1] and `doors`
 *   its doors' middles [x, z], all in the town's own frame (the pixel build's home frames give exactly these).
 * @typedef {{ archive: number, record: number, tileU: number, tileV: number }} WallPicture
 * @typedef {{ kind: 'bellTower'|'chapelSpire'|'keep'|'turret'|'cupola'|'minaret'|'crown'|'wallWalk'|'gateTower'|'wallTower'|'clockTower',
 *   key: number|null, x: number, y: number, z: number, opts: Record<string, number|boolean|string>, wall: WallPicture|null }} TowerPlacement
 *   `x, y, z` is the tower's foot (its origin); `opts` go to the kit's builder as they are; `wall` is the building's
 *   wall picture, which the kit dresses the tower in (towerKit.js dressInWall).
 */

/**
 * The largest square that fits inside a building's walled footprint and keeps `doorClear` from its doors:
 * [x0, z0, x1, z1]. The rects are laid on a grid of `cell` (a cell counts when its middle is inside one and no door
 * is nearer than `doorClear`) and the classic largest-square scan runs over it; a tie keeps the square nearest the
 * footprint's middle. The box's own rect stands in when there are no rects. `also(x, z)`, when given, must hold too.
 * @param {TownBuilding} b
 * @param {{ cell?: number, avoidDoors?: boolean, also?: ((x: number, z: number) => boolean) | null }} [o]
 */
export function largestSquare(b, { cell = TOWER_LAW.cell, avoidDoors = true, also = null } = {}) {
  const rs = b.rects?.length ? b.rects : [[b.box[0], b.box[2], b.box[3], b.box[5]]];
  const x0 = b.box[0], z0 = b.box[2], nx = Math.max(1, Math.ceil((b.box[3] - x0) / cell)), nz = Math.max(1, Math.ceil((b.box[5] - z0) / cell));
  const doors = avoidDoors ? b.doors ?? [] : [], clear = TOWER_LAW.doorClear + cell / 2;
  const run = new Int32Array(nx * nz), mx = (b.box[0] + b.box[3]) / 2, mz = (b.box[2] + b.box[5]) / 2;
  let best = 0, bi = -1, bj = -1, bd = Infinity;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const px = x0 + (i + 0.5) * cell, pz = z0 + (j + 0.5) * cell;
    if (!rs.some((r) => px >= r[0] && px <= r[2] && pz >= r[1] && pz <= r[3])) continue;
    if (doors.some(([dx, dz]) => Math.max(Math.abs(dx - px), Math.abs(dz - pz)) < clear)) continue;
    if (also && !also(px, pz)) continue;
    const k = j * nx + i, up = j ? run[k - nx] : 0, left = i ? run[k - 1] : 0, diag = i && j ? run[k - nx - 1] : 0;
    const v = run[k] = 1 + Math.min(up, left, diag);
    if (v < best) continue;
    const cx = x0 + (i + 1 - v / 2) * cell, cz = z0 + (j + 1 - v / 2) * cell, d = Math.hypot(cx - mx, cz - mz);
    if (v > best || d < bd) { best = v; bi = i; bj = j; bd = d; }
  }
  if (best === 0) return null;
  return [x0 + (bi + 1 - best) * cell, z0 + (bj + 1 - best) * cell, x0 + (bi + 1) * cell, z0 + (bj + 1) * cell];
}

/** Whether a disc of radius `r` at (x, z) lies on the walled rects (its middle and eight points of its rim). */
function discOn(rs, x, z, r) {
  for (let k = -1; k < 8; k++) {
    const px = k < 0 ? x : x + Math.cos((k * Math.PI) / 4) * r, pz = k < 0 ? z : z + Math.sin((k * Math.PI) / 4) * r;
    if (!rs.some((q) => px >= q[0] && px <= q[2] && pz >= q[1] && pz <= q[3])) return false;
  }
  return true;
}

/** Whether a square shaft of half-width `half` at (x, z) keeps `doorClear` from every door of the building. */
function clearOfDoors(b, x, z, half) {
  const c = TOWER_LAW.doorClear;
  return !(b.doors ?? []).some(([dx, dz]) => Math.max(Math.abs(dx - x), Math.abs(dz - z)) < half + c);
}

/**
 * The palace's corner turrets: from each corner of the box, inset, walked toward the middle until the turret's disc
 * lies on the walled footprint and clear of the keep. Corners that never fit are left out.
 * @param {TownBuilding} b @param {number} r @param {number[]|null} keep the keep's square, or null
 */
function cornerTurrets(b, r, keep) {
  const rs = b.rects?.length ? b.rects : [[b.box[0], b.box[2], b.box[3], b.box[5]]], L = TOWER_LAW;
  const mx = (b.box[0] + b.box[3]) / 2, mz = (b.box[2] + b.box[5]) / 2, out = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x0 = sx < 0 ? b.box[0] : b.box[3], z0 = sz < 0 ? b.box[2] : b.box[5], len = Math.hypot(mx - x0, mz - z0);
    for (let d = r + L.inset; d < len; d += 0.5) {
      const x = x0 + ((mx - x0) * d) / len, z = z0 + ((mz - z0) * d) / len;
      if (keep && x > keep[0] - r - 1 && x < keep[2] + r + 1 && z > keep[1] - r - 1 && z < keep[3] + r + 1) break;
      if (discOn(rs, x, z, r + L.inset) && clearOfDoors(b, x, z, r)) { out.push([x, z]); break; }
    }
  }
  return out;
}

/**
 * Where a town's towers stand: one list of placements, in the order of the buildings' keys.
 * @param {Iterable<TownBuilding>} buildings
 * @param {{ rank: number, town?: number, roofAt?: ((key: number, x: number, z: number) => number|null) | null,
 *   wallOf?: ((key: number) => WallPicture|null) | null, climate?: number }} where
 *   `town` seeds the picks (the location's id); `roofAt` gives the roof's height over a point of a building (its own
 *   faces cast down on), else the box's top stands in; `wallOf` gives its wall picture (buildingProbe.js); the
 *   `climate` (its base, climateSwaps.js) picks the style: desert towns raise minarets, no keeps and no turrets.
 * @returns {TowerPlacement[]}
 */
export function cityTowers(buildings, { rank, town = 0, roofAt = null, wallOf = null, climate = undefined }) {
  const desert = towerStyle(climate) === 'desert';
  const L = TOWER_LAW, out = /** @type {TowerPlacement[]} */ ([]);
  const list = [...buildings].filter((b) => Array.isArray(b?.box) && b.box.length >= 6).sort((a, b) => a.key - b.key);
  const squares = new Map(list.map((b) => [b.key, largestSquare(b)]));
  // The manor turrets go to the biggest of the halls and houses: by the side of the largest square, ties by hash.
  const sideOf = (b) => { const q = squares.get(b.key); return q ? q[2] - q[0] : 0; };
  const halls = list.filter((b) => b.type != null && MANOR_TYPES.has(b.type) && sideOf(b) >= L.manor.minSide && b.box[4] - b.box[1] >= L.manor.minRoof);
  halls.sort((a, b) => sideOf(b) - sideOf(a) || towerHash(town, a.key, 2) - towerHash(town, b.key, 2));
  const manors = desert ? new Set() : new Set(halls.slice(0, Math.ceil(halls.length * L.manor.share[rank])).map((b) => b.key));
  for (const b of list) {
    const sq = squares.get(b.key);
    if (!sq) continue;
    const side = sq[2] - sq[0], ground = b.box[1], cx = (sq[0] + sq[2]) / 2, cz = (sq[1] + sq[3]) / 2;
    const roofOver = (x, z) => { const y = roofAt?.(b.key, x, z); return (Number.isFinite(y) ? /** @type {number} */ (y) : b.box[4]) - ground; };
    const ridge = b.box[4] - ground, pick = (n) => towerHash(town, b.key, n);
    if (b.type === B.Temple && rank >= RANK.village) {
      const s = Math.min(L.bell.side[rank], side - 2 * L.inset);
      if (s < L.bell.minSide) continue;
      // In a corner of the square, the first from one picked by hash (a street of temples does not repeat) whose
      // shaft clears the doors; none when no corner does.
      const k0 = Math.floor(pick(1) * 4), off = Math.max(0, (side - s) / 2 - L.inset), chapel = rank <= RANK.village;
      const at = [0, 1, 2, 3].map((i) => (k0 + i) & 3).map((k) => [cx + (k & 1 ? off : -off), cz + (k & 2 ? off : -off)]).find(([x, z]) => clearOfDoors(b, x, z, s / 2));
      if (!at) continue;
      const [x, z] = at;
      if (desert) out.push(/** @type {TowerPlacement} */ ({ kind: 'minaret', key: b.key, x, y: ground, z, opts: { r: Math.min(L.minaret.r[rank], s / 2), base: roofOver(x, z), h: ridge + L.minaret.over[rank] }, wall: null }));
      else out.push(/** @type {TowerPlacement} */ ({ kind: chapel ? 'chapelSpire' : 'bellTower', key: b.key, x, y: ground, z, opts: { s, base: roofOver(x, z), h: ridge + L.bell.over[rank], chapel }, wall: null }));
    } else if (b.type === B.Palace && rank >= L.keep.fromRank && ridge < L.keep.maxRidge && desert) {
      // A desert palace: a minaret at each corner that has room, no keep.
      for (const [x, z] of cornerTurrets(b, L.minaret.r[rank], null)) {
        out.push(/** @type {TowerPlacement} */ ({ kind: 'minaret', key: b.key, x, y: ground, z, opts: { r: L.minaret.r[rank], base: roofOver(x, z) * 0.7, h: ridge + L.minaret.palaceOver }, wall: null }));
      }
    } else if (b.type === B.Palace && rank >= L.keep.fromRank && ridge < L.keep.maxRidge) {
      // A palace already taller than `maxRidge` has its own landmark and is left as it is.
      let s = Math.min(L.keep.side, side - 2 * L.inset - 2), kx = cx, kz = cz, hasKeep = s >= L.keep.minSide && clearOfDoors(b, cx, cz, s / 2);
      if (hasKeep) out.push(/** @type {TowerPlacement} */ ({ kind: 'keep', key: b.key, x: cx, y: ground, z: cz, opts: { s, base: roofOver(cx, cz) * 0.85, h: ridge + L.keep.over }, wall: null }));
      else {
        // No room on the ground: the keep stands on the hall's roof, over the largest square where the roof is high
        // above every door, and on the lowest roof under it (higher roofs end inside the keep's walls).
        const roofCell = new Map(), roofHigh = (x, z) => { const k = `${x},${z}`; if (!roofCell.has(k)) roofCell.set(k, roofOver(x, z)); return roofCell.get(k); };
        const q = roofAt ? largestSquare(b, { cell: L.perchCell, avoidDoors: false, also: (x, z) => roofHigh(x, z) >= L.perchFrom }) : null;
        const qs = q ? Math.min(L.keep.side, q[2] - q[0] - 2 * L.inset) : 0;
        if (q && qs >= L.keep.minSide) {
          kx = (q[0] + q[2]) / 2; kz = (q[1] + q[3]) / 2; s = qs;
          let floor = Infinity;
          for (let z = q[1] + L.perchCell / 2; z < q[3]; z += L.perchCell) for (let x = q[0] + L.perchCell / 2; x < q[2]; x += L.perchCell) floor = Math.min(floor, roofHigh(x, z));
          hasKeep = true;
          out.push(/** @type {TowerPlacement} */ ({ kind: 'keep', key: b.key, x: kx, y: ground + floor, z: kz, opts: { s, base: 0, h: ridge + L.keep.over - floor, perched: true }, wall: null }));
        }
      }
      if (rank >= L.turret.fromRank) {
        // At the corners of the whole palace, not of the keep's square: they mark its outline from across the town.
        const half = s / 2 + 0.5, keepSq = hasKeep ? [kx - half, kz - half, kx + half, kz + half] : null;
        for (const [x, z] of cornerTurrets(b, L.turret.r, keepSq)) {
          out.push(/** @type {TowerPlacement} */ ({ kind: 'turret', key: b.key, x, y: ground, z, opts: { r: L.turret.r, base: roofOver(x, z) * 0.7, h: ridge + L.turret.over }, wall: null }));
        }
      }
    } else if (b.type === B.GuildHall && rank >= L.cupola.fromRank && side >= L.cupola.minSide) {
      out.push(/** @type {TowerPlacement} */ ({ kind: 'cupola', key: b.key, x: cx, y: ground + roofOver(cx, cz) - L.cupola.sink, z: cz, opts: { r: L.cupola.r }, wall: null }));
    } else if (manors.has(b.key)) {
      const tr = L.manor.r, off = side / 2 - tr - L.inset, k0 = Math.floor(pick(3) * 4);
      const at = [0, 1, 2, 3].map((i) => (k0 + i) & 3).map((k) => [cx + (k & 1 ? off : -off), cz + (k & 2 ? off : -off)]).find(([x, z]) => clearOfDoors(b, x, z, tr));
      if (!at) continue;
      const [x, z] = at;
      out.push(/** @type {TowerPlacement} */ ({ kind: 'turret', key: b.key, x, y: ground, z, opts: { r: tr, base: roofOver(x, z) * 0.6, h: ridge + L.manor.over }, wall: null }));
    }
  }
  // Keeps and turrets wear their building's walls; bell towers and cupolas keep the city's limestone (a temple's
  // largest wall picture is its glass, and a tower of windows is no tower).
  for (const p of out) if (DRESSED.has(p.kind)) p.wall = wallOf?.(p.key) ?? null;
  return out;
}

/** The ground square a placement takes (its shaft's footprint), [x0, z0, x1, z1]: for the tests and the plan. @param {TowerPlacement} p */
export function towerFoot(p) {
  const half = p.kind === 'turret' ? Number(p.opts.r) : p.kind === 'cupola' ? Number(p.opts.r) + 0.3 : Number(p.opts.s) / 2 + 0.5;
  return [p.x - half, p.z - half, p.x + half, p.z + half];
}
