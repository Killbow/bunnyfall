// Short blade seals and vanish (src/combat/shortBlades/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteSealHit, sealsHeld, spendSeals, sealPower, sealFinish, clearSeals, SEALS } from '../src/combat/shortBlades/seals.js';
import { vanishAround, vanishedFrom } from '../src/combat/shortBlades/vanish.js';
import { foeUnawareOf } from '../src/combat/foeAwareness.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { WEAPONS } from '../src/characters/weapons.js';

const foe = (x, z) => ({ ai: { feet: [x, 0, z], yaw: 0, isHostile: true }, entity: { health: 100, activeEffects: [], armorValues: Array(7).fill(100) } });
function door(t, foes) {
  const said = [], hurt = [];
  setPlayerDoor({ feet: () => [0, 0, 0], foes: () => foes, say: l => said.push(l), hurtFoe: (f, n) => hurt.push([foes.indexOf(f), n]), fx: () => {} });
  t.after(() => setPlayerDoor(null));
  return { said, hurt };
}

test('a pair of short blades builds a seal on each change of hand, a single blade on every second blow', (t) => {
  door(t, []);
  const pair = {}, single = {}, sameHand = {}, ability = {};
  for (const off of [false, true, false, true]) noteSealHit(pair, { off, paired: true });
  for (let i = 0; i < 4; i++) noteSealHit(single, {});
  for (let i = 0; i < 3; i++) noteSealHit(sameHand, { paired: true });
  noteSealHit(ability, { paired: true, ability: true });
  assert.equal(sealsHeld(pair), SEALS.max);
  assert.equal(sealsHeld(single), 2);
  assert.equal(sealsHeld(sameHand), 1);
  assert.equal(sealsHeld(ability), 0);
});

test('only a short blade spends the seals, and each adds its power', (t) => {
  door(t, []);
  const me = {};
  for (let i = 0; i < 2; i++) noteSealHit(me, {});
  assert.equal(sealsHeld(me), 1);
  assert.equal(spendSeals(me, { templateIndex: WEAPONS.Longsword }), 0);
  assert.equal(spendSeals(me, { templateIndex: WEAPONS.Dagger }), 1);
  assert.equal(sealsHeld(me), 0);
  assert.equal(sealPower(3), 1 + 3 * SEALS.powerPerSeal);
  clearSeals(me);
});

test('each short blade has its own seal finish', (t) => {
  const struck = foe(1, 0), near = foe(2, 0), mid = foe(3.5, 0), far = foe(9, 0);
  const foes = [struck, near, mid, far];
  const { hurt } = door(t, foes);
  assert.equal(sealFinish({ templateIndex: WEAPONS.Tanto }, 3, struck, 100), 2);
  assert.deepEqual(hurt.splice(0), [[1, 100 * SEALS.fire.share], [2, 100 * SEALS.fire.share]]);
  assert.equal(sealFinish({ templateIndex: WEAPONS.Shortsword }, 3, struck, 100), 2);
  assert.deepEqual(hurt.splice(0), [[1, 100 * SEALS.lightning.share], [2, 100 * SEALS.lightning.share]]);
  assert.equal(sealFinish({ templateIndex: WEAPONS.Wakazashi }, 3, struck, 100), 3);
  assert.equal(far.entity.activeEffects.length, 0);
  assert.equal(sealFinish({ templateIndex: WEAPONS.Dagger }, 3, struck, 100), 3);
  assert.deepEqual(foes.map(f => vanishedFrom(f.ai)), [true, true, true, false]);
});

test('a foe that has lost the player counts as unaware', () => {
  const f = foe(0, 1);
  assert.equal(foeUnawareOf(f, { player: { isPlayer: true }, feet: [0, 0, 0] }), false);
  vanishAround([f], [0, 0, 0], 3, 2);
  assert.equal(foeUnawareOf(f, { player: { isPlayer: true }, feet: [0, 0, 0] }), true);
});
