// WILD LANDS: the river bake's pure steps (tools/riverTrace.mjs) on synthetic ground: drainage finds the valley, the
// trace follows it downstream, surfaces never rise and fall at a step, a mouth meets the sea, crossings keep their
// spacing and a pooled bowl becomes a flat lake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drainage, boundedDrainage, traceNetwork, settleSurfaces, crossingsOf, dedupeCrossings, lakesOf, RAPID_SLOPE } from './riverTrace.mjs';

// A plane tilted down to the south (y = 0 is the outlet edge) with a V valley along x = 32.
const W = 64, H = 64;
const valley = () => { const h = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = 10 + y * 0.5 + Math.abs(x - 32) * 0.8; return h; };
const outlet = (i) => Math.floor(i / W) === 0;

test('drainage: the valley gathers the most water and drains to the low edge', () => {
  const d = drainage(valley(), W, H, outlet);
  let best = 0;
  for (let i = 0; i < W * H; i++) if (d.area[i] > d.area[best]) best = i;
  assert.equal(best % W, 32);
  assert.equal(Math.floor(best / W), 0);
  assert.equal(d.rec[1 * W + 32], 0 * W + 32, 'the valley cell above the edge drains straight down');
});

test('trace: one reach down the valley, in order, its class rising with its water', () => {
  const d = drainage(valley(), W, H, outlet);
  const at = (i) => [(i % W) * 4, Math.floor(i / W) * 4];
  const reaches = traceNetwork(d, W, H, at, { stream: 40, river: 300, great: 5000 });
  const trunk = reaches.filter((r) => r.pts.length / 5 > 10);
  assert.equal(trunk.length >= 1, true);
  const r = trunk.find((q) => Math.abs(q.pts[0] - 128) < 1e-6) ?? trunk[0];
  const n = r.pts.length / 5;
  for (let k = 1; k < n; k++) assert.ok(r.pts[5 * k + 1] <= r.pts[5 * (k - 1) + 1], 'runs south, downstream');
  const classes = reaches.map((q) => q.cls);
  assert.ok(classes.includes(0) && classes.includes(1), `classes ${classes}`);
  for (const q of reaches) for (let k = 0; k < q.pts.length; k += 5) assert.ok(q.pts[k + 2] > 0, 'a width');
});

test('surfaces: never rising, under the banks, a fall at a 10 m step', () => {
  // A reach running east over ground that steps down 8 units (10 m) at x = 100.
  const pts = [];
  for (let x = 0; x <= 200; x += 2) pts.push(x, 50, 3, 0, 0);
  const ground = (gx, gy) => 100 - gx * 0.01 - (gx >= 100 ? 8 : 0) + Math.abs(gy - 50) * 0.2;
  const { reaches, falls } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, ground, 20, false);
  assert.equal(falls.length, 1);
  assert.ok(Math.abs(falls[0].top - falls[0].foot - 8) < 1.5, `drop ${falls[0].top - falls[0].foot}`);
  assert.equal(reaches.length, 2);
  for (const r of reaches) for (let k = 0; k < r.pts.length; k += 5) {
    if (k) assert.ok(r.pts[k + 4] <= r.pts[k - 1], 'never rises');
    const half = r.pts[k + 2] / 2;
    assert.ok(r.pts[k + 4] <= Math.min(ground(r.pts[k], 50 - half), ground(r.pts[k], 50 + half)), 'under the banks');
    assert.ok(r.pts[k + 3] < r.pts[k + 4], 'bed under the surface');
  }
});

test('mouth: a reach that ends at the sea ends at sea level, wider', () => {
  const pts = [];
  for (let x = 0; x <= 600; x += 4) pts.push(x, 0, 10, 0, 0);
  const { reaches } = settleSurfaces({ id: 0, cls: 2, pts: Float32Array.from(pts), down: -1 }, (gx) => 60 - gx * 0.05, 18, true);
  const last = reaches[reaches.length - 1].pts;
  assert.equal(last[last.length - 1], 18);
  assert.ok(last[last.length - 3] > 15, 'widened');
});

