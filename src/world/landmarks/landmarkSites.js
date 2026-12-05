// @ts-check
// WILD LANDS PART 4: where each landmark stands. A pure function of world data (regions, climates, the dry test, the
// location table, the road net, the relay's hash-placed dungeons and mines, and the erosion horizon), so every client
// puts every landmark in the same place. Siting works at map-pixel grain: a landmark's footprint lies inside one pixel,
// and the pixel build seats it on the fine ground (landmarkPixel.js).
import { LANDMARKS, NATURAL_KINDS } from './landmarkTable.js';
import { naturalName } from './landmarkNames.js';
import { rng } from '../rockFormationMesh.js';
import { rockLayerOfClimate } from '../rockPaint.js';
import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE } from '../terrainSampler.js';
import { CLIMATES } from '../../formats/mapsTables.js';
import { N, S, E, W } from '../pathData.js';
import { PATH_HALF_WIDTH, UNITS_PER_METRE } from '../roadClearance.js';

/**
 * @typedef {{ width: number, height: number, salt: number, regionIndexOf(name: string): number,
 *   regionAt(px: number, py: number): number, regionName(i: number): string, climateAt(px: number, py: number): number,
 *   dry(px: number, py: number): boolean, hasLocation(px: number, py: number): boolean,
 *   roadBits(px: number, py: number): number, spawnsDungeon(px: number, py: number): boolean,
 *   mineAt(px: number, py: number): boolean, holdPixel: [number, number],
 *   horizonHeight(px: number, py: number): number | null,
 *   locationPixel(region: string, location: string): [number, number] | null }} SiteWorld
 * @typedef {{ id: string, name: string, kind: string, region: number, px: number, py: number, x: number, z: number,
 *   yaw: number, radius: number, stone: number, deck?: number, rise?: number, axis?: 'ns' | 'ew', gap?: number }} Site
 *   deck: the Bridge's deck height (world metres); rise: how far it stands over its valley floor (metres)
 */

/** How far the spiral looks from an anchor, in map pixels. */
export const SITE_SEARCH = 12;
/** The Gates' gap: the road's full width plus 6 m each side, so a cart passes between the statues. */
export const GATE_GAP_M = Math.ceil(2 * PATH_HALF_WIDTH / UNITS_PER_METRE + 12);
/** A natural wonder keeps this many map pixels from any built landmark (and from another wonder). */
export const NATURAL_SPACING = 40;
/** At most this many natural wonders in one region. */
export const NATURAL_PER_REGION = 2;
/** A natural wonder's footprint radius, metres. */
export const NATURAL_RADIUS = 90;
/** The least depth (horizon units) of a valley the Bridge of Kings spans. */
export const BRIDGE_VALLEY = 25;
/** The steepest pixel (largest horizon step to a neighbour) each kind will stand on; absent means no limit. */
const SLOPE_MAX = /** @type {Record<string, number>} */ ({
  sword: 60, giants: 60, observatory: 60, crown: 60, glass: 25, sails: 25, leviathan: 25,
  arch: 60, splitPeak: 200, monolith: 60, balancedRock: 60, seaStacks: 200,
});

/** @param {...number} ns */
function hash(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) { h ^= n | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
  return h >>> 0;
}
/** @param {string} s */
const hashStr = (s) => { let h = 0x811c9dc5; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } return h >>> 0; };

/** The pixels of the ring at Chebyshev distance r round (x, y), in a fixed order: east, then counter-clockwise. */
function ring(x, y, r) {
  if (r === 0) return [[x, y]];
  /** @type {number[][]} */
  const out = [];
  for (let k = 0; k < r; k++) out.push([x + r, y - k]);          // east side, going north
  for (let k = -r; k < r; k++) out.push([x - k, y - r]);          // north side, going west
  for (let k = -r; k < r; k++) out.push([x - r, y + k]);          // west side, going south
  for (let k = -r; k < r; k++) out.push([x + k, y + r]);          // south side, going east
  for (let k = r; k > 0; k--) out.push([x + r, y + k]);          // back up the east side
  return out.filter((p, i, a) => a.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i);
}

/**
 * @param {SiteWorld} w
 * @returns {(px: number, py: number, o: { road?: boolean }) => boolean} whether a pixel is clear of every refusal
 */
function clearTest(w) {
  return (px, py, { road = true } = {}) => {
    if (px < 1 || py < 1 || px >= w.width - 1 || py >= w.height - 1) return false;
    if (!w.dry(px, py) || w.climateAt(px, py) === CLIMATES.Ocean) return false;
    if (w.horizonHeight(px, py) == null) return false;
    if (w.spawnsDungeon(px, py) || w.mineAt(px, py)) return false;
    if (px === w.holdPixel[0] && py === w.holdPixel[1]) return false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (w.hasLocation(px + dx, py + dy)) return false;
        if (road && w.roadBits(px + dx, py + dy)) return false;
      }
    }
    return true;
  };
}

