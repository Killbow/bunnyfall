// Clue documents (RP8): server-account/src/clues.js over every real migration and src/net/clueLaw.js. A clue is read by
// its author, a holder, a named participant, or anyone after the reveal, and never by its id alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { writeClue, readClue, giveClue, castClue, revealClue, myClues } from '../server-account/src/clues.js';
import { readBook } from '../server-account/src/written.js';
import { clueReadAs, clueGiveAs, clueText, CLUE_ID_RE, CLUE_PEOPLE_MAX, CLUE_WRITTEN_MAX } from '../src/net/clueLaw.js';

const NOW = 1_800_000_000;
function fixture() {
  const { db, sqlite } = d1Sqlite();
  const people = { teller: 'Teller', sleuth: 'Sleuth', rival: 'Rival', stranger: 'Stranger' };
  for (const [id, handle] of Object.entries(people)) {
    sqlite.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
  }
  sqlite.prepare("INSERT INTO players (id, guest_name, created_at, last_seen) VALUES ('guest', 'Guest', 1, 1)").run();
  let n = 7;
  const ctx = { db, nowS: NOW, rand: (/** @type {Uint8Array} */ a) => { for (let i = 0; i < a.length; i++) a[i] = (n++ * 53 + 3) & 255; return a; } };
  const who = (id) => ({ id, handle: people[id] ?? null });
  return { ctx, sqlite, who };
}

test('law: author, holder, participant, revealed; nobody else', () => {
  const c = { author: 'a', revealedAt: null, holders: ['h'], participants: ['p'] };
  assert.equal(clueReadAs(c, 'a', NOW), 'author');
  assert.equal(clueReadAs(c, 'h', NOW), 'holder');
  assert.equal(clueReadAs(c, 'p', NOW), 'participant');
  assert.equal(clueReadAs(c, 'x', NOW), null);
  assert.equal(clueReadAs({ ...c, revealedAt: NOW + 5 }, 'x', NOW), null, 'not before the reveal');
  assert.equal(clueReadAs({ ...c, revealedAt: NOW }, 'x', NOW), 'revealed');
  assert.equal(clueGiveAs(c, 'p'), null, 'a participant does not hand it on');
  assert.equal(clueText('a\u0000\nb\n\n\n\nc', 100, { lines: true }), 'a \nb\n\nc');
});

test('a clue cannot be read by its id alone, though the id is known', async () => {
  const f = fixture();
  const w = await writeClue(f.ctx, f.who('teller'), { title: 'A torn letter', body: 'Meet me at the old mill.\nCome alone.' });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.match(w.id, CLUE_ID_RE);
  const stranger = await readClue(f.ctx, f.who('stranger'), { id: w.id });
  assert.deepEqual(stranger, { error: 'no-clue' }, 'the same answer as for a clue that does not exist');
  assert.deepEqual(await readClue(f.ctx, f.who('stranger'), { id: 'c' + '0'.repeat(24) }), { error: 'no-clue' });
  assert.deepEqual(await readClue(f.ctx, { id: 'guest' }, { id: w.id }), { error: 'no-clue' });
  assert.equal((await readClue(f.ctx, f.who('teller'), { id: w.id })).clue.body, 'Meet me at the old mill.\nCome alone.');
  // Player books keep their own rule: a clue id is not a book.
  assert.equal((await readBook(f.ctx, f.who('stranger'), {}, { id: w.id })).ok ?? false, false);
});

