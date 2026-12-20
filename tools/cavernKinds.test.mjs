// BUNNYFALL (2026-12-03, cavern shapes): the hall kit and the hall kinds (docs/archive/superpowers/specs/
// 2026-12-03-cavern-shapes-design.md) - every chamber carries its open rooms, ramps, shafts and rock pieces, its floors
// and climb lines, and the whole plan keeps the route, drop, rest and vein rules.
import test from 'node:test';
import { cavernZoneOres } from '../src/net/mine/cavernLayout.js';
import assert from 'node:assert/strict';
import { cavernLayout, CAVERN_JUMP_M, CAVERN_REST_M } from '../src/net/mine/cavernLayout.js';
import { routeWalkable, dropsFair, climbsRested, veinsKept } from './lib/cavernPlanChecks.mjs';
import { MINE_RICH_ORES, mineOresAt, mineIsRich } from '../src/net/mine/mineDepthOres.js';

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

const ang = (/** @type {number[]} */ p, /** @type {number[]} */ c) => Math.atan2(p[2] - c[2], p[0] - c[0]);
const apart = (/** @type {number} */ a, /** @type {number} */ b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };

test('chimneys are tall wells with shelves spiralling up their walls, climbed between and reached on foot from the floor', () => {
  const chimneys = chambers.filter((c) => c.shape === 'chimney');
  assert.ok(chimneys.length >= 1, 'no chimney in 60 mines');
  let high = 0;
  for (const ch of chimneys) {
    const well = ch.rooms.find((r) => r.wallH >= 25 && r.wallH >= 2.5 * Math.max(r.rx, r.rz));
    assert.ok(well, 'no tall well');
    const shelves = [...ch.slabs].sort((a, b) => a.c[1] - b.c[1]);
    assert.ok(shelves.length >= 3, `${shelves.length} shelves`);
    for (let k = 1; k < shelves.length; k++) {
      const lo = shelves[k - 1], hi = shelves[k];
      assert.ok(hi.c[1] - lo.c[1] <= CAVERN_REST_M + 0.01 && hi.c[1] > lo.c[1], `shelf rise ${hi.c[1] - lo.c[1]}`);
      const half = (/** @type {any} */ s) => Math.asin(Math.min(1, s.r / Math.max(s.r, Math.hypot(s.c[0] - well.c[0], s.c[2] - well.c[2]))));
      assert.ok(apart(ang(lo.c, well.c), ang(hi.c, well.c)) < half(lo) + half(hi), 'shelves do not overlap in angle');
      assert.ok(ch.climbs.some((c) => near(c.a[1], lo.c[1]) && near(c.b[1], hi.c[1])), 'no climb between two shelves');
    }
    const first = shelves[0];
    assert.ok(first.c[1] - ch.c[1] >= 3 && first.c[1] - ch.c[1] <= CAVERN_JUMP_M, `lowest shelf at ${first.c[1] - ch.c[1]}`);
    assert.ok(ch.ramps.some((r) => near(r[0][1], ch.c[1]) && near(r[r.length - 1][1], first.c[1])), 'no ramp up to the lowest shelf');
    assert.ok(ch.floors.some((f) => near(f.at[1], first.c[1], 0.01) && !f.climb), 'the lowest shelf is not walkable');
    high += ch.holes.filter((h) => ch.floors[h.f].climb && h.at[1] > first.c[1]).length;
  }
  assert.ok(high >= 1, 'no hole on a high shelf');
});

