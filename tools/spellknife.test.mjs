import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMY_BASICS, enemyDisplayName } from '../src/characters/enemyBasics.js';
import { installSpellknife } from '../src/characters/spellknifeInstall.js';
import { SPELLKNIFE, BLINK_WINDUP, rollSpellknife } from '../src/characters/spellknife.js';
import { SPELLKNIFE_BURST, spellknifeDestination, takeSpellknifeBurst } from '../src/characters/spellknifeBlink.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { MobileUnit } from '../src/characters/mobileUnit.js';
import { bossStrike } from '../src/characters/bossTraits.js';
import { noteLocalPlayer, releaseTactics, resetTactics, tacticsStep } from '../src/ai/tactics.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { applyBlowRecord, blowWire, puppetBlowTurn } from '../src/ai/puppetBlows.js';
import { applySpell } from '../src/magic/effects.js';
import { setPref, getPref } from '../src/ui/uiPrefs.js';

installSpellknife();

const clear = {
  raycast: (origin, dir) => dir[1] === -1 ? origin[1] : Infinity,
  sphereOverlaps: () => false,
};
const blocked = { ...clear, raycast: (origin, dir) => dir[1] === -1 ? origin[1] : 0.2 };

test('Spellknife registration, encounter eligibility, and spell damage resistance', () => {
  assert.equal(enemyDisplayName(SPELLKNIFE), 'Spellknife Assassin');
  const row = ENEMY_BASICS[SPELLKNIFE];
  assert.deepEqual([row.level, row.minHealth, row.maxHealth], [12, 66, 86]);
  assert.equal(MobileUnit.resolveGender('unspecified', row, SPELLKNIFE), 'female');
  assert.equal(rollSpellknife(MOBILE_TYPES.Assassin, 9, () => 0), MOBILE_TYPES.Assassin);
  assert.equal(rollSpellknife(MOBILE_TYPES.Assassin, 10, () => 0.119), SPELLKNIFE);
  assert.equal(rollSpellknife(MOBILE_TYPES.Assassin, 10, () => 0.12), MOBILE_TYPES.Assassin);
  assert.equal(rollSpellknife(MOBILE_TYPES.Rat, 15, () => assert.fail('Rat should spend no roll')), MOBILE_TYPES.Rat);

  const entity = { mobileType: SPELLKNIFE };
  for (const element of [0, 1, 2, 3, 4]) assert.equal(bossStrike(entity, 40, { kind: 'spell', element }).damage, 24);
  assert.equal(bossStrike(entity, 40, { kind: 'melee' }).damage, 40);
  assert.equal(bossStrike(entity, 40, { kind: 'spell', whole: true }).damage, 40);
});

test('blink chooses open ground on the target floor and alternates flank order', () => {
  const ai = { feet: [0, 0, 0], collider: clear };
  const target = [0, 0, 5];
  assert.ok(spellknifeDestination(ai, target)[0] > 0);
  ai._blowN = 1;
  assert.ok(spellknifeDestination(ai, target)[0] < 0);
  assert.equal(spellknifeDestination(ai, [0, 3, 5]), null);
  assert.equal(spellknifeDestination({ ...ai, collider: blocked }, target), null);
  assert.equal(spellknifeDestination({ ...ai, collider: { ...clear, sphereOverlaps: () => true } }, target), null);
});

test('the arrival burst deals health damage through the spell engine', () => {
  const target = { stats: { willpower: 50 }, activeEffects: [] };
  const hits = [];
  const result = applySpell(SPELLKNIFE_BURST, 12, target, { hurt: (damage) => hits.push(damage) }, () => 0.99);
  assert.equal(result.damage, 13);
  assert.deepEqual(hits, [13]);
});

test('classic AI blinks, flashes a single hit, and synchronizes only confirmed landings', () => {
  const previous = getPref('enhancedAI');
  let now = 0;
  setPref('enhancedAI', false);
  setTacticsClock(() => now);
  resetTactics();
  const target = [0, 0, 5], ent = { mobileType: SPELLKNIFE, level: 12, health: 76, maxHealth: 76 };
  const ai = { feet: [0, 0, 0], collider: clear, inSight: true, isHostile: true, detected: true, canAct: true,
    yaw: 0, _dist: 5, stopDistance: 2.25, speed: 4, vitals: () => ent };
  const mobile = new MobileUnit(SPELLKNIFE, ENEMY_BASICS[SPELLKNIFE], () => 1, Math.random, 'female', ai);
  try {
    noteLocalPlayer(target, [0, 0, -1]);
    tacticsStep(ai, 0, 5);
    assert.equal(ai._tac.state, 'windup');
    assert.equal(mobile.update(0, {}, ai.yaw, ai.feet, target).record, 20);
    const wave = blowWire(ai, now);
    const incoming = { me: false, entity: ent, origin: wave.wo, now };
    const peer = { collider: clear }, cancelled = { collider: clear }, elsewhere = { collider: clear };
    for (const puppet of [peer, cancelled, elsewhere]) applyBlowRecord(puppet, wave, incoming);

    assert.deepEqual(ai.feet, [0, 0, 0]);
    while (now < BLINK_WINDUP + 0.05) { now += 0.05; tacticsStep(ai, 0, 5); }
    assert.ok(ai._tac.landed.blow.blink);
    assert.deepEqual(ai.feet, ai._tac.landed.blow.origin);
    assert.equal(mobile.update(0, {}, ai.yaw, ai.feet, target).record, 21);
    assert.equal(takeSpellknifeBurst(ai, target, now), true);
    assert.equal(takeSpellknifeBurst(ai, target, now), false);

    puppetBlowTurn(peer, target, now);
    assert.equal(takeSpellknifeBurst(peer, target, now), false);
    applyBlowRecord(cancelled, {}, { now });
    assert.equal(takeSpellknifeBurst(cancelled, target, now), false);
    const landed = blowWire(ai, now);
    for (const puppet of [peer, elsewhere]) applyBlowRecord(puppet, landed, { ...incoming, origin: landed.wo, now });
    assert.equal(takeSpellknifeBurst(peer, target, now), true);
    assert.equal(takeSpellknifeBurst(elsewhere, [0, 3, 5], now), false);
    applyBlowRecord(peer, landed, { ...incoming, origin: landed.wo, now });
    assert.equal(takeSpellknifeBurst(peer, target, now), false);
  } finally {
    releaseTactics(ai);
    resetTactics();
    setTacticsClock(null);
    setPref('enhancedAI', previous);
  }
});
