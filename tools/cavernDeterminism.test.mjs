// BUNNYFALL (2026-12-03, cavern shapes): the cavern plan is read by the relay, the account service and every client, each
// on its own JS engine. IEEE + - * / and sqrt are correctly rounded everywhere; sin, cos, atan2, acos, hypot, pow and
// friends are not, and engines differ in their last bit. So the plan must not lean on them: nudging every one of them by
// one ulp must leave every layout (and its veins) exactly as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { mineVeins } from '../src/net/mine/mineVeins.js';
import { mSin, mCos, mAtan2, mAcos, mHyp } from '../src/net/mine/mineMath.js';

const F = new Float64Array(1), U = new BigUint64Array(F.buffer);
/** One ulp away from zero (+1) or towards it (-1); zero, infinities and NaN stay. */
const ulp = (/** @type {number} */ x, /** @type {number} */ dir) => {
  if (!Number.isFinite(x) || x === 0) return x;
  F[0] = x; U[0] = dir > 0 ? U[0] + 1n : U[0] - 1n; return F[0];
};
const INEXACT = ['sin', 'cos', 'tan', 'atan', 'atan2', 'asin', 'acos', 'hypot', 'pow', 'exp', 'log', 'cbrt', 'expm1', 'log1p'];

/** Runs `fn` with every inexact Math function nudged by one ulp in `dir`. */
function nudged(/** @type {number} */ dir, /** @type {() => any} */ fn) {
  const M = /** @type {Record<string, Function>} */ (/** @type {unknown} */ (Math));
  const real = Object.fromEntries(INEXACT.map((n) => [n, M[n]]));
  for (const n of INEXACT) M[n] = (/** @type {number[]} */ ...a) => ulp(real[n](...a), dir);
  try { return fn(); } finally { Object.assign(M, real); }
}

const IDS = Array.from({ length: 40 }, (_, i) => (i * 104729 + 17) % 1000000);
const RESETS = [1000, 1006];

test('a one-ulp drift in sin, cos, atan2, acos, hypot or pow changes no cavern plan and no vein', () => {
  for (const id of IDS) for (const r of RESETS) {
    const base = cavernLayout(id, r), veins = mineVeins(base);
    for (const dir of [1, -1]) {
      const L = nudged(dir, () => cavernLayout(id, r));
      assert.deepEqual(L, base, `mine ${id} reset ${r} drifts with the engine (${dir > 0 ? 'up' : 'down'})`);
      assert.deepEqual(nudged(dir, () => mineVeins(base)), veins, `veins of mine ${id} reset ${r} drift`);
    }
  }
});

test('the plan maths agree with Math to 1e-12', () => {
  for (let i = -4000; i <= 4000; i++) {
    const x = i * 0.0137;
    assert.ok(Math.abs(mSin(x) - Math.sin(x)) < 1e-12, `sin ${x}`);
    assert.ok(Math.abs(mCos(x) - Math.cos(x)) < 1e-12, `cos ${x}`);
  }
  for (let i = -200; i <= 200; i++) for (let j = -200; j <= 200; j += 7) {
    const y = i * 0.173, x = j * 0.211;
    assert.ok(Math.abs(mAtan2(y, x) - Math.atan2(y, x)) < 1e-12, `atan2 ${y} ${x}`);
    assert.ok(Math.abs(mHyp(x, y) - Math.hypot(x, y)) < 1e-12 * (1 + Math.hypot(x, y)), `hyp ${x} ${y}`);
  }
  for (let i = -1000; i <= 1000; i++) assert.ok(Math.abs(mAcos(i / 1000) - Math.acos(i / 1000)) < 1e-12, `acos ${i / 1000}`);
  assert.equal(mAtan2(0, 0), 0);
  assert.equal(mAcos(1.5), 0);
  assert.equal(mAcos(-1.5), mAcos(-1));
});
