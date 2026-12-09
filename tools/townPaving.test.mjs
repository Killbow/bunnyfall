// The town paving (src/world/city/townPaving.js, pavingArt.js): which tiles take setts, flags or packed earth by the
// town's rank, the pictures themselves made from a set, and the joins that keep them (deep waters' clipped copy, the
// tile edge hold, the snow twin's depth).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pavingPlan, keepTownPaving, PAVING_PLAN_LAW } from '../src/world/city/townPaving.js';
import { withTownPaving, withTownMeans, meanColour, pavingSide, TOWN_PAVING as P, GROUND_LAYERS, GROUND_RECORDS, PAVING_SOURCE } from '../src/world/city/pavingArt.js';
import { RANK } from '../src/world/city/towerLaw.js';
import { twoGroundRecords } from '../src/render/tileEdgeGlsl.js';
import { TWIN_LAYERS } from '../src/render/snowCoverGlsl.js';

// A made-up town 20 by 20 tiles of grass (2): an avenue three tiles wide along x (rows 2-4), a street two wide along y
// (columns 14-15), a square 5 by 5 (columns 3-7, rows 10-14) with a dirt edge (47) and a grass edge (55) beside it.
const W = 20, H = 20;
function town() {
  const g = new Int16Array(W * H).fill(2);
  for (let y = 2; y <= 4; y++) for (let x = 0; x < W; x++) g[y * W + x] = 46;
  for (let y = 0; y < H; y++) for (const x of [14, 15]) g[y * W + x] = 46;
  for (let y = 10; y <= 14; y++) for (let x = 3; x <= 7; x++) g[y * W + x] = 46;
  g[15 * W + 3] = 47; g[15 * W + 4] = 55;
  return g;
}
const turns = new Uint8Array(W * H).map((_, i) => i % 4);
const plan = (rank, g = town()) => pavingPlan({ width: W, height: H, rank, recordAt: (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : g[y * W + x]), turnAt: (x, y) => turns[y * W + x] });
const rec = (p, x, y) => (p.bytes[y * W + x] < 0 ? -1 : p.bytes[y * W + x] >> 2);
const turn = (p, x, y) => p.bytes[y * W + x] & 3;

test('a city lays setts in its streets, flags in its squares, and its edges anew in their own turn', () => {
  assert.equal(PAVING_PLAN_LAW.square, 4);
  const p = plan(RANK.capital);
  assert.equal(rec(p, 5, 12), P.flags, 'the square is flagged');
  assert.equal(rec(p, 10, 3), P.setts, 'the avenue, three wide, is a street');
  assert.equal(rec(p, 14, 8), P.setts, 'the narrow street too');
  assert.equal(rec(p, 1, 1), -1, 'grass keeps its own');
  assert.equal(rec(p, 3, 15), P.settsDirt); assert.equal(turn(p, 3, 15), turns[15 * W + 3]);
  assert.equal(rec(p, 4, 15), P.settsGrass); assert.equal(turn(p, 4, 15), turns[15 * W + 4]);
  // Courses across the street: the picture's u along z (turn 1 or 3) on a street along x, along x (0 or 2) on one along y.
  assert.equal(turn(p, 10, 3) & 1, 1, 'the avenue runs along x');
  assert.equal(turn(p, 14, 8) & 1, 0, 'the street runs along y');
  assert.ok(p.squares === 25 && p.edges === 2 && p.streets > 0, JSON.stringify(p));
});

test('a town flags its squares only; a village treads its paving to earth; the same plan every time', () => {
  const t = plan(RANK.town);
  assert.equal(rec(t, 5, 12), P.flags);
  assert.equal(rec(t, 10, 3), -1, 'a town keeps its streets');
  assert.equal(rec(t, 3, 15), -1, 'and their edges');
  for (const rank of [RANK.village, RANK.hamlet]) {
    const v = plan(rank);
    assert.equal(rec(v, 5, 12), P.earth); assert.equal(rec(v, 10, 3), P.earth);
    assert.equal(rec(v, 3, 15), P.earthDirt); assert.equal(rec(v, 4, 15), P.earthGrass);
  }
  assert.deepEqual(plan(RANK.capital).bytes, plan(RANK.capital).bytes);
});

// A set of 56 layers, 32 texels: paving grey, dirt brown, grass green; 47 and 55 half paving (x < 16), half the other.
const S = 32, solid = (c) => ({ width: S, height: S, colors: new Uint8Array(S * S * 4).map((_, i) => ((i & 3) === 3 ? 255 : c[i & 3] + ((i >> 2) % 7))) });
const GREY = [120, 120, 124], BROWN = [150, 100, 50], GREEN = [50, 110, 40];
function half(other, hole = false) {
  const l = solid(GREY);
  for (let y = 0; y < S; y++) for (let x = 16; x < S; x++) for (let k = 0; k < 3; k++) l.colors[(y * S + x) * 4 + k] = other[k];
  // A dark patch nearer the other colour in the paving's middle: a hole the mask must fill.
  if (hole) for (let y = 6; y < 12; y++) for (let x = 4; x < 10; x++) for (let k = 0; k < 3; k++) l.colors[(y * S + x) * 4 + k] = other[k];
  return l;
}
function set({ hole = false } = {}) {
  const L = Array.from({ length: GROUND_RECORDS }, () => solid([90, 90, 90]));
  L[46] = solid(GREY); L[1] = solid(BROWN); L[2] = solid(GREEN); L[47] = half(BROWN); L[55] = half(GREEN, hole);
  return L;
}
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