/** The largest horizon step from a pixel to its four neighbours (neighbours with no horizon are skipped). */
function slopeAt(w, px, py) {
  const h = w.horizonHeight(px, py) ?? 0;
  let m = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = w.horizonHeight(px + dx, py + dy);
    if (n != null) m = Math.max(m, Math.abs(n - h));
  }
  return m;
}

/** A centre inside the pixel, nudged by the seed, with the footprint and a 20 m margin inside the pixel's edges. */
function centreOf(seed, radius) {
  const r = rng(seed);
  const room = Math.max(0, TERRAIN_SIZE / 2 - radius - 20) * 0.6;
  return [TERRAIN_SIZE / 2 + (r() * 2 - 1) * room, TERRAIN_SIZE / 2 + (r() * 2 - 1) * room, Math.floor(r() * 4) * (Math.PI / 2)];
}

/** Sea or a wet pixel. @param {SiteWorld} w @param {number} px @param {number} py */
const wetAt = (w, px, py) => w.climateAt(px, py) === CLIMATES.Ocean || !w.dry(px, py);

/** The yaw that faces the sea from a coastal pixel: towards the mean of its wet neighbours (z grows to the north). */
function seaYaw(w, px, py) {
  let sx = 0, sz = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (wetAt(w, px + dx, py + dy)) { sx += dx; sz -= dy; }
  return Math.atan2(sx, sz);
}

/**
 * Sites every built landmark and the natural wonders. Null when the world is not ready (no horizon), so a caller
 * waits instead of keeping a different answer.
 * @param {SiteWorld} w
 * @param {readonly import('./landmarkTable.js').Landmark[]} [table]
 * @returns {Site[] | null}
 */
export function siteLandmarks(w, table = LANDMARKS) {
  const anchorHeight = table.find((l) => l.kind !== 'place');
  if (anchorHeight && w.horizonHeight(anchorHeight.anchor[0], anchorHeight.anchor[1]) == null) return null;
  const clear = clearTest(w);
  /** @type {Site[]} */
  const sites = [];
  const near = (px, py, d) => sites.some((s) => Math.max(Math.abs(s.px - px), Math.abs(s.py - py)) < d);
  for (const l of table) {
    if (l.kind === 'place') continue;
    const region = w.regionIndexOf(l.region);
    const seed = hash(w.salt, hashStr(l.id));
    /** @type {Site | null} */
    let found = null;
    for (let r = 0; r <= SITE_SEARCH && !found; r++) {
      for (const [px, py] of ring(l.anchor[0], l.anchor[1], r)) {
        if (w.regionAt(px, py) !== region || near(px, py, 3)) continue;
        const framing = l.frames === 'road';
        if (!clear(px, py, { road: !framing })) continue;
        const limit = SLOPE_MAX[l.kind];
        if (limit !== undefined && slopeAt(w, px, py) > limit) continue;
        let [x, z, yaw] = centreOf(hash(seed, px, py), l.radius);
        /** @type {Partial<Site>} */
        const extra = {};
        if (framing) {
          const bits = w.roadBits(px, py);
          if (bits !== (N | S) && bits !== (E | W)) continue;
          extra.axis = bits === (N | S) ? 'ns' : 'ew';
          extra.gap = GATE_GAP_M;
          if (extra.axis === 'ns') { x = TERRAIN_SIZE / 2; yaw = 0; } else { z = TERRAIN_SIZE / 2; yaw = Math.PI / 2; }
        }
        if (l.kind === 'beacon') {
          let wet = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (wetAt(w, px + dx, py + dy)) wet++;
          if (!wet) continue;
          yaw = seaYaw(w, px, py);
        }
        if (l.kind === 'bridge') {
          const h = w.horizonHeight(px, py) ?? 0;
          const hn = (dx, dy) => w.horizonHeight(px + dx, py + dy);
          const ew = [hn(1, 0), hn(-1, 0)], ns = [hn(0, 1), hn(0, -1)];
          const depth = (/** @type {(number|null)[]} */ pair) => (pair.some((v) => v == null) ? -Infinity : Math.min(/** @type {number} */ (pair[0]), /** @type {number} */ (pair[1])) - h);
          const dEw = depth(ew), dNs = depth(ns);
          if (Math.max(dEw, dNs) < BRIDGE_VALLEY) continue;
          extra.axis = dEw >= dNs ? 'ew' : 'ns';
          extra.deck = (h + Math.max(dEw, dNs)) * STREAMING_TERRAIN_SCALE;
          extra.rise = Math.max(dEw, dNs) * STREAMING_TERRAIN_SCALE;
          // The bridge runs across the valley, centred on the pixel's middle along its axis.
          if (extra.axis === 'ew') { z = TERRAIN_SIZE / 2 + (z - TERRAIN_SIZE / 2) * 0.5; x = TERRAIN_SIZE / 2; yaw = Math.PI / 2; } else { x = TERRAIN_SIZE / 2 + (x - TERRAIN_SIZE / 2) * 0.5; z = TERRAIN_SIZE / 2; yaw = 0; }
        }
        found = { id: l.id, name: l.name, kind: l.kind, region, px, py, x, z, yaw, radius: l.radius, stone: rockLayerOfClimate(w.climateAt(px, py)), ...extra };
        break;
      }
    }
    if (found) sites.push(found);
  }
  sites.push(...naturalWonders(w, sites, clear));
  return sites;
}

