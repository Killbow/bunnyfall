import test from 'node:test';
import assert from 'node:assert/strict';
import { bossSoloHealth } from '../src/combat/balance/foes.js';
import {
  EF_BOSS_PHASES, EF_ARRIVE_MS, EF_SKY_MS, EF_CRASH_MS, EF_HOP_MS, EF_RISE_AT,
  engineBossHp, newEngineBoss, stepEngineBoss, engineBossHurts, engineBossTake,
} from '../src/net/engineFall/engineBossLaw.js';
import { EF_CIRCLE_R } from '../src/net/engineFall/engineFallLaw.js';
import {
  EF_SHARD_Y, EF_SHARD_R, EF_SHARD_V_MAX, EF_WARN_MS, EF_SHARD_HIT, EF_RUN_V, EF_NODES, EF_SLAM_HIT_MS,
  ENGINE_PATTERNS, skyCasts, shardsAt, shardHits, warningOf, dangersAt, castFireAt, castEndMs, nodeAt,
} from '../src/net/engineFall/enginePatterns.js';

const mk = () => newEngineBoss({ lv: 30, n: 2, seed: 7 }, 1000);
/** Step to the first ground phase. */
function toGround(b) {
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground');
}

test('solo health is the solo share', () => {
  assert.equal(engineBossHp(30, 1), bossSoloHealth(30, true));
});
test('more fighters, more health', () => {
  assert.ok(engineBossHp(30, 4) > engineBossHp(30, 1));
});
test('new boss starts arriving at full health', () => {
  const b = mk();
  assert.deepEqual([b.ph, b.at, b.sky, b.rose], ['arrive', 1000, 0, [false, false]]);
  assert.equal(b.hp, b.max);
  assert.equal(b.max, engineBossHp(30, 2));
  assert.ok(EF_BOSS_PHASES.includes(b.ph));
});
test('arrive, sky, crash, ground in order, casts set at sky start', () => {
  const b = mk();
  const calls = [];
  const cf = (s, seed, now) => { calls.push([s, seed, now]); return [{ s }]; };
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS - 1, cf);
  assert.equal(b.ph, 'arrive');
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS, cf);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 1);
  assert.deepEqual(b.casts, [{ s: 1 }]);
  assert.deepEqual(calls, [[1, 7, 1000 + EF_ARRIVE_MS]]);
  stepEngineBoss(b, b.at + EF_SKY_MS, cf);
  assert.equal(b.ph, 'crash');
  stepEngineBoss(b, b.at + EF_CRASH_MS, cf);
  assert.equal(b.ph, 'ground');
});
test('coarse step catches up without drift', () => {
  const b = mk();
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS + EF_SKY_MS + 5);
  assert.equal(b.ph, 'crash');
  assert.equal(b.at, 1000 + EF_ARRIVE_MS + EF_SKY_MS);
});
test('no damage in the sky', () => {
  const b = mk();
  assert.equal(engineBossHurts(b), false);
  assert.equal(engineBossTake(b, 100), 0);
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  assert.equal(engineBossTake(b, 100), 0);
  assert.equal(b.hp, b.max);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  assert.equal(engineBossHurts(b), true);
  assert.equal(engineBossTake(b, 100), 100);
});
test('rises at two thirds and one third, once each', () => {
  const b = mk();
  toGround(b);
  b.hp = Math.floor(b.max * EF_RISE_AT[0]);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 2);
  b.hp = b.max; // healed past the mark
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground');
  b.hp = Math.floor(b.max * 0.5);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 2);
  b.hp = Math.floor(b.max / 3);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 3);
  assert.deepEqual(b.rose, [true, true]);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  b.hp = 1;
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 3);
});
test('a mark crossed in the crash rises after the crash', () => {
  const b = mk();
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  engineBossTake(b, Math.ceil(b.max * 0.4));
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'crash');
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 2);
});
test('both marks at once rise one sky at a time', () => {
  const b = mk();
  toGround(b);
  b.hp = 1;
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.sky, 2);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 2); // the second mark was not crossed in the crash
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 3);
});
test('damage is clamped, ignores junk, and zero is fallen for good', () => {
  const b = mk();
  toGround(b);
  assert.equal(engineBossTake(b, NaN), 0);
  assert.equal(engineBossTake(b, -5), 0);
  assert.equal(engineBossTake(b, Infinity), 0);
  assert.equal(engineBossTake(b, b.max + 999), b.max);
  assert.equal(b.hp, 0); assert.equal(b.ph, 'fallen');
  assert.equal(engineBossHurts(b), false);
  stepEngineBoss(b, b.at + 10 * EF_SKY_MS);
  assert.equal(b.ph, 'fallen');
});
test('ground spot hops every EF_HOP_MS and never stays put', () => {
  const b = mk();
  toGround(b);
  assert.ok(b.spot >= 0 && b.spot <= 3);
  let last = b.spot;
  const at = b.at;
  for (let i = 1; i <= 12; i++) {
    stepEngineBoss(b, at + i * EF_HOP_MS);
    assert.equal(b.ph, 'ground');
    assert.notEqual(b.spot, last);
    assert.ok(b.spot >= 0 && b.spot <= 3);
    last = b.spot;
  }
});
test('same seed, same run', () => {
  const run = () => {
    const b = mk(); toGround(b);
    for (let i = 1; i <= 5; i++) stepEngineBoss(b, b.at + EF_HOP_MS);
    return JSON.stringify(b);
  };
  assert.equal(run(), run());
});
test('survives a JSON round trip mid-fight', () => {
  const b = mk();
  toGround(b);
  b.hp = Math.floor(b.max * 0.6);
  stepEngineBoss(b, b.at + 1, () => [{ x: 1 }]);
  const c = JSON.parse(JSON.stringify(b));
  assert.deepEqual(c, b);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(c, c.at + EF_SKY_MS);
  assert.deepEqual(c, b);
});

