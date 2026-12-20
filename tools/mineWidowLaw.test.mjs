// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's fight as pure law (src/net/mine/mineWidowLaw.js), the timeline the
// relay decides and every client draws (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mAtan2 } from '../src/net/mine/mineMath.js';
import {
  WIDOW, WIDOW_PARTS, widowDen, newWidow, widowStep, widowMine, widowPose, widowChargeEnd, widowSpeed, widowSpits,
  widowCoreOpen, widowPartMax,
} from '../src/net/mine/mineWidowLaw.js';

const IDS = Array.from({ length: 40 }, (_, i) => (i * 104729 + 17) % 1000000);
const denOf = (/** @type {number} */ id) => /** @type {import('../src/net/mine/mineWidowLaw.js').WidowDen} */ (widowDen(mineLayout(id, MINE_CAVERN_FROM)));
/** A seeded roll in [0, 1). */
const roller = (seed = 1) => { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const angDiff = (/** @type {number} */ a, /** @type {number} */ b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
const T0 = 1_800_000_000_000;

/** Steps `w` until its phase is `ph` (at most 64 phase ends), with `present` standing still. */
function until(/** @type {any} */ w, /** @type {string} */ ph, /** @type {any} */ den, /** @type {any[]} */ present, roll = roller(3)) {
  let now = w.u;
  for (let i = 0; i < 64 && w.ph !== ph; i++) { now = Math.max(now, w.u); w = widowStep(w, { nowMs: now, den, present, anyone: true, roll }).w; }
  assert.equal(w.ph, ph);
  return w;
}
const awake = (/** @type {any} */ den, /** @type {any[]} */ present) => widowStep(newWidow(den), { nowMs: T0, den, present, anyone: true, roll: roller(2) }).w;

test('the den is round, its middle on its floor, its doors the angles of its tunnels', () => {
  for (const id of IDS) {
    const L = mineLayout(id, MINE_CAVERN_FROM), ch = L.sections[L.den.s].chambers[L.den.c], den = denOf(id);
    assert.deepEqual(den.c, ch.c);
    assert.ok(den.r > 10 && den.r <= ch.rx + 1e-9, `${id}: r ${den.r}`);
    const ways = L.tunnels.filter((t) => t.to === ch.id);
    assert.ok(den.doors.length >= 1 && den.doors.length === ways.length, `${id}: doors`);
    ways.forEach((t, i) => {
      const p = t.pts[t.pts.length - 1];
      assert.ok(angDiff(den.doors[i], mAtan2(p[2] - ch.c[2], p[0] - ch.c[0])) < 0.05);
    });
  }
});

test('asleep until someone is present; then wake, then roam', () => {
  const den = denOf(IDS[0]);
  let w = newWidow(den);
  assert.equal(w.ph, 'sleep');
  assert.deepEqual(w.hp, [50, 50, 40, 40, 62]);
  let r = widowStep(w, { nowMs: T0, den, present: [], anyone: true, roll: roller() });
  assert.equal(r.w.ph, 'sleep');
  r = widowStep(w, { nowMs: T0, den, present: [{ by: 'a', x: den.c[0] + 5, z: den.c[2] }], anyone: true, roll: roller() });
  assert.equal(r.w.ph, 'wake');
  assert.ok(r.events.includes('w:wake'));
  assert.equal(r.w.u, T0 + WIDOW.wakeMs);
  w = widowStep(r.w, { nowMs: r.w.u, den, present: [{ by: 'a', x: den.c[0] + 5, z: den.c[2] }], anyone: true, roll: roller() }).w;
  assert.notEqual(w.ph, 'wake');
});

test('a charge runs from her spot toward the target and ends inside the den, never in a doorway', () => {
  const roll = roller(7);
  let ends = 0;
  for (const id of IDS.slice(0, 10)) {
    const den = denOf(id), R = den.r - WIDOW.bodyR;
    for (let i = 0; i < 200; i++) {
      const at = (/** @type {number} */ k) => { const a = roll() * 2 * Math.PI, d = Math.sqrt(roll()) * R * k; return [den.c[0] + Math.cos(a) * d, den.c[2] + Math.sin(a) * d]; };
      const from = at(1), aim = at(1);
      const end = widowChargeEnd(den, from, aim, WIDOW.bodyR);
      if (!end) continue;
      ends++;
      assert.ok(Math.abs(Math.hypot(end[0] - den.c[0], end[1] - den.c[2]) - R) < 0.01);
      const ang = Math.atan2(end[1] - den.c[2], end[0] - den.c[0]);
      for (const d of den.doors) assert.ok(angDiff(ang, d) > WIDOW.doorHalf - 1e-9, `${id}: into a door`);
      // it runs toward the aim: the end lies ahead of `from` along from -> aim
      assert.ok((end[0] - from[0]) * (aim[0] - from[0]) + (end[1] - from[1]) * (aim[1] - from[1]) > 0);
    }
  }
  assert.ok(ends > 1000, `ends ${ends}`);
});

test('roam picks a present player, winds up at their spot, charges, sticks for stuckMs, tears free', () => {
  const den = denOf(IDS[1]);
  const present = [{ by: 'a', x: den.c[0] + 6, z: den.c[2] + 3 }];
  let w = until(awake(den, present), 'windup', den, present);
  assert.equal(w.tg, 'a');
  assert.deepEqual([w.tx, w.tz], [present[0].x, present[0].z]);
  w = until(w, 'charge', den, present);
  const dist = Math.hypot(w.tx - w.fx, w.tz - w.fz);
  assert.ok(Math.abs((w.u - w.a) - dist / widowSpeed(w) * 1000) <= 1);
  w = until(w, 'stuck', den, present);
  assert.equal(w.u - w.a, WIDOW.stuckMs);
  w = until(w, 'free', den, present);
  w = until(w, 'roam', den, present);
});

test('she spits at a far target while both crystals hold, and never once both are broken', () => {
  const den = denOf(IDS[2]);
  const far = (/** @type {any} */ w) => [{ by: 'a', x: w.x + (w.x > den.c[0] ? -1 : 1) * (den.r - 3), z: den.c[2] }];
  let spits = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let w = awake(den, far(newWidow(den)));
    const roll = roller(seed);
    for (let i = 0; i < 12; i++) { const r = widowStep(w, { nowMs: w.u, den, present: far(w), anyone: true, roll }); w = r.w; if (r.events.includes('w:spit')) spits++; }
  }
  assert.ok(spits > 0, 'some spit');
  for (let seed = 1; seed <= 40; seed++) {
    let w = awake(den, far(newWidow(den)));
    w = { ...w, hp: [w.hp[0], w.hp[1], 0, 0, w.hp[4]] };
    assert.equal(widowSpits(w), false);
    const roll = roller(seed);
    for (let i = 0; i < 12; i++) { const r = widowStep(w, { nowMs: w.u, den, present: far(w), anyone: true, roll }); w = r.w; assert.ok(!r.events.includes('w:spit')); }
  }
});

test('mining lands only while she is stuck; the core only after every other part', () => {
  const den = denOf(IDS[3]);
  const present = [{ by: 'a', x: den.c[0] + 4, z: den.c[2] }];
  let w = until(awake(den, present), 'roam', den, present);
  assert.equal(widowMine(w, { nowMs: w.a + 1, part: 0, pts: 7, by: 'a', present: ['a'] }).error, 'not-stuck');
  w = until(w, 'stuck', den, present);
  const at = w.a + 10;
  let r = widowMine(w, { nowMs: at, part: 0, pts: 99, by: 'a', present: ['a'] });
  assert.equal(r.error, undefined);
  assert.equal(WIDOW.hitMax, 8);
  assert.equal(r.w.hp[0], 50 - 8);
  assert.deepEqual(r.w.hit, ['a']);
  assert.equal(widowMine(w, { nowMs: at, part: 4, pts: 7, by: 'a', present: ['a'] }).error, 'core-shut');
  assert.equal(widowMine({ ...w, hp: [0, ...w.hp.slice(1)] }, { nowMs: at, part: 0, pts: 7, by: 'a', present: ['a'] }).error, 'broken');
  r = widowMine({ ...w, hp: [5, ...w.hp.slice(1)] }, { nowMs: at, part: 0, pts: 7, by: 'a', present: ['a'] });
  assert.equal(r.w.hp[0], 0);
  assert.ok(r.events.includes('part:0'));
  assert.equal(widowMine(w, { nowMs: w.u, part: 0, pts: 7, by: 'a', present: ['a'] }).error, 'not-stuck', 'the window has closed');
});

test('breaking the core kills her once, whoever strikes it', () => {
  const den = denOf(IDS[4]);
  const present = [{ by: 'a', x: den.c[0] + 4, z: den.c[2] }, { by: 'b', x: den.c[0] - 4, z: den.c[2] }];
  let w = until(awake(den, present), 'stuck', den, present);
  w = { ...w, hp: [0, 0, 0, 0, 12] };
  assert.equal(widowCoreOpen(w), true);
  const r1 = widowMine(w, { nowMs: w.a + 5, part: 4, pts: 7, by: 'a', present: ['a', 'b', 'c'] });
  const r2 = widowMine(r1.w, { nowMs: w.a + 6, part: 4, pts: 7, by: 'b', present: ['a', 'b', 'c'] });
  assert.equal(r2.w.ph, 'dead');
  assert.deepEqual(r2.events.filter((e) => e === 'w:dead').length, 1);
  assert.deepEqual([...r2.w.hit].sort(), ['a', 'b']);
  assert.deepEqual([...r2.w.paid].sort(), ['a', 'b', 'c']);
  const r3 = widowMine(r2.w, { nowMs: w.a + 7, part: 4, pts: 7, by: 'c', present: ['a', 'b', 'c'] });
  assert.equal(r3.error, 'dead');
  const r4 = widowStep(r2.w, { nowMs: w.a + 60_000, den, present, anyone: true, roll: roller() });
  assert.equal(r4.w.ph, 'dead');
});

test('a part heals while she is not stuck, never past its hp, never a broken one', () => {
  const den = denOf(IDS[5]);
  const present = [{ by: 'a', x: den.c[0] + 4, z: den.c[2] }];
  let w = until(awake(den, present), 'stuck', den, present);
  const max = WIDOW_PARTS.map((p) => widowPartMax(p, w.party));
  w = { ...w, hp: [max[0] - 10, 0, max[2], max[3] - 0.1, max[4]] };
  const stuck = w.hp.slice();
  w = until(w, 'free', den, present);
  assert.deepEqual(w.hp, stuck, 'no healing while stuck');
  w = until(w, 'stuck', den, present);
  assert.ok(w.hp[0] > stuck[0] && w.hp[0] <= max[0]);
  assert.equal(w.hp[1], 0);
  assert.equal(w.hp[3], max[3]);
});

test('a new stun scales legacy health for the den while keeping damage and broken parts', () => {
  const den = denOf(IDS[5]), solo = [{ by: 'a', x: den.c[0], z: den.c[2] }];
  const duo = [...solo, { ...solo[0], by: 'b' }];
  const charged = until(awake(den, solo), 'charge', den, solo);
  const legacy = { ...charged, party: undefined, hp: [75, 0, 120, 120, 185] };
  const interrupted = widowStep(legacy, { nowMs: legacy.u, den, present: duo, anyone: true, roll: roller() }).w;
  assert.equal(interrupted.party, 2);
  assert.ok(Math.abs(interrupted.hp[0] - (50 + (legacy.u - legacy.a) * WIDOW.healPerS / 1500)) < 1e-9);
  assert.deepEqual(interrupted.hp.slice(1), [0, 80, 80, 123]);
  const stillStuck = widowStep(interrupted, { nowMs: interrupted.a + 500, den, present: solo, anyone: true, roll: roller() }).w;
  assert.equal(stillStuck.party, 2);
  assert.deepEqual(stillStuck.hp, interrupted.hp);
  const next = until(until(stillStuck, 'free', den, solo), 'stuck', den, solo);
  assert.equal(next.party, 1);
  assert.equal(next.hp[1], 0);
  assert.ok(next.hp[0] > stillStuck.hp[0] / 2 && next.hp[0] < 50);
});

test('broken leg plates slow her', () => {
  const den = denOf(IDS[6]);
  const w = newWidow(den);
  assert.equal(widowSpeed(w), WIDOW.speed);
  assert.equal(widowSpeed({ ...w, hp: [0, ...w.hp.slice(1)] }), WIDOW.speed * (1 - WIDOW.slowPerLeg));
  assert.equal(widowSpeed({ ...w, hp: [0, 0, ...w.hp.slice(2)] }), WIDOW.speed * (1 - 2 * WIDOW.slowPerLeg));
});

test('spiderlings: a landed strike calls a brood at most every broodCdMs, more for more present', () => {
  const den = denOf(IDS[7]);
  const one = [{ by: 'a', x: den.c[0] + 4, z: den.c[2] }];
  const three = [...one, { by: 'b', x: den.c[0] - 4, z: den.c[2] }, { by: 'c', x: den.c[0], z: den.c[2] + 4 }];
  for (const [present, n] of /** @type {const} */ ([[one, 2], [three, 4]])) {
    let w = until(awake(den, present), 'stuck', den, present);
    const r1 = widowMine(w, { nowMs: w.a + 1, part: 0, pts: 7, by: 'a', present: present.map((p) => p.by) });
    assert.ok(r1.events.includes(`brood:${n}`), JSON.stringify(r1.events));
    const r2 = widowMine(r1.w, { nowMs: w.a + 2, part: 0, pts: 7, by: 'a', present: present.map((p) => p.by) });
    assert.ok(!r2.events.some((e) => e.startsWith('brood:')));
    const r3 = widowMine(r2.w, { nowMs: w.a + 1 + WIDOW.broodCdMs, part: 0, pts: 7, by: 'a', present: present.map((p) => p.by) });
    if (w.a + 1 + WIDOW.broodCdMs < w.u) assert.ok(r3.events.some((e) => e.startsWith('brood:')));
  }
});

test('nobody in the mine for emptyResetMs puts her back to sleep, whole', () => {
  const den = denOf(IDS[8]);
  const present = [{ by: 'a', x: den.c[0] + 4, z: den.c[2] }];
  let w = until(awake(den, present), 'stuck', den, present);
  w = { ...w, hp: [3, 0, 40, 40, 200] };
  const seen = w.seen;
  assert.ok(seen > 0);
  let r = widowStep(w, { nowMs: seen + WIDOW.emptyResetMs - 1, den, present: [], anyone: false, roll: roller() });
  assert.notEqual(r.w.ph, 'sleep');
  r = widowStep(w, { nowMs: seen + WIDOW.emptyResetMs, den, present: [], anyone: true, roll: roller() });
  assert.equal(r.w.ph, 'sleep');
  assert.ok(r.events.includes('w:sleep'));
  assert.deepEqual(r.w.hp, [50, 50, 40, 40, 62]);
  assert.deepEqual(r.w.hit, []);
});

test('the pose is continuous through a charge and the same for any two clients at the same time', () => {
  const den = denOf(IDS[9]);
  const present = [{ by: 'a', x: den.c[0] + 7, z: den.c[2] - 2 }];
  let w = until(awake(den, present), 'charge', den, present);
  const before = widowPose(w, w.u - 1);
  const mid = widowPose(w, (w.a + w.u) / 2);
  assert.ok(Math.abs(mid.x - (w.fx + w.tx) / 2) < 1e-6 && Math.abs(mid.z - (w.fz + w.tz) / 2) < 1e-6);
  assert.deepEqual(widowPose(JSON.parse(JSON.stringify(w)), (w.a + w.u) / 2), mid);
  const next = widowStep(w, { nowMs: w.u, den, present, anyone: true, roll: roller() }).w;
  const after = widowPose(next, next.a);
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 0.05);
  assert.equal(after.ph, 'stuck');
});

