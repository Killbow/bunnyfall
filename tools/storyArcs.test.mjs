// The story classifier (src/systems/quest/storyArcs.js): every quest the game can run, from Daggerfall's files and from
// src/quests/files/, gets one answer that the quest book, the quest machine, the load guard and sharing all agree on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { storyArcOf, storyArcs, isMainQuestName, isMainStoryQuest, isUnshareableStoryQuest, isGuildSeriesQuest, PROTECTED_QUESTS } from '../src/systems/quest/storyArcs.js';
import { isMainStoryQuest as machineMainStory, PROTECTED_QUESTS as machineProtected } from '../src/systems/quest/machine.js';
import { isMainQuestName as listsMainQuest } from '../src/systems/quest/questLists.js';
import { questRail } from '../src/ui/questRail.js';
import { questBookModel, arcGroups } from '../src/ui/quests/questBookModel.js';
import { FILE_LIST as QUEST_FILES } from '../src/quests/fileList.js';

const ARENA2 = process.env.ARENA2_PATH;
const classicNames = () => (ARENA2 && existsSync(ARENA2)
  ? readdirSync(ARENA2).filter((f) => /\.QBN$/i.test(f)).map((f) => f.replace(/\.QBN$/i, '').toUpperCase()) : []);
const fileNames = () => QUEST_FILES.map((q) => String(q.slug ?? '')).filter(Boolean);

test('the machine, the quest lists and the book read one classifier', () => {
  assert.equal(machineMainStory, isMainStoryQuest);
  assert.equal(machineProtected, PROTECTED_QUESTS);
  assert.equal(listsMainQuest, isMainQuestName);
});

test('every quest name gets answers that agree with each other', { skip: !ARENA2 && 'ARENA2_PATH not set' }, () => {
  const names = [...new Set([...classicNames(), ...fileNames(), '_BRISIEN'])];
  assert.ok(names.length > 400, `expected the whole quest set, got ${names.length}`);
  for (const n of names) {
    const arc = storyArcOf(n);
    const row = questRail({ active: [{ id: n, name: n, questName: n, messages: [{ getTextTokens: () => [{ formatting: 'text', text: 'x' }] }], steps: [] }] }).active[0];
    assert.equal(row.arc, arc?.id ?? null, `${n}: the book's row reads the same arc`);
    assert.equal(row.main, arc?.id === 'main', `${n}: the tracker's main mark is the main arc`);
    if (isMainStoryQuest(n)) assert.equal(arc?.id, 'main', `${n}: a story step the machine follows is in the book's Main story`);
    if (isMainQuestName(n)) assert.ok(isUnshareableStoryQuest(n), `${n}: a main-quest step can never be shared`);
    if (isGuildSeriesQuest(n)) assert.equal(arc, null, `${n}: the guild series is not the main story`);
  }
});

test('which quests land in which story', () => {
  assert.equal(storyArcOf('S0000001')?.id, 'main');
  assert.equal(storyArcOf('s0000001')?.id, 'main', 'case does not matter');
  assert.equal(storyArcOf('_BRISIEN')?.id, 'main');
  assert.equal(storyArcOf('S0000102')?.id, 'main', 'the aftermath is told in the main story');
  assert.equal(isMainStoryQuest('S0000102'), false, 'but the machine does not follow it as a step');
  assert.equal(storyArcOf('S0000501'), null, 'the guild series is a guild quest');
  assert.equal(isUnshareableStoryQuest('S0000501'), true, 'and is still kept out of sharing, as before');
  assert.equal(isMainStoryQuest('S0000999'), false, 'protected quests are not story steps');
  const lg = storyArcOf('LG03');
  assert.equal(lg?.id, 'legend');
  assert.equal(lg?.chapter, 3);
  assert.equal(lg?.step, 'The Legend of the Bay, chapter 3');
  assert.equal(storyArcOf('LG03X'), null);
  assert.equal(storyArcOf('M0B00Y00'), null, 'a guild quest is a side quest');
  assert.equal(storyArcOf(''), null);
  assert.equal(storyArcOf(null), null);
  assert.deepEqual(storyArcs().map((a) => a.id), ['main', 'legend', 'embertales']);
});

test('an arc claims its quests only while its content is switched on', async () => {
  // ET quests read as side quests while quests.embertales is off (contentOff.js), and as Chapter III once it is on.
  const { CONTENT } = await import('../src/mods/contentOff.js');
  if (CONTENT['quests.embertales'] === true) assert.notEqual(storyArcOf('ET01'), null);
  else assert.equal(storyArcOf('ET01'), null);
});

test('the book groups the Active tab by story, in story order, then by chapter', () => {
  const msg = (text) => ({ getTextTokens: () => [{ formatting: 'text', text }] });
  const q = (id, name, questName) => ({ id, name, questName, messages: [msg('x')], steps: [] });
  const log = {
    active: [q('1', 'Rats', 'M0B00Y00'), q('2', 'Do Not Look Up', 'LG03'), q('3', 'The Letter', 'S0000003'), q('4', 'The Last Plea', 'LG01')],
    finished: [], hidden: [], shelved: [], unlogged: [], lines: [], ladders: [],
  };
  const m = questBookModel(log, { store: new Map() });
  assert.deepEqual(m.groups.active.map((g) => g.id), ['arc:main', 'arc:legend', 'side']);
  assert.deepEqual(m.groups.active[1].rows.map((r) => r.title), ['The Last Plea', 'Do Not Look Up'], 'chapter 1 before chapter 3');
  assert.equal(m.groups.active[1].label, 'The Legend of the Bay');
  assert.deepEqual(m.groups.active[2].rows.map((r) => r.title), ['Rats']);
  assert.equal(m.counts.active, 4);
});

test('arcGroups keeps the order rows came in when chapters tie', () => {
  const rows = [{ arc: 'main', arcLabel: 'Main story', arcOrder: 0, chapter: null, key: 'a' }, { arc: 'main', arcLabel: 'Main story', arcOrder: 0, chapter: null, key: 'b' }];
  assert.deepEqual(arcGroups(rows)[0].rows.map((r) => r.key), ['a', 'b']);
});

test('every Legend chapter file is in the Legend arc', () => {
  const lg = fileNames().filter((n) => /^LG\d\d$/.test(n));
  assert.ok(lg.length >= 10);
  for (const n of lg) assert.equal(storyArcOf(n)?.id, 'legend', n);
});
