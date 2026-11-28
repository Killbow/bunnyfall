// @ts-check
export const JUMP_UNITS = 5;

/**
 * @param {number} speed
 * @param {ArrayLike<number>|null} from
 * @param {ArrayLike<number>} to
 * @param {number} dt
 * @returns {number}
 */
export function stepPeerPace(speed, from, to, dt) {
  if (!from) return 0;
  const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
  // A non-finite travel or speed resets the pace: NaN would otherwise survive the easing every frame.
  if (!(d <= JUMP_UNITS) || !Number.isFinite(speed)) return 0;
  return dt > 0 ? speed * 0.8 + (d / dt) * 0.2 : speed;
}
