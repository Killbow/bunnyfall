// @ts-check
// What an ability's shield did when it was cast. Ability shields share one pool (effects.js shield arm, ABL-05): a recast
// on a live shield renews its rounds and adds only what its pool exceeds the largest ability pool already taken, and a
// broken one stays empty until its rounds run out. A cast that added nothing used to look exactly like one that did, so
// the rig reads the pool before and after the cast and tells the player which case it was.
import { ROUND_SECONDS } from './buffDuration.js';

/** @typedef {{ live: boolean, remaining: number, rounds: number | null }} AbilityShieldState */

/** @param {any} a */
const abilityShield = (a) => !!a && a.kind === 'shield' && !a.ended && a.abilityPool != null;

/**
 * The player's ability shield as it stands: `live` is false when there is none (or it has ended), `remaining` its points.
 * @param {any} entity @returns {AbilityShieldState}
 */
export function abilityShieldState(entity) {
  const entry = (Array.isArray(entity?.activeEffects) ? entity.activeEffects : []).find(abilityShield);
  if (!entry) return { live: false, remaining: 0, rounds: null };
  const remaining = Number(entry.shieldRemaining);
  const rounds = Number(entry.roundsRemaining);
  return { live: true, remaining: Number.isFinite(remaining) ? Math.max(0, remaining) : 0, rounds: Number.isFinite(rounds) ? rounds : null };
}

/** Whether the cast raised the shield's points. @param {AbilityShieldState} before @param {AbilityShieldState} after */
export const abilityShieldGained = (before, after) => after.live && after.remaining > before.remaining;

/**
 * The line to show when a shield ability added no points, else null. A spent shield names roughly when it returns
 * (its rounds left plus the one in progress, as the shield bar counts them).
 * @param {AbilityShieldState} before @param {AbilityShieldState} after @returns {string | null}
 */
export function abilityShieldNote(before, after) {
  if (abilityShieldGained(before, after) || !after.live) return null;
  if (after.remaining > 0) return 'Shield already up: its time is renewed';
  if (after.rounds == null) return 'Shield spent: it returns once it runs out';
  return `Shield spent: it returns in about ${Math.max(1, (after.rounds + 1) * ROUND_SECONDS)} s`;
}
