import { MOUSE_CODES, isSwingButton, swingKeyHeld } from './input.js';

/**
 * @param {{ playerWeapon: { cancelHold: () => void }, attackInput: (dx: number, dy: number, held: boolean) => void }} rig
 * @param {{ cancelAim: () => void } | null | undefined} guns
 */
export function cancelHeldSwing(rig, guns) {
  rig.playerWeapon.cancelHold();
  rig.attackInput(0, 0, false);
  guns?.cancelAim();
}

/** @param {Set<string>} keys */
function swingInputHeld(keys) {
  for (const code of keys) {
    const button = MOUSE_CODES.indexOf(code);
    if (button >= 0 && isSwingButton(button)) return true;
  }
  return swingKeyHeld(keys);
}

/**
 * @param {Set<string>} keys
 * @param {Array<Parameters<typeof cancelHeldSwing>[0] | null | undefined>} rigs
 * @param {{ cancelAim: () => void } | null | undefined} guns
 */
export function cancelHeldAttacks(keys, rigs, guns) {
  if (!swingInputHeld(keys)) return;
  for (const rig of rigs) if (rig) cancelHeldSwing(rig, null);
  guns?.cancelAim();
}

/**
 * @param {Window} win
 * @param {Set<string>} keys
 * @param {() => void} cancel
 */
export function releaseHeldOnFocusLoss(win, keys, cancel) {
  const release = () => {
    if (!keys.size) return;
    cancel();
    for (const code of [...keys]) {
      const button = MOUSE_CODES.indexOf(code);
      win.dispatchEvent(button >= 0 ? new win.MouseEvent('mouseup', { button }) : new win.KeyboardEvent('keyup', { code }));
    }
  };
  win.addEventListener('blur', release);
  win.document?.addEventListener('visibilitychange', () => { if (win.document.visibilityState === 'hidden') release(); });
  return release;
}
