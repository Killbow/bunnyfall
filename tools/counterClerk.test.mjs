// The Merchant's Counter, Phase B, the League clerk (server-account/src/counterClerk.js): League members buy a house's
// upgrades and the account's flex pieces from the character's purse, each purchase once per request id; and the
// decorator's check of flex pieces (server-account/src/counterFlexDecor.js). Runs on every real migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { counterClerkAct } from '../server-account/src/counterClerk.js';
import { counterFlexDecorAllowed } from '../server-account/src/counterFlexDecor.js';
import { placeDecor, moveDecor } from '../server-account/src/decor.js';
import { commitDecorBatch } from '../server-account/src/decorBatch.js';
import { saveDraft } from '../server-account/src/decoratorDrafts.js';
import { COUNTER_FLEX, COUNTER_SIGN_MODEL } from '../src/net/counterShopLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const NOW = 1_800_000_000;
const MAP = 1001;
// A owns house 42 (level 2) and 44 (level 1); B co-owns 42; C is the account's, owning nothing; O is another account's.
const A = 'r' + 'a'.repeat(20), B = 'r' + 'b'.repeat(20), C = 'r' + 'c'.repeat(20), O = 'r' + 'e'.repeat(20);
const LEASE = 'f'.repeat(32);
const COINPILES = COUNTER_FLEX.find((f) => f.id === 'coinpiles').model;
const piece = (model, extra = {}) => ({ id: 'flex1', model, pos: [0, 0, 0], rot: [0, 0, 0], scale: 1, paid: 0, ...extra });

function fixture({ member = true, gold = 100_000, ledger = 0, xp = 1750, upgrades = '' } = {}) {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => {
    const runNow = () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; };
    return {
      bind: (...values) => stmt(text, values),
      first: async () => sql.prepare(text).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(text).all(...args) }),
      run: async () => runNow(),
      runNow,
    };
  };
  const hooks = { afterCommit: null };
  const db = { prepare: stmt, batch: async (steps) => batchNow(steps) };
  function batchNow(steps) {
    sql.exec('BEGIN');
    let result;
    try { result = steps.map((s) => s.runNow()); sql.exec('COMMIT'); }
    catch (e) { sql.exec('ROLLBACK'); throw e; }
    // D1 can commit a batch and lose its answer: a test can make the next commit throw after it landed.
    const after = hooks.afterCommit; hooks.afterCommit = null;
    if (after) after();
    return result;
  }
  const blobs = new Map();
  const bucket = { async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); }, async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); } };
  const player = { id: 'player', handle: 'Shopkeep' };
  const other = { id: 'other', handle: 'Rival' };
  for (const [p, handle] of [['player', 'Shopkeep'], ['other', 'Rival']]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(p, handle, handle);
  }
  sql.prepare("UPDATE players SET counter_ledger = ? WHERE id = 'player'").run(ledger);
  const char = sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)");
  for (const [id, p, name] of [[A, 'player', 'Ada'], [B, 'player', 'Bea'], [C, 'player', 'Cy'], [O, 'other', 'Bo']]) char.run(id, p, name, LEASE, `save-${id}`);
  const home = sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at, title) VALUES (?, ?, ?, ?, ?, 17, 'public', 1000, 1, ?)");
  home.run(MAP, 42, 'player', A, 'Shopkeep', 'The Gilded Goat'); home.run(MAP, 44, 'player', A, 'Shopkeep', null); home.run(MAP, 43, 'other', O, 'Rival', null);
  sql.prepare('INSERT INTO home_owners (map_id, building_key, char_id, player, added_at) VALUES (?, 42, ?, ?, 1)').run(MAP, B, 'player');
  sql.prepare('INSERT INTO counter_shops (map_id, building_key, xp, upgrades) VALUES (?, 42, ?, ?)').run(MAP, xp, upgrades);
  const saveOf = () => ({ level: 1, goldPieces: gold, items: [], skills: Array(35).fill(20), stats: { personality: 50 },
    ...(member ? { modData: { BunnyGuilds: { merchants: { rank: 0 } } } } : {}) });
  for (const id of [A, B, C, O]) blobs.set(`save-${id}`, JSON.stringify(saveOf()));
  const ctx = { db, bucket, nowS: NOW, rand: (a) => a.fill(7), runs: () => true };
  const seqs = new Map([[A, 1], [B, 1], [C, 1], [O, 1]]);
  let serial = 0;
  /** Sends a clerk request for character `who`; a fresh txn unless one is given. */
  async function call(op, extra = {}, who = A, as = player) {
    const body = { op, txn: `clerk_txn_${++serial}`, character: who, realm: { id: who, lease: LEASE, seq: seqs.get(who) }, ...extra };
    const r = await counterClerkAct(ctx, as, body, {});
    if (r.ok && r.realm) seqs.set(who, r.realm.seq);
    return { r, body };
  }
  const purse = (who = A) => {
    const row = sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(who);
    return JSON.parse(blobs.get(row.obj)).goldPieces;
  };
  const seqOf = (who = A) => sql.prepare('SELECT seq FROM realm_characters WHERE id = ?').get(who).seq;
  const shop = (building = 42) => sql.prepare('SELECT * FROM counter_shops WHERE map_id = ? AND building_key = ?').get(MAP, building) ?? null;
  const spends = () => sql.prepare('SELECT * FROM counter_spends ORDER BY at, txn').all();
  const unlocks = () => sql.prepare("SELECT piece FROM counter_unlocks WHERE player = 'player' ORDER BY piece").all().map((r) => r.piece);
  return { ctx, sql, db, hooks, player, other, blobs, call, purse, seqOf, shop, spends, unlocks };
}