test('crossings: a bridge where a road crosses, and no gap longer than the spacing', () => {
  const pts = [];
  for (let x = 0; x <= 1000; x += 5) pts.push(x, 0, 4, 90, 92);
  const reaches = [{ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }];
  const road = Float32Array.from([300, -50, 300, 50]);
  const cs = crossingsOf(reaches, [road], [], 2500 / 6.4, () => 95);
  const bridge = cs.find((c) => c.kind === 'bridge-stone');
  assert.ok(bridge && Math.abs(bridge.gx - 300) < 1e-3 && Math.abs(bridge.gy) < 1e-3);
  const along = cs.map((c) => c.gx).concat([0, 1000]).sort((a, b) => a - b);
  for (let i = 1; i < along.length; i++) assert.ok(along[i] - along[i - 1] <= 2500 / 6.4 + 1e-3, `gap ${along[i] - along[i - 1]}`);
  assert.ok(cs.some((c) => c.kind === 'ford'), 'a ford fills a gap on a river');
});

test('lakes: a pooled bowl 5 m deep holds a flat lake 1 m under its rim', () => {
  const ground = (gx, gy) => { const d = Math.hypot(gx - 100, gy - 100); return d < 10 ? 50 - 4 * (1 - d / 10) : 50 + (d - 10) * 0.1; };
  const lakes = lakesOf([{ kind: 'sinkhole', gx: 100, gy: 100, r: 10, depth: 4, pool: true }, { kind: 'sinkhole', gx: 300, gy: 300, r: 10, depth: 4, pool: false }], ground);
  assert.equal(lakes.length, 1);
  const rim = 50 + 2 * 0.1;
  assert.ok(Math.abs(lakes[0].level - (Math.min(rim, 50) - 0.8)) < 0.3, `level ${lakes[0].level}`);
  for (let k = 0; k < lakes[0].outline.length; k += 2) assert.ok(Math.abs(ground(lakes[0].outline[k], lakes[0].outline[k + 1]) - lakes[0].level) < 0.5);
});

test('trace: a forced class makes a river where too little water gathers', () => {
  const d = drainage(valley(), W, H, outlet);
  const floor = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) floor[y * W + 32] = 1;
  const reaches = traceNetwork(d, W, H, (i) => [(i % W) * 4, Math.floor(i / W) * 4], { stream: 1e6, river: 2e6, great: 3e6 }, floor);
  assert.ok(reaches.length >= 1 && reaches.every((r) => r.cls === 1));
});

test('surfaces: a reach below a join starts no higher than the water that joins it', () => {
  const pts = [];
  for (let x = 0; x <= 50; x += 2) pts.push(x, 0, 3, 0, 0);
  const { reaches } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, () => 100, 20, false, 90);
  assert.ok(reaches[0].pts[4] <= 90);
});

test('surfaces: a 5 m step is a rapid, not a fall, and no rapid is steeper than RAPID_SLOPE', () => {
  const pts = [];
  for (let x = 0; x <= 200; x += 2) pts.push(x, 50, 3, 0, 0);
  const ground = (gx, gy) => 100 - (gx >= 100 ? 4 : 0) + Math.abs(gy - 50) * 0.2;
  const { reaches, falls } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, ground, 20, false);
  assert.equal(falls.length, 0);
  const p = reaches[0].pts;
  for (let k = 5; k < p.length; k += 5) assert.ok(p[k - 1] - p[k + 4] <= RAPID_SLOPE * 2 + 1e-4, `step ${p[k - 1] - p[k + 4]} at ${p[k]}`);
});

test('mouth: ground below the sea near the end never makes the water rise to meet it', () => {
  const pts = [];
  for (let x = 0; x <= 600; x += 4) pts.push(x, 0, 10, 0, 0);
  const { reaches } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, (gx) => 40 - gx * 0.1, 18, true);
  for (const r of reaches) for (let k = 9; k < r.pts.length; k += 5) assert.ok(r.pts[k] <= r.pts[k - 5] + 1e-5, `rises at ${r.pts[k - 4]}`);
  const last = reaches[reaches.length - 1].pts;
  assert.equal(last[last.length - 1], 18);
});

test('a bowl that holds water on fewer than half its sides holds no lake', () => {
  // a hollow 10 deep, walled just past its middle to the north and the east: water reaches out only south-west
  const ground = (gx, gy) => (gx > 100.3 || gy > 100.3 ? 70 : 50 - 10 * Math.max(0, 1 - Math.hypot(gx - 100, gy - 100) / 10));
  assert.equal(lakesOf([{ kind: 'sinkhole', gx: 100, gy: 100, r: 10, depth: 10, pool: true }], ground).length, 0);
});

