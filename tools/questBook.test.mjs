// The Quests window's model and the data behind its four additions: travel words, giver faces, party progress and
// the "changed since you last looked" dot (src/ui/quests/, src/quests/giverFaces.js, src/quests/partyWire.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { questBookModel, firstRowKey, rowMatches, questFresh, markQuestSeen, questSignature, nextStepWords, forgetSeenExcept, entryParagraphs } from '../src/ui/quests/questBookModel.js';
import { makeQuestTravel, headingDeg, compassWord, spanWords } from '../src/ui/quests/questTravel.js';
import { noteTalkFace, clearTalkFace, rememberGiverFace, giverFaceOf, pruneGiverFaces, FACE_FRESH_MS, _giverFacesForTests } from '../src/quests/giverFaces.js';
import { noteMemberProgress, memberQuestProgress, forgetMemberProgress } from '../src/quests/partyWire.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';

const msg = (...lines) => ({ getTextTokens: () => lines.map((text) => ({ formatting: 'text', text })) });
const quest = (id, name, entries, extra = {}) => ({ id: String(id), name, questName: `Q${id}`, clockSeconds: null, clocks: [],
  messages: entries.map((l) => msg(l)), steps: [], ql: null, ...extra });

function sampleLog() {
  return {
    active: [
      quest(1, 'The Missing Signet', ['Lady Vell lost her ring.', 'Search the tower.'], { clockSeconds: 3600 }),
      quest(2, 'Rats in the Cellar', ['Hollis has rats.']),
      quest(3, 'Main quest: The Letter', ['A letter waits.'], { questName: 'S0000999' }),
    ],
    finished: [[{ formatting: 'highlight', text: 'The Baker’s Ring completed at noon:' }, { formatting: 'text', text: 'Dela was glad.' }]],
    hidden: [], shelved: [], unlogged: [], lines: [], ladders: [],
  };
}

test('quests are sorted into the three tabs and their groups', () => {
  const store = new Map();
  const m = questBookModel(sampleLog(), { store });
  assert.deepEqual(m.counts, { active: 3, lines: 0, done: 1 });
  const side = m.groups.active.find((g) => g.id === 'side');
  assert.deepEqual(side.rows.map((r) => r.title), ['The Missing Signet', 'Rats in the Cellar']);
  assert.equal(m.groups.done[0].rows[0].title, 'The Baker’s Ring');
  assert.equal(m.rows.get('a:1').urgent, true, 'an hour left is urgent');
  assert.equal(m.rows.get('a:1').next, 'Search the tower.', 'the next step is the latest entry');
});

test('a quest is fresh until its page is shown, and again when it changes', () => {
  const store = new Map();
  let m = questBookModel(sampleLog(), { store });
  assert.equal(m.rows.get('a:2').fresh, true);
  markQuestSeen(m.rows.get('a:2'), store);
  m = questBookModel(sampleLog(), { store });
  assert.equal(m.rows.get('a:2').fresh, false);
  assert.equal(m.freshIn.active, true, 'others are still unread');
  const log = sampleLog();
  log.active[1].messages.push(msg('The rats are gone.'));
  m = questBookModel(log, { store });
  assert.equal(m.rows.get('a:2').fresh, true, 'a new entry makes it fresh again');
  assert.notEqual(questSignature({ entries: [[1]], ql: { objectives: [{ state: 'open' }] } }), questSignature({ entries: [[1]], ql: { objectives: [{ state: 'done' }] } }));
  forgetSeenExcept(['2'], store);
  assert.deepEqual([...store.keys()], ['2']);
  assert.equal(questFresh({ id: null }), false);
});

test('the first row opened is the tracked quest, else a fresh one', () => {
  const store = new Map();
  const m = questBookModel(sampleLog(), { store });
  assert.equal(firstRowKey(m, 'active', '2'), 'a:2');
  assert.equal(firstRowKey(m, 'done'), 'f:0');
});