// ---- Shard patterns (Task 5) ----

const KEYS = ['ring', 'spiral', 'lanes', 'aimed', 'slam'];
const SKY0 = 50_000;
const SEEDS = Array.from({ length: 20 }, (_, i) => 1000 + i * 7919);
/** Aims the relay might fill in: none (seeded), the centre, the edge, and halfway out. */
const AIMS = [
  () => null,
  () => ({ x: 0, z: 0 }),
  (c) => { const a = (c.seed % 360) * Math.PI / 180; return { x: EF_CIRCLE_R * Math.cos(a), z: EF_CIRCLE_R * Math.sin(a) }; },
  (c) => { const a = (c.seed % 97) * 0.37; return { x: 10 * Math.cos(a), z: 10 * Math.sin(a) }; },
];
const withAim = (casts, f) => casts.map((c) => ('aim' in c ? { ...c, aim: f(c) } : c));
/** One cast of each key from each node, under each aim. */
function sampleCasts() {
  const out = [];
  for (const key of KEYS) for (let node = 0; node < EF_NODES; node++) for (const f of AIMS) {
    const c = { key, at: 1000, seed: 77 + node * 13, node };
    out.push(key === 'aimed' || key === 'slam' ? { ...c, aim: f(c) } : c);
  }
  return out;
}

