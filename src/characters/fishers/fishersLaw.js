// @ts-check
// Fishing NPCs (makotojo10, 1.0.4), ported from FishingNPCs.dll (vendor/fishing-npcs): where a town's fishers stand,
// who they are, and when they come and go. Pure: the host (fishersHost.js) supplies the collider tests.
// Positions are town-local (x, z) in world units, the frame the town's people use (relative to locOrigin).

export const FISHERS_VENDOR = 'fishing-npcs';
export const FISHERS_COMMAND = Object.freeze({ name: 'fishers', description: 'Fishing NPCs: lakes and fishers in this town', usage: 'fishers [test | off]' });

// RmbGroundTiles texture records the mod counts as water; record 0 is open water.
export const WATER_RECORDS = new Set([0, 4, 5, 6, 7, 8, 19, 20, 21, 22, 23, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 41, 43, 44, 48, 49, 50]);
export const MIN_LAKE_TILES = 6;
export const MIN_OPEN_WATER_TILES = 2;
export const MAX_PER_TOWN = 3;
export const MAX_DOCK_SPOTS = 2;
export const SHOW_CHANCE = 0.8;
export const PIXEL_SIZE = 0.01816406287252903;
export const TILE = 6.4;
export const TILES_PER_BLOCK = 16;
export const SPOT_GAP = 8;
export const BIG_LAKE_TILES = 14;

// Animation groups: five drawn views each (front, front-side, side, back-side, back); the other three mirror.
export const ANIM = Object.freeze({ fish: 0, cast: 5, pack: 10, walk: 15 });
export const FPS = Object.freeze({ fish: 2.5, cast: 4.5, pack: 3.5, walk: 4 });
export const WALK_SPEED = 1.3;
export const FAR_ENOUGH = 80;
export const VIEW_OF_ORIENTATION = Object.freeze([0, 1, 2, 3, 4, 3, 2, 1]);

// The walker archives the mod drew, by the region's people. A fisher is a woman 40% of the time.
export const FISHER_PEOPLE = Object.freeze({
  Nord: Object.freeze({ men: Object.freeze([387, 388, 389, 390]), women: Object.freeze([393, 451]) }),
  Breton: Object.freeze({ men: Object.freeze([385, 386, 391]), women: Object.freeze([454, 455]) }),
  Redguard: Object.freeze({ men: Object.freeze([381, 382, 383, 384]), women: Object.freeze([397]) }),
});
export const FISHER_ARCHIVES = Object.freeze([381, 382, 383, 384, 385, 386, 387, 388, 389, 390, 391, 393, 397, 451, 454, 455]);

// The day's hours, in minutes: arrive 6:00 to 8:00, leave 18:00 to 19:30.
export const ARRIVE_FROM = 360, ARRIVE_SPAN = 121, LEAVE_FROM = 1080, LEAVE_SPAN = 91;
export const WALK_IN_WINDOW = 20, LATE_WINDOW = 60;

const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1];

