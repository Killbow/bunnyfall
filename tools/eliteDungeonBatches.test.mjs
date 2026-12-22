// Run: node --test tools/eliteDungeonBatches.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { eliteDungeonsRead, eliteDungeonSummon, eliteDungeonClear } from '../server-account/src/eliteDungeons.js';
import {
  ED_BATCH_MIN, ED_BATCH_MAX, ED_BATCH_S, ED_BATCHES_PER_DAY, ED_ACTIVE_MAX, ED_FIGHT_MIN_S, ED_REWARD_TOKENS, ED_TOKEN_CLAIM_S, edBatchOf, edBatchSize, edBatchSlot0, edKeyOf,
} from '../src/net/eliteDungeonLaw.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../server-account/migrations/0216_elite_dungeons.sql', import.meta.url), 'utf8').replace(/--[^\n\r]*/g, ''));
  sql.exec("CREATE TABLE players (id TEXT PRIMARY KEY, handle TEXT, guest_name TEXT, nyx_found INTEGER NOT NULL DEFAULT 0); INSERT INTO players (id, handle) VALUES ('p1', 'Tester'), ('p2', 'Second'), ('p3', 'Late'); CREATE TABLE guilds (id TEXT PRIMARY KEY, treasury INTEGER NOT NULL DEFAULT 0)");
  for (const m of ['0025_marks.sql', '0208_event_pay.sql']) sql.exec(readFileSync(new URL(`../server-account/migrations/${m}`, import.meta.url), 'utf8'));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  return { sql, db: { prepare, batch: async (stmts) => { const out = []; for (const st of stmts) out.push(await st.run()); return out; } } };
}
const T0 = Math.floor(1_800_000_000 / 86400) * 86400;
const read = (f, nowS) => eliteDungeonsRead({ db: f.db, nowS });

test('the batch of a moment: six-hour windows, four a day, sizes one to two that vary', () => {
  assert.equal(ED_BATCHES_PER_DAY, 4);
  const a = edBatchOf(T0 + 10), b = edBatchOf(T0 + ED_BATCH_S - 1), c = edBatchOf(T0 + ED_BATCH_S);
  assert.equal(a.batch, b.batch, 'one window, one batch'); assert.equal(c.batch, a.batch + 1); assert.equal(a.inDay, 0); assert.equal(c.inDay, 1);
  assert.equal(edBatchOf(T0 + 86400 - 1).inDay, ED_BATCHES_PER_DAY - 1); assert.equal(edBatchOf(T0 + 86400).inDay, 0, 'a new day starts a new count');
  const sizes = new Set();
  for (let batch = 1000; batch < 1400; batch++) { const n = edBatchSize(batch, 12345); assert.ok(n >= ED_BATCH_MIN && n <= ED_BATCH_MAX); sizes.add(n); }
  assert.deepEqual([...sizes].sort(), [1, 2], 'both sizes come up');
  assert.ok(edBatchSlot0(ED_BATCHES_PER_DAY - 1) + ED_BATCH_MAX <= 60, 'slots stay under sixty, a key stays day:slot');
});

test('each window raises its own one or two, once, never on a dungeon already standing', async () => {
  const f = fixture();
  const first = await read(f, T0 + 100);
  assert.ok(first.list.length >= ED_BATCH_MIN && first.list.length <= ED_BATCH_MAX, `the first batch: ${first.list.length}`);
  assert.deepEqual((await read(f, T0 + 5000)).list.map((e) => e.key), first.list.map((e) => e.key), 'a second read in the window adds none');
  let total = first.list.length;
  for (let w = 1; w < 6; w++) {
    const got = await read(f, T0 + w * ED_BATCH_S + 7);
    const added = got.list.length - total;
    assert.ok(added >= ED_BATCH_MIN && added <= ED_BATCH_MAX, `window ${w} raised ${added}`);
    total = got.list.length;
  }
  const rows = f.sql.prepare('SELECT * FROM elite_dungeons').all();
  assert.equal(new Set(rows.map((r) => r.site)).size, rows.length, 'no site is picked twice');
  for (const r of rows) { const k = edKeyOf(r.key); assert.ok(k, r.key); assert.equal(Number(r.slot), k.slot); }
  const w3 = rows.filter((r) => Number(r.slot) >= edBatchSlot0(3) && Number(r.slot) < edBatchSlot0(3) + ED_BATCH_MAX);
  assert.ok(w3.length >= ED_BATCH_MIN && w3.length <= ED_BATCH_MAX, 'window 3 keeps its own slots');
  f.sql.close();
});

