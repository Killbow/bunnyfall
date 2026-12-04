// BUNNYFALL (2026-12-04, kit ladder): the account service sells the Mining Society's upgrades (server-account/src/
// mineLadder.js) - the next rung only, for the Stores' own ore, taken once in one batch with the rung.
import assert from 'node:assert/strict';
import test from 'node:test';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { mineLadderOf, mineLadderBuy } from '../server-account/src/mineLadder.js';
import { societyState } from '../server-account/src/society.js';
import { ROUTES } from '../server-account/src/service.js';

const NOW = 1_800_000_000, CHAR = 'char-0001';
const P = { id: 'p1', handle: 'Miner' }, G = { id: 'g1', handle: null };
function d1() {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, 'p1', 'Miner');
  sqlite.prepare("INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES ('g1', NULL, 'Guest', 1, 1)").run();
  return { db, sqlite };
}
const ctx = (/** @type {any} */ db) => ({ db, nowS: NOW });
const stock = (/** @type {any} */ sqlite, /** @type {string} */ ore, /** @type {number} */ qty, origin = 'own') =>
  sqlite.prepare('INSERT INTO prof_stores (player, char_id, material, origin, qty) VALUES (?, ?, ?, ?, ?)').run('p1', CHAR, ore, origin, qty);
const held = (/** @type {any} */ sqlite, /** @type {string} */ ore, origin = 'own') =>
  Number(sqlite.prepare('SELECT qty FROM prof_stores WHERE player = ? AND char_id = ? AND material = ? AND origin = ?').get('p1', CHAR, ore, origin)?.qty ?? 0);
const setRung = (/** @type {any} */ sqlite, /** @type {number} */ rung) =>
  sqlite.prepare('INSERT INTO mine_ladder (player, char_id, rung) VALUES (?, ?, ?) ON CONFLICT (player, char_id) DO UPDATE SET rung = excluded.rung').run('p1', CHAR, rung);

test('a guest has no ladder', async () => {
  const { db } = d1();
  assert.equal((await mineLadderBuy(ctx(db), G, { character: CHAR, rung: 1 })).error, 'need-account');
});

test('rung 1 for 300 iron: the Stores debited once, the rung held', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 350);
  assert.equal(await mineLadderOf(db, 'p1', CHAR), 0);
  assert.deepEqual(await mineLadderBuy(ctx(db), P, { character: CHAR, rung: 1 }), { ok: true, ladder: 1 });
  assert.equal(held(sqlite, 'metal:iron'), 50);
  assert.equal(await mineLadderOf(db, 'p1', CHAR), 1);
  assert.equal((await societyState(ctx(db), P, { character: CHAR })).ladder, 1);
});

test('a second click for the same rung is refused, nothing taken twice', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 600);
  const two = await Promise.all([mineLadderBuy(ctx(db), P, { character: CHAR, rung: 1 }), mineLadderBuy(ctx(db), P, { character: CHAR, rung: 1 })]);
  assert.equal(two.filter((r) => r.ok).length, 1);
  assert.equal(two.find((r) => !r.ok)?.error, 'ladder-order');
  assert.equal(held(sqlite, 'metal:iron'), 300);
  assert.equal(await mineLadderOf(db, 'p1', CHAR), 1);
});

test('short of one ore, nothing is taken', async () => {
  const { db, sqlite } = d1();
  setRung(sqlite, 1);
  stock(sqlite, 'metal:copper', 400);
  stock(sqlite, 'metal:tin', 199);
  assert.equal((await mineLadderBuy(ctx(db), P, { character: CHAR, rung: 2 })).error, 'ore-short');
  assert.equal(held(sqlite, 'metal:copper'), 400);
  assert.equal(held(sqlite, 'metal:tin'), 199);
  assert.equal(await mineLadderOf(db, 'p1', CHAR), 1);
});

test('bought ore and gold ore do not pay', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 300, 'bought');
  stock(sqlite, 'metal:iron', 300, 'gold');
  assert.equal((await mineLadderBuy(ctx(db), P, { character: CHAR, rung: 1 })).error, 'ore-short');
  assert.equal(held(sqlite, 'metal:iron', 'bought'), 300);
});

test('out of order and past the top are refused; a bad body is bad', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 5000);
  setRung(sqlite, 1);
  assert.equal((await mineLadderBuy(ctx(db), P, { character: CHAR, rung: 3 })).error, 'ladder-order');
  setRung(sqlite, 4);
  assert.equal((await mineLadderBuy(ctx(db), P, { character: CHAR, rung: 5 })).error, 'ladder-top');
  assert.equal((await mineLadderBuy(ctx(db), P, { character: '!', rung: 1 })).error, 'bad');
  assert.equal((await mineLadderBuy(ctx(db), P, { character: CHAR, rung: '1' })).error, 'bad');
  assert.equal(held(sqlite, 'metal:iron'), 5000);
});

test('the route is listed', () => {
  assert.ok(ROUTES.has('/v1/society/ladder'));
});

// the desk shows which rung the Stores can pay for: the state carries the ladder's ores, own only
test('the desk state carries the Stores\' own ladder ores', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 320);
  stock(sqlite, 'metal:copper', 50, 'bought');
  const st = await societyState(ctx(db), P, { character: CHAR });
  assert.equal(st.ladderOre['metal:iron'], 320);
  assert.equal(st.ladderOre['metal:copper'], 0);
  assert.deepEqual(Object.keys(st.ladderOre).sort(), ['metal:copper', 'metal:gold', 'metal:iron', 'metal:silver', 'metal:tin', 'ore:mithril']);
});