test('every set is 64 deep: Daggerfall\'s 56 as they were, then the towns\', as bright as the paving', () => {
  const L = set(), out = withTownPaving(L);
  assert.equal(out.length, GROUND_LAYERS); assert.equal(TWIN_LAYERS, GROUND_LAYERS);
  for (let r = 0; r < GROUND_RECORDS; r++) assert.equal(out[r], L[r], `record ${r} untouched`);
  for (const l of out) assert.ok(l.width === S && l.height === S && l.colors.length === S * S * 4);
  for (const r of [P.setts, P.flags]) assert.ok(Math.abs(lum(meanColour(out[r])) - lum(meanColour(L[46]))) < 1.5, `record ${r} as bright as 46`);
  // A short set keeps its records in their places.
  assert.equal(withTownPaving(L.slice(0, 50)).length, GROUND_LAYERS);
  assert.deepEqual(withTownMeans(Array.from({ length: GROUND_RECORDS }, (_, r) => r)).slice(GROUND_RECORDS), Object.values(PAVING_SOURCE));
});

test('an edge keeps the set\'s own dirt or grass texel for texel, and its paving side has no holes', () => {
  const L = set({ hole: true }), out = withTownPaving(L);
  for (const [r, src] of [[P.settsDirt, 47], [P.settsGrass, 55], [P.earthDirt, 47], [P.earthGrass, 55]]) {
    for (let y = 0; y < S; y++) for (let x = 20; x < S; x++) {
      const i = (y * S + x) * 4;
      assert.deepEqual([...out[r].colors.slice(i, i + 3)], [...L[src].colors.slice(i, i + 3)], `record ${r} at ${x},${y}`);
    }
  }
  const side = pavingSide(L[55], meanColour(L[46]), meanColour(L[2]));
  for (let y = 6; y < 12; y++) for (let x = 4; x < 10; x++) assert.equal(side[y * S + x], 1, `the hole at ${x},${y} is paving`);
  assert.equal(side[5 * S + 28], 0, 'the grass is grass');
});

test('deep waters\' clipped copy keeps the paving; the edges hold their tile, the pure pictures repeat', () => {
  const paved = new Uint8Array([(P.setts << 2) | 1, (P.settsGrass << 2) | 2, 0, (2 << 2) | 3]);
  const copy = new Uint8Array([(46 << 2) | 1, (55 << 2) | 2, 0xff, (2 << 2) | 3]);
  keepTownPaving(copy, paved);
  assert.deepEqual([...copy], [paved[0], paved[1], 0xff, paved[3]]);
  // A copy whose tile is no longer the paving's own (clipped to water) keeps the clip.
  const clipped = new Uint8Array([0, 0, 0, 0]);
  keepTownPaving(clipped, paved);
  assert.deepEqual([...clipped], [0, 0, 0, 0]);
  const two = new Set(twoGroundRecords());
  for (const r of [P.settsDirt, P.settsGrass, P.earthDirt, P.earthGrass]) assert.ok(two.has(r), `${r} holds two grounds`);
  for (const r of [P.setts, P.flags, P.earth]) assert.ok(!two.has(r), `${r} is one ground`);
});

test('snow lies on a town record as on the record it was laid over, turn for turn', async () => {
  const { SnowCoverage, SNOW_MASK_ARCHIVES, SNOW_MASK_BYTES } = await import('../src/weather/snowfall.js');
  const masks = SNOW_MASK_ARCHIVES.map((_, a) => new Uint8Array(SNOW_MASK_BYTES).map((_, i) => (i * 37 + a * 11 + (i >> 12) * 53) & 255));
  for (const [r, src] of [[46, 46], [47, 47], [55, 55]]) masks[0].fill(r === 46 ? 0 : 255, src * 4096, src * 4096 + (r === 46 ? 2048 : 0));
  const cov = new SnowCoverage(masks), archive = SNOW_MASK_ARCHIVES[0];
  for (const [rec, src] of Object.entries(PAVING_SOURCE)) {
    for (let t = 0; t < 4; t++) {
      const town = (Number(rec) << 2) | t, base = (src << 2) | t;
      for (const [u, v] of [[0.1, 0.2], [0.5, 0.5], [0.83, 0.37]]) {
        assert.equal(cov.sample(archive, town, u, v), cov.sample(archive, base, u, v), `record ${rec} turn ${t} samples as ${src}`);
        assert.equal(cov.roadDistance(archive, town, u, v), cov.roadDistance(archive, base, u, v));
      }
      assert.equal(cov.isFullySnowCovered(archive, town), cov.isFullySnowCovered(archive, base));
      assert.notEqual(cov.sample(archive, town, 0.5, 0.5), null, `record ${rec} has a mask`);
    }
  }
});
