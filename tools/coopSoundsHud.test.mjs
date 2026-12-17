// Co-op sounds (audio/coopSounds.js, made in WebAudio) and HUD marks (hudCrosshair.js, enhancedHud.js reticleState):
// the voices each sound schedules on a recording AudioContext, which events play which sound in two joined hosts,
// and the marks each host state draws on both crosshairs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COOP_SOUNDS, playCoopSound } from '../src/audio/coopSounds.js';
import { createCoopThrow } from '../src/net/coopThrowHost.js';
import { stanceBits } from '../src/combat/coopStance.js';
import { COOP } from '../src/combat/balance/coop.js';
import { parseClient } from '../src/net/wire.js';
import { setCrosshairCoop, crosshairCoop, coopMarkQuads, CROSSHAIR_COOP_MS, drawCrosshairAndModeIcon, CROSSHAIR_SPRING_COLOR } from '../src/ui/hudCrosshair.js';
import { reticleState } from '../src/ui/enhancedHud.js';
import { PlayerMotor } from '../src/player/motor.js';
import { stepGuard, resetGuard } from '../src/combat/shieldGuard.js';
import { EQUIP_SLOTS } from '../src/characters/equip.js';
import { Collider } from '../src/player/collider.js';

// An AudioContext that records what is made, scheduled and connected.
function recordingContext(state = 'running') {
  const made = [];
  const param = () => { const p = { value: 0, calls: [] }; for (const k of ['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime']) p[k] = (...a) => { p.calls.push([k, ...a]); return p; }; return p; };
  const node = (kind, extra = {}) => { const n = { kind, to: [], connect(x) { n.to.push(x); return x; }, disconnect() {}, ...extra }; made.push(n); return n; };
  const source = (kind, extra) => node(kind, { started: null, stopped: null, start(t) { this.started = t; }, stop(t) { this.stopped = t; }, ...extra });
  const c = {
    state, currentTime: 5, sampleRate: 8000, made,
    createGain: () => node('gain', { gain: param() }),
    createOscillator: () => source('osc', { type: 'sine', frequency: param() }),
    createBufferSource: () => source('noise', { buffer: null }),
    createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: param(), Q: param() }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
  };
  return c;
}

test('each co-op sound schedules its voices into the bus, and every source stops', () => {
  for (const kind of Object.keys(COOP_SOUNDS)) {
    const c = recordingContext(), bus = { kind: 'bus' };
    assert.equal(playCoopSound(kind, { ctx: c, bus }), true, kind);
    const sources = c.made.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.equal(sources.length, COOP_SOUNDS[kind].length, `${kind}: one source a voice`);
    for (const s of sources) { assert.ok(s.started >= c.currentTime, 'started now or after'); assert.ok(s.stopped > s.started, 'and stopped'); }
    const out = c.made.find((n) => n.kind === 'gain' && n.to.includes(bus));
    assert.ok(out, `${kind}: through the bus (the master, so Sound volume governs it)`);
  }
});

test('the three sounds are what they say: a whoosh, a rising leap, a metal clang', () => {
  const freqs = (kind) => { const c = recordingContext(); playCoopSound(kind, { ctx: c, bus: {} }); return c; };
  const thr = freqs('throw');
  const sweep = thr.made.find((n) => n.kind === 'filter' && n.type === 'bandpass').frequency.calls;
  assert.ok(sweep.at(-1)[1] > sweep[0][1] * 3, 'the throw\'s air sweeps up');
  const spr = freqs('spring');
  const twang = spr.made.filter((n) => n.kind === 'osc' && n.type === 'triangle')[0].frequency.calls;
  assert.ok(twang.at(-1)[1] > twang[0][1] * 2, 'the springboard rises');
  const cov = freqs('cover');
  const partials = cov.made.filter((n) => n.kind === 'osc').map((n) => n.frequency.calls[0][1]);
  assert.equal(partials.length, 4);
  for (const f of partials.slice(1)) { const r = f / partials[0]; assert.ok(Math.abs(r - Math.round(r)) > 0.05, `inharmonic partial ${f} (ratio ${r.toFixed(2)}), as struck metal is`); }
  assert.ok(cov.made.some((n) => n.kind === 'noise'), 'with the strike\'s click');
});

test('nothing plays without a running context, at no gain, or for an unknown sound', () => {
  assert.equal(playCoopSound('cover', { ctx: recordingContext('suspended'), bus: {} }), false);
  assert.equal(playCoopSound('cover', { ctx: null, bus: {} }), false);
  assert.equal(playCoopSound('cover', { ctx: recordingContext(), bus: {}, gain: 0 }), false);
  assert.equal(playCoopSound('nope', { ctx: recordingContext(), bus: {} }), false);
});