/** @param {SiteWorld} w @param {Site[]} built @param {ReturnType<typeof clearTest>} clear */
function naturalWonders(w, built, clear) {
  /** @type {Map<number, number[]>} the land pixels of each region, as py * width + px */
  const land = new Map();
  // The scan reads only the climate (the dry test samples a pixel's whole heightmap); a candidate is tested in full.
  for (let py = 1; py < w.height - 1; py++) {
    for (let px = 1; px < w.width - 1; px++) {
      if (w.climateAt(px, py) === CLIMATES.Ocean) continue;
      const r = w.regionAt(px, py);
      if (r < 0) continue;
      let a = land.get(r);
      if (!a) land.set(r, a = []);
      a.push(py * w.width + px);
    }
  }
  /** @type {Site[]} */
  const out = [];
  const taken = (px, py) => [...built, ...out].some((s) => Math.max(Math.abs(s.px - px), Math.abs(s.py - py)) < NATURAL_SPACING);
  for (const region of [...land.keys()].sort((a, b) => a - b)) {
    const pixels = /** @type {number[]} */ (land.get(region));
    const r = rng(hash(w.salt, 0x4e41, region));
    let k = 0;
    for (let tries = 0; tries < 8 && k < NATURAL_PER_REGION; tries++) {
      const i = pixels[Math.floor(r() * pixels.length) % pixels.length];
      const px = i % w.width, py = (i - px) / w.width;
      if (taken(px, py) || !clear(px, py, {})) continue;
      let wet = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (wetAt(w, px + dx, py + dy)) wet++;
      const c = w.climateAt(px, py);
      const kinds = wet ? ['seaStacks'] : c === CLIMATES.Desert || c === CLIMATES.Desert2 ? ['arch', 'balancedRock']
        : c === CLIMATES.Mountain ? ['splitPeak', 'monolith'] : NATURAL_KINDS.filter((n) => n !== 'seaStacks');
      const kind = kinds[Math.floor(r() * kinds.length) % kinds.length];
      if (slopeAt(w, px, py) > (SLOPE_MAX[kind] ?? Infinity)) continue;
      const [x, z, yaw] = centreOf(hash(w.salt, region, k, px, py), NATURAL_RADIUS);
      out.push({ id: `nat:${region}:${k}`, name: naturalName(kind, w.regionName(region), hash(region, k)), kind, region, px, py, x, z,
        yaw: kind === 'seaStacks' ? seaYaw(w, px, py) : yaw, radius: NATURAL_RADIUS, stone: rockLayerOfClimate(c) });
      k++;
    }
  }
  return out;
}

/** The sites whose footprint is in a pixel. @param {readonly Site[]} sites @param {number} px @param {number} py */
export const sitesInPixel = (sites, px, py) => sites.filter((s) => s.px === px && s.py === py);

/**
 * The named-only places, at their location's pixel centre (they are reached and marked, never built).
 * @param {SiteWorld} w @param {readonly import('./landmarkTable.js').Landmark[]} [table]
 * @returns {Site[]}
 */
export function placeSites(w, table = LANDMARKS) {
  /** @type {Site[]} */
  const out = [];
  for (const l of table) {
    if (l.kind !== 'place' || !l.place) continue;
    const p = w.locationPixel(l.place.region, l.place.location);
    if (!p) continue;
    out.push({ id: l.id, name: l.name, kind: 'place', region: w.regionIndexOf(l.region), px: p[0], py: p[1], x: TERRAIN_SIZE / 2, z: TERRAIN_SIZE / 2, yaw: 0, radius: l.radius, stone: 0 });
  }
  return out;
}

/**
 * The session's landmarks: sited once the world is ready (the horizon and the roads), kept only when whole. `ready`
 * resolving to false means not yet (no roads): nothing is sited, and the next call tries again. A world slower than
 * `wait` ms (a hanging horizon fetch) counts as not yet, so a pixel build never waits on it longer than that.
 * @param {{ world: SiteWorld, ready: () => Promise<unknown>, wait?: number }} deps
 */
export function createLandmarkSites({ world, ready, wait = 6000 }) {
  /** @type {Promise<unknown> | null} */
  let pending = null;
  const readyOrNot = () => {
    pending ??= Promise.resolve(ready()).finally(() => { pending = null; });
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer;
    const late = new Promise((res) => { timer = setTimeout(() => res(false), wait); });
    return Promise.race([pending, late]).finally(() => clearTimeout(timer));
  };
  /** @type {Site[] | null} */
  let sites = null;
  return {
    async ready() {
      if (sites) return sites;
      if ((await readyOrNot()) === false) return sites;
      if (sites) return sites;
      const built = siteLandmarks(world);
      if (built) sites = [...built, ...placeSites(world)];
      return sites;
    },
    now: () => sites,
  };
}
