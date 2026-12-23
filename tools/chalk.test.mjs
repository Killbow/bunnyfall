// Chalk on walls and floors (src/net/chalkLaw.js, server-account/src/chalk.js, src/written/chalk.js): the law's
// checks, the service's write, read, rub and report on every real migration in node:sqlite, and the client's surface
// frame, quad hit and rooms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { chalkHere, chalkWrite, chalkRub, chalkReport } from '../server-account/src/chalk.js';
import { CHALK_PER_PLAYER, CHALK_GAP_S, CHALK_KEEP_S, CHALK_TEXT_MAX, chalkTextOf, chalkNormalOf, chalkWordsOf, CHALK_ROUTES } from '../src/net/chalkLaw.js';
import { chalkFrame, rayQuad } from '../src/written/chalk.js';
import { chalkRoomsHere } from '../src/written/chalkCommand.js';
import { chalkLines } from '../src/written/chalkArt.js';
import { ROUTES } from '../server-account/src/service.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const NOW = 1_800_000_000;
const ROOM = 'interior:m1234.56';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => {
    const runNow = () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; };
    return { bind: (...v) => stmt(text, v), first: async () => sql.prepare(text).get(...args) ?? null, all: async () => ({ results: sql.prepare(text).all(...args) }), run: async () => runNow(), runNow };
  };
  const db = {
    prepare: stmt,
    batch: async (steps) => { sql.exec('BEGIN'); try { const r = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } },
  };
  const people = {};
  for (const [id, handle] of [['ann', 'Ann'], ['bea', 'Bea'], ['cat', 'Cat'], ['guest', null]]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
    people[id] = { id, handle, created_at: 1 };
  }
  let nowS = NOW;
  return { sql, people, ctx: () => ({ db, nowS }), tick: (s) => { nowS += s; } };
}

const spot = (over = {}) => ({ room: ROOM, pos: [1.5, 1.2, -3], n: [0, 0, 1], turn: 0, colour: 1, size: 0, text: 'Beware the cellar', name: 'Ann the Bold', ...over });

test('the law: one line of words, a unit normal, colour and size words before the text', () => {
  assert.equal(chalkTextOf('  hello\n  there '), 'hello there');
  assert.equal(chalkTextOf(''), null);
  assert.equal(chalkTextOf('x'.repeat(CHALK_TEXT_MAX + 1)), null);
  assert.deepEqual(chalkNormalOf([0, 2, 0]), null, 'not a unit normal');
  assert.deepEqual(chalkNormalOf([0, 1, 0]), [0, 1, 0]);
  assert.deepEqual(chalkWordsOf('red big Beware the cellar'), { colour: 1, size: 1, text: 'Beware the cellar' });
  assert.deepEqual(chalkWordsOf('red'), { colour: 0, size: 0, text: 'red' }, 'a lone colour word is the text');
  for (const r of CHALK_ROUTES) assert.ok(ROUTES.has(r), `${r} is listed in ROUTES`);
});

test('a mark is written, read by others in the room, rubbed out only by its writer', async () => {
  const f = fixture();
  const w = await chalkWrite(f.ctx(), f.people.ann, spot());
  assert.equal(w.ok, true);
  assert.equal(w.expiresAt, NOW + CHALK_KEEP_S);
  const seen = await chalkHere(f.ctx(), f.people.bea, {}, { rooms: [ROOM], pos: [0, 0, 0] });
  assert.equal(seen.marks.length, 1);
  assert.deepEqual(seen.marks[0].n, [0, 0, 1]);
  assert.equal(seen.marks[0].text, 'Beware the cellar');
  assert.equal(seen.marks[0].mine, false);
  assert.equal((await chalkHere(f.ctx(), f.people.bea, {}, { rooms: ['interior:m1234.57'], pos: [0, 0, 0] })).marks.length, 0, 'another room sees nothing');
  assert.equal((await chalkRub(f.ctx(), f.people.bea, {}, { id: w.id })).error, 'chalk-not-yours');
  assert.equal((await chalkRub(f.ctx(), f.people.ann, {}, { id: w.id })).ok, true);
  assert.equal((await chalkHere(f.ctx(), f.people.bea, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.length, 0);
});

test('guests, bad spots, a quick second mark and filtered words are refused', async () => {
  const f = fixture();
  assert.equal((await chalkWrite(f.ctx(), f.people.guest, spot())).error, 'homes-need-account');
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot({ room: 'town:m12' }))).error, 'chalk-room');
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot({ n: [0, 0, 0] }))).error, 'chalk-spot');
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot({ colour: 9 }))).error, 'chalk-spot');
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot())).ok, true);
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot())).error, 'chalk-soon');
  f.tick(CHALK_GAP_S + 1);
  assert.equal((await chalkWrite(f.ctx(), f.people.ann, spot({ text: 'fuck off' }))).error, 'chalk-filtered');
});

