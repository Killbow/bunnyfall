import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EF_EVERY_MS, EF_PHASE_MS, EF_GATHER_MS, EF_BREAK_MS, EF_LOST_MS, engineTimes, engineFallN, medianLevel, engineCinders, engineFallRuns, engineWaveSize,
} from '../src/net/engineFall/engineFallLaw.js';
import { starWaveSize } from '../src/net/starfall/starfallLaw.js';
import { contentOn } from '../src/mods/contentOff.js';
import {
  EF_PHASES, EF_SILENT_MS, newEngineLedger, engineEnrolOpen, foldEngineWord, stepEngine, engineEarned,
} from '../src/net/engineFall/engineLedgerLaw.js';

test('falls land every two hours at half past', () => {
  const t = engineTimes(5);
  assert.equal(t.fallAt % EF_EVERY_MS, EF_PHASE_MS);
  assert.equal(t.fallAt - t.omenAt, 600_000);
  assert.equal(t.closeAt - t.fallAt, 1_800_000);
  assert.equal(engineFallN(t.omenAt), 5);
  assert.equal(engineFallN(t.closeAt - 1), 5);
});
test('between windows the next fall to come is named', () => {
  const t = engineTimes(5);
  assert.equal(engineFallN(t.closeAt), 6);
  assert.equal(engineFallN(t.omenAt - 1), 5);
});
test('median level is exact, lower middle, clamped', () => {
  assert.equal(medianLevel([12, 45, 38, 36, 40]), 38);
  assert.equal(medianLevel([10, 20, 30, 40]), 20);
  assert.equal(medianLevel([90]), 60);
  assert.equal(medianLevel([]), 1);
});
test('cinders pay per wave and for the boss', () => {
  assert.equal(engineCinders({ waves: 4, boss: true }), 22);
  assert.equal(engineCinders({ waves: 2, boss: false }), 6);
});
test('the switch is read from contentOff.js and wave size is Starfall\'s', () => {
  assert.equal(engineFallRuns(0), contentOn('engineFall'));
  assert.equal(engineWaveSize(2, 3), starWaveSize(2, 3));
});

// ---- Task 2: fall ledger law ----
const T0 = engineTimes(3).fallAt;
const fresh = () => newEngineLedger({ n: 3, px: 10, py: 20 }, T0);
/** every listed account says `here` at nowMs */
const hail = (led, accts, nowMs) => { for (const a of accts) foldEngineWord(led, a, { k: 'here' }, nowMs); };
/** run the clock from `from` to `to` in 5 s strides, the listed accounts speaking each stride */
function run(led, accts, from, to) {
  for (let t = from; t <= to; t += 5000) { hail(led, accts, t); stepEngine(led, t); }
}

