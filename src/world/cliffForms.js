// @ts-check
// WILD LANDS: cliffs in the ground. Terrace bands on mountain faces, escarpments in the woods, stepped canyons in the
// Alik'r, crags and sinkholes in the haunted woods, cirques under peaks, oasis hollows and sea cliffs, added to the
// finished land by landforms.js (landAt) before towns pull and roads ease. Every wall-making shape fades out inside the
// pass lanes, a warped lattice of lanes in both directions, so any wall longer than about twice the lane spacing has a
// way through; bowls carry their own ramp. Ground maths law: no engine transcendental (see landforms.js).
// Units: gx, gy in ground samples (128 a map pixel, 6.4 m); heights in scaled units (1.25 m).
// More: tools/codex/cards/wild-lands-cliffs.md.

import { perlinNoise } from './perlin.js';
import { SCALED_BEACH_ELEVATION } from './terrainSampler.js';
import { BEACH_JITTER } from './terrainTiles.js';

// Must equal landforms.js LANDFORM_KNEE (checked by tools/cliffForms.test.mjs through landforms).
const KNEE = SCALED_BEACH_ELEVATION + BEACH_JITTER;

/** The order of the per-land weights `cliffShape` reads: the same as landforms.js LAND_NAMES. */
export const CLIFF_LAND_ORDER = Object.freeze(['woodlands', 'mountainWoods', 'mountain', 'desert', 'desert2', 'rainforest', 'subtropical', 'swamp', 'haunted', 'ocean']);
const L = Object.freeze(Object.fromEntries(CLIFF_LAND_ORDER.map((k, i) => [k, i])));

// One lane lattice for every shape (the tightest spacing the design asks, 300 m), so where two lands meet their walls
// share the same passes.
// Terraces wall at every height, so their lanes soften over `soft` samples and ramp only to `ramp` of each band:
// a lane's sides stay gentle.
const LANE = Object.freeze({ spacing: 47, width: 4, soft: 12, ramp: 0.6 });

export const CLIFF_DIALS = Object.freeze({
  lane: LANE,
  mountain: Object.freeze({
    lane: LANE,
    // Bands 30 to 70 m (24 to 56 units) in belts over about half the range; `wall` is the share of each band that
    // rises, `keep` the slope ledges keep, `patch` how much of the land has none.
    terrace: Object.freeze({ low: 24, high: 56, scale: 400, wall: 0.07, keep: 0.15, strength: 1, patch: 0.5 }),
    cirque: Object.freeze({ cell: 260, fill: 0.3, rMin: 14, rMax: 28, dMin: 8, dMax: 16, floor: 0.45, pool: 0.55, from: 120 }),
  }),
  mountainWoods: Object.freeze({
    lane: LANE,
    terrace: Object.freeze({ low: 16, high: 32, scale: 320, wall: 0.08, keep: 0.25, strength: 0.7, patch: 0.55 }),
  }),
  woodlands: Object.freeze({
    lane: LANE,
    // Escarpments 12 to 30 m (10 to 24 units), where a slow noise crosses zero, in patches; `edge` keeps the step
    // within about a sample.
    escarp: Object.freeze({ scale: 260, edge: 0.0012, ramp: 0.03, low: 10, high: 24, patch: 0.42 }),
  }),
  desert: Object.freeze({
    lane: LANE,
    // Canyons 30 to 60 m deep (24 to 48 units), floor and walls in |noise| units, two or three steps in the walls.
    canyon: Object.freeze({ scale: 420, floor: 0.03, wall: 0.05, low: 24, high: 48, steps: 2, stepWall: 0.08, patch: 0.5 }),
    oasis: Object.freeze({ cell: 230, fill: 0.18, rMin: 8, rMax: 16, dMin: 3, dMax: 6, floor: 0.2, pool: 0.75 }),
  }),
  haunted: Object.freeze({
    lane: LANE,
    // Crags 10 to 28 m (8 to 22 units), sheer for the outer `edge` of their radius, a rounded cap.
    crag: Object.freeze({ cell: 40, fill: 0.3, rMin: 2.5, rMax: 5, low: 8, high: 22, edge: 0.25 }),
    sinkhole: Object.freeze({ cell: 64, fill: 0.32, rMin: 2.5, rMax: 5, dMin: 8, dMax: 20, floor: 0.55, pool: 0.4 }),
  }),
  // Sea cliffs up to 50 m (40 units): near the shore, land under one band is held at the beach and rises as a wall.
  coast: Object.freeze({ band: 40, wall: 0.08, patch: 0.4, scale: 500 }),
  // Mean corrections (units) per land, measured by tools/cliffCensus.mjs so each land's mean height holds.
  mean: Object.freeze({ mountain: 0.19, mountainWoods: -0.55, woodlands: 0.3, desert: 2.6, haunted: -0.1 }),
});

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const signed = (x, y) => 2 * perlinNoise(x, y) - 1;
const frac = (v) => v - Math.floor(v);