test('they stay until cleansed; at the cap nothing rises; a cleansing lets an empty batch rise in its window', async () => {
  const f = fixture();
  let w = 0, n = 0;
  for (; w < 40 && n < ED_ACTIVE_MAX; w++) { n = (await read(f, T0 + w * ED_BATCH_S + 3)).list.length; assert.ok(n <= ED_ACTIVE_MAX, `never past the cap: ${n}`); }
  assert.ok(n >= ED_ACTIVE_MAX - ED_BATCH_MAX + 1, `the map fills: ${n}`);
  for (; w < 60; w++) { const got = await read(f, T0 + w * ED_BATCH_S + 3); n = got.list.length; if (n === ED_ACTIVE_MAX) break; }
  assert.equal(n, ED_ACTIVE_MAX); w++;
  const full = await read(f, T0 + w * ED_BATCH_S + 3);
  assert.equal(full.list.length, ED_ACTIVE_MAX, 'a full map raises nothing');
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM elite_dungeons').get().n, ED_ACTIVE_MAX);
  const key = full.list[0].key, now = T0 + w * ED_BATCH_S + 10;
  assert.ok((await eliteDungeonSummon({ db: f.db, nowS: now }, { id: 'p1' }, { key })).summon);
  const cleared = await eliteDungeonClear({ db: f.db, nowS: now + ED_FIGHT_MIN_S + 1 }, { id: 'p1', handle: 'Tester' }, { key }, { MARKS_OPEN: 'on' });
  assert.ok(cleared.cleansed && cleared.argents === 5, 'the cleanser is paid five Imperial Argents');
  assert.equal(f.sql.prepare("SELECT balance FROM marks WHERE account = 'p1'").get().balance, 5);
  assert.equal(cleared.tokens, ED_REWARD_TOKENS, 'and the fighter\'s Dusk Tokens');
  assert.equal(f.sql.prepare('SELECT nyx_found FROM players WHERE id = ?').get('p1').nyx_found, ED_REWARD_TOKENS, 'the tokens are on the ledger too');
  const after = await read(f, now + ED_FIGHT_MIN_S + 2);
  assert.ok(after.list.length > ED_ACTIVE_MAX - 1 && after.list.length <= ED_ACTIVE_MAX, `the freed place is filled in the same window: ${after.list.length}`);
  assert.ok(!after.list.some((e) => e.key === key), 'a cleansed one is gone');
  assert.equal((await read(f, now + ED_FIGHT_MIN_S + 3)).list.length, after.list.length, 'and no more than that in the window');
  const standing = new Set(after.list.map((e) => e.key));
  for (const e of full.list) if (e.key !== key) assert.ok(standing.has(e.key), `${e.key} still stands`);
  f.sql.close();
});

test('small halls open the rift using only defenders from the layout', async () => {
  const { createEliteDungeonFight } = await import('../src/systems/eliteDungeons/edFight.js');
  const loc = { eliteDungeon: { key: '1:1' } };
  const foes = Array.from({ length: 12 }, (_, i) => ({ entity: { edFoe: true }, dead: i < 2 }));
  let count, portals = 0;
  const fight = createEliteDungeonFight({
    loc: () => loc, foes: () => foes, layoutCount: () => count, say() {}, feet: () => null,
    portal() { portals++; return true; },
  });
  fight.frame();
  assert.equal(portals, 0);
  count = 5;
  fight.frame();
  assert.equal(portals, 0);
  foes[2].dead = true;
  fight.frame();
  assert.equal(portals, 1);
});

