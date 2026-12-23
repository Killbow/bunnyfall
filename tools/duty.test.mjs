// Duty Finder: the matchmaker, the member list, the run's dungeon, its bosses and the drops each fall pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DUTIES, DUTY_DAILY_RUNS, DUTY_PARTY_MAX, dutyOf, dutyMatch, dutyMembers, dutyLayoutRows, dutyBossHealth, dutyRunPixel,
  dutyRunsLeft, dutyRunOk,
} from '../src/net/duty/dutyLaw.js';
import { dutyLocation, dutyBlocks, isDutyRun, dutyHit } from '../src/world/duty/dutyLocation.js';
import { dutyBossSpots, dutyLayoutFoes } from '../src/systems/duty/dutyFoes.js';
import { createDutyHost } from '../src/systems/duty/dutyHost.js';
import { registry } from '../src/bestiary/registry.js';
import { spawnedMapId } from '../src/world/spawnedDungeons.js';

const tk = (id, duty, size, fill, at) => ({ id, duty, size, fill, at });

test('a ticket that does not want filling goes alone at once', () => {
  assert.deepEqual(dutyMatch([tk('a', 'barrow', 2, false, 5)]), [['a']]);
});

test('filling tickets are packed oldest first into groups of exactly four', () => {
  const groups = dutyMatch([tk('a', 'barrow', 2, true, 1), tk('b', 'barrow', 3, true, 2), tk('c', 'barrow', 1, true, 3), tk('d', 'barrow', 1, true, 4)]);
  assert.deepEqual(groups, [['a', 'c', 'd']]);
  assert.equal(groups.flat().includes('b'), false, 'the party of three waits for a single');
});

test('different duties never share a group, and three players alone do not start', () => {
  const groups = dutyMatch([tk('a', 'barrow', 2, true, 1), tk('b', 'ember', 2, true, 2), tk('c', 'barrow', 1, true, 3)]);
  assert.deepEqual(groups, []);
});

test('a bad duty or size is skipped', () => {
  assert.deepEqual(dutyMatch([tk('a', 'nope', 1, false, 1), tk('b', 'barrow', 5, false, 1)]), []);
});

test('member lists: 1 to 4 distinct ids including the leader, leader first', () => {
  const [a, b, c, d, e] = ['acct-a', 'acct-b', 'acct-c', 'acct-d', 'acct-e'];
  assert.deepEqual(dutyMembers([b, a], a), [a, b]);
  assert.equal(dutyMembers([a, a], a), null);
  assert.equal(dutyMembers([b], a), null);
  assert.equal(dutyMembers([a, b, c, d, e], a), null);
  assert.equal(dutyMembers([], a), null);
  assert.equal(dutyMembers(['a b c'], 'a b c'), null, 'ids keep to the account id form');
});

test('daily runs and run numbers', () => {
  assert.equal(DUTY_DAILY_RUNS, 8);
  assert.equal(dutyRunsLeft(0), 8);
  assert.equal(dutyRunsLeft(9), 0);
  assert.equal(dutyRunOk(0), false);
  assert.equal(dutyRunOk(499999), true);
  assert.equal(dutyRunOk(500000), false);
  assert.deepEqual(dutyRunPixel(123456), { px: 456, py: 123 });
});

test('boss health grows with the party and is full for four', () => {
  assert.ok(dutyBossHealth(1000, 1) < dutyBossHealth(1000, 2));
  assert.equal(dutyBossHealth(1000, DUTY_PARTY_MAX), 1000);
  assert.equal(dutyBossHealth(1000, 9), 1000);
});

test('the layout is one row of interior blocks with borders round it', () => {
  const rows = dutyLayoutRows(5);
  assert.deepEqual(rows.slice(0, 5).map((r) => r[0]), [0, 1, 2, 3, 4]);
  assert.equal(rows.length, 5 + 2 + 10);
  const seen = new Set(rows.map(([x, z]) => `${x},${z}`));
  assert.equal(seen.size, rows.length, 'no two blocks share a cell');
});

const template = {
  location: { name: 'Base', regionIndex: 3, regionName: 'R', climate: 1, mapTableData: { mapId: 77, dungeonType: 0 }, exterior: { exteriorData: { locationId: 9 } },
    dungeon: { recordElement: { header: { locationId: 9 } }, blocks: [] } },
  pool: ['N0000001.RDB', 'N0000002.RDB', 'N0000003.RDB', 'N0000004.RDB', 'N0000005.RDB', 'N0000006.RDB'],
  borders: ['B0000001.RDB', 'B0000002.RDB'],
};

