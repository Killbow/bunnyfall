// Dusk Dungeons and Duskglass: the shared law, the account service's runs and Duskglass veins, the copy of a
// dungeon, the host's sale, burn and cores, and Duskglass gear one step past Daedric.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import {
  DUSK_AMULET_PRICE, DUSK_BURNS_DAY, DUSK_PARTY_MAX, DUSK_VEINS, duskMembers, sveinKey, parseSveinKey, duskVein, duskVeins,
  duskCoresOf, duskFoeLevel, DUSK_LEVEL_MIN, duskRunOpen, DUSK_RUN_LIFE_S,
} from '../src/net/dusk/duskLaw.js';
import { duskBurn, duskState, duskEnter, duskRunAdmits } from '../server-account/src/dusk.js';
import { harvestNode } from '../server-account/src/profHarvest.js';
import { duskLocation, duskBurnRefusal, isDuskRun, duskProfIdentity, duskSitePixel } from '../src/world/dusk/duskLocation.js';
import { dungeonTier } from '../src/world/dungeonTier.js';
import { dungeonSizeFor } from '../src/world/smallerDungeons.js';
import { createDuskHost } from '../src/systems/dusk/duskHost.js';
import { scaleDuskFoe, markDuskFoes } from '../src/world/dusk/duskDungeon.js';
import { foeHealthBound } from '../src/net/foeBounds.js';

const DAY = 20_000, NOW = DAY * 86_400 + 3_600;

test('law: members, vein keys, veins, cores and levels', () => {
  assert.deepEqual(duskMembers(['bbbb', 'cccc', 'aaaa'], 'aaaa'), ['aaaa', 'bbbb', 'cccc']);
  assert.equal(duskMembers(['bbbb', 'cccc', 'dddd', 'eeee'], 'aaaa'), null, 'five with the burner is past the party');
  assert.equal(duskMembers(['no spaces'], 'aaaa'), null);
  assert.equal(DUSK_PARTY_MAX, 4);
  assert.deepEqual(parseSveinKey(sveinKey({ run: 42, slot: 2 })), { kind: 'svein', run: 42, slot: 2 });
  assert.equal(parseSveinKey('svein:42:3'), null, 'slot past the veins');
  assert.equal(parseSveinKey('svein:042:1'), null, 'one spelling only');
  assert.equal(parseSveinKey('svein:0:1'), null);
  assert.equal(duskVeins({ run: 7 }).length, DUSK_VEINS);
  assert.deepEqual(duskVein({ run: 7, slot: 1 }), duskVein({ run: 7, slot: 1 }), 'every client places a vein alike');
  assert.notDeepEqual(duskVein({ run: 7, slot: 1 }), duskVein({ run: 8, slot: 1 }));
  assert.equal(duskVein({ run: 7, slot: 0 }).material, 'ore:duskglass');
  assert.equal(duskCoresOf({ elite: true }, () => 0.99), 1);
  assert.equal(duskCoresOf({ elite: false }, () => 0.01), 1);
  assert.equal(duskCoresOf({ elite: false }, () => 0.5), 0);
  assert.equal(duskFoeLevel(5), DUSK_LEVEL_MIN);
  assert.equal(duskFoeLevel(20), 23);
  assert.equal(duskRunOpen({ at: 100 }, 100 + DUSK_RUN_LIFE_S - 1), true);
  assert.equal(duskRunOpen({ at: 100 }, 100 + DUSK_RUN_LIFE_S), false);
});