function cellHash(ix, iy, k) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(k, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Eight ramp directions, written out so no trigonometry enters.
const R2 = Math.SQRT1_2;
const DIRS = Object.freeze([[1, 0], [R2, R2], [0, 1], [-R2, R2], [-1, 0], [-R2, -R2], [0, -1], [R2, -R2]]);

/**
 * The pass lanes: 0 on a lane's centre line, 1 away from every lane. Lanes are the lines where the warped position is
 * a whole number of spacings, in both directions; the warp stays under 0.15 spacing so a line twice the spacing long
 * always crosses one.
 * @param {number} gx @param {number} gy @param {number} spacing @param {number} width
 */
export function passLane(gx, gy, spacing, width) {
  return smooth01((laneDistance(gx, gy, spacing) - width * 0.25) / (width * 0.5));
}

/** Samples from the nearest pass lane's centre line. */
function laneDistance(gx, gy, spacing) {
  const ws = spacing * 2.3, a = spacing * 0.15;
  const wx = gx + a * signed(gx / ws + 17.31, gy / ws + 4.77);
  const wy = gy + a * signed(gx / ws + 91.13, gy / ws + 38.59);
  const fx = frac(wx / spacing), fy = frac(wy / spacing);
  const dx = (fx < 0.5 ? fx : 1 - fx) * spacing, dy = (fy < 0.5 ? fy : 1 - fy) * spacing;
  return dx < dy ? dx : dy;
}

/**
 * Samples from the nearest centre line of each lane family: [the lanes running north-south (x lines), the lanes
 * running east-west (y lines)], as laneDistance (kept apart so the ground's hot path makes no array). travel/passSteer.js
 * follows them.
 * @returns {[number, number]}
 */
export function laneOffsets(gx, gy, spacing) {
  const ws = spacing * 2.3, a = spacing * 0.15;
  const wx = gx + a * signed(gx / ws + 17.31, gy / ws + 4.77);
  const wy = gy + a * signed(gx / ws + 91.13, gy / ws + 38.59);
  const fx = frac(wx / spacing), fy = frac(wy / spacing);
  return [(fx < 0.5 ? fx : 1 - fx) * spacing, (fy < 0.5 ? fy : 1 - fy) * spacing];
}

/** Soft quantisation into bands of height b: flat ledges and a wall over the top `w` of each band, mean kept. */
function terraceOf(e, b, w) {
  const u = e / b, f = frac(u);
  return b * (Math.floor(u) + smooth01((f - (1 - w)) / w)) + (b * (1 - w)) / 2;
}

function terraceDelta(gx, gy, e, d, s) {
  const patch = smooth01((perlinNoise(gx / (d.scale * 3) + 17.3, gy / (d.scale * 3) + 40.9) - d.patch) / 0.12);
  if (!(patch > 0)) return 0;
  const n = perlinNoise(gx / d.scale + 7.7, gy / d.scale + 63.1);
  const b = d.low + (d.high - d.low) * n;
  const t = terraceOf(e, b, d.wall + s * (LANE.ramp - d.wall));
  return patch * d.strength * (1 - d.keep) * (t - e) * smooth01(e / b);
}

function escarpDelta(gx, gy, e, d, s) {
  const patch = smooth01((perlinNoise(gx / (d.scale * 3) + 3.9, gy / (d.scale * 3) + 81.7) - d.patch) / 0.12);
  if (!(patch > 0)) return 0;
  const n = signed(gx / d.scale + 55.5, gy / d.scale + 12.25);
  const tall = d.low + (d.high - d.low) * perlinNoise(gx / d.scale + 29.1, gy / d.scale + 70.3);
  return patch * tall * (smooth01(0.5 + n / (d.edge + s * d.ramp)) - 0.5) * smooth01(e / 20);
}

function canyonDelta(gx, gy, e, d, s) {
  const patch = smooth01((perlinNoise(gx / (d.scale * 2.5) + 61.1, gy / (d.scale * 2.5) + 9.3) - d.patch) / 0.1);
  if (!(patch > 0)) return 0;
  const n = signed(gx / d.scale + 44.4, gy / d.scale + 27.7), r = n < 0 ? -n : n;
  const t = (r - d.floor) / (d.wall * (1 + s));
  if (t >= 1) return 0;
  const deep = d.low + (d.high - d.low) * perlinNoise(gx / d.scale + 83.3, gy / d.scale + 1.9);
  let rise = 0;
  if (t > 0) {
    const k = t * d.steps, w = d.stepWall + s * (1 - d.stepWall);
    rise = (Math.floor(k) + smooth01((frac(k) - (1 - w)) / w)) / d.steps;
  }
  return -patch * deep * (1 - rise) * smooth01(e / 30);
}

function cragDelta(gx, gy, d) {
  const fx = gx / d.cell, fy = gy / d.cell, cx = Math.floor(fx), cy = Math.floor(fy);
  let best = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const ix = cx + i, iy = cy + j;
    if (cellHash(ix, iy, 41) >= d.fill) continue;
    const kx = (ix + 0.2 + 0.6 * cellHash(ix, iy, 42)) * d.cell, ky = (iy + 0.2 + 0.6 * cellHash(ix, iy, 43)) * d.cell;
    const r = d.rMin + (d.rMax - d.rMin) * cellHash(ix, iy, 44);
    const dx = gx - kx, dy = gy - ky, q2 = (dx * dx + dy * dy) / (r * r);
    if (!(q2 < 1)) continue;
    const t = 1 - Math.sqrt(q2);
    const v = (d.low + (d.high - d.low) * cellHash(ix, iy, 45)) * smooth01(t / d.edge) * (0.8 + 0.2 * t);
    if (v > best) best = v;
  }
  return best;
}

