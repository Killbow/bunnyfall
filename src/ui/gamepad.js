import { getBool, getFloat } from '../platform/settings.js';

export const AXIS_ACTIONS = Object.freeze(['MovementHorizontal', 'MovementVertical', 'CameraHorizontal', 'CameraVertical']);
export const JOYSTICK_UI_ACTIONS = Object.freeze(['LeftClick', 'RightClick', 'MiddleClick', 'Back']);
export const NUM_AXES = 16;
export const AXIS_KEY_BASE = 5000;
export const DEFAULT_AXIS_BINDINGS = Object.freeze([
  ['Axis1', 'MovementHorizontal'], ['Axis2', 'MovementVertical'], ['Axis4', 'CameraHorizontal'], ['Axis5', 'CameraVertical'],
]);
export const DEFAULT_JOYSTICK_UI = Object.freeze([
  ['JoystickButton0', 'LeftClick'], ['JoystickButton3', 'RightClick'], ['JoystickButton2', 'MiddleClick'], ['JoystickButton1', 'Back'],
]);
export const UNITY_AXIS_DEAD = 0.19;
export const CURSOR_SPEED = 900;
export const LOOK_SENSITIVITY_FIELD = 2;

export const STANDARD_TO_UNITY_BUTTON = Object.freeze({ 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 8: 6, 9: 7, 10: 8, 11: 9 });

export function axisOfKey(key) {
  if (!(key >= AXIS_KEY_BASE)) return '';
  const n = ((key - AXIS_KEY_BASE) >> 1) + 1;
  return n > NUM_AXES ? '' : `Axis${n}`;
}
export function axisKeyName(key) {
  const axis = axisOfKey(key);
  return axis ? `Joystick${axis}Button${key % 2}` : '';
}
export function parseAxisKeyName(s) {
  const m = /^JoystickAxis(\d{1,2})Button([01])$/.exec(s ?? '');
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 1 || n > NUM_AXES) return null;
  return AXIS_KEY_BASE + (n - 1) * 2 + Number(m[2]);
}
export const isAxisKeyName = (s) => parseAxisKeyName(s) !== null;
export const axisNumber = (axis) => { const m = /^Axis(\d{1,2})$/.exec(axis ?? ''); const n = m ? Number(m[1]) : 0; return n >= 1 && n <= NUM_AXES ? n : 0; };
export function axisKeyDown(axes, key) {
  if (!(key >= AXIS_KEY_BASE)) return false;
  const n = axisNumber(axisOfKey(key));
  if (!n) return false;
  const v = axes[n] ?? 0;
  return key % 2 === 0 ? v > 0 : v < 0;
}

export const unityDead = (v) => (Math.abs(v) < UNITY_AXIS_DEAD ? 0 : v);

export function unityAxes(pad, out = new Float32Array(NUM_AXES + 1)) {
  const ax = (i) => Number(pad?.axes?.[i]) || 0;
  const bv = (i) => { const b = pad?.buttons?.[i]; return b == null ? 0 : (Number(b.value) || (b.pressed ? 1 : 0)); };
  out.fill(0);
  out[1] = unityDead(ax(0));
  out[2] = unityDead(-ax(1));
  out[3] = unityDead(bv(6) - bv(7));
  out[4] = unityDead(ax(2));
  out[5] = unityDead(-ax(3));
  out[6] = unityDead(bv(15) - bv(14));
  out[7] = unityDead(bv(12) - bv(13));
  out[9] = unityDead(bv(6));
  out[10] = unityDead(bv(7));
  return out;
}

export function unityButtons(pad, out = new Set()) {
  out.clear();
  const bs = pad?.buttons ?? [];
  for (let i = 0; i < bs.length; i++) {
    const u = STANDARD_TO_UNITY_BUTTON[i];
    if (u !== undefined && bs[i]?.pressed) out.add(`JoystickButton${u}`);
  }
  return out;
}

export function movementAxes(h, v, { deadzone = 0.1, threshold = 0.9, maximize = false, invertH = false, invertV = false } = {}) {
  if (h === 0 && v === 0) return null;
  if (invertH) h = -h;
  if (invertV) v = -v;
  const jd = Math.hypot(h, v);
  if (jd <= deadzone) return null;
  let dist = jd / threshold;
  if (maximize || dist > 1) dist = 1;
  const actions = [];
  let x = 0, y = 0;
  if (h > 0) { actions.push('MoveRight'); x = dist; } else if (h < 0) { actions.push('MoveLeft'); x = -dist; }
  if (v > 0) { actions.push('MoveForwards'); y = dist; } else if (v < 0) { actions.push('MoveBackwards'); y = -dist; }
  return { x, y, actions, clearsAutorun: v < 0 };
}

export function cameraAxes(h, v, { deadzone = 0.1, invertH = false, invertV = false } = {}) {
  let x = 0, y = 0;
  if (Math.hypot(h, v) > deadzone) { x = h; y = v; }
  if (invertH) x = -x;
  if (invertV) y = -y;
  return { x, y };
}

export function controllerLookDegrees(axis, dt, joystickLookSensitivity = 1) {
  return axis * LOOK_SENSITIVITY_FIELD * joystickLookSensitivity * 60 * dt;
}
export const controllerSmoothing = (smoothing) => (smoothing < 0.5 ? 0.5 : smoothing);

export function cursorStep(h, v, dt, cursorSensitivity = 1) {
  return { dx: cursorSensitivity * CURSOR_SPEED * h * dt, dy: cursorSensitivity * CURSOR_SPEED * v * dt };
}

export function uiScrollMovement(h, v, { deadzone = 0.1, invertH = false, invertV = false } = {}) {
  if (invertH) h = -h;
  if (invertV) v = -v;
  if (Math.hypot(h, v) <= deadzone) return 0;
  return h + -v;
}

export function controllerSettings() {
  return {
    enabled: getBool('Controls', 'EnableController'),
    deadzone: getFloat('Controls', 'JoystickDeadzone', 0, 0.9),
    threshold: getFloat('Controls', 'JoystickMovementThreshold', 0.05, 1),
    lookSensitivity: getFloat('Controls', 'JoystickLookSensitivity', 0.1, 4),
    cursorSensitivity: getFloat('Controls', 'JoystickCursorSensitivity', 0.1, 4),
  };
}
