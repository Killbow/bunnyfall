// C4 co-op throw with two clients in one process: the thrower's and the thrown player's hosts (net/coopThrowHost.js),
// each with a real PlayerMotor on a collider, joined by real coop frames (wire.js parseClient), and the relay's coop
// frame on a stand-in room. D-16: party mates only; the thrown client refuses a hazard, a drop that hurts, water, a
// cancel, and a juggle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerMotor } from '../src/player/motor.js';
import { Collider } from '../src/player/collider.js';
import { createCoopThrow } from '../src/net/coopThrowHost.js';
import { COOP } from '../src/combat/balance/coop.js';
import { parseClient, validCoopData, relaySupportsCoop, RELAY_VERSION, SOCIAL_ROOM } from '../src/net/wire.js';
import { socialMenuRows } from '../src/ui/socialMenu.js';
import { coopFrame } from '../server/src/message/frames/coop.js';
import { BLOCKED_KINDS } from '../src/net/online.js';

const T = COOP.THROW;
const quiet = { directions: {}, forward: 0, strafe: 0 };

function client(id, { ground = () => 0, at = [0, 0, 0] } = {}) {
  const motor = new PlayerMotor(new Collider(ground), { speed: 50 });
  motor.pos[0] = at[0]; motor.pos[1] = at[1]; motor.pos[2] = at[2]; motor.grounded = true;
  for (let i = 0; i < 10; i++) motor.update(1 / 60, quiet, 0);
  return { id, motor, said: [], sent: [], party: new Set(), sounds: 0 };
}

// Two clients A (thrower, facing +z) and B (thrown); frames cross through parseClient, as the relay reads them.
function pair({ ground = () => 0, gap = 1.5, party = true } = {}) {
  let now = 10;
  const a = client('playerA1', { ground }), b = client('playerB1', { ground, at: [0, 0, gap] });
  const hosts = {};
  for (const [me, other] of [[a, b], [b, a]]) {
    if (party) me.party.add(other.id);
    hosts[me.id] = createCoopThrow({
      send: (d) => { const f = parseClient(JSON.stringify({ t: 'coop', data: d }), { hasHello: true }); if (f.error) return false; me.sent.push(f.data); hosts[other.id].receive(me.id, f.data); return true; },
      isPartyMate: (id) => me.party.has(id), motor: me.motor, yaw: () => 0,
      peerFeet: (id) => (id === other.id ? [...other.motor.pos] : null), name: (id) => (id === a.id ? 'Ada' : 'Bo'),
      say: (l) => me.said.push(l), sound: () => { me.sounds++; }, now: () => now,
    });
  }
  const step = (s) => { now += s; return hosts[b.id].frame(); };
  return { a, b, A: hosts[a.id], B: hosts[b.id], step, at: () => now };
}

test('a party mate in reach is thrown after the moment to cancel, and the thrower is told', () => {
  const p = pair();
  assert.deepEqual(p.A.actionsFor('playerB1'), { throwRow: { enabled: true } });
  assert.equal(p.A.throwAt('playerB1'), true);
  assert.deepEqual(p.a.sent[0], { to: 'playerB1', k: 'throw', d: [0, 1] }, 'the way the thrower faces');
  assert.ok(p.B.pending, 'waiting for the lift');
  assert.equal(p.step(T.liftS / 2), null, 'not before the moment to cancel has passed');
  assert.equal(p.b.motor.velY, 0);
  assert.equal(p.step(T.liftS), 'thrown');
  assert.equal(p.b.motor.velY, T.up, 'the thrown motor flies');
  assert.deepEqual(p.b.said, ['Ada throws you.']);
  assert.deepEqual(p.a.said, ['You throw Bo.']);
  assert.equal(p.a.sounds + p.b.sounds, 2, 'both hear it');
});

test('nobody outside the party can throw, and is not answered', () => {
  const p = pair({ party: false });
  assert.deepEqual(p.A.actionsFor('playerB1'), {}, 'no menu row for a stranger');
  assert.equal(p.A.throwAt('playerB1'), false, 'nor a request');
  assert.equal(p.B.receive('playerA1', { k: 'throw', d: [0, 1] }), false, 'a forged request is dropped');
  assert.equal(p.b.sent.length, 0, 'silently');
  assert.equal(p.B.pending, null);
});

test('out of reach: no row, and the thrown client refuses', () => {
  const p = pair({ gap: T.reachM + T.slackM + 1 });
  assert.equal(p.A.actionsFor('playerB1').throwRow.enabled, false);
  p.B.receive('playerA1', { k: 'throw', d: [0, 1] });
  assert.deepEqual(p.b.sent, [{ to: 'playerA1', k: 'nothrow' }]);
  assert.deepEqual(p.a.said, ['Bo can\'t be thrown right now.']);
});

test('a movement key in the moment to cancel keeps the thrown player on their feet', () => {
  const p = pair();
  p.A.throwAt('playerB1');
  p.b.motor.moveForward = 1;
  assert.equal(p.step(T.liftS), 'cancelled');
  assert.equal(p.b.motor.velY, 0);
  assert.deepEqual(p.b.said, ['You stay on your feet.']);
  assert.equal(p.b.sent.at(-1).k, 'nothrow');
});

test('a throw that would land after a hurting drop, or off the world, is refused', () => {
  const cliff = pair({ ground: (x, z) => (z > 3 ? -20 : 0) });
  cliff.A.throwAt('playerB1');
  assert.equal(cliff.step(T.liftS), 'drop');
  assert.equal(cliff.b.motor.velY, 0);
  assert.deepEqual(cliff.b.said, ['Ada tries to throw you, but it isn\'t safe here.']);
  const edge = pair({ ground: (x, z) => (z > 3 ? -Infinity : 0) });
  edge.A.throwAt('playerB1');
  assert.equal(edge.step(T.liftS), 'void');
  const ledge = pair({ ground: (x, z) => (z > 3 ? -3 : 0) });
  ledge.A.throwAt('playerB1');
  assert.equal(ledge.step(T.liftS), 'thrown', 'a drop under the fall threshold is allowed');
});

