// BUNNYFALL (2026-12-03, deep caverns): the cavern plan - regions of halls and grottos joined by winding tunnels, kept
// in today's MineLayout shape so the brain, the veins and the account service read it unchanged.
import test from 'node:test';
import { cavernZoneOres } from '../src/net/mine/cavernLayout.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import assert from 'node:assert/strict';
import {
  cavernLayout, CAVERN_REGIONS, CAVERN_ROCKS_MAX, CAVERN_MAX_GRADE, CAVERN_ROCK_HP, CAVERN_HOLES_MAX, CAVERN_DEN_R,
} from '../src/net/mine/cavernLayout.js';
import { mineLayout, mineIsRich, mineOresAt, MINE_RICH_ORES } from '../src/net/mine/mineLayout.js';
import { mineVeins, MINE_VEINS_MAX } from '../src/net/mine/mineVeins.js';
import { mineSignatureOre } from '../src/net/mine/mineRegions.js';
import { MINE_WIRE_MAX } from '../src/net/mine/mineWire.js';

const IDS = Array.from({ length: 80 }, (_, i) => (i * 7919 + 13) % 1000000);
const RESETS = [1000, 1002, 1004];
const layouts = IDS.flatMap((id) => RESETS.map((r) => cavernLayout(id, r)));
const areasOf = (L) => L.sections.flatMap((s) => s.chambers);
const h2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const len = (pts) => pts.slice(1).reduce((n, p, i) => n + d3(p, pts[i]), 0);
const measure = (L) => L.tunnels.reduce((n, t) => n + len(t.pts), 0) + areasOf(L).reduce((n, c) => n + c.rx + c.rz, 0);

test('same inputs give the same deep-frozen layout; another reset gives another layout', () => {
  const a = cavernLayout(4321, 1002), b = cavernLayout(4321, 1002), c = cavernLayout(4321, 1004);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.sections[0].chambers[0].lobes) && Object.isFrozen(a.rocks) && Object.isFrozen(a.tunnels[0].pts[0]));
  assert.equal(a.gen, 'cavern');
});

test('mineLayout dispatches on the reset: odd or under 1000 is a dome mine, even from 1000 a cavern', () => {
  for (const id of IDS.slice(0, 10)) {
    assert.equal(mineLayout(id, 3).gen, undefined);
    assert.equal(mineLayout(id, 1001).gen, undefined);
    assert.deepEqual(mineLayout(id, 1000), cavernLayout(id, 1000));
  }
});

test('counts fit the wire', () => {
  for (const L of layouts) {
    assert.ok(L.sections.length >= CAVERN_REGIONS[0] && L.sections.length <= CAVERN_REGIONS[1] && L.sections.length <= MINE_WIRE_MAX.s);
    for (const s of L.sections) {
      assert.ok(s.chambers.length >= 2 && s.chambers.length <= 5 && s.chambers.length <= MINE_WIRE_MAX.c);
      for (const c of s.chambers) {
        assert.ok(c.walls.length >= 6 && c.walls.length <= 12 && c.walls.length <= MINE_WIRE_MAX.w, `${c.walls.length}`);
        assert.ok(c.holes.length <= CAVERN_HOLES_MAX && c.holes.length <= 10);   // cavern shapes: one more on each lower floor
        assert.ok(['hall', 'grotto', 'den'].includes(c.kind));
      }
    }
    assert.ok(L.rocks.length >= L.sections.length - 1 && L.rocks.length <= CAVERN_ROCKS_MAX);
  }
});

test('every tunnel and ramp step is walkable, and points stand about 2 m apart', () => {
  for (const L of layouts) {
    const lines = [...L.tunnels.map((t) => t.pts), ...areasOf(L).flatMap((c) => c.lobes.filter((l) => l.ramp).map((l) => l.ramp))];
    for (const pts of lines) for (let i = 1; i < pts.length; i++) {
      const h = h2(pts[i], pts[i - 1]), dy = Math.abs(pts[i][1] - pts[i - 1][1]);
      assert.ok(dy <= CAVERN_MAX_GRADE * h + 0.02, `grade ${dy / h}`);
      assert.ok(d3(pts[i], pts[i - 1]) <= 2.6);
    }
  }
});

test('the tunnels join the mouth to every area', () => {
  for (const L of layouts) {
    const ids = new Set(areasOf(L).map((c) => c.id));
    const seen = new Set(['mouth']);
    let grew = true;
    while (grew) {
      grew = false;
      for (const t of L.tunnels) if (seen.has(t.from) && !seen.has(t.to)) { seen.add(t.to); grew = true; }
    }
    for (const id of ids) assert.ok(seen.has(id), id);
    assert.ok(L.tunnels.some((t) => t.from === 'mouth'));
  }
});