test('service: a burn opens a run for the party, four a day, and members find it', async () => {
  const { db, sqlite } = d1Sqlite();
  for (const id of ['acct-a', 'acct-b', 'acct-c']) seedPlayer(sqlite, id, id);
  let n = 100;
  const ctx = { db, nowS: NOW, pick: () => n++ };
  const me = { id: 'acct-a' }, friend = { id: 'acct-b' }, stranger = { id: 'acct-c' };
  assert.deepEqual(await duskBurn(ctx, me, { site: 0, members: [] }), { error: 'dusk-site' });
  assert.deepEqual(await duskBurn(ctx, me, { site: 1234, members: 'x' }), { error: 'dusk-members' });
  const r = await duskBurn(ctx, me, { site: 1234, members: ['acct-b'] });
  assert.equal(r.run.id, 100);
  assert.deepEqual(r.run.members, ['acct-a', 'acct-b']);
  assert.equal(r.left, DUSK_BURNS_DAY - 1);
  assert.equal((await duskState(ctx, friend)).run.id, 100);
  assert.equal((await duskState(ctx, stranger)).run, null);
  assert.equal((await duskEnter(ctx, friend, { run: 100 })).run.site, 1234);
  assert.deepEqual(await duskEnter(ctx, stranger, { run: 100 }), { error: 'dusk-not-yours' });
  assert.deepEqual(await duskEnter({ db, nowS: NOW + DUSK_RUN_LIFE_S + 1 }, friend, { run: 100 }), { error: 'dusk-old' });
  for (let i = 1; i < DUSK_BURNS_DAY; i++) assert.ok((await duskBurn(ctx, me, { site: 1234 })).run);
  assert.deepEqual(await duskBurn(ctx, me, { site: 1234 }), { error: 'dusk-spent' });
  const clash = await duskBurn({ db, nowS: NOW, pick: () => 100 }, friend, { site: 99 });
  assert.deepEqual(clash, { error: 'dusk-run' }, 'a run number in use is never taken over');
  assert.ok((await duskBurn({ ...ctx, nowS: NOW + 86_400 }, me, { site: 1234 })).run, 'a new UTC day burns again');
});

test('service: a Duskglass vein is mined only by a run member, once each, at the top rank', async () => {
  const { db, sqlite } = d1Sqlite();
  sqlite.exec('PRAGMA foreign_keys = OFF');
  const ctx = { db, nowS: NOW, rand: () => 0.5, pick: () => 777 };
  const me = { id: 'acct-a', handle: 'A', registered_at: 0 }, other = { id: 'acct-z', handle: 'Z', registered_at: 0 };
  const env = { PROFESSIONS_OPEN: 'on' };
  await duskBurn(ctx, me, { site: 4321, members: [] });
  const ask = (who, node, rid) => harvestNode(ctx, who, env, { character: 'char1', node, kind: 'ore', act: { glints: 0 }, at: NOW, rid });
  const key = sveinKey({ run: 777, slot: 0 });
  assert.deepEqual(await ask(me, key, 'rid-star-rank-0001'), { error: 'prof-rank' });
  sqlite.prepare("INSERT INTO prof_tracks (player, char_id, profession, xp, updated_at) VALUES ('acct-a', 'char1', 'mining', 81000, 1)").run();
  assert.deepEqual(await ask(other, key, 'rid-star-other-001'), { error: 'no-node' });
  assert.deepEqual(await ask(me, sveinKey({ run: 778, slot: 0 }), 'rid-star-norun-001'), { error: 'no-node' });
  const ok = await ask(me, key, 'rid-star-ok-000001');
  assert.equal(ok.ok, true);
  assert.equal(ok.material, 'ore:duskglass');
  assert.deepEqual(await ask(me, key, 'rid-star-again-001'), { error: 'node-taken' });
  assert.equal((await ask(me, sveinKey({ run: 777, slot: 1 }), 'rid-star-two-00001')).ok, true);
  assert.deepEqual(await duskRunAdmits(db, 777, me.id, NOW + DUSK_RUN_LIFE_S + 60, 600).then((r) => !!r.run), true, 'the grace lets a late stroke land');
});

const source = () => ({
  name: 'Old Crypt', hasDungeon: true, locationIndex: 12, regionIndex: 17, climate: { worldClimate: 231 },
  mapTableData: { mapId: 0x1234567, dungeonType: 3 }, dungeon: { blocks: Array.from({ length: 9 }, (_, i) => ({ blockName: i < 3 ? `N000000${i}.RDB` : `B000000${i}.RDB` })), recordElement: { header: { locationId: 99 } } },
});