// Bowls: sinkholes, cirques, oases. Salt per kind keeps their lattices apart.
const BOWL_KINDS = Object.freeze([
  Object.freeze({ kind: 'sinkhole', salt: 50, dial: CLIFF_DIALS.haunted.sinkhole }),
  Object.freeze({ kind: 'cirque', salt: 60, dial: CLIFF_DIALS.mountain.cirque }),
  Object.freeze({ kind: 'oasis', salt: 70, dial: CLIFF_DIALS.desert.oasis }),
]);

function bowlOf(k, ix, iy) {
  const d = k.dial, s = k.salt;
  if (cellHash(ix, iy, s) >= d.fill) return null;
  const gx = (ix + 0.2 + 0.6 * cellHash(ix, iy, s + 1)) * d.cell, gy = (iy + 0.2 + 0.6 * cellHash(ix, iy, s + 2)) * d.cell;
  const r = d.rMin + (d.rMax - d.rMin) * cellHash(ix, iy, s + 3);
  let depth = d.dMin + (d.dMax - d.dMin) * cellHash(ix, iy, s + 4);
  // The ramp out is never steeper than about 49 degrees: 6 units a sample.
  if (depth > 6 * r) depth = 6 * r;
  const dir = DIRS[Math.floor(cellHash(ix, iy, s + 5) * 8) & 7];
  return { kind: k.kind, gx, gy, r, depth, ux: dir[0], uy: dir[1], floor: d.floor, pool: cellHash(ix, iy, s + 6) < d.pool };
}

/** How deep a bowl cuts at a point (0 outside it), with its ramp sector rising straight from the floor to the rim. */
function bowlCut(b, gx, gy) {
  const dx = gx - b.gx, dy = gy - b.gy, d2 = dx * dx + dy * dy;
  if (!(d2 < b.r * b.r)) return 0;
  const dist = Math.sqrt(d2), q = dist / b.r;
  const wall = 1 - smooth01((q - b.floor) / (1 - b.floor));
  const dot = dist > 0 ? (dx * b.ux + dy * b.uy) / dist : 0;
  const m = smooth01((dot - 0.55) / 0.25);
  const ramp = 1 - q < wall ? 1 - q : wall;
  return b.depth * (wall * (1 - m) + ramp * m);
}