const F = new Float64Array(1), U = new BigUint64Array(F.buffer);
const ulp = (/** @type {number} */ x, /** @type {number} */ dir) => { if (!Number.isFinite(x) || x === 0) return x; F[0] = x; U[0] = dir > 0 ? U[0] + 1n : U[0] - 1n; return F[0]; };
const INEXACT = ['sin', 'cos', 'tan', 'atan', 'atan2', 'asin', 'acos', 'hypot', 'pow', 'exp', 'log', 'cbrt'];
function nudged(/** @type {number} */ dir, /** @type {() => any} */ fn) {
  const M = /** @type {Record<string, Function>} */ (/** @type {unknown} */ (Math));
  const real = Object.fromEntries(INEXACT.map((n) => [n, M[n]]));
  for (const n of INEXACT) M[n] = (/** @type {number[]} */ ...a) => ulp(real[n](...a), dir);
  try { return fn(); } finally { Object.assign(M, real); }
}

test('the fight is the same in every engine', () => {
  const fight = () => {
    const den = denOf(IDS[10]);
    const present = [{ by: 'a', x: den.c[0] + 5.3, z: den.c[2] - 2.1 }, { by: 'b', x: den.c[0] - 8.7, z: den.c[2] + 1.9 }];
    let w = awake(den, present);
    const roll = roller(11);
    for (let i = 0; i < 200; i++) {
      w = widowStep(w, { nowMs: w.u, den, present, anyone: true, roll }).w;
      if (w.ph === 'stuck') w = widowMine(w, { nowMs: w.a + 50, part: widowCoreOpen(w) ? 4 : w.hp.findIndex((h) => h > 0), pts: 7, by: 'a', present: ['a', 'b'] }).w;
      if (w.ph === 'dead') break;
    }
    return JSON.stringify([den, w]);
  };
  const plain = fight();
  assert.equal(nudged(1, fight), plain);
  assert.equal(nudged(-1, fight), plain);
});

