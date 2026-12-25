// Duty Finder: the matchmaker, the member list, the run's hall, its bosses, the stage of each fight and the drops each fall pays.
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
import { dutyHall, hallSpaces, hallRoute, floorAt, hallOpening, HALL_SIDE, HALL_BLOCKS } from '../src/world/duty/dutyHall.js';
import { dutyHallBlocks, dutyHallModel, dutyHallRows } from '../src/world/duty/dutyHallModel.js';
import { createDutyStage, GATE_SHUT_DELAY_S, HAZARD_FIRST_S, GATE_BUCKET } from '../src/systems/duty/dutyStage.js';
import { DUTY_STAGES } from '../src/systems/duty/dutyScripts.js';
import { hazardZones, hazardRand, hazardSeed, HAZARDS } from '../src/systems/duty/dutyHazards.js';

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
  assert.ok(a.duty.hall);
  assert.deepEqual(a.dungeon.blocks.map((x) => x.blockName), dutyHallRows('barrow').map((x) => x.blockName));
  assert.equal(new Set(a.dungeon.blocks.map((x) => x.blockName)).size, HALL_BLOCKS, 'each hall block once');
  assert.ok(a.dungeon.blocks[0].isStartingBlock);
  assert.equal(dutyLocation({ duty: 'barrow', run: 0, template }), null);
  assert.equal(dutyLocation({ duty: 'nope', run: 5, template }), null);
  assert.equal(dutyHit(a, {}).group, 'duty:4321');
  const other = dutyBlocks(template, dutyOf('ember')).slice(0, 5).map((x) => x.blockName);
  assert.equal(other.length, 5);
});

test('each hall is one way with turns: every space meets the next on a shared wall, at the same floor, through an opening that fits both', () => {
  for (const d of DUTIES) {
    const spaces = hallSpaces(d.key), route = hallRoute(d.key);
    assert.equal(new Set(route.map((r) => `${r.gx},${r.gz}`)).size, HALL_BLOCKS, `${d.key}: no two blocks in one cell`);
    assert.ok(route.slice(1, 4).some((r) => r.exit !== 'E'), `${d.key} turns somewhere`);
    for (let i = 0; i + 1 < spaces.length; i++) {
      const a = spaces[i], b = spaces[i + 1], o = hallOpening(a, b);
      const touch = o.axis === 'x' ? [a.x0, a.x1].includes(o.at) && [b.x0, b.x1].includes(o.at) : [a.z0, a.z1].includes(o.at) && [b.z0, b.z1].includes(o.at);
      assert.ok(touch, `${d.key}: ${a.id} meets ${b.id}`);
      const m = (o.lo + o.hi) / 2, pa = o.axis === 'x' ? [o.at, m] : [m, o.at];
      assert.ok(Math.abs(floorAt(a, pa[0], pa[1]) - floorAt(b, pa[0], pa[1])) < 1e-6, `${d.key}: ${a.id} and ${b.id} share a floor`);
      assert.ok(o.hi - o.lo >= 3.9 && o.h >= 3.5, `${d.key}: ${a.id} to ${b.id} is wide and high enough to walk`);
      for (const s of [a, b]) {
        const lo = o.axis === 'x' ? s.z0 : s.x0, hi = o.axis === 'x' ? s.z1 : s.x1;
        assert.ok(o.lo >= lo + s.chamfer - 1e-6 && o.hi <= hi - s.chamfer + 1e-6, `the opening fits ${s.id}'s straight wall`);
      }
    }
    for (const s of spaces) {
      const r = route[s.block], x0 = r.gx * HALL_SIDE, z0 = r.gz * HALL_SIDE;
      assert.ok(s.x0 >= x0 - 1e-6 && s.x1 <= x0 + HALL_SIDE + 1e-6 && s.z0 >= z0 - 1e-6 && s.z1 <= z0 + HALL_SIDE + 1e-6, `${d.key}: ${s.id} stays in its block`);
    }
    // No two spaces overlap.
    for (let i = 0; i < spaces.length; i++) for (let j = i + 1; j < spaces.length; j++) {
      const a = spaces[i], b = spaces[j];
      assert.ok(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) < 1e-6 || Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) < 1e-6, `${d.key}: ${a.id} and ${b.id} overlap`);
    }
  }
});

