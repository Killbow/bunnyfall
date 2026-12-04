// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): ENGINE-INDEPENDENT MATHS for the cavern plan. The relay, the account service and
// every player's browser build the same plan from (mine, reset), each on its own JS engine. IEEE + - * / and Math.sqrt
// are correctly rounded everywhere (and JS never fuses a multiply-add), but Math.sin, cos, atan2, acos, hypot and `**`
// may differ in their last bit between engines, and one bit is enough to move a wall past a test the plan makes. So the
// plan reads its angles and lengths here, from + - * / and sqrt only (tools/cavernDeterminism.test.mjs).

const PIO2_HI = 1.57079632673412561417e+00; // fdlibm's pio2_1: the first 33 bits of pi/2
const PIO2_LO = 6.07710050650619224932e-11; // pi/2 - PIO2_HI
const PIO2 = Math.PI / 2, PIO6 = Math.PI / 6;
const SQRT3 = 1.7320508075688772;
const TAN_PIO12 = 0.2679491924311227; // 2 - sqrt(3)

/** sin and cos on |r| <= pi/4, by Taylor series in Horner form (error far under 1e-16). */
function sinK(/** @type {number} */ r) {
  const z = r * r;
  return r * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800
    + z * (1 / 6227020800 + z * (-1 / 1307674368000 + z * (1 / 355687428096000)))))))));
}
function cosK(/** @type {number} */ r) {
  const z = r * r;
  return 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600
    + z * (-1 / 87178291200 + z * (1 / 20922789888000 + z * (-1 / 6402373705728000)))))))));
}

/** x = k * pi/2 + r with |r| <= pi/4 (Cody-Waite in two parts), and k's quadrant 0..3. */
function reduce(/** @type {number} */ x) {
  const k = Math.round(x / PIO2);
  return { r: (x - k * PIO2_HI) - k * PIO2_LO, q: ((k % 4) + 4) % 4 };
}

export function mSin(/** @type {number} */ x) {
  const { r, q } = reduce(x);
  return q === 0 ? sinK(r) : q === 1 ? cosK(r) : q === 2 ? -sinK(r) : -cosK(r);
}

export function mCos(/** @type {number} */ x) {
  const { r, q } = reduce(x);
  return q === 0 ? cosK(r) : q === 1 ? -sinK(r) : q === 2 ? -cosK(r) : sinK(r);
}

/** atan on [0, 1]: past tan(pi/12) it is pi/6 + atan of a shifted value, then a series in |u| <= tan(pi/12). */
function atanUnit(/** @type {number} */ t) {
  let base = 0, u = t;
  if (t > TAN_PIO12) { base = PIO6; u = (t * SQRT3 - 1) / (t + SQRT3); }
  const z = u * u;
  let s = 0;
  for (let n = 23; n >= 0; n--) s = (n % 2 ? -1 : 1) / (2 * n + 1) + z * s;
  return base + u * s;
}

/** atan2(y, x) in (-pi, pi]; 0 for (0, 0). */
export function mAtan2(/** @type {number} */ y, /** @type {number} */ x) {
  const ay = Math.abs(y), ax = Math.abs(x);
  if (ay === 0 && ax === 0) return 0;
  let a = ay <= ax ? atanUnit(ay / ax) : PIO2 - atanUnit(ax / ay);
  if (x < 0) a = Math.PI - a;
  return y < 0 ? -a : a;
}

/** acos with its argument clamped to [-1, 1] (a rounding step past 1 is 1, not NaN). */
export function mAcos(/** @type {number} */ x) {
  const c = Math.min(1, Math.max(-1, x));
  return mAtan2(Math.sqrt((1 - c) * (1 + c)), c);
}

/** The length of (a, b, c). */
export const mHyp = (/** @type {number} */ a, /** @type {number} */ b, c = 0) => Math.sqrt(a * a + b * b + c * c);
