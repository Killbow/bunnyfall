// Pinned skills: at most three, kept in the save, and each row says the uses still needed or what a rest does, in
// step with the character sheet's own count (advancement.js skillAdvanceProgress).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SkillPins, SKILL_PIN_MAX, SKILL_PIN_SAVE, skillPinKey, profPinKey, validPinKey, pinRow, skillPins } from '../src/characters/skillPins.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';
import { skillAdvanceProgress, SKILL_RAISE_CHECK_INTERVAL } from '../src/characters/advancement.js';
import { SKILLS } from '../src/characters/skills.js';
import { xpForRank } from '../src/net/professionLaw.js';

const entity = (over = {}) => ({
  chargenDone: true, level: 5, reflexes: 2, skills: new Array(35).fill(30), skillUses: new Array(35).fill(0),
  career: { advancementMultiplier: 1, primarySkills: [SKILLS.LongBlade], majorSkills: [], minorSkills: [] },
  lastSkillCheckTime: 0, ...over,
});

test('three pins at most; a fourth is refused and nothing moves', () => {
  const p = new SkillPins();
  assert.equal(p.toggle(skillPinKey(SKILLS.LongBlade)), 'pinned');
  assert.equal(p.toggle(skillPinKey(SKILLS.Destruction)), 'pinned');
  assert.equal(p.toggle(profPinKey('jewelcrafting')), 'pinned');
  assert.deepEqual(p.keys, ['s29', 's22', 'p:smithing'], 'a discipline pins its craft track');
  assert.equal(p.keys.length, SKILL_PIN_MAX);
  assert.equal(p.toggle(skillPinKey(SKILLS.Stealth)), 'full');
  assert.equal(p.keys.length, SKILL_PIN_MAX);
  assert.equal(p.toggle('s22'), 'unpinned');
  assert.equal(p.toggle('s16'), 'pinned');
  assert.equal(p.toggle('s99'), 'bad');
  assert.equal(p.toggle('p:nope'), 'bad');
});

test('the pins ride the save and a bad record is cleaned on the way in', () => {
  skillPins.restore(['s29', 'p:mining']);
  assert.deepEqual(modSaveRecords()[SKILL_PIN_SAVE], { keys: ['s29', 'p:mining'] });
  restoreModSaveRecords({ [SKILL_PIN_SAVE]: { keys: ['s3', 's3', 'x', 'p:fishing', 's4', 's5'] } });
  assert.deepEqual(skillPins.keys, ['s3', 'p:fishing', 's4']);
  restoreModSaveRecords({});
  assert.deepEqual(skillPins.keys, [], 'an old save with no record starts empty');
  assert.ok(validPinKey('s0') && validPinKey('s34') && !validPinKey('s35'));
});

test('a skill row counts the same uses as the sheet, then says to rest', () => {
  const e = entity();
  const need = skillAdvanceProgress(e, SKILLS.LongBlade).need;
  e.skillUses[SKILLS.LongBlade] = 3;
  let r = pinRow('s29', e, { now: 10_000 });
  assert.equal(r.tone, 'count');
  assert.equal(r.value, '30');
  assert.match(r.text, new RegExp(`^${need - 3} more uses \\(3 / ${need}\\)$`));
  assert.ok(Math.abs(r.frac - 3 / need) < 1e-9);
  e.skillUses[SKILLS.LongBlade] = need;
  r = pinRow('s29', e, { now: 10_000 });
  assert.equal(r.tone, 'ready');
  assert.equal(r.text, 'Ready. Rest to raise it');
  e.lastSkillCheckTime = 10_000 - 100;
  r = pinRow('s29', e, { now: 10_000 });
  assert.equal(r.tone, 'later');
  assert.equal(r.text, `Ready. Rest ${Math.ceil((SKILL_RAISE_CHECK_INTERVAL + 1 - 100) / 60)} hours to raise it`);
});

test('a profession row shows XP to the next rank, or waits for the book', () => {
  const book = { track: () => ({ profession: 'mining', rank: 12, xp: xpForRank(12) + 40 }) };
  const r = pinRow('p:mining', entity(), { book });
  assert.equal(r.name, 'Mining');
  assert.equal(r.value, '12');
  assert.equal(r.text, `${(xpForRank(13) - xpForRank(12) - 40).toLocaleString('en')} XP to rank 13`);
  assert.equal(pinRow('p:mining', entity(), { book: null }).text, 'Shown when online');
  assert.equal(pinRow('p:mining', entity(), { book: { track: () => ({ rank: 100, xp: xpForRank(100) }) } }).text, 'Master');
});