test('reset retires standing keys and preserves completed runs and rewards', async () => {
  const f = fixture();
  const { list } = await read(f, T0);
  const key = list[0].key;
  await eliteDungeonSummon({ db: f.db, nowS: T0 }, { id: 'p1' }, { key });
  await eliteDungeonClear({ db: f.db, nowS: T0 + 100 }, { id: 'p1', handle: 'Tester' }, { key }, { MARKS_OPEN: 'on' });
  f.sql.exec(readFileSync(new URL('../server-account/migrations/0227_reset_active_crystal_dungeons.sql', import.meta.url), 'utf8'));
  const after = await read(f, T0 + 200);
  assert.equal(after.list.length, 0);
  assert.deepEqual(after.cleansed.map(e => e.key), [key]);
  assert.equal(f.sql.prepare("SELECT balance FROM marks WHERE account = 'p1'").get().balance, 5);
  assert.ok((await read(f, T0 + ED_BATCH_S)).list.length >= ED_BATCH_MIN);
  f.sql.close();
});

test('a replicated Sifrit death can finish after missing presence and leaving the court', async (t) => {
  const { createEliteDungeonFight } = await import('../src/systems/eliteDungeons/edFight.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let loc = { eliteDungeon: { key: '1:2' }, sifritArena: true };
  let present = false;
  const dropped = [];
  const io = { base: 'https://test.invalid', fetch: async (url) => {
    if (url.endsWith('/summon')) {
      present = true;
      return Response.json({ summon: true });
    }
    return present ? Response.json({ cleansed: true, argents: 5 }) : Response.json({ error: 'ed-not-present' }, { status: 409 });
  } };
  const fight = createEliteDungeonFight({
    loc: () => loc, io: () => io, book: () => ({ drop: (key) => dropped.push(key) }),
    foes: () => [{ dead: true, entity: { edSifrit: true } }], layoutCount: () => 0,
    feet: () => null, say() {},
  });
  fight.frame();
  loc = null;
  fight.frame();
  await new Promise(setImmediate);
  assert.equal(present, true);
  t.mock.timers.tick(15000);
  await new Promise(setImmediate);
  assert.deepEqual(dropped, ['1:2']);
});

test('every fighter with a presence is paid the tokens once; the Argents stay the cleanser\'s', async () => {
  const f = fixture();
  const { list } = await read(f, T0);
  const key = list[0].key;
  const nyx = (id) => f.sql.prepare('SELECT nyx_found FROM players WHERE id = ?').get(id).nyx_found;
  await eliteDungeonSummon({ db: f.db, nowS: T0 }, { id: 'p1' }, { key });
  await eliteDungeonSummon({ db: f.db, nowS: T0 + 5 }, { id: 'p2' }, { key });
  const won = T0 + ED_FIGHT_MIN_S + 30;
  const first = await eliteDungeonClear({ db: f.db, nowS: won }, { id: 'p1', handle: 'Tester' }, { key }, { MARKS_OPEN: 'on' });
  assert.equal(first.argents, 5); assert.equal(first.tokens, ED_REWARD_TOKENS);
  const second = await eliteDungeonClear({ db: f.db, nowS: won + 2 }, { id: 'p2', handle: 'Second' }, { key }, { MARKS_OPEN: 'on' });
  assert.ok(second.cleansed && second.repeat); assert.equal(second.argents, 0, 'one cleanser, one Argent purse'); assert.equal(second.tokens, ED_REWARD_TOKENS, 'the second fighter is paid too');
  const again = await eliteDungeonClear({ db: f.db, nowS: won + 4 }, { id: 'p2', handle: 'Second' }, { key }, { MARKS_OPEN: 'on' });
  assert.equal(again.tokens, 0, 'a replay pays nothing');
  assert.equal(nyx('p1'), ED_REWARD_TOKENS); assert.equal(nyx('p2'), ED_REWARD_TOKENS);
  const stranger = await eliteDungeonClear({ db: f.db, nowS: won + 6 }, { id: 'p3', handle: 'Late' }, { key }, { MARKS_OPEN: 'on' });
  assert.equal(stranger.tokens, 0, 'no presence, no tokens'); assert.equal(nyx('p3'), 0);
  // A presence recorded after the cleanse (a summon refused as cleansed records none) and a claim past the window.
  await f.db.prepare('INSERT INTO elite_dungeon_presence (key, account, at) VALUES (?, ?, ?)').bind(key, 'p3', T0 - 7200).run();
  assert.equal((await eliteDungeonClear({ db: f.db, nowS: won + 8 }, { id: 'p3' }, { key })).tokens, 0, 'a presence from long before her fight pays nothing');
  await f.db.prepare('UPDATE elite_dungeon_presence SET at = ? WHERE key = ? AND account = ?').bind(won - 10, key, 'p3').run();
  assert.equal((await eliteDungeonClear({ db: f.db, nowS: won + ED_TOKEN_CLAIM_S + 1 }, { id: 'p3' }, { key })).tokens, 0, 'a claim past the window pays nothing');
  f.sql.close();
});

test('a dungeon retired by a reset pays no tokens', async () => {
  const f = fixture();
  const { list } = await read(f, T0);
  const key = list[0].key;
  await eliteDungeonSummon({ db: f.db, nowS: T0 }, { id: 'p1' }, { key });
  f.sql.exec(readFileSync(new URL('../server-account/migrations/0227_reset_active_crystal_dungeons.sql', import.meta.url), 'utf8'));
  await eliteDungeonSummon({ db: f.db, nowS: T0 + 1 }, { id: 'p1' }, { key });
  assert.equal((await eliteDungeonClear({ db: f.db, nowS: T0 + 100 }, { id: 'p1' }, { key })).tokens ?? 0, 0);
  f.sql.close();
});

test('the client puts the tokens in the pack, in her court or after leaving it', async (t) => {
  const { createEliteDungeonFight } = await import('../src/systems/eliteDungeons/edFight.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const run = async (leaveFirst) => {
    let loc = { eliteDungeon: { key: '1:3' }, sifritArena: true };
    const given = [], said = [];
    let answer = null;
    const io = { base: 'https://test.invalid', fetch: async () => (answer ? Response.json(answer) : Response.json({ error: 'ed-too-soon' }, { status: 409 })) };
    const fight = createEliteDungeonFight({
      loc: () => loc, io: () => io, book: () => ({ drop() {} }), foes: () => [{ dead: true, entity: { edSifrit: true } }], layoutCount: () => 0,
      feet: () => null, say: (x) => said.push(x), giveTokens: (n) => given.push(n), store: { get: () => null, set() {}, remove() {}, keys: () => [] },
    });
    fight.frame();
    await new Promise(setImmediate);
    if (leaveFirst) { loc = null; fight.frame(); }
    answer = { cleansed: true, argents: 0, tokens: 30, repeat: true };
    t.mock.timers.tick(15000);
    await new Promise(setImmediate); await new Promise(setImmediate);
    return { given, said };
  };
  const stayed = await run(false);
  assert.deepEqual(stayed.given, [30]);
  assert.ok(stayed.said.some((x) => /\+30 Dusk Tokens/.test(x)), stayed.said.join(' | '));
  const left = await run(true);
  assert.deepEqual(left.given, [30], 'the tokens land after the court is left');
});

test('a small dungeon, two interior blocks or fewer, is no site; the generated list holds none', async () => {
  const { edSiteOk, ED_SITE_MIN_INTERIOR } = await import('../src/net/eliteDungeonLaw.js');
  const site = { regionIndex: 1, wildRegion: 99, locationType: 4, dungeonType: 0, blocks: 12, interior: ED_SITE_MIN_INTERIOR, mainStory: false, size: 'full' };
  assert.equal(edSiteOk(site), true);
  assert.equal(edSiteOk({ ...site, interior: ED_SITE_MIN_INTERIOR - 1 }), false);
  assert.equal(edSiteOk({ ...site, interior: undefined }), false, 'a caller that counts no interior blocks finds no site');
  const { edSites } = await import('../server-account/src/eliteDungeons.js');
  assert.ok(edSites().length > 1400, `${edSites().length} sites`);
  const mig = readFileSync(new URL('../server-account/migrations/0261_elite_dungeons_small_sites.sql', import.meta.url), 'utf8');
  const small = new Set([...mig.matchAll(/\((\d+)\)/g)].map((m) => Number(m[1])));
  assert.ok(small.size > 900, `${small.size} retired places`);
  assert.ok(!edSites().some((s) => small.has(s.region * 65536 + s.location)), 'no listed site is one the migration retires');
});

test('a dungeon built small online is no site; the generated list holds none, and Andynak Laboratory is gone', async () => {
  const { edSiteOk, ED_SITE_MIN_INTERIOR } = await import('../src/net/eliteDungeonLaw.js');
  const site = { regionIndex: 1, wildRegion: 99, locationType: 4, dungeonType: 0, blocks: 12, interior: ED_SITE_MIN_INTERIOR, mainStory: false };
  assert.equal(edSiteOk({ ...site, size: 'full' }), true);
  assert.equal(edSiteOk({ ...site, size: 'medium' }), true);
  assert.equal(edSiteOk({ ...site, size: 'small' }), false);
  assert.equal(edSiteOk(site), false, 'a caller that gives no size finds no site');
  const { edSites } = await import('../server-account/src/eliteDungeons.js');
  const mig = readFileSync(new URL('../server-account/migrations/0274_elite_dungeons_small_online.sql', import.meta.url), 'utf8');
  const small = new Set([...mig.matchAll(/\((\d+)\)/g)].map((m) => Number(m[1])));
  assert.ok(small.size > 400, `${small.size} retired places`);
  assert.ok(small.has(17 * 65536 + 889), 'Andynak Laboratory (17:889) is retired');
  assert.ok(!edSites().some((s) => small.has(s.region * 65536 + s.location)), 'no listed site is one the migration retires');
});

test('an open row taken under an older site list still keeps its place from being picked again', async () => {
  const { edTakenSites } = await import('../server-account/src/eliteDungeons.js');
  const sites = [{ region: 1, location: 5 }, { region: 2, location: 7 }, { region: 3, location: 9 }];
  // Stored indices from an older list: 0 and 2 no longer point at these places.
  const open = [{ site: 0, region: 3, location: 9 }, { site: 2, region: 9, location: 9 }];
  assert.deepEqual([...edTakenSites(sites, open)], [2]);
});

test('with the game data, every listed site is built medium or full online', { skip: !process.env.ARENA2_PATH && 'needs ARENA2_PATH' }, async () => {
  const { MapsFile } = await import('../src/formats/mapsFile.js');
  const { onlineDungeonSize } = await import('../src/world/smallerDungeons.js');
  const { edSites } = await import('../server-account/src/eliteDungeons.js');
  const A = process.env.ARENA2_PATH;
  const m = new MapsFile();
  m.load(readFileSync(`${A}/MAPS.BSA`), readFileSync(`${A}/CLIMATE.PAK`), readFileSync(`${A}/POLITIC.PAK`));
  const small = edSites().filter((s) => onlineDungeonSize(m.getLocation(s.region, s.location)) === 'small');
  assert.deepEqual(small.map((s) => s.name), []);
});