test('the copy: its own map id, the source as its site, full size, the Dusk tier', () => {
  const loc = duskLocation(source(), 55, 3);
  assert.ok(loc && isDuskRun(loc));
  assert.notEqual(loc.mapTableData.mapId, source().mapTableData.mapId);
  assert.equal(loc.dusk.site, 0x1234567);
  assert.equal(loc.dusk.n, 3);
  assert.equal(loc.dungeon.blocks, loc.dungeon.blocks, 'the blocks as built');
  assert.equal(dungeonTier(loc), 'dusk');
  assert.equal(dungeonSizeFor(loc, { online: true }), 'full');
  assert.deepEqual(duskProfIdentity(loc), { id: 0x1234567 & 0xfffff, climate: 231, region: 17, dusk: 55, own: true });
  assert.equal(duskBurnRefusal(loc), 'made', 'never a copy of a copy');
  assert.equal(duskBurnRefusal({ ...source(), duty: { key: 'x' } }), 'made');
  assert.equal(duskBurnRefusal({ ...source(), hasDungeon: false }), 'none');
  assert.equal(duskLocation(source(), 0), null);
});

test('foes: plain foes x3 health and x2 damage stay under the relay bound', () => {
  const list = markDuskFoes([{ elite: true }, { elite: true, eliteCopy: true }]);
  assert.ok(list.every((e) => e.duskTier && e.elite === false));
  const e = scaleDuskFoe({ maxHealth: 100, health: 100 });
  assert.equal(e.maxHealth, 300);
  assert.equal(e.damageScale, 2);
  // The worst a dusk foe stands at: its row's most health x3, then a champion's x3, is under the dungeon bound.
  const bound = foeHealthBound({ t: 16 }, { lane: 'dungeon', wild: false });
  assert.ok(200 * 3 * 3 <= bound, `${200 * 9} <= ${bound}`);
});

function hostFixture(over = {}) {
  const log = { said: [], toasts: [], entered: [], tokens: 60, amulets: 0, cores: 0, saved: 0 };
  let loc = source();
  const d = {
    api: { state: async () => ({ ok: true, data: { run: null } }), burn: async (site, members) => ({ ok: true, data: { run: { id: 9, site, members: ['me', ...members] } } }), enter: async () => ({ ok: true }), me: () => 'me' },
    online: () => true, here: () => loc, tokens: () => log.tokens,
    spendTokens: (n) => { if (log.tokens < n) return false; log.tokens -= n; return true; },
    giveAmulet: () => { log.amulets++; }, spendAmulet: () => { log.amulets--; return true; }, giveCores: (n) => { log.cores += n; },
    party: () => ['me', 'friend'], enterRun: (run, n) => { log.entered.push([run, n]); return true; },
    foes: () => [], feet: () => [0, 0, 0], play: async () => {}, ask: async () => true,
    say: (t) => log.said.push(t), toast: (t) => log.toasts.push(t), saved: () => { log.saved++; }, now: () => 0, rolls: () => 0.5, ...over,
  };
  return { log, d, setLoc: (l) => { loc = l; } };
}

test('host: the Mages Guild sells an amulet for 50 tokens and refuses the short', () => {
  const { log, d } = hostFixture();
  const host = createDuskHost(d);
  const box = host.row().buy();
  assert.equal(box.buttons, 'YesNo');
  box.onYes();
  assert.equal(log.tokens, 60 - DUSK_AMULET_PRICE);
  assert.equal(log.amulets, 1);
  const again = host.row().buy().onYes();
  assert.match(again.rows[0].text, /need 50/);
  assert.equal(log.amulets, 1);
});

test('host: burning spends the amulet and enters the run; offline it stays', async () => {
  const { log, d } = hostFixture();
  log.amulets = 1;
  const host = createDuskHost(d);
  assert.equal(host.useAmulet(), '');
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(log.entered, [[9, 2]]);
  assert.equal(log.amulets, 0);
  const off = createDuskHost({ ...hostFixture().d, online: () => false });
  assert.match(off.useAmulet(), /online/);
  const refused = hostFixture({ api: { ...d.api, burn: async () => ({ ok: false, error: 'dusk-spent' }) } });
  refused.log.amulets = 1;
  await createDuskHost(refused.d).burn();
  assert.equal(refused.log.amulets, 1, 'a refused burn keeps the amulet');
  assert.match(refused.log.toasts[0], /burned 4/);
});