test('phases are named', () => {
  assert.deepEqual(EF_PHASES, ['waiting', 'gather', 'wave', 'break', 'boss', 'held', 'lost', 'faded']);
  assert.equal(EF_SILENT_MS, 15_000);
});
test('enrolment only while the circle is open', () => {
  const led = fresh();
  assert.equal(engineEnrolOpen(led), true);
  assert.equal(foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0), true);
  run(led, ['a'], T0, T0 + EF_GATHER_MS);
  assert.equal(led.ph, 'wave');
  assert.equal(engineEnrolOpen(led), false);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0 + EF_GATHER_MS + 1000), false);
  assert.equal(led.fighters.b, undefined);
  foldEngineWord(led, 'a', { k: 'clear', w: 1 }, T0 + EF_GATHER_MS + 2000);
  assert.equal(led.ph, 'break');
  assert.equal(engineEnrolOpen(led), true);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0 + EF_GATHER_MS + 3000), true);
  assert.equal(led.fighters.b.in, true);
});
test('gathering starts at the first entrant and lasts 60 s', () => {
  const led = fresh();
  assert.equal(led.ph, 'waiting');
  const t = T0 + 5000;
  foldEngineWord(led, 'a', { k: 'in', lv: 10 }, t);
  assert.equal(led.ph, 'gather');
  assert.equal(led.owner, 'a');
  run(led, ['a'], t, t + EF_GATHER_MS - 5000);
  hail(led, ['a'], t + EF_GATHER_MS - 1);
  stepEngine(led, t + EF_GATHER_MS - 1);
  assert.equal(led.ph, 'gather');
  hail(led, ['a'], t + EF_GATHER_MS);
  stepEngine(led, t + EF_GATHER_MS);
  assert.equal(led.ph, 'wave');
  assert.equal(led.w, 1);
  assert.equal(led.firstWaveAt, t + EF_GATHER_MS);
  assert.equal(led.wz, engineWaveSize(1, 1));
});
test('wave level is the median of fighters still in', () => {
  const led = fresh();
  const who = { a: 12, b: 45, c: 38, d: 36, e: 40 };
  for (const [a, lv] of Object.entries(who)) foldEngineWord(led, a, { k: 'in', lv }, T0);
  const w1 = T0 + EF_GATHER_MS;
  run(led, Object.keys(who), T0, w1);
  assert.equal(led.w, 1);
  assert.equal(led.lv, 38);
  foldEngineWord(led, 'a', { k: 'clear', w: 1 }, w1 + 1000);
  foldEngineWord(led, 'b', { k: 'out' }, w1 + 2000);
  assert.equal(led.fighters.b.in, false);
  run(led, ['a', 'c', 'd', 'e'], w1 + 5000, w1 + 25_000);
  assert.equal(led.w, 2);
  assert.equal(led.ph, 'wave');
  assert.equal(led.lv, 36);
  assert.equal(led.wz, engineWaveSize(2, 4));
});
test('a silent fighter drops out and the fall does not stall', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0);
  const w1 = T0 + EF_GATHER_MS;
  run(led, ['a', 'b'], T0, w1);
  assert.equal(led.ph, 'wave');
  run(led, ['b'], w1 + 5000, w1 + 30_000);
  assert.equal(led.fighters.a.in, false);
  assert.equal(led.fighters.b.in, true);
  assert.equal(led.owner, 'b');
  stepEngine(led, w1 + 30_000 + EF_SILENT_MS);
  assert.equal(led.fighters.b.in, false);
  assert.equal(led.ph, 'lost');
});
test('before the first wave a step out or silence only removes the fighter, who may come back', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0);
  // Silence in the gather: removed, not out for the fall
  run(led, ['b'], T0 + 5000, T0 + 20_000);
  assert.equal(led.fighters.a, undefined);
  assert.equal(led.ph, 'gather');
  assert.equal(led.owner, 'b');
  // The last one steps out: back to waiting, never lost
  assert.equal(foldEngineWord(led, 'b', { k: 'out' }, T0 + 21_000), true);
  assert.equal(led.fighters.b, undefined);
  assert.equal(led.ph, 'waiting');
  assert.equal(led.owner, '');
  stepEngine(led, T0 + 40_000);
  assert.equal(led.ph, 'waiting');
  // Both come back: the gather starts again from the first of them
  assert.equal(foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0 + 50_000), true);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 30 }, T0 + 51_000), true);
  assert.equal(led.ph, 'gather');
  assert.equal(led.at, T0 + 50_000);
  assert.equal(led.owner, 'a');
  // A lone fighter going silent through the gather leaves it waiting, never lost
  const solo = fresh();
  foldEngineWord(solo, 'a', { k: 'in', lv: 20 }, T0);
  stepEngine(solo, T0 + EF_SILENT_MS);
  assert.equal(solo.ph, 'waiting');
  assert.deepEqual(solo.fighters, {});
  assert.equal(foldEngineWord(solo, 'a', { k: 'in', lv: 20 }, T0 + EF_SILENT_MS + 1000), true);
  assert.equal(solo.ph, 'gather');
  // From the first wave on, a fighter who goes out stays out
  run(led, ['a', 'b'], T0 + 55_000, T0 + 50_000 + EF_GATHER_MS);
  assert.equal(led.ph, 'wave');
  foldEngineWord(led, 'b', { k: 'out' }, T0 + 50_000 + EF_GATHER_MS + 100);
  assert.equal(led.fighters.b.in, false);
  foldEngineWord(led, 'a', { k: 'clear', w: 1 }, T0 + 50_000 + EF_GATHER_MS + 200);
  assert.equal(led.ph, 'break');
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 30 }, T0 + 50_000 + EF_GATHER_MS + 300), false);
});
test('the owner is handed on when the owner leaves', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0 + 1000);
  foldEngineWord(led, 'c', { k: 'in', lv: 20 }, T0 + 2000);
  const w1 = T0 + EF_GATHER_MS;
  run(led, ['a', 'b', 'c'], T0 + 5000, w1);
  assert.equal(led.owner, 'a');
  hail(led, ['b'], w1 + 1000); hail(led, ['c'], w1 + 1500);
  foldEngineWord(led, 'a', { k: 'out' }, w1 + 2000);
  assert.equal(led.owner, 'c');
  assert.equal(foldEngineWord(led, 'a', { k: 'kill', w: 1 }, w1 + 3000), false);
  assert.equal(led.kills, 0);
  assert.equal(foldEngineWord(led, 'b', { k: 'kill', w: 1 }, w1 + 3000), false);
  assert.equal(foldEngineWord(led, 'c', { k: 'kill', w: 1 }, w1 + 3000), true);
  assert.equal(led.kills, 1);
  assert.equal(foldEngineWord(led, 'c', { k: 'kill', w: 2 }, w1 + 3500), false);
});
test('kills count the current wave only, from 0 at each wave start', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  const w1 = T0 + EF_GATHER_MS;
  run(led, ['a'], T0, w1);
  assert.equal(led.w, 1);
  assert.equal(led.kills, 0);
  for (let i = 0; i < led.wz; i++) assert.equal(foldEngineWord(led, 'a', { k: 'kill', w: 1 }, w1 + 1000 + i), true);
  assert.equal(led.kills, led.wz);
  assert.equal(foldEngineWord(led, 'a', { k: 'clear', w: 1 }, w1 + 2000), true);
  assert.equal(led.kills, led.wz, 'the break keeps the count of the wave just cleared');
  run(led, ['a'], w1 + 5000, w1 + 2000 + EF_BREAK_MS);
  hail(led, ['a'], w1 + 2000 + EF_BREAK_MS); stepEngine(led, w1 + 2000 + EF_BREAK_MS);
  assert.equal(led.ph, 'wave');
  assert.equal(led.w, 2);
  assert.equal(led.kills, 0);
  foldEngineWord(led, 'a', { k: 'kill', w: 2 }, w1 + 2000 + EF_BREAK_MS + 100);
  assert.equal(led.kills, 1);
});
test('lost 15 minutes after the first wave', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  const w1 = T0 + EF_GATHER_MS;
  run(led, ['a'], T0, w1 + EF_LOST_MS - 5000);
  assert.equal(led.ph, 'wave');
  hail(led, ['a'], w1 + EF_LOST_MS - 1);
  stepEngine(led, w1 + EF_LOST_MS - 1);
  assert.equal(led.ph, 'wave');
  hail(led, ['a'], w1 + EF_LOST_MS);
  stepEngine(led, w1 + EF_LOST_MS);
  assert.equal(led.ph, 'lost');
  assert.equal(foldEngineWord(led, 'a', { k: 'clear', w: 1 }, w1 + EF_LOST_MS + 1), false);
});
test('faded when nobody starts it before closeAt', () => {
  const led = fresh();
  const { closeAt } = engineTimes(3);
  stepEngine(led, closeAt - 1);
  assert.equal(led.ph, 'waiting');
  stepEngine(led, closeAt);
  assert.equal(led.ph, 'faded');
  assert.equal(foldEngineWord(led, 'a', { k: 'in', lv: 5 }, closeAt + 1), false);
});
test('earned counts waves cleared while in, boss only for fighters in at the kill', () => {
  const led = fresh();
  foldEngineWord(led, 'a', { k: 'in', lv: 20 }, T0);
  foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0);
  let t = T0 + EF_GATHER_MS;
  let crew = ['a', 'b'];
  run(led, crew, T0, t);
  for (let w = 1; w <= 4; w++) {
    if (w === 3) { foldEngineWord(led, 'b', { k: 'out' }, t + 500); crew = ['a']; }
    t += 1000;
    assert.equal(foldEngineWord(led, 'a', { k: 'clear', w }, t), true);
    assert.equal(led.ph, 'break');
    run(led, crew, t + 5000, t + EF_BREAK_MS);
    t += EF_BREAK_MS;
    assert.equal(led.ph, w < 4 ? 'wave' : 'boss');
  }
  assert.equal(led.w, 4);
  assert.equal(led.lv, 20);
  assert.equal(foldEngineWord(led, 'a', { k: 'fell' }, t + 1000), false, 'a player cannot fell it');
  assert.equal(led.ph, 'boss');
  hail(led, ['a'], t + 2000);
  assert.equal(foldEngineWord(led, null, { k: 'fell' }, t + 3000), true);
  assert.equal(led.ph, 'held');
  assert.deepEqual(engineEarned(led).sort((x, y) => x.acct.localeCompare(y.acct)), [
    { acct: 'a', waves: 4, boss: true },
    { acct: 'b', waves: 2, boss: false },
  ]);
});
test('bad levels are refused, good ones clamp, and one out after the first wave cannot re-enter', () => {
  const led = fresh();
  for (const lv of [NaN, Infinity, 'x', undefined, 12.5, null]) {
    assert.equal(foldEngineWord(led, 'z', { k: 'in', lv }, T0), false);
  }
  assert.equal(led.ph, 'waiting');
  assert.equal(foldEngineWord(led, 'a', { k: 'in', lv: 99 }, T0), true);
  assert.equal(led.fighters.a.lv, 60);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: -4 }, T0), true);
  assert.equal(led.fighters.b.lv, 1);
  run(led, ['a', 'b'], T0, T0 + EF_GATHER_MS);
  assert.equal(led.ph, 'wave');
  foldEngineWord(led, 'b', { k: 'out' }, T0 + EF_GATHER_MS + 1000);
  foldEngineWord(led, 'a', { k: 'clear', w: 1 }, T0 + EF_GATHER_MS + 1500);
  assert.equal(led.ph, 'break');
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0 + EF_GATHER_MS + 2000), false);
  assert.equal(led.fighters.b.in, false);
});
test('a round-tripped ledger keeps stepping the same way', () => {
  const a = fresh();
  foldEngineWord(a, 'a', { k: 'in', lv: 20 }, T0);
  foldEngineWord(a, 'b', { k: 'in', lv: 30 }, T0);
  run(a, ['a', 'b'], T0, T0 + EF_GATHER_MS + 10_000);
  const b = JSON.parse(JSON.stringify(a));
  assert.deepEqual(b, a);
  for (const led of [a, b]) {
    foldEngineWord(led, led.owner, { k: 'clear', w: 1 }, T0 + EF_GATHER_MS + 12_000);
    run(led, ['a', 'b'], T0 + EF_GATHER_MS + 15_000, T0 + EF_GATHER_MS + 30_000);
  }
  assert.deepEqual(b, a);
  assert.equal(a.w, 2);
});

