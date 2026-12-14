// Tests for the forts' people (Forts of Daggerfall phase 3): src/mods/forts/people/fortKinds.js and fortPeopleLaw.js.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  FORT_KINDS, FORT_ARCHIVE_BASE, SOLDIER, HOUND, fortKind, isArcher, isBountyWarden, soldierForRegion, redguardFor, archerFor,
  bandKind, cageBand, fortMix, fortRng, leaderFor, leaderNameFor, FIRST_HIGH_ROCK, FIRST_HAMMERFELL, HAMMERFELL_ARCHER, HIGH_ROCK_ARCHER,
  OUTLAWS, MALE_PRISONERS,
} from '../src/mods/forts/people/fortKinds.js';
import {
  holdersOf, planHasLord, soldierKindOf, soldierSlots, leaderSlot, fortLord, leaderLevel, leaderTrait, leaderSpoils, headPrice, headShards,
  archerPosts, ballistaTowers, crewType, hasKennel, prisonerRoll, townCageRoll, newFortState, fortClear, ageFortState, mergeFacts,
  factsOf, factSite, parseFactSite, garrisonSite, fortRow, REGARRISON_DAYS, FALLEN_RETURN_DAYS, HEAD_PRICE_MIN, HEAD_PRICE_MAX,
  LEADER_LEVEL_MIN, LEADER_LEVEL_MAX,
} from '../src/mods/forts/people/fortPeopleLaw.js';
import { WOD_SITE_RE } from '../src/world/wodShared.js';
import { streetCount } from '../src/mods/forts/people/townSoldiers.js';

const layout = (name) => JSON.parse(fs.readFileSync(new URL(`../vendor/fortsofdaggerfall/Layouts/${name}.json`, import.meta.url), 'utf8'));
const SITES = JSON.parse(fs.readFileSync(new URL('../vendor/fortsofdaggerfall/sites.json', import.meta.url), 'utf8'));

test('every kind has its own pseudo-archive, clear of the archives Bunnyfall uses', () => {
  const archives = new Set();
  for (const k of FORT_KINDS) {
    const kind = fortKind(k.id);
    assert.ok(kind.archive >= FORT_ARCHIVE_BASE && kind.archive < FORT_ARCHIVE_BASE + 1000, `${k.id}`);
    assert.ok(!archives.has(kind.archive));
    archives.add(kind.archive);
  }
  assert.equal(fortKind(1219), null);
});

test('the sprite index covers every kind the hosts spawn', () => {
  const index = JSON.parse(fs.readFileSync(new URL('../public/art/forts-of-daggerfall/index.json', import.meta.url), 'utf8'));
  for (const k of FORT_KINDS) {
    if (OUTLAWS.includes(k.id)) continue;   // outlaws wear the male prisoners' sheets
    const sheet = index[String(k.id)];
    assert.ok(sheet, `sheet for ${k.id}`);
    assert.ok(sheet.f.some(([r]) => r === 30), `${k.id} has a corpse`);
    assert.ok(sheet.f.some(([r]) => r === 15), `${k.id} has an idle record`);
  }
  for (const id of OUTLAWS) assert.ok(MALE_PRISONERS.includes(id - (1481 - 1269)));
});

test('regional soldiers and their archers', () => {
  assert.equal(soldierForRegion('Daggerfall'), SOLDIER.Daggerfall);
  assert.equal(soldierForRegion('Dwynnen'), FIRST_HIGH_ROCK);
  assert.equal(soldierForRegion('Sentinel'), FIRST_HAMMERFELL);
  assert.equal(soldierForRegion('Nowhere'), SOLDIER.Garrison);
  assert.equal(soldierForRegion('Nowhere', true), SOLDIER.Redguard);
  assert.equal(redguardFor('Nowhere'), SOLDIER.Redguard);
  assert.equal(archerFor(SOLDIER.Mages), 0);
  assert.equal(archerFor(SOLDIER.Fighters), 0);
  assert.equal(archerFor(SOLDIER.Vocco), 0);
  assert.equal(archerFor(SOLDIER.Garrison), HIGH_ROCK_ARCHER);
  assert.equal(archerFor(SOLDIER.Redguard), HAMMERFELL_ARCHER);
  assert.ok(isArcher(archerFor(SOLDIER.Daggerfall)));
  assert.ok(isBountyWarden(1522) && isBountyWarden(1525) && !isBountyWarden(1526));
  assert.deepEqual([0, 1, 2, 3].map((i) => bandKind(SOLDIER.Daggerfall, i)).filter(isArcher).length, 1);
  assert.equal(cageBand(SOLDIER.Daggerfall, 3).filter(isArcher).length, 1);
  assert.equal(cageBand(SOLDIER.Daggerfall, 1).filter(isArcher).length, 0);
});

