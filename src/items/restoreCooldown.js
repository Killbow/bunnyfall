// @ts-check
// R5.5 (fix plan R5.5, 13 C11, GAP-05): the wait after a restoring draught, one per kind (health, magicka), shared by
// every bottle and stone of that kind: Healing, Heal True and Purification restore health; Restore Power magicka; a
// cauldron brew restores what its traits do; a Welkynd Stone fills magicka. useItem asks restoreRefusal before the
// bottle is opened (a refused bottle is kept) and calls restoreTaken after. Numbers: CONSUMABLES.RESTORE_WAIT_S.
// The waits are play time and outlive a reload (src/saves/savedCooldowns.js).
import { POTION_RECIPES, potionRecipeKey, HEAL_SPELL_POINTS_KEY } from './potionRecipes.js';
import { CONSUMABLES } from '../combat/balance/consumables.js';
import { registerSavedCooldowns } from '../saves/savedCooldowns.js';

/** @typedef {'health' | 'magicka'} RestoreKind */
export const RESTORE_KINDS = /** @type {ReadonlyArray<RestoreKind>} */ (Object.freeze(['health', 'magicka']));
const HEAL_HEALTH_KEY = '10,8';
/** @type {Map<number, RestoreKind[]>} */
const KINDS_OF_KEY = new Map(/** @type {any[]} */ (POTION_RECIPES).map((r) => {
  const effects = [r.effect, ...(r.secondary ?? [])];
  /** @type {RestoreKind[]} */
  const kinds = [];
  if (effects.includes(HEAL_HEALTH_KEY)) kinds.push('health');
  if (effects.includes(HEAL_SPELL_POINTS_KEY)) kinds.push('magicka');
  return [potionRecipeKey(r.ingredients), kinds];
}));

/** The restoring kinds of the potions with these recipe keys (a cauldron brew has one key per trait). */
export function restoreKindsOfKeys(/** @type {unknown[]} */ keys) {
  /** @type {Set<RestoreKind>} */
  const out = new Set();
  for (const k of Array.isArray(keys) ? keys : []) for (const kind of (typeof k === 'number' ? KINDS_OF_KEY.get(k) : null) ?? []) out.add(kind);
  return [...out];
}

let _now = () => performance.now() / 1000;
/** @param {(() => number) | null} fn */
export function setRestoreClock(fn) { _now = typeof fn === 'function' ? fn : () => performance.now() / 1000; }
/** @type {Record<RestoreKind, number>} play time (s) each wait ends */
let _readyAt = { health: -Infinity, magicka: -Infinity };
export function _resetRestoreWaitsForTests() { _readyAt = { health: -Infinity, magicka: -Infinity }; }

/** Seconds left on a kind's wait (0 when ready). @param {RestoreKind} kind */
export const restoreWaitLeft = (kind) => Math.max(0, (_readyAt[kind] ?? -Infinity) - _now());

/**
 * The refusal while any of these kinds is still waiting, else null.
 * @param {RestoreKind[]} kinds
 */
export function restoreRefusal(kinds) {
  for (const kind of kinds) {
    const left = restoreWaitLeft(kind);
    if (left > 0) return `You must wait ${Math.ceil(left)} s before restoring ${kind} again.`;
  }
  return null;
}
/** Starts the wait of every kind just taken. @param {RestoreKind[]} kinds */
export function restoreTaken(kinds) {
  const now = _now();
  for (const kind of kinds) {
    const s = CONSUMABLES.RESTORE_WAIT_S[kind];
    if (s > 0) _readyAt[kind] = now + s;
  }
}

registerSavedCooldowns('restore', {
  take: () => Object.fromEntries(RESTORE_KINDS.map((k) => [k, restoreWaitLeft(k)])),
  // A restored wait only lengthens the live one, so loading a save never readies a draught.
  give: (_e, left) => {
    const now = _now();
    for (const k of RESTORE_KINDS) {
      const s = Math.min(Number(left?.[k]) || 0, CONSUMABLES.RESTORE_WAIT_S[k]);
      if (s > 0 && now + s > _readyAt[k]) _readyAt[k] = now + s;
    }
  },
});
