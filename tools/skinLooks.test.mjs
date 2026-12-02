// Run: node --test tools/skinLooks.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { skinRules } from '../src/net/skinLaw.js';
import { skinLooksGet, skinLooksSet, staffSkins } from '../server-account/src/skins.js';

const A = 'sk-aaaaaaaaaaaa', B = 'sk-bbbbbbbbbbbb', C = 'sk-cccccccccccc', D = 'sk-dddddddddddd';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE players (id TEXT PRIMARY KEY, handle TEXT, handle_lc TEXT, guest_name TEXT);
    INSERT INTO players (id, handle, handle_lc) VALUES ('a', 'Alice', 'alice'), ('b', 'Bob', 'bob'), ('g', NULL, NULL)`);
  for (const f of ['0192_skins', '0193_skin_ban', '0232_skin_looks']) sql.exec(readFileSync(new URL(`../server-account/migrations/${f}.sql`, import.meta.url), 'utf8'));
  sql.exec(`INSERT INTO skins (id, player, name, height, w, h, status, created_at) VALUES
    ('${A}', 'a', 'A', 1, 64, 128, 'approved', 1), ('${B}', 'a', 'B', 1, 64, 128, 'approved', 1),
    ('${C}', 'a', 'C', 1, 64, 128, 'pending', 1), ('${D}', 'b', 'D', 1, 64, 128, 'approved', 1)`);
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    exec: () => sql.prepare(text).run(...args),
  });
  const db = { prepare, batch: async (stmts) => stmts.map((s) => s.exec()) };
  return { sql, ctx: { db, nowS: 100 } };
}
const alice = { id: 'a', handle: 'Alice' };

test('skinRules drops unknown keys and bad ids', () => {
  assert.deepEqual(skinRules({ ride: A, fly: A, town: 'nope' }), { ride: A });
});

test('set then get round-trips per character', async () => {
  const f = fixture();
  assert.deepEqual(await skinLooksSet(f.ctx, alice, { character: 'c1xx', default: A, rules: { ride: B } }), { ok: true, default: A, rules: { ride: B } });
  assert.deepEqual(await skinLooksGet(f.ctx, alice, { character: 'c1xx' }), { default: A, rules: { ride: B } });
  assert.deepEqual(await skinLooksGet(f.ctx, alice, { character: 'c2xx' }), { default: null, rules: {} });
  f.sql.close();
});

test('refuses skins that are not approved or not yours', async () => {
  const f = fixture();
  assert.equal((await skinLooksSet(f.ctx, alice, { character: 'c1xx', default: null, rules: { night: C } })).error, 'skin-not-approved');
  assert.equal((await skinLooksSet(f.ctx, alice, { character: 'c1xx', default: D, rules: {} })).error, 'skin-not-approved');
  f.sql.close();
});

test('refuses a bad character id', async () => {
  const f = fixture();
  assert.equal((await skinLooksSet(f.ctx, alice, { character: 'x', default: A, rules: {} })).error, 'skin-bad');
  assert.equal((await skinLooksGet(f.ctx, alice, { character: 'x' })).error, 'skin-bad');
  f.sql.close();
});

test('a skin ban clears looks', async () => {
  const f = fixture();
  await skinLooksSet(f.ctx, alice, { character: 'c1xx', default: A, rules: { ride: B } });
  const audit = () => ({ run: async () => ({}) });
  const r = await staffSkins(f.ctx, {}, '/v1/staff/skins/ban', { name: 'Alice', note: 'x' }, { player: { id: 's' } }, audit);
  assert.equal(r.disabled, true);
  assert.deepEqual(await skinLooksGet(f.ctx, alice, { character: 'c1xx' }), { default: null, rules: {} });
  assert.equal((await skinLooksSet(f.ctx, alice, { character: 'c1xx', default: A, rules: {} })).error, 'skin-disabled');
  f.sql.close();
});

test('guests are refused', async () => {
  const f = fixture();
  const guest = { id: 'g', handle: null };
  assert.equal((await skinLooksGet(f.ctx, guest, { character: 'c1xx' })).error, 'skin-need-account');
  assert.equal((await skinLooksSet(f.ctx, guest, { character: 'c1xx', default: null, rules: {} })).error, 'skin-need-account');
  f.sql.close();
});
