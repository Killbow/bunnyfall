export const TOUCH_REF_HEIGHT = 400;

export const STICK_DEAD_ZONE = 0.25;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/**
 * @param {number} canvasHeight
 * @param {number} sensitivity
 */
export function lookNormalisation(canvasHeight, sensitivity = 1) {
  const h = canvasHeight > 0 ? canvasHeight : TOUCH_REF_HEIGHT;
  return (TOUCH_REF_HEIGHT / h) * clamp(Number(sensitivity) || 1, 0.25, 4);
}

/**
 * @param {number} dx
 * @param {number} dy
 * @param {number} radius
 * @param {number} [dead]
 * @returns {{x:number, y:number, mag:number}}
 */
export function analogAxes(dx, dy, radius, dead = STICK_DEAD_ZONE) {
  const len = Math.hypot(dx, dy);
  if (!(radius > 0) || len === 0) return { x: 0, y: 0, mag: 0 };
  const raw = Math.min(1, len / radius);
  if (raw < dead) return { x: 0, y: 0, mag: 0 };
  const mag = (raw - dead) / (1 - dead);
  // Forward is positive y, so the screen-down dy is negated.
  return { x: (dx / len) * mag, y: (-dy / len) * mag, mag };
}

/**
 * @param {{alpha:number, beta:number, gamma:number}|null} rate
 * @param {string} orientation
 * @param {number} dt
 * @param {number} radPerPx
 * @param {number} [sensitivity]
 * @returns {{dx:number, dy:number}}
 */
export function gyroLookDelta(rate, orientation, dt, radPerPx, sensitivity = 1) {
  if (!rate || !(dt > 0) || !(radPerPx > 0)) return { dx: 0, dy: 0 };
  const beta = Number(rate.beta) || 0, gamma = Number(rate.gamma) || 0;
  let turn, tilt;
  // The device axis nearest the world's vertical turns the camera, so beta and gamma swap with the orientation.
  switch (orientation) {
    case 'landscape-secondary': turn = -beta; tilt = -gamma; break;
    case 'portrait-primary': turn = gamma; tilt = beta; break;
    case 'portrait-secondary': turn = -gamma; tilt = -beta; break;
    default: turn = beta; tilt = gamma; break;
  }
  const s = clamp(Number(sensitivity) || 1, 0.25, 4);
  const toPx = (degPerS) => ((degPerS * dt * Math.PI) / 180) * s / radPerPx;
  // A positive device rotation turns left or tilts up, so both look deltas are negated.
  return { dx: -toPx(turn), dy: -toPx(tilt) };
}