test('a run builds the same dungeon on every client, keyed by its run number', () => {
  const a = dutyLocation({ duty: 'barrow', run: 4321, n: 3, template }), b = dutyLocation({ duty: 'barrow', run: 4321, n: 3, template });
  assert.deepEqual(a, b);
  assert.equal(a.mapTableData.mapId, spawnedMapId(40, 321, 4));
  assert.ok(isDutyRun(a));
  assert.equal(a.duty.n, 3);
  const inner = a.dungeon.blocks.slice(0, 5).map((x) => x.blockName);
  assert.equal(new Set(inner).size, 5, 'each interior block once');
  assert.ok(a.dungeon.blocks[0].isStartingBlock);
  assert.equal(dutyLocation({ duty: 'barrow', run: 0, template }), null);
  assert.equal(dutyLocation({ duty: 'nope', run: 5, template }), null);
  assert.equal(dutyHit(a, {}).group, 'duty:4321');
  const other = dutyBlocks(template, dutyOf('ember')).slice(0, 5).map((x) => x.blockName);
  assert.equal(other.length, 5);
});

test('each boss takes the hostile layout foe nearest its own block', () => {
  const loc = dutyLocation({ duty: 'barrow', run: 99, n: 4, template });
  const list = [];
  for (let blk = 0; blk < 5; blk++) {
    list.push({ x: blk * 2048 + 100, z: 100, blockIndex: blk, mobileType: 1 });
    list.push({ x: blk * 2048 + 1024, z: 1024, blockIndex: blk, mobileType: 1 });
    list.push({ x: blk * 2048 + 1030, z: 1024, blockIndex: blk, mobileType: 1, reaction: 'passive' });
  }
  const spots = dutyBossSpots(loc, list, loc.dungeon.blocks);
  const bosses = dutyOf('barrow').bosses.filter((b) => registry.on(registry.bySlug(b.slug)));
  assert.equal(spots.length, bosses.length);
  for (const s of spots) assert.equal(list[s.at].reaction, undefined);
  dutyLayoutFoes(loc, list);
  const marked = list.filter((e) => e.dutyBoss);
  assert.equal(marked.length, bosses.length);
  for (const e of marked) assert.equal(e.mobileType, registry.bySlug(e.dutyBoss).id);
});

test('the Breach stands its three bosses, each in its own block', () => {
  const loc = dutyLocation({ duty: 'breach', run: 4242, n: 4, template });
  assert.ok(isDutyRun(loc));
  const list = [];
  for (let blk = 0; blk < 5; blk++) {
    list.push({ x: blk * 2048 + 300, z: 300, blockIndex: blk, mobileType: 1 });
    list.push({ x: blk * 2048 + 1000, z: 1000, blockIndex: blk, mobileType: 1 });
  }
  const spots = dutyBossSpots(loc, list, loc.dungeon.blocks);
  assert.deepEqual(spots.map((s) => s.slug), ['breach-wall-warden', 'breach-lampless-abbess', 'breach-long-shadow']);
  assert.deepEqual(spots.map((s) => list[s.at].blockIndex), dutyOf('breach').bosses.map((b) => b.block));
  for (const s of spots) assert.equal(s.level, registry.bySlug(s.slug).body.level[1]);
  dutyLayoutFoes(loc, list);
  assert.deepEqual(list.filter((e) => e.dutyBoss).map((e) => e.mobileType), [3250, 3251, 3252]);
});

test('every duty boss is a shipped bestiary file', () => {
  for (const d of DUTIES) for (const b of d.bosses) assert.ok(registry.bySlug(b.slug), b.slug);
});

function hostWith({ inRun = true } = {}) {
  const said = [], spoils = [], store = new Map();
  const boss = { entity: { dutyBoss: 'duty-grave-warden', health: 100, maxHealth: 100, kitPhase: 0 }, ai: { feet: [1, 0, 1] }, dead: false };
  const loc = dutyLocation({ duty: 'barrow', run: 7, n: 2, template });
  const host = createDutyHost({
    api: { state: async () => ({ ok: true, data: {} }) }, me: () => 'me', party: () => null, say: (s) => said.push(s), ask: () => {},
    enter: () => true, leave: () => true, inRun: () => (inRun ? loc : null), ctx: () => ({ foes: [boss], isPuppetFoe: () => true }),
    feet: () => [0, 0, 0], spoils: (duty, last) => { spoils.push([duty.key, last]); return 3; },
    store: { get: (k) => store.get(k) ?? null, set: (k, v) => store.set(k, v) }, nameOf: (s) => s, now: () => 0,
  });
  return { host, boss, said, spoils };
}

test('a boss seen standing pays its drops once when it falls', () => {
  const { host, boss, spoils } = hostWith();
  host.indoorFrame();
  boss.entity.health = 0; boss.dead = true;
  host.indoorFrame(); host.indoorFrame();
  assert.deepEqual(spoils, [['barrow', false]]);
});

test('a boss already dead when the player arrives pays nothing', () => {
  const { host, boss, spoils } = hostWith();
  boss.entity.health = 0; boss.dead = true;
  host.indoorFrame();
  assert.deepEqual(spoils, []);
});