// Two hosts, A and B, frames through parseClient; `mates` is each one's view of the other.
function pair({ party = true, bGd = 0, bAt = [0.5, 0, 0], entity = null } = {}) {
  let now = 10;
  const motor = new PlayerMotor(new Collider(() => 0), { speed: 50 });
  motor.grounded = true;
  const a = { id: 'playerA1', sounds: [] }, b = { id: 'playerB1', sounds: [], gd: bGd, at: bAt };
  const hosts = {};
  const mk = (me, other, extra) => createCoopThrow({
    send: (d) => { const f = parseClient(JSON.stringify({ t: 'coop', data: d }), { hasHello: true }); if (f.error) return false; hosts[other.id].receive(me.id, f.data); return true; },
    isPartyMate: () => party, yaw: () => 0, peerFeet: (id) => (id === b.id ? b.at : [0, 0, 0]), name: () => 'X',
    say: () => {}, sound: (k) => me.sounds.push(k), now: () => now, ...extra,
  });
  hosts[a.id] = mk(a, b, { motor, mates: () => [{ id: b.id, feet: b.at, gd: b.gd }], entity });
  hosts[b.id] = mk(b, a, { motor: new PlayerMotor(new Collider(() => 0), { speed: 50 }), mates: () => [] });
  return { a, b, A: hosts[a.id], B: hosts[b.id], motor, tick: (s) => { now += s; } };
}

test('which events play which sound, on both players', () => {
  const sp = pair({ bGd: stanceBits({ crouching: true }) });
  sp.A.springBoost();
  assert.deepEqual([sp.a.sounds, sp.b.sounds], [['spring'], ['spring']], 'a springboard on the jumper and the base');
  const th = pair({ bAt: [0, 0, 1] });
  th.A.throwAt('playerB1'); th.tick(COOP.THROW.liftS); th.B.frame();
  assert.deepEqual([th.a.sounds, th.b.sounds], [['throw'], ['throw']], 'a throw on both');
  const cv = pair();
  cv.B.covered('playerA1', 5);
  assert.deepEqual(cv.b.sounds, ['cover'], 'the covered player hears the clang');
  assert.deepEqual(cv.a.sounds, [], 'the holder only with the guard up (here it is down)');
  resetGuard();
  const slots = []; slots[EQUIP_SLOTS.LeftHand] = { templateIndex: 112, currentCondition: 100, maxCondition: 100 };
  const holder = { isPlayer: true, health: 100, maxHealth: 100, fatigue: 6400, equip: { slots }, items: [] };
  stepGuard(holder, { want: true, able: true, dt: 0.05 });
  const up = pair({ entity: holder });
  up.B.covered('playerA1', 5);
  assert.deepEqual(up.a.sounds, ['cover'], 'and the holder hears it with the guard up');
  resetGuard();
});

test('the host\'s marks: covered, covering, springboard', () => {
  const up = stanceBits({ guardUp: true, shield: 111 }), crouch = stanceBits({ crouching: true });
  assert.deepEqual(pair({ bGd: up }).A.marks(false), { covered: true, covering: false, spring: false }, 'a mate\'s raised shield beside me');
  assert.deepEqual(pair({ bGd: up, bAt: [COOP.COVER.reachM + 0.3, 0, 0] }).A.marks(false).covered, false, 'too far to cover');
  assert.deepEqual(pair({ bGd: 0 }).A.marks(true), { covered: false, covering: true, spring: false }, 'my raised shield beside a mate');
  assert.equal(pair({ bGd: 0 }).A.marks(false).covering, false);
  const sp = pair({ bGd: crouch });
  assert.equal(sp.A.marks(false).spring, true, 'beside a crouching mate');
  sp.motor.grounded = false;
  assert.equal(sp.A.marks(false).spring, false, 'not in the air');
  assert.deepEqual(pair({ party: false, bGd: up | crouch }).A.marks(true), { covered: false, covering: false, spring: false }, 'nothing with strangers');
});

test('the classic crosshair draws each mark, and the marks lapse when not refreshed', (t) => {
  t.after(() => setCrosshairCoop(null));
  const cx = 100, cy = 100;
  const above = coopMarkQuads(cx, cy, 1, { covered: true, covering: false, spring: false });
  assert.equal(above.length, 1); assert.ok(above[0][1] < cy, 'covered: a bar above');
  const below = coopMarkQuads(cx, cy, 1, { covered: false, covering: true, spring: false });
  assert.equal(below.length, 1); assert.ok(below[0][1] > cy, 'covering: a bar below');
  const chev = coopMarkQuads(cx, cy, 1, { covered: false, covering: false, spring: true });
  assert.equal(chev.length, 6); assert.ok(chev.every((q) => q[1] < cy && q[4] === CROSSHAIR_SPRING_COLOR), 'spring: a chevron on top');
  assert.ok(Math.min(...chev.map((q) => q[1])) === chev.find((q) => q[0] === cx - 1)[1], 'pointing up: its tip highest');
  setCrosshairCoop({ covered: true }, 1000);
  assert.equal(crosshairCoop(1000 + CROSSHAIR_COOP_MS - 1).covered, true);
  assert.equal(crosshairCoop(1000 + CROSSHAIR_COOP_MS + 1).covered, false, 'leaving online play clears it');
  // Through the real draw: the extra quads appear only with a mark.
  const quads = (m) => { setCrosshairCoop(m); const q = []; drawCrosshairAndModeIcon({ drawScreenQuad: (_t, r, _u, c) => q.push([r, c]) }, { width: 200, height: 200 }, null, { showModeIcon: false }); return q; };
  const plain = quads(null).length;
  assert.equal(quads({ covered: true, covering: true, spring: true }).length, plain + 8);
});

test('the enhanced reticle takes the marks as classes', () => {
  assert.equal(reticleState(false, false, false, { covered: true, covering: false, spring: true }), ' covered spring');
  assert.equal(reticleState(false, true, false, { covering: true }), ' guard covering');
  assert.equal(reticleState(false, false, false), '');
});
