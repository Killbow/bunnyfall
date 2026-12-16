// E3 (FOES-07): Vaskarra's charge and spit are marked on the ground before they land, in the danger palette's iron
// colour, and cued by sounds made in WebAudio. Through the real host (src/systems/mine/widowHost.js), the telegraph
// registry (liveBlows) and the foes' own hit test (inBlow).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWidowHost, widowBlowOf, WIDOW_HOST } from '../src/systems/mine/widowHost.js';
import { newWidow, widowChargeEnd, WIDOW } from '../src/net/mine/mineWidowLaw.js';
import { liveBlows, IRON_COLOR } from '../src/ai/foeBlows.js';
import { inBlow } from '../src/ai/blowShapes.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { blowColorOf, BLOW_PALETTES } from '../src/render/dangerPalette.js';
import { WIDOW_SOUNDS, playWidowSound } from '../src/audio/widowSounds.js';

const FLOOR = -40;
const layout = { den: { s: 0, c: 0 }, sections: [{ chambers: [{ id: 'den', c: [0, FLOOR, 0], rx: 20, rz: 20 }] }], tunnels: [] };
const den = { c: [0, FLOOR, 0], r: 20, doors: [] };
const at = (x, z) => [x, FLOOR, z];
const boss = (o) => ({ ...newWidow(den), ...o });

function rig(t, { clock = 10000, tactics = 50 } = {}) {
  let now = clock;
  setTacticsClock(() => tactics);
  const sounds = [], hurts = [];
  const host = createWidowHost({
    renderer: null, ctx: { dynamicDraws: [] }, layout, say: () => {}, hurt: (...a) => hurts.push(a), clock: () => now,
    audio: { start() {}, stop() {}, playing: () => false }, sound: (k) => sounds.push(k),
  });
  t.after(() => { host.dispose(); setTacticsClock(null); });
  return { host, sounds, hurts, set: (v) => { now = v; } };
}
const widowBlows = () => [...liveBlows().values()].filter((b) => b.widow);

test('the wind-up draws her charge lane to the wall before she moves, as an iron blow', (t) => {
  const r = rig(t);
  r.host.state(boss({ ph: 'windup', a: 10000, u: 11200, x: -10, z: 0, tx: 0, tz: 0, now: 10000 }));
  r.host.frame(at(0, 0), 10000);
  const bs = widowBlows();
  assert.equal(bs.length, 1);
  const b = bs[0];
  assert.equal(b.kind, 'lunge'); assert.equal(b.guard, 'iron'); assert.equal(b.color, IRON_COLOR);
  const end = widowChargeEnd(den, [-10, 0], [0, 0], WIDOW.bodyR);
  for (const x of [-9, 0, 5, end[0]]) assert.equal(inBlow(b, x, 0), true, `the path at x ${x}`);
  assert.equal(inBlow(b, 0, WIDOW_HOST.catchM + 0.3), false, 'beside the lane');
  assert.equal(inBlow(b, 0, WIDOW_HOST.catchM - 0.2), true, 'as wide as she catches');
  assert.equal(inBlow(b, end[0] + WIDOW_HOST.catchM - 0.2, 0), true, 'to her reach past the wall point');
  assert.equal(inBlow(b, -14, 0), false, 'behind her');
  assert.ok(Math.abs(b.land - b.start - WIDOW.windupMs / 1000) < 1e-9, 'it lands when the wind-up ends, so it is seen for all of it');
  assert.ok(b.start <= 50 && b.land > 50);
  assert.deepEqual(blowColorOf(b, BLOW_PALETTES.deutan), BLOW_PALETTES.deutan.iron, 'the Danger colors palette paints it');
});

test('a wind-up aimed out of a doorway is drawn toward the aim', (t) => {
  const r = rig(t);
  const doorDen = { ...den, doors: [0] };
  assert.equal(widowChargeEnd(doorDen, [-10, 0], [0, 0], WIDOW.bodyR), null);
  const b = widowBlowOf(boss({ ph: 'windup', a: 0, u: 1200, x: -10, z: 0, tx: 0, tz: 0 }), doorDen, FLOOR, 0, 0);
  assert.equal(inBlow(b, 0, 0), true);
  assert.equal(r.sounds.length, 0);
});

test('the charge keeps its lane from start to wall; the spit draws its splash at the aim', (t) => {
  const r = rig(t);
  r.host.state(boss({ ph: 'charge', a: 10000, u: 12000, fx: -10, fz: 0, tx: 15, tz: 0, x: 15, z: 0, now: 10500 }));
  r.host.frame(at(0, 0), 10000);
  const lane = widowBlows()[0];
  for (const x of [-10, 0, 15]) assert.equal(inBlow(lane, x, 0), true);
  r.host.state(boss({ ph: 'spit', a: 12000, u: 13400, x: -8, z: 0, tx: 5, tz: 5, now: 12000 }));
  r.host.frame(at(5, 5), 12000);
  const spit = widowBlows();
  assert.equal(spit.length, 1, 'one mark at a time');
  assert.equal(spit[0].kind, 'slam');
  assert.equal(inBlow(spit[0], 5, 5), true);
  assert.equal(inBlow(spit[0], 5 + WIDOW_HOST.splashM - 0.1, 5), true);
  assert.equal(inBlow(spit[0], 5 + WIDOW_HOST.splashM + 0.4, 5), false, 'only its splash');
});

