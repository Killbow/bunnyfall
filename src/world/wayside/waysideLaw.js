// @ts-check
// Wayside finds: small scenes beside the roads (a broken cart, a fallen traveller, a cold camp, a hidden cache, a roadside
// grave) and a waymarker at road junctions. Pure: each road map pixel rolls once a game week from (pixel, week), so
// every player sees the same finds in the same places. The host (waysideHost.js) stands and runs them.
// Card: tools/codex/cards/wayside-finds.md. Numbers are placeholders for the owner's review.
import { pathsDataPoint, N, NE, E, SE, S, SW, W, NW, MP_WORLD_UNITS, HALF_MP_WORLD_UNITS } from '../pathData.js';
import { pointNearPath } from '../roadClearance.js';

export const NATIVE_PER_METRE = 40;
/** Share of road pixels holding a find in a given week. */
export const FIND_CHANCE = 0.4;
/** Finds further than this from the player are not stood. */
export const ACTIVE_METRES = 260;
/** How far a find stands from the middle of its road (a cache stands further in). */
export const ROADSIDE_M = [10, 16];
/** A find keeps this clear of every road's edge, and the waymarker stands this far from the roads it names. */
export const ROAD_CLEAR_M = 3;
export const SIGN_CLEAR_M = 9;
export const CACHE_M = [30, 55];
/** Chance a searched cart has bandits waiting, and that an opened cache is guarded. */
export const WRECK_AMBUSH = 0.25;
export const CACHE_GUARDED = 0.35;
/** Chance a ghost rises at a grave someone pays respects to by night. */
export const GRAVE_GHOST = 0.15;
/** How far a waymarker looks down each road for a town, in map pixels. */
export const SIGN_REACH_PX = 48;
export const PIXEL_KM = 0.8192;
/** Taken finds older than this many weeks drop out of the save. */
export const KEEP_WEEKS = 3;
export const TAKEN_MAX = 512;

/** The archive the finds' own pictures are uploaded under (waysideArt.js), each record a picture's name. */
export const WAYSIDE_ARCHIVE = 900750;
const A = WAYSIDE_ARCHIVE;
/**
 * The pieces of each kind: [archive, record, east m, north m, record once taken?]. The first piece is the one you press;
 * the rest are classic flats about it.
 */
export const KINDS = Object.freeze({
  wreck: Object.freeze({ weight: 25, act: 'search', pieces: [[A, 'cart', 0, 0], [205, 18, -2.6, 0.9], [205, 24, -3, -0.8], [205, 19, 2.6, -1.3]] }),
  fallen: Object.freeze({ weight: 20, act: 'search', pieces: [[A, 'cloaked', 0, 0], [205, 17, 1.6, 0.6]] }),
  camp: Object.freeze({ weight: 20, act: 'search', pieces: [[A, 'camp-cold', 0, 0], [205, 29, -2.4, 0.9], [211, 56, -1.5, -1.9]] }),
  cache: Object.freeze({ weight: 15, act: 'open', pieces: [[A, 'cairn', 0, 0, 'cairn-open'], [205, 38, 2.2, 0.5], [205, 37, -2.1, 0.6]] }),
  grave: Object.freeze({ weight: 20, act: 'respects', pieces: [[A, 'grave', 0, 0, 'grave-tended'], [205, 40, 1.9, -0.4]] }),
  sign: Object.freeze({ weight: 0, act: 'read', pieces: [[A, 'signpost', 0, 0]] }),
});
/** @typedef {keyof typeof KINDS} Kind */
const ROLLED = /** @type {Kind[]} */ (Object.keys(KINDS).filter((k) => KINDS[/** @type {Kind} */ (k)].weight > 0));
const WEIGHT_SUM = ROLLED.reduce((n, k) => n + KINDS[k].weight, 0);

/** Each direction bit with its step on the map (dx east, dy south) and its unit along the pixel (east, north). */
export const STEPS = Object.freeze([[N, 0, -1, 0, 1], [NE, 1, -1, 1, 1], [E, 1, 0, 1, 0], [SE, 1, 1, 1, -1], [S, 0, 1, 0, -1], [SW, -1, 1, -1, -1], [W, -1, 0, -1, 0], [NW, -1, -1, -1, 1]]);
const OPPOSITE = Object.freeze({ [N]: S, [NE]: SW, [E]: W, [SE]: NW, [S]: N, [SW]: NE, [W]: E, [NW]: SE });