test('the caves are at least twice the size of the dome mines', () => {
  const caverns = layouts.reduce((n, L) => n + measure(L), 0) / layouts.length;
  const domes = IDS.reduce((n, id) => n + measure(mineLayout(id, 0)), 0) / IDS.length;
  assert.ok(caverns >= 2 * domes, `${caverns} vs ${domes}`);
});

test('grottos keep one plain room', () => {
  for (const L of layouts) for (const c of areasOf(L)) if (c.kind === 'grotto') {
    assert.equal(c.shape, 'bubble');
    assert.deepEqual(c.rooms[0], { c: c.c, rx: c.rx, rz: c.rz, h: c.h, wallH: 0 });
  }
});

// BUNNYFALL (2026-12-03, cavern boss): the den is Vaskarra's arena (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md).
test('the den is a wide round arena: radius 18-22, flat, no tiers, ramps, slabs, lips or pillars', () => {
  assert.deepEqual([...CAVERN_DEN_R], [18, 22]);
  for (const L of layouts) {
    const c = L.sections[L.den.s].chambers[L.den.c];
    assert.ok(c.rx >= 18 && c.rx <= 22 && c.rx === c.rz, `${L.mineId}: ${c.rx} x ${c.rz}`);
    assert.equal(c.shape, 'bubble');
    assert.equal(c.rooms.length, 1);
    assert.equal(c.rooms[0].calm, true);
    assert.deepEqual([c.ramps.length, c.slabs.length, c.lips.length, c.pillars.length, c.lobes.length, c.shafts.length, c.climbs.length], [0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(c.floors, [{ at: c.c, r: c.rx, climb: false }]);
  }
});

test('the den is the last hall: a rope reaches it, standing 4 m inside its door', () => {
  for (const L of layouts.filter((_, i) => i % 6 === 0)) {
    const h = L.halls.at(-1), c = L.sections[L.den.s].chambers[L.den.c];
    assert.equal(h.den, true);
    assert.deepEqual([h.s, h.c], [L.den.s, L.den.c]);
    assert.equal(L.halls.filter((x) => x.den).length, 1);
    assert.ok(Math.abs(h.at[1] - c.c[1]) < 1e-6, `${L.mineId}: on the floor`);
    const t = L.tunnels.find((q) => q.to === c.id), door = t.pts[t.pts.length - 1];
    assert.ok(Math.abs(h2(h.at, door) - 4) < 0.1, `${L.mineId}: ${h2(h.at, door)} m from the door`);
    assert.ok(h2(h.at, c.c) < h2(door, c.c), `${L.mineId}: inside`);
  }
});

test('the den is the last region\'s last main area and holds no holes; halls list every hall', () => {
  for (const L of layouts) {
    const den = L.sections[L.den.s].chambers[L.den.c];
    assert.equal(L.den.s, L.sections.length - 1);
    assert.equal(den.kind, 'den');
    assert.equal(den.holes.length, 0);
    assert.equal(areasOf(L).filter((c) => c.kind === 'den').length, 1);
    const halls = L.sections.flatMap((s, i) => s.chambers.map((c, j) => ({ c, i, j }))).filter((x) => x.c.kind === 'hall');
    assert.deepEqual(L.halls.filter((h) => !h.den).map((h) => [h.s, h.c]), halls.map((x) => [x.i, x.j]));
    assert.ok(L.halls.length >= 1);
  }
});

test('one blocking rock on the way into every region after the first; side rocks seal pockets', () => {
  for (const L of layouts) {
    // the den's own Society seal (depth tiers) comes last, in the den's tunnel
    const denId = L.sections[L.den.s].chambers[L.den.c].id, denDoor = L.rocks.at(-1);
    assert.equal(L.tunnels[denDoor.tunnel].to, denId);
    assert.equal(denDoor.seal, 2);
    const blocking = L.rocks.filter((r) => !r.side && r !== denDoor);
    assert.deepEqual(blocking.map((r) => r.s), L.sections.slice(1).map((_, i) => i + 1));
    // a tier's first region is behind its seal: 1 for Deep, 2 for Abyss, and no other blocking rock is a seal
    assert.deepEqual(blocking.map((r) => r.seal ?? 0), blocking.map((r) => (tierOfRegion(r.s, L.sections.length) > tierOfRegion(r.s - 1, L.sections.length) ? tierOfRegion(r.s, L.sections.length) : 0)));
    L.rocks.forEach((r, i) => {
      assert.equal(r.i, i);
      const t = L.tunnels[r.tunnel];
      assert.ok(t);
      const first = L.sections[r.s].chambers[0].id;
      if (!r.side && r !== denDoor) assert.equal(t.to, first);
      assert.ok(d3(r.at, t.pts[0]) >= 4 && d3(r.at, t.pts[t.pts.length - 1]) >= 4);
      assert.ok(Math.abs(Math.hypot(...r.dir) - 1) < 1e-6);
      assert.equal(r.hp, CAVERN_ROCK_HP[Math.min(r.s, CAVERN_ROCK_HP.length - 1)]);
      assert.equal(r.r, t.r);
    });
  }
});

test('holes and hall landings stand clear of pillars, walls and each other', () => {
  for (const L of layouts) {
    for (const c of areasOf(L)) {
      const spots = c.holes.map((h) => h.at);
      for (const p of spots) {
        for (const w of c.walls) assert.ok(h2(p, w.at) >= 2);
        for (const pl of c.pillars) assert.ok(h2(p, pl.a) - pl.r >= 2);
        assert.ok(Math.abs(p[1] - c.floors[c.holes.find((h) => h.at === p).f].at[1]) < 1e-6);   // cavern shapes: on its own floor
      }
      for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(h2(spots[i], spots[j]) >= 1);
    }
    for (const h of L.halls) {
      const c = L.sections[h.s].chambers[h.c];
      assert.ok(Math.abs(h.at[1] - c.c[1]) < 1e-6);
      for (const p of [...c.holes.map((x) => x.at), ...c.walls.map((x) => x.at)]) assert.ok(h2(h.at, p) >= 2);
      for (const pl of c.pillars) assert.ok(h2(h.at, pl.a) - pl.r >= 2);
    }
  }
});

test('ores follow depth, rich mines and signature regions', () => {
  for (const L of layouts) {
    const isRich = mineIsRich(L.mineId, L.reset), last = L.sections.length - 1;
    L.sections.forEach((s, i) => {
      for (const c of s.chambers) for (const h of c.holes) {
        if (isRich && i === last) assert.ok(MINE_RICH_ORES.includes(h.ore));
        else assert.ok(cavernZoneOres(L.mineId, L.reset, i, L.sections.length).includes(h.ore) || (i >= 2 && h.ore === mineSignatureOre(L.mineId)), `${h.ore} at ${i}`);
      }
    });
  }
  let id = 0;
  while (id < 500000 && !mineSignatureOre(id)) id++;
  const sig = mineSignatureOre(id), L = cavernLayout(id, 1000);
  assert.ok(L.sections.slice(2).some((s) => s.chambers.some((c) => c.holes.some((h) => h.ore === sig))), sig);
});

test('mineVeins reads a cavern unchanged', () => {
  for (const L of layouts.slice(0, 60)) {
    const v = mineVeins(L);
    assert.ok(v.length > 0 && v.length <= MINE_VEINS_MAX);
    v.forEach((x, i) => { assert.equal(x.slot, i); assert.ok(x.tier >= 1); });
  }
});

test('features that do not meet keep rock between them', () => {
  for (const L of layouts) {
    const T = L.tunnels;
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i], b = T[j];
      if ([a.from, a.to].some((x) => x === b.from || x === b.to)) continue;
      let best = Infinity;
      for (const p of a.pts) for (const q of b.pts) best = Math.min(best, d3(p, q));
      assert.ok(best >= a.r + b.r + 3 - 0.01, `${L.mineId}/${L.reset} tunnels ${i},${j}: ${best}`);
    }
  }
});

test('the mouth stands at the origin facing the first tunnel', () => {
  for (const L of layouts) {
    assert.deepEqual([...L.mouth.at], [0, 0, 0]);
    const t = L.tunnels.find((x) => x.from === 'mouth');
    const want = Math.atan2(t.pts[1][2] - t.pts[0][2], t.pts[1][0] - t.pts[0][0]);
    const d = Math.abs(((want - L.mouth.facing) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    assert.ok(d < 0.6, `${d}`);
    for (const p of L.bounds.min.map((v, i) => [v, L.bounds.max[i]])) assert.ok(p[0] < p[1]);
  }
});

test('the den lies 120-200 m down in nine mines of ten, and never under 100 or past 230', () => {
  const depths = Array.from({ length: 200 }, (_, i) => {
    const L = cavernLayout((i * 7919 + 13) % 1000000, 1000);
    return -L.sections[L.den.s].chambers[L.den.c].c[1];
  });
  const fair = depths.filter((d) => d >= 120 && d <= 200).length;
  assert.ok(fair >= 180, `${fair}/200 in 120-200 m (${Math.min(...depths).toFixed(0)}-${Math.max(...depths).toFixed(0)})`);
  for (const d of depths) assert.ok(d >= 100 && d <= 230, `${d}`);
});
