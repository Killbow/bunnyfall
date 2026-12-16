// F3 online: a parry against a puppet foe holds it on its owner's client. Two clients in one process: the owner runs
// the real foe pool (exteriorFoes) and the real tactics foe; the defender's copy is a puppet fed by the foe stream
// (blowWire / applyBlowRecord). The parry's request crosses as a real hit frame (wire.js parseClient).
import test from 'node:test';
import assert from 'node:assert/strict';
import { resetBlows } from '../src/ai/foeBlows.js';
import { tacticsStep, setTacticsClock, resetTactics } from '../src/ai/tactics.js';
import { blowWire, applyBlowRecord, PUPPET_HELD_UNTIL } from '../src/ai/puppetBlows.js';
import { setPref } from '../src/ui/uiPrefs.js';
import { stepGuard, resetGuard, guardStruck } from '../src/combat/shieldGuard.js';
import { setKitClock } from '../src/combat/kits/kitCore.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { EQUIP_SLOTS } from '../src/characters/equip.js';
import { DEFENCE } from '../src/combat/balance/defence.js';
import { parseClient } from '../src/net/wire.js';
import { createExteriorFoes } from '../src/characters/exteriorFoes.js';
import { makeEnemyEntity } from '../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { ownerParryHold, parryHoldFields, PARRY_HOLD_WINDOW_S, PARRY_HOLD_REACH_M } from '../src/combat/parryRelay.js';

const P = DEFENCE.SHIELD_GUARD;
const ORC = 7;
const any = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), construct: () => any() });
const pool = (selfId, out, peers) => {
  const player = { isPlayer: true, level: 20, health: 500, maxHealth: 500, items: [], activeEffects: [], skills: Array(35).fill(50), career: {}, stats: {} };
  const p = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => new Uint8Array(0), getTexture: any(), uploadRecordFrame: any(), playerEntity: player, audio: any(),
    onPlayerHurt: () => {}, currentMinute: () => 720, say: () => {}, rolls: () => 0.5 });
  p.setNet({ room: () => 'cell:1', inRoom: () => true, selfId: () => selfId, now: () => 1e6, staleMs: 1e12, peers, toWire: (q) => q, toScene: (q) => q, onPeerHit: (hit) => { out.push(hit); return true; }, spellOnFoe: () => {} });
  return p;
};
// The relay: the striker's frame as parseClient reads it, delivered to the owner as `from`.
const relay = (hit) => parseClient(JSON.stringify({ t: 'hit', data: hit }), { hasHello: true }).data;

function twoClients(t, { iron = false, defenderAt = [0, 0, 0] } = {}) {
  setPref('enhancedAI', true);
  let now = 0;
  setTacticsClock(() => now); setKitClock(() => now);
  // A pair built after another starts clean: the earlier pair's blow would hold this orc's first wind-up (windupNear).
  resetGuard(); resetTactics(); resetBlows();
  // Client A owns the orc; B is the defender, a peer to A.
  const sentByA = [], sentByB = [];
  const ownerPool = pool('ownerA', sentByA, () => [{ id: 'peerB', feet: defenderAt }, { id: 'peerC', feet: [0, 0, 0.5] }]);
  const defenderPool = pool('peerB', sentByB, () => []);
  const entity = makeEnemyEntity(ORC, ENEMY_BASICS[ORC], null, 10, () => 0.5);
  entity.mobileType = ORC; entity.maxHealth = entity.health = 300;
  const peer = { isPlayer: true, isPeer: true, id: 'peerB', feet: [0, 0, 0], height: 1.8, health: 1 };
  const ai = { feet: [0, 0, -1.6], yaw: 0, height: 1.8, radius: 0.5, _dist: 1.6, collider: { raycast(o, d) { return d[1] < 0 ? o[1] : Infinity; } },
    speed: 3, isHostile: true, canAct: true, inSight: true, detected: true, moving: false, predictedTargetPos: [0, 0, 0], stopDistance: 2.25,
    vitals: () => entity, flee() {}, target: peer, _armedTargeting: true };
  const ownerFoe = { seq: 4, mobileType: ORC, gender: 'male', entity, ai };
  ownerPool.foes.push(ownerFoe);
  // B's copy of the orc, fed by A's stream.
  const pupEntity = { isPlayer: false, mobileType: ORC, health: 300, maxHealth: 300 };
  const remote = { feet: [0, 0, -1.6] };
  const pupFoe = { puppet: 'ownerA', seq: 4, mobileType: ORC, entity: pupEntity, ai: remote };
  const stream = () => { const rec = blowWire(ai, now); applyBlowRecord(remote, rec, { origin: rec.wo, me: true, entity: pupEntity, now }); remote._tac.feet = [0, 0, 0]; return rec; };
  // B's player with a round shield, guard raised just before the landing.
  const slots = []; slots[EQUIP_SLOTS.LeftHand] = { templateIndex: 112, currentCondition: 100, maxCondition: 100 };
  const player = { isPlayer: true, health: 100, maxHealth: 100, fatigue: 6400, equip: { slots }, items: [] };
  setPlayerDoor({ foes: () => [pupFoe], isPuppet: (f) => !!f?.puppet, toFoeOwner: (f, fields) => defenderPool.foeToOwner(f, fields), feet: () => [0, 0, 0], sfx() {}, say() {} });
  t.after(() => { resetTactics(); resetBlows(); setTacticsClock(null); setKitClock(null); setPlayerDoor(null); resetGuard(); });
  // Steps A's orc until its blow lands (streamed to B each frame); B raises the guard 0.1 s before.
  const toLanding = () => {
    stepGuard(player, { want: false, able: true, dt: 1, now });
    for (; now < 20; now += 0.05) {   // a wind-up is a 1-in-10 roll a step: 20 s leaves no room for chance
      tacticsStep(ai, 0, 1.6);
      if (iron && ai._tac.blow) ai._tac.blow.guard = 'iron';
      if (ai._tac.blow?.feint) ai._tac.blow.feint = false;   // an orc is a duelist and may feint (E6); these need a blow that lands
      stream();
      const b = ai._tac.blow;
      if (b && b.land - now <= 0.1 + 1e-9) stepGuard(player, { want: true, able: true, dt: 0.05, now });
      if (ai._tac.landed) return ai._tac.landed;
    }
    assert.fail('the orc never landed its blow');
  };
  return { ownerPool, ownerFoe, ai, remote, pupFoe, pupEntity, player, sentByA, sentByB, stream, toLanding, at: () => now, set: (v) => { now = v; } };
}

