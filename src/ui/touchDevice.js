// @ts-check
export const TOUCH_DOOR = /[?&]touch=(on|off)\b/;

export function touchDoor(search = '') {
  const m = TOUCH_DOOR.exec(String(search ?? ''));
  return m ? m[1] === 'on' : null;
}

export function isTouchDevice(win = globalThis.window) {
  if (!win) return false;
  const door = touchDoor(win.location?.search);
  if (door !== null) return door;
  const sniff = 'ontouchstart' in win || (win.navigator?.maxTouchPoints ?? 0) > 0;
  if (!sniff) return false;
  if (typeof win.matchMedia !== 'function') return true;
  try {
    const coarse = win.matchMedia('(pointer: coarse)').matches;
    const fine = win.matchMedia('(pointer: fine)').matches;
    if (!coarse && !fine) return true;
    return coarse && win.matchMedia('(hover: none)').matches;
  } catch { return true; }
}