test('pattern constants are the agreed values', () => {
  assert.deepEqual([EF_SHARD_Y, EF_SHARD_R, EF_SHARD_V_MAX, EF_WARN_MS, EF_SHARD_HIT, EF_RUN_V], [1.3, 0.35, 6, 900, 0.08, 7.6]);
  assert.deepEqual(Object.keys(ENGINE_PATTERNS).sort(), [...KEYS].sort());
  assert.equal(EF_NODES, 8);
});
test('patterns are deterministic', () => {
  for (const c of sampleCasts()) {
    const t = castFireAt(c) + 1234;
    assert.deepEqual(shardsAt(c, t), shardsAt(JSON.parse(JSON.stringify(c)), t));
    assert.deepEqual(warningOf(c, c.at + 10), warningOf({ ...c }, c.at + 10));
  }
  for (const sky of [1, 2, 3]) assert.deepEqual(skyCasts(sky, 42, SKY0), skyCasts(sky, 42, SKY0));
  assert.notDeepEqual(skyCasts(3, 42, SKY0), skyCasts(3, 43, SKY0));
});
test('sky casts are plain, seeded and fit inside the sky phase', () => {
  for (const sky of [1, 2, 3]) for (const seed of SEEDS) {
    const casts = skyCasts(sky, seed, SKY0);
    assert.ok(casts.length > 0);
    assert.deepEqual(JSON.parse(JSON.stringify(casts)), casts);
    let prev = -Infinity;
    for (const c of casts) {
      assert.ok(KEYS.includes(c.key), c.key);
      assert.ok(Number.isInteger(c.node) && c.node >= 0 && c.node < EF_NODES);
      assert.ok(Number.isInteger(c.at) && Number.isInteger(c.seed));
      assert.ok(c.at >= SKY0 && castEndMs(c) <= SKY0 + EF_SKY_MS, `${c.key} at ${c.at - SKY0}`);
      assert.ok(c.at >= prev); prev = c.at;
      if (c.key === 'aimed' || c.key === 'slam') assert.equal(c.aim, null);
      else assert.ok(!('aim' in c));
    }
  }
});
test('each sky is denser than the last, and later skies mix keys', () => {
  const mean = (sky) => SEEDS.reduce((s, seed) => s + skyCasts(sky, seed, SKY0).length, 0) / SEEDS.length;
  assert.ok(mean(2) > mean(1) && mean(3) > mean(2), `${mean(1)} ${mean(2)} ${mean(3)}`);
  for (const sky of [2, 3]) {
    let overlaps = 0;
    for (const seed of SEEDS) {
      const casts = skyCasts(sky, seed, SKY0);
      assert.ok(new Set(casts.map((c) => c.key)).size >= 3);
      for (let i = 1; i < casts.length; i++) if (casts[i].at < castEndMs(casts[i - 1])) overlaps++;
    }
    assert.ok(overlaps > SEEDS.length, `sky ${sky} overlaps ${overlaps}`);
  }
});
test('no shard faster than the cap', () => {
  const casts = [...sampleCasts(), ...[1, 2, 3].flatMap((sky) => skyCasts(sky, 5, SKY0))];
  for (const c of casts) {
    let prev = new Map();
    for (let t = castFireAt(c); t <= castEndMs(c); t += 100) {
      const now = new Map(shardsAt(c, t).map((s) => [s.i, s]));
      for (const [i, s] of now) {
        const p = prev.get(i);
        if (p) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) <= EF_SHARD_V_MAX * 0.1 + 1e-9, `${c.key} shard ${i}`);
      }
      prev = now;
    }
  }
});
test('shards fly out from their node, stay low and are gone past the circle', () => {
  for (const c of sampleCasts()) {
    if (c.key === 'slam') { assert.deepEqual(shardsAt(c, castFireAt(c) + 50), []); continue; }
    assert.deepEqual(shardsAt(c, castFireAt(c) - 1), []);
    const n = nodeAt(c.node);
    assert.ok(Math.abs(Math.hypot(n.x, n.z) - 2) < 1e-9);
    const first = shardsAt(c, castFireAt(c));
    assert.ok(first.length > 0, c.key);
    for (const s of first) assert.ok(Math.hypot(s.x - n.x, s.z - n.z) < 1e-9);
    for (let t = castFireAt(c); t <= castEndMs(c) + 500; t += 250) {
      for (const s of shardsAt(c, t)) assert.ok(Math.hypot(s.x, s.z) <= EF_CIRCLE_R + 2 + 1e-9);
    }
    assert.deepEqual(shardsAt(c, castEndMs(c) + 1), []);
  }
});
test('shardHits agrees with the shards it draws', () => {
  for (const c of sampleCasts()) {
    if (c.key === 'slam') continue;
    const t = castFireAt(c) + 700;
    for (const s of shardsAt(c, t)) {
      assert.equal(shardHits(c, t, { x: s.x + EF_SHARD_R * 0.9, z: s.z }), true);
    }
    const far = { x: 500, z: 500 };
    assert.equal(shardHits(c, t, far), false);
    assert.deepEqual(dangersAt(c, t), shardsAt(c, t).map(({ x, z }) => ({ x, z, r: EF_SHARD_R })));
  }
});
test('aimed bursts fly at the aim', () => {
  const c = { key: 'aimed', at: 0, seed: 9, node: 2, aim: { x: 15, z: -4 } };
  const n = nodeAt(2);
  const want = Math.atan2(-4 - n.z, 15 - n.x);
  const shards = shardsAt(c, castFireAt(c) + 1000);
  assert.ok(shards.length > 0);
  for (const s of shards) {
    const d = Math.atan2(s.z - n.z, s.x - n.x) - want;
    assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.5);
  }
});
test('slam hurts inside its disc for one step, after its mark', () => {
  const c = { key: 'slam', at: 0, seed: 3, node: 0, aim: { x: 5, z: 5 } };
  const hit = castFireAt(c);
  assert.equal(shardHits(c, hit - 1, { x: 5, z: 5 }), false);
  assert.equal(shardHits(c, hit, { x: 5, z: 5 }), true);
  assert.equal(shardHits(c, hit + EF_SLAM_HIT_MS - 1, { x: 6.5, z: 6.5 }), true);
  assert.equal(shardHits(c, hit + EF_SLAM_HIT_MS, { x: 5, z: 5 }), false);
  assert.equal(shardHits(c, hit, { x: 5, z: 10 }), false);
  const [mark] = warningOf(c, hit - EF_WARN_MS);
  assert.deepEqual([mark.x, mark.z], [5, 5]);
  assert.ok(mark.r >= 2.5 && mark.r <= 3.5);
  const free = { key: 'slam', at: 0, seed: 3, node: 0, aim: null };
  const [m2] = warningOf(free, 10);
  assert.ok(Math.hypot(m2.x, m2.z) <= EF_CIRCLE_R);
  assert.equal(shardHits(free, hit, m2), true);
});
test('warnings come first', () => {
  const casts = [
    ...sampleCasts(),
    ...[1, 2, 3].flatMap((sky) => SEEDS.flatMap((seed) => withAim(skyCasts(sky, seed, SKY0), AIMS[seed % AIMS.length]))),
  ].filter((c) => c.key === 'lanes' || c.key === 'slam');
  assert.ok(casts.length > 50);
  for (const c of casts) {
    // The first instant anything of this cast can hurt.
    let first = null;
    for (let t = c.at; t <= castEndMs(c) && first == null; t += 10) if (dangersAt(c, t).length) first = t;
    assert.ok(first != null);
    assert.equal(warningOf(c, c.at - 1), null);
    for (let t = first - EF_WARN_MS; t < first; t += 50) {
      const w = warningOf(c, t);
      assert.ok(w && w.length > 0, `${c.key} unmarked ${first - t} ms before it hurts`);
    }
  }
});
test('lane shards stay on their marked lanes, and the marks stay while they fly', () => {
  for (const c of sampleCasts().filter((k) => k.key === 'lanes')) {
    const before = warningOf(c, castFireAt(c) - 1);
    for (let t = castFireAt(c); t <= castEndMs(c); t += 100) {
      const marks = warningOf(c, t);
      assert.deepEqual(marks, before);
      for (const s of shardsAt(c, t)) {
        if (Math.hypot(s.x, s.z) > EF_CIRCLE_R) continue; // past the circle, nobody stands there
        assert.ok(marks.some((m) => Math.hypot(s.x - m.x, s.z - m.z) <= m.r), 'shard off its marks');
      }
    }
  }
});