test('past the cap a new mark wears the writer\'s oldest away; old marks lapse', async () => {
  const f = fixture();
  const ids = [];
  for (let i = 0; i < CHALK_PER_PLAYER; i++) { ids.push((await chalkWrite(f.ctx(), f.people.ann, spot({ text: `mark ${i}` }))).id); f.tick(CHALK_GAP_S + 1); }
  const over = await chalkWrite(f.ctx(), f.people.ann, spot({ text: 'one more' }));
  assert.equal(over.rubbed, 1);
  const texts = (await chalkHere(f.ctx(), f.people.bea, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.map((m) => m.text);
  assert.equal(texts.length, CHALK_PER_PLAYER);
  assert.ok(!texts.includes('mark 0') && texts.includes('one more'));
  f.tick(CHALK_KEEP_S + 1);
  assert.equal((await chalkHere(f.ctx(), f.people.bea, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.length, 0);
});

test('the read answers the marks nearest the reader first', async () => {
  const f = fixture();
  await chalkWrite(f.ctx(), f.people.ann, spot({ pos: [50, 0, 0], text: 'far' }));
  await chalkWrite(f.ctx(), f.people.bea, spot({ pos: [1, 0, 0], text: 'near' }));
  assert.deepEqual((await chalkHere(f.ctx(), f.people.cat, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.map((m) => m.text), ['near', 'far']);
});

test('two credible reports hide a mark from everyone but its writer', async () => {
  const f = fixture();
  const { id } = await chalkWrite(f.ctx(), f.people.ann, spot());
  assert.equal((await chalkReport(f.ctx(), f.people.ann, { id })).error, 'written-own');
  await chalkReport(f.ctx(), f.people.bea, { id });
  assert.equal((await chalkHere(f.ctx(), f.people.cat, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.length, 1);
  await chalkReport(f.ctx(), f.people.cat, { id });
  assert.equal((await chalkHere(f.ctx(), f.people.bea, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.length, 0);
  assert.equal((await chalkHere(f.ctx(), f.people.ann, {}, { rooms: [ROOM], pos: [0, 0, 0] })).marks.length, 1, 'its writer still sees it');
});

test('the writing stands upright on a wall and faces its writer on a floor', () => {
  const wall = chalkFrame([0, 0, 1], 2.1);
  assert.deepEqual(wall.up.map((v) => Math.round(v) + 0), [0, 1, 0]);
  assert.deepEqual(wall.right.map((v) => Math.round(v) + 0), [-1, 0, 0], 'the reader faces -z, so their right is -x in this scene');
  // Facing +z (turn 0), the words' top points away along +z.
  const floor = chalkFrame([0, 1, 0], 0);
  assert.deepEqual(floor.up.map((v) => Math.round(v) + 0), [0, 0, 1]);
  const ceiling = chalkFrame([0, -1, 0], 0);
  assert.deepEqual(ceiling.up.map((v) => Math.round(v) + 0), [0, 0, -1]);
  const q = { centre: [0, 1, 0], n: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0], w: 2, h: 0.5 };
  assert.equal(rayQuad([0, 1, 3], [0, 0, -1], q), 3);
  assert.equal(rayQuad([2, 1, 3], [0, 0, -1], q), null, 'past its edge');
});

test('outdoors the next world cell\'s chalk shows near its edge; private rooms show none', () => {
  assert.deepEqual(chalkRoomsHere('dungeon:m77.s', [0, 0, 0]), ['dungeon:m77.s']);
  assert.deepEqual(chalkRoomsHere('duty:abc', [0, 0, 0]), []);
  const edgeX = 16 * 32768;   // the line between cells 0 and 1
  const rooms = chalkRoomsHere('world:0,30', [edgeX - 100, 0, 32768 * (499 - 488)]);
  assert.ok(rooms.length >= 2 && rooms.includes('world:1,30'), rooms.join(' '));
  assert.deepEqual(chalkRoomsHere('world:0,30', [8 * 32768, 0, 32768 * (499 - 488)]), ['world:0,30']);
});

test('long words wrap into lines', () => {
  const lines = chalkLines('one two three four five six', (s) => s.length * 200);
  assert.ok(lines.length > 1 && lines.join(' ') === 'one two three four five six');
});