import {
  EF_CALL_PX, EF_CALL_MS, EF_APART_PX, engineCandidateNear, engineTally, engineSpot, engineNativeOf, engineNear, validEngineCall,
} from '../src/net/engineFall/engineSiteLaw.js';
import { PIXEL_M } from '../src/net/gateLaw.js';
import { PIXEL_UNITS } from '../src/net/wire.js';

const pid = (px, py) => py * 1000 + px;
// Shaped as worldEvents/gateSite.js's scan: `byRegion` holds the wild pixels only (never a town pixel or its
// neighbour), and `townAt` is every pixel's nearest-town index.
const mkScan = (pixels, nearest = () => 3) => {
  const townAt = new Int32Array(1000 * 500).fill(-1);
  for (const [x, y] of pixels) townAt[pid(x, y)] = nearest(x, y);
  return { byRegion: new Map([[1, Int32Array.from(pixels.map(([x, y]) => pid(x, y)))]]), towns: [], townAt };
};

test('nearest candidate within four pixels, never a town', () => {
  // The town stands on 100,100 and its neighbour 101,100, so the scan holds neither.
  const scan = mkScan([[102, 100], [103, 100]]);
  assert.equal(EF_CALL_PX, 4);
  assert.equal(EF_CALL_MS, 60_000);
  assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, []), { px: 102, py: 100 });
  assert.deepEqual(engineCandidateNear(mkScan([[104, 96]]), 100, 100, 1, []), { px: 104, py: 96 });
});
test('a pixel is a candidate whichever town is its nearest', () => {
  for (const t of [0, 1, 7, 42]) assert.deepEqual(engineCandidateNear(mkScan([[101, 99]], () => t), 100, 100, 1, []), { px: 101, py: 99 });
});
test('no candidate beyond four pixels', () => {
  assert.equal(engineCandidateNear(mkScan([[105, 100], [100, 95]]), 100, 100, 1, []), null);
  assert.equal(engineCandidateNear(mkScan([]), 100, 100, 1, []), null);
});
test('avoids the live star and serpent sites', () => {
  const scan = mkScan([[100, 100], [102, 100], [104, 100]]);
  assert.equal(EF_APART_PX, 5);
  assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, [{ px: 100, py: 100 }]), null);
  assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, [{ px: 98, py: 100 }]), { px: 104, py: 100 });
});
test('equal-distance candidates tie-break the same way every time', () => {
  const scan = mkScan([[98, 100], [102, 100]]);
  const a = engineCandidateNear(scan, 100, 100, 7, []);
  const b = engineCandidateNear(mkScan([[102, 100], [98, 100]]), 100, 100, 7, []);
  assert.deepEqual(a, b);
});
test('tally picks the pixel the most calls lie near', () => {
  const calls = [{ px: 1, py: 1, at: 5 }, { px: 20, py: 20, at: 1 }, { px: 1, py: 1, at: 9 }];
  assert.deepEqual(engineTally(calls), { px: 1, py: 1 });
  assert.equal(engineTally([]), null);
});
test('a spread group beats a lone earlier caller, whatever the order of the calls', () => {
  // Five players a few pixels apart each propose their own pixel; one far away called first.
  const group = [{ px: 100, py: 100, at: 30 }, { px: 102, py: 101, at: 20 }, { px: 103, py: 103, at: 40 }, { px: 99, py: 102, at: 50 }, { px: 101, py: 98, at: 60 }];
  const lone = { px: 300, py: 300, at: 1 };
  const got = engineTally([lone, ...group]);
  assert.deepEqual(got, { px: 102, py: 101 }, 'the earliest pixel the whole group reaches');
  assert.ok(group.every((c) => Math.max(Math.abs(c.px - got.px), Math.abs(c.py - got.py)) <= EF_CALL_PX));
  // Order-independent
  for (let k = 0; k < 6; k++) {
    const all = [lone, ...group];
    const rot = [...all.slice(k), ...all.slice(0, k)].reverse();
    assert.deepEqual(engineTally(rot), got);
  }
  // A pixel within reach of more calls wins over the earlier one reached by fewer
  const edge = [{ px: 10, py: 10, at: 1 }, { px: 14, py: 10, at: 2 }, { px: 18, py: 10, at: 3 }];
  assert.deepEqual(engineTally(edge), { px: 14, py: 10 });
});
test('equal proposals resolve the same way everywhere', () => {
  const a = { px: 5, py: 5, at: 100 }, b = { px: 6, py: 6, at: 50 };
  assert.deepEqual(engineTally([a, b]), { px: 6, py: 6 });
  assert.deepEqual(engineTally([b, a]), { px: 6, py: 6 });
  const c = { px: 9, py: 1, at: 50 }, d = { px: 3, py: 2, at: 50 };
  assert.deepEqual(engineTally([c, d]), { px: 9, py: 1 });
  assert.deepEqual(engineTally([d, c]), { px: 9, py: 1 });
});
test('the spot is deterministic and inside the pixel', () => {
  const s = engineSpot(4, 10, 20);
  assert.deepEqual(s, engineSpot(4, 10, 20));
  assert.ok(s.x >= 0 && s.x <= PIXEL_M && s.z >= 0 && s.z <= PIXEL_M);
  assert.notDeepEqual(s, engineSpot(5, 10, 20));
  const [nx, nz] = engineNativeOf(4, 10, 20);
  assert.ok(nx >= 10 * PIXEL_UNITS && nx <= 11 * PIXEL_UNITS);
  assert.ok(nz >= (499 - 20) * PIXEL_UNITS && nz <= (500 - 20) * PIXEL_UNITS);
  assert.ok(engineNear(4, 10, 20, nx, nz, 1));
  assert.ok(!engineNear(4, 10, 20, nx + 5 * PIXEL_UNITS, nz, 100));
});
test('engine calls validate', () => {
  assert.deepEqual(validEngineCall({ n: 3, px: 999, py: 499 }), { n: 3, px: 999, py: 499 });
  assert.equal(validEngineCall({ n: -1, px: 1, py: 1 }), null);
  assert.equal(validEngineCall({ n: 1.5, px: 1, py: 1 }), null);
  assert.equal(validEngineCall({ n: 1, px: 1000, py: 1 }), null);
  assert.equal(validEngineCall({ n: 1, px: 1, py: 500 }), null);
  assert.equal(validEngineCall(null), null);
});

