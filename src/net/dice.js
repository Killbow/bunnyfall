// @ts-check
// The relay loads this file through wire.js, so it imports nothing.

export const ROLL_DICE_MAX = 10;
export const ROLL_SIDES_MAX = 1000;
export const ROLL_MOD_MAX = 1000;
export const ROLL_DEFAULT = Object.freeze({ n: 1, m: 20, k: 0 });

export function validRollSpec(s) {
  if (!s || typeof s !== 'object') return false;
  const { n, m, k } = s;
  return Number.isInteger(n) && n >= 1 && n <= ROLL_DICE_MAX
    && Number.isInteger(m) && m >= 2 && m <= ROLL_SIDES_MAX
    && Number.isInteger(k) && k >= -ROLL_MOD_MAX && k <= ROLL_MOD_MAX;
}

export function parseRollSpec(text) {
  const t = String(text ?? '').replace(/\s+/g, '').toLowerCase();
  if (!t) return { ...ROLL_DEFAULT };
  let spec = null;
  const bare = /^(\d{1,4})$/.exec(t);
  if (bare) spec = { n: 1, m: Number(bare[1]), k: 0 };
  const dice = /^(\d{0,2})d(\d{1,4}|%)([+-]\d{1,4})?$/.exec(t);
  if (dice) spec = { n: dice[1] === '' ? 1 : Number(dice[1]), m: dice[2] === '%' ? 100 : Number(dice[2]), k: dice[3] ? Number(dice[3]) : 0 };
  return spec && validRollSpec(spec) ? spec : null;
}

export const rollSpecText = ({ n, m, k }) => `${n}d${m}${k > 0 ? `+${k}` : k < 0 ? `${k}` : ''}`;

// Draws at or past the largest multiple of m below 2^32 are redrawn so every value is equally likely.
/**
 * @param {number} m
 * @param {() => number} rand32
 */
export function drawBelow(m, rand32) {
  const limit = 2 ** 32 - (2 ** 32 % m);
  let x;
  do { x = rand32() >>> 0; } while (x >= limit);
  return x % m;
}

/**
 * @param {{n: number, m: number, k: number}} spec
 * @param {() => number} rand32
 */
export function rollDice(spec, rand32) {
  if (!validRollSpec(spec)) return null;
  const { n, m, k } = spec;
  const dice = [];
  for (let i = 0; i < n; i++) dice.push(1 + drawBelow(m, rand32));
  return { n, m, k, dice, total: dice.reduce((a, b) => a + b, 0) + k };
}

export function validRoll(r) {
  if (!validRollSpec(r) || !Array.isArray(r.dice) || r.dice.length !== r.n) return false;
  if (!r.dice.every((d) => Number.isInteger(d) && d >= 1 && d <= r.m)) return false;
  return r.total === r.dice.reduce((a, b) => a + b, 0) + r.k;
}

export function rollText(r) {
  const dice = r.dice.join(' + ');
  const mod = r.k > 0 ? ` +${r.k}` : r.k < 0 ? ` ${r.k}` : '';
  return r.n === 1 && !r.k ? `rolls ${rollSpecText(r)}: ${r.total}` : `rolls ${rollSpecText(r)}: ${dice}${mod} = ${r.total}`;
}
