// The adventure diary (src/systems/diary): which moments are written, how repeats fold, what a save keeps, and the
// words each entry reads as. Drives the host through the same registries the game uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  killReason, foldTarget, cleanDiary, cleanEntry, addEntry, newDiary, DIARY_MAX, FOLD_MINUTES, peopleRepeat,
} from '../src/systems/diary/diaryLaw.js';
import { entryText, foeWithArticle, whereText, dayHeading, diaryPlainText } from '../src/systems/diary/diaryWords.js';
import { installDiary, diaryBook, _diaryState, _setDiaryForTests, DIARY_SAVE_VENDOR } from '../src/systems/diary/diaryHost.js';
import { tellDiary } from '../src/systems/diary/diaryBus.js';
import { reportPlayerKill } from '../src/player/playerKills.js';
import { modSaveRecords, restoreModSaveRecords, newGameModSaveRecords } from '../src/saves/modSaveData.js';
import { diaryDays, diaryFilterKinds } from '../src/ui/enhancedChronicle.js';

const P = { n: 'Jamesmith Ruins', r: 'Tulune' };
let clock = 600_000;
let place = P;
const player = { isPlayer: true, level: 10, health: 80, maxHealth: 100, equip: { slots: {} } };
const queued = [];
installDiary({ entity: player, where: () => place, now: () => clock, wall: () => clock * 1000, later: (fn) => queued.push(fn) });
const reset = () => { _setDiaryForTests(null); clock = 600_000; place = P; player.health = 80; player.level = 10; };
const entries = () => _diaryState().entries;

test('the law: what makes a kill worth writing', () => {
  assert.equal(killReason({ boss: true }, { level: 10, share: 1 }), 'boss');
  assert.equal(killReason({ named: true }, { level: 10, share: 1 }), 'boss');
  assert.equal(killReason({}, { level: 10, share: 0.1 }), 'close');
  assert.equal(killReason({ foeLevel: 16 }, { level: 10, share: 0.9 }), 'stronger');
  assert.equal(killReason({ foeLevel: 15 }, { level: 10, share: 0.9 }), null, 'five over is not far stronger');
  assert.equal(killReason({ foeLevel: 7 }, { level: 1, share: 0.9 }), 'stronger');
  assert.equal(killReason({ elite: true }, { level: 10, share: 0.9 }), 'elite');
  assert.equal(killReason({}, { level: 10, share: 0.9 }), null, 'an ordinary kill is not written');
  assert.equal(killReason({}, { level: 10, share: null }), null);
});

test('a plain kill writes only its first; a second of the same kind writes nothing', () => {
  reset();
  reportPlayerKill({ mobileType: 0, level: 1 }, { kind: 'melee' });
  reportPlayerKill({ mobileType: 0, level: 1 }, { kind: 'melee' });
  assert.equal(entries().length, 1);
  assert.equal(entries()[0].k, 'first');
  assert.equal(entries()[0].foe, 'Rat');
  assert.match(entryText(entries()[0]), /first Rat in Jamesmith Ruins, Tulune/);
});

test('a close call is written with the health left and the fists that ended it', () => {
  reset();
  reportPlayerKill({ mobileType: 0, level: 1 }, { kind: 'melee' });
  player.health = 4;
  reportPlayerKill({ mobileType: 0, level: 1 }, { kind: 'melee' });
  const e = entries().at(-1);
  assert.equal(e.k, 'fight');
  assert.equal(e.why, 'close');
  assert.equal(e.hp, 4);
  assert.equal(e.by, 'fists');
  const text = entryText(e);
  assert.match(text, /a Rat/);
  assert.match(text, /4 health left/);
  assert.match(text, /fists/);
});

test('elite kills in one place fold into one entry; a boss stands alone', () => {
  reset();
  reportPlayerKill({ mobileType: 0, level: 1 }, { kind: 'melee' });
  reportPlayerKill({ mobileType: 0, level: 1, eliteFoe: true }, { kind: 'melee' });
  clock += 10;
  reportPlayerKill({ mobileType: 0, level: 1, eliteFoe: true }, { kind: 'spell' });
  reportPlayerKill({ mobileType: 0, level: 1, eliteFoe: true }, { kind: 'spell' });
  const fights = entries().filter((e) => e.k === 'fight');
  assert.equal(fights.length, 1);
  assert.equal(fights[0].more, 2);
  assert.match(entryText(fights[0]), /Elite Rat/);
  assert.match(entryText(fights[0]), /2 more tough foes/);
  reportPlayerKill({ mobileType: 0, level: 1, kitBoss: 'x' }, { kind: 'spell' });
  assert.equal(entries().filter((e) => e.k === 'fight').length, 2);
  clock += FOLD_MINUTES + 1;
  reportPlayerKill({ mobileType: 0, level: 1, eliteFoe: true }, { kind: 'melee' });
  assert.equal(entries().filter((e) => e.k === 'fight').length, 3, 'the boss broke the run');
});