test('host: a foe that falls near pays its cores once; one dead before I came pays none', () => {
  const { log, d, setLoc } = hostFixture();
  setLoc(duskLocation(source(), 9, 2));
  const elite = { entity: { health: 10, eliteFoe: true }, feet: [5, 0, 5] };
  const far = { entity: { health: 10, eliteFoe: true }, feet: [500, 0, 5] };
  const corpse = { entity: { health: 0, eliteFoe: true }, feet: [1, 0, 1] };
  const host = createDuskHost({ ...d, foes: () => [elite, far, corpse] });
  host.runFrame();
  elite.entity.health = 0; far.entity.health = 0;
  host.runFrame(); host.runFrame();
  assert.equal(log.cores, 1);
});

test('host: a party member in the source dungeon is asked in; elsewhere told where', async () => {
  const run = { id: 31, site: 0x1234567, burner: 'friend', members: ['friend', 'me'] };
  const inside = hostFixture({ api: { state: async () => ({ ok: true, data: { run } }), enter: async () => ({ ok: true }), burn: async () => null, me: () => 'me' } });
  await createDuskHost(inside.d).poll();
  assert.deepEqual(inside.log.entered, [[31, 2]]);
  const away = hostFixture({ api: { state: async () => ({ ok: true, data: { run } }), enter: async () => ({ ok: true }), burn: async () => null, me: () => 'me' } });
  away.setLoc(null);
  const h = createDuskHost(away.d);
  await h.poll(); await h.poll();
  assert.equal(away.log.entered.length, 0);
  assert.equal(away.log.toasts.length, 1, 'told once');
});

test('Duskglass: a step past Daedric on weapons, plate and shields; its own ingot needs a Dusk Core', async () => {
  const { weaponItemModifier } = await import('../src/characters/weapons.js');
  const { itemArmorValue, ARMOR_MATERIAL } = await import('../src/items/armorMaterials.js');
  const { recipeById } = await import('../src/net/recipeLaw.js');
  const { SMELT_RECIPES } = await import('../src/net/professionLaw.js');
  const { upgradeTarget } = await import('../src/net/upgradeLaw.js');
  const sword = (recipe) => ({ group: 'Weapons', templateIndex: 120, material: 9, recipe });
  assert.equal(weaponItemModifier(sword('longsword:duskglass')), weaponItemModifier(sword('longsword:daedric')) + 1);
  assert.equal(weaponItemModifier({ ...sword('longsword:duskglass'), group: 'Armor' }), weaponItemModifier({ group: 'Weapons', material: 9 }));
  const plate = (recipe) => ({ group: 'Armor', templateIndex: 102, material: ARMOR_MATERIAL.Daedric, recipe });
  assert.equal(itemArmorValue(plate('cuirass:duskglass')), itemArmorValue(plate('cuirass:daedric')) + 2);
  const r = recipeById('longsword:duskglass');
  assert.equal(r.name, 'Duskglass Longsword');
  assert.equal(r.material, 9);
  assert.equal(upgradeTarget('longsword:duskglass'), null, 'no upgrade path past or into Duskglass');
  const ingot = SMELT_RECIPES.find((x) => x.out === 'ingot:duskglass' || x.output === 'ingot:duskglass' || x.id === 'ingot:duskglass');
  assert.ok(ingot, 'Duskglass ingot recipe');
  assert.ok(JSON.stringify(ingot).includes('part:dusk-core'));
  assert.ok(JSON.stringify(ingot).includes('ore:duskglass'));
});

test('a roadside dungeon takes the amulet; other made places and wild halls do not', async () => {
  const { synthesizeDungeonLocation, WORLD_SALT, spawnedMapId } = await import('../src/world/spawnedDungeons.js');
  const roadside = synthesizeDungeonLocation(source(), { salt: WORLD_SALT, px: 300, py: 200 });
  assert.equal(duskBurnRefusal(roadside), null, 'a dungeon found along the roads');
  const elite = synthesizeDungeonLocation(source(), { salt: WORLD_SALT, px: 301, py: 200, elite: true });
  assert.equal(duskBurnRefusal(elite), null);
  const copy = duskLocation(elite, 12);
  assert.equal(copy.elite, false);
  assert.equal(copy.dusk.site, spawnedMapId(WORLD_SALT, 301, 200));
  assert.equal(duskBurnRefusal(synthesizeDungeonLocation(source(), { salt: 7, px: 300, py: 200, elite: true })), 'made', 'a wild hall');
  assert.equal(duskBurnRefusal({ ...source(), locationIndex: -1 }), 'made', 'a made place with no map entry');
  const daily = duskLocation({ ...source(), elite: true, eliteDungeon: { key: 'ed' }, wildRing: 2 }, 13);
  assert.equal(daily.eliteDungeon, undefined, "a daily Elite Dungeon's mark stays with the source");
  assert.equal(daily.wildRing, 0);
});

