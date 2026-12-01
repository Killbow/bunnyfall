// @ts-check
// R3.6 (fix plan R3.6, 13 C3, A7): the two doors magicka comes back through. Refunds from hits and casts share one
// per-second budget per caster; restores from one kill share one cap. Numbers: balance/spells.js (BALANCE.SPELLS).
import { manaMine } from '../player/playerHeal.js';
import { SPELL_ECONOMY } from '../combat/balance/spells.js';

let _now = () => performance.now() / 1000;
/** @type {WeakMap<object, { left: number, at: number }>} */
let _budget = new WeakMap();
/** @type {WeakMap<object, WeakMap<object, number>>} */
let _kills = new WeakMap();

const maxOf = (/** @type {any} */ e) => (Number.isFinite(e?.maxMagicka) && e.maxMagicka > 0 ? e.maxMagicka : 0);

/** What the refund budget holds for this caster now (magicka points). @param {any} entity */
export function refundRoom(entity) {
  const max = maxOf(entity);
  if (!entity || !max) return 0;
  const cap = (max * SPELL_ECONOMY.REFUND.burstPct) / 100;
  const now = _now();
  const b = _budget.get(entity);
  if (!b) return cap;
  return Math.min(cap, b.left + (Math.max(0, now - b.at) * max * SPELL_ECONOMY.REFUND.perSecondPct) / 100);
}

/** Hands back up to `amount` magicka through the caster's refund budget; returns what it gave. @param {any} entity @param {number} amount */
export function refundMana(entity, amount) {
  if (!entity || !(amount > 0) || !Number.isFinite(entity.magicka)) return 0;
  const room = refundRoom(entity);
  const give = Math.min(amount, room);
  _budget.set(entity, { left: room - give, at: _now() });
  if (give > 0) manaMine(entity, give);
  return give;
}

/** A kill restore of `pct` percent of max magicka, sharing KILL_RESTORE_MOST with the kill's other restores. @param {any} entity @param {any} foe @param {number} pct */
export function killMana(entity, foe, pct) {
  const max = maxOf(entity);
  if (!entity || !max || !(pct > 0)) return 0;
  let byFoe = _kills.get(entity);
  if (!byFoe) { byFoe = new WeakMap(); _kills.set(entity, byFoe); }
  const key = foe && typeof foe === 'object' ? foe : entity;
  const had = byFoe.get(key) ?? 0;
  const give = Math.max(0, Math.min(pct, SPELL_ECONOMY.KILL_RESTORE_MOST - had));
  byFoe.set(key, had + give);
  if (give > 0) manaMine(entity, (max * give) / 100);
  return give;
}

export function _setManaIncomeClockForTests(/** @type {(() => number) | null} */ fn) { _now = typeof fn === 'function' ? fn : () => performance.now() / 1000; }
export function _resetManaIncomeForTests() { _budget = new WeakMap(); _kills = new WeakMap(); }
