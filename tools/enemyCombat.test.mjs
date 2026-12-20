import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOW, inBlow, resetBlows } from '../src/ai/foeBlows.js';
import { tacticsStep, setTacticsClock, resetTactics, noteLocalPlayer, tokensOut, LOCAL_TARGET } from '../src/ai/tactics.js';
import { blowWire, applyBlowRecord } from '../src/ai/puppetBlows.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { EnemyAI } from '../src/characters/enemyMotor.js';
import { Collider } from '../src/player/collider.js';
import { getTargets, PLAYER_TARGET } from '../src/characters/enemyTargets.js';
import { setPref } from '../src/ui/uiPrefs.js';
import { revenantFleeHealth, revenantFleeStep, enemiesFlee, REVENANT_FLEE_CHANCE } from '../src/revenants/revenant.js';
import { attackSlots } from '../src/ai/encounterPressure.js';
import { ARCHETYPES } from '../src/bestiary/profiles.js';

function setup(t) {
  setPref('enhancedAI', true);
  let now = 0;
  setTacticsClock(() => now);
  noteLocalPlayer([0, 0, 0], [0, 0, 1]);
  t.after(() => { resetTactics(); resetBlows(); setTacticsClock(null); });
  return value => { now = value; };
}

function enemy(mobileType, x = 0, z = -4) {
  const entity = { mobileType, team: 'Orcs', health: 100, maxHealth: 100, level: 1 };
  const ai = { feet: [x, 0, z], yaw: 0, height: 1.8, _dist: Math.hypot(x, z), collider: {
    raycast(origin, dir) { return dir[1] < 0 ? origin[1] : Infinity; },
  }, speed: 3, isHostile: true, canAct: true, inSight: true, detected: true,
  predictedTargetPos: [0, 0, 0], stopDistance: 2.25, vitals: () => entity,
  flee(from, seconds) { this.fleeLeft = seconds; } };
  return { ai, entity };
}

const step = (foe) => tacticsStep(foe.ai, -foe.ai.feet[0], -foe.ai.feet[2]);

function advance(foe, clock, to) {
  const from = foe.ai._tac.seen;
  for (let time = from + 0.05; time < to; time += 0.05) {
    clock(time);
    step(foe);
  }
  clock(to);
  step(foe);
}

for (const name of ['Spider', 'Harpy', 'Werewolf']) {
  test(name + ' commits to a telegraphed landing and keeps its footprint across the wire', t => {
    const clock = setup(t);
    const foe = enemy(MOBILE_TYPES[name]);
    step(foe);
    const start = foe.ai._tac.blow;
    assert.equal(start.kind, 'leap');
    const remote = {};
    const record = blowWire(foe.ai, 0);
    applyBlowRecord(remote, record, { origin: record.wo, entity: foe.entity, now: 0 });
    assert.equal(remote._tac.blow.dim.r, start.dim.r);
    assert.ok(start.dim.r < BLOW.leap.r);
    assert.equal(inBlow(start, 0, 0), true);
    assert.equal(inBlow(start, 2, 0), false);
    noteLocalPlayer([2, 0, 0], [0, 0, 1]);
    advance(foe, clock, start.jumpAt + 0.02);
    assert.equal(start.yaw, 0);
    if (name === 'Harpy') assert.deepEqual(foe.ai.destination, [0, 0.45, 0]);
    foe.ai.feet = [0, 0, 0];
    advance(foe, clock, start.land + 0.02);
    assert.equal(foe.ai._blowVerdict, false);
    assert.equal(foe.ai._tac.state, name === 'Werewolf' ? 'chain' : 'overreach');
    if (name === 'Werewolf') {
      foe.ai._blowVerdict = null;
      advance(foe, clock, foe.ai._tac.chainAt + 0.01);
      assert.equal(foe.ai._tac.blow.kind, 'sweep');
    }
  });
}

test('the Orc Sergeant answers damage pressure with a fixed, short shove', t => {
  const clock = setup(t);
  const foe = enemy(MOBILE_TYPES.OrcSergeant, 0, -2);
  step(foe);
  assert.equal(foe.ai._tac.blow, null);
  foe.entity.health = 82;
  clock(0.1);
  step(foe);
  const shove = foe.ai._tac.blow;
  assert.equal(shove.kind, 'lunge');
  noteLocalPlayer([1.5, 0, 0], [0, 0, 1]);
  clock(0.3);
  step(foe);
  assert.equal(shove.yaw, 0);
  assert.equal(inBlow(shove, 0, 0.7), false);
});

