// Critter friends (src/world/critters/palLaw.js, pals.js, palHost.js, server-account/src/farmPals.js): recruiting with a
// treat, levels, the follow, the harvest field, the look's `pa`, and the farm route against SQLite.
// Run: node --test tools/critterPals.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAL_KINDS, PAL_TREATS, PAL_BASKET, PAL_LEVEL_XP, PAL_LEVEL_MAX, TREATS_MAX, PAL_SNAP_METRES, PAL_TRAIL_METRES,
  palHelps, palYieldPct, palLevelOf, newPalBook, palBookOf, palRecruit, palAddTreat, palGainXp, palSetOut, palSpot, palStep,
} from '../src/world/critters/palLaw.js';
import { CRITTERS } from '../src/world/critters/critterLaw.js';
import { _resetPals, palOut, palHarvestField, palTryRecruit, palGiveTreat, palFriends } from '../src/world/critters/pals.js';
import { validLook } from '../src/net/wire.js';
import { scaleQty } from '../src/net/firmament/firmamentLaw.js';
import { contentOn } from '../src/mods/contentOff.js';

const N = 40;

test('the switch is on, and every critter kind has a treat and a help', () => {
  assert.equal(contentOn('critterPals'), true);
  assert.deepEqual([...PAL_KINDS].sort(), Object.keys(CRITTERS).sort());
  for (const k of PAL_KINDS) assert.ok(PAL_TREATS[k].units > 0 && /^food:/.test(PAL_TREATS[k].material), k);
});

test('each helps with its own trade only', () => {
  assert.equal(palHelps('mosscap', 'herbalism', 'herbs'), true);
  assert.equal(palHelps('mosscap', 'herbalism', 'food'), false);
  assert.equal(palHelps('dumpling', 'herbalism', 'food'), true);
  assert.equal(palHelps('puddle', 'fishing', 'fish'), true);
  assert.equal(palHelps('puddling', 'mining', 'ore'), true);
  assert.equal(palHelps('puddling', 'mining', 'stone'), true);
  assert.equal(palHelps('fledge', 'logging', 'logs'), true);
  assert.equal(palHelps('tritail', 'hunting', 'hide'), true);
  assert.equal(palHelps('wooly', 'herbalism', 'herbs'), false);
  assert.equal(palHelps('puddle', 'mining', 'ore'), false);
  assert.equal(palHelps('nobody', 'mining', 'ore'), false);
});

test('yield by level is clamped, and drawn as scaleQty draws it', () => {
  assert.equal(palYieldPct(1), 6);
  assert.equal(palYieldPct(10), 15);
  assert.equal(palYieldPct(99), 15);
  assert.equal(palYieldPct('x'), 6);
  assert.equal(scaleQty(10, palYieldPct(10), 0.99), 11);
  assert.equal(scaleQty(10, palYieldPct(10), 0.1), 12);
});

test('levels follow the table', () => {
  assert.equal(palLevelOf(0), 1);
  assert.equal(palLevelOf(PAL_LEVEL_XP[1] - 1), 1);
  assert.equal(palLevelOf(PAL_LEVEL_XP[1]), 2);
  assert.equal(palLevelOf(1e9), PAL_LEVEL_MAX);
});

test('a treat recruits, a plain feeding does not, and the first friend goes out', () => {
  const b = newPalBook();
  assert.equal(palRecruit(b, 'mosscap').befriended, false);
  assert.equal(palAddTreat(b, 'mosscap'), true);
  assert.equal(palRecruit(b, 'mosscap').befriended, true);
  assert.equal(b.treats.mosscap, undefined);
  assert.equal(b.out, 'mosscap');
  palAddTreat(b, 'puddle'); palRecruit(b, 'puddle');
  assert.equal(b.out, 'mosscap', 'a second friend stays home');
  assert.equal(palAddTreat(b, 'mosscap'), true);
  assert.equal(palRecruit(b, 'mosscap').befriended, false, 'a friend is not recruited twice');
  for (let i = 0; i < 20; i++) palAddTreat(b, 'wooly');
  assert.equal(b.treats.wooly, TREATS_MAX);
  assert.equal(palSetOut(b, 'fledge'), false);
  assert.equal(palSetOut(b, 'puddle'), true);
  assert.equal(palSetOut(b, null), true);
  assert.equal(b.out, null);
});

test('experience levels a friend up and stops at the cap', () => {
  const b = newPalBook();
  palAddTreat(b, 'fledge'); palRecruit(b, 'fledge');
  const g = palGainXp(b, 'fledge', PAL_BASKET.xp);
  assert.deepEqual([g.before, g.after], [1, 2]);
  assert.equal(palGainXp(b, 'mosscap', 5), null);
  palGainXp(b, 'fledge', 1e9);
  assert.equal(palLevelOf(b.friends.fledge.xp), PAL_LEVEL_MAX);
});