test('lakes: each shore point stands clear over the water, even read back from a float32 outline on a steep wall', () => {
  // a bowl with a wall of 40 units a sample at its edge, at coordinates where float32 rounds
  const cx = 92189.21, cy = 55008.84, wall = (d) => (d < 20 ? 30 : Math.min(61, 30 + (d - 20) * 40.268));   // meets the level just at a 0.25 step
  const ground = (gx, gy) => wall(Math.hypot(gx - cx, gy - cy));
  const [l] = lakesOf([{ kind: 'cirque', gx: cx, gy: cy, r: 25, depth: 40, pool: true }], ground);
  assert.ok(l, 'a lake');
  for (let k = 0; k < l.outline.length; k += 2) {
    const g = ground(l.outline[k], l.outline[k + 1]);
    if (Math.hypot(l.outline[k] - l.gx, l.outline[k + 1] - l.gy) < l.r * 1.2 - 0.3) assert.ok(g >= l.level + 0.05, `shore ${g} over level ${l.level}`);
  }
});

test('boundedDrainage caps deep closed hollows at an interior sink unless protected', () => {
  const w = 16, h = 16, grid = new Float32Array(w * h).fill(200);
  for (let y = 4; y <= 11; y++) for (let x = 4; x <= 11; x++) grid[y * w + x] = 80 + Math.hypot(x - 8, y - 8) * 10;
  const out = (i) => i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1;
  const d = boundedDrainage(grid, w, h, out, 40);
  const sinkIdx = 8 * w + 8;
  assert.equal(d.sinks[sinkIdx], 1, 'deepest cell becomes an interior sink');
  assert.equal(d.rec[sinkIdx], -1, 'sink drains nowhere');
  assert.ok(d.h[sinkIdx] - grid[sinkIdx] < 1, 'hollow is not filled 120 units over the rim');
  const keep = new Uint8Array(w * h);
  keep[sinkIdx] = 1;
  const dKeep = boundedDrainage(grid, w, h, out, 40, keep);
  assert.equal(dKeep.sinks[sinkIdx], 0, 'protected corridor is not sunk');
});

test('surfaces: consecutive steep drops merge into one waterfall with no 1-point reaches', () => {
  const pts = [];
  for (let x = 0; x <= 40; x += 2) pts.push(x, 0, 3, 0, 0);
  const ground = (gx) => (gx < 10 ? 200 : gx < 12 ? 170 : gx < 14 ? 140 : gx < 16 ? 110 : 90);
  const { reaches, falls } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, ground, 20, false);
  assert.equal(falls.length, 1, 'consecutive cliff drops merge into one fall');
  assert.ok(falls[0].top - falls[0].foot > 100, `merged fall height ${falls[0].top - falls[0].foot}`);
  for (const r of reaches) assert.ok(r.pts.length >= 10, `no 1-point reach: len=${r.pts.length}`);
});

test('mouth: a high coastal cliff drops as a waterfall instead of carving 1.5 km inland', () => {
  const pts = [];
  for (let x = 0; x <= 400; x += 4) pts.push(x, 0, 6, 0, 0);
  const ground = (gx) => (gx < 396 ? 200 : 18);
  const { reaches, falls } = settleSurfaces({ id: 0, cls: 1, pts: Float32Array.from(pts), down: -1 }, ground, 18, true);
  assert.equal(falls.length, 1, 'coastal cliff becomes a waterfall');
  assert.ok(reaches[0].pts[reaches[0].pts.length - 1] > 190, 'clifftop water stays near 200');
  assert.ok(reaches[0].pts[reaches[0].pts.length - 3] < 7, 'clifftop width is not doubled');
});

test('crossings: high bridge respects gorge banks, gorge tracks get timber bridges, and dedupe drops stacked duplicates', () => {
  const pts = Float32Array.from([0, 0, 6, 40, 44, 100, 0, 6, 40, 44]);
  const road = Float32Array.from([50, -30, 50, 30]);
  const high = crossingsOf([{ id: 0, cls: 2, pts, down: -1 }], [road], [], 500, () => 80);
  assert.ok(high[0].deck >= 80, `high bridge deck ${high[0].deck} clears gorge bank 80`);
  const gorgeTrack = crossingsOf([{ id: 0, cls: 0, pts, down: -1 }], [], [road], 500, () => 60);
  assert.equal(gorgeTrack[0].kind, 'bridge-timber', 'gorge track upgraded from ford to bridge-timber');
  const deduped = dedupeCrossings([
    { gx: 50, gy: 0, dirX: 0, dirY: 1, kind: 'ford', span: 10, deck: 44 },
    { gx: 53, gy: 2, dirX: 0, dirY: 1, kind: 'bridge-stone', span: 12, deck: 50 },
    { gx: 80, gy: 0, dirX: 0, dirY: 1, kind: 'bridge-timber', span: 12, deck: 50 },
  ], 12);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].kind, 'bridge-stone');
});