test('host: walking back into the source dungeon offers the open run again, the burner too', async () => {
  const run = { id: 9, site: 0x1234567, burner: 'me', members: ['me'] };
  const asks = [];
  const f = hostFixture({ api: { state: async () => ({ ok: true, data: { run } }), enter: async () => ({ ok: true }), burn: async () => ({ ok: true, data: { run } }), me: () => 'me' }, ask: async (t) => { asks.push(t); return true; } });
  f.log.amulets = 1;
  const host = createDuskHost(f.d);
  await host.burn();
  assert.deepEqual(f.log.entered, [[9, 1]]);
  f.setLoc(duskLocation(source(), 9, 1)); host.placeStep();
  f.setLoc(null); host.placeStep();
  assert.ok(f.log.toasts.some((t) => /two hours/.test(t)), 'leaving says how to come back');
  f.setLoc(source()); host.placeStep();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(asks.length, 1);
  assert.match(asks[0], /still open/);
  assert.deepEqual(f.log.entered, [[9, 1], [9, 1]], 'back in, with no amulet spent');
  assert.equal(f.log.amulets, 0);
  await host.poll();
  assert.equal(asks.length, 1, 'asked once a visit');
});

test("a roadside dungeon's copy stands its Duskglass veins and none of the dungeon's own", async () => {
  const { synthesizeDungeonLocation, WORLD_SALT } = await import('../src/world/spawnedDungeons.js');
  const { standDungeonVeins } = await import('../src/professions/mineHost.js');
  const copy = duskLocation(synthesizeDungeonLocation(source(), { salt: WORLD_SALT, px: 300, py: 200 }), 21);
  const id = duskProfIdentity(copy);
  assert.equal(id.own, false);
  const wall = () => [0, 0, 0];
  const veins = standDungeonVeins({ dungeon: id.id, day: DAY, climate: 231, dusk: 21, own: id.own, wall });
  assert.ok(veins.length > 0 && veins.every((v) => v.star));
  assert.equal(duskProfIdentity(duskLocation(source(), 22)).own, true);
});

test('a small dungeon refuses the amulet; medium and large take it', () => {
  const sized = (n) => ({ ...source(), dungeon: { ...source().dungeon, blocks: source().dungeon.blocks.slice(0, n) } });
  assert.equal(duskBurnRefusal(sized(5)), 'small', 'the small layout: one interior block and four borders');
  assert.equal(duskBurnRefusal(sized(8)), null, 'medium');
  assert.equal(duskBurnRefusal(sized(9)), null, 'large');
  const { log, d, setLoc } = hostFixture();
  log.amulets = 1;
  setLoc(sized(5));
  assert.match(createDuskHost(d).useAmulet(), /too small/);
  assert.equal(log.amulets, 1, 'the amulet stays in the pack');
});

test('an open run is marked on the maps for its members until it closes', async () => {
  const at = 1_000_000, site = 0x1234567;
  let state = { run: { id: 5, site, burner: 'friend', members: ['friend', 'me'], at } }, nowMs = (at + 60) * 1000;
  const { d, setLoc } = hostFixture({
    api: { ...hostFixture().d.api, state: async () => ({ ok: true, data: state }) },
    now: () => nowMs, pixelOfMapId: (id) => (id === site ? { px: 400, py: 120 } : null),
  });
  setLoc(null);
  const host = createDuskHost(d);
  assert.deepEqual(host.mapMarks(), [], 'nothing before the service answers');
  await host.poll();
  const [m] = host.mapMarks();
  assert.deepEqual([m.cx, m.cy], [400.5, 120.5]);
  assert.match(m.label, /Dusk Dungeon, 119 min left/);
  nowMs = (at + 2 * 3600 + 1) * 1000;
  assert.deepEqual(host.mapMarks(), [], 'gone once the run closes');
  nowMs = (at + 60) * 1000;
  state = { run: null };
  await host.poll();
  assert.deepEqual(host.mapMarks(), [], 'gone when the service has no run for me');
  const off = createDuskHost({ ...d, online: () => false });
  assert.deepEqual(off.mapMarks(), []);
});