test('per-fort rolls are fixed', () => {
  assert.equal(fortMix('Kennels', 1234), fortMix('Kennels', 1234));
  assert.notEqual(fortMix('Kennels', 1234), fortMix('Kennels', 1235));
  const a = fortRng(7), b = fortRng(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const look = leaderFor(99, false, false);
  assert.equal(leaderFor(99, false, false), look);
  assert.notEqual(look.province, 2, 'a High Rock fort fields no Hammerfell-only leader');
  assert.equal(leaderFor(5, true, false).style, 'warchief');
  assert.match(leaderNameFor(5, leaderFor(5, true, false)), /^Warchief /);
});

test('holders, lords and leader slots from the vendored plans', () => {
  const brig = SITES.find((s) => s.type === 'DungeonKeep' && holdersOf(layout(s.plan)) === 'brigands');
  const plan = layout(brig.plan);
  assert.ok(planHasLord(plan, 'HumanStronghold'));
  assert.equal(planHasLord(plan, 'NoDungeon'), false);
  const slot = leaderSlot(plan, 'HumanStronghold', () => false);
  assert.ok(slot >= 0 && slot < plan.Enemies.length);
  const top = Math.max(...plan.Enemies.map((e) => (Array.isArray(e.Position) ? e.Position[1] : e.Position.y)));
  const p = plan.Enemies[slot].Position;
  assert.equal(Array.isArray(p) ? p[1] : p.y, top, 'with no keep, the highest inhabitant');
  const town = SITES.find((s) => s.type !== 'DungeonKeep');
  assert.equal(leaderSlot(layout(town.plan), 'HumanStronghold', () => false), -1);
  const lord = fortLord(77, plan);
  assert.match(lord.title, /, Bandit Leader$/);
});

test('lord level, trait and spoils', () => {
  assert.equal(leaderLevel(10, false), 12);
  assert.equal(leaderLevel(10, true), 13);
  assert.equal(leaderLevel(0, false), LEADER_LEVEL_MIN);
  assert.equal(leaderLevel(99, true), LEADER_LEVEL_MAX);
  assert.equal(leaderTrait(5, true), 1, 'warchiefs are stalwart');
  for (let id = 0; id < 50; id++) assert.ok(leaderTrait(id, false) >= 0 && leaderTrait(id, false) < 5);
  const sp = leaderSpoils(10, () => 0.1);
  assert.equal(sp.gold, 40 + 150);
  assert.equal(sp.weaponOrArmour, 'weapon');
  assert.equal(sp.potion, true);
  assert.equal(leaderSpoils(10, () => 0.9).weaponOrArmour, null);
});

test('a head\'s bounty stays inside its span, scaled by Mercantile', () => {
  for (let seed = 0; seed < 200; seed += 7) {
    const base = headPrice(seed, 50);
    assert.ok(base >= HEAD_PRICE_MIN && base <= HEAD_PRICE_MAX);
    assert.ok(headPrice(seed, 0) <= base && headPrice(seed, 100) >= base);
    assert.equal(headPrice(seed, 100), Math.round((HEAD_PRICE_MIN + (seed % (HEAD_PRICE_MAX - HEAD_PRICE_MIN + 1))) * 1.25));
    const sh = headShards(seed, false);
    assert.ok(sh >= 3 && sh <= 6);
    assert.equal(headShards(seed, true), sh + 2);
  }
});

test('town forts: soldier slots and kinds', () => {
  const towns = SITES.filter((s) => s.type !== 'DungeonKeep').map((s) => layout(s.plan));
  const manned = towns.filter((p) => soldierSlots(p).length > 0);
  assert.ok(manned.length >= 10, `town forts with residents field soldiers (${manned.length} of ${towns.length}; the rest are merchants and civilians)`);
  const plan = manned[0], slots = soldierSlots(plan);
  for (const i of slots) assert.ok(plan.Decorations[i].Faction && plan.Decorations[i].Faction !== 510);
  assert.deepEqual(soldierSlots({ ...plan, Town: false }), []);
  assert.equal(soldierKindOf({ Special: 'MagesRetreat' }, 'Daggerfall', false), SOLDIER.Mages);
  assert.equal(soldierKindOf({}, 'Daggerfall', false), SOLDIER.Daggerfall);
});

test('archer posts: 2..5 on the walk, at least 10 m apart, and the roof', () => {
  const walk = [];
  for (let i = 0; i < 60; i++) walk.push([Math.cos(i / 10) * 30, 6, Math.sin(i / 10) * 30]);
  const posts = archerPosts(walk, [[1, 9, 1], [-1, 9, -1]], 42);
  const wall = posts.filter((p) => !p.roof);
  assert.ok(wall.length >= 2 && wall.length <= 5);
  for (const a of wall) for (const b of wall) if (a !== b) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) >= 10);
  assert.ok(posts.some((p) => p.roof));
  assert.deepEqual(archerPosts(walk, [], 42), archerPosts(walk, [], 42));
});

