import assert from 'node:assert/strict';
import test from 'node:test';
import { standMineFoes, mineFoesOf, MINE_FOE_BANDS } from '../src/systems/mine/mineFoes.js';
import { createMineClient } from '../src/systems/mine/mineClient.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';

const L = mineLayout(398616, 0);

test('a wave stands its creatures from its section’s band, about its chamber’s middle', () => {
  const asked = [];
  const n = standMineFoes(L, { s: 0, c: 0, n: 3 }, (t, feet, lo, hi) => asked.push({ t, feet, lo, hi }));
  assert.equal(n, 3);
  const ch = L.sections[0].chambers[0];
  assert.ok(asked.every((a) => MINE_FOE_BANDS[0].includes(a.t) && a.feet === ch.c && a.lo > 0 && a.hi <= Math.min(ch.rx, ch.rz)));
  assert.ok(mineFoesOf(5).includes(MOBILE_TYPES.SkeletalWarrior));
  assert.ok(MINE_FOE_BANDS.flat().every((t) => Number.isInteger(t)));
  assert.equal(standMineFoes(L, { s: 0, c: 99, n: 3 }, () => {}), 0);   // no such chamber
});

test('cavern shapes: a cavern hall\'s wave stands about its spawn spot on the floor there, in a ring of its own size', async () => {
  const { cavernLayout } = await import('../src/net/mine/cavernLayout.js');
  const { MINE_FOE_RING } = await import('../src/systems/mine/mineFoes.js');
  const C = cavernLayout(617757, 1000);
  let seen = 0;
  C.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => {
    const asked = [];
    standMineFoes(C, { s, c, n: 2 }, (t, feet, lo, hi) => asked.push({ feet, lo, hi }));
    for (const a of asked) {
      assert.deepEqual(a.feet, ch.spawn, `${ch.id}: foes about ${a.feet}, not the spawn spot ${ch.spawn}`);
      assert.equal(a.feet[1], ch.spawn[1]);
      assert.ok(Math.abs(a.lo - ch.spawnR * MINE_FOE_RING[0]) < 1e-9 && Math.abs(a.hi - ch.spawnR * MINE_FOE_RING[1]) < 1e-9, `${ch.id}: ring ${a.lo}..${a.hi}`);
    }
    if (ch.spawn[0] !== ch.c[0] || ch.spawn[2] !== ch.c[2]) seen++;
  }));
  assert.ok(seen > 0, 'some hall\'s spawn spot is off its middle');
});

test('the page hears a wave (and says so) and a stray (quietly), and stands each', () => {
  const said = [], called = [];
  const c = createMineClient({ layout: L, say: (x) => said.push(x), send: () => true, planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {}, foes: (...a) => called.push(a) });
  const st = { reset: 0, sealedUntil: 0, born: 1, stab: [100], cap: [100], props: [] };
  c.heard({ k: 'st', st, ev: ['wave:1:2:4'] });
  c.heard({ k: 'st', st, ev: ['stray:0:1:1'] });
  assert.deepEqual(called, [['wave', 1, 2, 4], ['stray', 0, 1, 1]]);
  assert.equal(said.length, 1);
});
