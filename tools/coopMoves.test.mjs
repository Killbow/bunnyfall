// C2 cover and C3 springboard: the pose bits on the wire and through the peer's interpolation, the springboard through
// a real PlayerMotor's jump, cover through the real blow-taken registry and struck listener, and two hosts joined by
// real coop frames (wire.js parseClient).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stanceBits, stanceOf, springBase } from '../src/combat/coopStance.js';
import { coverFrom, setCoverSource, coverStruck } from '../src/combat/shieldCover.js';
import { stepGuard, guardState, resetGuard, guardCovered } from '../src/combat/shieldGuard.js';
import { blowTakenScale } from '../src/combat/blowTaken.js';
import { setKitClock } from '../src/combat/kits/kitCore.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { EQUIP_SLOTS } from '../src/characters/equip.js';
import { DEFENCE } from '../src/combat/balance/defence.js';
import { COOP } from '../src/combat/balance/coop.js';
import { validPose, poseChanged, parseClient } from '../src/net/wire.js';
import { lerpPose } from '../src/net/online.js';
import { createCoopThrow } from '../src/net/coopThrowHost.js';
import { PlayerMotor } from '../src/player/motor.js';
import { Collider } from '../src/player/collider.js';

const KEEP = DEFENCE.SHIELD_GUARD.keep;

test('the stance bits: crouch, a raised shield and its keep, through the wire and the peer\'s easing', () => {
  assert.equal(stanceBits({}), 0);
  for (const shield of [109, 110, 111, 112]) {
    const gd = stanceBits({ crouching: true, guardUp: true, shield });
    assert.deepEqual(stanceOf(gd), { crouching: true, guardUp: true, keep: KEEP[shield] });
  }
  assert.deepEqual(stanceOf(stanceBits({ guardUp: true, shield: null })), { crouching: false, guardUp: false, keep: null }, 'no shield, no guard sent');
  const base = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  assert.equal(validPose({ ...base, gd: 13 }).gd, 13);
  assert.equal('gd' in validPose({ ...base, gd: 0 }), false, 'left out at 0: the old bytes');
  assert.equal('gd' in validPose({ ...base, gd: 16 }), false, 'out of range dropped');
  assert.equal(poseChanged(validPose(base), validPose({ ...base, gd: 1 })), true, 'a crouch is sent at once');
  const out = lerpPose(validPose({ ...base, gd: 3 }), validPose({ ...base, gd: 3 }), 0.5, {});
  assert.equal(out.gd, 3, 'the peer\'s drawn pose keeps it');
  assert.equal(lerpPose(validPose(base), validPose(base), 0.5, out).gd, undefined, 'and drops it when it ends');
});

test('springBase: only a crouching mate, near and level', () => {
  const crouch = stanceBits({ crouching: true });
  assert.equal(springBase([0, 0, 0], [{ id: 'a', feet: [0.5, 0, 0], gd: crouch }]).id, 'a');
  assert.equal(springBase([0, 0, 0], [{ id: 'a', feet: [0.5, 0, 0], gd: 0 }]), null, 'standing is no springboard');
  assert.equal(springBase([0, 0, 0], [{ id: 'a', feet: [COOP.SPRING.reachM + 0.2, 0, 0], gd: crouch }]), null, 'too far');
  assert.equal(springBase([0, 0, 0], [{ id: 'a', feet: [0.5, COOP.SPRING.levelM + 0.2, 0], gd: crouch }]), null, 'not level');
  assert.equal(springBase([0, 0, 0], [{ id: 'b', feet: [0.3, 0, 0], gd: crouch }, { id: 'a', feet: [0.9, 0, 0], gd: crouch }]).id, 'b', 'the nearest');
  assert.equal(springBase([0, 0, 0], [{ id: 'a', feet: [0.9, 0, 0], gd: crouch }, { id: 'b', feet: [0.3, 0, 0], gd: crouch }]).id, 'b', 'in any order');
});

