// BUNNYFALL (2026-12-04, mech companion): the account service builds and upgrades a character's mech
// (server-account/src/mineMech.js) - the next step only, for the Stores' own ore and Vaskarra's mech parts, taken once
// in one batch with the step.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { mineMechOf, mineMechParts, mineMechBuy } from '../server-account/src/mineMech.js';
import { MINE_MECH } from '../src/net/mine/mineMech.js';
import { societyState } from '../server-account/src/society.js';
import { ROUTES, ACCOUNT_VERSION } from '../server-account/src/service.js';

const NOW = 1_800_000_000, CHAR = 'char-0001', PID = 'pl-0001';
const P = { id: PID, handle: 'Miner' }, G = { id: 'gu-0001', handle: null };
function d1() {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, PID, 'Miner');
  sqlite.prepare("INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES ('gu-0001', NULL, 'Guest', 1, 1)").run();
  return { db, sqlite };
}
const ctx = (/** @type {any} */ db) => ({ db, nowS: NOW });
const stock = (/** @type {any} */ sqlite, /** @type {string} */ ore, /** @type {number} */ qty, origin = 'own') =>
  sqlite.prepare('INSERT INTO prof_stores (player, char_id, material, origin, qty) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET qty = excluded.qty').run(PID, CHAR, ore, origin, qty);
const held = (/** @type {any} */ sqlite, /** @type {string} */ ore, origin = 'own') =>
  Number(sqlite.prepare('SELECT qty FROM prof_stores WHERE player = ? AND char_id = ? AND material = ? AND origin = ?').get(PID, CHAR, ore, origin)?.qty ?? 0);
const setStep = (/** @type {any} */ sqlite, /** @type {number} */ step) =>
  sqlite.prepare('INSERT INTO mine_mech (player, char_id, step) VALUES (?, ?, ?) ON CONFLICT (player, char_id) DO UPDATE SET step = excluded.step').run(PID, CHAR, step);
const setParts = (/** @type {any} */ sqlite, /** @type {number} */ parts) =>
  sqlite.prepare('INSERT INTO mine_mech_parts (player, char_id, parts) VALUES (?, ?, ?) ON CONFLICT (player, char_id) DO UPDATE SET parts = excluded.parts').run(PID, CHAR, parts);
const stockFor = (/** @type {any} */ sqlite, /** @type {number} */ step) => { for (const c of MINE_MECH[step - 1].cost) stock(sqlite, c.ore, c.n); };

test('a guest has no mech', async () => {
  const { db } = d1();
  assert.equal((await mineMechBuy(ctx(db), G, { character: CHAR, step: 1 })).error, 'need-account');
});

test('built and climbed: the Stores debited, the step held', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 500); stock(sqlite, 'metal:copper', 250);
  assert.equal(await mineMechOf(db, PID, CHAR), 0);
  assert.deepEqual(await mineMechBuy(ctx(db), P, { character: CHAR, step: 1 }), { ok: true, mech: 1 });
  assert.equal(held(sqlite, 'metal:iron'), 0);
  assert.equal(held(sqlite, 'metal:copper'), 50);
  assert.equal(await mineMechOf(db, PID, CHAR), 1);
  stockFor(sqlite, 2);
  assert.deepEqual(await mineMechBuy(ctx(db), P, { character: CHAR, step: 2 }), { ok: true, mech: 2 });
});

test('a double click takes the ore once', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 1000); stock(sqlite, 'metal:copper', 400);
  const two = await Promise.all([mineMechBuy(ctx(db), P, { character: CHAR, step: 1 }), mineMechBuy(ctx(db), P, { character: CHAR, step: 1 })]);
  assert.equal(two.filter((r) => r.ok).length, 1);
  assert.equal(two.find((r) => !r.ok)?.error, 'mech-order');
  assert.equal(held(sqlite, 'metal:iron'), 500);
  assert.equal(held(sqlite, 'metal:copper'), 200);
});

test('a part short takes nothing', async () => {
  const { db, sqlite } = d1();
  setStep(sqlite, 6); stockFor(sqlite, 7);
  assert.equal((await mineMechBuy(ctx(db), P, { character: CHAR, step: 7 })).error, 'parts-short');
  assert.equal(held(sqlite, 'metal:iron'), 4000);
  assert.equal(await mineMechOf(db, PID, CHAR), 6);
});

test('parts are spent with the ore', async () => {
  const { db, sqlite } = d1();
  setStep(sqlite, 6); stockFor(sqlite, 7); setParts(sqlite, 1);
  assert.deepEqual(await mineMechBuy(ctx(db), P, { character: CHAR, step: 7 }), { ok: true, mech: 7 });
  assert.equal(await mineMechParts(db, PID, CHAR), 0);
  assert.equal(held(sqlite, 'ore:adamantium'), 0);
  stockFor(sqlite, 8); setParts(sqlite, 1);
  assert.equal((await mineMechBuy(ctx(db), P, { character: CHAR, step: 8 })).error, 'parts-short');
  setParts(sqlite, 2);
  assert.deepEqual(await mineMechBuy(ctx(db), P, { character: CHAR, step: 8 }), { ok: true, mech: 8 });
  assert.equal((await mineMechBuy(ctx(db), P, { character: CHAR, step: 9 })).error, 'mech-top');
});

test('ore bought, not mined, is not spent', async () => {
  const { db, sqlite } = d1();
  stock(sqlite, 'metal:iron', 900, 'bought'); stock(sqlite, 'metal:copper', 900);
  assert.equal((await mineMechBuy(ctx(db), P, { character: CHAR, step: 1 })).error, 'ore-short');
  assert.equal(held(sqlite, 'metal:iron', 'bought'), 900);
});

test('the switch off refuses a step', async () => {
  const { db, sqlite } = d1();
  stockFor(sqlite, 1);
  assert.equal((await mineMechBuy(ctx(db), P, { character: CHAR, step: 1 }, false)).error, 'mech-off');
  assert.equal(await mineMechOf(db, PID, CHAR), 0);
});

test('bad words', async () => {
  const { db } = d1();
  for (const body of [{}, { character: CHAR }, { character: CHAR, step: '1' }, { character: '', step: 1 }]) assert.equal((await mineMechBuy(ctx(db), P, body)).error, 'bad');
});

test('the Society says the mech, its parts and the next step\'s ores', async () => {
  const { db, sqlite } = d1();
  setStep(sqlite, 6); setParts(sqlite, 2); stock(sqlite, 'metal:iron', 77);
  const s = await societyState(ctx(db), P, { character: CHAR });
  assert.equal(s.mech, 6);
  assert.equal(s.mechParts, 2);
  assert.deepEqual(s.mechOre, { 'metal:iron': 77, 'metal:gold': 0, 'ore:adamantium': 0 });
});

test('the route and the version', () => {
  assert.ok(ROUTES.has('/v1/society/mech'));
  // acct212 brought the mech; a later version keeps it.
  assert.ok(Number(ACCOUNT_VERSION.replace(/^acct/, '')) >= 212);
  const toml = readFileSync(new URL('../selfhost/accounts.toml', import.meta.url), 'utf8');
  assert.equal(toml.match(/ACCOUNT_VERSION\s*=\s*"([^"]+)"/)?.[1], ACCOUNT_VERSION);
});
