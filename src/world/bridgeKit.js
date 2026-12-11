// @ts-check
// WILD LANDS: the bridges and fords where roads and tracks cross the rivers (world/riverField.js Crossing records),
// built in code. The frame: metres, x along the road from the near bank (-span/2) to the far one, y up with the deck's
// top at 0, z across. Every kind's walk is level at the deck from bank to bank, and where a bank lies lower than the
// deck a ramp comes down to it at 12 degrees (never past 15, so it is walked as a road is).
//   bridge-stone  dressed-stone arches, one for every 12 m or less, on piers in the river, with parapets;
//   bridge-timber a trestle: a plank deck on stringers, on bents of posts every 6 m or less, with rails;
//   bridge-high   tall stone arches over a great river, the middle opening clearing MAST_CLEAR_M over the water so
//                 every hull sails under it (comeSailAwayHulls.js lists no mast heights: the tallest is taken as 13 m);
//   footbridge    the same high arches, two metres wide;
//   ford          stepping stones a stride apart, their tops just out of the water (the bed is raised there too).
// The colliders are the walk, the parapets and rails, and the piers and posts (the arches' curves stay drawn only, so
// nothing walkable leans). Placed per pixel by world/riverCrossings.js; the pictures are render/bridgeArt.js's.
// More: tools/codex/cards/wild-lands-crossings.md.

import { MeshBench, colliderOf, planarUv, prism } from './galleonMesh.js';
import { meshOf } from './decorMeshKit.js';
import { RAMP_SLOPE, MAX_RAMP_RUN, traceRamp } from './crossingPlan.js';

export { RAMP_SLOPE, MAX_RAMP_RUN, traceRamp };

/** The pictures' archive (render/bridgeArt.js): ashlar, paving, planks, beams, river stones. */
export const BRIDGE_ARCHIVE = 9310;
export const BRIDGE_TEX = Object.freeze({ ashlar: 0, paving: 1, plank: 2, beam: 3, stone: 4 });
/** Room a high bridge's middle opening leaves over the water (m): the tallest mast and a metre more. */
export const MAST_CLEAR_M = 14;
export const BRIDGE_KINDS = Object.freeze(['bridge-stone', 'bridge-timber', 'bridge-high', 'footbridge', 'ford']);

const ARCH_MAX = 12, BENT_MAX = 6, STRIDE = 0.85, TILE = [2, 2], TILE_ROAD = [6.4, 6.4];
const ROAD_DECK_SLOT = 99, ROAD_TILE_RECORD = 46;

/** @param {number} seed */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/**
 * Both benches at once: what is drawn, and (when `solid`) what is walked and bumped.
 * @param {MeshBench} b @param {MeshBench | null} c
 */
function boxer(b, c) {
  /** An axis-aligned block; `top` its upper face's picture, `rec` the rest's; `solid` false keeps it out of the colliders. */
  return (rec, lo, hi, { top = rec, topTile = TILE, solid = true, skip = /** @type {number[][]} */ ([]) } = {}) => {
    const [x0, y0, z0] = lo, [x1, y1, z1] = hi, P = (i, j, k) => [[x0, x1][i], [y0, y1][j], [z0, z1][k]];
    /** @type {Array<[number[], number[][]]>} */
    const sides = [
      [[1, 0, 0], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]], [[-1, 0, 0], [P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)]],
      [[0, 1, 0], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)]], [[0, -1, 0], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)]],
      [[0, 0, 1], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]], [[0, 0, -1], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)]],
    ];
    for (const [n, pts] of sides) {
      const uvs = pts.map((p) => planarUv(p, n, n[1] > 0 ? topTile : TILE));
      if (solid && c) c.poly(0, pts, uvs, n);
      if (skip.some((s) => s[0] === n[0] && s[1] === n[1] && s[2] === n[2])) continue;
      b.poly(n[1] > 0 ? top : rec, pts, uvs, n);
    }
  };
}