test('the Giant stomps close and follows with a sweep on the next attack', t => {
  const clock = setup(t);
  const foe = enemy(MOBILE_TYPES.Giant, 0, -1.7);
  step(foe);
  const stomp = foe.ai._tac.blow;
  assert.equal(stomp.kind, 'slam');
  assert.equal(inBlow(stomp, 0, -2.7), true);
  advance(foe, clock, stomp.land + 0.02);
  assert.equal(foe.ai._tac.state, 'recover');
  const next = Math.max(foe.ai._tac.blowReady, foe.ai._tac.speciesReady) + 0.01;
  advance(foe, clock, next);
  assert.equal(foe.ai._tac.blow.kind, 'sweep');
});

test('seven nearby rats use four melee slots and one more as a swarm, and keep a wounded ally fighting', t => {
  const clock = setup(t);
  const foes = Array.from({ length: 7 }, (_, index) => enemy(MOBILE_TYPES.Rat, (index - 3) / 2, -3));
  for (const foe of foes) step(foe);
  clock(0.1);
  for (const foe of foes) step(foe);
  assert.equal(tokensOut(LOCAL_TARGET, 'melee'), attackSlots(7, 2) + ARCHETYPES.swarm.tokens);
  assert.equal(attackSlots(7, 2), 4);
  foes[0].entity.health = 5;
  clock(0.2);
  for (const foe of foes) step(foe);
  assert.equal(foes[0].ai.fleeLeft, undefined);
  assert.equal(foes[0].ai._tac.supported, true);
  resetTactics();
  noteLocalPlayer([0, 0, 0], [0, 0, 1]);
  const solo = enemy(MOBILE_TYPES.Rat);
  solo.entity.health = 5;
  step(solo);
  assert.equal(solo.ai.fleeLeft, undefined, 'enemies fleeing is switched off (mods/contentOff.js), so a lone rat fights on');
  assert.equal(revenantFleeHealth({ health: 25, maxHealth: 100 }), false);
  assert.ok(REVENANT_FLEE_CHANCE < 0.2);
});

test('with enemies fleeing switched off, a marked foe at low health never starts a run, whatever it rolls', () => {
  assert.equal(enemiesFlee(), false);
  let fled = false;
  const f = { fleeing: false, entity: { health: 1, maxHealth: 100, eliteFoe: true, level: 20 }, ai: { feet: [0, 0, 0], isHostile: true, flee() { fled = true; } } };
  assert.equal(revenantFleeStep(f, [0, 0, 2], { rolls: () => 0 }), null);
  assert.equal(f.fleeing, false);
  assert.equal(fled, false);
});

test('hostiles focus a visible player while other factions can still fight out of sight', () => {
  const self = enemy(MOBILE_TYPES.Orc, 0, 0);
  const other = enemy(MOBILE_TYPES.Rat, 0, 1);
  other.entity.team = 'Vermin';
  const options = { infighting: true };
  assert.equal(getTargets(self, [other], [0, 0, 12], options).target, PLAYER_TARGET);
  assert.equal(getTargets(self, [other], [0, 0, -12], options).target, other);
  assert.equal(getTargets(self, [other], [0, 0, -12], { infighting: false, dropLocal: true }).target, null);
});

test('the Harpy dives through the real flyer motor and pauses near the floor', t => {
  const clock = setup(t);
  const mobileType = MOBILE_TYPES.Harpy;
  const entity = { mobileType, level: 8, maxHealth: 50, health: 50 };
  const ai = new EnemyAI(new Collider(() => 0), [0, 1.6, -5], 0,
    { mobileId: mobileType, behaviour: 'Flying', vitals: () => entity });
  ai.giveUpTimer = 100;
  ai.lastKnownTargetPos = [0, 0, 0];
  ai.predictedTargetPos = [0, 0, 0];
  let dived = false, landed = false;
  for (let frame = 0; frame < 135; frame++) {
    clock(frame / 60);
    ai.update(1 / 60, [0, 0, 0]);
    dived ||= ai._tac?.blow?.dim?.dive === true;
    if (dived && ai._tac?.state === 'recover') { landed = true; break; }
  }
  assert.ok(landed, JSON.stringify({ feet: ai.feet, state: ai._tac?.state, dived }));
  assert.ok(ai.feet[1] < 0.85);
  assert.ok(Math.abs(ai.feet[2]) < 1.25);
  assert.equal(ai._blowVerdict, true);
});
