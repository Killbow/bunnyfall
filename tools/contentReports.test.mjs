// RP10: a player reports a book, a note, a POI or an adventure; the report reaches the moderator's queue in the staff
// panel, and a moderator unpublishes, restores or dismisses it, each act audited (server-account/src/contentReports.js,
// law src/net/safety/contentReportLaw.js). Over every migration in node's SQLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { reportContent, staffContent } from '../server-account/src/contentReports.js';
import { auditStatement } from '../server-account/src/staff.js';
import { contentIdOk } from '../src/net/safety/contentReportLaw.js';

const NOW = 1_800_000_000;
const ADV = '0123456789abcdef';
function world() {
  const { db, sqlite } = d1Sqlite();
  for (const [id, h] of [['acct-ann', 'Ann'], ['acct-bea', 'Bea'], ['acct-mod', 'Mod']]) seedPlayer(sqlite, id, h);
  // Accounts old enough to count, as a book's auto-hide wants.
  sqlite.prepare('UPDATE players SET created_at = 0').run();
  sqlite.prepare("INSERT INTO written_books (id, player, author, title, pages, bound_at) VALUES (7, 'acct-ann', 'Ann', 'A Rude Book', '[]', 1)").run();
  sqlite.prepare("INSERT INTO world_notes (id, room, x, y, z, player, name, text, at, expires_at) VALUES (9, 'world:1,1', 0, 0, 0, 'acct-ann', 'Ann', 'Something unkind', 1, ?)").run(NOW + 999);
  sqlite.prepare("INSERT INTO poi_docs (id, created_by, created_at, live_rev, live_at, live_by) VALUES ('poi-0123456789ab', 'acct-ann', 1, 1, 1, 'acct-mod')").run();
  sqlite.prepare("INSERT OR REPLACE INTO poi_feed (k, v, at) VALUES ('feed', 5, 1)").run();
  const mod = sqlite.prepare('SELECT * FROM players WHERE id = ?').get('acct-mod');
  const audit = (act, target = null, detail = null, how = {}) => auditStatement(db, NOW, { actor: mod, role: 'moderator', act, target, detail, ...how });
  const staff = (path, body = {}) => staffContent({ db, nowS: NOW }, {}, path, body, { player: mod, role: 'moderator' }, audit);
  return { db, sqlite, ctx: { db, nowS: NOW }, staff, bea: { id: 'acct-bea', handle: 'Bea' }, ann: { id: 'acct-ann', handle: 'Ann' } };
}

test('law: each kind has its id shape', () => {
  assert.ok(contentIdOk('book', 7) && contentIdOk('note', 9) && contentIdOk('poi', 'poi-0123456789ab') && contentIdOk('adventure', ADV));
  assert.ok(!contentIdOk('book', '7') && !contentIdOk('poi', 'poi-xyz') && !contentIdOk('adventure', 'adv:0123') && !contentIdOk('chat', 1));
});

test('reports of all four kinds reach the moderator queue', async () => {
  const w = world();
  for (const [kind, id] of [['book', 7], ['note', 9], ['poi', 'poi-0123456789ab'], ['adventure', ADV]]) {
    const r = await reportContent(w.ctx, w.bea, { kind, id });
    assert.equal(r.ok, true, `${kind}: ${JSON.stringify(r)}`);
  }
  const q = await w.staff('/v1/staff/content');
  const by = Object.fromEntries(q.reports.map((r) => [r.kind, r]));
  assert.deepEqual(Object.keys(by).sort(), ['adventure', 'book', 'note', 'poi']);
  assert.equal(by.book.id, 7);
  assert.equal(by.book.title, 'A Rude Book');
  assert.equal(by.note.title, 'Something unkind');
  assert.equal(by.poi.shown, true);
  assert.equal(by.adventure.id, ADV);
  assert.equal(by.book.reports, 1);
});

test('a maker cannot report their own; an unlisted POI or a bad id is gone', async () => {
  const w = world();
  assert.equal((await reportContent(w.ctx, w.ann, { kind: 'poi', id: 'poi-0123456789ab' })).error, 'written-own');
  assert.equal((await reportContent(w.ctx, w.ann, { kind: 'book', id: 7 })).error, 'written-own');
  assert.equal((await reportContent(w.ctx, w.bea, { kind: 'poi', id: 'poi-ffffffffffff' })).error, 'written-gone');
  assert.equal((await reportContent(w.ctx, w.bea, { kind: 'chat', id: 1 })).error, 'written-gone');
});

test('unpublish hides a book and a note, takes a POI out of the world, and each act is audited', async () => {
  const w = world();
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'book', id: 7, act: 'unpublish' })).ok, true);
  assert.equal(w.sqlite.prepare('SELECT hidden FROM written_books WHERE id = 7').get().hidden, 1);
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'note', id: 9, act: 'unpublish' })).ok, true);
  assert.equal(w.sqlite.prepare('SELECT hidden FROM world_notes WHERE id = 9').get().hidden, 1);
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'poi', id: 'poi-0123456789ab', act: 'unpublish' })).ok, true);
  assert.equal(w.sqlite.prepare("SELECT live_rev FROM poi_docs WHERE id = 'poi-0123456789ab'").get().live_rev, null);
  assert.equal(w.sqlite.prepare("SELECT v FROM poi_feed WHERE k = 'feed'").get().v, 6, 'the feed moves on, so clients drop it');
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'poi', id: 'poi-0123456789ab', act: 'restore' })).error, 'content-reapprove');
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'adventure', id: ADV, act: 'unpublish' })).error, 'content-unsupported');
  const acts = w.sqlite.prepare("SELECT act, target, role, actor FROM staff_audit WHERE act LIKE 'content-%' ORDER BY id").all().map((r) => `${r.act} ${r.target} ${r.role} ${r.actor}`);
  assert.deepEqual(acts, ['content-unpublish book:7 moderator acct-mod', 'content-unpublish note:9 moderator acct-mod', 'content-unpublish poi:poi-0123456789ab moderator acct-mod']);
});

test('restore shows a book again and clears its reports; dismiss clears the queue and leaves the thing', async () => {
  const w = world();
  await reportContent(w.ctx, w.bea, { kind: 'book', id: 7 });
  await reportContent(w.ctx, w.bea, { kind: 'note', id: 9 });
  await w.staff('/v1/staff/content/act', { kind: 'book', id: 7, act: 'unpublish' });
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'book', id: 7, act: 'restore' })).ok, true);
  assert.equal(w.sqlite.prepare('SELECT hidden FROM written_books WHERE id = 7').get().hidden, 0);
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'note', id: 9, act: 'dismiss' })).ok, true);
  assert.equal(w.sqlite.prepare('SELECT hidden FROM world_notes WHERE id = 9').get().hidden, 0);
  assert.deepEqual((await w.staff('/v1/staff/content')).reports, []);
  assert.equal((await w.staff('/v1/staff/content/act', { kind: 'book', id: 7, act: 'burn' })).error, 'body');
});