// The way-out search. A 0.25 m grid clipped to the circle, as one bitset row per grid row. Every 100 ms each start
// cell's reachable set grows by EF_RUN_V * 0.1 s (a disc stencil), then loses every cell a danger touches at the
// step's start, middle or end (so neither a shard nor the runner can slip through between samples), each danger
// widened by half a cell so the grid cannot sneak between shards.
const WO_H = 0.25;
const WO_DT = 100;
const WO_N = Math.round((2 * EF_CIRCLE_R) / WO_H) + 1; // cells across
const WO_WORDS = Math.ceil(WO_N / 32); // 32-bit words per row
const WO_LEN = WO_N * WO_WORDS;
const woInside = new Int32Array(WO_LEN);
for (let iz = 0; iz < WO_N; iz++) for (let ix = 0; ix < WO_N; ix++) {
  const x = -EF_CIRCLE_R + ix * WO_H, z = -EF_CIRCLE_R + iz * WO_H;
  if (x * x + z * z <= EF_CIRCLE_R * EF_CIRCLE_R) woInside[iz * WO_WORDS + (ix >> 5)] |= 1 << (ix & 31);
}
const WO_REACH = (EF_RUN_V * WO_DT) / 1000 / WO_H; // cells per step
const WO_K = Math.floor(WO_REACH);
const WO_W = Array.from({ length: WO_K + 1 }, (_, dy) => Math.floor(Math.sqrt(WO_REACH * WO_REACH - dy * dy)));
const WO_WS = [...new Set(WO_W)];
/** 17 start cells: the centre, eight halfway out and eight at the edge, where the arrival slam throws everyone. */
const WO_STARTS = [[0, 0]];
for (const r of [10, 19]) for (let k = 0; k < 8; k++) WO_STARTS.push([r * Math.cos((k + r) * Math.PI / 4), r * Math.sin((k + r) * Math.PI / 4)]);

