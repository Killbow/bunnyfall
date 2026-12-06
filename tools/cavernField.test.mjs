// BUNNYFALL (2026-12-03, deep caverns): the cavern's rock field - open (negative) wherever the plan stands something,
// solid under its floors, rock beyond it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { cavernField, CAVERN_NOISE_M } from '../src/world/mine/cavernField.js';

const IDS = Array.from({ length: 10 }, (_, i) => (i * 104729 + 71) % 1000000);
const layouts = IDS.flatMap((id) => [1000, 1002].map((r) => cavernLayout(id, r)));
const fields = layouts.map((L) => cavernField(L));
const areasOf = (L) => L.sections.flatMap((s) => s.chambers);
const up = (p, dy) => [p[0], p[1] + dy, p[2]];

test('open where the plan stands things', () => {
  layouts.forEach((L, i) => {
    const f = fields[i];
    const open = (p, what) => { const v = f.sample(...p); assert.ok(v < -0.3, `${L.mineId}/${L.reset} ${what} at ${p.map((x) => x.toFixed(1))}: ${v}`); };
    for (const c of areasOf(L)) for (const h of c.holes) open(up(h.at, 1), 'hole');
    for (const h of L.halls) open(up(h.at, 1), 'landing');
    for (const t of L.tunnels) for (const p of t.pts) open(up(p, 1), 'tunnel');
    for (const c of areasOf(L)) for (const l of c.lobes) for (const p of l.ramp ?? []) open(up(p, 1), 'ramp');
    for (const r of L.rocks) open(up(r.at, 1), 'rock');
    const way = L.tunnels.find((t) => t.from === 'mouth').pts;
    open(up(way[1], 0.3 + 0.9), 'start');
  });
});

test('solid under the floors', () => {
  layouts.forEach((L, i) => {
    const f = fields[i];
    for (const c of areasOf(L)) for (const h of c.holes) assert.ok(f.sample(...up(h.at, -0.5)) > 0, 'under a hole');
    for (const t of L.tunnels) for (const p of t.pts) assert.ok(f.sample(...up(p, -0.5)) > 0, `under a tunnel ${p}`);
  });
});

test('rock outside the cave', () => {
  layouts.forEach((L, i) => {
    const f = fields[i], { min, max } = L.bounds;
    for (const p of [max.map((v) => v + 5), min.map((v) => v - 5), [min[0] - 20, 0, 0], [0, max[1] + 30, 0]]) assert.ok(f.sample(...p) > 0);
    const deepest = Math.min(...areasOf(L).map((c) => c.c[1]), ...L.tunnels.flatMap((t) => t.pts.map((p) => p[1])));
    for (let k = 0; k < 20; k++) assert.ok(f.sample(min[0] + (max[0] - min[0]) * k / 19, deepest - 6, min[2] + (max[2] - min[2]) * ((k * 7) % 19) / 19) > 0, 'below everything');
  });
});

test('a wall slot faces rock within a few metres', () => {
  layouts.forEach((L, i) => {
    const f = fields[i];
    for (const c of areasOf(L)) for (const w of c.walls) {
      const from = [w.at[0] + w.n[0], w.at[1], w.at[2] + w.n[2]];
      assert.ok(f.sample(...from) < 0, 'a metre in from the slot is open');
      let hit = false;
      for (let d = 0; d <= 1 + 4 + CAVERN_NOISE_M && !hit; d += 0.25) hit = f.sample(from[0] - w.n[0] * d, from[1], from[2] - w.n[2] * d) > 0;
      assert.ok(hit, `${L.mineId}/${L.reset} ${c.id} slot ${w.k}`);
    }
  });
});

test('deterministic', () => {
  const a = cavernField(layouts[0]), b = cavernField(cavernLayout(layouts[0].mineId, layouts[0].reset));
  const { min, max } = layouts[0].bounds;
  for (let k = 0; k < 1000; k++) {
    const p = [min[0] + (max[0] - min[0]) * ((k * 37) % 1000) / 1000, min[1] + (max[1] - min[1]) * ((k * 61) % 1000) / 1000, min[2] + (max[2] - min[2]) * ((k * 89) % 1000) / 1000];
    assert.equal(a.sample(...p), b.sample(...p));
  }
});

test('fast enough: a million samples in well under two seconds', () => {
  const f = fields[1], { min, max } = layouts[1].bounds;
  const t0 = performance.now();
  let acc = 0;
  for (let k = 0; k < 1_000_000; k++) acc += f.sample(min[0] + (max[0] - min[0]) * ((k * 37) % 997) / 997, min[1] + (max[1] - min[1]) * ((k * 61) % 991) / 991, min[2] + (max[2] - min[2]) * ((k * 89) % 983) / 983);
  const ms = performance.now() - t0;
  console.log(`# 1e6 samples: ${ms.toFixed(0)} ms (${acc.toFixed(0)})`);
  assert.ok(ms < 1500, `${ms}`);
});
