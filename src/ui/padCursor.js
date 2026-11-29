// @ts-check
import { cursorStep, CURSOR_SPEED } from './gamepad.js';
import { getPref } from './uiPrefs.js';

export const PAD_CURSOR = Object.freeze({
  CURVE: 1.7,
  RAMP_S: 0.1,
  BOOST: 1.6,
  BOOST_AFTER_S: 0.45,
  BOOST_RAMP_S: 0.3,
  FULL_LEAN: 0.95,
  FRICTION: 0.4,
  PULL: 10,
  PULL_RADIUS: 28,
  PULL_MAX_STICK: 0.5,
});

export function padCursorAssist() {
  // A broken store reads as on, the default.
  try { return getPref('padCursorAssist') !== false; } catch { return true; }
}

export function createPadCursorState() {
  return { vx: 0, vy: 0, full: 0 };
}

export function curvedThrow(mag, deadzone, curve = PAD_CURSOR.CURVE) {
  if (!(mag > deadzone)) return 0;
  const m = Math.min(1, (mag - deadzone) / Math.max(1e-6, 1 - deadzone));
  return Math.pow(m, curve);
}

export function stepPadCursor(state, { h = 0, v = 0, dt = 0, deadzone = 0.1, speed = CURSOR_SPEED, over = false, target = null, at = null } = {}) {
  const P = PAD_CURSOR;
  const mag = Math.hypot(h, v);
  const k = curvedThrow(mag, deadzone);
  const raw = mag > deadzone ? Math.min(1, (mag - deadzone) / Math.max(1e-6, 1 - deadzone)) : 0;
  state.full = raw >= P.FULL_LEAN ? state.full + dt : 0;
  const boost = 1 + (P.BOOST - 1) * Math.min(1, Math.max(0, (state.full - P.BOOST_AFTER_S) / P.BOOST_RAMP_S));
  let tx = 0, ty = 0;
  if (k > 0) {
    // A full lean held long enough boosts through a control, so friction applies only when not boosting.
    const s = speed * k * boost * (over && boost === 1 ? P.FRICTION : 1);
    tx = (h / mag) * s;
    // Unity's stick v is up and the screen's y is down.
    ty = (-v / mag) * s;
  }
  // Letting go stops the cursor at once; it never coasts past a button.
  if (k === 0) { state.vx = 0; state.vy = 0; }
  else {
    const a = Math.min(1, dt / P.RAMP_S);
    state.vx += (tx - state.vx) * a;
    state.vy += (ty - state.vy) * a;
  }
  let dx = state.vx * dt, dy = state.vy * dt;
  if (target && at && raw < P.PULL_MAX_STICK) {
    const ox = target.x - at[0], oy = target.y - at[1];
    const pull = Math.min(1, P.PULL * dt) * (1 - raw / P.PULL_MAX_STICK);
    dx += ox * pull;
    dy += oy * pull;
  }
  return { dx, dy };
}

export function linearPadCursorStep(h, v, dt, sensitivity) {
  const st = cursorStep(h, v, dt, sensitivity);
  return { dx: st.dx, dy: -st.dy };
}

let _targets = null;
export function setPadCursorTargets(getter) { _targets = typeof getter === 'function' ? getter : null; }
export function padCursorCanvasTargets() {
  try { return _targets?.() ?? []; } catch { return []; }
}

export function pullTargetAmong(rects, x, y, radius = PAD_CURSOR.PULL_RADIUS) {
  let best = null, bestD = Infinity;
  for (const r of rects ?? []) {
    if (!r || !(r.w > 0) || !(r.h > 0)) continue;
    const ex = Math.max(r.x - x, 0, x - (r.x + r.w)), ey = Math.max(r.y - y, 0, y - (r.y + r.h));
    const d = Math.hypot(ex, ey);
    if (d > radius || d >= bestD) continue;
    bestD = d;
    best = { x: r.x + r.w / 2, y: r.y + r.h / 2, inside: d === 0 };
  }
  return best;
}

export const padDoorCursorLaw = Object.freeze({
  assist: padCursorAssist, createState: createPadCursorState, step: stepPadCursor, linear: linearPadCursorStep,
  pullTarget: pullTargetAmong, PULL_RADIUS: PAD_CURSOR.PULL_RADIUS, SPEED: CURSOR_SPEED,
});