const buy = (id, building = 42) => ({ map: MAP, building, id });

test('a non-member is refused at the clerk before gold moves; read still answers', async () => {
  const f = fixture({ member: false, ledger: 20_000 });
  const up = await f.call('upgrade', buy('customers1'));
  assert.equal(up.r.error, 'counter-member');
  const flex = await f.call('flex', { id: 'coinpiles' });
  assert.equal(flex.r.error, 'counter-member');
  assert.equal(f.purse(), 100_000); assert.equal(f.seqOf(), 1);
  assert.equal(f.spends().length, 0); assert.equal(f.shop().upgrades, ''); assert.deepEqual(f.unlocks(), []);
  const read = await f.call('read');
  assert.equal(read.r.ok, true, JSON.stringify(read.r));
  assert.equal(read.r.member, false);
  assert.equal(read.r.ledger, 20_000);
  assert.deepEqual(read.r.titles, ['peddler']);
});

test('read lists the houses the character owns or co-owns, with their shops, and the account\'s flex', async () => {
  const f = fixture({ upgrades: 'customers1' });
  f.sql.prepare("INSERT INTO counter_unlocks (player, piece, at) VALUES ('player', 'scales', 1)").run();
  const main = await f.call('read');
  assert.equal(main.r.member, true);
  assert.deepEqual(main.r.houses, [
    { map: MAP, building: 42, name: 'The Gilded Goat', level: 2, xp: 1750, next: { level: 3, xp: 5250 }, upgrades: ['customers1'] },
    { map: MAP, building: 44, level: 1, xp: 0, next: { level: 2, xp: 1750 }, upgrades: [] },
  ]);
  assert.deepEqual(main.r.flex, ['scales']);
  const co = await f.call('read', {}, B);
  assert.deepEqual(co.r.houses.map((h) => h.building), [42]);
  const none = await f.call('read', {}, C);
  assert.deepEqual(none.r.houses, []);
  assert.deepEqual(none.r.flex, ['scales'], 'flex pieces are the account\'s');
});

test('a member at a level-2 house buys More customers I from the purse, recorded once', async () => {
  const f = fixture();
  const { r } = await f.call('upgrade', buy('customers1'));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.gold, 20_000);
  assert.deepEqual(r.house, { map: MAP, building: 42, name: 'The Gilded Goat', level: 2, xp: 1750, next: { level: 3, xp: 5250 }, upgrades: ['customers1'] });
  assert.deepEqual(r.realm, { seq: 2 });
  assert.equal(f.purse(), 80_000);
  assert.equal(f.shop().upgrades, 'customers1');
  const rows = f.spends();
  assert.equal(rows.length, 1);
  assert.deepEqual({ ...rows[0], result: JSON.parse(rows[0].result) }, {
    player: 'player', txn: 'clerk_txn_1', char_id: A, what: 'upgrade', item: 'customers1', map_id: MAP, building_key: 42, gold: 20_000, result: r, at: NOW,
  });
  // A second upgrade keeps the first.
  const two = await f.call('upgrade', buy('clientele1'));
  assert.equal(two.r.ok, true, JSON.stringify(two.r));
  assert.equal(f.shop().upgrades, 'customers1 clientele1');
  assert.equal(f.purse(), 40_000);
});

