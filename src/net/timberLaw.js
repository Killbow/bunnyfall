// @ts-check
// The service counts prime and knotty logs alongside each character’s Stores.
// The saw spends loose and bought logs first, then gathered logs in prime-to-knotty order.

export const TIMBER_SOUND_SHARE = 0.5;
export const TIMBER_PLANKS = Object.freeze({ prime: 1, sound: 0, knotty: -1 });

export function timberGrade(/** @type {number} */ cuts, /** @type {number} */ most, /** @type {boolean} */ clean) {
  if (clean) return 'prime';
  return cuts >= Math.ceil(Math.max(1, most) * TIMBER_SOUND_SHARE) ? 'sound' : 'knotty';
}

/**
 * @param {{ count: number, own: number, other: number, prime: number, knotty: number }} o
 * @returns {{ prime: number, knotty: number, extra: number }}
 */
export function sawGrades({ count, own, other, prime, knotty }) {
  const ownUsed = Math.max(0, Math.min(own, count - Math.min(count, Math.max(0, other))));
  const p = Math.max(0, Math.min(prime, own)), k = Math.max(0, Math.min(knotty, own - p));
  const primeUsed = Math.min(ownUsed, p);
  const knottyUsed = Math.max(0, Math.min(k, ownUsed - (own - k)));
  return { prime: primeUsed, knotty: knottyUsed, extra: primeUsed * TIMBER_PLANKS.prime + knottyUsed * TIMBER_PLANKS.knotty };
}
