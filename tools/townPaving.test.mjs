// The town paving (src/world/city/townPaving.js, pavingArt.js): which tiles take setts, flags or packed earth by the
// town's rank, the pictures themselves made from a set, and the joins that keep them (deep waters' clipped copy, the
// tile edge hold, the snow twin's depth).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pavingPlan, keepTownPaving, PAVING_PLAN_LAW } from '../src/world/city/townPaving.js';
import { withTownPaving, withTownMeans, withTownMasks, meanColour, pavingSide, straightSide, TOWN_PAVING as P, GROUND_LAYERS, GROUND_RECORDS, PAVING_SOURCE } from '../src/world/city/pavingArt.js';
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

// A set of 56 layers, 32 texels: paving grey, dirt brown, grass green; 47 and 55 paving above a jagged diagonal (as
// Daggerfall draws them: x - y beyond a staircase two texels deep), the other below.
const S = 32, solid = (c) => ({ width: S, height: S, colors: new Uint8Array(S * S * 4).map((_, i) => ((i & 3) === 3 ? 255 : c[i & 3] + ((i >> 2) % 7))) });
const GREY = [120, 120, 124], BROWN = [150, 100, 50], GREEN = [50, 110, 40];
const jag = (y) => [0, 2, 1, -2, -1, 2][y % 6];
const drawnPaving = (x, y) => x - y + jag(y) >= 0;
function half(other, hole = false) {
  const l = solid(GREY);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!drawnPaving(x, y)) for (let k = 0; k < 3; k++) l.colors[(y * S + x) * 4 + k] = other[k];
  // A dark patch nearer the other colour in the paving's middle: a hole the mask must fill.
  if (hole) for (let y = 3; y < 9; y++) for (let x = 20; x < 26; x++) for (let k = 0; k < 3; k++) l.colors[(y * S + x) * 4 + k] = other[k];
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

test('a village edge keeps its dirt or grass texel for texel; a city edge is straight, corner to corner', () => {
  const L = set({ hole: true }), out = withTownPaving(L), paving = meanColour(L[46]);
  for (const [r, src, pure] of [[P.settsDirt, 47, 1], [P.settsGrass, 55, 2], [P.earthDirt, 47, 1], [P.earthGrass, 55, 2]]) {
    const drawn = pavingSide(L[src], paving, meanColour(L[pure])), city = r === P.settsDirt || r === P.settsGrass;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, got = [...out[r].colors.slice(i, i + 3)];
      // The city's border is the diagonal through the texels' middles, x - y = 0, the paving above it.
      const ground = city ? x - y < 0 : !drawn[y * S + x];
      if (!ground) { if (city) assert.notDeepEqual(got, [...L[pure].colors.slice(i, i + 3)], `record ${r} at ${x},${y} is paved`); continue; }
      const want = drawn[y * S + x] ? L[pure] : L[src];   // given up by the paving: the set's own plain dirt or grass
      assert.deepEqual(got, [...want.colors.slice(i, i + 3)], `record ${r} at ${x},${y}`);
    }
  }
  const side = pavingSide(L[55], paving, meanColour(L[2]));
  for (let y = 3; y < 9; y++) for (let x = 20; x < 26; x++) assert.equal(side[y * S + x], 1, `the hole at ${x},${y} is paving`);
  assert.equal(side[28 * S + 5], 0, 'the grass is grass');
});

test('a drawn border straightens to its own diagonal and side, whichever way the picture lies', () => {
  const cases = [
    [(x, y) => x - y + jag(y) >= 0, (x, y) => x - y >= 0],                    // paving above x = y
    [(x, y) => y - x + jag(x) >= 0, (x, y) => y - x >= 0],                    // below it
    [(x, y) => x + y + 1 - S + jag(y) >= 0, (x, y) => x + y + 1 - S >= 0],    // beyond x + y = S - 1
    [(x, y) => S - 1 - x - y + jag(x) >= 0, (x, y) => S - 1 - x - y >= 0],    // before it
  ];
  for (const [k, [drawn, want]] of cases.entries()) {
    const m = new Uint8Array(S * S).map((_, i) => (drawn(i % S, Math.floor(i / S)) ? 1 : 0)), got = straightSide(m, S, S);
    for (let i = 0; i < S * S; i++) assert.equal(got[i], want(i % S, Math.floor(i / S)) ? 1 : 0, `case ${k} at ${i % S},${Math.floor(i / S)}`);
  }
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

test('snow lies on a town record as on the record it was laid over; on a city edge, by its straight border', async () => {
  const { SnowCoverage, SNOW_MASK_ARCHIVES, SNOW_MASK_BYTES } = await import('../src/weather/snowfall.js');
  // Masks as the snow's assets are: 255 snow, 0 bare. The paving bare, dirt and grass snowed, 47 and 55 drawn about
  // x = y two texels jagged (as Daggerfall's are), the rest noise.
  const M = 64, n = M * M, masks = SNOW_MASK_ARCHIVES.map((_, a) => new Uint8Array(SNOW_MASK_BYTES).map((_, i) => (i * 37 + a * 11 + (i >> 12) * 53) & 255));
  for (const m of masks) {
    m.fill(0, 46 * n, 47 * n); m.fill(255, 1 * n, 3 * n);
    for (const r of [47, 55]) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) m[r * n + y * M + x] = x - y + jag(y) >= 0 ? 0 : 255;
  }
  const grown = withTownMasks(masks[0], GROUND_RECORDS, M);
  assert.equal(grown.length, GROUND_LAYERS * n);
  assert.deepEqual(grown.subarray(0, GROUND_RECORDS * n), masks[0].subarray(0, GROUND_RECORDS * n), 'Daggerfall\'s own as they were');
  for (const [rec, src] of Object.entries(PAVING_SOURCE)) {
    const got = grown.subarray(Number(rec) * n, (Number(rec) + 1) * n);
    if (Number(rec) === P.settsDirt || Number(rec) === P.settsGrass) {
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) assert.equal(got[y * M + x], x - y >= 0 ? 0 : 255, `record ${rec} at ${x},${y}: bare on the paving's half only`);
    } else assert.deepEqual(got, masks[0].subarray(src * n, (src + 1) * n), `record ${rec} wears ${src}'s mask`);
  }
  const cov = new SnowCoverage(masks), archive = SNOW_MASK_ARCHIVES[0];
  for (const [rec, src] of Object.entries(PAVING_SOURCE)) {
    for (let t = 0; t < 4; t++) {
      const town = (Number(rec) << 2) | t, base = (src << 2) | t, edge = Number(rec) === P.settsDirt || Number(rec) === P.settsGrass;
      for (const [u, v] of [[0.1, 0.2], [0.5, 0.5], [0.83, 0.37]]) {
        if (!edge) assert.equal(cov.sample(archive, town, u, v), cov.sample(archive, base, u, v), `record ${rec} turn ${t} samples as ${src}`);
        assert.equal(cov.roadDistance(archive, town, u, v), cov.roadDistance(archive, base, u, v));
      }
      assert.equal(cov.isFullySnowCovered(archive, town), cov.isFullySnowCovered(archive, base));
      assert.notEqual(cov.sample(archive, town, 0.5, 0.5), null, `record ${rec} has a mask`);
    }
  }
});
