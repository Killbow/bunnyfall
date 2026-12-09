import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standCromwark, cromwarkHitDamage, cromwarkAim, cromwarkBodyScale, cromwarkPace, isCromwark, createDungeonFoeShots } from '../src/world/wild/cromwarkIndoors.js';
import { CROMWARK_ROSTER, cromwarkHealth } from '../src/world/wild/cromwarkRoster.js';
import { ED_SIFRIT_HELPERS, ED_SIFRIT_SUMMON_DAMAGE_X } from '../src/net/eliteDungeonLaw.js';
import { validFoeRecord } from '../src/net/wire.js';

const q2 = (v) => Math.round(v * 100) / 100;

test('every one of Sifrit\'s helpers is a Cromwark creature the indoor arms know', () => {
  for (const id of ED_SIFRIT_HELPERS) {
    assert.ok(isCromwark(id), `${id}`);
    assert.ok(cromwarkBodyScale(id) > 0);
    assert.equal(cromwarkPace(id, 99), CROMWARK_ROSTER.find((p) => p.id === id).speed);
  }
  assert.equal(cromwarkBodyScale(7), 1);
  assert.equal(cromwarkPace(7, 42), 42, 'any other foe keeps its own pace');
});

test('a summon stands under its own name and health, not the Orc row it borrows', () => {
  for (const id of ED_SIFRIT_HELPERS) {
    const entity = { name: 'Orc', health: 20, maxHealth: 20, stats: { speed: 50 }, spells: [{ index: 1 }] };
    assert.equal(standCromwark(entity, id), true);
    assert.equal(entity.name, CROMWARK_ROSTER.find((p) => p.id === id).name);
    assert.equal(entity.maxHealth, cromwarkHealth(id));
    assert.deepEqual(entity.spells, []);
  }
  const copy = { name: 'Orc', health: 7, maxHealth: 9, stats: {} };
  standCromwark(copy, 3136, { puppet: true });
  assert.equal(copy.name, 'Judge');
  assert.equal(copy.maxHealth, 9, 'a copy takes its health from the owner\'s stream');
  const orc = { name: 'Orc' };
  assert.equal(standCromwark(orc, 7), false);
  assert.equal(orc.name, 'Orc');
});

test('a pattern hit is the street\'s share of maximum health, scaled by the foe\'s damage scale', () => {
  assert.equal(cromwarkHitDamage(0.1, 200, { mobileType: 3136, entity: {} }), 20);
  assert.equal(cromwarkHitDamage(0.1, 200, { mobileType: 3136, entity: { damageScale: ED_SIFRIT_SUMMON_DAMAGE_X } }), 10);
  assert.equal(cromwarkHitDamage(0.1, 200, { mobileType: 77, entity: { damageScale: 3 } }), 20, 'a bestiary kit hit is unscaled, as before');
  assert.equal(cromwarkHitDamage(0.9, 1000, { mobileType: 3136, entity: {} }), 32);
  assert.equal(cromwarkHitDamage(0.0001, 10, null), 1);
});

test('the aim is the selected target, else the player', () => {
  const pf = [1, 2, 3];
  assert.equal(cromwarkAim({ ai: { target: null } }, pf, null), pf);
  assert.equal(cromwarkAim({ ai: { target: null, _armedTargeting: true } }, pf, null), null);
  const peer = { feet: [9, 9, 9] };
  assert.deepEqual(cromwarkAim({ ai: { target: peer } }, pf, (t) => t === peer), [9, 9, 9]);
  const other = { ai: { feet: [4, 0, 4] } };
  assert.deepEqual(cromwarkAim({ ai: { target: other } }, pf, () => false), [4, 0, 4]);
});

function rig() {
  const player = { health: 200, maxHealth: 200 };
  const hurt = [], impacts = [];
  const textures = new Set();
  const shots = createDungeonFoeShots({
    collider: { raycast: (_a, dir) => (dir[1] < -0.9 ? 2.5 : Infinity), move: (p, x, y, z) => { p[0] += x; p[1] += y; p[2] += z; } },
    renderer: { textures, createBillboardBatch: () => ({}), destroyBatch() {} },
    getTexture: async () => ({ getSize: () => ({ width: 24, height: 24 }) }), uploadRecordFrame() { textures.add('9947_0#0'); },
    player, hurtPlayer: (n) => { hurt.push(n); player.health -= n; }, impact: (h) => impacts.push(h),
  });
  return { shots, player, hurt, impacts };
}
const gazadar = () => ({ mobileType: 3138, entity: { health: 130, damageScale: 1 }, ai: { feet: [0, 0, 0], isHostile: true, detected: true, inSight: true, controllerHeight: 1.8 } });
// The runtime reads the wall clock; a test steps it by hand.
async function run(shots, foes, feet, seconds, puppet) {
  const t0 = performance.now();
  while (performance.now() - t0 < seconds * 1000) {
    shots.begin(0.05, foes);
    for (const f of foes) shots.frame(f, 0.05, feet, 1.8, false, true, feet, puppet);
    await new Promise((r) => setTimeout(r, 20));
  }
}

test('an owner\'s summon starts its pattern and hits; a puppet starts none of its own', async () => {
  const own = rig(), f = gazadar();
  await run(own.shots, [f], [0, 0, 6], 2.5, false);
  assert.ok(f._crom || own.hurt.length > 0, 'the owner started a pattern');
  assert.ok(own.hurt.length > 0, 'and the player in its lane was hit');
  const copy = rig(), g = gazadar();
  await run(copy.shots, [g], [0, 0, 6], 1.2, true);
  assert.equal(g._crom ?? null, null);
  assert.equal(copy.hurt.length, 0);
});

test('a pattern rides the dungeon record and plays on the reader', async () => {
  const own = rig(), f = gazadar();
  await run(own.shots, [f], [0, 0, 30], 0.4, false);   // out of reach: it still winds up toward the aim
  f._cromNext = 0;
  await run(own.shots, [f], [0, 0, 6], 0.3, false);
  const wire = own.shots.wire(f, (p) => [q2(p[0]), q2(p[1]), q2(p[2])]);
  assert.ok(wire.wk !== undefined, 'a pattern is on the wire');
  assert.ok(validFoeRecord({ i: 0, t: f.mobileType, f: [0, 0, 0], y: 0, h: 130, d: 0, a: 0, m: 0, g: '.', c: 0, s: 0, ...wire }), 'the relay takes the record');
  const reader = rig(), g = gazadar();
  reader.shots.hear(g, wire, wire.wo);
  assert.ok(g._crom, 'the reader plays it');
  await run(reader.shots, [g], [0, 0, 6], 2.5, true);
  assert.ok(reader.hurt.length > 0, 'and its hit lands on the reader\'s own player');
});
