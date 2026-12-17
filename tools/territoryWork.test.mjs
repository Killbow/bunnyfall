import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { creditWork, territoriesRead } from '../server-account/src/territory.js';
import { farmChore } from '../server-account/src/farms.js';
import {
  WORK_TERRITORY_XP, WORK_TERRITORY_DAY_MAX, WORK_TERRITORY_KEEP_DAYS, TERRITORY_WEEK_WEIGHTS, TERRITORY_R_MIN,
  territoryStrength, territoryRadius, territoryFill,
} from '../src/net/territoryLaw.js';
import { BLIGHT_HOLD_MIN } from '../src/net/blightLaw.js';
import { seatWeekOf } from '../src/net/townSeatLaw.js';

const ENV = { PROFESSIONS_OPEN: 'on' };
const T0 = 1_800_000_000;
const ana = { id: 'acct-ana', handle: 'Ana' }, bo = { id: 'acct-bo', handle: 'Bo' }, cy = { id: 'acct-cy', handle: 'Cy' };

function world() {
  const { db, sqlite } = d1Sqlite();
  for (const p of [ana, bo, cy]) sqlite.prepare('INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES (?1, ?2, ?2, 1, 1)').run(p.id, p.handle);
  sqlite.exec(`INSERT INTO guilds (id, name, name_key, tag, ranks, founded_at) VALUES ('g1', 'Gatherers', 'gatherers', 'GTH', '[]', 1);
    INSERT INTO guild_members (guild_id, player, char_id, rank, name, joined_at) VALUES ('g1', 'acct-ana', 'charA', 0, 'Ana', 1), ('g1', 'acct-bo', 'charB', 2, 'Bo', 1);`);
  const xp = (region, week = seatWeekOf(T0 * 1000)) => Number(sqlite.prepare('SELECT COALESCE(SUM(xp), 0) AS n FROM company_territory WHERE guild_id = ? AND region = ? AND week = ?').get('g1', region, week).n);
  return { db, sqlite, xp };
}

test('work banks toward the member\'s Company in the region given, up to the daily cap', async () => {
  const w = world();
  const ctx = { db: w.db, nowS: T0 };
  assert.deepEqual(await creditWork(ctx, ana, { character: 'charA', kind: 'harvest', region: 17 }), { credited: WORK_TERRITORY_XP.harvest });
  assert.equal(w.xp(17), WORK_TERRITORY_XP.harvest);
  let total = WORK_TERRITORY_XP.harvest;
  // 40 + 9 crafts of 60 is 580; the tenth craft banks only the 20 left, and nothing after.
  const got = [];
  for (let i = 0; i < 12; i++) got.push((await creditWork(ctx, ana, { character: 'charA', kind: 'craft', region: 17 })).credited);
  assert.deepEqual(got, [60, 60, 60, 60, 60, 60, 60, 60, 60, 20, 0, 0]);
  total += got.reduce((a, b) => a + b, 0);
  assert.equal(total, WORK_TERRITORY_DAY_MAX, 'the last act banks only what is left');
  assert.equal(w.xp(17), WORK_TERRITORY_DAY_MAX);
  assert.deepEqual(await creditWork(ctx, ana, { character: 'charA', kind: 'craft', region: 17 }), { credited: 0 });
  // A second member still earns; the next UTC day the first earns again.
  assert.equal((await creditWork(ctx, bo, { character: 'charB', kind: 'craft', region: 17 })).credited, WORK_TERRITORY_XP.craft);
  assert.equal((await creditWork({ db: w.db, nowS: T0 + 86_400 }, ana, { character: 'charA', kind: 'harvest', region: 17 })).credited, WORK_TERRITORY_XP.harvest);
  const read = await territoriesRead({ db: w.db, nowS: T0 }, ana);
  assert.deepEqual(read.work, { today: WORK_TERRITORY_DAY_MAX, max: WORK_TERRITORY_DAY_MAX });
  assert.equal((await territoriesRead({ db: w.db, nowS: T0 })).work, undefined, 'no player, no work line');
});

test('no Company, a bad kind or a bad region credit nothing; old rows are swept', async () => {
  const w = world();
  const ctx = { db: w.db, nowS: T0 };
  assert.equal((await creditWork(ctx, cy, { character: 'charC', kind: 'harvest', region: 17 })).credited, 0);
  assert.equal((await creditWork(ctx, ana, { character: 'charX', kind: 'harvest', region: 17 })).credited, 0, 'another character of the account, not a member');
  assert.equal((await creditWork(ctx, ana, { character: 'charA', kind: 'kill', region: 17 })).credited, 0);
  assert.equal((await creditWork(ctx, ana, { character: 'charA', kind: 'toString', region: 17 })).credited, 0);
  assert.equal((await creditWork(ctx, ana, { character: 'charA', kind: 'harvest', region: 99 })).credited, 0);
  assert.equal(Number(w.sqlite.prepare('SELECT COUNT(*) AS n FROM company_territory').get().n), 0);
  await creditWork(ctx, ana, { character: 'charA', kind: 'harvest', region: 17 });
  await creditWork({ db: w.db, nowS: T0 + (WORK_TERRITORY_KEEP_DAYS + 1) * 86_400 }, ana, { character: 'charA', kind: 'harvest', region: 17 });
  assert.equal(Number(w.sqlite.prepare('SELECT COUNT(*) AS n FROM company_territory_work').get().n), 1);
});