/** Seconds from her waking to her death with `n` miners standing still, each landing every act of a window. */
function fightSeconds(/** @type {number} */ id, /** @type {number} */ n, /** @type {number} */ seed) {
  const den = denOf(id), roll = roller(seed), spots = roller(seed + 7);
  const present = Array.from({ length: n }, (_, i) => {
    const a = spots() * 2 * Math.PI, d = Math.sqrt(spots()) * (den.r - 3);
    return { by: `p${i}`, x: den.c[0] + Math.cos(a) * d, z: den.c[2] + Math.sin(a) * d };
  });
  const by = present.map((p) => p.by), acts = Math.floor(WIDOW.stuckMs / WIDOW.actMs);
  let w = widowStep(newWidow(den), { nowMs: T0, den, present, anyone: true, roll }).w;
  for (let guard = 0; guard < 20000 && w.ph !== 'dead'; guard++) {
    if (w.ph === 'stuck') {
      for (let k = 1; k <= acts && w.ph !== 'dead'; k++) {
        for (const p of present) {
          const part = WIDOW_PARTS.find((q) => w.hp[q.id] > 0 && (q.kind !== 'core' || widowCoreOpen(w)));
          if (!part || w.ph === 'dead') break;
          const r = widowMine(w, { nowMs: w.a + k * WIDOW.actMs - 1, part: part.id, pts: 7, by: p.by, present: by });
          assert.equal(r.error, undefined);
          w = r.w;
        }
      }
      if (w.ph === 'dead') break;
    }
    w = widowStep(w, { nowMs: w.u, den, present, anyone: true, roll }).w;
  }
  assert.equal(w.ph, 'dead');
  return (w.u - T0) / 1000;
}