test('search reads titles, next steps and journal lines', () => {
  const m = questBookModel(sampleLog(), { store: new Map() });
  assert.equal(rowMatches(m.rows.get('a:1'), 'ring lady'), true);
  assert.equal(rowMatches(m.rows.get('a:1'), 'rats'), false);
  assert.equal(rowMatches(m.rows.get('a:2'), ''), true);
});

test('the next step prefers the open objective', () => {
  assert.equal(nextStepWords({ entries: [['Old words.']], ql: { objectives: [{ state: 'done', text: 'A' }, { state: 'open', text: 'Find the ring' }] } }), 'Find the ring');
});

test('a journal entry reads as its date and whole paragraphs', () => {
  assert.deepEqual(entryParagraphs(['Middas the 4th of Morning Star:', 'I am on a mission from', 'the emperor.', '', 'There is also', 'a letter.']),
    { date: 'Middas the 4th of Morning Star', paras: ['I am on a mission from the emperor.', 'There is also a letter.'] });
  assert.deepEqual(entryParagraphs(['No date here.', 'Still the same.']), { date: null, paras: ['No date here. Still the same.'] });
});

test('travel words and heading', () => {
  assert.equal(Math.round(headingDeg({ x: 0, y: 0 }, { x: 10, y: 0 })), 90);
  assert.equal(Math.round(headingDeg({ x: 0, y: 0 }, { x: 0, y: -10 })), 0);
  assert.equal(compassWord(225), 'south-west');
  assert.equal(spanWords(90), '2 hours');
  assert.equal(spanWords(60 * 24 * 2 + 5), '3 days');
  const travel = makeQuestTravel({
    placePixel: (r, n) => (n === 'Far' ? { x: 40, y: 10 } : null),
    playerPixel: () => ({ x: 10, y: 10 }),
    climateAt: () => 231,
  });
  const out = travel({ regionName: 'R', locationName: 'Far' });
  assert.ok(out && out.horseMinutes < out.footMinutes, 'a horse is quicker');
  assert.match(out.words, /east by horse/);
  assert.equal(travel({ regionName: 'R', locationName: 'Nowhere' }), null);
});

test('a quest keeps the face of the person who offered it, in the save', () => {
  _giverFacesForTests.clear();
  const now = 1_000_000;
  noteTalkFace({ archive: 'CommonFaces', record: 7 }, now);
  assert.equal(rememberGiverFace(42, now + 1000), true);
  assert.deepEqual(giverFaceOf(42), { archive: 'CommonFaces', record: 7 });
  assert.equal(rememberGiverFace(43, now + FACE_FRESH_MS + 1), false, 'an old face is not used');
  clearTalkFace();
  assert.equal(rememberGiverFace(44, now + 2000), false, 'a guild offer clears it');
  const saved = modSaveRecords().QuestGivers;
  assert.deepEqual(saved.faces['42'], { archive: 'CommonFaces', record: 7 });
  pruneGiverFaces([1]);
  assert.equal(giverFaceOf(42), null);
  restoreModSaveRecords({ QuestGivers: saved });
  assert.deepEqual(giverFaceOf(42), { archive: 'CommonFaces', record: 7 }, 'restored from the save');
});

test('party members’ objective words are kept per quest, latest first', () => {
  forgetMemberProgress();
  noteMemberProgress('a1', 'Mira', { q: 'RQDF01', o: 'find', s: 's1' }, 10);
  noteMemberProgress('a2', 'Tobin', { q: 'RQDF01', o: 'talk', s: 's1' }, 20);
  noteMemberProgress('a1', null, { q: 'RQDF01', o: 'bring', s: 's1' }, 30);
  const rows = memberQuestProgress('RQDF01');
  assert.deepEqual(rows.map((r) => r.name), ['Mira', 'Tobin']);
  assert.deepEqual(rows[0].done, ['find', 'bring']);
  noteMemberProgress('a1', 'Mira', { q: 'RQDF01', o: 'x', s: 's2' }, 40);
  assert.deepEqual(memberQuestProgress('RQDF01')[0].done, ['x'], 'a new stage starts afresh');
  assert.deepEqual(memberQuestProgress('OTHER'), []);
});
