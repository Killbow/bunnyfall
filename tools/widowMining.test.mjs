// BUNNYFALL (2026-12-03, cavern boss): mining Vaskarra (src/systems/mine/widowMining.js) - the hand-mining act on the
// part a pick points at, only while she is stuck; one `bp` word with the act's points at its end; nothing when she
// tears free first.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWidowMining, WIDOW_BEAT_POINTS } from '../src/systems/mine/widowMining.js';
import { createBeatAct, BEAT_ACT } from '../src/professions/beatAct.js';
import { strikesFor, CHOP_ACT, MINE_ACT } from '../src/net/professionLaw.js';
import { WIDOW } from '../src/net/mine/mineWidowLaw.js';

function rig({ pick = true, part = /** @type {number|null} */ (2) } = {}) {
  const sent = /** @type {any[]} */ ([]), meters = /** @type {any[]} */ ([]), said = /** @type {string[]} */ ([]);
  const s = { ph: 'stuck', part, pick };
  const host = { part: () => (s.ph === 'stuck' ? s.part : null), pose: () => ({ x: 0, z: 0, yaw: 0, ph: s.ph, t: 0.5 }) };
  const mining = createWidowMining({
    host, send: (/** @type {string} */ k, /** @type {any} */ f) => { sent.push([k, f]); return true; }, say: (/** @type {string} */ x) => said.push(x),
    hud: { setMeter: (/** @type {any} */ a) => meters.push(a) }, pickHeld: () => s.pick, band: 1, rng: (() => { let k = 0; return () => ((k += 0.37) % 1); })(),
  });
  return { mining, sent, meters, said, s };
}
const EYE = [0, 1.6, -3], DIR = [0, 0, 1];
// swing until the act ends (or 200 swings): attack held, aim off every glint
const swing = (/** @type {any} */ r, n = 200) => { for (let i = 0; i < n && !r.sent.length; i++) r.mining.frame(0.5, { attack: true, aim: null }); };

test('no act without a pick in hand, or while she roams', () => {
  const a = rig({ pick: false });
  assert.equal(a.mining.press(EYE, DIR), false);
  assert.ok(a.said.some((x) => /pick/i.test(x)));
  swing(a);
  assert.equal(a.sent.length, 0);
  const b = rig();
  b.s.ph = 'roam';
  assert.equal(b.mining.press(EYE, DIR), false);
  assert.equal(b.mining.active(), false);
});

test('a finished act sends one bp with the act\'s points, on the part pointed at', () => {
  const r = rig();
  assert.equal(r.mining.press(EYE, DIR), true);
  assert.equal(r.mining.active(), true);
  swing(r);
  assert.equal(r.sent.length, 1);
  const [k, f] = r.sent[0];
  assert.equal(k, 'bp');
  assert.equal(f.p, 2);
  assert.ok(f.n >= strikesFor(5) && f.n <= strikesFor(5) + 1, `points ${f.n}`);
  assert.equal(r.mining.active(), false);
  assert.equal(r.meters.at(-1), null, 'the meter is put away');
  // nothing more is sent by idle frames
  swing(r, 5);
  assert.equal(r.sent.length, 1);
});

test('her tearing free cancels the act without sending', () => {
  const r = rig();
  r.mining.press(EYE, DIR);
  r.mining.frame(0.5, { attack: true, aim: null });
  r.s.ph = 'free';
  swing(r);
  assert.equal(r.sent.length, 0);
  assert.equal(r.mining.active(), false);
  assert.equal(r.meters.at(-1), null);
});

test('a broken part cannot be started; cancel() drops an act', () => {
  const r = rig({ part: null });
  assert.equal(r.mining.press(EYE, DIR), false);
  const q = rig();
  q.mining.press(EYE, DIR);
  q.mining.cancel();
  swing(q);
  assert.equal(q.sent.length, 0);
  assert.equal(q.mining.active(), false);
});