/** A small seeded generator (mulberry32 over a mixed seed), so every player sees the same fishers. */
export function seeded(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** @param {() => number} r @param {number} n */
export const nextInt = (r, n) => Math.floor(r() * n);

/**
 * The town's ground as one grid of tiles: the texture record of each, and whether its automap cells are all empty
 * (no building). Row gy runs with world z, so an RMB row is flipped as the nav grid flips it.
 * @param {any[]} blocks layoutLocation blocks ({ x, y, dfBlock })
 */
export function townGround(blocks) {
  let w = 0, h = 0;
  for (const b of blocks) { w = Math.max(w, b.x + 1); h = Math.max(h, b.y + 1); }
  const W = w * TILES_PER_BLOCK, H = h * TILES_PER_BLOCK;
  const rec = new Int16Array(W * H).fill(-1), free = new Uint8Array(W * H);
  for (const b of blocks) {
    const fld = b.dfBlock?.rmbBlock?.fldHeader;
    const tiles = fld?.groundData?.groundTiles, auto = fld?.autoMapData;
    if (!tiles) continue;
    for (let ty = 0; ty < TILES_PER_BLOCK; ty++) {
      for (let tx = 0; tx < TILES_PER_BLOCK; tx++) {
        const i = (b.y * TILES_PER_BLOCK + (TILES_PER_BLOCK - 1 - ty)) * W + b.x * TILES_PER_BLOCK + tx;
        rec[i] = (tiles[tx]?.[ty]?.textureRecord ?? -1) & 0x3f;
        let open = 1;
        for (let r = 0; r < 4 && open; r++) for (let c = 0; c < 4; c++) if (auto?.[(ty * 4 + r) * 64 + tx * 4 + c]) { open = 0; break; }
        free[i] = open;
      }
    }
  }
  return { W, H, rec, free };
}

/** @param {{W:number,H:number,rec:Int16Array}} g */
export function waterTile(g, gx, gy) {
  return gx >= 0 && gy >= 0 && gx < g.W && gy < g.H && WATER_RECORDS.has(g.rec[gy * g.W + gx]);
}
/** @param {{W:number,H:number,rec:Int16Array}} g */
export const waterAt = (g, x, z) => waterTile(g, Math.floor(x / TILE), Math.floor(z / TILE));

/**
 * @typedef {{ x: number, z: number, fx: number, fz: number, lake: number, extraCast: number, onDeck: boolean,
 *   deckY: number | null }} Spot
 */

/**
 * Lakes: a flood fill of water tiles. One counts with six tiles or more, two of them open water. A spot is a free
 * land tile beside one of its open-water tiles (or beside a shallow edge, casting a tile further), facing the water.
 * A lake keeps one spot, two from fourteen tiles, eight units apart; the town keeps three at most.
 * @param {{W:number,H:number,rec:Int16Array,free:Uint8Array}} g
 * @param {() => number} rng
 * @param {(s: Spot, reach: number) => string | null} blocked why a spot cannot be used, or null
 */
export function findLakeSpots(g, rng, blocked) {
  const { W, H, rec, free } = g;
  const mark = new Int32Array(W * H).fill(-1);
  const spots = /** @type {Spot[]} */ ([]);
  let lakes = 0, lakeTiles = 0, rejected = 0;
  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++) {
      if (mark[gy * W + gx] !== -1 || !WATER_RECORDS.has(rec[gy * W + gx])) continue;
      const tiles = [], stack = [[gx, gy]];
      mark[gy * W + gx] = -2;
      let open = 0;
      while (stack.length) {
        const [x, y] = /** @type {number[]} */ (stack.pop());
        tiles.push([x, y]);
        if (rec[y * W + x] === 0) open++;
        for (let d = 0; d < 4; d++) {
          const nx = x + DX[d], ny = y + DZ[d];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || mark[ny * W + nx] !== -1 || !WATER_RECORDS.has(rec[ny * W + nx])) continue;
          mark[ny * W + nx] = -2;
          stack.push([nx, ny]);
        }
      }
      const isLake = tiles.length >= MIN_LAKE_TILES && open >= MIN_OPEN_WATER_TILES;
      for (const [x, y] of tiles) mark[y * W + x] = isLake ? lakes : -3;
      if (!isLake) continue;
      lakes++;
      lakeTiles += tiles.length;
      const candidates = [];
      for (const [x, y] of tiles) {
        if (rec[y * W + x] !== 0) continue;
        for (let d = 0; d < 4; d++) {
          for (let k = 0; k <= 1; k++) {
            if (k === 1) {
              const sx = x + DX[d], sy = y + DZ[d];
              if (sx < 0 || sy < 0 || sx >= W || sy >= H || !WATER_RECORDS.has(rec[sy * W + sx]) || rec[sy * W + sx] === 0) continue;
            }
            const lx = x + DX[d] * (k + 1), ly = y + DZ[d] * (k + 1);
            if (lx < 0 || ly < 0 || lx >= W || ly >= H || WATER_RECORDS.has(rec[ly * W + lx]) || !free[ly * W + lx]) continue;
            const fx = -DX[d], fz = -DZ[d], inset = TILE * 0.5 - 0.7;
            /** @type {Spot} */
            const s = { x: (lx + 0.5) * TILE + fx * inset, z: (ly + 0.5) * TILE + fz * inset, fx, fz, lake: lakes - 1, extraCast: k * TILE, onDeck: false, deckY: null };
            if (blocked(s, 3 + s.extraCast)) { rejected++; continue; }
            candidates.push(s);
          }
        }
      }
      const want = tiles.length < BIG_LAKE_TILES ? 1 : 2;
      const kept = pickApart(candidates, want, [], rng);
      spots.push(...kept);
    }
  }
  while (spots.length > MAX_PER_TOWN) spots.splice(nextInt(rng, spots.length), 1);
  return { spots, lakes, lakeTiles, rejected };
}

/** @param {Spot[]} pool @param {number} want @param {Spot[]} against @param {() => number} rng */
function pickApart(pool, want, against, rng) {
  const kept = /** @type {Spot[]} */ ([]);
  const left = pool.slice();
  while (kept.length < want && left.length) {
    const s = left.splice(nextInt(rng, left.length), 1)[0];
    if ([...against, ...kept].every((o) => Math.hypot(o.x - s.x, o.z - s.z) >= SPOT_GAP)) kept.push(s);
  }
  return kept;
}

/**
 * Docks: a flat walkable top over water. From points over water tiles the search walks along each axis while the
 * deck runs on (at most six units, a rise of 0.4 a step); a spot stands 0.6 back from an edge with open water 2.4
 * beyond it and no deck there. Two at most, eight apart from every other spot.
 * @param {{W:number,H:number,rec:Int16Array}} g
 * @param {(x: number, z: number) => number | null} deck the deck top's height at a point, or null
 * @param {() => number} rng
 * @param {Spot[]} existing
 * @param {(s: Spot, reach: number) => string | null} blocked
 */
