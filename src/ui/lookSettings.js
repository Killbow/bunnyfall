import { getFloat, getBool } from '../platform/settings.js';
import { LOOK_SENSITIVITY_FIELD } from './gamepad.js';

export const LOOK_BASE = 0.0025;

export const lookScale = () => LOOK_BASE * getFloat('Controls', 'MouseLookSensitivity', 0.1, 16.0);

export const lookInvert = () => (getBool('Controls', 'InvertMouseVertical') ? -1 : 1);

export const KEYBOARD_LOOK_UNITS_PER_SECOND = 60;
export const keyboardLookRate = () => (Math.PI / 180) * KEYBOARD_LOOK_UNITS_PER_SECOND * getFloat('Controls', 'MouseLookSensitivity', 0.1, 16.0);

export function dfuLookAxes(look) {
  const k = (180 / Math.PI) / (LOOK_SENSITIVITY_FIELD * getFloat('Controls', 'MouseLookSensitivity', 0.1, 16.0));
  return [(look?.[0] ?? 0) * k, (look?.[1] ?? 0) * k * lookInvert()];
}
