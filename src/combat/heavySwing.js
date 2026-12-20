// @ts-check
// Phase 2: the charged heavy swing. In the click swing modes, keeping the attack button held after a swing charges
// the next one while the weapon is pulled back; releasing past `minS` swings it as a heavy blow in the held
// direction (swingIntent.js heavyStrike). A heavy blow swings slower, hits harder, holds a foe that is not boss-sized
// and holds the fight longer. Releasing early swings nothing. Numbers are placeholders for the owner's tuning.

export const HEAVY = Object.freeze({
  /** Seconds of held charge before a release swings heavy, and the charge that counts as full. */
  minS: 0.35, fullS: 1.0,
  /** Damage multiplier at the least and at a full charge. */
  multMin: 1.3, multFull: 1.8,
  /** The heavy swing's tempo against a plain swing (below 1 is slower). */
  tempo: 0.82,
  /** Seconds a struck foe is held (staggered) at the least and at a full charge; bosses are never held by it. */
  holdMinS: 0.25, holdFullS: 0.7,
});

/** Charge level 0-1 for `held` seconds of charge, or 0 below the minimum. @param {number} held */
export function chargeLevel(held) {
  if (!(held >= HEAVY.minS)) return 0;
  return Math.min(1, (held - HEAVY.minS) / Math.max(1e-6, HEAVY.fullS - HEAVY.minS));
}

/** How far the weapon is pulled back while charging, 0-1, rising from the first moment held. @param {number} held */
export function chargeDraw(held) {
  if (!(held > 0)) return 0;
  return Math.min(1, held / HEAVY.fullS);
}

const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/** The heavy blow's damage multiplier at charge `level`. @param {number} level */
export const heavyMult = (level) => lerp(HEAVY.multMin, HEAVY.multFull, Math.max(0, Math.min(1, level)));

/** Seconds a heavy blow at `level` holds the foe. @param {number} level */
export const heavyHoldS = (level) => lerp(HEAVY.holdMinS, HEAVY.holdFullS, Math.max(0, Math.min(1, level)));