const woSet = (b, ix, iz) => { b[iz * WO_WORDS + (ix >> 5)] |= 1 << (ix & 31); };
function woStamp(b, x, z, r) {
  const ix0 = Math.max(0, Math.ceil((x - r + EF_CIRCLE_R) / WO_H)), ix1 = Math.min(WO_N - 1, Math.floor((x + r + EF_CIRCLE_R) / WO_H));
  const iz0 = Math.max(0, Math.ceil((z - r + EF_CIRCLE_R) / WO_H)), iz1 = Math.min(WO_N - 1, Math.floor((z + r + EF_CIRCLE_R) / WO_H));
  for (let iz = iz0; iz <= iz1; iz++) {
    const dz = -EF_CIRCLE_R + iz * WO_H - z;
    for (let ix = ix0; ix <= ix1; ix++) {
      const dx = -EF_CIRCLE_R + ix * WO_H - x;
      if (dx * dx + dz * dz <= r * r) woSet(b, ix, iz);
    }
  }
}
const woPop = (v) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24); };
/** Rows z0..z1 of `s`, each widened by `w` cells both ways, into `out`. */
function woWiden(s, w, out, z0, z1) {
  for (let iz = z0; iz <= z1; iz++) {
    const o = iz * WO_WORDS;
    for (let j = 0; j < WO_WORDS; j++) {
      const c = s[o + j], lo = j > 0 ? s[o + j - 1] : 0, hi = j < WO_WORDS - 1 ? s[o + j + 1] : 0;
      let v = c;
      for (let k = 1; k <= w; k++) v |= (c << k) | (lo >>> (32 - k)) | (c >>> k) | (hi << (32 - k));
      out[o + j] = v;
    }
  }
}
/** dangers(t) → Array<{x,z,r}>. Returns null when every start keeps a way out, else when and where one ran out. */
function wayOut(dangers, t0, t1) {
  let groups = WO_STARTS.map((p) => {
    const s = new Int32Array(WO_LEN), iz = Math.round((p[1] + EF_CIRCLE_R) / WO_H);
    woSet(s, Math.round((p[0] + EF_CIRCLE_R) / WO_H), iz);
    return { starts: [p], s, n: 1, z0: iz, z1: iz };
  });
  const blocked = new Int32Array(WO_LEN);
  const wide = new Map(WO_WS.map((w) => [w, new Int32Array(WO_LEN)]));
  const byDy = WO_W.map((w) => wide.get(w)); // the widened rows to read |dy| rows away
  for (let t = t0 + WO_DT; t <= t1; t += WO_DT) {
    blocked.fill(0);
    for (const tt of [t - WO_DT, t - WO_DT / 2, t]) for (const d of dangers(tt)) woStamp(blocked, d.x, d.z, d.r + WO_H / 2);
    for (const g of groups) {
      for (const [w, out] of wide) woWiden(g.s, w, out, g.z0, g.z1);
      const next = new Int32Array(WO_LEN);
      let n = 0, z0 = WO_N, z1 = -1;
      for (let iz = Math.max(0, g.z0 - WO_K); iz <= Math.min(WO_N - 1, g.z1 + WO_K); iz++) {
        const a = Math.max(g.z0, iz - WO_K), b = Math.min(g.z1, iz + WO_K);
        let rowN = 0;
        for (let j = 0; j < WO_WORDS; j++) {
          let v = 0;
          for (let zz = a; zz <= b; zz++) v |= byDy[zz > iz ? zz - iz : iz - zz][zz * WO_WORDS + j];
          const i = iz * WO_WORDS + j;
          v &= woInside[i] & ~blocked[i];
          next[i] = v; rowN += woPop(v);
        }
        if (rowN) { n += rowN; if (iz < z0) z0 = iz; z1 = iz; }
      }
      Object.assign(g, { s: next, n, z0, z1 });
      if (n === 0) return { t: t - t0, start: g.starts[0] };
    }
    // A set holding another set's every cell can be dropped: if the smaller one keeps a way out, so does it.
    groups.sort((a, b) => a.n - b.n);
    const kept = [];
    for (const g of groups) {
      const sub = kept.find((k) => k.z0 >= g.z0 && k.z1 <= g.z1 && k.s.every((v, i) => (v & ~g.s[i]) === 0));
      if (sub) sub.starts.push(...g.starts); else kept.push(g);
    }
    groups = kept;
  }
  return null;
}
const castDangers = (casts) => (t) => {
  const out = [];
  for (const c of casts) if (t >= c.at && t <= castEndMs(c)) out.push(...dangersAt(c, t));
  return out;
};

