// BUNNYFALL: camera weight for ordinary movement: a dip when the feet land and a slight widening of the view while
// running. Applied through the climb feel host (climbFeel.js), so every scene that draws its camera gets it.
// Off with Head bobbing off or Reduced motion on. Numbers: docs/notes/characters.md.
import { getBool } from '../platform/settings.js';
import { motionReduced } from '../ui/kit/motion.js';
import { combatEngaged } from '../combat/combatState.js';

export const MOVE_FEEL = Object.freeze({
  LAND_MIN_AIR_S: 0.3,
  LAND_BASE_M: 0.035,
  LAND_PER_METRE: 0.02,
  LAND_MAX_M: 0.14,
  LAND_PITCH_DEG_PER_M: 18,
  SPRING_K: 160,
  RUN_FOV_DEG: 4,
  RUN_FOV_TAU: 0.25,
  RUN_MIN_SPEED: 1.5,
  // Phase 2: the view narrows slightly while a fight lasts (combat/combatState.js).
  FIGHT_FOV_DEG: -2.5,
});

const DEG = Math.PI / 180;

/** How far the eye drops for a landing after `air` seconds off the ground and a fall of `fell` metres. */
export function landingDip(air, fell) {
  if (!(air >= MOVE_FEEL.LAND_MIN_AIR_S)) return 0;
  const d = MOVE_FEEL.LAND_BASE_M + MOVE_FEEL.LAND_PER_METRE * Math.max(0, Number(fell) || 0);
  return Math.min(MOVE_FEEL.LAND_MAX_M, d);
}

export class MoveFeel {
  constructor() { this.reset(); }

  reset() {
    this.air = 0;
    this.eye = 0;
    this.eyeV = 0;
    this.fov = 0;
    this.fx = { eye: [0, 0, 0], pitch: 0, roll: 0, fov: 0 };
  }

  /**
   * @param {number} dt
   * @param {any} m the motor
   * @param {{enabled?: boolean}} [o]
   */
  update(dt, m, { enabled = true } = {}) {
    if (!(dt > 0)) return this.fx;
    if (!enabled || !m) { this.reset(); return this.fx; }
    const climbing = !!m.climb?.isClimbing;
    const floating = !!(m.swimming || m.isPlayerSwimming || m.levitating);
    if (!m.grounded && !climbing && !floating) this.air += dt;
    else {
      if (m.grounded && !climbing && !floating) this.eyeV -= landingDip(this.air, m.landedFallDistance) * Math.E * Math.sqrt(MOVE_FEEL.SPRING_K);
      this.air = 0;
    }
    // A critically damped spring brings the eye back to rest, stepped exactly so the frame rate does not change it;
    // the kick above makes its lowest point the dip.
    const w = Math.sqrt(MOVE_FEEL.SPRING_K), e = Math.exp(-w * dt), x0 = this.eye, v0 = this.eyeV, c = v0 + w * x0;
    this.eye = (x0 + c * dt) * e;
    this.eyeV = (v0 - w * c * dt) * e;
    if (Math.abs(this.eye) < 1e-4 && Math.abs(this.eyeV) < 1e-3) { this.eye = 0; this.eyeV = 0; }
    const running = !!m.isRunning && !!m.grounded && !climbing && (m.moveSpeed ?? 0) >= MOVE_FEEL.RUN_MIN_SPEED;
    const want = (running ? MOVE_FEEL.RUN_FOV_DEG : 0) + (combatEngaged() ? MOVE_FEEL.FIGHT_FOV_DEG : 0);
    this.fov += (want - this.fov) * (1 - Math.exp(-dt / MOVE_FEEL.RUN_FOV_TAU));
    if (want === 0 && Math.abs(this.fov) < 0.01) this.fov = 0;
    this.fx.eye[1] = this.eye;
    this.fx.pitch = this.eye * MOVE_FEEL.LAND_PITCH_DEG_PER_M * DEG;
    this.fx.fov = this.fov;
    return this.fx;
  }
}

let _gateAt = -Infinity, _gate = true;
/** Head bobbing on and motion not reduced; read twice a second, since the reduced check asks the browser. */
export function moveFeelEnabled(now = globalThis.performance?.now?.() ?? 0) {
  if (now - _gateAt < 500) return _gate;
  _gateAt = now;
  _gate = getBool('Controls', 'HeadBobbing') && !motionReduced();
  return _gate;
}
