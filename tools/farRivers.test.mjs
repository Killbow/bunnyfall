// WILD LANDS: rivers on the maps and on the horizon. The maps draw the river network's own lines (streams only at the
// close zoom) and paint its pixels for the classic travel map; the far ring carries rivers and great rivers as ribbons
// and lakes as fans at their surface height, and falls of 20 m or more as white sheets - never a stream.
import test from 'node:test';
import assert from 'node:assert/strict';
import { riverMapChains, riverPathMasks } from '../src/world/riverMap.js';
import { buildFarRivers } from '../src/render/farRivers.js';
import { indexRivers } from '../src/world/riverField.js';
import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE } from '../src/world/terrainSampler.js';
import { N, S, E, W } from '../src/world/pathData.js';

// pixel (300, 200): gx 38400..38528, gy 38400..38528
const px = 300, py = 200, gx0 = px * 128, gy0 = (500 - py) * 128;
const line = (cls, gy, w, surf, x0 = gx0 - 256, x1 = gx0 + 384, step = 8) => {
  const pts = [];
  for (let x = x0; x <= x1; x += step) pts.push(x, gy, w, surf - 2, surf);
  return Float32Array.from(pts);
};
const net = indexRivers({
  reaches: [
    { id: 0, cls: 0, down: -1, pts: line(0, gy0 + 20, 4, 40) },
    { id: 1, cls: 1, down: -1, pts: line(1, gy0 + 64, 14, 50) },
    { id: 2, cls: 2, down: -1, pts: line(2, gy0 + 100, 30, 60) },
  ],
  falls: [
    { reach: 2, at: 3, gx: gx0 + 40, gy: gy0 + 100, top: 80, foot: 60, width: 20, dirX: 1, dirY: 0 },   // 25 m
    { reach: 1, at: 3, gx: gx0 + 40, gy: gy0 + 64, top: 58, foot: 50, width: 10, dirX: 1, dirY: 0 },    // 10 m
  ],
  lakes: [],
  crossings: [],
});

test('the map: streams only at the close zoom, rivers and great rivers at every zoom, in map pixels', () => {
  for (const band of ['far', 'mid']) {
    const c = riverMapChains(net, band);
    assert.deepEqual(c.map((x) => x.cls).sort(), [1, 2], band);
  }
  const near = riverMapChains(net, 'near');
  assert.deepEqual(near.map((x) => x.cls).sort(), [0, 1, 2]);
  const great = near.find((c) => c.cls === 2);
  assert.ok(great.pts instanceof Float32Array && great.pts.length >= 4);
  // map x = gx / 128, map y = 501 - gy / 128 (rows run south)
  assert.ok(Math.abs(great.pts[0] - (gx0 - 256) / 128) < 1e-4);
  assert.ok(Math.abs(great.pts[1] - (501 - (gy0 + 100) / 128)) < 1e-4);
  assert.ok(riverMapChains(net, 'far').find((c) => c.cls === 2).pts.length <= great.pts.length, 'the far zoom is simpler');
});

test('the travel map: the network\'s pixels with their ways, rivers apart from streams', () => {
  const { rivers, streams } = riverPathMasks(net);
  const at = (a, x, y) => a[y * 1000 + x];
  assert.equal(at(rivers, px, py) & (E | W), E | W, 'a river runs east-west through its pixel');
  assert.equal(at(rivers, px, py) & (N | S), 0);
  assert.equal(at(streams, px, py) & (E | W), E | W);
  assert.equal(at(rivers, px, py - 3), 0);
  assert.equal(riverPathMasks(net), riverPathMasks(net), 'made once a network');
});

test('the far ring: no vertex for a stream, a great river at its surface, a tall fall but not a short one', () => {
  const m = buildFarRivers(net, px, py, 6);
  const side = 2 * 6 + 1;
  assert.equal(m.cellStart.length, (side - 1) * (side - 1) + 1);
  assert.equal(m.cellStart[m.cellStart.length - 1], m.indices.length);
  const ys = new Set();
  const zOf = (gy) => (gy / 128 - 500 + py) * TERRAIN_SIZE;
  let stream = 0, great = 0, fallTop = 0;
  for (let v = 0; v < m.positions.length / 3; v++) {
    const z = m.positions[3 * v + 2], y = m.positions[3 * v + 1];
    ys.add(y);
    if (Math.abs(z - zOf(gy0 + 20)) < 0.5 * 6.4) stream++;
    if (Math.abs(y - 60 * STREAMING_TERRAIN_SCALE) < 1e-3 && m.sea[v] === 255) great++;
    if (Math.abs(y - 80 * STREAMING_TERRAIN_SCALE) < 1e-3 && m.sea[v] === 0) fallTop++;
  }
  assert.equal(stream, 0, 'no vertex for a stream');
  assert.ok(great > 0, 'a vertex at the great river\'s surface');
  assert.ok(fallTop >= 2, 'the 25 m fall stands');
  assert.ok(![...ys].some((y) => Math.abs(y - 58 * STREAMING_TERRAIN_SCALE) < 1e-3), 'the 10 m fall does not');
  for (let t = 0; t < m.indices.length; t++) assert.ok(m.indices[t] < m.positions.length / 3);
  // x in the ring's frame: the pixel's centre at (px - baseX + 0.5) * TERRAIN_SIZE
  const xs = []; for (let v = 0; v < m.positions.length / 3; v++) xs.push(m.positions[3 * v]);
  assert.ok(Math.min(...xs) >= (-6 + 0.5) * TERRAIN_SIZE - 1e-3 && Math.max(...xs) <= (6 + 0.5) * TERRAIN_SIZE + 1e-3, 'inside the ring');
  assert.deepEqual(buildFarRivers(null, px, py, 6).indices.length, 0);
});
