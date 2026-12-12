import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { CALLINGS, CALLING_TAGS, callingOfTag, tagLocked, farmsOpenToAll } from '../src/net/callingLaw.js';
import { farmChore } from '../server-account/src/farms.js';
import { renameGuild } from '../server-account/src/guilds.js';
import { createFarmDoor } from '../src/guilds/farmDoor.js';

test('each of the six Companies has one calling, found by its tag', () => {
  assert.deepEqual([...CALLING_TAGS].sort(), ['FRAT', 'HOS', 'ORC', 'STAR', 'TACC', 'TWC']);
  assert.equal(new Set(CALLINGS.map((c) => c.key)).size, CALLINGS.length);
  assert.equal(callingOfTag('HOS')?.key, 'open-web');
  assert.equal(callingOfTag('hos'), null);
  assert.equal(callingOfTag('ZZZ'), null);
  assert.equal(tagLocked('TACC'), true);
  assert.equal(tagLocked('ZZZ'), false);
  assert.equal(farmsOpenToAll('HOS'), true);
  assert.equal(farmsOpenToAll('TACC'), false);
});

function fixture(tag) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guild_members (player TEXT, char_id TEXT, guild_id TEXT, rank INTEGER, name TEXT, joined_at INTEGER);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, tag TEXT);
    CREATE TABLE company_farms (map_id INTEGER PRIMARY KEY, guild_id TEXT, name TEXT, crop TEXT, region INTEGER);
    CREATE TABLE company_farm_chores (map_id INTEGER, day INTEGER, account TEXT, name TEXT, PRIMARY KEY(map_id, day, account));
    INSERT INTO guild_members VALUES ('owner', 'char0', 'g1', 0, 'Owner', 1);
    INSERT INTO guilds VALUES ('g1', '${tag}');
    INSERT INTO company_farms VALUES (42, 'g1', 'Web farm', 'food', 17);`);
  const prepare = (text, args = []) => ({ bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  return { sql, ctx: { db: { prepare }, nowS: 86_400 * 10 } };
}

test('an open-web Company takes the daily chore from a signed-in stranger, once a day', async () => {
  const f = fixture('HOS');
  const stranger = { id: 'stranger', handle: 'Stranger' };
  assert.deepEqual(await farmChore(f.ctx, stranger, { character: 'charS', mapId: 42 }), { ok: true });
  assert.equal((await farmChore(f.ctx, stranger, { character: 'charS', mapId: 42 })).error, 'farm-chore-done');
  assert.equal(f.sql.prepare('SELECT name FROM company_farm_chores WHERE account = ?').get('stranger').name, 'Stranger');
  // A guest account, an unknown farm and a missing character are refused as before.
  assert.ok((await farmChore(f.ctx, { id: 'guest' }, { character: 'charG', mapId: 42 })).error);
  assert.ok((await farmChore(f.ctx, stranger, { character: 'charS', mapId: 99 })).error);
  assert.ok((await farmChore(f.ctx, { id: 'other', handle: 'Other' }, { mapId: 42 })).error);
  f.sql.close();
});

test('any other Company keeps its farms to its members', async () => {
  const f = fixture('ABC');
  assert.ok((await farmChore(f.ctx, { id: 'stranger', handle: 'Stranger' }, { character: 'charS', mapId: 42 })).error);
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM company_farm_chores').get().n, 0);
  f.sql.close();
});

test('a Company with a calling cannot change its tag', async () => {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guild_members (player TEXT, char_id TEXT, guild_id TEXT, rank INTEGER, name TEXT, joined_at INTEGER, vault_level INTEGER, vault_limit INTEGER, vault_day INTEGER, vault_taken INTEGER);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, name TEXT, tag TEXT, renamed_at INTEGER, realm_gold INTEGER, treasury INTEGER);
    CREATE TABLE players (id TEXT PRIMARY KEY);
    INSERT INTO players VALUES ('cap');
    INSERT INTO guild_members VALUES ('cap', 'char0', 'g1', 0, 'Cap', 1, NULL, NULL, NULL, NULL);
    INSERT INTO guilds VALUES ('g1', 'House of Spiders', 'HOS', NULL, 10000000, 10000000);`);
  const prepare = (text, args = []) => ({ bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const r = await renameGuild({ db: { prepare }, nowS: 1_000_000 }, { id: 'cap', handle: 'Cap' }, { character: 'char0', tag: 'SPDR' });
  assert.equal(r.error, 'guild-tag-calling');
  assert.equal(sql.prepare('SELECT tag FROM guilds').get().tag, 'HOS');
  sql.close();
});

