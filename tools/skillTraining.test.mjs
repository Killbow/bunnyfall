// Guild and temple training: the rank-based cap, the skill-based price, and one point per paid session.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trainingMax, trainingPrice } from '../src/guilds/guildServices.js';
import { trainSkill, tooSkilledToTrain, trainingCost, usesToNextPoint } from '../src/guilds/guildServiceActions.js';
import { raiseSkills } from '../src/characters/advancement.js';
import { tallySkill, SKILLS } from '../src/characters/skills.js';

const member = (rank) => ({ rank });

function entity({ level = 1, skill = SKILLS.LongBlade, value = 20, career = 1, reflexes = 2, uses = 0 } = {}) {
  const skills = new Array(35).fill(5);
  skills[skill] = value;
  const skillUses = new Array(35).fill(0);
  skillUses[skill] = uses;
  return {
    chargenDone: true, level, reflexes, skills, skillUses, lastSkillCheckTime: 0,
    career: { advancementMultiplier: career, primarySkills: [], majorSkills: [], minorSkills: [] },
    startingLevelUpSkillSum: 10_000, currentLevelUpSkillSum: 0,
  };
}

test('the cap rises with rank: 50, then 70 at rank 5, then 90 at rank 7; non-members stop at 50', () => {
  assert.equal(trainingMax(null), 50);
  assert.equal(trainingMax({ rank: -1 }), 50);
  for (const [rank, max] of [[0, 50], [4, 50], [5, 70], [6, 70], [7, 90], [8, 90], [9, 90]]) assert.equal(trainingMax(member(rank)), max, `rank ${rank}`);
});

test('the cap is the highest value training reaches', () => {
  const e = entity({ value: 89 });
  assert.equal(tooSkilledToTrain(e, {}, SKILLS.LongBlade, member(7)), false);
  e.skills[SKILLS.LongBlade] = 90;
  assert.equal(tooSkilledToTrain(e, {}, SKILLS.LongBlade, member(9)), true);
  e.skills[SKILLS.LongBlade] = 50;
  assert.equal(tooSkilledToTrain(e, {}, SKILLS.LongBlade, member(4)), true);
  assert.equal(tooSkilledToTrain(e, {}, SKILLS.LongBlade, member(5)), false);
});

test('the price follows the skill, not the character level, and non-members pay four times', () => {
  assert.equal(trainingPrice(member(0), 20), 700);
  assert.equal(trainingPrice(member(0), 50), 2500);
  assert.equal(trainingPrice(member(0), 89), 6186);
  assert.equal(trainingPrice(null, 20), 2800);
  const low = entity({ level: 2, value: 40 });
  const high = entity({ level: 45, value: 40 });
  assert.equal(trainingCost(low, member(0), SKILLS.LongBlade), trainingCost(high, member(0), SKILLS.LongBlade));
  assert.equal(trainingCost(low, member(0), SKILLS.LongBlade, 0.5), 900);
});

test('one session raises the skill by exactly one at the next skill check, whatever the level, class or reflexes', () => {
  for (const level of [1, 10, 30, 45]) {
    for (const value of [5, 40, 69, 89]) {
      for (const career of [0.5, 1, 3]) {
        for (const reflexes of [0, 2, 4]) {
          for (const skill of [SKILLS.LongBlade, SKILLS.Medical, SKILLS.Orcish]) {
            const e = entity({ level, value, career, reflexes, skill, uses: 3 });
            const r = trainSkill(e, skill, 1000);
            assert.equal(r.tally, usesToNextPoint(entity({ level, value, career, reflexes, skill, uses: 3 }), skill));
            tallySkill(e, r.skill, r.tally);
            raiseSkills(e, 1000 + 361, Math.random, () => {});
            assert.equal(e.skills[skill], value + 1, `level ${level} skill ${value} career ${career} reflexes ${reflexes}`);
          }
        }
      }
    }
  }
});

test('the uses a session adds are no more than the point needs', () => {
  const e = entity({ level: 30, value: 40 });
  const need = usesToNextPoint(e, SKILLS.LongBlade);
  e.skillUses[SKILLS.LongBlade] = need - 1;
  raiseSkills(e, 400, Math.random, () => {});
  assert.equal(e.skills[SKILLS.LongBlade], 40);
});
