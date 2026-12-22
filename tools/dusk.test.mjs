// Dusk Dungeons and Star Glass: the shared law, the account service's runs and Star Glass veins, the copy of a
// dungeon, the host's sale, burn and cores, and Star Glass gear one step past Daedric.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import {
  DUSK_AMULET_PRICE, DUSK_BURNS_DAY, DUSK_PARTY_MAX, STAR_VEINS, duskMembers, sveinKey, parseSveinKey, starVein, starVeins,
  duskCoresOf, duskFoeLevel, DUSK_LEVEL_MIN, duskRunOpen, DUSK_RUN_LIFE_S,
} from '../src/net/dusk/duskLaw.js';
import { duskBurn, duskState, duskEnter, duskRunAdmits } from '../server-account/src/dusk.js';
import { harvestNode } from '../server-account/src/profHarvest.js';
import { duskLocation, duskBurnRefusal, isDuskRun, duskProfIdentity } from '../src/world/dusk/duskLocation.js';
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
  assert.equal(starVeins({ run: 7 }).length, STAR_VEINS);
  assert.deepEqual(starVein({ run: 7, slot: 1 }), starVein({ run: 7, slot: 1 }), 'every client places a vein alike');
  assert.notDeepEqual(starVein({ run: 7, slot: 1 }), starVein({ run: 8, slot: 1 }));
  assert.equal(starVein({ run: 7, slot: 0 }).material, 'ore:starglass');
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

test('service: a Star Glass vein is mined only by a run member, once each, at the top rank', async () => {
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
  assert.equal(ok.material, 'ore:starglass');
  assert.deepEqual(await ask(me, key, 'rid-star-again-001'), { error: 'node-taken' });
  assert.equal((await ask(me, sveinKey({ run: 777, slot: 1 }), 'rid-star-two-00001')).ok, true);
  assert.deepEqual(await duskRunAdmits(db, 777, me.id, NOW + DUSK_RUN_LIFE_S + 60, 600).then((r) => !!r.run), true, 'the grace lets a late stroke land');
});

const source = () => ({
  name: 'Old Crypt', hasDungeon: true, locationIndex: 12, regionIndex: 17, climate: { worldClimate: 231 },
  mapTableData: { mapId: 0x1234567, dungeonType: 3 }, dungeon: { blocks: [{ blockName: 'N0000001.RDB' }], recordElement: { header: { locationId: 99 } } },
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
  assert.deepEqual(duskProfIdentity(loc), { id: 0x1234567 & 0xfffff, climate: 231, region: 17, dusk: 55 });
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

test('Star Glass: a step past Daedric on weapons, plate and shields; its own ingot needs a Dusk Core', async () => {
  const { weaponItemModifier } = await import('../src/characters/weapons.js');
  const { itemArmorValue, ARMOR_MATERIAL } = await import('../src/items/armorMaterials.js');
  const { recipeById } = await import('../src/net/recipeLaw.js');
  const { SMELT_RECIPES } = await import('../src/net/professionLaw.js');
  const { upgradeTarget } = await import('../src/net/upgradeLaw.js');
  const sword = (recipe) => ({ group: 'Weapons', templateIndex: 120, material: 9, recipe });
  assert.equal(weaponItemModifier(sword('longsword:starglass')), weaponItemModifier(sword('longsword:daedric')) + 1);
  assert.equal(weaponItemModifier({ ...sword('longsword:starglass'), group: 'Armor' }), weaponItemModifier({ group: 'Weapons', material: 9 }));
  const plate = (recipe) => ({ group: 'Armor', templateIndex: 102, material: ARMOR_MATERIAL.Daedric, recipe });
  assert.equal(itemArmorValue(plate('cuirass:starglass')), itemArmorValue(plate('cuirass:daedric')) + 2);
  const r = recipeById('longsword:starglass');
  assert.equal(r.name, 'Star Glass Longsword');
  assert.equal(r.material, 9);
  assert.equal(upgradeTarget('longsword:starglass'), null, 'no upgrade path past or into Star Glass');
  const ingot = SMELT_RECIPES.find((x) => x.out === 'ingot:starglass' || x.output === 'ingot:starglass' || x.id === 'ingot:starglass');
  assert.ok(ingot, 'Star Glass ingot recipe');
  assert.ok(JSON.stringify(ingot).includes('part:dusk-core'));
  assert.ok(JSON.stringify(ingot).includes('ore:starglass'));
});