test('Review Focus 3: a purchase sent twice takes gold once; an owned upgrade is refused before gold moves', async () => {
  const f = fixture();
  const first = await f.call('upgrade', buy('customers1'));
  assert.equal(first.r.ok, true);
  // The same request again, with the record position it was sent with: the stored answer, nothing moves.
  const again = await counterClerkAct(f.ctx, f.player, first.body, {});
  assert.equal(again.replayed, true);
  assert.deepEqual({ ...again, replayed: undefined }, { ...first.r, replayed: undefined });
  assert.equal(f.purse(), 80_000); assert.equal(f.seqOf(), 2); assert.equal(f.spends().length, 1);
  assert.equal(f.shop().upgrades, 'customers1');
  // A new request for the upgrade the house has: refused, purse and record untouched.
  const owned = await f.call('upgrade', buy('customers1'));
  assert.equal(owned.r.error, 'counter-owned');
  assert.equal(f.purse(), 80_000); assert.equal(f.seqOf(), 2); assert.equal(f.spends().length, 1);
  // The request id is the purchase's: another character sending it is refused, not answered with the first's receipt.
  const stolen = await counterClerkAct(f.ctx, f.player, { ...first.body, character: B, realm: { id: B, lease: LEASE, seq: 1 } }, {});
  assert.equal(stolen.error, 'counter-bad');
  assert.equal(f.purse(B), 100_000); assert.equal(f.spends().length, 1);
});

test('Review Focus 3: a purchase whose batch landed but whose answer was lost is answered from its receipt', async () => {
  const f = fixture({ ledger: 10_000 });
  f.hooks.afterCommit = () => { throw new Error('answer lost'); };
  const lost = await f.call('flex', { id: 'coinpiles' });
  assert.equal(lost.r.ok, true, JSON.stringify(lost.r));
  assert.equal(lost.r.replayed, true);
  assert.equal(f.purse(), 90_000); assert.equal(f.seqOf(), 2);
  // The client retries with the position it sent first: the receipt answers, the record does not move again.
  const retry = await counterClerkAct(f.ctx, f.player, lost.body, {});
  assert.equal(retry.ok, true); assert.equal(retry.replayed, true); assert.deepEqual(retry.flex, ['coinpiles']);
  assert.equal(f.purse(), 90_000); assert.equal(f.seqOf(), 2);
  assert.equal(f.spends().length, 1); assert.deepEqual(f.unlocks(), ['coinpiles']);
  // The object the landed batch wrote is kept.
  const row = f.sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(A);
  assert.ok(f.blobs.has(row.obj));
});

test('two distinct requests for one upgrade at one record position: one lands, the other moves nothing', async () => {
  const f = fixture();
  const body = (txn) => ({ op: 'upgrade', txn, character: A, realm: { id: A, lease: LEASE, seq: 1 }, ...buy('customers1') });
  const [x, y] = await Promise.all([counterClerkAct(f.ctx, f.player, body('clerk_race_1'), {}), counterClerkAct(f.ctx, f.player, body('clerk_race_2'), {})]);
  assert.equal([x, y].filter((r) => r.ok).length, 1, JSON.stringify([x, y]));
  assert.equal(f.purse(), 80_000); assert.equal(f.spends().length, 1); assert.equal(f.shop().upgrades, 'customers1');
});

test('the level and the prerequisite gate an upgrade', async () => {
  const f = fixture({ xp: 0 });
  assert.equal((await f.call('upgrade', buy('customers1'))).r.error, 'counter-level');
  f.sql.prepare('UPDATE counter_shops SET xp = 8750').run();
  assert.equal((await f.call('upgrade', buy('customers2'))).r.error, 'counter-requires');
  assert.equal((await f.call('upgrade', buy('shelf2'))).r.error, 'counter-level');
  assert.equal((await f.call('upgrade', buy('nonsense'))).r.error, 'counter-no-upgrade');
  assert.equal((await f.call('upgrade', buy('customers1', 44))).r.error, 'counter-level', 'a house that never ran a shop is level 1');
  assert.equal(f.purse(), 100_000); assert.equal(f.spends().length, 0);
  assert.equal((await f.call('upgrade', buy('customers1'))).r.ok, true);
  assert.equal((await f.call('upgrade', buy('customers2'))).r.error, 'realm-gold', 'the purse is 80,000 of 150,000');
});

test('a short purse is refused and nothing is written', async () => {
  const f = fixture({ gold: 19_999 });
  const { r } = await f.call('upgrade', buy('customers1'));
  assert.equal(r.error, 'realm-gold');
  assert.equal(f.purse(), 19_999); assert.equal(f.seqOf(), 1); assert.equal(f.spends().length, 0); assert.equal(f.shop().upgrades, '');
});