test('a gathering-only Company holds land, and one member cannot carry it alone', () => {
  // Weeks of capped work, every day, at steady state over the weighted weeks.
  const week = WORK_TERRITORY_DAY_MAX * 7;
  const strength = (members) => territoryStrength(TERRITORY_WEEK_WEIGHTS.map(() => week * members));
  assert.ok(territoryFill(strength(3)) >= BLIGHT_HOLD_MIN, 'three gatherers hold the blight back');
  assert.ok(territoryRadius(strength(3)) > TERRITORY_R_MIN + 5);
  // One member's ceiling is fixed by the cap; each member more grows the land.
  assert.ok(territoryRadius(strength(1)) < territoryRadius(strength(2)));
  assert.ok(territoryRadius(strength(2)) < territoryRadius(strength(5)));
  assert.ok(territoryRadius(strength(1)) < (TERRITORY_R_MIN + territoryRadius(strength(5))) / 2);
});

test('a felling on confirmed ground credits its region once; its repeat does not', async () => {
  const { harvestNode } = await import('../server-account/src/profHarvest.js');
  const { tree, nodeKey } = await import('../src/net/nodeLaw.js');
  const { CLIMATES } = await import('../src/formats/mapsTables.js');
  const day = Math.floor(T0 / 86400);
  let found = null;
  for (const climate of Object.values(CLIMATES)) for (let x = 100; x < 140 && !found; x++) for (let slot = 0; slot < 4 && !found; slot++) {
    const t = tree({ x, y: 200, day, slot, climate });
    if (t && t.tier === 1) found = { x, slot, climate };
  }
  assert.ok(found);
  const w = world();
  let n = 0;
  const ctx = { db: w.db, nowS: T0, rand: () => ((n++ * 0.37) % 1) };
  const fell = (rid) => harvestNode(ctx, ana, ENV, {
    character: 'charA', node: nodeKey({ kind: 'tree', x: found.x, y: 200, day, slot: found.slot }), kind: 'logs', climate: found.climate, region: 23, act: { cuts: 1 }, at: T0, rid,
  });
  const r = await fell('rid-fell-00000001');
  assert.equal(r.error, undefined, JSON.stringify(r));
  assert.equal(w.xp(23), WORK_TERRITORY_XP.harvest);
  const again = await fell('rid-fell-00000001');
  assert.ok(again.repeat, JSON.stringify(again));
  assert.equal(w.xp(23), WORK_TERRITORY_XP.harvest);
});

test('a farm chore credits the farm\'s region; a cooked dish credits the hall\'s', async () => {
  const w = world();
  w.sqlite.exec(`INSERT INTO company_farms (map_id, guild_id, name, crop, climate, region, day, bought_at) VALUES (4242, 'g1', 'Field', 'food', 231, 31, 1, 1);`);
  const ctx = { db: w.db, nowS: T0, rand: (b) => crypto.getRandomValues(b) };
  const c = await farmChore(ctx, bo, { character: 'charB', mapId: 4242 });
  assert.deepEqual(c, { ok: true });
  assert.equal(w.xp(31), WORK_TERRITORY_XP.chore);
  assert.equal((await farmChore(ctx, bo, { character: 'charB', mapId: 4242 })).error, 'farm-chore-done');
  assert.equal(w.xp(31), WORK_TERRITORY_XP.chore);

  const { craftAtAnvil } = await import('../server-account/src/profCraft.js');
  // A craft mints a signed record, so the service needs its signing key.
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  const cookEnv = { ...ENV, IDENTITY_PRIVATE_KEY: pkcs8 };
  const cctx = { ...ctx, subtle: crypto.subtle };
  const cook = (rid) => craftAtAnvil(cctx, ana, cookEnv, { character: 'charA', recipe: 'stew:north', clean: false, rid });
  for (const [k, q] of [['food:meat', 4], ['food:mushroom', 2], ['p1:13', 2]]) {
    w.sqlite.prepare("INSERT INTO prof_stores (player, char_id, material, origin, qty) VALUES ('acct-ana', 'charA', ?1, 'own', ?2)").run(k, q);
  }
  assert.equal((await cook('rid-cook-00000001')).error, undefined);
  assert.equal(Number(w.sqlite.prepare('SELECT COALESCE(SUM(xp), 0) AS n FROM company_territory').get().n), WORK_TERRITORY_XP.chore, 'no hall, no craft credit');
  w.sqlite.exec("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, price, bought_at, guild_id) VALUES (777, 'b1', 'acct-ana', 'charA', 'Ana', 12, 1, 1, 'g1')");
  const made = await cook('rid-cook-00000002');
  assert.equal(made.error, undefined, JSON.stringify(made));
  assert.equal(w.xp(12), WORK_TERRITORY_XP.craft);
  assert.ok((await cook('rid-cook-00000002')).repeat);
  assert.equal(w.xp(12), WORK_TERRITORY_XP.craft);
});

test('the client keeps the work line the service sends, and none when it sends none', async () => {
  const { createCompanyTerritory } = await import('../src/guilds/companyTerritory.js');
  let answer = { ok: true, week: 1, territories: [], charters: [], work: { today: 120, max: WORK_TERRITORY_DAY_MAX } };
  const io = { fetch: async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => answer }), secret: 's' };
  const T = createCompanyTerritory({ io: () => io, townOf: () => null, myGuildId: () => 'g1', here: () => null });
  await T.refresh(true);
  assert.deepEqual(T.work(), { today: 120, max: WORK_TERRITORY_DAY_MAX });
  answer = { ok: true, week: 1, territories: [], charters: [] };
  await T.refresh(true);
  assert.equal(T.work(), null);
});
