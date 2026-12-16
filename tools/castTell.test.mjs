// E2 (renaissance FOES-04): an enemy's spell winds up before it is cast, through the real tactics brain.
import assert from 'node:assert/strict';
import test from 'node:test';
import { resetBlows } from '../src/ai/foeBlows.js';
import { tacticsStep, setTacticsClock, resetTactics, noteLocalPlayer, breakWindup } from '../src/ai/tactics.js';
import { blowWire, applyBlowRecord, puppetBlowTurn } from '../src/ai/puppetBlows.js';
import { castTells, castWindup } from '../src/ai/castTell.js';
import { MOVE_WIRE, MOVE_STANDS_FOR } from '../src/bestiary/moves.js';
import { EnemyCaster } from '../src/characters/enemyCasting.js';
import { setPref } from '../src/ui/uiPrefs.js';

const MISSILE = Object.freeze({ index: 7, rangeType: 2 });
const TOUCH = Object.freeze({ index: 10, rangeType: 1 });
const SELF = Object.freeze({ index: 9, rangeType: 0 });

function rig(t, { tactics = true, spell = MISSILE, touch = false, z = -8, level = 10 } = {}) {
  setPref('enhancedAI', tactics);
  let now = 0;
  setTacticsClock(() => now);
  noteLocalPlayer([0, 0, 0], [0, 0, 1]);
  t.after(() => { resetTactics(); resetBlows(); setTacticsClock(null); setPref('enhancedAI', true); });
  const entity = { mobileType: 1, team: 'Magic', health: 100, maxHealth: 100, level, spells: [spell] };
  const ai = { feet: [0, 0, z], yaw: 0, height: 1.8, _dist: Math.abs(z), collider: { raycast(o, d) { return d[1] < 0 ? o[1] : Infinity; } },
    speed: 3, isHostile: true, canAct: true, inSight: true, detected: true, predictedTargetPos: [0, 0, 0], stopDistance: 2.25,
    vitals: () => entity, flee() {} };
  const caster = new EnemyCaster(entity, () => 0);
  let pending = { spell, touch };
  caster.decide = () => { const d = pending; pending = null; return d; };
  const target = [0, 0, 0];
  const frame = (to) => { now = to; tacticsStep(ai, -ai.feet[0], -ai.feet[2]); return caster.update(0.05, ai, {}, target, {}); };
  return { ai, entity, caster, frame, at: () => now };
}

test('a missile spell winds up down a lane to its target and is cast only when the wind-up lands', (t) => {
  const r = rig(t);
  r.frame(0);
  assert.equal(r.frame(0.05), null);
  const b = r.ai._tac.blow;
  assert.equal(b.kind, 'cast');
  assert.ok(Math.abs(b.ahead - 8) < 1e-9);
  assert.equal(r.ai._blowHold, false, 'a cast holds no swing');
  let out = null, at = 0;
  for (let time = 0.1; time < 3 && !out; time += 0.05) { out = r.frame(time); at = time; }
  assert.deepEqual(out, { spell: MISSILE, touch: false });
  assert.ok(Math.abs(at - b.land) <= 0.051, 'released on the landing frame');
  assert.equal(r.frame(at + 0.05), null, 'released once');
});

test('the lane follows a target that moves during the wind-up', (t) => {
  const r = rig(t);
  r.frame(0); r.frame(0.05);
  const b = r.ai._tac.blow;
  noteLocalPlayer([3, 0, 0], [0, 0, 1]);
  r.ai._dist = Math.hypot(3, 8);
  const target = [3, 0, 0];
  tacticsStep(r.ai, target[0] - r.ai.feet[0], target[2] - r.ai.feet[2]);
  assert.ok(Math.abs(b.yaw - Math.atan2(3, 8)) < 1e-6);
  assert.ok(Math.abs(b.ahead - Math.hypot(3, 8)) < 1e-6);
});