// ---- Task 6: the receipt
import {
  ENGINE_RECEIPT_V, ENGINE_RECEIPT_MAX, ENGINE_RECEIPT_TTL_S, mintEngineReceipt, readEngineReceipt, verifyEngineReceipt,
} from '../src/net/engineFall/engineReceipt.js';
import { mintStarReceipt } from '../src/net/starfall/starReceipt.js';

const { subtle } = globalThis.crypto;
const NOW_S = 1_800_000_000;
const keyPair = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const stranger = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const claims = (over = {}) => ({ n: 7, px: 120, py: 80, s: 'acct_abc123', w: 4, b: 1, exp: NOW_S + 3600, ...over });
const env = { subtle, nowS: NOW_S };
const mint = (over, key = keyPair.privateKey) => mintEngineReceipt(claims(over), key, env);

test('an engine receipt round trips and verifies', async () => {
  const r = await mint();
  assert.ok(r.startsWith(`${ENGINE_RECEIPT_V}.`));
  assert.equal(ENGINE_RECEIPT_V, 'n1');
  const read = readEngineReceipt(r);
  assert.deepEqual({ n: read.n, px: read.px, py: read.py, s: read.s, w: read.w, b: read.b, exp: read.exp }, claims());
  assert.equal(read.signed, true);
  const v = await verifyEngineReceipt(r, keyPair.publicKey, env);
  assert.equal(v.ok, true);
  assert.deepEqual(v.claims, claims());
});
test('a changed body, a stranger key or an expired receipt fails', async () => {
  const r = await mint();
  const [v, body, sig] = r.split('.');
  const forged = Buffer.from(JSON.stringify(claims({ w: 3 }))).toString('base64url');
  assert.equal((await verifyEngineReceipt(`${v}.${forged}.${sig}`, keyPair.publicKey, env)).ok, false);
  assert.equal((await verifyEngineReceipt(r, stranger.publicKey, env)).why, 'signature');
  assert.equal((await verifyEngineReceipt(r, keyPair.publicKey, { subtle, nowS: NOW_S + 3600 })).why, 'expired');
  assert.equal(body.length > 0, true);
});
test('an unsigned receipt reads but never verifies', async () => {
  const r = await mint({}, null);
  assert.ok(r.endsWith('.'));
  assert.equal(readEngineReceipt(r).signed, false);
  assert.equal((await verifyEngineReceipt(r, keyPair.publicKey, env)).why, 'unsigned');
});
test('a Starfall j1 receipt is not an engine receipt', async () => {
  const j = await mintStarReceipt({ n: 3, k: 1, s: 'acct_abc123', c: 9, l: 5 }, keyPair.privateKey, env);
  assert.equal((await verifyEngineReceipt(j, keyPair.publicKey, env)).ok, false);
  assert.equal(readEngineReceipt(j), null);
  // and an engine receipt re-labelled j1 does not read as a star
  const r = await mint();
  assert.equal((await verifyEngineReceipt(r.replace(/^n1/, 'j1'), keyPair.publicKey, env)).ok, false);
});
test('the mint refuses what the claim could not use', async () => {
  await assert.rejects(mint({ w: 0, b: 0 }));
  await assert.rejects(mint({ b: 2 }));
  await assert.rejects(mint({ w: -1 }));
  await assert.rejects(mint({ px: 1000 }));
  await assert.rejects(mint({ s: 'x' }));
  await assert.rejects(mint({ extra: 1 }));
  await assert.rejects(mint({ exp: NOW_S + ENGINE_RECEIPT_TTL_S + 100 }));
  await assert.rejects(mint({ exp: NOW_S - 1 }));
  await assert.rejects(mint({ s: 'a'.repeat(40) + 'b' }));
});
test('an over-cap receipt is refused', async () => {
  const r = await mint();
  assert.ok(r.length < ENGINE_RECEIPT_MAX);
  const pad = `${r}${'A'.repeat(ENGINE_RECEIPT_MAX)}`;
  assert.equal(readEngineReceipt(pad), null);
  assert.equal((await verifyEngineReceipt(pad, keyPair.publicKey, env)).why, 'shape');
});