test('each duty\'s three arenas stand in the bosses\' blocks, with each boss inside its arena and clear of the pillars', () => {
  for (const d of DUTIES) {
    const hall = dutyHall(d.key);
    assert.deepEqual(hall.arenas.map((a) => a.block), d.bosses.map((b) => b.block), d.key);
    assert.deepEqual(hall.arenas.map((a) => a.slug), d.bosses.map((b) => b.slug));
    assert.equal(hall.arenas.filter((a) => a.last).length, 1);
    assert.equal(hall.arenas.at(-1).exit, null, 'the last arena is the end of the hall');
    for (const a of hall.arenas) {
      assert.ok(Math.abs(a.boss[0] - a.centre[0]) < a.half[0] - 2 && Math.abs(a.boss[2] - a.centre[2]) < a.half[1] - 2);
      const s = hallSpaces(d.key).find((x) => x.kind === 'arena' && x.block === a.block);
      for (const [x, z, w] of s.pillars) assert.ok(Math.hypot(a.boss[0] - x, a.boss[2] - z) > w + 3);
    }
    assert.ok(hall.foes.length >= 12, 'foes stand in the rooms between');
  }
});

test('the hall\'s made blocks answer by name; block 0 holds the start and the way out; every block draws', () => {
  const real = { getBlockIndex: () => -1, getBlock: () => null };
  const bf = dutyHallBlocks(real);
  for (const [k, d] of DUTIES.entries()) {
    for (const [b, row] of dutyHallRows(d.key).entries()) {
      const blk = bf.getBlock(bf.getBlockIndex(row.blockName));
      assert.ok(blk?.rdbBlock, row.blockName);
      const objs = blk.rdbBlock.objectRootList[0].rdbObjects;
      const starts = objs.filter((o) => o.type === 3 && o.resources.flatResource.textureArchive === 199 && o.resources.flatResource.textureRecord === 10);
      const exits = objs.filter((o) => o.type === 1 && blk.rdbBlock.modelReferenceList[o.resources.modelResource.modelIndex].modelIdNum === 70300);
      assert.equal(starts.length, b === 0 ? 1 : 0);
      assert.equal(exits.length, b === 0 ? 1 : 0);
      const m = dutyHallModel(d.key, b);
      const own = new Set(hallSpaces(d.key).flatMap((s) => [s.wall.a, s.floor.a, s.ceiling.a]));
      assert.ok(m.indices.length > 0 && m.subMeshes.some((sm) => own.has(sm.textureArchive)), `${d.key} block ${b} draws in its duty's stone`);
      assert.ok(m.subMeshes.every((sm) => ![119, 120, 122, 123, 124, 168].includes(sm.textureArchive)), 'no picture is swapped by the dungeon table');
    }
    assert.equal(bf.getBlockIndex('N0000001.RDB'), -1, 'any other name goes to the real file');
    void k;
  }
});