test('no mark while she roams or is stuck, and none after she is gone', (t) => {
  const r = rig(t);
  r.host.state(boss({ ph: 'windup', a: 10000, u: 11200, x: -10, z: 0, tx: 0, tz: 0, now: 10000 }));
  r.host.frame(at(0, 0), 10000);
  r.host.state(boss({ ph: 'stuck', a: 11200, u: 18200, x: 15, z: 0, now: 11200 }));
  r.host.frame(at(0, 0), 11200);
  assert.equal(widowBlows().length, 0);
  r.host.state(boss({ ph: 'windup', a: 20000, u: 21200, x: -10, z: 0, tx: 0, tz: 0, now: 20000 }));
  r.host.frame(at(0, 0), 20000);
  assert.equal(widowBlows().length, 1);
  r.host.dispose();
  assert.equal(widowBlows().length, 0, 'leaving the mine takes it away');
});

test('each phase is heard once by a player near the den, and the spit\'s splat where it lands', (t) => {
  const r = rig(t);
  const step = (b, ms, feet = at(0, 0)) => { r.set(ms); r.host.state(boss({ ...b, now: ms })); r.host.frame(feet, ms); };
  step({ ph: 'windup', a: 10000, u: 11200, x: -10, z: 0, tx: 0, tz: 0 }, 10000);
  step({ ph: 'windup', a: 10000, u: 11200, x: -10, z: 0, tx: 0, tz: 0 }, 10500);
  step({ ph: 'charge', a: 11200, u: 12000, fx: -10, fz: 0, tx: 15, tz: 0, x: 15, z: 0 }, 11200);
  step({ ph: 'spit', a: 13000, u: 14400, x: 0, z: 0, tx: 9, tz: 9 }, 13000);
  step({ ph: 'roam', a: 14400, u: 17000, fx: 0, fz: 0, tx: 1, tz: 1, x: 1, z: 1 }, 14400);
  assert.deepEqual(r.sounds, ['windup', 'charge', 'spit', 'splat']);
  const far = rig(t);
  far.host.state(boss({ ph: 'windup', a: 10000, u: 11200, x: -10, z: 0, tx: 0, tz: 0, now: 10000 }));
  far.host.frame(at(200, 200), 10000);
  assert.deepEqual(far.sounds, [], 'not heard far from the den');
  assert.equal(widowBlows().length, 1, 'though drawn for anyone who looks');
});

test('her sounds: a rising growl, a low rumble, a falling hiss, a splat', () => {
  const made = [];
  const param = () => { const p = { value: 0, calls: [] }; for (const k of ['setValueAtTime', 'exponentialRampToValueAtTime']) p[k] = (...a) => { p.calls.push([k, ...a]); return p; }; return p; };
  const node = (kind, extra = {}) => { const n = { kind, to: [], connect(x) { n.to.push(x); return x; }, disconnect() {}, ...extra }; made.push(n); return n; };
  const src = (kind, extra) => node(kind, { start() {}, stop(t) { this.stopped = t; }, ...extra });
  const ctx = { state: 'running', currentTime: 0, sampleRate: 8000, createGain: () => node('gain', { gain: param() }), createOscillator: () => src('osc', { type: 'sine', frequency: param() }),
    createBufferSource: () => src('noise'), createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: param(), Q: param() }), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const sweep = (kind, pick) => { made.length = 0; assert.equal(playWidowSound(kind, { ctx, bus: {} }), true); const c = pick(made).frequency.calls; return [c[0][1], c.at(-1)[1]]; };
  const [g0, g1] = sweep('windup', (m) => m.find((n) => n.kind === 'osc' && n.type === 'sawtooth'));
  assert.ok(g1 > g0 * 1.6, 'the growl rises through the wind-up');
  assert.ok(WIDOW_SOUNDS.windup.every((v) => (v.at ?? 0) + v.attack + v.decay <= WIDOW.windupMs / 1000 + 0.05), 'and ends with it');
  const [r0, r1] = sweep('charge', (m) => m.find((n) => n.kind === 'osc'));
  assert.ok(r0 < 100 && r1 < r0, 'a low thud falling');
  const [h0, h1] = sweep('spit', (m) => m.find((n) => n.kind === 'filter' && n.type === 'bandpass'));
  assert.ok(h1 < h0 / 2, 'the hiss falls');
  assert.equal(playWidowSound('splat', { ctx, bus: {} }), true);
  assert.equal(playWidowSound('splat', { ctx: { ...ctx, state: 'suspended' }, bus: {} }), false);
});