test('a first kill that is also a fight is told once', () => {
  reset();
  reportPlayerKill({ mobileType: 0, level: 1, eliteFoe: true }, { kind: 'melee' });
  assert.deepEqual(entries().map((e) => e.k), ['fight']);
  reportPlayerKill({ mobileType: 1, level: 1 }, { kind: 'melee' });
  assert.deepEqual(entries().map((e) => e.k), ['fight', 'first']);
});

test('switched-off kinds are not written, and a switch is kept', () => {
  reset();
  diaryBook().setOn('first', false);
  reportPlayerKill({ mobileType: 2, level: 1 }, { kind: 'melee' });
  assert.equal(entries().length, 0);
  diaryBook().setOn('first', true);
  reportPlayerKill({ mobileType: 2, level: 1 }, { kind: 'melee' });
  assert.equal(entries().length, 0, 'a kind killed while switched off is not a first later');
  diaryBook().setOn('quest', false);
  tellDiary('quest', { name: 'The Lost Ring', ok: true });
  assert.equal(entries().length, 0);
  assert.deepEqual(modSaveRecords()[DIARY_SAVE_VENDOR].off, ['quest']);
});

test('quests, levels, skills and Renown', () => {
  reset();
  tellDiary('quest', { name: 'The Lost Ring', ok: true });
  tellDiary('quest', { name: 'A Rotten Deal', ok: false });
  tellDiary('level', { level: 11 });
  tellDiary('renown', { level: 3 });
  tellDiary('skill', { id: 0, value: 49 });
  tellDiary('skill', { id: 0, value: 50 });
  tellDiary('skill', { id: 0, value: 150, title: 'Master' });
  const texts = entries().map(entryText);
  assert.equal(entries().length, 6, 'a skill at 49 is not written');
  assert.match(texts[0], /"The Lost Ring"/);
  assert.match(texts[1], /"A Rotten Deal"/);
  assert.match(texts[2], /level 11/i);
  assert.match(texts[3], /Renown 3|Renown rose to 3/);
  assert.match(texts[4], /reached 50/);
  assert.match(texts[5], /Master/);
});

test('places: only a first visit, and a new character starts at the last place reached', () => {
  reset();
  tellDiary('arrive', { first: false, key: 'm1', place: { n: 'Daggerfall', r: 'Daggerfall' } });
  assert.equal(entries().length, 0, 'a town the map knew is no first visit');
  tellDiary('arrive', { first: true, key: 'm2', place: { n: 'Gothway Garden', r: 'Daggerfall' } });
  tellDiary('arrive', { first: true, key: 'm2', place: { n: 'Gothway Garden', r: 'Daggerfall' } });
  tellDiary('found', { first: true, key: 'm3', place: { n: 'The Ruins of Old Keep', r: 'Daggerfall' } });
  assert.deepEqual(entries().map((e) => e.ev), ['town', 'found']);
  assert.match(entryText(entries()[0]), /Gothway Garden, Daggerfall/);
  newGameModSaveRecords();
  assert.equal(entries().length, 1);
  assert.equal(entries()[0].ev, 'start');
  assert.match(entryText(entries()[0]), /Gothway Garden/);
  tellDiary('arrive', { first: true, key: 'm2', place: { n: 'Gothway Garden', r: 'Daggerfall' } });
  assert.equal(entries().length, 1, 'the start town is not a first visit again');
});

test('people: once a day per person and kind; duels always', () => {
  reset();
  tellDiary('party', { who: 'Brynja' });
  tellDiary('party', { who: 'Brynja' });
  tellDiary('trade', { who: 'Brynja' });
  tellDiary('duel', { who: 'Brynja', won: true });
  tellDiary('duel', { who: 'Brynja', lost: true });
  tellDiary('duel', { who: 'Brynja' });
  tellDiary('friend', { who: null });
  assert.deepEqual(entries().map((e) => e.ev), ['party', 'trade', 'duel', 'duel', 'draw']);
  assert.match(entryText(entries()[2]), /beat Brynja|against Brynja/);
  assert.match(entryText(entries()[3]), /Brynja beat me|lost a duel to Brynja/);
  clock += 1441;
  tellDiary('party', { who: 'Brynja' });
  assert.equal(entries().length, 6);
  assert.equal(peopleRepeat(entries(), { k: 'people', ev: 'party', who: 'Brynja', at: clock }), true);
});

