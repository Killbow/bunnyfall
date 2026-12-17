// A peer's drawing of a wind-up must end when the blow lands, at any frame rate. The foe clock steps at most
// FOE_MAX_FRAME_DT a frame, so below 20 frames a second it runs behind wall time, and at a different rate on each
// client. Found by the two-client probe: the joiner's countdown still showed 0.34 to 0.46 s when the owner's landing
// reached it. `wl` is wall milliseconds on the wire; each end converts with its own measured foe-clock rate.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tickTactics, tacticsNow, tacticsRate, setTacticsWall, setTacticsClock, _resetTacticsClock } from '../src/ai/tacticsClock.js';
import { blowWire, applyBlowRecord, puppetBlowTurn, WIRE_LANDED } from '../src/ai/puppetBlows.js';
import { makeBlow, resetBlows, blowPhase } from '../src/ai/foeBlows.js';
import { FOE_MAX_FRAME_DT } from '../src/characters/enemyMotor.js';

/** A client's foe clock at `frameMs` a frame: the clock that host ticks, measured against its own wall clock. */
function clientAt(frameMs) {
  const c = { wall: 0, foe: 0, rate: 1 };
  c.run = (ms) => {
    _resetTacticsClock(); setTacticsWall(() => c.wall);
    for (let t = 0; t < ms; t += frameMs) { c.wall += frameMs; tickTactics(Math.min(frameMs / 1000, FOE_MAX_FRAME_DT)); }
    c.foe = tacticsNow(); c.rate = tacticsRate();
  };
  return c;
}

test.afterEach(() => { _resetTacticsClock(); setTacticsWall(null); setTacticsClock(null); resetBlows(); });

test('the foe clock measures its own rate against wall time', () => {
  for (const [ms, want] of [[16, 1], [50, 1], [140, 0.05 / 0.14], [280, 0.05 / 0.28]]) {
    const c = clientAt(ms);
    c.run(3000);
    assert.ok(Math.abs(c.rate - want) < 0.02, `${ms} ms frames: rate ${c.rate.toFixed(3)}, want ${want.toFixed(3)}`);
  }
});

test('with no wall clock ticks (a test that sets the clock) the rate is 1', () => {
  _resetTacticsClock();
  setTacticsClock(() => 5);
  assert.equal(tacticsRate(), 1);
});

for (const [owner, joiner] of [[140, 280], [280, 140], [16, 280], [280, 16], [16, 16]]) {
  test(`owner at ${owner} ms a frame, joiner at ${joiner}: the joiner's drawing ends when the owner lands`, () => {
    const o = clientAt(owner), j = clientAt(joiner);
    o.run(3000); j.run(3000);
    // The owner's wind-up: 0.8 foe-seconds left at the moment its record is composed (owner wall 0 from here).
    const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
    const rec = blowWire(ai, o.foe, (p) => p, o.rate);
    const ownerLandsWallMs = 0.8 / o.rate * 1000;
    // The joiner applies it on arrival; its drawing lands when its foe clock reaches b.land.
    const pup = { feet: [0, 0, 5], yaw: 0 };
    const s = applyBlowRecord(pup, rec, { origin: [0, 0, 0], now: j.foe, rate: j.rate });
    const drawnEndsWallMs = (s.blow.land - j.foe) / j.rate * 1000;
    // The wire's clamp is FOE_WINDUP_MS (3 s), so a wind-up longer than that in wall time is drawn as 3 s.
    const want = Math.min(ownerLandsWallMs, 3000);   // FOE_WINDUP_MS
    assert.ok(Math.abs(drawnEndsWallMs - want) <= Math.max(joiner, owner) * 0.6 + 5,
      `the drawing ends ${drawnEndsWallMs.toFixed(0)} ms after arrival, the owner lands ${ownerLandsWallMs.toFixed(0)} ms after sending`);
  });
}

test('at 20 frames a second or more nothing changes: wl is the foe-seconds left in ms', () => {
  const o = clientAt(16);
  o.run(3000);
  const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
  assert.equal(blowWire(ai, o.foe, (p) => p, o.rate).wl, 800);
});

test('a wind-up longer than the wire carries (a very slow owner) is held at its end until the owner lands it', () => {
  const o = clientAt(280), j = clientAt(280);
  o.run(3000); j.run(3000);
  const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
  const rec = blowWire(ai, o.foe, (p) => p, o.rate);
  assert.equal(rec.wl, 3000, 'the owner lands 4480 ms on: the wire carries its cap');
  const pup = { feet: [0, 0, 5], yaw: 0 };
  const s = applyBlowRecord(pup, rec, { origin: [0, 0, 0], now: j.foe, rate: j.rate });
  const b = s.blow, end = b.land;
  // Past its drawn end (3 s of wall time at the joiner's rate) and before the owner's landing: still winding up.
  const at3500 = j.foe + 3.5 * j.rate;
  puppetBlowTurn(pup, [0, 0, 5], at3500);
  assert.equal(s.state, 'windup', 'not landed on its own clock while the owner has not landed it');
  assert.equal(s.blow, b);
  // The owner's landing reaches it: it lands then.
  applyBlowRecord(pup, { ...rec, wk: rec.wk | WIRE_LANDED, wl: 0 }, { origin: [0, 0, 0], now: j.foe + 4.5 * j.rate, rate: j.rate });
  assert.notEqual(s.state, 'windup');
  assert.ok(pup._blowLandedAt >= end);
});

test('a held wind-up whose landing never arrives lands after as long again', () => {
  const o = clientAt(280), j = clientAt(280);
  o.run(3000); j.run(3000);
  const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
  const pup = { feet: [0, 0, 5], yaw: 0 };
  const s = applyBlowRecord(pup, blowWire(ai, o.foe, (p) => p, o.rate), { origin: [0, 0, 0], now: j.foe, rate: j.rate });
  puppetBlowTurn(pup, [0, 0, 5], j.foe + 6.1 * j.rate);
  assert.notEqual(s.state, 'windup');
});

test('a wind-up inside the wire\'s range still lands on its own clock (the landing record may come later)', () => {
  const o = clientAt(16), j = clientAt(16);
  o.run(3000); j.run(3000);
  const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
  const pup = { feet: [0, 0, 5], yaw: 0 };
  const s = applyBlowRecord(pup, blowWire(ai, o.foe, (p) => p, o.rate), { origin: [0, 0, 0], now: j.foe, rate: j.rate });
  puppetBlowTurn(pup, [0, 0, 5], j.foe + 0.81);
  assert.notEqual(s.state, 'windup');
});

test('a held wind-up is drawn fully wound, and flashes when the owner\'s landing arrives', () => {
  const o = clientAt(280), j = clientAt(280);
  o.run(3000); j.run(3000);
  const ai = { _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, o.foe - 0.1, null, 'poise', 0.9) } };
  const rec = blowWire(ai, o.foe, (p) => p, o.rate);
  const pup = { feet: [0, 0, 5], yaw: 0 };
  const s = applyBlowRecord(pup, rec, { origin: [0, 0, 0], now: j.foe, rate: j.rate });
  const b = s.blow;
  assert.deepEqual(blowPhase(b, j.foe + 3.5 * j.rate), { t: 1, flash: 0 });
  const landAt = j.foe + 4.5 * j.rate;
  applyBlowRecord(pup, { ...rec, wk: rec.wk | WIRE_LANDED, wl: 0 }, { origin: [0, 0, 0], now: landAt, rate: j.rate });
  assert.equal(blowPhase(b, landAt).flash, 1, 'the landing flash plays at the landing');
});
