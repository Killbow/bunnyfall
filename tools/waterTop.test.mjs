// WILD LANDS: the one water query (src/world/waterTop.js): a point over a river answers its surface and flow in world
// units, a lake its level, the sea where the host's sea test says water, and dry land null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { indexRivers, setRiverSource } from '../src/world/riverField.js';
import { waterTopAt, setSeaQuery, groundOfWorld } from '../src/world/waterTop.js';

const PX = 300, PY = 200, GX0 = PX * 128, GY0 = (500 - PY) * 128;
// native world coordinates of a ground point: 256 a sample, the pixel's south edge at (499 - py) * 32768
const world = (gx, gy) => [gx * 256, (gy - 128) * 256];
const reach = (pts) => ({ id: 0, cls: 1, pts: Float32Array.from(pts.flat()), down: -1 });

test('ground and world agree', () => {
  const [wx, wz] = world(GX0 + 10, GY0 + 20);
  const g = groundOfWorld(wx, wz);
  assert.equal(g.gx, GX0 + 10); assert.equal(g.gy, GY0 + 20);
  assert.equal(Math.trunc(wx / 32768), PX);
  assert.equal(499 - Math.trunc(wz / 32768), PY);
});

test('a river answers its surface and flow', () => {
  setRiverSource(indexRivers({ reaches: [reach([[GX0 + 10, GY0 + 60, 8, 98, 102], [GX0 + 90, GY0 + 60, 8, 96, 100]])], falls: [], lakes: [], crossings: [] }));
  setSeaQuery(null);
  const w = waterTopAt(...world(GX0 + 50, GY0 + 61));
  assert.ok(w);
  assert.equal(w.kind, 'river');
  assert.ok(Math.abs(w.y - 101 * 1.25) < 1e-3, `y ${w.y}`);
  assert.ok(w.flowX > 0 && Math.abs(w.flowZ) < 1e-6);
  assert.ok(w.depth > 0);
});

test('the sea answers where the host says water; dry land answers null', () => {
  setRiverSource(null);
  setSeaQuery((wx, wz) => (wx < 1000 ? 42.5 : null));
  assert.deepEqual(waterTopAt(500, 0), { y: 42.5, depth: Infinity, flowX: 0, flowZ: 0, kind: 'sea' });
  assert.equal(waterTopAt(5000, 0), null);
  setSeaQuery(null);
  assert.equal(waterTopAt(500, 0), null);
});