test('a parried puppet is held on its owner, and every client sees the hold', (t) => {
  const c = twoClients(t);
  const landed = c.toLanding();
  assert.equal(guardStruck(c.pupEntity, c.player, 10, c.at()), 'parry');
  assert.equal(c.sentByB.length, 1, 'the defender asks the owner once');
  const ask = c.sentByB[0];
  assert.deepEqual({ to: ask.to, i: ask.i, hd: ask.hd, wn: ask.wn }, { to: 'ownerA', i: 4, hd: 1, wn: landed.blow.n });
  assert.equal(ask.dmg, undefined, 'the request carries no damage');
  const before = c.ownerFoe.entity.health;
  assert.equal(c.ownerPool.applyHit('peerB', relay(ask), null), true, 'the owner holds its foe');
  assert.equal(c.ownerFoe.entity.health, before, 'and takes no health');
  assert.ok(c.ai.staggerUntil >= c.at() + P.holdS - 1e-9, 'held for holdS');
  const rec = c.stream();
  assert.equal(rec.ws, 1, 'the hold rides the foe stream as a stagger');
  assert.equal(c.pupEntity.staggerUntil, PUPPET_HELD_UNTIL, 'the defender\'s copy shows it');
  assert.equal(c.ownerPool.applyHit('peerB', relay(ask), null), false, 'one hold a blow');
  assert.equal(c.ownerPool.foeToOwner(c.ownerFoe, { hd: 1, wn: 1 }), false, 'a foe of my own is asked of nobody');
  assert.equal(c.sentByA.length, 0);
  c.set(c.at() + P.holdS + 0.05);
  assert.equal(c.stream().ws, undefined, 'the hold ends');
});

test('the owner refuses a request that does not match its own blow', (t) => {
  const c = twoClients(t);
  const landed = c.toLanding();
  const ask = (o = {}) => relay({ to: 'ownerA', k: 'cell:1', i: 4, hd: 1, wn: landed.blow.n, ...o });
  assert.equal(c.ownerPool.applyHit('peerB', ask({ wn: (landed.blow.n + 1) & 255 }), null), false, 'another blow');
  assert.equal(c.ownerPool.applyHit('peerC', ask(), null), false, 'a peer the blow was not aimed at');
  assert.equal(c.ownerPool.applyHit('peerB', ask({ i: 5 }), null), false, 'another foe');
  assert.equal(c.ownerPool.applyHit('peerB', ask({ wn: undefined }), null), false, 'no blow named');
  c.set(c.at() + PARRY_HOLD_WINDOW_S + 0.05);
  assert.equal(c.ownerPool.applyHit('peerB', ask(), null), false, 'too late');
  assert.ok(!(c.ai.staggerUntil > c.at()), 'nothing held');
});

test('an iron blow, or a defender out of reach, is not held', (t) => {
  const c = twoClients(t, { iron: true });
  const landed = c.toLanding();
  assert.equal(landed.blow.guard, 'iron');
  assert.notEqual(guardStruck(c.pupEntity, c.player, 10, c.at()), 'parry', 'the defender does not parry an iron blow');
  assert.equal(c.sentByB.length, 0);
  assert.equal(c.ownerPool.applyHit('peerB', relay({ to: 'ownerA', k: 'cell:1', i: 4, hd: 1, wn: landed.blow.n }), null), false, 'and the owner holds no iron blow');
  const far = twoClients(t, { defenderAt: [0, 0, PARRY_HOLD_REACH_M + 2] });
  const l2 = far.toLanding();
  assert.equal(far.ownerPool.applyHit('peerB', relay({ to: 'ownerA', k: 'cell:1', i: 4, hd: 1, wn: l2.blow.n }), null), false, 'a defender far from the foe');
});

test('the request is built only from a puppet, and the owner holds only its own foes', () => {
  assert.equal(parryHoldFields({ _tac: { puppet: false, landed: { blow: { n: 3 } } } }), null);
  assert.deepEqual(parryHoldFields({ _tac: { puppet: true, landed: { blow: { n: 259 } } } }), { hd: 1, wn: 3 });
  assert.equal(parryHoldFields({ _tac: { puppet: true } }), null);
  const pup = { ai: { _tac: { puppet: true, landed: { blow: { n: 1 }, at: 0 } }, target: { isPeer: true, id: 'b' }, feet: [0, 0, 0] } };
  assert.equal(ownerParryHold(pup, 'b', { hd: 1, wn: 1 }, { now: 0, peerFeet: [0, 0, 0] }), false);
});
