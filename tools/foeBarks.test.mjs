// Written foe barks: who talks, when a line is said, rate limits, low health, last words and the scene reset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFoeBarks, BARK_S, BARK_GAP_S, TAUNT_MAX_S } from '../src/combat/foeBarks.js';
import { FOE_BARKS, BARK_VOICES, barkVoiceOf } from '../src/combat/foeBarkLines.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { tryLanguagePacification } from '../src/combat/hostCombat.js';

const foe = (mobileType, o = {}) => ({
  mobileType,
  ai: { feet: [0, 0, 0], height: 1.8, isHostile: true, detected: true, ...o.ai },
  entity: { mobileType, health: 50, maxHealth: 50, ...o.entity },
  ...(o.companion != null ? { companion: o.companion } : {}),
});
const always = () => 0;

test('every voice has lines for every moment, all plain and short', () => {
  for (const [voice, events] of Object.entries(FOE_BARKS)) {
    for (const ev of ['spot', 'hurt', 'low', 'taunt', 'winning', 'pacified', 'death']) {
      assert.ok(events[ev]?.length >= 3, `${voice}.${ev}`);
      for (const line of events[ev]) {
        assert.ok(line.length > 0 && line.length <= 60, `${voice}.${ev}: ${line}`);
        assert.equal(new Set(events[ev]).size, events[ev].length, `${voice}.${ev} repeats a line`);
      }
    }
  }
  for (const v of Object.values(BARK_VOICES)) assert.ok(FOE_BARKS[v], v);
});

test('the city watch, beasts, companions, revenants and staff bosses stay silent', () => {
  assert.equal(barkVoiceOf(MOBILE_TYPES.Knight_CityWatch), null);
  assert.equal(barkVoiceOf(MOBILE_TYPES.Rat), null);
  const b = createFoeBarks({ rolls: always });
  assert.equal(b.spotted(foe(MOBILE_TYPES.Rat), false), false);
  assert.equal(b.spotted(foe(MOBILE_TYPES.Warrior, { companion: 0 }), false), false);
  assert.equal(b.spotted(foe(MOBILE_TYPES.Warrior, { entity: { revenant: 'x' } }), false), false);
  assert.equal(b.spotted(foe(MOBILE_TYPES.Warrior, { entity: { staffBoss: true } }), false), false);
  assert.equal(b.lines().length, 0);
});

test('a foe that spots you says a line, which fades after BARK_S', () => {
  const b = createFoeBarks({ rolls: always });
  const f = foe(MOBILE_TYPES.Thief);
  assert.equal(b.spotted(f, false), true);
  const [l] = b.lines();
  assert.ok(FOE_BARKS.rogue.spot.includes(l.text));
  b.step(BARK_S + 0.01, { eye: [100, 0, 100] });
  assert.equal(b.lines().length, 0);
});

test('a talked-down foe says a stand-down line', () => {
  const b = createFoeBarks({ rolls: always });
  b.spotted(foe(MOBILE_TYPES.Mage, { ai: { isHostile: false } }), true);
  assert.ok(FOE_BARKS.caster.pacified.includes(b.lines()[0].text));
});

test('a pack does not all shout at once', () => {
  const b = createFoeBarks({ rolls: always });
  assert.equal(b.spotted(foe(MOBILE_TYPES.Orc), false), true);
  assert.equal(b.spotted(foe(MOBILE_TYPES.Orc), false), false);
  assert.equal(b.lines().length, 1);
  b.step(BARK_GAP_S / 2, { eye: [0, 0, 0] });
  assert.equal(b.lines().length, 1);
  b.step(BARK_GAP_S / 2 + 0.01, { eye: [0, 0, 0] });
  assert.equal(b.lines().length, 2, 'the second foe answers once the first is done');
});

test('low health, a nearly beaten player and death each get their own line', () => {
  const b = createFoeBarks({ rolls: always });
  const f = foe(MOBILE_TYPES.Knight);
  b.spotted(f, false);
  f.entity.health = 10;
  b.step(0.1, { eye: [1, 0, 1] });
  assert.ok(FOE_BARKS.fighter.low.includes(b.lines()[0].text));
  b.step(TAUNT_MAX_S + 1, { eye: [1, 0, 1], playerShare: 0.1 });
  assert.ok(FOE_BARKS.fighter.winning.includes(b.lines()[0].text));
  f.entity.health = 0;
  b.step(0.1, { eye: [1, 0, 1] });
  assert.ok(FOE_BARKS.fighter.death.includes(b.lines()[0].text));
  b.step(BARK_S + 0.1, { eye: [1, 0, 1] });
  assert.equal(b.size, 0);
});

test('a hostile foe in the pool that has sensed you is met once, without the motor edge', () => {
  const b = createFoeBarks({ rolls: always });
  const near = foe(MOBILE_TYPES.Barbarian), far = foe(MOBILE_TYPES.Barbarian, { ai: { feet: [500, 0, 0] } }), calm = foe(MOBILE_TYPES.Bard, { ai: { detected: false } });
  b.step(0, { eye: [0, 0, 0], pool: [near, far, calm] });
  assert.equal(b.lines().length, 1);
  b.step(BARK_S + 0.1, { eye: [0, 0, 0], pool: [near, far, calm] });
  assert.equal(b.lines().length, 0, 'met already: no second first-sight line');
  assert.equal(b.spotted(near, false), false);
});

test('a new scene forgets the last one', () => {
  const b = createFoeBarks({ rolls: always });
  b.step(0, { scene: 'exterior' });
  b.spotted(foe(MOBILE_TYPES.Vampire), false);
  b.step(0, { scene: 'dungeon' });
  assert.equal(b.size, 0);
});

test('the first-encounter edge in hostCombat reaches the barks once', () => {
  const ai = { feet: [0, 0, 0], isHostile: true, justEncountered: true };
  const entity = { mobileType: MOBILE_TYPES.Warrior, health: 5, maxHealth: 5 };
  const r = tryLanguagePacification(ai, entity, MOBILE_TYPES.Warrior, {}, { enemyLanguageSkill: () => -1, calculateEnemyPacification: () => false });
  assert.equal(r, null);
  assert.equal(ai.justEncountered, false);
  assert.equal(tryLanguagePacification(ai, entity, MOBILE_TYPES.Warrior, {}, {}), null);
});