test('a saved book is read back with junk dropped', () => {
  const b = palBookOf({ treats: { mosscap: 3, nope: 2, puddle: -1 }, friends: { fledge: { xp: 50 }, x: { xp: 1 } }, out: 'mosscap' });
  assert.deepEqual(b.treats, { mosscap: 3 });
  assert.deepEqual(Object.keys(b.friends), ['fledge']);
  assert.equal(b.out, null, 'out must be a friend');
  assert.equal(palBookOf({ friends: { fledge: { xp: 50 } }, out: 'fledge' }).out, 'fledge');
});

test('the follow trails, runs to catch up and snaps after a long jump', () => {
  const p = { x: 0, z: 0, yaw: 0 };
  const friend = { x: 10 * N, z: 0 };
  const spot = palSpot(friend, p, N);
  assert.ok(Math.abs(Math.hypot(spot.x - friend.x, spot.z - friend.z) / N - PAL_TRAIL_METRES) < 1e-9);
  assert.equal(palStep(p, spot, 0.1, N), 'walk');
  assert.ok(p.x > 0);
  const far = { x: (PAL_SNAP_METRES + 5) * N, z: 0 };
  assert.equal(palStep(p, far, 0.1, N), 'snap');
  assert.equal(p.x, far.x);
  assert.equal(palStep(p, far, 0.1, N), 'idle');
});

test('the harvest field names the companion only for her trade', () => {
  _resetPals({ friends: { mosscap: { xp: PAL_LEVEL_XP[2] } }, out: 'mosscap' });
  assert.deepEqual(palHarvestField('herbalism', 'herbs'), { pal: 'mosscap', palLv: 3 });
  assert.deepEqual(palHarvestField('mining', 'ore'), {});
  _resetPals();
  assert.equal(palOut(), null);
  assert.equal(palTryRecruit('puddle').befriended, false);
  palGiveTreat('puddle');
  assert.equal(palTryRecruit('puddle').befriended, true);
  assert.deepEqual(palFriends().map((f) => f.kind), ['puddle']);
  assert.equal(palOut(), 'puddle');
  _resetPals();
});

test('the look carries a known companion and drops anything else', () => {
  const base = { race: 'Breton', gender: 'female', faceIndex: 0, items: [] };
  assert.equal(validLook({ ...base, pa: 'wooly' }).pa, 'wooly');
  assert.equal('pa' in validLook({ ...base, pa: 'dragon' }), false);
  assert.equal('pa' in validLook(base), false);
  assert.equal(JSON.stringify(validLook(base)), JSON.stringify({ race: 'Breton', gender: 'female', faceIndex: 0, items: [] }));
});