// BUNNYFALL (2026-12-09, accessible boss mining): the one-press act (src/professions/beatAct.js) with the
// `bossTimingPress` setting on.
function timedRig() {
  const sent = /** @type {any[]} */ ([]), meters = /** @type {any[]} */ ([]);
  const s = { ph: 'stuck', parts: [{ id: 2 }, { id: 3 }] };
  const host = { part: () => 2, parts: () => s.parts, pose: () => ({ x: 0, z: 0, yaw: 0, ph: s.ph, t: 0.5 }) };
  const mining = createWidowMining({
    host, send: (/** @type {string} */ k, /** @type {any} */ f) => { sent.push([k, f]); return true; }, say: () => {},
    hud: { setMeter: (/** @type {any} */ a, /** @type {string} */ l) => meters.push([a, l]) }, pickHeld: () => true, timing: () => true, keyWord: () => 'E',
  });
  return { mining, sent, meters, s };
}
const STEP = 1 / 60;
/** Frames until `at` seconds into the ring, then one press. */
const pressAt = (/** @type {any} */ r, /** @type {number} */ at) => {
  r.mining.frame(STEP, { attack: true });   // the starting press is not a press at the ring
  for (let t = 0; t + STEP < at; t += STEP) r.mining.frame(STEP, { attack: false });
  r.mining.frame(STEP, { attack: true });
};

test('one press at the notch sends the same bp as a finished strike run, and the ring starts again', () => {
  const r = timedRig();
  assert.equal(r.mining.press(EYE, DIR), true);
  assert.equal(r.meters.at(-1)[0].state.kind, 'beat');
  assert.equal(r.meters.at(-1)[1], 'E', 'the ring names the key');
  pressAt(r, BEAT_ACT.sweepS * 0.8);
  assert.deepEqual(r.sent, [['bp', { p: 2, n: strikesFor(5) }]]);
  assert.equal(r.mining.active(), true, 'a new ring on the same part');
  assert.equal(WIDOW_BEAT_POINTS, strikesFor(5));
});

test('pressing over and over never lands, and a press too soon or too late starts the ring again', () => {
  const r = timedRig();
  r.mining.press(EYE, DIR);
  for (let i = 0; i < 60 * 20; i++) r.mining.frame(STEP, { attack: true });
  assert.equal(r.sent.length, 0);
  const q = timedRig();
  q.mining.press(EYE, DIR);
  pressAt(q, 0.3);
  assert.equal(q.sent.length, 0);
  assert.equal(q.meters.at(-1)[0].state.last, 'early');
  pressAt(q, BEAT_ACT.sweepS * 0.97);
  assert.equal(q.sent.length, 0);
  assert.equal(q.meters.at(-1)[0].state.last, 'late');
});

test('the ring lets go when she tears free or the part breaks', () => {
  const r = timedRig();
  r.mining.press(EYE, DIR);
  r.mining.frame(STEP, { attack: false });
  r.s.parts = [{ id: 3 }];
  r.mining.frame(STEP, { attack: false });
  assert.equal(r.mining.active(), false);
  assert.equal(r.meters.at(-1)[0], null);
  const q = timedRig();
  q.mining.press(EYE, DIR);
  q.s.ph = 'free';
  pressAt(q, BEAT_ACT.sweepS * 0.8);
  assert.equal(q.sent.length, 0);
  assert.equal(q.mining.active(), false);
});

test('the earliest hit comes after the relay\'s least gap between claims', () => {
  const ringSpeed = (CHOP_ACT.ringFrom - CHOP_ACT.ringTo) / BEAT_ACT.sweepS;
  const earliest = (CHOP_ACT.ringFrom - 1 - BEAT_ACT.band) / ringSpeed;
  assert.ok(earliest * 1000 >= WIDOW.gapMs + 250, `earliest ${earliest} s`);
  // never sooner than the fastest strike run it stands in for: its swings after the first press
  assert.ok(earliest >= (strikesFor(5) - 1) * MINE_ACT.swingS, `earliest ${earliest} s against a strike run`);
  const a = createBeatAct({ outcome: 7 });
  a.tick(STEP, { attack: true });
  let t = 0;
  while (!a.inBand) { a.tick(STEP, {}); t += STEP; }
  assert.ok(t >= earliest - 2 * STEP, `in band at ${t}`);
});
