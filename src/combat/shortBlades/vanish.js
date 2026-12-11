// @ts-check
// VANISH: a short blade's way back into the shadows. For a few seconds the foes it touches lose the player: a foe this
// game runs treats the player as unseen (enemyMotor.js _senses, as a staff-hidden player), and every foe, a puppet
// another game runs included, counts as unaware for the player's blows (foeAwareness.js). A puppet's own AI is its
// owner's, so it may keep swinging; only the opening is local.
// Sources: Veil Cut (the dagger, rig.js release), a short blade backstab that kills (shortBlades.js), the dagger's
// three-seal smoke (seals.js). A leaf with no imports: enemyMotor.js reads it every frame.

/** Placeholder numbers for the owner's balance review. */
export const VANISH = Object.freeze({ killRadiusM: 8, killSeconds: 2 });

/** @type {WeakMap<object, number>} the foe AI -> the performance.now() ms its loss of the player ends */
const lost = new WeakMap();
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Whether this foe AI has lost the player right now. @param {object | null | undefined} ai */
export function vanishedFrom(ai) {
  if (!ai) return false;
  const until = lost.get(ai);
  if (until == null) return false;
  if (until > now()) return true;
  lost.delete(ai);
  return false;
}

/**
 * Every live foe within `radius` metres of `feet` loses the player for `seconds`. Returns how many did.
 * @param {any[]} foes @param {number[] | null | undefined} feet @param {number} radius @param {number} seconds
 */
export function vanishAround(foes, feet, radius, seconds) {
  if (!Array.isArray(foes) || !Array.isArray(feet) || !(radius > 0) || !(seconds > 0)) return 0;
  const until = now() + seconds * 1000;
  let n = 0;
  for (const foe of foes) {
    const ai = foe?.ai, at = ai?.feet;
    if (!ai || foe.dead || !Array.isArray(at)) continue;
    if (Math.hypot(at[0] - feet[0], at[2] - feet[2]) > radius) continue;
    lost.set(ai, Math.max(lost.get(ai) ?? 0, until));
    n++;
  }
  return n;
}

/** Forget every loss (tests, a scene change). */
export function clearVanish(ai) { if (ai) lost.delete(ai); }