/**
 * A ramp from the end of the span (x = `x0`, at the deck) out and down to `bank`, `s` the way out (-1 or 1).
 * @param {MeshBench} b @param {MeshBench} c
 */
function ramp(b, c, s, x0, bank, hw, recTop, recSide, traced = null, topTile = TILE) {
  const run = traced ? traced.run : -bank / RAMP_SLOPE;
  const y1 = traced ? traced.y1 : bank;
  const x1 = x0 + s * run, foot = traced ? traced.foot : bank - 3;
  const put = (rec, pts, n, solid = true, tile = TILE) => {
    const uvs = pts.map((p) => planarUv(p, n, tile));
    b.poly(rec, pts, uvs, n);
    if (solid) c.poly(0, pts, uvs, n);
  };
  const up = [-s * RAMP_SLOPE, 1, 0], L = Math.hypot(up[0], 1);
  put(recTop, [[x0, 0, -hw], [x1, y1, -hw], [x1, y1, hw], [x0, 0, hw]], [up[0] / L, 1 / L, 0], true, topTile);
  for (const z of [-hw, hw]) put(recSide, [[x0, 0, z], [x1, y1, z], [x1, foot, z], [x0, foot, z]], [0, 0, Math.sign(z)]);
  put(recSide, [[x1, y1, -hw], [x1, y1, hw], [x1, foot, hw], [x1, foot, -hw]], [s, 0, 0]);
  put(recSide, [[x0, 0, -hw], [x0, 0, hw], [x0, foot, hw], [x0, foot, -hw]], [-s, 0, 0], false);
  put(recSide, [[x0, foot, -hw], [x1, foot, -hw], [x1, foot, hw], [x0, foot, hw]], [0, -1, 0]);
}

/**
 * Stone arches over `openings` ({x0, x1, ys: the lowest the springing may be}) under a deck slab `T` thick, the
 * crowns `ring` under it; the piers between them stand from `bed`.
 */
function arches(b, put, openings, hw, T, ring, bed) {
  const yc = -T - ring;
  for (const o of openings) {
    const h = (o.x1 - o.x0) / 2, xm = (o.x0 + o.x1) / 2, rise = Math.max(0, Math.min(h, yc - o.ys)), ys = yc - rise;
    /** @type {number[][]} */
    const arc = [];
    const N = 12;
    if (rise < 0.05) for (let k = 0; k <= N; k++) arc.push([o.x0 + (2 * h * k) / N, ys, 0, 1]);
    else {
      const R = (h * h + rise * rise) / (2 * rise), cy = yc - R, t0 = Math.asin(Math.min(1, h / R));
      for (let k = 0; k <= N; k++) { const t = -t0 + (2 * t0 * k) / N; arc.push([xm + R * Math.sin(t), cy + R * Math.cos(t), -Math.sin(t), -Math.cos(t)]); }
    }
    for (let k = 0; k < N; k++) {
      const [xa, ya, nxa, nya] = arc[k], [xb, yb, nxb, nyb] = arc[k + 1];
      const nx = (nxa + nxb) / 2, ny = (nya + nyb) / 2;
      // the soffit (facing into the opening) and the two faces from the arch up to the deck
      const soffit = [[xa, ya, -hw], [xb, yb, -hw], [xb, yb, hw], [xa, ya, hw]];
      b.poly(BRIDGE_TEX.ashlar, soffit, soffit.map((p) => [p[2] / TILE[0], p[0] / TILE[1]]), [nx, ny, 0]);
      const top = [[xa, -T, -hw], [xb, -T, -hw], [xb, -T, hw], [xa, -T, hw]];
      b.poly(BRIDGE_TEX.ashlar, top, top.map((p) => planarUv(p, [0, 1, 0], TILE)), [0, 1, 0]);
      for (const z of [-hw, hw]) {
        const face = [[xa, ya, z], [xb, yb, z], [xb, -T, z], [xa, -T, z]];
        b.poly(BRIDGE_TEX.ashlar, face, face.map((p) => planarUv(p, [0, 0, Math.sign(z)], TILE)), [0, 0, Math.sign(z)]);
      }
      if (k === 0) {
        const cap = [[xa, ya, -hw], [xa, ya, hw], [xa, -T, hw], [xa, -T, -hw]];
        b.poly(BRIDGE_TEX.ashlar, cap, cap.map((p) => planarUv(p, [-1, 0, 0], TILE)), [-1, 0, 0]);
      }
      if (k === N - 1) {
        const cap = [[xb, yb, hw], [xb, yb, -hw], [xb, -T, -hw], [xb, -T, hw]];
        b.poly(BRIDGE_TEX.ashlar, cap, cap.map((p) => planarUv(p, [1, 0, 0], TILE)), [1, 0, 0]);
      }
    }
  }
  // the piers between openings, and the abutments at the ends, from the bed to the deck
  for (let i = 0; i + 1 < openings.length; i++) put(BRIDGE_TEX.ashlar, [openings[i].x1, bed, -hw], [openings[i + 1].x0, -T, hw]);
}

