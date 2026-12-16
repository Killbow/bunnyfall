// BUNNYFALL (2026-12-03, deep caverns): the cavern's mesh - surface nets per chunk on one global grid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { cavernField } from '../src/world/mine/cavernField.js';
import { meshCavern, CAVERN_TRI_BUDGET } from '../src/world/mine/cavernMesh.js';
import { createRayGrid } from './cavernRay.mjs';
import { slowdown, scaled } from './lib/workClock.mjs';

const IDS = Array.from({ length: 6 }, (_, i) => (i * 15485863 + 101) % 1000000);
const layouts = IDS.flatMap((id) => [1000, 1002].map((r) => cavernLayout(id, r)));
const slowBefore = slowdown('wall');   // the yardstick, tools/lib/workClock.mjs
const built = layouts.map((L) => {
  const field = cavernField(L), t0 = performance.now();
  const chunks = meshCavern(field);
  return { L, field, chunks, ms: performance.now() - t0, rays: createRayGrid(chunks) };
});
const tris = (chunks) => chunks.reduce((n, c) => n + c.model.indices.length / 3, 0);
const up = (p, dy) => [p[0], p[1] + dy, p[2]];

test('every vertex lies on the rock\'s surface', () => {
  for (const { field, chunks } of built.slice(0, 4)) for (const { model } of chunks) {
    const p = model.positions;
    for (let i = 0; i < p.length; i += 3) { const v = field.sample(p[i], p[i + 1], p[i + 2]); assert.ok(Math.abs(v) <= 0.75, `${v}`); }
  }
});

test('chunks are seamless: together they are the one-chunk mesh', () => {
  const { field, chunks } = built[0];
  const key = (m, t) => { const i = t * 9, p = m.positions; return Array.from(p.slice(i, i + 9), (v) => v.toFixed(3)).join(','); };
  const all = (list) => list.flatMap(({ model }) => Array.from({ length: model.indices.length / 3 }, (_, t) => key(model, t))).sort();
  const whole = meshCavern(field, { chunk: 100000 });
  assert.equal(whole.length, 1);
  assert.deepEqual(all(chunks), all(whole));
});

test('skipping the deep blocks changes nothing', () => {
  for (const { field, chunks } of built.slice(0, 4)) {
    const full = meshCavern(field, { skip: false });
    assert.equal(full.length, chunks.length);
    full.forEach((c, k) => { assert.equal(c.key, chunks[k].key); assert.deepEqual(c.model.positions, chunks[k].model.positions); });
  }
});

test('standing room on every tunnel point, hole and the start', () => {
  for (const { L, rays } of built) {
    const stand = (p, what) => {
      const { d } = rays.down(up(p, 1), 3);
      assert.ok(Math.abs(d - 1) <= 0.35, `${L.mineId}/${L.reset} ${what} floor ${d}`);
      assert.ok(rays.up(up(p, 0.5)) >= 1.6, `${L.mineId}/${L.reset} ${what} headroom`);
    };
    for (const t of L.tunnels) for (const p of t.pts) stand(p, `tunnel ${t.from}->${t.to}`);
    for (const s of L.sections) for (const c of s.chambers) for (const h of c.holes) stand(h.at, 'hole');
    for (const h of L.halls) stand(h.at, 'landing');
    stand(L.tunnels.find((t) => t.from === 'mouth').pts[1], 'start');
  }
});

test('floor triangles under every hole, and all three records', () => {
  for (const { L, rays, chunks } of built) {
    for (const s of L.sections) for (const c of s.chambers) for (const h of c.holes) assert.equal(rays.down(up(h.at, 1), 3).rec, 1);
    const recs = new Set(chunks.flatMap(({ model }) => model.subMeshes.filter((m) => m.primitiveCount > 0).map((m) => m.textureRecord)));
    assert.deepEqual([...recs].sort(), [0, 1, 2]);
  }
});

test('within the triangle budget, and quick to mesh', () => {
  const counts = built.map((b) => tris(b.chunks)), times = built.map((b) => b.ms);
  console.log(`# triangles: max ${Math.max(...counts)}, mean ${Math.round(counts.reduce((a, b) => a + b, 0) / counts.length)}; mesh ms: max ${Math.max(...times).toFixed(0)}`);
  for (const n of counts) assert.ok(n <= CAVERN_TRI_BUDGET, `${n}`);
  const ceiling = scaled(4000, slowBefore, slowdown('wall'));
  for (const ms of times) assert.ok(ms < ceiling, `${ms.toFixed(0)} ms, ceiling ${ceiling.toFixed(0)}`);
});

// Surface nets folds a face now and then on a knife-thin crest, where both sides read nearly the same; those stay rare.
test('front faces look into open air (a fold in 5000 at most)', () => {
  for (const { field, chunks } of built) {
    let all = 0, folded = 0;
    for (const { model } of chunks) {
      const p = model.positions;
      for (let i = 0; i < p.length; i += 9) {
        const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n);
        if (l < 1e-6) continue;
        all++;
        const m = [(p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3];
        if (!(field.sample(m[0] + n[0] / l * 0.4, m[1] + n[1] / l * 0.4, m[2] + n[2] / l * 0.4) < field.sample(m[0] - n[0] / l * 0.4, m[1] - n[1] / l * 0.4, m[2] - n[2] / l * 0.4))) folded++;
      }
    }
    assert.ok(folded * 5000 <= all, `${folded} of ${all}`);
  }
});
