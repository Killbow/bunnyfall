// RP9: board notes may be listings, an adventure or an event with an optional start time (src/net/boardLaw.js,
// server-account/src/board.js, migration 0267). Driven through pinNote and readBoard over every migration in node's SQLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { pinNote, readBoard } from '../server-account/src/board.js';
import { noteWords, noteStartsIn, NOTE_DAY_S, NOTE_START_LEAD_S } from '../src/net/boardLaw.js';
import { listingStartText, localStartS } from '../src/ui/noticeWindow.js';

const NOW = 1_800_000_000;
const env = { BOARD_OPEN: 'on' };
const words = { subject: 'Into the Ruins', body: 'Meet at the gate.', days: 3 };

test('law: a kind from the list; a start ahead of now and within the note\'s life', () => {
  assert.deepEqual([noteWords(words, NOW).kind, noteWords(words, NOW).starts], [null, null], 'a plain note');
  assert.equal(noteWords({ ...words, kind: 'adventure' }, NOW).kind, 'adventure');
  assert.equal(noteWords({ ...words, kind: 'event' }, NOW).kind, 'event');
  assert.equal(noteWords({ ...words, kind: 'party' }, NOW).error, 'bad-note-kind');
  assert.equal(noteWords({ ...words, starts: NOW + 7200 }, NOW).starts, NOW + 7200);
  for (const bad of [NOW, NOW + NOTE_START_LEAD_S - 1, NOW + 3 * NOTE_DAY_S + 1, NOW + 0.5, '1800007200'])
    assert.equal(noteWords({ ...words, starts: bad }, NOW).error, 'bad-note-start', String(bad));
  assert.equal(noteWords({ ...words, starts: NOW + 7200 }).error, 'bad-note-start', 'a start needs the clock');
  assert.equal(noteWords({ ...words, days: 7, starts: NOW + 6 * NOTE_DAY_S }, NOW).starts, NOW + 6 * NOTE_DAY_S);
});

test('law and words: how long until it starts', () => {
  assert.equal(noteStartsIn(null, NOW), null);
  assert.deepEqual(noteStartsIn(NOW + 600, NOW), { unit: 'min', n: 10 });
  assert.deepEqual(noteStartsIn(NOW + 5 * 3600, NOW), { unit: 'h', n: 5 });
  assert.deepEqual(noteStartsIn(NOW + 3 * NOTE_DAY_S, NOW), { unit: 'days', n: 3 });
  assert.equal(listingStartText(NOW - 1, NOW), 'Started');
  assert.equal(listingStartText(NOW + 5 * 3600, NOW), 'Starts in 5 h');
  assert.equal(localStartS(''), null);
  assert.equal(localStartS('not a date'), null);
  assert.ok(Number.isSafeInteger(localStartS('2027-01-02T18:30')));
});

test('service: a listing is pinned with its kind and start, and the board shows when it starts', async () => {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, 'acct-ann', 'Ann');
  seedPlayer(sqlite, 'acct-bea', 'Bea');
  const ann = sqlite.prepare('SELECT * FROM players WHERE id = ?').get('acct-ann');
  const bea = sqlite.prepare('SELECT * FROM players WHERE id = ?').get('acct-bea');
  const rand = (b) => { for (let i = 0; i < b.length; i++) b[i] = (i * 37 + b.length) & 255; };
  const ctx = { db, rand, nowS: NOW };
  const a = await pinNote(ctx, ann, env, { map: 1234, ...words, kind: 'event', starts: NOW + 7200, rid: 'rid-event-01' });
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal(a.note.kind, 'event');
  assert.equal(a.note.starts, NOW + 7200);
  const plain = await pinNote({ ...ctx, rand: (b) => { for (let i = 0; i < b.length; i++) b[i] = (i * 11 + 3) & 255; } }, ann, env, { map: 1234, ...words, rid: 'rid-plain-01' });
  assert.equal(plain.ok, true, JSON.stringify(plain));
  assert.equal('kind' in plain.note || 'starts' in plain.note, false, 'a plain note carries neither');
  const bad = await pinNote(ctx, ann, env, { map: 1234, ...words, starts: NOW - 5, rid: 'rid-bad-0001' });
  assert.equal(bad.error, 'bad-note-start');
  const board = await readBoard({ db, nowS: NOW }, bea, env, 1234, { lean: true });
  const ev = board.notes.find((n) => n.kind === 'event');
  assert.ok(ev, 'Bea sees the listing');
  assert.equal(ev.starts, NOW + 7200);
  assert.equal(listingStartText(ev.starts, NOW), 'Starts in 2 h');
  assert.equal(board.notes.length, 2);
});