test('a landing in water is refused', () => {
  const p = pair();
  p.b.motor.waterSurfaceY = 0.5;
  p.A.throwAt('playerB1');
  assert.equal(p.step(T.liftS), 'water');
});

test('one throw a thrower in coolS, and one at a time', () => {
  const p = pair();
  p.A.throwAt('playerB1');
  p.A.throwAt('playerB1');
  assert.equal(p.b.sent.at(-1).k, 'nothrow', 'a second ask while one waits');
  p.step(T.liftS);
  p.b.motor.velY = 0; p.b.motor.grounded = true;
  p.A.throwAt('playerB1');
  assert.equal(p.b.sent.at(-1).k, 'nothrow', 'too soon after the last throw');
  p.step(T.coolS);
  p.A.throwAt('playerB1');
  assert.ok(p.B.pending, 'after coolS it is taken again');
});

test('the motor\'s own states refuse (a climb, a swim) and the thrower is told', () => {
  const p = pair();
  p.A.throwAt('playerB1');
  p.b.motor._swimming = true;
  Object.defineProperty(p.b.motor, 'swimming', { get: () => true, configurable: true });
  assert.equal(p.step(T.liftS), 'state');
  assert.equal(p.b.sent.at(-1).k, 'nothrow');
});

test('the wire: a coop frame is bounded and a block holds it back', () => {
  assert.deepEqual(validCoopData({ to: 'playerB1', k: 'throw', d: [0.6, 0.8] }), { to: 'playerB1', k: 'throw', d: [0.6, 0.8] });
  for (const bad of [{ to: 'playerB1', k: 'throw', d: [3, 4] }, { to: 'playerB1', k: 'throw' }, { to: 'x', k: 'thrown' }, { to: 'playerB1', k: 'launch' }, { to: 'playerB1', k: 'throw', d: [NaN, 1] }])
    assert.equal(validCoopData(bad), null, JSON.stringify(bad));
  assert.deepEqual(validCoopData({ to: 'playerB1', k: 'thrown', extra: 1 }), { to: 'playerB1', k: 'thrown' }, 'projected');
  assert.equal(parseClient(JSON.stringify({ t: 'coop', data: { to: 'playerB1', k: 'throw', d: [0, 1] } }), { hasHello: false }).error, 'coop before hello');
  assert.ok(BLOCKED_KINDS.includes('coop'));
  assert.equal(relaySupportsCoop('world306'), false, 'an older relay closes on an unknown frame, so nothing is sent to it');
  assert.equal(relaySupportsCoop(RELAY_VERSION), true);
});

test('the relay routes a coop frame to the named player with the sender\'s account', () => {
  const sent = [], junk = [];
  const room = { _meterCoop: (_ws, a) => a, _idFirst: (to) => (to === 'playerB1' ? [{ ws: 'B' }] : null), _senderFunnel: () => true,
    _send: (ws, s) => sent.push([ws, JSON.parse(s)]), _junk: (ws) => junk.push(ws) };
  const a = { id: 'playerA1', sub: 'acctA', key: 'cell:1' };
  coopFrame.call(room, 'A', a, { data: { to: 'playerB1', k: 'throw', d: [0, 1] } });
  assert.deepEqual(sent, [[{ ws: 'B' }, { t: 'coop', id: 'playerA1', sub: 'acctA', data: { to: 'playerB1', k: 'throw', d: [0, 1] } }]]);
  coopFrame.call(room, 'A', a, { data: { to: 'playerA1', k: 'throw', d: [0, 1] } });
  assert.deepEqual(junk, ['A'], 'a frame to oneself is junk');
  coopFrame.call(room, 'A', { ...a, key: SOCIAL_ROOM }, { data: { to: 'playerB1', k: 'thrown' } });
  assert.equal(sent.length, 1, 'not in the social room');
});

test('the peer menu offers Throw forward only when asked to', () => {
  assert.equal(socialMenuRows({ peerId: 'p1' }).some((r) => r.key === 'throw'), false);
  const row = socialMenuRows({ peerId: 'p1', throwRow: { enabled: true } }).find((r) => r.key === 'throw');
  assert.deepEqual(row.act, { k: 'coop.throw', peer: 'p1' });
  assert.equal(socialMenuRows({ peerId: 'p1', throwRow: { enabled: false, why: 'too far' } }).find((r) => r.key === 'throw').why, 'too far');
});

test('the session sends a coop frame only through a relay that routes it, to a player it reaches', async () => {
  const { OnlineSession } = await import('../src/net/online.js');
  const s = new OnlineSession({ id: 'playerA1' });
  const out = [];
  const ws = { send: (x) => out.push(JSON.parse(x)) };
  s.room = 'cell:1'; s.status = 'open'; s._ws = ws; s._welcomed.add(ws);
  s._rooms.set('cell:1', new Map([['playerB1', {}]]));
  const ask = { to: 'playerB1', k: 'throw', d: [0, 1] };
  assert.equal(s.sendCoop(ask), false, 'not before the welcome says the relay routes coop frames');
  s.coopOk = true;
  assert.equal(s.sendCoop({ ...ask, to: 'playerC1' }), false, 'nor to a player no socket reports');
  assert.equal(s.sendCoop({ ...ask, d: [2, 0] }), false, 'nor a malformed one');
  assert.equal(s.sendCoop(ask), true);
  assert.deepEqual(out, [{ t: 'coop', data: ask }]);
});
