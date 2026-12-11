// @ts-check
// Pure crossing layout planning shared by terrainGen.js (worker or main thread) and riverCrossings.js (mesh build).
// Uses only IEEE-754 correctly rounded operations (+, -, *, /, Math.sqrt) so every JS engine agrees on extents.

import { riverAt } from './riverField.js';
import { surfaceHeightAt } from './terrainSurface.js';
import {
  HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE, TERRAIN_SIZE, sampleKernel,
} from './terrainSampler.js';

const SAMPLE = 6.4, UNIT = 1.25;
const WORLD_HEIGHT = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE;
const SPAN = HEIGHTMAP_DIMENSION - 1;

/** Exact decimal literals for tan(12 deg), tan(9 deg), and tan(70 deg) so engines never disagree on rounding. */
export const RAMP_SLOPE = 0.2125565616700221;
export const MAX_DECK_SLOPE = 0.15838444032453627;
const WALL_SLOPE = 2.7474774194546216;
export const MAX_RAMP_RUN = 120;

/** Deck widths (m) by kind: highway stone and high bridges match the 12.8 m (2-tile) road between parapets. */
export const CROSSING_WIDTH = Object.freeze({ 'bridge-stone': 13.6, 'bridge-timber': 6.4, 'bridge-high': 13.6, footbridge: 2.4, ford: 1.2 });

/**
 * Traces a 12-degree ramp outward from a span end until it meets terrain.
 * @param {(distM: number) => number} groundRel  ground height relative to deck (m) at distance `distM` past span end
 * @param {number} [maxRun]
 * @returns {{ run: number, y1: number, foot: number } | null}
 */
export function traceRamp(groundRel, maxRun = MAX_RAMP_RUN) {
  const g0 = groundRel(0.5);
  if (!(g0 < -0.3)) return null;
  let prevD = 0, prevR = 0, prevG = g0, minG = g0;
  for (let d = 0.5; d <= maxRun; d += 1) {
    const ry = -d * RAMP_SLOPE, gd = groundRel(d);
    if (gd < minG) minG = gd;
    if (ry <= gd + 0.15) {
      const denom = (prevR - prevG) - (ry - gd);
      const frac = denom > 1e-6 ? Math.max(0, Math.min(1, (prevR - prevG) / denom)) : 1;
      const run = Math.max(0.5, prevD + (d - prevD) * frac), y1 = -run * RAMP_SLOPE;
      return { run, y1, foot: Math.max(y1 - 30, Math.min(y1, minG) - 3) };
    }
    prevD = d; prevR = ry; prevG = gd;
  }
  const y1 = -maxRun * RAMP_SLOPE;
  return { run: maxRun, y1, foot: Math.max(y1 - 30, Math.min(y1, minG) - 3) };
}

/**
 * Finds the rim-to-rim valley span [xLo, xHi] (m relative to the crossing center) and deck slope (<= 9 deg)
 * where terrain rises to meet the bridge deck on both canyon rims.
 * @param {(along: number) => number} groundAt @param {number} halfSpan @param {number} [maxReach]
 */
export function findValleySpan(groundAt, halfSpan, maxReach = 220) {
  const findRim = (s) => {
    for (let d = Math.max(4, halfSpan); d <= maxReach; d += 1) {
      if (groundAt(s * d) >= -0.6) return { x: s * d, y: Math.min(0.6, Math.max(-0.6, groundAt(s * d))) };
    }
    return null;
  };
  const lo = findRim(-1), hi = findRim(1);
  if (lo && hi) {
    const xLo = lo.x - 2, xHi = hi.x + 2;
    const span = xHi - xLo;
    const rawDy = hi.y - lo.y;
    const maxDy = span * MAX_DECK_SLOPE;
    const dy = Math.max(-maxDy, Math.min(maxDy, rawDy));
    return { xLo, xHi, yLo: lo.y, yHi: lo.y + dy };
  }
  const findSlopedRim = (s, anchorX, anchorY) => {
    for (let d = Math.max(4, halfSpan); d <= maxReach; d += 1) {
      const x = s * d, g = groundAt(x), span = Math.abs(x - anchorX);
      if (g >= anchorY - span * MAX_DECK_SLOPE && g <= anchorY + span * MAX_DECK_SLOPE) {
        return { x, y: g };
      }
    }
    return null;
  };
  if (lo && !hi) {
    const hiS = findSlopedRim(1, lo.x, lo.y);
    if (hiS) return { xLo: lo.x - 2, xHi: hiS.x + 2, yLo: lo.y, yHi: hiS.y };
  } else if (hi && !lo) {
    const loS = findSlopedRim(-1, hi.x, hi.y);
    if (loS) return { xLo: loS.x - 2, xHi: hi.x + 2, yLo: loS.y, yHi: hi.y };
  }
  return null;
}