/**
 * @param {string} kind  a Crossing's kind
 * @param {number} span  m, bank to bank
 * @param {number} width  m, the deck's width
 * @param {number} seed
 * @param {{ water: number, banks: [number, number], ramps?: [({ run: number, y1: number, foot: number } | null), ({ run: number, y1: number, foot: number } | null)] | null, roadArchive?: number | null }} at
 * @returns {{ mesh: any, colliders: { positions: Float32Array, indices: Uint32Array }, channel: number }}
 */
export function buildBridge(kind, span, width, seed, { water, banks, ramps = null, roadArchive = null }) {
  const b = new MeshBench(BRIDGE_ARCHIVE), c = new MeshBench(BRIDGE_ARCHIVE), put = boxer(b, c), rand = rng(seed);
  const half = span / 2, hw = width / 2;
  const useRoad = roadArchive != null && (kind === 'bridge-stone' || kind === 'bridge-high');
  const deckTop = useRoad ? ROAD_DECK_SLOT : BRIDGE_TEX.paving;
  const deckTile = useRoad ? TILE_ROAD : TILE;
  let channel = 0;
  if (kind === 'ford') {
    // stones a stride apart along the line, a little to either side of it, their tops 15 cm out of the water
    const n = Math.ceil(span / STRIDE);
    for (let i = 0; i <= n; i++) {
      const x = -half + (span * i) / n, z = (i % 2 ? 1 : -1) * (0.1 + 0.12 * rand()), r = 0.36 + 0.1 * rand();
      prism(b, BRIDGE_TEX.stone, [x, -1.2, z], [x, 0.15, z], r * 1.2, r, 7, { twist: rand() * 6.28 });
      const a = r * 0.85;
      c.poly(0, [[x - a, 0.15, z - a], [x + a, 0.15, z - a], [x + a, 0.15, z + a], [x - a, 0.15, z + a]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0]);
    }
  } else if (kind === 'bridge-timber') {
    const T = 0.3, post = 0.3, bed = water - 2.5, n = Math.max(1, Math.ceil(span / BENT_MAX));
    put(BRIDGE_TEX.beam, [-half, -T, -hw], [half, 0, hw], { top: BRIDGE_TEX.plank });
    for (const z of [-hw + 0.5, 0, hw - 0.5]) put(BRIDGE_TEX.beam, [-half, -T - 0.4, z - 0.15], [half, -T, z + 0.15], { solid: false });
    for (let i = 0; i <= n; i++) {
      const x = -half + (span * i) / n;
      put(BRIDGE_TEX.beam, [x - 0.2, -T - 0.7, -hw - 0.2], [x + 0.2, -T - 0.4, hw + 0.2], { solid: false });
      for (const z of [-hw + 0.2, hw - 0.2]) put(BRIDGE_TEX.beam, [x - post / 2, bed, z - post / 2], [x + post / 2, -T - 0.7, z + post / 2]);
      prism(b, BRIDGE_TEX.beam, [x, bed + 0.5, -hw + 0.2], [x, -T - 0.8, hw - 0.2], 0.08, 0.08, 4);
      prism(b, BRIDGE_TEX.beam, [x, bed + 0.5, hw - 0.2], [x, -T - 0.8, -hw + 0.2], 0.08, 0.08, 4);
    }
    // rails: posts every two metres and a top rail
    for (const z of [-hw + 0.08, hw - 0.08]) {
      for (let x = -half; x <= half + 1e-6; x += span / Math.max(1, Math.round(span / 2))) put(BRIDGE_TEX.beam, [x - 0.07, 0, z - 0.07], [x + 0.07, 1, z + 0.07]);
      put(BRIDGE_TEX.beam, [-half, 0.95, z - 0.06], [half, 1.08, z + 0.06]);
    }
  } else {
    const high = kind === 'bridge-high' || kind === 'footbridge', T = 0.5, ring = high ? 0.4 : 0.6, bed = water - 6;
    const pier = high ? 2.5 : 1.8, abut = 1.5, x0 = -half + abut, x1 = half - abut;
    /** @type {Array<{ x0: number, x1: number, ys: number }>} */
    const openings = [];
    const row = (from, to, ys) => {
      const n = Math.max(1, Math.ceil((to - from + pier) / (ARCH_MAX + pier))), o = (to - from - (n - 1) * pier) / n;
      for (let i = 0; i < n; i++) openings.push({ x0: from + i * (o + pier), x1: from + i * (o + pier) + o, ys });
    };
    if (high) {
      channel = Math.max(12, Math.min(24, span * 0.35));
      if (channel > x1 - x0) channel = x1 - x0;
      const side = (x1 - x0 - channel) / 2 - pier;
      if (side > 2) row(x0, x0 + side, water + 0.3);
      openings.push({ x0: -channel / 2, x1: channel / 2, ys: water + MAST_CLEAR_M });
      if (side > 2) row(x1 - side, x1, water + 0.3);
      else { openings[0].x0 = x0; openings[openings.length - 1].x1 = x1; channel = x1 - x0; }
    } else row(x0, x1, water + 0.3);
    arches(b, put, openings, hw, T, ring, bed);
    put(BRIDGE_TEX.ashlar, [-half, bed, -hw], [x0, -T, hw]);
    put(BRIDGE_TEX.ashlar, [x1, bed, -hw], [half, -T, hw]);
    put(BRIDGE_TEX.ashlar, [-half, -T, -hw], [half, 0, hw], { top: deckTop, topTile: deckTile });
    const pt = width <= 2.5 ? 0.25 : 0.4;
    for (const z of [-hw, hw - pt]) put(BRIDGE_TEX.ashlar, [-half, 0, z], [half, 1, z + pt]);
  }
  for (const [idx, s, bank] of /** @type {Array<[number, number, number]>} */ ([[0, -1, banks[0]], [1, 1, banks[1]]])) {
    if (kind === 'ford') continue;
    const traced = ramps ? ramps[idx] : null;
    if (ramps ? !traced : !(bank < -0.3)) continue;
    const timber = kind === 'bridge-timber';
    ramp(b, c, s, s * half, bank, hw, timber ? BRIDGE_TEX.plank : deckTop, timber ? BRIDGE_TEX.beam : BRIDGE_TEX.ashlar, traced, timber ? TILE : deckTile);
  }
  const mesh = meshOf(b, kind);
  if (useRoad) {
    for (const sm of mesh.subMeshes) {
      if (sm.textureRecord === ROAD_DECK_SLOT) {
        sm.textureArchive = roadArchive;
        sm.textureRecord = ROAD_TILE_RECORD;
      }
    }
  }
  const solid = colliderOf(c.finish());
  return { mesh, colliders: { positions: solid.positions, indices: solid.indices }, channel };
}