test('the way-out search catches a trap', () => {
  // A gapless wall of shards: whoever is outside it when it fires is pushed to the edge and hit.
  const wall = (t) => {
    if (t < 1000) return [];
    const r = 1 + 4 * (t - 1000) / 1000;
    if (r > EF_CIRCLE_R + 2) return [];
    return Array.from({ length: 240 }, (_, k) => ({ x: r * Math.cos(k * Math.PI / 120), z: r * Math.sin(k * Math.PI / 120), r: EF_SHARD_R }));
  };
  assert.notEqual(wayOut(wall, 0, 8000), null);
  // A slam over the whole circle with no time to run.
  assert.notEqual(wayOut((t) => (t === 500 ? [{ x: 0, z: 0, r: EF_CIRCLE_R + 1 }] : []), 0, 1000), null);
  assert.equal(wayOut(() => [], 0, 2000), null);
});
// What a player faces: a whole sky phase's casts together, from every start cell, under every aim.
test('every cast leaves a way out', () => {
  for (const sky of [1, 2, 3]) for (const seed of SEEDS.slice(0, 12)) for (const [a, f] of AIMS.entries()) {
    const out = wayOut(castDangers(withAim(skyCasts(sky, seed, SKY0), f)), SKY0, SKY0 + EF_SKY_MS);
    assert.equal(out, null, `sky ${sky} seed ${seed} aim ${a}: no way out at ${out?.t} ms from ${out?.start}`);
  }
});
// Each key alone, cast at every slot of a sky's timing (pairs included), so no key leans on the others for gaps.
test('each pattern alone leaves a way out', () => {
  for (const key of KEYS) for (const sky of [1, 2, 3]) for (const seed of SEEDS.slice(0, 6)) {
    const aim = key === 'aimed' || key === 'slam' ? AIMS[seed % AIMS.length] : null;
    const casts = skyCasts(sky, seed, SKY0).map((c) => ({ key, at: c.at, seed: c.seed, node: c.node, ...(aim ? { aim: aim(c) } : {}) }));
    const out = wayOut(castDangers(casts), SKY0, SKY0 + EF_SKY_MS + 8000);
    assert.equal(out, null, `${key} sky ${sky} seed ${seed}: no way out at ${out?.t} ms from ${out?.start}`);
  }
});