test('ballista towers and crews', () => {
  const plan = { MainGateStep: 1, Buildings: [
    { Kind: 40, X: 10, Z: 0, Width: 2, Depth: 2, Step: 1 },
    { Kind: 30, X: 0, Z: 0, Width: 3, Depth: 3 }, { Kind: 31, X: 20, Z: 0, Width: 3, Depth: 3 }, { Kind: 32, X: 50, Z: 50, Width: 3, Depth: 3 },
    { Kind: 33, X: 12, Z: 2, Width: 2, Depth: 2 },
  ] };
  const cell = (x, y, z) => [x, y, z];
  const raider = ballistaTowers(plan, 'brigands', cell);
  assert.equal(raider.length, 2);
  assert.ok(!raider.some((t) => t.X === 50));
  assert.deepEqual(ballistaTowers(plan, 'undead', cell), []);
  assert.deepEqual(ballistaTowers({ ...plan, Scenario: 'Timber' }, 'brigands', cell), []);
  assert.deepEqual(ballistaTowers({ ...plan, Town: true }, 'none', cell), [], 'a town with fewer than four towers');
  assert.equal(crewType('brigands'), 'Barbarian');
  assert.equal(crewType('orcs'), 'Orc');
});

test('kennels, prisoners and the town cage roll the same for every player', () => {
  const plan = { Enemies: [{ Type: 'Barbarian', Position: [0, 0, 0] }] };
  let kennels = 0;
  for (let id = 1; id <= 400; id++) if (hasKennel(id, plan)) kennels++;
  assert.ok(kennels > 140 && kennels < 260, `about half (${kennels})`);
  assert.equal(hasKennel(1, { ...plan, Town: true }), false);
  const cages = [{ id: 'a', places: [[0, 0, 0]] }, { id: 'b', places: [[1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0]] }];
  assert.deepEqual(prisonerRoll(9, plan, cages), prisonerRoll(9, plan, cages));
  let caught = 0;
  for (let id = 1; id <= 200; id++) {
    const r = prisonerRoll(id, plan, cages);
    if (r.length) caught++;
    for (const p of r) assert.ok(cages.some((c) => c.id === p.cage && c.places.includes(p.place)));
  }
  assert.ok(caught > 150, `brigands hold captives about nine forts in ten (${caught})`);
  assert.equal(prisonerRoll(1, { Enemies: [{ Type: 'Zombie' }] }, []).length, 0);
  assert.equal(townCageRoll(3, plan, cages), null, 'a raider fort has no town cage');
  const town = { Town: true };
  const rolls = Array.from({ length: 100 }, (_, id) => townCageRoll(id, town, cages)).filter(Boolean);
  assert.ok(rolls.length > 10 && rolls.length < 45);
  for (const r of rolls) assert.ok(OUTLAWS.includes(r.kind));
});

test('a fort\'s state: the lord\'s death, the regarrison and the fallen', () => {
  const s = { ...newFortState(), slainDay: 100, fallen: { 3: 100 } };
  assert.ok(fortClear(s, 100));
  assert.ok(fortClear(s, 100 + REGARRISON_DAYS - 1));
  assert.ok(!fortClear(s, 100 + REGARRISON_DAYS));
  const back = ageFortState(s, 100 + REGARRISON_DAYS);
  assert.equal(back.slainDay, 0);
  assert.deepEqual(back.fallen, {});
  const t = { ...newFortState(), fallen: { 1: 10, 2: 12 } };
  assert.deepEqual(Object.keys(ageFortState(t, 10 + FALLEN_RETURN_DAYS).fallen), ['2']);
  const kept = ageFortState({ ...newFortState(), slainDay: 5, fallen: { 1: 5 } }, 5 + FALLEN_RETURN_DAYS);
  assert.deepEqual(kept.fallen, { 1: 5 }, 'a cleared fort keeps its dead until the new band');
});