test('only the house\'s main owner or a co-owner buys its upgrades', async () => {
  const f = fixture();
  assert.equal((await f.call('upgrade', buy('customers1'), C)).r.error, 'counter-not-owner', 'the account\'s, but not an owner');
  assert.equal((await f.call('upgrade', buy('customers1', 43))).r.error, 'counter-not-owner', 'another account\'s house');
  assert.equal((await f.call('upgrade', buy('customers1', 99))).r.error, 'counter-not-owner', 'no house');
  assert.equal(f.purse(C), 100_000); assert.equal(f.purse(), 100_000);
  const co = await f.call('upgrade', buy('customers1'), B);
  assert.equal(co.r.ok, true, JSON.stringify(co.r));
  assert.equal(f.purse(B), 80_000); assert.equal(f.purse(A), 100_000, 'the buyer pays');
  assert.equal(f.spends()[0].char_id, B);
  // Another account's character cannot buy for a house it does not own, even naming the owner's house.
  const theirs = await f.call('upgrade', buy('clientele1'), O, f.other);
  assert.equal(theirs.r.error, 'counter-not-owner');
});

test('a flex piece needs its title; with it the account unlocks it once', async () => {
  const f = fixture({ ledger: 9_999 });
  assert.equal((await f.call('flex', { id: 'coinpiles' })).r.error, 'counter-title');
  assert.equal((await f.call('flex', { id: 'nonsense' })).r.error, 'counter-no-flex');
  assert.equal(f.purse(), 100_000);
  f.sql.prepare("UPDATE players SET counter_ledger = 10000 WHERE id = 'player'").run();
  const { r } = await f.call('flex', { id: 'coinpiles' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.gold, 10_000); assert.deepEqual(r.flex, ['coinpiles']); assert.deepEqual(r.realm, { seq: 2 });
  assert.equal(f.purse(), 90_000); assert.deepEqual(f.unlocks(), ['coinpiles']);
  const row = f.spends()[0];
  assert.equal(row.what, 'flex'); assert.equal(row.item, 'coinpiles'); assert.equal(row.map_id, null); assert.equal(row.gold, 10_000);
  assert.equal((await f.call('flex', { id: 'coinpiles' }, B)).r.error, 'counter-owned', 'another character of the account has it too');
  assert.equal((await f.call('flex', { id: 'strongbox' })).r.error, 'counter-title');
  assert.equal(f.purse(), 90_000); assert.equal(f.purse(B), 100_000);
});

test('the switch off refuses every clerk request', async () => {
  const f = fixture({ ledger: 10_000 });
  f.ctx.runs = () => false;
  for (const [op, extra] of [['read', {}], ['upgrade', buy('customers1')], ['flex', { id: 'coinpiles' }]]) {
    assert.equal((await f.call(op, extra)).r.error, 'counter-off', op);
  }
  assert.equal(f.purse(), 100_000); assert.equal(f.spends().length, 0);
});

test('a malformed request is refused', async () => {
  const f = fixture();
  assert.equal((await f.call('steal', {})).r.error, 'counter-bad');
  assert.equal((await f.call('upgrade', { ...buy('customers1'), txn: 'x' })).r.error, 'counter-bad');
  assert.equal((await f.call('upgrade', { ...buy('customers1'), realm: null })).r.error, 'realm-needed');
  assert.equal((await f.call('upgrade', { ...buy('customers1'), realm: { id: A, lease: LEASE, seq: 5 } })).r.error, 'seq');
  assert.equal((await f.call('upgrade', buy('customers1'), A, f.other)).r.error, 'no-realm-character');
});

test('a homeowner confirms 87 decorations in one save and pays once on retry', async () => {
  const f = fixture();
  const put = Array.from({ length: 87 }, (_, i) => piece(10, { id: `chair-${i}`, paid: 20 }));
  const body = { mapId: MAP, buildingKey: 42, character: A, txn: 'large_room_save_0001',
    rev: 0, realm: { id: A, seq: 1, lease: LEASE }, put, drop: [] };
  const gold = f.purse();
  const saved = await commitDecorBatch(f.ctx, f.player, body);
  assert.equal(saved.ok, true, JSON.stringify(saved));
  assert.equal(saved.rev, 1);
  assert.equal((await commitDecorBatch(f.ctx, f.player, body)).repeat, true);
  assert.equal(f.purse(), gold - 87 * 20);
  assert.equal(f.sql.prepare('SELECT count(*) AS n FROM home_decor WHERE map_id = ? AND building_key = 42').get(MAP).n, 87);
});

test('Review Focus 4: the decor check refuses a flex piece the account never unlocked, keeps a placed one', async () => {
  const f = fixture();
  const house = { map: MAP, building: 42 };
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { house }), false);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { existing: true, house }), true);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(1234), { house }), true, 'a plain piece is not the check\'s');
  f.sql.prepare("INSERT INTO counter_unlocks (player, piece, at) VALUES ('player', 'coinpiles', 1)").run();
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { house }), true);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { house: { map: MAP, building: 44 } }), true, 'any home of the account');
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.other, piece(COINPILES), { house }), false, 'the unlock is the account\'s');
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { yard: true, house }), false, 'never in a yard');
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES, { station: 'vendor' }), { house }), false);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES, { paid: 40 }), { house }), false, 'placed free');
  f.ctx.runs = () => false;
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { house }), false, 'no new flex while the counter is off');
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, piece(COINPILES), { existing: true, house }), true);
});