test('a stagger breaks the wind-up and the spell is never cast', (t) => {
  const r = rig(t);
  r.frame(0); r.frame(0.05);
  assert.equal(breakWindup(r.ai), true);
  for (let time = 0.1; time < 3; time += 0.05) assert.equal(r.frame(time), null);
  assert.equal(r.caster.held, null);
});

test('a knockback breaks the wind-up the same way', (t) => {
  const r = rig(t);
  r.frame(0); r.frame(0.05);
  r.ai.knockbackSpeed = 4;
  assert.equal(r.frame(0.1), null);
  r.ai.knockbackSpeed = 0;
  for (let time = 0.15; time < 3; time += 0.05) assert.equal(r.frame(time), null);
});

test('a touch spell winds up quicker and whiffs when its target steps out of reach', (t) => {
  // In reach, the Imp may also roll a melee wind-up (BLOW_CHANCE) before the spell; this checks the spell's.
  t.mock.method(Math, 'random', () => 0.99);
  const r = rig(t, { spell: TOUCH, touch: true, z: -1.5 });
  r.frame(0); r.frame(0.05);
  const b = r.ai._tac.blow;
  assert.ok(Math.abs(b.land - b.start - castWindup(true, r.entity)) < 1e-9);
  assert.ok(castWindup(true, r.entity) < castWindup(false, r.entity));
  r.ai._dist = 6;
  let out = null;
  for (let time = 0.1; time < 3 && !out; time += 0.05) out = r.frame(time);
  assert.equal(out, null);
});

test('a spell on the caster alone has no wind-up and is cast at once', (t) => {
  assert.equal(castTells(SELF), false);
  const s = rig(t, { spell: SELF });
  assert.deepEqual(s.frame(0), { spell: SELF, touch: false });
  assert.notEqual(s.ai._tac.state, 'windup');
});

test('a classic-AI caster casts on its decision frame', (t) => {
  const r = rig(t, { tactics: false });
  assert.deepEqual(r.frame(0), { spell: MISSILE, touch: false });
});

test('peers draw the cast from the wire; old peers see the aimed lane', (t) => {
  assert.equal(MOVE_WIRE.indexOf('cast'), 2);
  assert.equal(MOVE_STANDS_FOR.cast, 'aimed');
  const r = rig(t);
  r.frame(0); r.frame(0.05);
  const rec = blowWire(r.ai, 0.05);
  assert.equal(rec.wm, 2);
  const remote = {};
  applyBlowRecord(remote, rec, { origin: rec.wo, me: true, entity: r.entity, now: 0.05 });
  assert.equal(remote._tac.blow.kind, 'cast');
  assert.equal(puppetBlowTurn(remote, [0, 0, 0], 0.1).hold, false, 'a peer holds no swing for a cast');
});

test('a real cast decision (the classic picker and roll) winds up first, then casts once', (t) => {
  const r = rig(t);
  delete r.caster.decide;
  const fireball = { index: 14, rangeType: 4, effects: [{ type: 4, subType: 0 }] };
  r.entity.spells = [fireball]; r.entity.magicka = 100;
  r.ai.giveUpTimer = 10; r.ai.yaw = 0; r.ai.hasClearPathToShootProjectile = () => true;
  const attack = { machine: { state: 'Idle' }, meleeTimer: 1 };
  const casts = [];
  let firstWindup = null;
  for (let time = 0; time < 4; time += 0.05) {
    setTacticsClock(() => time);
    tacticsStep(r.ai, -r.ai.feet[0], -r.ai.feet[2]);
    r.ai.feet = [0, 0, -8]; r.ai._dist = 8; r.ai.yaw = 0;
    const out = r.caster.update(0.05, r.ai, attack, [0, 0, 0], {});
    if (firstWindup == null && r.ai._tac?.blow?.kind === 'cast') firstWindup = time;
    if (out) casts.push(time);
  }
  assert.ok(firstWindup != null, 'the decision began a cast wind-up');
  assert.ok(casts.length >= 1, 'and the spell was cast');
  assert.ok(casts[0] - firstWindup >= castWindup(false, r.entity) - 0.051, 'no earlier than the wind-up allows');
});