function runnerWith({ slug = 'duty-weeping-bride', n = 4, present = 1 } = {}) {
  const file = registry.bySlug(slug);
  const top = file.body.health[1];
  const boss = { entity: { dutyBoss: slug, health: dutyBossHealth(top, n), maxHealth: dutyBossHealth(top, n), kitPhase: 0 }, ai: { feet: [1, 0, 1], target: null }, dead: false };
  const loc = dutyLocation({ duty: 'barrow', run: 9, n, template });
  const spawned = [], who = { present, puppet: false };
  const host = createDutyHost({
    api: { state: async () => ({ ok: true, data: {} }) }, me: () => 'me', party: () => null, say: () => {}, ask: () => {},
    enter: () => true, leave: () => true, inRun: () => loc,
    ctx: () => ({ foes: [boss], isPuppetFoe: () => who.puppet, spawnLooseFoe: (type) => { spawned.push(type); return null; } }),
    feet: () => [0, 0, 0], present: () => who.present, spoils: () => 0,
    store: { get: () => null, set: () => {} }, nameOf: (s) => s, now: () => 0,
  });
  return { host, boss, top, spawned, who, file };
}

test('a duty boss pulled by one player of four matched takes one player\'s health, and keeps it for the fight', () => {
  const { host, boss, top, who } = runnerWith({ n: 4, present: 1 });
  host.indoorFrame();
  assert.equal(boss.entity.maxHealth, dutyBossHealth(top, 4), 'unchanged before the pull');
  boss.ai.target = {};
  host.indoorFrame();
  assert.equal(boss.entity.maxHealth, dutyBossHealth(top, 1));
  assert.equal(boss.entity.health, dutyBossHealth(top, 1));
  who.present = 4;
  host.indoorFrame();
  assert.equal(boss.entity.maxHealth, dutyBossHealth(top, 1), 'a late arrival does not change a pulled boss');
});

test('two players inside, two who declined: the boss is scaled for two, and a wound before the pull carries over', () => {
  const { host, boss, top } = runnerWith({ n: 4, present: 2 });
  boss.entity.health -= 50;
  host.indoorFrame();
  assert.equal(boss.entity.maxHealth, dutyBossHealth(top, 2));
  assert.equal(boss.entity.health, dutyBossHealth(top, 2) - 50);
});

test('a hit that crosses two phases stands both phases\' adds', () => {
  const { host, boss, spawned } = runnerWith({ n: 1, present: 1 });
  boss.ai.target = {};
  host.indoorFrame();
  boss.entity.health = 1;
  host.indoorFrame();
  assert.equal(boss.entity.kitPhase, 2);
  const adds = dutyOf('barrow').bosses.find((b) => b.slug === 'duty-weeping-bride').adds;
  assert.deepEqual(spawned, adds.flatMap(([type, count]) => Array(count).fill(type)));
});

test('a copy handed over mid-fight keeps its health and does not replay the adds of a phase already played', () => {
  const { host, boss, top, spawned, who } = runnerWith({ n: 2, present: 3 });
  who.puppet = true;
  host.indoorFrame();
  boss.entity.health = Math.round(boss.entity.maxHealth * 0.6);
  const before = boss.entity.maxHealth;
  host.indoorFrame();
  assert.equal(boss.entity.kitPhase, 1, 'the copy followed the runner into phase one');
  who.puppet = false;
  host.indoorFrame();
  assert.equal(boss.entity.maxHealth, before, 'no rescale on hand-over');
  assert.notEqual(before, dutyBossHealth(top, 3));
  assert.deepEqual(spawned, [], 'phase one\'s adds were the old runner\'s');
});

test('a duty boss takes blows whole: its health already follows the players in the run, so party toughness does not divide them', async () => {
  const { applyFoeDamage, FOE_DOOR_DUNGEON } = await import('../src/combat/core/foeDoor.js');
  const door = { mode: FOE_DOOR_DUNGEON, now: () => 1000, between: () => false, tough: () => true, fightN: () => 4 };
  const stand = (extra) => ({ mobileType: 0, entity: { level: 10, health: 1e5, maxHealth: 1e5, ...extra }, ai: { feet: [0, 0, 0] } });
  const plain = stand({}), boss = stand({ dutyBoss: 'duty-grave-warden' });
  const blow = { fromPlayer: false, bypassShield: false, kind: 'melee', peer: true, peerId: 'p2' };
  applyFoeDamage(plain, 100, blow, door);
  applyFoeDamage(boss, 100, blow, door);
  assert.equal(1e5 - plain.entity.health, 40, 'a shared foe fought by four takes 100 / 2.5');
  assert.equal(1e5 - boss.entity.health, 100, 'a duty boss takes the blow whole');
});
