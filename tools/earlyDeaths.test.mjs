// Early deaths: the death screen's last blows, and no elite class enemies in a normal dungeon online.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hurtPlayer } from '../src/characters/playerEntity.js';
import { takeDeathBlows, setDeathBlowsClock, DEATH_BLOWS_KEPT, DEATH_BLOWS_WINDOW_MS } from '../src/ui/deathBlows.js';
import { pickDungeonElites, dungeonEliteClassLevel } from '../src/characters/eliteFoes.js';
import { isClassEnemyId } from '../src/characters/enemyBasics.js';

const player = () => ({ isPlayer: true, health: 100, maxHealth: 100, _oneShotAt: 0 });

test('the death screen keeps the last three blows taken, oldest first, and only recent ones', (t) => {
  let ms = 1_000_000;
  setDeathBlowsClock(() => ms);
  t.after(() => setDeathBlowsClock(null));
  takeDeathBlows();
  const e = player();
  for (const n of [5, 6, 7, 8]) { hurtPlayer(e, n); ms += 1000; }
  const got = takeDeathBlows();
  assert.equal(got.length, DEATH_BLOWS_KEPT);
  assert.deepEqual(got.map((l) => Number(l.match(/\d+/)?.[0])), [6, 7, 8]);
  assert.deepEqual(takeDeathBlows(), [], 'taken once');
  hurtPlayer(e, 9);
  ms += DEATH_BLOWS_WINDOW_MS + 1;
  assert.deepEqual(takeDeathBlows(), [], 'a blow from long ago is not part of this death');
});

test('a peer\'s hurt never lands in this player\'s list', () => {
  takeDeathBlows();
  hurtPlayer({ isPlayer: true, peer: true, health: 50, maxHealth: 50 }, 10);
  assert.deepEqual(takeDeathBlows(), []);
});

const CLASS_ID = 144;
const roster = () => Array.from({ length: 40 }, () => ({ mobileType: CLASS_ID }));

test('online, a normal dungeon never makes a class enemy elite; an Elite dungeon and offline play keep their rules', () => {
  assert.ok(isClassEnemyId(CLASS_ID));
  let normal = 0, eliteTier = 0;
  for (let k = 0; k < 200; k++) {
    const a = roster(), b = roster();
    normal += pickDungeonElites(a, `d${k}`, { elite: false, classLevel: dungeonEliteClassLevel({ online: true, eliteTier: false, buildLevel: 1 }) });
    eliteTier += pickDungeonElites(b, `d${k}`, { elite: true, classLevel: dungeonEliteClassLevel({ online: true, eliteTier: true, buildLevel: 1 }) });
  }
  assert.equal(normal, 0);
  assert.ok(eliteTier >= 600, `elite tier picks ${eliteTier}`);
  assert.equal(dungeonEliteClassLevel({ online: false, buildLevel: 7 }), 7);
  let offline = 0;
  for (let k = 0; k < 200; k++) offline += pickDungeonElites(roster(), `d${k}`, { elite: false, classLevel: dungeonEliteClassLevel({ online: false, buildLevel: 7 }) });
  assert.ok(offline > 10, `offline level-7 picks ${offline}`);
});

test('a blow line names an elite as the target frame does', async () => {
  const { takenLine } = await import('../src/ui/combatLog.js');
  assert.match(takenLine(24, 'blow', { mobileType: 0, eliteFoe: true }, null), /^Elite Rat hits you for 24\.$/);
  assert.match(takenLine(3, 'blow', { mobileType: 0 }, null), /^Rat hits you for 3\.$/);
});
