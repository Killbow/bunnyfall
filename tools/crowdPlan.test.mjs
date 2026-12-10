// The market crowd's planner (src/world/city/crowdPlan.js): customers before the stalls and knots in the squares, on
// open ground, off every piece, apart from each other, the same every time, by rank, and out only in their hours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCrowd, crowdOut, crowdFrame, CROWD_LAW, CROWD_RECORDS, CROWD_ARCHIVE, CROWD_RACE_RECORDS } from '../src/world/city/crowdPlan.js';
import { PERSON_TEXTURES, PERSON_IDLE_RECORD } from '../src/characters/mobilePerson.js';
import { PROP_FOOT } from '../src/world/city/propPlan.js';

const W = 80, H = 80;
const openNav = () => ({ width: W, height: H, grid: new Uint8Array(W * H).fill(15 << 4) });
// A square round (60, 60), 20 m across, two stalls facing its middle and a fountain in it.
const props = [
  { name: 'stall1', x: 60, z: 48, yaw: Math.PI, y: 0 }, { name: 'stall2', x: 60, z: 72, yaw: 0, y: 0 }, { name: 'fountain', x: 60, z: 60, yaw: 0, y: 0 },
];
const squares = [{ x: 60, z: 60, r: 14 }];
const plan = (o = {}) => planCrowd({ props, squares, nav: openNav(), town: 11, rank: 4, ...o });
const inside = (p, q) => {
  const f = PROP_FOOT[q.name.startsWith('stall') ? 'stall' : q.name], c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = p.x - q.x, dz = p.z - q.z;
  return Math.abs(dx * c - dz * s - f.c[0]) <= f.h[0] && Math.abs(dx * s + dz * c - f.c[1]) <= f.h[1];
};