// Two hosts A and B, frames through parseClient; `mates` is each one's view of the other's pose.
function pair({ party = true, bGd = 0, bAt = [0.5, 0, 0], aEntity = null } = {}) {
  let now = 10;
  const a = { id: 'playerA1', said: [], motor: new PlayerMotor(new Collider(() => 0), { speed: 50 }) };
  const b = { id: 'playerB1', said: [], gd: bGd, at: bAt };
  const hosts = {};
  const mk = (me, other, extra) => createCoopThrow({
    send: (d) => { const f = parseClient(JSON.stringify({ t: 'coop', data: d }), { hasHello: true }); if (f.error) return false; hosts[other.id].receive(me.id, f.data); return true; },
    isPartyMate: () => party, yaw: () => 0, peerFeet: () => null, name: (id) => (id === a.id ? 'Ada' : 'Bo'),
    say: (l) => me.said.push(l), now: () => now, ...extra,
  });
  hosts[a.id] = mk(a, b, { motor: a.motor, mates: () => [{ id: b.id, feet: b.at, gd: b.gd }], entity: aEntity });
  hosts[b.id] = mk(b, a, { motor: { pos: [0, 0, 0] }, mates: () => [] });
  return { a, b, A: hosts[a.id], B: hosts[b.id], tick: (s) => { now += s; } };
}

function apex(jumpBoost) {
  const m = new PlayerMotor(new Collider(() => 0), { speed: 50 }, { jumpBoost });
  m.grounded = true;
  const quiet = { directions: {}, forward: 0, strafe: 0 };
  for (let i = 0; i < 30; i++) m.update(1 / 60, quiet, 0);
  let top = 0;
  for (let i = 0; i < 240; i++) { m.update(1 / 60, { ...quiet, jump: i < 3 }, 0); top = Math.max(top, m.pos[1]); }
  return top;
}

test('a jump beside a crouching party mate springs about three times as high; the base is told', () => {
  const p = pair({ bGd: stanceBits({ crouching: true }) });
  const plain = apex(() => 1);
  const sprung = apex(() => p.A.springBoost());
  assert.ok(sprung / plain > 2.6 && sprung / plain < 3.4, `apex ${sprung.toFixed(2)} vs ${plain.toFixed(2)}`);
  assert.deepEqual(p.a.said.slice(0, 1), ['You leap off Bo.']);
  assert.deepEqual(p.b.said.slice(0, 1), ['Ada leaps off you.']);
  const standing = pair({ bGd: 0 });
  assert.equal(standing.A.springBoost(), 1, 'a standing mate is no springboard');
  const stranger = pair({ party: false, bGd: stanceBits({ crouching: true }) });
  assert.equal(stranger.A.springBoost(), 1, 'nor a crouching stranger');
  assert.deepEqual(stranger.b.said, []);
});

test('coverFrom: the holder between the blow and me', () => {
  const up = stanceBits({ guardUp: true, shield: 111 });
  const holder = { id: 'h', feet: [0, 0, 0], gd: up };
  assert.deepEqual(coverFrom([0, 0, 5], [0, 0, -1], [holder]), { id: 'h', keep: KEEP[111] }, 'straight behind');
  assert.ok(coverFrom([0, 0, 5], [0.6, 0, -1], [holder]), 'behind at an angle');
  assert.equal(coverFrom([0, 0, 5], [1, 0, 0], [holder]), null, 'beside the holder (90 degrees)');
  assert.equal(coverFrom([0, 0, 5], [0, 0, 1], [holder]), null, 'in front of the shield');
  assert.equal(coverFrom([0, 0, 5], [0, 0, -COOP.COVER.reachM - 0.1], [holder]), null, 'too far behind');
  assert.equal(coverFrom([0, 0, 5], [0, 0, -1], [{ ...holder, gd: 0 }]), null, 'no guard up');
  const tower = { id: 't', feet: [0, 0, 0.1], gd: stanceBits({ guardUp: true, shield: 112 }) };
  assert.equal(coverFrom([0, 0, 5], [0, 0, -1], [holder, tower]).id, 't', 'the best shield');
});

