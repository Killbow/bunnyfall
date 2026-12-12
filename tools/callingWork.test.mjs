import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { callingAct, callingWorkView } from '../server-account/src/callingWork.js';
import {
  contractBoard, clientWalks, PRICES, WORD_GAIN, WORD_LOSS, voteWinner, XP_PER_SAMPLE, BREACH_AT, EYE_COST, PLEA_XP,
  pleaBoard, WORKS, DAY_S,
} from '../src/net/callingWorkLaw.js';
import { seatWeekOf } from '../src/net/townSeatLaw.js';

const T0 = 1_800_000_000;

function fixture(tag, { treasury = 10_000 } = {}) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guild_members (player TEXT, char_id TEXT, guild_id TEXT, rank INTEGER, name TEXT, joined_at INTEGER);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, tag TEXT, treasury INTEGER NOT NULL DEFAULT 0, realm_gold INTEGER NOT NULL DEFAULT 0,
      moved_by TEXT, moved_at INTEGER, moved_kind TEXT);
    CREATE TABLE company_territory (week INTEGER, guild_id TEXT, region INTEGER, xp INTEGER, PRIMARY KEY (week, guild_id, region));
    CREATE TABLE guild_prof_stores (guild_id TEXT, material TEXT, dep_player TEXT NOT NULL DEFAULT '', dep_char TEXT NOT NULL DEFAULT '',
      qty INTEGER NOT NULL CHECK (qty >= 0), moved_by TEXT, moved_at INTEGER, PRIMARY KEY (guild_id, material, dep_player, dep_char));
    CREATE TABLE realm_tx_guard (moved INTEGER NOT NULL, expected INTEGER NOT NULL, CHECK (moved = expected));
    INSERT INTO guild_members VALUES ('a', 'charA', 'g1', 0, 'Ana', 1), ('b', 'charB', 'g1', 2, 'Bo', 1);
    INSERT INTO guilds (id, tag, treasury) VALUES ('g1', '${tag}', ${treasury});`);
  sql.exec(readFileSync(new URL('../server-account/migrations/0264_company_calling_work.sql', import.meta.url), 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    _run: () => sql.prepare(text).run(...args),
  });
  const db = {
    prepare: stmt,
    async batch(list) {
      sql.exec('BEGIN');
      try { for (const s of list) s._run(); sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
  };
  const xp = (region, n, at = T0) => sql.exec(`INSERT INTO company_territory VALUES (${seatWeekOf(at * 1000)}, 'g1', ${region}, ${n})
    ON CONFLICT (week, guild_id, region) DO UPDATE SET xp = xp + excluded.xp`);
  const store = (material, qty) => sql.exec(`INSERT INTO guild_prof_stores (guild_id, material, qty, moved_by, moved_at) VALUES ('g1', '${material}', ${qty}, 'x', 0)
    ON CONFLICT (guild_id, material, dep_player, dep_char) DO UPDATE SET qty = qty + excluded.qty`);
  const gold = () => Number(sql.prepare("SELECT treasury FROM guilds WHERE id = 'g1'").get().treasury);
  const units = (prefix) => Number(sql.prepare(`SELECT COALESCE(SUM(qty), 0) AS n FROM guild_prof_stores WHERE material LIKE '${prefix}%'`).get().n);
  return { sql, db, xp, store, gold, units };
}
const ana = { id: 'a', handle: 'Ana' }, bo = { id: 'b', handle: 'Bo' };
const act = (f, player, character, body, nowS = T0) => callingAct({ db: f.db, nowS }, player, { character, ...body });

test('the same Company and day draw the same Ledger, three contracts, the third always provisions', () => {
  const a = contractBoard('g1', 100, 0), b = contractBoard('g1', 100, 0);
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.equal(a[2].kind, 'provisions');
  assert.ok(contractBoard('g1', 100, 60)[0].pay > a[0].pay, 'a higher Word pays more');
  assert.equal(clientWalks('g1', 100, 0, 'fair'), false, 'a fair price never loses the client');
});

test('a contract taken, worked and delivered pays the treasury and raises the Word; an unfinished one cuts it next day', async () => {
  const f = fixture('TACC');
  const board = (await callingWorkView(f.db, 'g1', 'TACC', T0)).board;
  const road = board.find((c) => c.kind !== 'provisions');
  assert.equal((await act(f, ana, 'charA', { act: 'take', slot: road.slot, price: 'fair' })).ok, true);
  assert.equal((await act(f, bo, 'charB', { act: 'take', slot: road.slot, price: 'fair' })).error, 'calling-taken');
  assert.equal((await act(f, ana, 'charA', { act: 'deliver', slot: road.slot })).error, 'calling-unfinished');
  f.xp(road.region, road.xp);
  const before = f.gold();
  const done = await act(f, ana, 'charA', { act: 'deliver', slot: road.slot });
  assert.equal(done.ok, true);
  assert.equal(f.gold() - before, road.pay);
  assert.equal(done.work.word, WORD_GAIN.fair);
  // Provisions come out of the Stores' food.
  const prov = board.find((c) => c.kind === 'provisions');
  await act(f, ana, 'charA', { act: 'take', slot: prov.slot, price: 'fair' });
  assert.equal((await act(f, ana, 'charA', { act: 'deliver', slot: prov.slot })).error, 'calling-stores');
  f.store('food:grain', prov.food + 5);
  assert.equal((await act(f, ana, 'charA', { act: 'deliver', slot: prov.slot })).ok, true);
  assert.equal(f.units('food:'), 5);
  // A third contract taken and left: the next day the Word falls.
  const left = board.find((c) => c.slot !== road.slot && c.slot !== prov.slot);
  const price = Object.keys(PRICES).find((p) => !clientWalks('g1', Math.floor(T0 / DAY_S), left.slot, /** @type {any} */ (p)));
  await act(f, ana, 'charA', { act: 'take', slot: left.slot, price });
  const next = await callingWorkView(f.db, 'g1', 'TACC', T0 + DAY_S);
  assert.equal(next.word, Math.max(0, WORD_GAIN.fair * 2 - WORD_LOSS));
  assert.ok(next.board.every((c) => c.state === 'open'));
  f.sql.close();
});

test('haze samples are banked from Wrothgarian Renown, studied a few a day, and too many crack the bell', async () => {
  const f = fixture('TWC');
  f.xp(16, 5000);   // before the lab: not counted
  await callingWorkView(f.db, 'g1', 'TWC', T0);
  assert.equal((await act(f, ana, 'charA', { act: 'bank' })).error, 'calling-nothing');
  f.xp(16, XP_PER_SAMPLE * 30 + 50);
  const banked = await act(f, ana, 'charA', { act: 'bank' });
  assert.equal(banked.work.jars, 30);
  const studied = await act(f, ana, 'charA', { act: 'study' });
  assert.equal(studied.work.studied, 20);
  assert.equal((await act(f, ana, 'charA', { act: 'study' })).error, 'calling-nothing', 'the day\'s study is spent');
  f.xp(16, XP_PER_SAMPLE * BREACH_AT);
  const cracked = await act(f, ana, 'charA', { act: 'bank' });
  assert.equal(cracked.work.breached, true);
  assert.equal((await act(f, ana, 'charA', { act: 'study' }, T0 + DAY_S)).error, 'calling-breached');
  f.store('reagent:pure-water', 10);
  assert.equal((await act(f, ana, 'charA', { act: 'seal' }, T0 + DAY_S)).work.breached, false);
  f.sql.close();
});

test('an Eye costs the treasury, the network has a cap, and a followed signature is a lead', async () => {
  const f = fixture('FRAT', { treasury: EYE_COST * 2 });
  assert.equal((await act(f, ana, 'charA', { act: 'place', region: 50 })).ok, true);
  assert.equal(f.gold(), EYE_COST);
  assert.equal((await act(f, ana, 'charA', { act: 'place', region: 50 })).error, 'calling-taken');
  assert.equal((await act(f, ana, 'charA', { act: 'place', region: 99 })).error, 'calling-act');
  await act(f, ana, 'charA', { act: 'place', region: 20 });
  assert.equal((await act(f, ana, 'charA', { act: 'place', region: 23 })).error, 'calling-gold');
  // Days pass until a signature turns up, then the Company works its region.
  let view = null, d = 1;
  for (; d < 60; d++) { view = await callingWorkView(f.db, 'g1', 'FRAT', T0 + d * DAY_S); if (view.sigs.length) break; }
  assert.ok(view.sigs.length, 'a signature within sixty days');
  const s = view.sigs[0];
  assert.equal((await act(f, ana, 'charA', { act: 'follow', i: 0 }, T0 + d * DAY_S)).error, 'calling-unfinished');
  f.xp(s.region, 1000, T0 + d * DAY_S);
  const led = await act(f, ana, 'charA', { act: 'follow', i: 0 }, T0 + d * DAY_S);
  assert.equal(led.work.leads, 1);
  f.sql.close();
});

test('the Hearth takes in a person once their plea is answered and loses them when the Stores run dry', async () => {
  const f = fixture('STAR');
  const view = await callingWorkView(f.db, 'g1', 'STAR', T0);
  const p = view.pleas[0];
  assert.deepEqual(view.pleas.map((x) => x.name), pleaBoard('g1', Math.floor(T0 / DAY_S)).map((x) => x.name));
  assert.equal((await act(f, ana, 'charA', { act: 'home', slot: p.slot })).error, 'calling-unfinished');
  f.xp(p.region, PLEA_XP);
  const home = await act(f, ana, 'charA', { act: 'home', slot: p.slot });
  assert.equal(home.work.residents[0].name, p.name);
  f.store('food:apple', 2);
  assert.equal((await callingWorkView(f.db, 'g1', 'STAR', T0 + 2 * DAY_S)).residents.length, 1, 'two days fed');
  assert.equal(f.units('food:'), 0);
  assert.equal((await callingWorkView(f.db, 'g1', 'STAR', T0 + 3 * DAY_S)).residents.length, 0, 'unfed, they leave');
  f.sql.close();
});

test('the Council votes for next week\'s Work, fills it from the Stores, and the Mountain raises Reytry', async () => {
  assert.equal(voteWinner({ a: 'forge', b: 'forge', c: 'hunt' }, 'mountain'), 'forge');
  assert.equal(voteWinner({ a: 'forge', b: 'hunt' }, 'mountain'), 'mountain', 'a tie keeps the Work');
  const f = fixture('ORC');
  const first = await callingWorkView(f.db, 'g1', 'ORC', T0);
  assert.equal(first.work, 'mountain');
  f.store('stone:rough', 400);
  const mountain = WORKS.find((w) => w.key === 'mountain');
  const gave = await act(f, ana, 'charA', { act: 'give', units: 1000 });
  assert.equal(gave.work.filled, mountain.units);
  assert.equal(gave.work.stage, 1);
  assert.equal(f.units('stone:'), 400 - mountain.units);
  await act(f, ana, 'charA', { act: 'vote', work: 'forge' });
  await act(f, bo, 'charB', { act: 'vote', work: 'forge' });
  const next = await callingWorkView(f.db, 'g1', 'ORC', T0 + 7 * DAY_S);
  assert.equal(next.work, 'forge');
  assert.equal(next.filled, 0);
  f.sql.close();
});

test('calling doors use model ids no other custom piece uses', async () => {
  const { CALLING_PIECES } = await import('../src/net/callingLaw.js');
  const { COUNTER_FLEX, COUNTER_SIGN_MODEL } = await import('../src/net/counterShopLaw.js');
  const { HONOR_MAP_TABLE_MODEL } = await import('../src/homes/honorShopLaw.js');
  const { COUNTER_STALL_MODEL } = await import('../src/trade/counter/counterStallArt.js');
  const taken = new Set([...COUNTER_FLEX.map((f) => f.model), COUNTER_SIGN_MODEL, HONOR_MAP_TABLE_MODEL, COUNTER_STALL_MODEL]);
  for (let m = 991863; m < 991893; m++) taken.add(m);
  for (const c of CALLING_PIECES) assert.ok(!taken.has(c.model), `${c.id} model ${c.model} is taken`);
});