test('a capital fills its square: people by the stalls and in knots, off every piece and apart', () => {
  const people = plan();
  assert.ok(people.length >= 6, `${people.length} people`);
  for (const p of people) {
    const walker = [...PERSON_TEXTURES.Breton.male, ...PERSON_TEXTURES.Breton.female].includes(p.archive);
    assert.ok(walker ? p.record === PERSON_IDLE_RECORD : p.archive === CROWD_ARCHIVE && CROWD_RECORDS.includes(p.record), `${p.archive}_${p.record}`);
    for (const q of props) assert.ok(!inside(p, q), `someone stands in a ${q.name} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    for (const o of people) if (o !== p) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) >= CROWD_LAW.body - 1e-9, 'two people in one place');
    assert.ok(p.from >= CROWD_LAW.from[0] && p.until <= CROWD_LAW.until[1] && p.from < p.until);
  }
  // A customer stands before a stall (its front, toward the square's middle).
  const before = (st) => people.some((p) => { const f = [-Math.sin(st.yaw), -Math.cos(st.yaw)], d = (p.x - st.x) * f[0] + (p.z - st.z) * f[1]; return d >= CROWD_LAW.out[0] - 1e-9 && d <= CROWD_LAW.out[1] + 1e-9 && Math.hypot(p.x - st.x, p.z - st.z) < 3.5; });
  assert.ok(before(props[0]) || before(props[1]), 'a customer at a stall');
  assert.deepEqual(plan(), people, 'the same every time');
});

test("a crowd is its region's people: the Redguards' own walkers and the classic folk who are Redguards", () => {
  const people = [11, 12, 13, 14].flatMap((town) => plan({ town, race: 'Redguard' })), mine = [...PERSON_TEXTURES.Redguard.male, ...PERSON_TEXTURES.Redguard.female];
  assert.ok(people.length >= 20, `${people.length} people`);
  for (const p of people) assert.ok(mine.includes(p.archive) ? p.record === PERSON_IDLE_RECORD : p.archive === CROWD_ARCHIVE && CROWD_RACE_RECORDS.Redguard.includes(p.record), `${p.archive}_${p.record}`);
  const own = people.filter((p) => p.archive !== CROWD_ARCHIVE).length / people.length;
  assert.ok(own > 0.5 && own < 0.95, `mostly their own walkers (${own.toFixed(2)})`);
  // The Nords: their own walkers among the folk.
  const nords = [11, 12, 13, 14].flatMap((town) => plan({ town, race: 'Nord' })), nordWalkers = [...PERSON_TEXTURES.Nord.male, ...PERSON_TEXTURES.Nord.female];
  assert.ok(nords.some((p) => nordWalkers.includes(p.archive)) && nords.some((p) => p.archive === CROWD_ARCHIVE));
  assert.ok(nords.every((p) => p.archive === CROWD_ARCHIVE || nordWalkers.includes(p.archive)));
});

test('a stall of any look keeps its own ground', () => {
  // A square no bigger than the stall: every knot point falls on it, so nobody stands there.
  const stall = { name: 'stall3', x: 60, z: 60, yaw: 0, y: 0 };
  const people = planCrowd({ props: [stall], squares: [{ x: 60, z: 60, r: 2.4 }], nav: openNav(), town: 3, rank: 4 });
  for (const p of people) assert.ok(!inside(p, stall), `on the stall at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
});

test('no crowd in a hamlet or a village, nobody on closed ground', () => {
  assert.equal(plan({ rank: 0 }).length, 0);
  assert.equal(plan({ rank: 1 }).length, 0);
  const nav = openNav();
  nav.grid.fill(0);
  assert.equal(plan({ nav }).length, 0);
});

test('out by day, home by night; the frame hides those away from view and shadow', () => {
  const p = { from: 8 * 60, until: 18 * 60 };
  assert.ok(crowdOut(p, 12 * 60) && !crowdOut(p, 22 * 60) && !crowdOut(p, 6 * 60));
  assert.ok(crowdOut(p, 3 * 1440 + 12 * 60), 'any day');
  const b = { crowd: p };
  crowdFrame([{ crowdBatches: [b] }], 23 * 60);
  assert.equal(b.castOnly, true); assert.equal(b.noShadow, true);
  crowdFrame([{ crowdBatches: [b] }], 12 * 60);
  assert.equal(b.castOnly, false); assert.equal(b.noShadow, false);
});

test("nobody stands on what stands on the ground: clear of every body and every classic flat by a person's width", () => {
  // A crate stack turned 30 degrees by the first stall's customers, and a classic flat in the square.
  const yaw = Math.PI / 6, c = Math.cos(yaw), s = Math.sin(yaw);
  const blocks = [
    ...props.map((p) => { const f = PROP_FOOT[p.name.startsWith('stall') ? 'stall' : p.name], cc = Math.cos(p.yaw), ss = Math.sin(p.yaw); return { x: p.x, z: p.z, a: [cc, -ss], b: [ss, cc], r: [f.c[0] - f.h[0], f.c[1] - f.h[1], f.c[0] + f.h[0], f.c[1] + f.h[1]] }; }),
    { x: 60, z: 51.5, a: [c, -s], b: [s, c], r: [-0.6, -0.6, 0.6, 0.6] },
  ];
  const spots = [[64, 62, 0.9]];
  for (const town of [11, 12, 13, 14, 15]) {
    const people = plan({ town, blocks, spots });
    assert.ok(people.length > 0);
    for (const p of people) {
      for (const k of blocks) {
        const dx = p.x - k.x, dz = p.z - k.z, u = dx * k.a[0] + dz * k.a[1], v = dx * k.b[0] + dz * k.b[1];
        const gap = Math.hypot(Math.max(k.r[0] - u, 0, u - k.r[2]), Math.max(k.r[1] - v, 0, v - k.r[3]));
        assert.ok(gap >= CROWD_LAW.half + CROWD_LAW.clear - 1e-9, `town ${town}: ${gap.toFixed(2)} m from a body at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      }
      for (const [x, z, r] of spots) assert.ok(Math.hypot(p.x - x, p.z - z) >= r + CROWD_LAW.half - 1e-9, `town ${town}: on a classic flat`);
    }
  }
});

test('no two people side by side wear the same look', () => {
  for (const town of [11, 12, 13, 14, 15, 16]) for (const race of ['Redguard', 'Nord', 'Breton']) {
    const people = plan({ town, race });
    for (const p of people) for (const q of people) {
      if (p === q || Math.hypot(p.x - q.x, p.z - q.z) >= CROWD_LAW.near) continue;
      // The Redguards' own folk are three looks: only the walkers' eight are held to it.
      if (p.archive === CROWD_ARCHIVE && CROWD_RACE_RECORDS[race]) continue;
      assert.ok(p.archive !== q.archive || p.record !== q.record, `town ${town}, ${race}: two of ${p.archive}_${p.record} side by side`);
    }
  }
});