test('the farmhouse door offers an open farm\'s plain chore to a visitor, never Farming Mode', async () => {
  const said = [];
  let begun = 0, chores = 0;
  const visit = { mapId: 42, name: 'Web farm', open: true, visitor: true };
  const F = { mineHere: () => null, marketHere: () => null, openHere: () => visit, chore: async () => { chores++; return { ok: true }; }, sig: () => '', hereKey: () => '' };
  const door = createFarmDoor({ farms: () => F, say: (s) => said.push(s), show: () => {}, begin: () => { begun++; } });
  const rows = door.rows({ townMapId: 42 }, null, 'walk');
  assert.ok(rows.some((r) => r.id === door.verb && /chore/i.test(r.label)));
  assert.equal(door.press({ townMapId: 42 }, door.verb, { asked: false, listed: false, mode: 'walk', onward: async () => {} }), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(begun, 0);
  assert.equal(chores, 1);
  assert.ok(said.some((s) => /Web farm/.test(s)));
});

test('a calling door stands only in its own Company\'s hall, once, free', async () => {
  const { callingDecorAllowed } = await import('../server-account/src/callings.js');
  const { CALLING_PIECES, callingPieceOf } = await import('../src/net/callingLaw.js');
  const door = CALLING_PIECES.find((c) => c.tag === 'HOS');
  assert.equal(callingPieceOf({ model: door.model })?.id, 'open-web-door');
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guilds (id TEXT PRIMARY KEY, tag TEXT);
    CREATE TABLE homes (map_id INTEGER, building_key INTEGER, guild_id TEXT);
    CREATE TABLE home_decor (map_id INTEGER, building_key INTEGER, id TEXT, model INTEGER, flat_archive INTEGER, flat_record INTEGER);
    INSERT INTO guilds VALUES ('g1', 'HOS'), ('g2', 'ABC');
    INSERT INTO homes VALUES (7, 1, 'g1'), (7, 2, 'g2'), (7, 3, NULL);`);
  const prepare = (text, args = []) => ({ bind: (...a) => prepare(text, a), first: async () => sql.prepare(text).get(...args) ?? null });
  const db = { prepare };
  const piece = { model: door.model, paid: 0 };
  assert.equal(await callingDecorAllowed(db, piece, { mapId: 7, buildingKey: 1 }), true);
  assert.equal(await callingDecorAllowed(db, piece, { mapId: 7, buildingKey: 2 }), false, 'another Company\'s hall');
  assert.equal(await callingDecorAllowed(db, piece, { mapId: 7, buildingKey: 3 }), false, 'a home');
  assert.equal(await callingDecorAllowed(db, { ...piece, paid: 10 }, { mapId: 7, buildingKey: 1 }), false, 'paid');
  assert.equal(await callingDecorAllowed(db, piece, { mapId: 7, buildingKey: 1, yard: true }), false, 'a yard');
  sql.exec(`INSERT INTO home_decor VALUES (7, 1, 'p1', ${door.model}, NULL, NULL)`);
  assert.equal(await callingDecorAllowed(db, piece, { mapId: 7, buildingKey: 1 }), false, 'one per hall');
  assert.equal(await callingDecorAllowed(db, { model: 100 }, { mapId: 7, buildingKey: 2 }), true, 'any other piece passes');
  sql.close();
});

test('the Chronicle advances once per chapter and keeps only the facts a chapter may record', async () => {
  const { callingChapter } = await import('../server-account/src/callings.js');
  const { readFileSync } = await import('node:fs');
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guild_members (player TEXT, char_id TEXT, guild_id TEXT, rank INTEGER, name TEXT, joined_at INTEGER);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, tag TEXT);
    INSERT INTO guilds VALUES ('g1', 'HOS');
    INSERT INTO guild_members VALUES ('a', 'charA', 'g1', 0, 'Ana', 1), ('b', 'charB', 'g1', 2, 'Bo', 1);`);
  sql.exec(readFileSync(new URL('../server-account/migrations/0263_company_chronicles.sql', import.meta.url), 'utf8'));
  const prepare = (text, args = []) => ({ bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }) });
  const ctx = { db: { prepare }, nowS: 1000 };
  const ana = { id: 'a', handle: 'Ana' }, bo = { id: 'b', handle: 'Bo' };
  assert.equal((await callingChapter(ctx, ana, { character: 'charA', chapter: 2 })).error, 'calling-chapter');
  const first = await callingChapter(ctx, ana, { character: 'charA', chapter: 1, facts: { ledger: 'burned', gold: 'lots' } });
  assert.equal(first.first, true);
  assert.deepEqual(first.chronicle.facts, { ledger: 'burned' });
  const second = await callingChapter(ctx, bo, { character: 'charB', chapter: 1, facts: { ledger: 'kept' } });
  assert.equal(second.first, false);
  assert.deepEqual(second.chronicle.facts, { ledger: 'burned' }, 'the first finisher\'s choice stands');
  assert.equal(second.chronicle.log[0].name, 'Ana');
  sql.close();
});