function bowlsDelta(gx, gy, shares, e) {
  let cut = 0;
  for (let n = 0; n < BOWL_KINDS.length; n++) {
    const k = BOWL_KINDS[n];
    const w = k.kind === 'sinkhole' ? shares[L.haunted] : k.kind === 'cirque' ? shares[L.mountain] * smooth01((e - k.dial.from) / 60) : shares[L.desert] + shares[L.desert2];
    if (!(w > 0)) continue;
    const cell = k.dial.cell, cx = Math.floor(gx / cell), cy = Math.floor(gy / cell);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const b = bowlOf(k, cx + i, cy + j);
      if (!b) continue;
      const c = w * bowlCut(b, gx, gy);
      if (c > cut) cut = c;
    }
  }
  return -cut;
}

function coastDelta(gx, gy, e, coast, s) {
  const d = CLIFF_DIALS.coast;
  if (!(coast < 1) || !(e < d.band)) return 0;
  const patch = smooth01((perlinNoise(gx / d.scale + 13.3, gy / d.scale + 47.9) - d.patch) / 0.1);
  if (!(patch > 0)) return 0;
  const w = d.wall + s * (1 - d.wall), t = d.band * smooth01((e / d.band - (1 - w)) / w);
  return (1 - coast) * patch * (t - e);
}

/**
 * The finished land with its cliffs. `land` is the height (scaled units) landforms.js has built so far; `shares` the
 * per-land weights in CLIFF_LAND_ORDER; `base` the shaper's macro height; `coast` the sea-cliff fade (1 inland).
 * @param {number} gx @param {number} gy @param {number} land @param {Float64Array} shares @param {number} base
 * @param {number} [coast]
 * @returns {number}
 */
export function cliffShape(gx, gy, land, shares, base, coast = 1) {
  const e = land - KNEE;
  if (!(e > 0) || !(base > KNEE)) return land;
  const D = CLIFF_DIALS;
  // In a pass lane every wall widens into a ramp; the land on either side keeps its height.
  const ld = laneDistance(gx, gy, LANE.spacing);
  const sl = 1 - smooth01((ld - LANE.width * 0.25) / (LANE.width * 0.5)), st = 1 - smooth01((ld - LANE.soft * 0.25) / (LANE.soft * 0.5));
  let walls = 0;
  const m = shares[L.mountain], mw = shares[L.mountainWoods], wo = shares[L.woodlands], de = shares[L.desert] + shares[L.desert2];
  const ha = shares[L.haunted];
  if (m > 0) walls += m * (terraceDelta(gx, gy, e, D.mountain.terrace, st) + D.mean.mountain);
  if (mw > 0) walls += mw * (terraceDelta(gx, gy, e, D.mountainWoods.terrace, st) + escarpDelta(gx, gy, e, D.woodlands.escarp, sl) + D.mean.mountainWoods);
  if (wo > 0) walls += wo * (escarpDelta(gx, gy, e, D.woodlands.escarp, sl) + D.mean.woodlands);
  if (de > 0) walls += de * (canyonDelta(gx, gy, e, D.desert.canyon, sl) + D.mean.desert);
  // Sea cliffs only where the land is upland or rock: never on swamp, rainforest or subtropical shores.
  const high = m + mw + wo + de + ha + shares[L.ocean];
  if (coast < 1 && high > 0) walls += high * coastDelta(gx, gy, e, coast, sl);
  let out = land;
  out += walls;
  if (ha > 0) out += ha * (cragDelta(gx, gy, D.haunted.crag) + D.mean.haunted);
  return out + bowlsDelta(gx, gy, shares, e);
}

/**
 * The bowls (sinkholes, cirques, oases) whose centres lie in [gx0, gx1) x [gy0, gy1), whatever the land there: the
 * river bake samples the finished ground to see which hold a lake.
 * @returns {Array<{ kind: string, gx: number, gy: number, r: number, depth: number, pool: boolean }>}
 */
export function bowlsIn(gx0, gy0, gx1, gy1) {
  const out = [];
  for (const k of BOWL_KINDS) {
    const cell = k.dial.cell;
    for (let iy = Math.floor(gy0 / cell) - 1; iy <= Math.floor(gy1 / cell); iy++) for (let ix = Math.floor(gx0 / cell) - 1; ix <= Math.floor(gx1 / cell); ix++) {
      const b = bowlOf(k, ix, iy);
      if (!b || b.gx < gx0 || b.gx >= gx1 || b.gy < gy0 || b.gy >= gy1) continue;
      out.push({ kind: b.kind, gx: b.gx, gy: b.gy, r: b.r, depth: b.depth, pool: b.pool });
    }
  }
  return out;
}