test('ravines are long cracks with a lipped walkway over a lower floor, ramped at the far end', () => {
  const ravines = chambers.filter((c) => c.shape === 'ravine');
  assert.ok(ravines.length >= 1, 'no ravine in 60 mines');
  for (const ch of ravines) {
    const crack = ch.rooms.slice(1).find((r) => r.wallH > 0 && Math.max(r.rx, r.rz) >= 3 * Math.min(r.rx, r.rz));
    assert.ok(crack, 'no long crack');
    const drop = ch.c[1] - crack.c[1];
    assert.ok(drop >= 4 - 0.01 && drop <= CAVERN_JUMP_M + 0.01, `crack drop ${drop}`);
    assert.ok(ch.floors.some((f) => near(f.at[1], crack.c[1], 0.01) && !f.climb), 'the crack floor is not walkable');
    assert.ok(ch.ramps.some((r) => near(r[0][1], ch.c[1]) && near(r[r.length - 1][1], crack.c[1])), 'no ramp from the walkway into the crack');
    assert.ok(ch.lips.filter((l) => near(l.a[1], ch.c[1])).length >= 4, 'the walkway is not lipped');
  }
});

test('sinkholes drop a climbable, lipped shaft to a lower floor of their own, a helical ramp winding down beside it', () => {
  const sinks = layouts.flatMap((L) => L.sections.flatMap((s) => s.chambers.filter((c) => c.shape === 'sinkhole').map((ch) => ({ L, ch }))));
  assert.ok(sinks.length >= 1, 'no sinkhole in 60 mines');
  const h2 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  for (const { ch } of sinks) {
    const sh = ch.shafts[0];
    const tall = sh.b[1] - sh.a[1];
    assert.ok(tall >= 15 - 0.01 && tall <= 40 + 0.01, `shaft ${tall} m`);
    assert.ok(near(sh.b[1], ch.c[1]), 'the shaft opens in the main floor');
    assert.ok(ch.floors.some((f) => near(f.at[1], sh.a[1], 0.01) && !f.climb), 'no walkable floor at the shaft foot');
    const below = ch.rooms.find((r) => r.wallH > 0 && near(r.c[1], sh.a[1]));
    assert.ok(below, 'no lower room');
    const face = ch.climbs.find((c) => near(c.a[1], sh.a[1]) && near(c.b[1], sh.b[1]));
    assert.ok(face, 'no climb line up the shaft');
    assert.ok(Math.abs(h2(face.a, sh.a) - sh.r) <= 0.3 && Math.abs(h2(face.a, below.c) - below.rx) <= 0.3, 'the climb face is not flush with the lower room');
    assert.ok(ch.lips.filter((l) => near(l.a[1], ch.c[1]) && Math.abs(h2(l.a, sh.b) - sh.r) <= 1.5).length >= 8, 'the shaft top is not lipped');
    const helix = ch.ramps.find((r) => near(r[0][1], ch.c[1]) && near(r[r.length - 1][1], sh.a[1]));
    assert.ok(helix, 'no ramp down to the lower floor');
    for (let i = 1; i < helix.length; i++) assert.ok(Math.abs(helix[i][1] - helix[i - 1][1]) <= 0.5 * h2(helix[i], helix[i - 1]) + 0.02, 'too steep');
    const reach = Math.max(ch.rx, ch.rz) + 1;
    for (const p of [sh.a, ...helix]) assert.ok(h2(p, ch.c) <= reach, 'leaves the hall');
  }
});

// Task 4: the whole-plan invariants over 200 mines.
const WIDE = Array.from({ length: 200 }, (_, i) => (i * 7919 + 13) % 1000000).map((id) => cavernLayout(id, 1000));
const h2 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const each = (/** @type {(L: any, ch: any, si: number) => void} */ fn) => { for (const L of WIDE) L.sections.forEach((/** @type {any} */ s, /** @type {number} */ si) => s.chambers.forEach((/** @type {any} */ ch) => fn(L, ch, si))); };
/** Whether `p` lies over floor `f` of `ch` (the main floor reads the chamber's ellipse). */
const over = (/** @type {any} */ ch, /** @type {number} */ f, /** @type {number[]} */ p) => f === 0
  ? ((p[0] - ch.c[0]) / ch.rx) ** 2 + ((p[2] - ch.c[2]) / ch.rz) ** 2 <= 1
  : h2(p, ch.floors[f].at) <= ch.floors[f].r;