import { engineClaimVerdict, createEngineClaims } from '../src/net/engineFall/engineClaims.js';

test('only mendable refusals are retried', () => {
  assert.equal(engineClaimVerdict({ ok: true, data: { ok: true } }), 'done');
  assert.equal(engineClaimVerdict({ ok: true, data: { ok: false, why: 'claimed' } }), 'done');
  assert.equal(engineClaimVerdict({ ok: true, data: { ok: false, why: 'guest' } }), 'keep');
  assert.equal(engineClaimVerdict({ ok: false, error: 'receipt', why: 'expired' }), 'done');
  assert.equal(engineClaimVerdict({ ok: false, error: 'receipt', why: 'clock' }), 'keep');
  assert.equal(engineClaimVerdict({ ok: false, error: 'no-gate-key' }), 'keep');
  assert.equal(engineClaimVerdict({ ok: false, error: 'offline' }), 'keep');
  assert.equal(engineClaimVerdict({ ok: false, error: 'not-yours' }), 'done');
});
test('the claim queue pays a receipt once and keeps it while offline', async () => {
  const r = await mint();
  let up = false, calls = 0;
  const said = [];
  const q = createEngineClaims({
    claim: async () => { calls++; return up ? { ok: true, data: { ok: true, cinders: 22, hearts: 0, heart: false } } : { ok: false, error: 'offline' }; },
    nowS: () => NOW_S, me: () => 'acct_abc123', say: (x) => said.push(x), cid: () => '0123456789abcdef',
  });
  assert.equal(q.add(r), true);
  await q.flush();
  await new Promise((res) => setTimeout(res, 10));
  assert.equal(q.kept().length, 1);
  up = true;
  assert.equal(await q.flush(), 1);
  assert.equal(q.kept().length, 0);
  assert.equal(q.add(r), false);
  assert.ok(said.some((x) => x.includes('22')));
  assert.ok(calls >= 2);
});