test('the farm route takes the crop from the Company Stores once, and refuses without enough', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { farmPal } = await import('../server-account/src/farmPals.js');
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE guild_members (player TEXT, char_id TEXT, guild_id TEXT, rank INTEGER, name TEXT, joined_at INTEGER);
    CREATE TABLE players (id TEXT PRIMARY KEY);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, treasury INTEGER, realm_gold INTEGER, moved_by TEXT, moved_at INTEGER, moved_kind TEXT);
    CREATE TABLE company_farms (map_id INTEGER PRIMARY KEY, guild_id TEXT, name TEXT, climate INTEGER, region INTEGER);
    CREATE TABLE guild_prof_stores (guild_id TEXT, material TEXT, dep_player TEXT, dep_char TEXT, qty INTEGER, moved_by TEXT, moved_at INTEGER, PRIMARY KEY(guild_id, material, dep_player, dep_char));
    CREATE TABLE realm_tx_guard (moved INTEGER, expected INTEGER, CHECK (moved = expected));
    INSERT INTO guild_members VALUES ('tester', 'char1', 'guild1', 3, 'Tester', 1);
    INSERT INTO guilds VALUES ('guild1',0,0,NULL,0,NULL);
    INSERT INTO company_farms VALUES (42, 'guild1', 'Test farm', 223, 17);
    INSERT INTO company_farms VALUES (43, 'guild2', 'Their farm', 223, 17);
    INSERT INTO guild_prof_stores VALUES ('guild1', 'food:mushroom', '', '', 45, NULL, 0);`);
  const prepare = (text, args = []) => ({ bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const db = { prepare, async batch(steps) { sql.exec('BEGIN'); try { const r = []; for (const s of steps) r.push(await s.run()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  const ctx = { db, nowS: 100 }, player = { id: 'tester', handle: 'Tester' };
  const qty = () => sql.prepare("SELECT qty FROM guild_prof_stores WHERE material = 'food:mushroom'").get().qty;
  assert.equal((await farmPal(ctx, player, { character: 'char1', mapId: 43, kind: 'mosscap', op: 'treat' })).error, 'farm-not-ours');
  assert.equal((await farmPal(ctx, player, { character: 'char1', mapId: 42, kind: 'dragon', op: 'treat' })).error, 'farm-bad');
  const r = await farmPal(ctx, player, { character: 'char1', mapId: 42, kind: 'mosscap', op: 'treat' });
  assert.equal(r.ok, true);
  assert.equal(qty(), 45 - PAL_TREATS.mosscap.units);
  assert.equal((await farmPal(ctx, player, { character: 'char1', mapId: 42, kind: 'mosscap', op: 'treat' })).error, 'farm-pal-nostock');
  assert.equal(qty(), 45 - PAL_TREATS.mosscap.units, 'a refused trade takes nothing');
  const b = await farmPal(ctx, player, { character: 'char1', mapId: 42, kind: 'mosscap', op: 'basket' });
  assert.equal(b.xp, PAL_BASKET.xp);
  assert.equal(qty(), 45 - PAL_TREATS.mosscap.units - PAL_BASKET.units);
  assert.equal((await farmPal(ctx, player, { character: 'char1', mapId: 42, kind: 'puddle', op: 'basket' })).error, 'farm-pal-nostock');
});

test('a harvest of her trade, on the real schema, yields more with a companion and the same without one', async () => {
  const { d1Sqlite } = await import('./lib/d1Sqlite.mjs');
  const { harvestNode } = await import('../server-account/src/profHarvest.js');
  const { tree, nodeKey } = await import('../src/net/nodeLaw.js');
  const { CLIMATES } = await import('../src/formats/mapsTables.js');
  const { cutsMax } = await import('../src/net/professionLaw.js');
  const nowS = 1_800_000_000, day = Math.floor(nowS / 86400);
  let found = null;
  for (const climate of Object.values(CLIMATES)) for (let x = 100; x < 140 && !found; x++) for (let slot = 0; slot < 4 && !found; slot++) {
    const t = tree({ x, y: 200, day, slot, climate });
    if (t && t.tier === 1) found = { x, y: 200, slot, climate, t };
  }
  const fellWith = async (extra) => {
    const { db, sqlite } = d1Sqlite();
    sqlite.exec("INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES ('p1', 'Feller', 'Feller', 1, 1)");
    let n = 0;
    const ctx = { db, nowS, rand: () => ((n++ * 0.37) % 1) };
    const r = await harvestNode(ctx, { id: 'p1', handle: 'Feller' }, { PROFESSIONS_OPEN: 'on' }, {
      character: 'char-0001', node: nodeKey({ kind: 'tree', x: found.x, y: found.y, day, slot: found.slot }), kind: 'logs', climate: found.climate, region: 0,
      act: { cuts: cutsMax(1, false), clean: true }, at: nowS, rid: 'rid-fell-00000001', ...extra,
    });
    assert.equal(r.error, undefined, JSON.stringify(r));
    return sqlite.prepare("SELECT qty FROM prof_stores WHERE material = ?1 AND origin = 'own'").get(found.t.material).qty;
  };
  const plain = await fellWith({});
  const other = await fellWith({ pal: 'puddle', palLv: 10 });
  const helped = await fellWith({ pal: 'fledge', palLv: 10 });
  assert.equal(other, plain, 'a companion of another trade changes nothing');
  assert.equal(helped, scaleQty(plain, palYieldPct(10), helped > Math.floor(plain * 1.15) ? 0 : 0.999999), 'the yield is scaled by her level');
  assert.ok(helped >= plain, `${plain} -> ${helped}`);
});

test('every critter and companion line fills in the critter name and other blanks', async () => {
  const { CRITTER_TEXT } = await import('../src/world/critters/critterHost.js');
  const { PAL_TEXT } = await import('../src/world/critters/palHost.js');
  const lines = [
    ...['ate', 'loved', 'already', 'nothing', 'spoiled', 'befriended'].map((k) => [`critter.${k}`, CRITTER_TEXT[k]]),
    ...['patted', 'fed', 'loved', 'grew'].map((k) => [`pal.${k}`, PAL_TEXT[k]]),
  ];
  for (const kind of Object.keys(CRITTERS)) {
    const name = CRITTER_TEXT.name(kind);
    for (const [key, fn] of lines) {
      const s = fn(name, 'apple');
      assert.ok(s.includes(name), `${key} for ${kind}: ${s}`);
      assert.doesNotMatch(s, /\{\w+\}/, `${key} for ${kind} left a blank: ${s}`);
    }
  }
});
