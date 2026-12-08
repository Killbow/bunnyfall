// A party member's blows on an enemy this client runs, through the real outdoor enemy pool. A spell's element builds
// Attunement and meets the ward's rates. A proc's `pr` keeps the stacks only when its swing answers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createExteriorFoes } from '../src/characters/exteriorFoes.js';
import { makeEnemyEntity } from '../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { bossClockS, tickBossClock, bossWardNow } from '../src/characters/bossTraits.js';
import { attuneNow } from '../src/combat/balance/spellArmor.js';
import { hitDefenseFields, hitDefenseOf, PROC_SWING_S } from '../src/characters/foeTraitsHost.js';
import { ELEMENTS } from '../src/magic/spellcast.js';
import { hitSpellFields } from '../src/net/wire.js';

const { Fire, Frost, Magic } = ELEMENTS;
const DAEDROTH = 27, FIRE_DAEDRA = 26;
const any = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), construct: () => any() });
const player = { isPlayer: true, level: 20, health: 500, maxHealth: 500, items: [], activeEffects: [], skills: Array(35).fill(50), career: {}, stats: {} };
let clockMs = 1e6;
const advance = (s) => { for (let k = 0; k < Math.ceil(s * 2); k++) { clockMs += 500; tickBossClock(clockMs); } };

async function ownerWith(mobileType) {
  const pool = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => new Uint8Array(0), getTexture: any(), uploadRecordFrame: any(), playerEntity: player, audio: any(),
    onPlayerHurt: () => {}, currentMinute: () => 720, say: () => {}, rolls: () => 0.5 });
  pool.setNet({ room: () => 'cell:1', inRoom: () => true, selfId: () => 'ownerA1', now: () => clockMs, staleMs: 1e12, peers: () => [],
    toWire: (p) => p, toScene: (p) => p, onPeerHit: () => true, spellOnFoe: () => {} });
  // An enemy the pool runs, built as the boss stand-ins build theirs (no career file needed).
  const entity = makeEnemyEntity(mobileType, ENEMY_BASICS[mobileType], null, 20, () => 0.5);
  entity.mobileType = mobileType;
  entity.maxHealth = entity.health = 6000;
  const f = { seq: 1, mobileType, gender: 'male', entity, ai: { feet: [0, 0, 0], height: 2, radius: 0.5, speed: 0, yaw: 0, isHostile: true, moving: false } };
  pool.foes.push(f);
  tickBossClock(clockMs);
  return { pool, f };
}
const hit = (pool, f, frame) => pool.applyHit('peerB1', { i: f.seq, p: [0, 0, 0], ...frame }, null);

test('a spell hit frame carries its element and keep-stacks marks, and reads them back', () => {
  assert.deepEqual(hitDefenseFields({ kind: 'spell', element: Frost }), { el: Frost });
  assert.deepEqual(hitDefenseFields({ kind: 'spell', element: Fire, round: true, keepStacks: true }), { el: Fire, rd: 1, ks: 1 });
  assert.deepEqual(hitDefenseFields({ kind: 'melee', element: Fire }), {});
  assert.deepEqual(hitDefenseFields({ kind: 'spell', element: null }), {});
  assert.deepEqual(hitDefenseOf({ el: Magic, rd: 1 }), { element: Magic, round: true, keepStacks: false });
  for (const el of [-1, 5, 1.5, '2']) assert.deepEqual(hitDefenseOf({ el, rd: 1, ks: 1 }), { element: null, round: false, keepStacks: false });
});

test('a party member\'s spells build the owner\'s Attunement; its DoT rounds and Transfer Health do not', async () => {
  const { pool, f } = await ownerWith(DAEDROTH);
  for (let k = 0; k < 3; k++) hit(pool, f, { kind: 'spell', dmg: 50, q: 100 + k, el: Fire });
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 3 });
  hit(pool, f, { kind: 'spell', dmg: 10, q: 200, el: Frost, rd: 1 });
  hit(pool, f, { kind: 'spell', dmg: 10, q: 201, el: Frost, ks: 1 });
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 3 });
});

test('a party member\'s Frost spell hits a Flame Barrier at twice the rate', async () => {
  const { pool, f } = await ownerWith(FIRE_DAEDRA);
  const full = bossWardNow(f.entity, bossClockS()).now;
  hit(pool, f, { kind: 'spell', dmg: 100, q: 300, el: Frost });
  assert.equal(Math.round(full - bossWardNow(f.entity, bossClockS()).now), 200);
});

test('a proc keeps the stacks only when the same striker\'s swing with its sequence answers it', async () => {
  const { pool, f } = await ownerWith(DAEDROTH);
  const effect = { type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
    magnitudeBaseLow: 20, magnitudeBaseHigh: 20, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 };
  const fields = hitSpellFields({ name: 'Frost Proc', element: Frost, rangeType: 2, effects: [effect] }, 10);
  assert.ok(fields, 'a strike spell frame');
  const proc = (q) => hit(pool, f, { kind: 'spell', dmg: 0, q, pr: 1, ...fields });
  for (let k = 0; k < 2; k++) hit(pool, f, { kind: 'spell', dmg: 50, q: 400 + k, el: Fire });
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 2 });
  proc(500);
  hit(pool, f, { kind: 'melee', dmg: 20, q: 500 });
  advance(PROC_SWING_S + 1);
  hit(pool, f, { kind: 'spell', dmg: 1, q: 501, el: Fire });
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 2 }, 'an answered proc changes nothing (the swing sheds one, the cast adds one)');
  proc(600);
  advance(PROC_SWING_S + 1);
  pool.foesFrame(true, true);
  assert.equal(attuneNow(f.entity, bossClockS())?.el, Frost, 'an unanswered `pr` counts as a direct Frost cast');
});