test('a handed clue is read by its holder; passing it on moves it; the author casts and reveals', async () => {
  const f = fixture();
  const { id } = await writeClue(f.ctx, f.who('teller'), { title: 'Ledger page', body: 'Paid: 300 to R.' });
  assert.equal((await giveClue(f.ctx, f.who('sleuth'), { id, to: 'Rival' })).error, 'no-clue', 'a stranger cannot hand it on');
  assert.equal((await giveClue(f.ctx, f.who('teller'), { id, to: 'Sleuth' })).ok, true);
  const read = await readClue(f.ctx, f.who('sleuth'), { id });
  assert.equal(read.clue.as, 'holder');
  assert.equal(read.clue.author, 'Teller');
  assert.equal((await giveClue(f.ctx, f.who('sleuth'), { id, to: 'Rival' })).ok, true, 'the holder passes it on');
  assert.equal((await readClue(f.ctx, f.who('sleuth'), { id })).error, 'no-clue', 'and no longer holds it');
  assert.equal((await readClue(f.ctx, f.who('rival'), { id })).clue.as, 'holder');
  assert.equal((await castClue(f.ctx, f.who('rival'), { id, to: 'Stranger' })).error, 'clue-not-yours', 'only the author casts');
  assert.equal((await castClue(f.ctx, f.who('teller'), { id, to: 'Stranger' })).ok, true);
  assert.equal((await readClue(f.ctx, f.who('stranger'), { id })).clue.as, 'participant');
  assert.equal((await castClue(f.ctx, f.who('teller'), { id, to: 'Stranger', on: false })).ok, true);
  assert.equal((await readClue(f.ctx, f.who('stranger'), { id })).error, 'no-clue', 'a removed participant reads nothing');
  assert.equal((await readClue(f.ctx, f.who('sleuth'), { id })).error, 'no-clue');
  assert.equal((await revealClue(f.ctx, f.who('rival'), { id })).error, 'clue-not-yours', 'a holder cannot reveal');
  assert.equal((await revealClue(f.ctx, f.who('teller'), { id })).ok, true);
  assert.equal((await readClue(f.ctx, f.who('sleuth'), { id })).clue.as, 'revealed', 'after the reveal, anyone');
  assert.deepEqual((await myClues(f.ctx, f.who('rival'))).clues.map((c) => [c.id, c.as]), [[id, 'holder']]);
  assert.deepEqual((await myClues(f.ctx, f.who('stranger'))).clues, []);
});

test('writing is refused for guests, the muted, empty text, and past the holder limit', async () => {
  const f = fixture();
  assert.equal((await writeClue(f.ctx, { id: 'guest' }, { title: 't', body: 'b' })).error, 'clue-needs-account');
  assert.equal((await writeClue(f.ctx, { ...f.who('teller'), muted_until: NOW + 60 }, { title: 't', body: 'b' })).error, 'muted');
  assert.equal((await writeClue(f.ctx, f.who('teller'), { title: ' ', body: 'b' })).error, 'bad-clue');
  const { id } = await writeClue(f.ctx, f.who('teller'), { title: 'Many hands', body: 'x' });
  for (let i = 0; i < CLUE_PEOPLE_MAX; i++) f.sqlite.prepare("INSERT INTO clue_access (clue_id, player, kind, granted_at) VALUES (?, ?, 'holder', 1)").run(id, `p${i}`);
  assert.equal((await giveClue(f.ctx, f.who('teller'), { id, to: 'Sleuth' })).error, 'clue-full');
  for (let i = 1; i < CLUE_WRITTEN_MAX; i++) f.sqlite.prepare("INSERT INTO clue_documents (id, author, title, body, at) VALUES (?, 'teller', 't', 'b', 1)").run(`c${String(i).padStart(24, '0')}`);
  assert.equal((await writeClue({ ...f.ctx, nowS: NOW + 7200 }, f.who('teller'), { title: 'One more', body: 'b' })).error, 'clue-full');
});

test('client: /clues opens the clue window with the clue routes; other lines pass by', async () => {
  const { clueCommand, clueCommandOf } = await import('../src/rp/clues/clueCommand.js');
  assert.equal(clueCommandOf('/clues'), true);
  assert.equal(clueCommandOf('/clue'), true);
  assert.equal(clueCommandOf('/clues now'), false);
  const opened = [];
  assert.equal(clueCommand('hello', { open: (o) => opened.push(o) }), false);
  assert.equal(clueCommand('/clues', { open: (o) => opened.push(o) }), true);
  assert.equal(opened.length, 1);
  assert.deepEqual(Object.keys(opened[0].api).sort(), ['cast', 'give', 'mine', 'read', 'reveal', 'write']);
  assert.equal(typeof opened[0].refusal('no-clue'), 'string');
});
