// A quest's foes are never talked down by a language skill (DFU EnemySenses.cs: the pacification roll runs only
// `if (!questBehaviour && ...)`). The street and dungeon pools both pass the foe's quest tie to the shared rule.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { tryLanguagePacification } from '../src/combat/hostCombat.js';
import { setNoMercy } from '../src/combat/noMercy.js';
import { SKILLS } from '../src/characters/skills.js';

const meet = (/** @type {boolean} */ isQuestFoe) => {
  const ai = { justEncountered: true, isHostile: true };
  const player = { skillUses: new Array(40).fill(0), skills: new Array(40).fill(100) };
  let rolled = 0;
  const out = tryLanguagePacification(ai, { isClass: true }, 7, player, {
    sheathed: true, isQuestFoe,
    enemyLanguageSkill: () => SKILLS.Etiquette, calculateEnemyPacification: () => { rolled++; return true; }, say: () => {},
  });
  return { ai, out, rolled };
};

test('a quest foe stays hostile and spends its first-meeting edge without a roll', () => {
  setNoMercy(false);
  const r = meet(true);
  assert.equal(r.rolled, 0);
  assert.equal(r.out, null);
  assert.equal(r.ai.isHostile, true);
  assert.equal(r.ai.justEncountered, false);
});

test('a foe outside any quest can still be talked down', () => {
  setNoMercy(false);
  const r = meet(false);
  assert.equal(r.rolled, 1);
  assert.equal(r.ai.isHostile, false);
});

test('the street and dungeon pools tell the rule whether the foe belongs to a quest', () => {
  for (const file of ['src/characters/exteriorFoes.js', 'src/scenes/dungeonContext.js']) {
    const src = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const calls = [...src.matchAll(/tryLanguagePacification\(f\.ai,[\s\S]*?\n\s*\}\);/g)].map((m) => m[0]);
    assert.ok(calls.length > 0, `${file} calls the rule`);
    for (const c of calls) assert.match(c, /isQuestFoe: !!f\.questBehaviour/, `${file} passes isQuestFoe`);
  }
});
