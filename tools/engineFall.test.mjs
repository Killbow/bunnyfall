import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EF_EVERY_MS, EF_PHASE_MS, EF_GATHER_MS, EF_BREAK_MS, EF_LOST_MS, engineTimes, engineFallN, medianLevel, engineCinders, engineFallRuns, engineWaveSize,
} from '../src/net/engineFall/engineFallLaw.js';
import { starWaveSize } from '../src/net/starfall/starfallLaw.js';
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
test('switch is off and wave size is Starfall\'s', () => {
  assert.equal(engineFallRuns(0), false);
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
  run(led, ['b'], T0 + 5000, T0 + 30_000);
  assert.equal(led.fighters.a.in, false);
  assert.equal(led.fighters.b.in, true);
  assert.equal(led.owner, 'b');
  stepEngine(led, T0 + 30_000 + EF_SILENT_MS);
  assert.equal(led.fighters.b.in, false);
  assert.equal(led.ph, 'lost');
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
test('bad levels are refused, good ones clamp, and an out fighter cannot re-enter', () => {
  const led = fresh();
  for (const lv of [NaN, Infinity, 'x', undefined, 12.5, null]) {
    assert.equal(foldEngineWord(led, 'z', { k: 'in', lv }, T0), false);
  }
  assert.equal(led.ph, 'waiting');
  assert.equal(foldEngineWord(led, 'a', { k: 'in', lv: 99 }, T0), true);
  assert.equal(led.fighters.a.lv, 60);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: -4 }, T0), true);
  assert.equal(led.fighters.b.lv, 1);
  foldEngineWord(led, 'b', { k: 'out' }, T0 + 1000);
  assert.equal(foldEngineWord(led, 'b', { k: 'in', lv: 20 }, T0 + 2000), false);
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