function coverRig(t, { holders, mine = [0, 0, -1], fx = null } = {}) {
  let now = 10;
  setKitClock(() => now); setTacticsClock(() => now);
  resetGuard();
  const player = { isPlayer: true, health: 100, maxHealth: 100, fatigue: 6400, equip: { slots: [] }, items: [] };
  const foeEntity = { isPlayer: false, health: 50, maxHealth: 50 };
  const foe = { entity: foeEntity, ai: { feet: [0, 0, 5], ...(fx ? { _blowFx: { ...fx, at: now } } : {}) } };
  setPlayerDoor({ foes: () => [foe], isPuppet: () => false, feet: () => mine, sfx() {}, say() {} });
  const reported = [];
  setCoverSource(() => holders, (id, dmg) => reported.push([id, dmg]));
  t.after(() => { setKitClock(null); setTacticsClock(null); setPlayerDoor(null); setCoverSource(null, null); resetGuard(); });
  return { player, foeEntity, reported };
}

test('cover through the real blow-taken registry: the holder\'s keep, reported to the holder', (t) => {
  const up = stanceBits({ guardUp: true, shield: 110 });
  const r = coverRig(t, { holders: [{ id: 'playerH1', feet: [0, 0, 0], gd: up }] });
  const covered = blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' });
  setCoverSource(() => [], null);
  const bare = blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' });
  assert.ok(Math.abs(covered / bare - KEEP[110]) < 1e-9, `${covered} / ${bare}`);
  setCoverSource(() => [{ id: 'playerH1', feet: [0, 0, 0], gd: up }], (id, dmg) => r.reported.push([id, dmg]));
  blowTakenScale(r.foeEntity, r.player, null, { kind: 'arrow' });
  coverStruck(r.foeEntity, r.player, 7);
  assert.deepEqual(r.reported, [['playerH1', 7]], 'the struck blow goes to the holder');
  coverStruck(r.foeEntity, r.player, 7);
  assert.equal(r.reported.length, 1, 'once');
  assert.equal(blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' }), blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' }));
  setCoverSource(() => [], null);
  const spellBare = blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' });
  setCoverSource(() => [{ id: 'playerH1', feet: [0, 0, 0], gd: up }], null);
  assert.equal(blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' }), spellBare, 'spells are not covered');
});

test('area blows (ring, slam) are not covered', (t) => {
  const up = stanceBits({ guardUp: true, shield: 112 });
  const r = coverRig(t, { holders: [{ id: 'playerH1', feet: [0, 0, 0], gd: up }], fx: { kind: 'ring', iron: false } });
  const withHolder = blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' });
  setCoverSource(() => [], null);
  assert.equal(withHolder, blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' }));
});

test('the holder pays for a covered blow with guard poise, only while the guard is up', (t) => {
  let now = 10;
  setKitClock(() => now); setTacticsClock(() => now);
  t.after(() => { setKitClock(null); setTacticsClock(null); resetGuard(); });
  resetGuard();
  const slots = []; slots[EQUIP_SLOTS.LeftHand] = { templateIndex: 112, currentCondition: 100, maxCondition: 100 };
  const holder = { isPlayer: true, health: 100, maxHealth: 100, fatigue: 6400, equip: { slots }, items: [] };
  assert.equal(guardCovered(holder, 10, now), false, 'guard down: nothing');
  stepGuard(holder, { want: true, able: true, dt: 0.05, now });
  const p = pair({ aEntity: holder });
  const before = guardState().poise, fat = holder.fatigue;
  p.B.covered('playerA1', 10);
  assert.ok(guardState().poise < before, 'the holder\'s poise drops');
  assert.ok(holder.fatigue < fat, 'and fatigue');
  assert.deepEqual(p.a.said, ['You cover Bo.']);
  assert.deepEqual(p.b.said, ['Covered by Ada.']);
  p.B.covered('playerA1', 10);
  assert.equal(p.a.said.length, 1, 'the line is not repeated within sayS');
  const strangers = pair({ party: false, aEntity: holder });
  const poise = guardState().poise;
  assert.equal(strangers.B.covered('playerA1', 10), false);
  assert.equal(guardState().poise, poise, 'no cost from a stranger');
  assert.equal(strangers.A.receive('playerB1', { k: 'cover', n: 10 }), false, 'nor from a forged frame');
  assert.equal(guardState().poise, poise);
});
