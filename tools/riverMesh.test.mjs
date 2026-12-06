// WILD LANDS: the river and lake water meshes (src/world/riverMesh.js): a ribbon sits on the reach's surface, its water
// reaches the reach's half width and a skirt runs on under the banks; a pixel with no water has no mesh; neighbouring
// pixels share the row on their seam exactly; a lake is a flat fan at its level; a mouth runs one row past its end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { indexRivers, setRiverSource, riversNearPixel } from '../src/world/riverField.js';
import { buildRiverMeshes, RIVER_SKIRT } from '../src/world/riverMesh.js';
import { SCALED_BEACH_ELEVATION } from '../src/world/terrainSampler.js';

const PX = 300, PY = 200, GX0 = PX * 128, GY0 = (500 - PY) * 128, Y = 1.25, S = 6.4;
const reach = (id, cls, pts, down = -1) => ({ id, cls, pts: Float32Array.from(pts.flat()), down });
const use = (reaches, lakes = []) => setRiverSource(indexRivers({ reaches, falls: [], lakes, crossings: [] }));
const meshAt = (px, py) => buildRiverMeshes(px, py, riversNearPixel(px, py));

test('a straight reach gives a ribbon on its surface, water to the half width and a skirt past it', () => {
  // 10 m of river (1.5625 samples) running east along gy = GY0 + 60, 6 samples wide, surface 100 units.
  use([reach(0, 1, [[GX0 + 60, GY0 + 60, 6, 98, 100], [GX0 + 61.5625, GY0 + 60, 6, 98, 100]])]);
  const m = meshAt(PX, PY);
  assert.ok(m, 'a mesh');
  const n = m.positions.length / 3;
  assert.equal(m.depth.length, n);
  assert.equal(m.flow.length, 2 * n);
  const offs = new Set();
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(m.positions[3 * i + 1] - 100 * Y) < 1e-4, `vertex ${i} at the surface`);
    offs.add(Math.round(Math.abs(m.positions[3 * i + 2] - 60 * S) * 1000) / 1000);
    assert.ok(m.flow[2 * i] > 0 && Math.abs(m.flow[2 * i + 1]) < 1e-6, 'flowing east');
  }
  const max = Math.max(...offs);
  assert.ok(Math.abs(max - (3 + RIVER_SKIRT) * S) < 1e-3, `skirt edge at ${max}`);
  assert.ok([...offs].some((o) => Math.abs(o - 3 * S) < 1e-3), 'a column at the water\'s edge');
  const across = [...offs].filter((o) => o <= 3 * S + 1e-3).length * 2 - 1;
  assert.ok(across >= 4 && across <= 12, `${across} water columns across`);
  for (let i = 0; i < m.indices.length; i++) assert.ok(m.indices[i] < n);
  assert.ok(m.indices.length % 3 === 0 && m.indices.length > 0);
});

test('a pixel with no water has no mesh', () => {
  use([reach(0, 1, [[GX0 + 60, GY0 + 60, 6, 98, 100], [GX0 + 70, GY0 + 60, 6, 98, 100]])]);
  assert.equal(meshAt(PX + 5, PY), null);
  setRiverSource(null);
  assert.equal(meshAt(PX, PY), null);
});

test('two pixels share the row on their seam exactly', () => {
  use([reach(0, 1, [[GX0 + 100, GY0 + 40, 8, 98, 104], [GX0 + 128, GY0 + 47, 8, 97, 103], [GX0 + 156, GY0 + 52, 8, 96, 102]])]);
  const a = meshAt(PX, PY), b = meshAt(PX + 1, PY);
  assert.ok(a && b);
  // the pixel east's local frame is one pixel (819.2) further east: the shared point reads x = 819.2 here, 0 there
  const rowsA = new Set(), rowsB = new Set();
  for (let i = 0; i < a.positions.length; i += 3) rowsA.add(`${(a.positions[i] - 819.2).toFixed(4)},${a.positions[i + 1].toFixed(4)},${a.positions[i + 2].toFixed(4)}`);
  for (let i = 0; i < b.positions.length; i += 3) rowsB.add(`${b.positions[i].toFixed(4)},${b.positions[i + 1].toFixed(4)},${b.positions[i + 2].toFixed(4)}`);
  const shared = [...rowsB].filter((k) => rowsA.has(k));
  assert.ok(shared.length >= 4, `${shared.length} vertices shared on the seam`);
});

test('a lake is a flat fan at its level', () => {
  const outline = [];
  for (let k = 0; k < 32; k++) outline.push(GX0 + 64 + 10 * Math.cos((k / 32) * 2 * Math.PI), GY0 + 64 + 10 * Math.sin((k / 32) * 2 * Math.PI));
  use([], [{ gx: GX0 + 64, gy: GY0 + 64, r: 10, level: 120, outline: Float32Array.from(outline) }]);
  const m = meshAt(PX, PY);
  assert.ok(m);
  for (let i = 1; i < m.positions.length; i += 3) assert.ok(Math.abs(m.positions[i] - 120 * Y) < 1e-4);
  for (let i = 0; i < m.flow.length; i++) assert.equal(m.flow[i], 0);
});

test('a mouth runs one row past its end at sea level', () => {
  const sea = SCALED_BEACH_ELEVATION;
  use([reach(0, 2, [[GX0 + 40, GY0 + 64, 10, sea - 4, sea + 2], [GX0 + 60, GY0 + 64, 10, sea - 4, sea]])]);
  const m = meshAt(PX, PY);
  let east = -Infinity;
  for (let i = 0; i < m.positions.length; i += 3) east = Math.max(east, m.positions[i]);
  assert.ok(east >= 61 * S - 1e-3, `reaches ${east / S} samples, past the end at 60`);
});