/**
 * The shortest straight deck over a gorge with no rim at the deck height, or null. Each end stands on ground within
 * `maxReach` m, and that ground goes on outward for 40 m with no step over 70 degrees. The deck is 12 degrees at most,
 * never under the ground, and `clear` m over the water. Heights are relative to the deck; each end stays at `floors`.
 * @param {(along: number) => number} groundAt @param {number} halfSpan @param {number} water
 * @param {[number, number]} [floors] @param {number} [maxReach] @param {number} [clear]
 */
export function findChordSpan(groundAt, halfSpan, water, floors = [-Infinity, -Infinity], maxReach = 260, clear = 4) {
  const STEP = 2, n = Math.floor(maxReach / STEP), g = new Float64Array(2 * n + 1);
  for (let i = -n; i <= n; i++) g[i + n] = groundAt(i * STEP);
  const i0 = Math.ceil(Math.max(4, halfSpan) / STEP);
  const wall = STEP * WALL_SLOPE, OUT = 20;
  const walkOut = (i, dir) => {
    for (let k = 0; k < OUT; k++) {
      const j = i + dir * k;
      if (j + dir < 0 || j + dir > 2 * n) return true;
      if (Math.abs(g[j + dir] - g[j]) > wall) return false;
    }
    return true;
  };
  const okLo = new Uint8Array(n + 1), okHi = new Uint8Array(n + 1);
  for (let a = i0; a <= n; a++) okLo[a] = g[n - a] >= floors[0] && walkOut(n - a, -1) ? 1 : 0;
  for (let b = i0; b <= n; b++) okHi[b] = g[n + b] >= floors[1] && walkOut(n + b, 1) ? 1 : 0;
  let best = null;
  for (let a = i0; a <= n; a++) {
    if (!okLo[a]) continue;
    const yA = g[n - a];
    for (let b = i0; b <= n; b++) {
      const len = (a + b) * STEP;
      if (best && len >= best.len) break;
      if (!okHi[b]) continue;
      const yB = g[n + b], k = (yB - yA) / len;
      if (Math.abs(k) > RAMP_SLOPE || yA + k * a * STEP < water + clear) continue;
      let ok = true;
      for (let i = -a + 1; i < b && ok; i++) if (yA + k * (i + a) * STEP < g[n + i] - 0.3) ok = false;
      if (ok) best = { len, xLo: -a * STEP, xHi: b * STEP, yLo: yA, yHi: yB };
    }
  }
  return best && { xLo: best.xLo, xHi: best.xHi, yLo: best.yLo, yHi: best.yHi };
}

/**
 * Ground height (m) for a crossing in pixel (px, py), reading past pixel edges via sampleKernel.
 * @param {number} px @param {number} py @param {Float32Array} samples
 * @param {any} [woods] @param {(() => any) | null} [landforms] @param {boolean} [kernelOnly]
 */
export function crossingGroundAt(px, py, samples, woods = null, landforms = null, kernelOnly = false) {
  const kernels = woods ? new Map() : null;
  let lf;
  const outside = (x, z) => {
    if (!kernels) return surfaceHeightAt(samples, Math.max(0, Math.min(TERRAIN_SIZE, x)), Math.max(0, Math.min(TERRAIN_SIZE, z)));
    const sx = x / SAMPLE, sy = z / SAMPLE;
    const dx = Math.floor(sx / SPAN), dy = -Math.floor(sy / SPAN);
    const npx = Math.max(0, Math.min(999, px + dx)), npy = Math.max(0, Math.min(499, py + dy));
    const key = npy * 1000 + npx;
    let k = kernels.get(key);
    if (!k) kernels.set(key, k = sampleKernel(woods, npx, npy, HEIGHTMAP_DIMENSION, true, lf === undefined ? (lf = landforms?.() ?? null) : lf));
    const lx = Math.max(0, Math.min(SPAN, sx - dx * SPAN));
    const ly = Math.max(0, Math.min(SPAN, sy + dy * SPAN));
    return k(lx, ly) * WORLD_HEIGHT;
  };
  if (kernelOnly && kernels) return outside;
  return (x, z) => (x >= 0 && x <= TERRAIN_SIZE && z >= 0 && z <= TERRAIN_SIZE ? surfaceHeightAt(samples, x, z) : outside(x, z));
}

