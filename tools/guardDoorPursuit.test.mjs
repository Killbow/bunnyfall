import assert from 'node:assert/strict';
import test from 'node:test';
import { createCityGuards } from '../src/characters/cityGuards.js';
import { PLAYER_TARGET } from '../src/characters/enemyTargets.js';
import { Collider } from '../src/player/collider.js';
import { exteriorArrival, interiorArrival } from '../src/player/enterExit.js';
import { identity } from '../src/world/mat4.js';

const texture = { getSize: () => ({ width: 48, height: 72 }), getScale: () => ({ width: 0, height: 0 }), getFrameCount: () => 1 };
const settle = () => new Promise((resolve) => setImmediate(resolve));
const wanted = () => ({ level: 1, health: 100, crimeCommitted: 4, stats: { luck: 50 }, items: [] });
const door = (x, z, nx, nz) => ({ matrix: identity(), centre: { x, y: 1, z }, normal: { x: nx, y: 0, z: nz } });

function watch(playerEntity, opts = {}) {
  const renderer = { createBillboardBatch: () => ({}), destroyBillboardBatch() {}, textures: new Map() };
  const career = new Uint8Array(100);
  career[50] = 8;
  return createCityGuards({
    renderer, collider: new Collider(() => 0), fetchBytes: async () => career, getTexture: async () => texture,
    uploadRecordFrame() {}, playerEntity, currentMinute: () => 0, wantNpcBodies: () => false, ...opts,
  });
}

test('only pursuers with a fresh view follow indoors, and the selected entrance opens after two seconds', async () => {
  const player = wanted();
  const collider = new Collider(() => 0);
  collider.addMesh('wall', [2, 0, -1, 2, 3, -1, 2, 3, 1, 2, 0, 1], [0, 1, 2, 0, 2, 3], identity());
  const street = watch(player, { collider });
  const room = watch(player, { playerInside: true });
  const seen = await street.spawnCityGuard([0, 0, -4], 0, [0, 0, 0]);
  const blocked = await street.spawnCityGuard([4, 0, 0], -Math.PI / 2, [0, 0, 0]);
  blocked.ai.inSight = true;
  seen.ai.giveUpTimer = 104;
  seen.entity.health = 3;
  const followers = street.doorPursuers([0, 0, 0]);
  assert.equal(followers.length, 1);

  const arrival = interiorArrival([20, 1, 0], [], [door(0, 0, 0, 1), door(20, 0, -1, 0)], () => true);
  const entry = [arrival.feet[0], 0, arrival.feet[2]];
  room.followThroughDoor(followers, entry, arrival.normal);
  const hidden = [70, 0, 70];
  room.update(1.99, hidden, hidden);
  await settle();
  assert.equal(room.activeCount(), 0);
  assert.equal(street.activeCount(), 2);
  room.update(0.01, hidden, hidden);
  await settle();
  assert.equal(room.activeCount(), 1);
  assert.equal(street.activeCount(), 1);
  assert.equal(blocked.dead, false);
  const [guard] = room.guards;
  assert.equal(guard.entity, seen.entity);
  assert.equal(guard.entity.health, 3);
  assert.equal(guard.ai.giveUpTimer, 104);
  assert.equal(guard.ai.target, PLAYER_TARGET);
  assert.deepEqual(guard.ai.lastKnownTargetPos, entry);
  assert.ok(Math.hypot(guard.ai.feet[0] - entry[0], guard.ai.feet[2] - entry[2]) < 1);
});

test('an indoor guard follows out without seeing the player, even after the room unloads', async () => {
  const player = wanted();
  const room = watch(player, { playerInside: true });
  const street = watch(player);
  const guard = await room.spawnCityGuard([0, 0, 0], Math.PI, [0, 0, 6]);
  guard.ai.inSight = false;
  assert.equal(room.doorPursuers([0, 0, 6]).length, 0);
  const followers = room.doorPursuers();
  room.clearLive();

  const arrival = exteriorArrival([50, 1, 0], [door(0, 0, 1, 0), door(50, 0, 0, -1)]);
  const exit = [arrival.feet[0], 0, arrival.feet[2]];
  street.followThroughDoor(followers, exit, arrival.normal);
  street.update(2, exit, exit);
  await settle();
  assert.equal(street.activeCount(), 1);
  assert.equal(street.guards[0].entity, guard.entity);
  assert.ok(street.guards[0].ai.feet[0] > 48 && street.guards[0].ai.feet[2] < 0);
  assert.ok(Math.hypot(street.guards[0].ai.feet[0] - exit[0], street.guards[0].ai.feet[2] - exit[2]) >= 0.8);
});

test('a later transition cancels a pending and a loading arrival', async () => {
  const player = wanted();
  const source = watch(player);
  await source.spawnCityGuard([0, 0, -4], 0, [0, 0, 0]);
  const followers = source.doorPursuers([0, 0, 0]);
  let loaded;
  const room = watch(player, { getTexture: () => new Promise((resolve) => { loaded = resolve; }) });
  const entry = [0, 0, 0], normal = [0, 0, 1], elsewhere = [10, 0, 10];
  room.followThroughDoor(followers, entry, normal);
  room.update(1, elsewhere, elsewhere);
  room.cancelDoorPursuit();
  room.update(2, elsewhere, elsewhere);
  await settle();
  assert.equal(loaded, undefined);

  room.followThroughDoor(followers, entry, normal);
  room.update(2, elsewhere, elsewhere);
  await settle();
  room.clearLive();
  loaded(texture);
  await settle();
  assert.equal(room.activeCount(), 0);
  assert.equal(source.activeCount(), 1);
});

test('a companion\'s blow on a guard lands through the ally damage budget', async () => {
  const street = watch(wanted());
  const guard = await street.spawnCityGuard([0, 0, -4], 0, [0, 0, 0]);
  const ally = { companion: 0, entity: { level: 10, team: 'PlayerAlly' }, ai: { feet: [0, 0, 0] } };
  const before = guard.entity.health;
  guard.hurtFromFoe(5, [0, 0, -1], ally);
  guard.hurtFromFoe(5, [0, 0, -1], ally);
  assert.ok(guard.entity.health < before);
});