test('200 mines keep the route, drop, rest and vein rules', () => {
  for (const L of WIDE) {
    const problems = [...routeWalkable(L), ...dropsFair(L), ...climbsRested(L), ...veinsKept(L)];
    assert.deepEqual(problems, [], `${L.mineId}: ${problems.slice(0, 4).join('; ')}`);
  }
});

test('holes on climb-only floors are rich, with the top ore of their zone', () => {
  let n = 0;
  each((L, ch, si) => {
    const last = si === L.sections.length - 1 && mineIsRich(L.mineId, L.reset), zone = cavernZoneOres(L.mineId, L.reset, si, L.sections.length);
    for (const h of ch.holes) if (ch.floors[h.f].climb) {
      n++;
      assert.equal(h.rich, 3, `${ch.id} hole ${h.k}`);
      if (last) assert.ok(MINE_RICH_ORES.includes(h.ore), h.ore);
      else assert.equal(h.ore, zone.at(-1), `${L.mineId} ${ch.id} hole ${h.k}`);
    }
  });
  assert.ok(n >= 20, `${n} climb-only holes`);
});

test('every climb line runs within its own hall, between its floors and rests', () => {
  each((L, ch) => {
    const reach = Math.max(ch.rx, ch.rz) + 1;
    const rests = [...ch.floors.map((/** @type {any} */ f) => f.at[1]), ...ch.slabs.map((/** @type {any} */ s) => s.c[1])];
    for (const c of ch.climbs) for (const p of [c.a, c.b]) {
      assert.ok(h2(p, ch.c) <= reach, `${L.mineId} ${ch.id}: a climb leaves its hall`);
      assert.ok(rests.some((y) => Math.abs(y - p[1]) <= 1), `${L.mineId} ${ch.id}: a climb ends on no floor or ledge`);
    }
  });
});

test('halls hang 2-6 stalactites, their tips 3 m over any floor beneath, none over a ramp, ledge or climb', () => {
  each((L, ch) => {
    if (ch.kind !== 'hall') { assert.equal(ch.drips.length, 0); return; }
    assert.ok(ch.drips.length >= 2 && ch.drips.length <= 6, `${L.mineId} ${ch.id}: ${ch.drips.length} drips`);
    for (const d of ch.drips) {
      const tip = d.at[1] - d.len;
      ch.floors.forEach((/** @type {any} */ fl, /** @type {number} */ f) => { if (fl.at[1] < tip + 1 && over(ch, f, d.at)) assert.ok(tip - fl.at[1] >= 3 - 0.01, `${L.mineId} ${ch.id}: tip ${(tip - fl.at[1]).toFixed(2)} m over floor ${f}`); });
      for (const r of ch.ramps) for (const q of r) assert.ok(h2(q, d.at) >= 3.4, `${ch.id}: a drip over a ramp`);
      for (const s of ch.slabs) assert.ok(h2(s.c, d.at) >= s.r + 1, `${ch.id}: a drip over a ledge`);
      for (const s of ch.shafts) assert.ok(h2(s.a, d.at) >= s.r + 1, `${ch.id}: a drip over a shaft`);
      for (const c of ch.climbs) assert.ok(h2(c.a, d.at) >= 2 && h2(c.b, d.at) >= 2, `${ch.id}: a drip over a climb`);
    }
  });
});

test('no stalagmites: no rock rises from a floor', () => {
  each((L, ch) => {
    assert.equal(ch.pillars.length, 0);
    for (const s of ch.slabs) ch.floors.forEach((/** @type {any} */ fl, /** @type {number} */ f) => {
      if (s.c[1] > fl.at[1] && s.c[1] - s.t <= fl.at[1] + 0.5 && over(ch, f, s.c)) assert.fail(`${L.mineId} ${ch.id}: a slab rises from floor ${f}`);
    });
  });
});
