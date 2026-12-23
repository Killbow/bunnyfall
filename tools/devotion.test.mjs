// Devotion (src/net/devotionLaw.js, src/systems/devotion/): choosing a patron, the daily prayer and its blessing, the
// patron switch wait, temple work's devotion and the two temple games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GODS, DIVINES, PRINCES, DAY_MS, SWITCH_DAYS, PRAYER_DEVOTION, TIER_DEVOTION, WORK_COUNTED_A_DAY, DIVINE_ATTR, DIVINE_SKILL, PRINCE_ATTR, PRINCE_COST,
  newDevotion, cleanDevotion, pray, prayerKind, activeBlessing, tierOf, toNextTier, recordWork, workDevotion, workLeftToday, switchWaitDays, blessingOf,
} from '../src/net/devotionLaw.js';
import { SKILLS } from '../src/characters/skills.js';
import { newVigil, stepVigil, tendCandle, vigilScore, CANDLES, VIGIL_S, newLitany, litanyShown, answerSign, litanyScore, LITANY_LENGTHS } from '../src/systems/devotion/templeGames.js';
import { blessingLine } from '../src/systems/devotion/devotionWords.js';

const DAY0 = 20_810 * DAY_MS + 3_600_000;

test('the Eight and seven Princes, each with a real attribute and skill', () => {
  assert.equal(DIVINES.length, 8);
  assert.equal(PRINCES.length, 7);
  const attrs = new Set(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
  for (const g of GODS) {
    assert.ok(attrs.has(g.attr), g.id);
    assert.ok(Object.values(SKILLS).includes(g.skill), g.id);
    if (g.kind === 'prince') assert.ok(attrs.has(g.cost) && g.cost !== g.attr, g.id);
  }
  assert.equal(new Set(DIVINES.map((id) => GODS.find((g) => g.id === id).attr)).size, 8, 'each Divine raises a different attribute');
});

test('the first prayer chooses a patron and blesses until midnight UTC', () => {
  let s = newDevotion();
  assert.equal(prayerKind(s, 'Mara', DAY0), 'choose');
  const r = pray(s, 'Mara', DAY0);
  assert.ok(r.ok);
  s = r.state;
  assert.equal(s.patron, 'Mara');
  assert.equal(s.devotion.Mara, PRAYER_DEVOTION);
  const b = activeBlessing(s, DAY0 + 1000);
  assert.deepEqual(b.stats, { willpower: DIVINE_ATTR[0] });
  assert.deepEqual(b.skills, { [SKILLS.Restoration]: DIVINE_SKILL[0] });
  assert.equal(prayerKind(s, 'Mara', DAY0 + 1000), 'done');
  assert.equal(pray(s, 'Mara', DAY0 + 1000).ok, false, 'once a day');
  const midnight = (Math.floor(DAY0 / DAY_MS) + 1) * DAY_MS;
  assert.ok(activeBlessing(s, midnight - 1));
  assert.equal(activeBlessing(s, midnight), null, 'gone at midnight UTC');
  assert.equal(prayerKind(s, 'Mara', midnight), 'pray');
});

test('changing patron waits a week and keeps the old devotion', () => {
  let s = pray(newDevotion(), 'Mara', DAY0).state;
  assert.equal(prayerKind(s, 'Akatosh', DAY0), 'wait');
  assert.equal(switchWaitDays(s, DAY0), SWITCH_DAYS);
  assert.equal(pray(s, 'Akatosh', DAY0).ok, false);
  const later = DAY0 + SWITCH_DAYS * DAY_MS;
  assert.equal(prayerKind(s, 'Akatosh', later), 'switch');
  s = pray(s, 'Akatosh', later).state;
  assert.equal(s.patron, 'Akatosh');
  assert.equal(s.devotion.Mara, PRAYER_DEVOTION, 'Mara keeps her devotion');
  assert.equal(activeBlessing(s, later).god, 'Akatosh');
});

test('devotion raises a Divine to tiers 2 and 3; a Prince stays flat and costs', () => {
  let s = pray(newDevotion(), 'Kynareth', DAY0).state;
  assert.equal(tierOf(s, 'Kynareth'), 1);
  assert.equal(toNextTier(s, 'Kynareth'), TIER_DEVOTION[1] - PRAYER_DEVOTION);
  s = { ...s, devotion: { Kynareth: TIER_DEVOTION[1] } };
  assert.equal(tierOf(s, 'Kynareth'), 2);
  s = { ...s, devotion: { Kynareth: TIER_DEVOTION[2] } };
  assert.equal(tierOf(s, 'Kynareth'), 3);
  assert.equal(toNextTier(s, 'Kynareth'), null);
  assert.deepEqual(activeBlessing(s, DAY0).stats, { agility: DIVINE_ATTR[2] });
  const azura = blessingOf('Azura');
  assert.deepEqual(azura.stats, { willpower: PRINCE_ATTR, strength: -PRINCE_COST });
  assert.equal(tierOf({ ...s, devotion: { Azura: 999 } }, 'Azura'), 1);
  assert.equal(blessingLine('Azura'), `+${PRINCE_ATTR} Willpower, +8 Illusion, -${PRINCE_COST} Strength`);
});

test('temple work counts for the patron only, three good games a day', () => {
  assert.equal(workDevotion(49), 0);
  assert.equal(workDevotion(50), 1);
  assert.equal(workDevotion(80), 2);
  assert.equal(workDevotion(100), 3);
  let s = pray(newDevotion(), 'Zenithar', DAY0).state;
  assert.equal(recordWork(s, 'Mara', 100, DAY0).why, 'notPatron');
  assert.equal(recordWork(s, 'Zenithar', 10, DAY0).why, 'low');
  for (let i = 0; i < WORK_COUNTED_A_DAY; i++) {
    const r = recordWork(s, 'Zenithar', 100, DAY0);
    assert.equal(r.why, 'counted');
    s = r.state;
  }
  assert.equal(s.devotion.Zenithar, PRAYER_DEVOTION + 3 * WORK_COUNTED_A_DAY);
  assert.equal(workLeftToday(s, DAY0), 0);
  assert.equal(recordWork(s, 'Zenithar', 100, DAY0).why, 'dayFull');
  assert.equal(recordWork(s, 'Zenithar', 100, DAY0 + DAY_MS).why, 'counted', 'a new day counts again');
});

test('a saved record is cleaned', () => {
  const s = cleanDevotion({ patron: 'Talos', devotion: { Mara: 12, Fake: 9, Akatosh: -3, Arkay: 1.5 }, prayedDay: 'x', workCounted: 99 });
  assert.equal(s.patron, null);
  assert.deepEqual(s.devotion, { Mara: 12 });
  assert.equal(s.prayedDay, -1);
  assert.equal(s.workCounted, WORK_COUNTED_A_DAY);
});

test('the candle vigil: doing nothing loses, tending well scores high, spamming wastes', () => {
  const idle = newVigil(7);
  while (!idle.done) stepVigil(idle, 0.1);
  assert.ok(vigilScore(idle) < 60, `idle ${vigilScore(idle)}`);
  const good = newVigil(7);
  while (!good.done) { stepVigil(good, 0.1); good.flames.forEach((f, i) => { if (f < 0.5) tendCandle(good, i); }); }
  assert.ok(vigilScore(good) >= 95, `good ${vigilScore(good)}`);
  const spam = newVigil(7);
  while (!spam.done) { stepVigil(spam, 0.1); for (let i = 0; i < CANDLES; i++) tendCandle(spam, i); }
  assert.ok(vigilScore(spam) < 50, `spam ${vigilScore(spam)}`);
  assert.ok(Math.abs(good.t - VIGIL_S) < 1e-9);
});

test('the litany: right chains win rounds, a wrong sign loses one', () => {
  const l = newLitany(3);
  for (let round = 0; round < LITANY_LENGTHS.length; round++) {
    const chain = litanyShown(l);
    assert.equal(chain.length, LITANY_LENGTHS[round]);
    if (round === 2) { assert.equal(answerSign(l, (chain[0] + 1) % 4), 'lost'); continue; }
    chain.forEach((sign, i) => assert.equal(answerSign(l, sign), i === chain.length - 1 ? 'won' : 'next'));
  }
  assert.ok(l.done);
  assert.equal(litanyScore(l), 80);
});

test('the blessing folds into the bound player only, and ends with the day', async () => {
  const { bindDevotion, prayTo, setDevotionState, devotionState } = await import('../src/systems/devotion/devotionState.js');
  const { modSaveRecords } = await import('../src/saves/modSaveData.js');
  const { liveStat } = await import('../src/characters/statMods.js');
  const { skillModOf } = await import('../src/characters/skills.js');
  const { computeEntityMods } = await import('../src/characters/entityMods.js');
  let now = DAY0;
  const me = { stats: { strength: 50, speed: 50 }, skills: [], activeEffects: [] };
  const other = { stats: { speed: 50 }, skills: [], activeEffects: [] };
  setDevotionState(null);
  bindDevotion(me, () => now);
  assert.equal(liveStat(me, 'speed'), 50);
  assert.ok(prayTo('Akatosh').ok);
  assert.equal(liveStat(me, 'speed'), 50 + DIVINE_ATTR[0]);
  assert.equal(skillModOf(me, SKILLS.Running), DIVINE_SKILL[0]);
  computeEntityMods(other);
  assert.equal(liveStat(other, 'speed'), 50, 'nobody else is blessed');
  assert.equal(modSaveRecords()['bunnyfall-devotion'].patron, 'Akatosh');
  now += DAY_MS;
  computeEntityMods(me);
  assert.equal(liveStat(me, 'speed'), 50, 'the next day it is gone until the next prayer');
  assert.equal(devotionState().patron, 'Akatosh');
  bindDevotion(null);
});

test('guild and shop work trains a skill, three counted games a day at each kind of place', async () => {
  const { HALL_WORK, HALL_WORK_A_DAY, recordHallWork, practiceUses, hallWorkLeft, cleanHallWork, newHallWork } = await import('../src/net/hallWorkLaw.js');
  assert.equal(practiceUses(49), 0);
  assert.equal(practiceUses(50), 3);
  assert.equal(practiceUses(100), 10);
  let s = newHallWork();
  assert.equal(recordHallWork(s, 'fighters', 10, DAY0).why, 'low');
  for (let i = 0; i < HALL_WORK_A_DAY; i++) { const r = recordHallWork(s, 'fighters', 80, DAY0); assert.equal(r.why, 'counted'); assert.equal(r.skill, HALL_WORK.fighters.skill); s = r.state; }
  assert.equal(recordHallWork(s, 'fighters', 100, DAY0).why, 'dayFull');
  assert.equal(recordHallWork(s, 'shop', 100, DAY0).why, 'counted', 'each kind of place counts on its own');
  assert.equal(hallWorkLeft(s, 'fighters', DAY0 + DAY_MS), HALL_WORK_A_DAY);
  assert.equal(recordHallWork(s, 'thieves', 100, DAY0).why, 'none');
  assert.deepEqual(cleanHallWork({ mages: { day: 3, n: 99 }, bogus: { day: 1, n: 1 }, shop: { day: -1, n: 2 } }), { mages: { day: 3, n: HALL_WORK_A_DAY } });
  const { bindDevotion, hallWorkFor, setHallWorkState } = await import('../src/systems/devotion/devotionState.js');
  const me = { stats: {}, skills: new Array(40).fill(10), skillUses: new Array(40).fill(0), activeEffects: [] };
  setHallWorkState(null);
  bindDevotion(me, () => DAY0);
  hallWorkFor('shop', 100);
  assert.equal(me.skillUses[SKILLS.Mercantile], 10);
  bindDevotion(null);
});
