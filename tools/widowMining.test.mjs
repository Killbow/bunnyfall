// BUNNYFALL (2026-12-03, cavern boss): mining Vaskarra (src/systems/mine/widowMining.js) - the hand-mining act on the
// part a pick points at, only while she is stuck; one `bp` word with the act's points at its end; nothing when she
// tears free first.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWidowMining } from '../src/systems/mine/widowMining.js';
import { strikesFor } from '../src/net/professionLaw.js';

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