import { createEngineRewards } from '../src/systems/engineFall/engineRewards.js';
import { engineTrackerModel } from '../src/systems/engineFall/engineFallClient.js';

function rewardsHost(over = {}) {
  const said = [], calls = [];
  const acct = {
    claimEngine: async (r, cid) => { calls.push(['claim', cid]); return acct.answer(r); },
    engineCinders: async () => { calls.push(['cinders']); return { ok: true, data: { cinders: 5, hearts: 1 } }; },
    me: () => 'acct_abc123',
    answer: () => ({ ok: true, data: { ok: true, cinders: 22, hearts: 1, heart: true } }),
  };
  const rewards = createEngineRewards({ rewardsStorage: null, engineAccount: acct, relayNowS: () => NOW_S, chatNotice: (x) => said.push(x), ...over });
  return { rewards, acct, said, calls };
}
const settle = () => new Promise((res) => setTimeout(res, 10));

test('rewards: a paid receipt says the cinders and the heart, and keeps the balance', async () => {
  const { rewards, said } = rewardsHost();
  assert.equal(rewards.receipt(await mint()), true);
  await settle();
  assert.equal(said.length, 2);
  assert.ok(said[0].includes('+') && said[0].includes('22'));
  assert.ok(/heart/i.test(said[1]));
  assert.deepEqual(rewards.balance(), { cinders: 22, hearts: 1 });
});