test('Review Focus 4: the sign piece goes only in the house with the Shop sign', async () => {
  const f = fixture({ upgrades: 'customers1' });
  const sign = piece(COUNTER_SIGN_MODEL);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, sign, { house: { map: MAP, building: 42 } }), false);
  f.sql.prepare("UPDATE counter_shops SET upgrades = 'customers1 sign' WHERE building_key = 42").run();
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, sign, { house: { map: MAP, building: 42 } }), true);
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, sign, { house: { map: MAP, building: 44 } }), false, 'not another house');
  assert.equal(await counterFlexDecorAllowed(f.ctx, f.player, sign, {}), false, 'no house, no sign');
});

test('Review Focus 4: placing, moving and batching flex pieces on the decor routes', async () => {
  const f = fixture();
  const at = { mapId: MAP, buildingKey: 42, character: A };
  assert.equal((await placeDecor(f.ctx, f.player, { ...at, piece: piece(COINPILES) })).error, 'bad-decor');
  const batch = (put, txn) => commitDecorBatch(f.ctx, f.player, { ...at, txn, rev: Number(f.sql.prepare('SELECT rev FROM decor_rev WHERE map_id = ? AND building_key = 42').get(MAP)?.rev) || 0, put, drop: [] });
  assert.equal((await batch([piece(COINPILES, { id: 'flex2' })], 'decor_batch_txn_0001')).error, 'bad-decor');
  f.sql.prepare("INSERT INTO counter_unlocks (player, piece, at) VALUES ('player', 'coinpiles', 1)").run();
  const placed = await placeDecor(f.ctx, f.player, { ...at, piece: piece(COINPILES) });
  assert.equal(placed.ok, true, JSON.stringify(placed));
  const batched = await batch([piece(COINPILES, { id: 'flex2' })], 'decor_batch_txn_0002');
  assert.equal(batched.ok, true, JSON.stringify(batched));
  // The unlock gone (a staff fix, say): pieces already placed are kept when moved or saved again.
  f.sql.prepare('DELETE FROM counter_unlocks').run();
  const moved = await moveDecor(f.ctx, f.player, { ...at, id: 'flex1', place: { pos: [1, 0, 0], rot: [0, 0, 0], scale: 1, paid: 0 } });
  assert.equal(moved.ok, true, JSON.stringify(moved));
  const resaved = await batch([piece(COINPILES, { id: 'flex2', pos: [2, 0, 0] })], 'decor_batch_txn_0003');
  assert.equal(resaved.ok, true, JSON.stringify(resaved));
  assert.equal((await batch([piece(COINPILES, { id: 'flex3' })], 'decor_batch_txn_0004')).error, 'bad-decor');
  assert.equal((await placeDecor(f.ctx, f.player, { ...at, piece: piece(COUNTER_SIGN_MODEL, { id: 'sign1' }) })).error, 'bad-decor');
});

test('a hired decorator\'s draft never carries a flex piece or the sign', async () => {
  const f = fixture();
  f.sql.prepare("INSERT INTO counter_unlocks (player, piece, at) VALUES ('player', 'coinpiles', 1)").run();
  for (const model of [COINPILES, COUNTER_SIGN_MODEL]) {
    const r = await saveDraft(f.ctx, f.player, { mapId: MAP, buildingKey: 42, character: A, draftRev: 0, put: [piece(model)], drop: [] });
    assert.equal(r.error, 'decorator-piece', String(model));
  }
});