test('a save keeps the diary, and a broken save is cleaned', () => {
  reset();
  tellDiary('level', { level: 12 });
  const rec = JSON.parse(JSON.stringify(modSaveRecords()[DIARY_SAVE_VENDOR]));
  _setDiaryForTests(null);
  restoreModSaveRecords({ [DIARY_SAVE_VENDOR]: rec });
  assert.equal(entries().length, 1);
  assert.equal(entries()[0].n, 12);
  const d = cleanDiary({ entries: [{ id: 3, k: 'growth', at: 1, ev: 'level', n: 2 }, { id: 'x', k: 'growth', at: 1 }, { id: 4, k: 'nope', at: 1 }, null], off: ['fight', 'bogus'], next: 1 });
  assert.equal(d.entries.length, 1);
  assert.equal(d.next, 4);
  assert.deepEqual(d.off, ['fight']);
  assert.equal(cleanEntry({ id: 1, k: 'people', at: 5, who: 'a'.repeat(500), ev: 'party' }).who.length, 80);
  const big = newDiary();
  for (let i = 0; i < DIARY_MAX + 5; i++) addEntry(big, { k: 'growth', at: i, ev: 'level', n: i });
  assert.equal(big.entries.length, DIARY_MAX);
  assert.equal(big.entries[0].n, 5);
});

test('a death names the last foe that hurt the player, and only a death that stands', async () => {
  reset();
  const { hurtPlayer } = await import('../src/characters/playerEntity.js');
  const me = player;
  me.health = 5;
  hurtPlayer(me, 50);
  queued.splice(0).forEach((fn) => fn());
  const deaths = entries().filter((e) => e.k === 'death');
  assert.equal(deaths.length, 1);
  assert.match(entryText(deaths[0]), /died in Jamesmith Ruins, Tulune|luck ran out in Jamesmith Ruins/);
  me.health = 5;
  hurtPlayer(me, 50);
  me.health = 10;
  queued.splice(0).forEach((fn) => fn());
  assert.equal(entries().filter((e) => e.k === 'death').length, 1, 'a death turned away after the listeners is not written');
});

test('the words: articles, places, days, and the Chronicle grouping', () => {
  assert.equal(foeWithArticle('Orc'), 'an Orc');
  assert.equal(foeWithArticle('Troll'), 'a Troll');
  assert.equal(foeWithArticle('Garth the Red', true), 'Garth the Red');
  assert.equal(whereText({ n: 'Daggerfall', r: 'Daggerfall' }), 'in Daggerfall');
  assert.equal(whereText({ r: 'Tulune' }), 'in the wilds of Tulune');
  assert.equal(whereText(null), '');
  assert.match(dayHeading(0), /3E \d+$/);
  const fight = { id: 1, k: 'fight', at: 0, s: 0, foe: 'Troll', why: 'elite', p: null, by: 'weapon', wpn: 'Steel Longsword' };
  assert.equal(entryText(fight), 'I killed a Troll. My Steel Longsword landed the last blow.');
  const list = [{ id: 1, k: 'quest', at: 10, quest: 'A' }, { id: 2, k: 'fight', at: 20, foe: 'Troll', why: 'elite' }, { id: 3, k: 'quest', at: 3000, quest: 'B' }];
  const days = diaryDays(list);
  assert.equal(days.length, 2);
  assert.deepEqual(days[0].rows.map((e) => e.id), [3]);
  assert.deepEqual(days[1].rows.map((e) => e.id), [2, 1]);
  assert.deepEqual(diaryDays(list, 'quest').flatMap((d) => d.rows.map((e) => e.id)), [3, 1]);
  assert.deepEqual(diaryFilterKinds(list), ['fight', 'quest']);
  assert.match(diaryPlainText(list), /^.+3E.+\n00:10 {2}/);
});

test('a new game with no town reached starts where the player stands', () => {
  reset();
  restoreModSaveRecords({});
  place = { n: "Privateer's Hold", r: 'Daggerfall' };
  newGameModSaveRecords();
  const start = entries().find((e) => e.ev === 'start');
  assert.ok(start);
  assert.match(entryText(start), /Privateer's Hold/);
});

test('every kind of entry has its picture on disk', async () => {
  const { entryArt } = await import('../src/systems/diary/diaryWords.js');
  const { existsSync } = await import('node:fs');
  const samples = [
    { k: 'fight', why: 'elite' }, { k: 'fight', why: 'close' }, { k: 'first' }, { k: 'death' }, { k: 'quest', ok: true }, { k: 'quest' },
    { k: 'growth', ev: 'level' }, { k: 'growth', ev: 'renown' }, { k: 'growth', ev: 'skill' }, { k: 'growth', ev: 'skill', title: 'Master' },
    { k: 'travel', ev: 'town' }, { k: 'travel', ev: 'found' }, { k: 'travel', ev: 'start' },
    { k: 'people', ev: 'party' }, { k: 'people', ev: 'friend' }, { k: 'people', ev: 'trade' }, { k: 'people', ev: 'duel' }, { k: 'people', ev: 'draw' },
  ];
  const names = new Set(samples.map(entryArt));
  assert.equal(names.size, 16);
  for (const n of names) assert.ok(existsSync(new URL(`../public/art/bunnyfall-diary/${n}.png`, import.meta.url)), n);
});