test('rewards: the same receipt re-sent after a reconnect is queued once', async () => {
  const { rewards, said, calls } = rewardsHost();
  const r = await mint();
  assert.equal(rewards.receipt(r), true);
  await settle();
  assert.equal(rewards.receipt(r), false);
  await settle();
  assert.equal(calls.filter((c) => c[0] === 'claim').length, 1);
  assert.equal(said.length, 2);
});

test('rewards: a guest hears the notice once, however often the queue retries', async () => {
  const { rewards, acct, said } = rewardsHost();
  acct.answer = () => ({ ok: true, data: { ok: false, why: 'guest', cinders: 0, hearts: 0 } });
  rewards.receipt(await mint());
  await settle();
  await rewards.claims.flush();
  await rewards.claims.flush();
  assert.equal(said.length, 1);
  assert.equal(rewards.claims.kept().length, 1);
});

test('rewards: a claimed retry says nothing new but refreshes the balance', async () => {
  const { rewards, acct, said } = rewardsHost();
  acct.answer = () => ({ ok: true, data: { ok: false, why: 'claimed', cinders: 40, hearts: 2, own: true } });
  rewards.receipt(await mint());
  await settle();
  assert.deepEqual(said, []);
  assert.deepEqual(rewards.balance(), { cinders: 40, hearts: 2 });
  assert.equal(rewards.claims.kept().length, 0);
});

test('rewards: the balance is fetched once for a signed-in player and never for a guest of nobody', async () => {
  const { rewards, calls } = rewardsHost();
  assert.equal(rewards.balance(), null);
  await settle();
  rewards.balance();
  rewards.balance();
  assert.equal(calls.filter((c) => c[0] === 'cinders').length, 1);
  assert.deepEqual(rewards.balance(), { cinders: 5, hearts: 1 });
  const none = rewardsHost();
  none.acct.me = () => null;
  assert.equal(none.rewards.balance(), null);
  await settle();
  assert.equal(none.calls.length, 0);
});

