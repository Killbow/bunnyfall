// BUNNYFALL (2026-12-03, cavern shapes): the hall kit and the hall kinds (docs/superpowers/specs/
// 2026-12-03-cavern-shapes-design.md) - every chamber carries its open rooms, ramps, shafts and rock pieces, its floors
// and climb lines, and the whole plan keeps the route, drop, rest and vein rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout, CAVERN_JUMP_M } from '../src/net/mine/cavernLayout.js';
import { routeWalkable, dropsFair, climbsRested, veinsKept } from './lib/cavernPlanChecks.mjs';

const IDS = Array.from({ length: 60 }, (_, i) => (i * 104729 + 7) % 1000000);
const layouts = IDS.map((id) => cavernLayout(id, 1000));
const chambers = layouts.flatMap((L) => L.sections.flatMap((s) => s.chambers));
const fin = (/** @type {number[]} */ p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const near = (a, b, d = 0.3) => Math.abs(a - b) <= d;

test('every chamber carries the kit', () => {
  for (const ch of chambers) {
    assert.ok(['bubble', 'chimney', 'ravine', 'terrace', 'sinkhole'].includes(ch.shape), ch.shape);
    assert.ok(ch.rooms.length >= 1 && ch.rooms.every((r) => fin(r.c) && r.rx > 0 && r.rz > 0 && r.h > 0 && r.wallH >= 0 && r.wallH <= r.h));
    assert.ok(ch.ramps.every((r) => r.length >= 2 && r.every(fin)));
    assert.ok(ch.shafts.every((s) => fin(s.a) && fin(s.b) && s.r > 0 && s.b[1] > s.a[1]));
    assert.ok(ch.slabs.every((s) => fin(s.c) && s.r > 0 && s.t > 0));
    assert.ok(ch.lips.every((l) => fin(l.a) && fin(l.b)));
    assert.ok(ch.drips.every((d) => fin(d.at) && d.len > 0 && d.r > 0));
    assert.ok(ch.floors.length >= 1 && ch.floors.every((f) => fin(f.at) && f.r > 0 && typeof f.climb === 'boolean'));
    assert.equal(ch.floors[0].at[1], ch.c[1]);
    assert.equal(ch.floors[0].climb, false);
    assert.ok(ch.climbs.every((c) => fin(c.a) && fin(c.b) && fin(c.n) && c.b[1] > c.a[1]));
    assert.ok(fin(ch.spawn) && ch.spawnR > 0 && fin(ch.lamp));
    assert.ok(ch.holes.every((h) => Number.isInteger(h.f) && h.f >= 0 && h.f < ch.floors.length && near(h.at[1], ch.floors[h.f].at[1], 0.01)));
    assert.ok(ch.walls.every((w) => near(w.at[1], ch.c[1] + 1, 0.01)));
    if (ch.kind !== 'hall') assert.equal(ch.shape, 'bubble');
  }
});

test('terraced halls step down to tiers joined by ramps, their edges lipped', () => {
  const terraces = chambers.filter((c) => c.shape === 'terrace');
  assert.ok(terraces.length >= 1, 'no terrace in 60 mines');
  for (const ch of terraces) {
    const tiers = ch.rooms.slice(1).filter((r) => r.wallH > 0).sort((a, b) => b.c[1] - a.c[1]);
    assert.ok(tiers.length >= 1 && tiers.length <= 2, `${tiers.length} tiers`);
    let up = ch.c[1];
    for (const tier of tiers) {
      const drop = up - tier.c[1];
      assert.ok(drop >= 4 - 0.01 && drop <= CAVERN_JUMP_M + 0.01, `tier drop ${drop}`);
      assert.ok(ch.ramps.some((r) => {
        const ys = [r[0][1], r[r.length - 1][1]];
        return ys.some((y) => near(y, up)) && ys.some((y) => near(y, tier.c[1]));
      }), 'no ramp joins a tier');
      assert.ok(ch.lips.some((l) => near(l.a[1], up) && near(l.b[1], up)), 'a tier edge without a lip');
      assert.ok(ch.floors.some((f) => near(f.at[1], tier.c[1], 0.01) && !f.climb), 'a tier without its floor');
      up = tier.c[1];
    }
  }
});

test('every mine keeps the route, drop, rest and vein rules', () => {
  for (const L of layouts) {
    const problems = [...routeWalkable(L), ...dropsFair(L), ...climbsRested(L), ...veinsKept(L)];
    assert.deepEqual(problems, [], `${L.mineId}: ${problems.slice(0, 4).join('; ')}`);
  }
});