/**
 * The ground a crossing is planned on: the land generator's own height (sampleKernel) on every pixel, before a pixel's
 * town blend, road smoothing and approach grading. Any pixel that plans a crossing gets the same plan; without `woods`
 * (tests) it reads `samples`.
 * @param {number} px @param {number} py @param {Float32Array} samples
 * @param {any} [woods] @param {(() => any) | null} [landforms]
 */
export function planGroundAt(px, py, samples, woods = null, landforms = null) {
  if (!woods) return crossingGroundAt(px, py, samples);
  return crossingGroundAt(px, py, samples, woods, landforms, true);
}

/**
 * Pure crossing span, ramp, and deck-height plan shared by road clearing, approach grading, and bridge mesh build.
 * @param {import('./riverField.js').Crossing} c @param {number} px @param {number} py
 * @param {(x: number, z: number) => number} groundAt
 */
export function planCrossing(c, px, py, groundAt) {
  const L = Math.sqrt(c.dirX * c.dirX + c.dirY * c.dirY) || 1, dx = c.dirX / L, dy = c.dirY / L;
  const x = (c.gx - px * 128) * SAMPLE, z = (c.gy - (500 - py) * 128) * SAMPLE, deck = c.deck * UNIT, span = c.span * SAMPLE;
  const w = riverAt(c.gx, c.gy), water = w ? w.surf * UNIT - deck : -3;
  const groundAtX = (along) => groundAt(x + dx * along, z + dy * along) - deck;
  const width = CROSSING_WIDTH[c.kind] ?? 4;
  const ramp = (s) => (c.kind === 'ford' ? null : traceRamp((d) => groundAtX(s * (span / 2 + d))));
  const ramps = /** @type {[{ run: number, y1: number, foot: number } | null, { run: number, y1: number, foot: number } | null]} */ ([ramp(-1), ramp(1)]);
  // High bridges and footbridges keep MAST_CLEAR_M over a great river channel; only deeper gorges take an arch.
  const isHigh = c.kind === 'bridge-high' || c.kind === 'footbridge';
  const clearM = isHigh ? 22 : 4;
  const deep = c.kind !== 'ford' && water < (isHigh ? -22 : -15);
  const clearsWater = (sp) => sp && sp.yLo + ((-sp.xLo) / Math.max(1e-4, sp.xHi - sp.xLo)) * (sp.yHi - sp.yLo) >= water + clearM;
  const rawValley = deep ? findValleySpan(groundAtX, span / 2, 210) : null;
  let valley = clearsWater(rawValley) ? rawValley : null;
  if (!valley && deep && !ramps.every((r) => !r || r.run < MAX_RAMP_RUN)) {
    const floors = /** @type {[number, number]} */ (ramps.map((r) => (!r ? -1 : r.run < MAX_RAMP_RUN ? r.y1 - 1 : -Infinity)));
    const chord = findChordSpan(groundAtX, span / 2, water, floors, 260, clearM);
    if (chord && Math.max(chord.yLo, chord.yHi) > -30) valley = chord;
  }
  const xLo = valley ? valley.xLo : -span / 2 - (ramps[0]?.run ?? 0);
  const xHi = valley ? valley.xHi : span / 2 + (ramps[1]?.run ?? 0);
  const yLo = valley ? valley.yLo : (ramps[0]?.y1 ?? 0);
  const yHi = valley ? valley.yHi : (ramps[1]?.y1 ?? 0);
  const deckAt = (along) => {
    if (valley) return deck + valley.yLo + ((along - valley.xLo) / Math.max(1e-4, valley.xHi - valley.xLo)) * (valley.yHi - valley.yLo);
    if (along < -span / 2 && ramps[0]) return deck + ramps[0].y1 * Math.min(1, (-span / 2 - along) / Math.max(1e-4, ramps[0].run));
    if (along > span / 2 && ramps[1]) return deck + ramps[1].y1 * Math.min(1, (along - span / 2) / Math.max(1e-4, ramps[1].run));
    return deck;
  };
  return { dx, dy, x, z, deck, span, water, isHigh, width, groundAtX, ramps, valley, xLo, xHi, yLo, yHi, deckAt };
}
