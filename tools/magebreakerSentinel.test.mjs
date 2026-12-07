import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_BASICS, enemyDisplayName } from '../src/characters/enemyBasics.js';
import { collectDungeonEnemies } from '../src/characters/dungeonEnemies.js';
import { installBestiary } from '../src/bestiary/install.js';
import { registry } from '../src/bestiary/registry.js';
import { kitSwap } from '../src/bestiary/swaps.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { MobileUnit } from '../src/characters/mobileUnit.js';
import { bossStrike } from '../src/characters/bossTraits.js';
import { corpseTextureOf } from '../src/characters/corpseMarker.js';
import { blowCooldown } from '../src/ai/tells.js';
import { releaseTactics, resetTactics, noteLocalPlayer, tacticsStep, windupHolds, blowPool, LOCAL_TARGET, tokensOut } from '../src/ai/tactics.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { setPref, getPref } from '../src/ui/uiPrefs.js';

installBestiary();
// The Sentinel lives in the bestiary kit (src/bestiary/enemies/magebreaker-sentinel.js); its old roll is its swap.
const MAGEBREAKER_SENTINEL = registry.bySlug('magebreaker-sentinel').id;
const rollMagebreakerSentinel = (type, playerLevel, roll) => kitSwap(type, { playerLevel, dungeonType: 1 }, () => roll);

test('the Sentinel is a mid-level alternative on stable, eligible dungeon markers', () => {
  const row = ENEMY_BASICS[MAGEBREAKER_SENTINEL];
  assert.equal(enemyDisplayName(MAGEBREAKER_SENTINEL), 'Magebreaker Sentinel');
  assert.deepEqual([row.level, row.minHealth, row.maxHealth], [10, 85, 110]);
  assert.equal(rollMagebreakerSentinel(MOBILE_TYPES.OrcSergeant, 6, () => 0), MOBILE_TYPES.OrcSergeant);
  assert.equal(rollMagebreakerSentinel(MOBILE_TYPES.OrcSergeant, 7, () => 0.099), MAGEBREAKER_SENTINEL);
  assert.equal(rollMagebreakerSentinel(MOBILE_TYPES.OrcSergeant, 7, () => 0.1), MOBILE_TYPES.OrcSergeant);
  assert.equal(rollMagebreakerSentinel(MOBILE_TYPES.Rat, 12, () => assert.fail('unexpected roll')), MOBILE_TYPES.Rat);

  const marker = { record: 15, flags: 1, x: 1, y: 0, z: 1, rawY: 0 };
  const fixed = { ...marker, record: 16, factionOrMobileId: MOBILE_TYPES.OrcSergeant };
  const block = { markers: [marker, fixed], originX: 0, originZ: 0, waterLevel: 10000 };
  let sentinels = 0;
  for (let locationId = 1; locationId <= 2000; locationId++) {
    const options = { dungeonType: 1, locationId, playerLevel: 10, alternate: false };
    const enemies = collectDungeonEnemies([block], options);
    assert.equal(enemies[1].mobileType, MOBILE_TYPES.OrcSergeant);
    if (enemies[0]?.mobileType !== MAGEBREAKER_SENTINEL) continue;
    assert.equal(collectDungeonEnemies([block], options)[0].mobileType, MAGEBREAKER_SENTINEL);
    sentinels++;
  }
  assert.ok(sentinels > 5 && sentinels < 250, `expected a rare replacement, saw ${sentinels}`);
});

test('the Sentinel resists every spell element to the 70% cap and takes ordinary physical blows', () => {
  const entity = { mobileType: MAGEBREAKER_SENTINEL };
  for (const element of [0, 1, 2, 3, 4]) {
    assert.equal(bossStrike(entity, 40, { kind: 'spell', element }).damage, 12);
  }
  assert.equal(bossStrike(entity, 40, { kind: 'spell', element: null }).damage, 20);
  assert.equal(bossStrike(entity, 40, { kind: 'spell', whole: true }).damage, 40);
  for (const kind of ['melee', 'arrow']) assert.equal(bossStrike(entity, 40, { kind }).damage, 40);
  assert.equal(bossStrike({ mobileType: MOBILE_TYPES.OrcSergeant }, 40, { kind: 'spell' }).damage, 40);
});

test('classic AI still launches AoEs and changes to the charge frame on its dash', () => {
  const previous = getPref('enhancedAI');
  setPref('enhancedAI', false);
  let now = 0;
  setTacticsClock(() => now);
  const entity = { mobileType: MAGEBREAKER_SENTINEL, level: 10, health: 100, maxHealth: 100 };
  const ai = { inSight: true, detected: true, canAct: true, yaw: 0, feet: [0, 0, 0], _dist: 7,
    stopDistance: 2.25, speed: 4, vitals: () => entity };
  try {
    assert.deepEqual(blowPool(ai, entity, 2, true, 0, 2), ['sweep', 'slam', 'ring']);
    assert.deepEqual(blowPool(ai, entity, 7, false, 0, 7), ['charge']);
    assert.deepEqual(blowPool({ ...ai, collider: { raycast: () => 2 } }, entity, 7, false, 0, 7), []);
    assert.equal(blowCooldown(entity, 0), 2.6);
    assert.equal(blowCooldown(entity, 1), 4);
    noteLocalPlayer([0, 0, 7], [0, 0, -1]);
    tacticsStep(ai, 0, 7);
    assert.equal(ai._tac.blow.kind, 'charge');
    assert.ok(windupHolds(ai));
    const mobile = new MobileUnit(entity.mobileType, ENEMY_BASICS[entity.mobileType], () => 1, Math.random, 'male', ai);
    assert.equal(mobile.update(0, {}, 0, ai.feet, [0, 1, 7]).record, 20);
    for (let i = 0; i < 30 && ai._tac.state === 'windup'; i++) { now += 0.05; tacticsStep(ai, 0, 7); }
    assert.equal(ai._tac.state, 'dash');
    assert.equal(mobile.update(0, {}, 0, ai.feet, [0, 1, 7]).record, 21);
    const f = { mobileType: entity.mobileType, ai };
    assert.equal(corpseTextureOf(f).record, 22);
    ai.yaw = Math.PI;
    assert.equal(corpseTextureOf(f).record, 23);
    releaseTactics(ai);
    ai._tac.state = 'engage';
    ai._tac.key = LOCAL_TARGET;
    assert.equal(tokensOut(LOCAL_TARGET, 'melee'), 0);
    ai._dist = 2;
    ai.yaw = 0;
    noteLocalPlayer([0, 0, 2], [0, 0, -1]);
    tacticsStep(ai, 0, 2);
    assert.equal(tokensOut(LOCAL_TARGET, 'melee'), 1);
    assert.ok(['sweep', 'slam', 'ring'].includes(ai._tac.blow.kind));
  } finally {
    releaseTactics(ai);
    resetTactics();
    setTacticsClock(null);
    setPref('enhancedAI', previous);
  }
});