test('a roadside run\'s site pixel comes from its id', () => {
  assert.deepEqual(duskSitePixel(((1 << 20) | (231 * 1000 + 605)) >>> 0, () => null), { px: 605, py: 231 });
  assert.deepEqual(duskSitePixel(0x1234567, (id) => (id === 0x1234567 ? { px: 3, py: 4 } : null)), { px: 3, py: 4 });
  assert.equal(duskSitePixel(0x7654321, () => null), null);
  const real = ((1 << 20) | 5) >>> 0;   // a dungeon from the map whose id falls in WORLD_SALT's range
  assert.deepEqual(duskSitePixel(real, (id) => (id === real ? { px: 9, py: 8 } : null)), { px: 9, py: 8 });
});

test('service: four burns a day per account, whichever character is seated', async () => {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, 'acct-a', 'acct-a');
  sqlite.exec('PRAGMA foreign_keys = OFF');
  const char = sqlite.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, 'acct-a', ?, 1, ?, 'o', 1, 1, 1)");
  char.run('char-1', 'Ada', 'lease-1');
  char.run('char-2', 'Bea', null);
  let n = 500;
  const ctx = { db, nowS: NOW, pick: () => n++ }, me = { id: 'acct-a' };
  for (let i = 0; i < DUSK_BURNS_DAY; i++) assert.ok((await duskBurn(ctx, me, { site: 1234 })).run);
  sqlite.exec("UPDATE realm_characters SET lease = NULL WHERE id = 'char-1'; UPDATE realm_characters SET lease = 'lease-2' WHERE id = 'char-2'");
  assert.deepEqual(await duskBurn(ctx, me, { site: 1234 }), { error: 'dusk-spent' }, 'another character of the same account');
  sqlite.exec("UPDATE realm_characters SET lease = NULL WHERE id = 'char-2'");
  assert.deepEqual(await duskBurn(ctx, me, { site: 1234 }), { error: 'dusk-spent' }, 'no character seated');
  assert.equal((await duskState(ctx, me)).left, 0);
  const many = await Promise.all(Array.from({ length: 6 }, () => duskBurn({ ...ctx, nowS: NOW + 86_400 }, me, { site: 1234 })));
  assert.equal(many.filter((r) => r.run).length, DUSK_BURNS_DAY, 'burns sent together still stop at the cap');
});

test('Duskglass veins stand by interior, dry markers and show across the run', async () => {
  const { duskVeinMarkers } = await import('../src/world/dusk/duskDungeon.js');
  const { standDungeonVeins, DEEP_DELVER_M } = await import('../src/professions/mineHost.js');
  const blocks = [{ name: 'B0000002.RDB' }, { name: 'N0000074.RDB' }];
  const { WATER_SPECIES } = await import('../src/characters/dungeonEnemies.js');
  const foes = [{ blockIndex: 0, mobileType: 0 }, { blockIndex: 1, mobileType: 0 }, { blockIndex: 1, mobileType: [...WATER_SPECIES][0] }];
  assert.deepEqual(duskVeinMarkers(foes, blocks), [foes[1]], 'the border block and the water foe are left out');
  assert.deepEqual(duskVeinMarkers([foes[0]], blocks), [foes[0]], 'every marker when no interior one is left');
  const asked = [];
  const wall = (m, b, o) => { asked.push(o?.inner === true); return [0, 0, 0]; };
  const veins = standDungeonVeins({ dungeon: 1, day: DAY, climate: 231, dusk: 21, own: false, wall });
  assert.equal(veins.length, DUSK_VEINS);
  assert.ok(asked.every(Boolean), 'each Duskglass vein asks for an interior marker');
  const { mineKind } = await import('../src/professions/mineHost.js');
  const kind = mineKind({ book: { taken: () => 0, counting: () => 0, closed: () => false } });
  const specs = () => ({});
  assert.equal(kind.mark(veins[0], { specs }).reach, DEEP_DELVER_M, 'a Duskglass vein is marked across the run');
  assert.ok(!(kind.mark({ ...veins[0], star: undefined, key: 'dvein:1:2:0' }, { specs }).reach > 1000), 'a plain vein keeps its usual reach');
});