/** @param {...number} ns */
function hash(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) { h ^= n | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
  return h >>> 0;
}
/** A seeded roll (mulberry32). @param {number} seed */
export function rollsOf(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const weekOf = (/** @type {number} */ day) => Math.floor(day / 7);
const bitsOf = (/** @type {number} */ b) => STEPS.filter((s) => b & s[0]);
const diag = (/** @type {number} */ bit) => bit === NE || bit === SE || bit === SW || bit === NW;

/**
 * @typedef {{ id: string, kind: Kind, px: number, py: number, week: number, x: number, z: number, seed: number }} Find
 */

/**
 * The finds within reach of a point, in native world units (x east, z north; a pixel is 32768).
 * @param {any} net the road net (roads and tracks arrays)
 * @param {{ x: number, z: number }} here
 * @param {number} week
 * @param {{ hasLocation: (px: number, py: number) => boolean, reach?: number }} o
 * @returns {Find[]}
 */
export function findsNear(net, here, week, o) {
  const reachN = (o.reach ?? ACTIVE_METRES) * NATIVE_PER_METRE;
  const px0 = Math.floor((here.x - reachN) / MP_WORLD_UNITS), px1 = Math.floor((here.x + reachN) / MP_WORLD_UNITS);
  const zr0 = Math.floor((here.z - reachN) / MP_WORLD_UNITS), zr1 = Math.floor((here.z + reachN) / MP_WORLD_UNITS);
  /** @type {Find[]} */
  const out = [];
  for (let px = px0; px <= px1; px++) {
    for (let zr = zr0; zr <= zr1; zr++) {
      const py = 499 - zr;
      if (px < 0 || py < 0 || px >= 1000 || py >= 500 || o.hasLocation(px, py)) continue;
      for (const f of findsInPixel(net, px, py, week)) if (Math.hypot(f.x - here.x, f.z - here.z) <= reachN) out.push(f);
    }
  }
  return out;
}

/** The finds of one pixel this week: at most one scene, plus the waymarker of a junction. @returns {Find[]} */
export function findsInPixel(/** @type {any} */ net, /** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ week) {
  const bits = net ? pathsDataPoint(net, px, py) : 0;
  if (!bits) return [];
  const ox = px * MP_WORLD_UNITS, oz = (499 - py) * MP_WORLD_UNITS;
  const ways = bitsOf(bits);
  /** @type {Find[]} */
  const out = [];
  if (ways.length >= 3) {
    // The waymarker stands every week in the widest gap between the roads, far enough from both.
    const ang = ways.map((w) => Math.atan2(w[4], w[3])).sort((p, q) => p - q);
    let gap = 0, mid = 0;
    ang.forEach((a, i) => { const b = i + 1 < ang.length ? ang[i + 1] : ang[0] + Math.PI * 2; if (b - a > gap) { gap = b - a; mid = (a + b) / 2; } });
    const d = (SIGN_CLEAR_M / Math.sin(Math.min(gap, Math.PI) / 2)) * NATIVE_PER_METRE;
    out.push({ id: `${px},${py}:sign`, kind: 'sign', px, py, week: -1, x: ox + HALF_MP_WORLD_UNITS + Math.cos(mid) * d, z: oz + HALF_MP_WORLD_UNITS + Math.sin(mid) * d, seed: hash(px, py, 5) });
  }
  const r = rollsOf(hash(px, py, week, 0x77617973));
  if (r() >= FIND_CHANCE) return out;
  let pick = r() * WEIGHT_SUM, kind = ROLLED[0];
  for (const k of ROLLED) { pick -= KINDS[k].weight; if (pick < 0) { kind = k; break; } }
  const way = ways[Math.floor(r() * ways.length)];
  const len = HALF_MP_WORLD_UNITS * (diag(way[0]) ? Math.SQRT2 : 1);
  const along = (0.3 + 0.5 * r()) * len;
  const [m0, m1] = kind === 'cache' ? CACHE_M : ROADSIDE_M;
  const side = (r() < 0.5 ? -1 : 1) * (m0 + (m1 - m0) * r()) * NATIVE_PER_METRE;
  const l = Math.hypot(way[3], way[4]), ux = way[3] / l, uz = way[4] / l;
  const x = ox + HALF_MP_WORLD_UNITS + ux * along - uz * side, z = oz + HALF_MP_WORLD_UNITS + uz * along + ux * side;
  if (pointNearPath(net, px, py, x - ox, z - oz, ROAD_CLEAR_M * NATIVE_PER_METRE)) return out;   // another road runs by
  out.push({ id: `${px},${py}:${week}`, kind, px, py, week, x, z, seed: (r() * 4294967296) >>> 0 });
  return out;
}

/**
 * Where each road out of a junction leads: the first town met down it, by the road's own pixels.
 * @param {any} net
 * @param {number} px @param {number} py
 * @param {(px: number, py: number) => string | null} townAt the name of a town at a pixel, else null
 * @returns {Array<{ dir: number, town: string | null, km: number }>}
 */
export function signRoads(net, px, py, townAt) {
  const bits = net ? pathsDataPoint(net, px, py) : 0;
  return bitsOf(bits).map(([dir, dx, dy]) => {
    // Shortest road walk (diagonals 1.41) from the first step on, never back through the junction.
    const seen = new Set([`${px},${py}`]);
    /** @type {Array<[number, number, number, number]>} */
    let front = [[px + dx, py + dy, diag(dir) ? Math.SQRT2 : 1, OPPOSITE[dir]]];
    while (front.length) {
      front.sort((p, q) => p[2] - q[2]);
      const [x, y, d, from] = /** @type {[number, number, number, number]} */ (front.shift());
      const key = `${x},${y}`;
      if (seen.has(key) || x < 0 || y < 0 || x >= 1000 || y >= 500) continue;
      seen.add(key);
      const name = townAt(x, y);
      if (name) return { dir, town: name, km: Math.max(1, Math.round(d * PIXEL_KM)) };
      if (d > SIGN_REACH_PX) continue;
      const here = pathsDataPoint(net, x, y);
      for (const [b, sx, sy] of bitsOf(here)) if (b !== from) front.push([x + sx, y + sy, d + (diag(b) ? Math.SQRT2 : 1), OPPOSITE[b]]);
    }
    return { dir, town: null, km: 0 };
  });
}

/** What searching or opening a find brings: loot rolls and whether foes come. @param {Find} f @param {boolean} night */
export function outcomeOf(f, night) {
  const r = rollsOf(f.seed ^ 0x5eed);
  if (f.kind === 'wreck') return { loot: 1, foes: r() < WRECK_AMBUSH ? 2 : 0, foe: 'bandit', note: Math.floor(r() * 64) };
  if (f.kind === 'fallen') return { loot: 1, foes: 0, foe: null, note: Math.floor(r() * 64) };
  if (f.kind === 'camp') return { loot: 1, foes: 0, foe: null, note: Math.floor(r() * 64) };
  if (f.kind === 'cache') return { loot: 2, foes: r() < CACHE_GUARDED ? 2 : 0, foe: 'bandit', note: Math.floor(r() * 64) };
  if (f.kind === 'grave') { const ghost = r() < GRAVE_GHOST; return { loot: 0, foes: night && ghost ? 1 : 0, foe: 'ghost', note: Math.floor(r() * 64) }; }
  return { loot: 0, foes: 0, foe: null, note: 0 };
}

/** A saved record read safely, dropping finds older than KEEP_WEEKS. @param {unknown} rec @param {number} week */
export function readTaken(rec, week) {
  /** @type {Map<string, number>} */
  const out = new Map();
  const list = rec && typeof rec === 'object' && !Array.isArray(rec) ? /** @type {any} */ (rec).taken : null;
  if (!list || typeof list !== 'object') return out;
  for (const [id, w] of Object.entries(list)) {
    if (out.size >= TAKEN_MAX) break;
    if (!/^\d{1,3},\d{1,3}:\d{1,6}$/.test(id) || !Number.isSafeInteger(w)) continue;
    if (Number.isFinite(week) && week - /** @type {number} */ (w) > KEEP_WEEKS) continue;
    out.set(id, /** @type {number} */ (w));
  }
  return out;
}