export function findDockSpots(g, deck, rng, existing, blocked) {
  const found = /** @type {Spot[]} */ ([]);
  let rejected = 0;
  for (let gy = 0; gy < g.H; gy++) {
    for (let gx = 0; gx < g.W; gx++) {
      if (!WATER_RECORDS.has(g.rec[gy * g.W + gx])) continue;
      for (let sz = 0; sz < 3; sz++) {
        for (let sx = 0; sx < 3; sx++) {
          const x0 = (gx + (sx + 0.5) / 3) * TILE, z0 = (gy + (sz + 0.5) / 3) * TILE;
          const top0 = deck(x0, z0);
          if (top0 == null) continue;
          for (let d = 0; d < 4; d++) {
            let ex = x0, ez = z0, top = top0, steps = 0;
            for (; steps < 24; steps++) {
              const nx = ex + DX[d] * 0.25, nz = ez + DZ[d] * 0.25, nt = deck(nx, nz);
              if (nt == null || Math.abs(nt - top) > 0.4) break;
              ex = nx; ez = nz; top = nt;
            }
            if (steps >= 24) continue;
            const bx = ex + DX[d] * 2.4, bz = ez + DZ[d] * 2.4;
            const tx = Math.floor(bx / TILE), tz = Math.floor(bz / TILE);
            if (tx < 0 || tz < 0 || tx >= g.W || tz >= g.H || g.rec[tz * g.W + tx] !== 0) continue;
            if (deck(ex + DX[d], ez + DZ[d]) != null || deck(bx, bz) != null) continue;
            const stx = ex - DX[d] * 0.6, stz = ez - DZ[d] * 0.6, standTop = deck(stx, stz);
            if (standTop == null) continue;
            /** @type {Spot} */
            const s = { x: stx, z: stz, fx: DX[d], fz: DZ[d], lake: -1, extraCast: 0, onDeck: true, deckY: standTop };
            if (blocked(s, 3)) { rejected++; continue; }
            found.push(s);
          }
        }
      }
    }
  }
  return { spots: pickApart(found, MAX_DOCK_SPOTS, existing, rng), rejected };
}

/**
 * One spot's day: whether its fisher comes (80%), when, and who. The same for every player.
 * @param {number} mapId @param {number} day @param {number} index
 */
export function spotDay(mapId, day, index) {
  const r = seeded(mapId, day, index, 0x46495348);
  return { shows: r() < SHOW_CHANCE, arrive: ARRIVE_FROM + nextInt(r, ARRIVE_SPAN), leave: LEAVE_FROM + nextInt(r, LEAVE_SPAN), rng: r };
}

/** @param {{shows:boolean,arrive:number,leave:number}} d @param {number} minute of the day @param {boolean} test */
export const spotWanted = (d, minute, test) => test || (d.shows && minute >= d.arrive && minute < d.leave);

/** Late is past the hour plus sixty, or before the arrival less sixty: leave at once if unseen. */
export const spotLate = (d, minute) => minute - d.leave > LATE_WINDOW || minute < d.arrive - LATE_WINDOW;

/**
 * Who fishes: a man (60%) or a woman of the region's people, among the archives the mod drew.
 * @param {string} race 'Nord' | 'Breton' | 'Redguard'
 * @param {() => number} rng
 * @param {(archive: number) => boolean} [has]
 */
export function pickFisher(race, rng, has = () => true) {
  const t = FISHER_PEOPLE[/** @type {keyof typeof FISHER_PEOPLE} */ (race)] ?? FISHER_PEOPLE.Breton;
  let list = (t.women.length && rng() < 0.4 ? t.women : t.men).filter(has);
  if (!list.length) list = FISHER_PEOPLE.Nord.men.filter(has);
  return list.length ? list[nextInt(rng, list.length)] : 0;
}

/** The view drawn and whether it mirrors, from mobileOrientation's eight. @param {number} o */
export const viewOf = (o) => ({ view: VIEW_OF_ORIENTATION[o & 7], flip: (o & 7) > 4 });

/** The line's sag: ten points from the rod tip to the float, dropping 5% of the span at the middle. */
export function linePoint(tip, float, t) {
  const sag = Math.hypot(float[0] - tip[0], float[1] - tip[1], float[2] - tip[2]) * 0.05 * 4 * t * (1 - t);
  return [tip[0] + (float[0] - tip[0]) * t, tip[1] + (float[1] - tip[1]) * t - sag, tip[2] + (float[2] - tip[2]) * t];
}

/** @param {number} fx @param {number} fz */
export function compass(fx, fz) {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const a = Math.atan2(fx, fz) * 180 / Math.PI;
  return names[((Math.round(a / 45) % 8) + 8) % 8];
}