test('in a hall run each boss is added at its arena\'s spot; the older row put it on the layout foe nearest its block', () => {
  const loc = dutyLocation({ duty: 'barrow', run: 99, n: 4, template });
  const list = [{ x: 1, z: 1, blockIndex: 0, mobileType: 1 }];
  dutyLayoutFoes(loc, list);
  const bosses = list.filter((e) => e.dutyBoss);
  assert.equal(list.length, 1 + bosses.length);
  assert.deepEqual(bosses.map((e) => [e.x, e.z, e.blockIndex]), dutyHall('barrow').arenas.map((a) => [a.boss[0], a.boss[2], a.block]));
  for (const e of bosses) assert.equal(e.mobileType, registry.bySlug(e.dutyBoss).id);
  assert.equal(new Set(bosses.map((e) => e.loadID)).size, bosses.length);

  const old = { ...loc, duty: { ...loc.duty, hall: false }, dungeon: { ...loc.dungeon, blocks: dutyBlocks(template, dutyOf('barrow')) } };
  const rows = [];
  for (let blk = 0; blk < 5; blk++) {
    rows.push({ x: blk * HALL_SIDE + 2, z: 2, blockIndex: blk, mobileType: 1 });
    rows.push({ x: blk * HALL_SIDE + 25, z: 25, blockIndex: blk, mobileType: 1 });
    rows.push({ x: blk * HALL_SIDE + 25.2, z: 25, blockIndex: blk, mobileType: 1, reaction: 'passive' });
  }
  const spots = dutyBossSpots(old, rows, old.dungeon.blocks);
  assert.deepEqual(spots.map((s) => rows[s.at].blockIndex), dutyOf('barrow').bosses.map((b) => b.block));
  for (const s of spots) assert.equal(rows[s.at].reaction, undefined);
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
  boss.entity.health = Math.round(boss.entity.maxHealth * 0.55);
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

// The stage: gates, the show and the hazards, with a made boss and the show and zones written down.
function stageWith({ slug = 'duty-grave-warden', me = [70, -1.6, 25.6] } = {}) {
  const loc = dutyLocation({ duty: 'barrow', run: 31, n: 4, template });
  const hall = dutyHall('barrow');
  const said = [], hurts = [], shows = [], zones = [], walls = { n: 0 };
  let t = 100;
  const foes = hall.arenas.map((a) => ({ entity: { dutyBoss: a.slug, health: 100, maxHealth: 100, kitPhase: 0 }, ai: { feet: [...a.boss], target: null }, dead: false }));
  const ctx = {
    foes, dynamicDraws: [], exitDoors: [], addTeardown: () => {}, addActivationNamer: () => {},
    collider: { addMesh: (b) => { if (b === GATE_BUCKET) walls.n++; }, removeBucket: (b) => { if (b === GATE_BUCKET) walls.n = 0; } },
  };
  const who = { me };
  const stage = createDutyStage({
    say: (x) => said.push(x), hurt: (k) => hurts.push(k), nameOf: (s) => s, now: () => t, leave: () => said.push('LEFT'),
    show: (o) => { const s = { o, opened: 0, moments: [], wins: [], closed: false, open() { this.opened++; }, moment(_t, m) { this.moments.push(m.main); }, win(_t, m) { this.wins.push(m.main); }, frame() {}, close() { this.closed = true; } }; shows.push(s); return s; },
    zones: ({ onLand }) => ({ add: (z) => zones.push(z), frame() {}, clear() { zones.length = 0; }, get count() { return zones.length; }, onLand }),
  });
  const frame = (dt = 0.5) => { t += dt; stage.frame(loc, ctx, who.me, dt); };
  void slug;
  return { stage, frame, foes, ctx, said, hurts, shows, zones, walls, who, hall, advance: (s) => { t += s; } };
}

test('the gate ahead stays shut while its boss stands and opens when it falls; the last boss opens the way out', () => {
  const S = stageWith({ me: [10, 0, 25.6] });
  for (let k = 0; k < 6; k++) S.frame();
  const st = S.stage.state();
  assert.deepEqual(st.map((a) => a.exit?.solid ?? null), [true, true, null]);
  assert.deepEqual(st.map((a) => a.entry.solid), [false, false, false], 'nothing behind you shuts before a fight');
  S.foes[0].entity.health = 0;
  for (let k = 0; k < 6; k++) S.frame();
  assert.equal(S.stage.state()[0].exit.solid, false);
  assert.equal(S.stage.portalOpen(), false);
  S.foes[1].entity.health = 0; S.foes[2].entity.health = 0;
  for (let k = 0; k < 6; k++) S.frame();
  assert.ok(S.stage.portalOpen());
  assert.equal(S.ctx.exitDoors.length, 1, 'the way out is an exit door at the end of the hall');
  S.who.me = [...S.hall.portal];
  S.frame();
  assert.ok(S.said.includes('LEFT'), 'walking into the rift leaves the duty');
});

test('a pulled boss with you inside shuts the gate behind you after a moment, plays its title card once, and throws its hazards on time', () => {
  const S = stageWith();
  S.frame();
  assert.equal(S.shows.length, 1, 'walking in brings the show');
  assert.equal(S.shows[0].opened, 1, 'and its title card');
  S.foes[0].ai.target = {};
  S.frame(0.5);
  assert.equal(S.stage.state()[0].entry.solid, false, 'not shut at once');
  for (let k = 0; k < Math.ceil(GATE_SHUT_DELAY_S / 0.5) + 4; k++) S.frame(0.5);
  assert.equal(S.stage.state()[0].entry.solid, true);
  assert.ok(S.walls.n > 0, 'a shut gate is a wall');
  for (let k = 0; k < Math.ceil(HAZARD_FIRST_S / 0.5) + 2; k++) S.frame(0.5);
  assert.ok(S.zones.length > 0, 'the first hazard lands within the first seconds');
  S.foes[0].entity.health = 40; S.foes[0].entity.kitPhase = 1;
  S.frame();
  assert.equal(S.shows[0].moments.length, 1, 'a new phase has its line');
  S.foes[0].entity.health = 0;
  S.frame();
  assert.equal(S.shows[0].wins.length, 1);
  for (let k = 0; k < 6; k++) S.frame();
  assert.equal(S.stage.state()[0].entry.solid, false, 'the gate behind opens with the boss down');
  assert.equal(S.stage.state()[0].exit.solid, false);
});

test('a player outside the arena is never shut out by someone else\'s fight', () => {
  const S = stageWith({ me: [40, 0, 25.6] });
  S.foes[0].ai.target = {};
  S.foes[0].entity.health = 90;
  for (let k = 0; k < 12; k++) S.frame(0.5);
  assert.equal(S.stage.state()[0].entry.solid, false);
});

test('a hazard beat lays the same zones on every client, and the haven always leaves safe ground inside the arena', () => {
  const a = dutyHall('barrow').arenas[2];
  for (const p of Object.keys(HAZARDS)) {
    const one = hazardZones(p, a, a.boss, { me: null, peers: [] }, hazardRand(hazardSeed(7, a.slug, 1, 3, p)));
    const two = hazardZones(p, a, a.boss, { me: null, peers: [] }, hazardRand(hazardSeed(7, a.slug, 1, 3, p)));
    assert.deepEqual(one, two, p);
  }
  const zs = hazardZones('haven', a, a.boss, { me: null, peers: [] }, hazardRand(5));
  const safe = zs.filter((z) => z.id.startsWith('safe'));
  assert.equal(safe.length, HAZARDS.haven.n);
  for (const z of safe) assert.ok(Math.abs(z.at[0] - a.centre[0]) < a.half[0] && Math.abs(z.at[1] - a.centre[2]) < a.half[1]);
});

test('every duty boss has a stage whose phases cover its file\'s phases and name only known hazards', () => {
  for (const d of DUTIES) for (const b of d.bosses) {
    const st = DUTY_STAGES[b.slug], file = registry.bySlug(b.slug);
    assert.ok(st, b.slug);
    assert.ok(st.phases.length >= 1 + (file.boss?.phases?.length ?? 0), `${b.slug} has a stage for every phase`);
    for (const ph of st.phases) for (const [p, every] of ph.hazards) assert.ok(HAZARDS[p] && every >= 6, `${b.slug}: ${p}`);
  }
});

test('each duty has its own set piece: a sunk first hall (water, lava or a chasm) with firm ground from door to door; only lava burns', async () => {
  const { pitParts } = await import('../src/world/duty/dutyHall.js');
  const kinds = {};
  for (const d of DUTIES) {
    const hall = dutyHall(d.key), r1 = hall.spaces.find((s) => s.id === 'r1');
    assert.ok(r1.pit, `${d.key} has a set piece`);
    kinds[d.key] = r1.pit.kind;
    const parts = pitParts(r1);
    if (r1.pit.kind !== 'water') {
      assert.ok(parts.walk && parts.walk[3] - parts.walk[2] >= 2.4, `${d.key}: a walkway at least 2.4 m wide crosses the ${r1.pit.kind}`);
      assert.equal(parts.walk[0], parts.landings[0][1]); assert.equal(parts.walk[1], parts.landings[1][0]);
      for (const f of hall.foes) {
        const u = r1.axis === 'x' ? f.x : f.z, v = r1.axis === 'x' ? f.z : f.x, [a, b] = [parts.walk[0], parts.walk[1]];
        if (u > a && u < b && (r1.axis === 'x' ? f.z > r1.z0 && f.z < r1.z1 : f.x > r1.x0 && f.x < r1.x1)) assert.ok(v >= parts.walk[2] && v <= parts.walk[3], `${d.key}: no foe stands over the ${r1.pit.kind}`);
      }
    }
    assert.equal(hall.burns.length > 0, r1.pit.kind === 'lava');
    assert.ok(hall.spaces.some((s) => s.lantern > 0 || s.gallery), `${d.key} has a lifted vault or a gallery`);
  }
  assert.deepEqual(kinds, { barrow: 'water', orcstone: 'void', ember: 'lava', breach: 'void' });
});