test('rewards: the tracker shows hearts beside the cinders when there are any', () => {
  const N = 246_500, site = { n: N, near: '' };
  assert.ok(engineTrackerModel(site, null, engineTimes(N).fallAt, { cinders: 5, hearts: 0 }).cinders.includes('5'));
  assert.ok(engineTrackerModel(site, null, engineTimes(N).fallAt, { cinders: 5, hearts: 2 }).cinders.includes('2'));
});

test('rewards: a stale balance answer never overwrites a fresher claim', async () => {
  const { rewards, acct } = rewardsHost();
  let release;
  acct.engineCinders = () => new Promise((res) => { release = () => res({ ok: true, data: { cinders: 5, hearts: 0 } }); });
  assert.equal(rewards.balance(), null);
  rewards.receipt(await mint());
  await settle();
  assert.deepEqual(rewards.balance(), { cinders: 22, hearts: 1 });
  release();
  await settle();
  assert.deepEqual(rewards.balance(), { cinders: 22, hearts: 1 });
});

test('rewards: a failed balance fetch is retried after a pause, not every frame', async () => {
  let t = 1000, fails = 1;
  const { rewards, acct, calls } = rewardsHost();
  const r2 = createEngineRewards({ rewardsStorage: null, engineAccount: { ...acct, engineCinders: async () => { calls.push(['cinders']); return fails-- > 0 ? { ok: false, error: 'offline' } : { ok: true, data: { cinders: 7, hearts: 0 } }; } }, relayNowS: () => NOW_S }, { nowMs: () => t });
  r2.balance();
  await settle();
  r2.balance(); r2.balance();
  await settle();
  assert.equal(calls.length, 1);
  t += 31_000;
  r2.balance();
  await settle();
  assert.deepEqual(r2.balance(), { cinders: 7, hearts: 0 });
});

test('rewards: an account switch during a fetch gets its own fetch', async () => {
  const { rewards, acct, calls } = rewardsHost();
  let who = 'acct_a', release;
  acct.me = () => who;
  acct.engineCinders = () => { calls.push(['cinders']); return new Promise((res) => { release = () => res({ ok: true, data: { cinders: 1, hearts: 0 } }); }); };
  rewards.balance();
  who = 'acct_b';
  assert.equal(rewards.balance(), null);
  release();
  await settle();
  rewards.balance();
  assert.equal(calls.length, 2);
  release();
  await settle();
  assert.deepEqual(rewards.balance(), { cinders: 1, hearts: 0 });
});

// BUNNYFALL (2026-12-06, flat engine sites): the proposing client prefers a spot whose circle is near level.
{
  const { engineSpotRise, EF_FLAT_RISE_M } = await import('../src/net/engineFall/engineSiteLaw.js');
  const { EF_CIRCLE_R } = await import('../src/net/engineFall/engineFallLaw.js');
  test('the rise across the circle: level ground none, a slope its drop over the diameter, unknown ground NaN', () => {
    assert.equal(engineSpotRise(3, 100, 100, () => 50), 0);
    const r = engineSpotRise(3, 100, 100, (x) => 0.5 * x);
    assert.ok(Math.abs(r - 0.5 * 2 * EF_CIRCLE_R) < 1e-9, String(r));
    assert.ok(Number.isNaN(engineSpotRise(3, 100, 100, () => -Infinity)));
  });
  test('the nearest flat candidate beats a nearer one on a slope', () => {
    const scan = mkScan([[101, 100], [103, 100]]);
    const rise = (px) => (px === 101 ? EF_FLAT_RISE_M * 4 : 1);
    assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, []), { px: 101, py: 100 });
    assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, [], rise), { px: 103, py: 100 });
  });
  test('with no flat candidate the flattest is proposed; unknown ground does not hold a call back', () => {
    const scan = mkScan([[101, 100], [102, 100], [103, 100]]);
    assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, [], (px) => ({ 101: 30, 102: 12, 103: 20 })[px]), { px: 102, py: 100 });
    assert.deepEqual(engineCandidateNear(scan, 100, 100, 1, [], () => NaN), { px: 101, py: 100 });
    assert.equal(engineCandidateNear(mkScan([]), 100, 100, 1, [], () => 0), null);
  });
}