test('facts merge: a dead lord stays dead, an opened cage stays open', () => {
  const cages = ['c1', 'c2', 'c3'];
  const mine = { ...newFortState(), cages: ['c1'] };
  const out = mergeFacts(mine, { slainDay: 40, cageBits: 0b100, hounds: true }, cages, 45);
  assert.equal(out.slainDay, 40);
  assert.deepEqual(out.cages.sort(), ['c1', 'c3']);
  assert.ok(out.houndsLoose);
  assert.equal(mergeFacts(mine, { slainDay: 40, cageBits: 0, hounds: false }, cages, 40 + REGARRISON_DAYS).slainDay, 0, 'a stale death is ignored');
  assert.equal(mergeFacts(mine, { slainDay: 50, cageBits: 0, hounds: false }, cages, 45).slainDay, 0, 'a death from the future is ignored');
  const f = factsOf(out, cages);
  assert.deepEqual(f, { slainDay: 40, cageBits: 0b101, hounds: true });
  const site = factSite(876, 282, f);
  assert.ok(WOD_SITE_RE.test(site));
  assert.deepEqual(parseFactSite(site), { px: 876, py: 282, ...f });
  assert.ok(WOD_SITE_RE.test(garrisonSite(876, 282)));
  assert.equal(parseFactSite(garrisonSite(1, 2)), null);
});

test('enemy rows: archers shoot, hounds bite, the kind\'s archive draws it', () => {
  const base = { maleTexture: 1, femaleTexture: 1, minHealth: 10, maxHealth: 20, primaryAttackAnimFrames2: [1] };
  const k = fortKind(archerFor(SOLDIER.Daggerfall));
  const row = fortRow(base, k, { archer: true, look: null, hound: false, bodius: false, record: 30 });
  assert.equal(row.maleTexture, k.archive);
  assert.deepEqual(row.corpseTexture, { archive: k.archive, record: 30 });
  assert.ok(row.hasRangedAttack1 && row.prefersRanged);
  assert.equal(row.primaryAttackAnimFrames2, undefined);
  const hound = fortRow(base, fortKind(HOUND), { archer: false, look: null, hound: true, bodius: false, record: 30 });
  assert.equal(hound.maxDamage, 7);
  assert.equal(hound.team, 'PlayerEnemy');
  const index = JSON.parse(fs.readFileSync(new URL('../public/art/forts-of-daggerfall/index.json', import.meta.url), 'utf8'));
  for (const id of [...MALE_PRISONERS, ...OUTLAWS]) {
    const r = fortRow(base, fortKind(id), { archer: false, look: null, hound: false, bodius: false, record: 30 });
    const sheet = index[String(OUTLAWS.includes(id) ? id - (1481 - 1269) : id)];
    assert.equal(r.primaryAttackAnimFrames.filter((f) => f >= 0).length, sheet.f.filter(([rec]) => rec === 5).length, `${id} attack frames`);
  }
});

test('town soldiers: 3..10 by the city\'s size', () => {
  assert.equal(streetCount(1), 3);
  assert.equal(streetCount(36), 8);
  assert.equal(streetCount(100), 10);
});

test('fort sprites are drawn as tall as the classic enemy each kind is built on, never taller', async () => {
  const { fortScale } = await import('../src/mods/forts/people/fortArt.js');
  const drawn = (h, s) => h + Math.trunc(h * (s / 256));
  // The Knight's record 0: 115 px at scale -70, 84 px drawn.
  for (const fortHeight of [100, 138, 167]) {
    const s = fortScale(115, -70, fortHeight);
    assert.ok(s && s.width === s.height && s.height < 0);
    assert.ok(Math.abs(drawn(fortHeight, s.height) - 84) <= 1, `${fortHeight} px draws ${drawn(fortHeight, s.height)}`);
  }
  // The hound (42 px) is smaller than the sabre-tooth tiger (80 px at -57) and is not grown.
  assert.equal(fortScale(80, -57, 42), null);
});