test('pacing: one to three miners can clear in five minutes', () => {
  for (const [i, id] of IDS.slice(0, 12).entries()) {
    const three = fightSeconds(id, 3, 11 + i), two = fightSeconds(id, 2, 21 + i), one = fightSeconds(id, 1, 31 + i);
    assert.ok(three >= 180 && three <= 300, `${id}: three miners ${three.toFixed(0)} s`);
    assert.ok(two <= 300, `${id}: two miners ${two.toFixed(0)} s`);
    assert.ok(one <= 300, `${id}: one miner ${one.toFixed(0)} s`);
  }
});

// BUNNYFALL (2026-12-03, cavern boss): her receipts pay for the parts each miner landed on (Task 5's `p`).
test('she keeps, per miner, which parts they landed a blow on', () => {
  const den = denOf(IDS[0]);
  let w = until(awake(den, [{ by: 'a', x: den.c[0], z: den.c[2] }]), 'stuck', den, [{ by: 'a', x: den.c[0], z: den.c[2] }]);
  assert.deepEqual(newWidow(den).pm, {});
  for (const [by, part] of [['a', 0], ['a', 0], ['b', 1], ['a', 2]]) w = widowMine(w, { nowMs: w.a + 1, part: /** @type {number} */ (part), pts: 5, by: String(by), present: [] }).w;
  assert.deepEqual(w.pm, { a: 0b101, b: 0b10 });
  // a refused blow records nothing
  assert.deepEqual(widowMine(w, { nowMs: w.a + 1, part: 4, pts: 5, by: 'c', present: [] }).w.pm, { a: 0b101, b: 0b10 });
});

// BUNNYFALL (2026-12-03, cavern boss, final review): the relay's gap between one account's claims is shorter than the
// fastest honest act (every strike on a glint: ceil(need / 2) swings, the first at once), so a quick miner is never
// refused `slow`; `actMs` stays the typical act the pacing above is tuned on.
test('the relay\'s gap between claims is shorter than the fastest honest act', async () => {
  const { MINE_ACT, strikesFor } = await import('../src/net/professionLaw.js');
  const fastest = (Math.ceil(strikesFor(5) / 2) - 1) * MINE_ACT.swingS * 1000;
  assert.ok(Number.isSafeInteger(WIDOW.gapMs) && WIDOW.gapMs > 0 && WIDOW.gapMs < fastest - 200, `${WIDOW.gapMs} vs ${fastest}`);
  assert.equal(WIDOW.hitMax, strikesFor(5) + 1);
});
