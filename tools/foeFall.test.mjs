import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyFoeFallDamage, foeFrameSpeedDivisor } from '../src/characters/foeFall.js';
import { SOUND } from '../src/audio/soundClips.js';

test('the speed divisor is base speed over live speed, floored at 8 and at 1', () => {
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: 50 } }), 1);
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: 100 }, activeEffects: [{ kind: 'disease', statMods: { speed: -80 } }] }), 5);
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: 100 }, activeEffects: [{ kind: 'disease', statMods: { speed: -97 } }] }), 12);
  assert.equal(foeFrameSpeedDivisor({}), 6);
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: 10 }, activeEffects: [{ kind: 'disease', statMods: { speed: 30 } }] }), 1);
});

function rig({ landedFall = 9, dead = false, mobileType = 15, kills = false } = {}) {
  const log = [];
  const foe = {
    dead, mobileType, entity: { maxHealth: 40 },
    ai: { landedFall, feet: [1, 2, 3], _centre() { log.push(['centre', this === foe.ai]); return [1, 3, 3]; } },
  };
  const audio = { play3d(...a) { log.push(['sound', this === audio, foe.ai.landedFall, ...a]); } };
  const hitEffects = { showBloodSplash(...a) { log.push(['blood', ...a]); } };
  const damage = (...a) => { log.push(['damage', ...a]); if (kills) foe.dead = 1; };
  return { foe, audio, hitEffects, damage, log };
}

test('no landing, or a dead body, does nothing', () => {
  for (const o of [{ landedFall: 0 }, { landedFall: -1 }, { dead: true }]) {
    const r = rig(o);
    assert.equal(applyFoeFallDamage(r.foe, r), false);
    assert.deepEqual(r.log, []);
    assert.equal(r.foe.ai.landedFall, o.landedFall ?? 9);
  }
});

test('a landing under one hit point clears the fall and bills nothing', () => {
  const r = rig({ landedFall: 5.1 });
  assert.equal(applyFoeFallDamage(r.foe, r), false);
  assert.equal(r.foe.ai.landedFall, 0);
  assert.deepEqual(r.log, []);
});

test('a damaging landing plays the clip, splashes, then bills the damage', () => {
  const r = rig();
  assert.equal(applyFoeFallDamage(r.foe, r), false);
  const [sound, centre, blood, damage] = r.log;
  assert.deepEqual(sound, ['sound', true, 0, SOUND.FallDamage, [1, 2, 3], 1, { maxDistance: 16 }]);
  assert.notEqual(sound[4], r.foe.ai.feet);
  assert.deepEqual(centre, ['centre', true]);
  assert.deepEqual(blood.slice(0, 4), ['blood', 0, [1, 3, 3], null]);
  assert.equal(blood[4].damage, 20);
  assert.equal(blood[4].maxHealth, 40);
  assert.equal('markIndex' in blood[4], false);
  assert.deepEqual(damage, ['damage', r.foe, 20, null, null, { fromPlayer: false }]);
  assert.equal(r.log.length, 4);
});

test('the blood mark comes from the enemy type when asked for', () => {
  for (const [mobileType, want] of [[15, 2], [0, 0], [999, 0]]) {
    const r = rig({ mobileType });
    applyFoeFallDamage(r.foe, { ...r, mark: true });
    const hit = r.log.find((e) => e[0] === 'blood')[4];
    assert.equal(hit.markIndex, want);
    assert.equal(hit.damage, 20);
  }
});

test('the damage truncates five hit points per meter past the threshold', () => {
  const r = rig({ landedFall: 9.3 });
  applyFoeFallDamage(r.foe, r);
  assert.equal(r.log.find((e) => e[0] === 'damage')[2], 21);
});

test('a fall that kills returns true', () => {
  const r = rig({ kills: true });
  assert.equal(applyFoeFallDamage(r.foe, r), true);
});

test('missing audio or effects are skipped unless audio is strict', () => {
  for (const audio of [null, undefined, {}]) {
    const r = rig();
    assert.equal(applyFoeFallDamage(r.foe, { ...r, audio, hitEffects: null }), false);
    assert.deepEqual(r.log.map((e) => e[0]), ['damage']);
  }
  for (const audio of [null, {}]) {
    const r = rig();
    assert.throws(() => applyFoeFallDamage(r.foe, { ...r, audio, strictAudio: true }), TypeError);
    assert.deepEqual(r.log, []);
    assert.equal(r.foe.ai.landedFall, 0);
  }
  const r = rig();
  applyFoeFallDamage(r.foe, { ...r, strictAudio: true });
  assert.deepEqual(r.log.map((e) => e[0]), ['sound', 'centre', 'blood', 'damage']);
  assert.deepEqual(r.log[0], ['sound', true, 0, SOUND.FallDamage, [1, 2, 3], 1, { maxDistance: 16 }]);
  assert.notEqual(r.log[0][4], r.foe.ai.feet);
});

test('no effects host reads neither the body center nor the enemy type', () => {
  const r = rig();
  let typeReads = 0;
  const type = r.foe.mobileType;
  Object.defineProperty(r.foe, 'mobileType', { get: () => { typeReads += 1; return type; } });
  applyFoeFallDamage(r.foe, { ...r, hitEffects: null, mark: true });
  assert.deepEqual(r.log.map((e) => e[0]), ['sound', 'damage']);
  assert.equal(typeReads, 0);
});

test('a landing of NaN does nothing and keeps the value', () => {
  const r = rig({ landedFall: NaN });
  assert.equal(applyFoeFallDamage(r.foe, r), false);
  assert.deepEqual(r.log, []);
  assert.ok(Number.isNaN(r.foe.ai.landedFall));
});

test('the speed divisor passes NaN through and reads a zero or null base speed as given', () => {
  assert.ok(Number.isNaN(foeFrameSpeedDivisor({ stats: { speed: NaN } })));
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: 0 } }), 1);
  assert.equal(foeFrameSpeedDivisor({ stats: { speed: null } }), 6);
});
