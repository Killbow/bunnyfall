// @ts-check
// BUNNYFALL (2026-12-09): the No Mercy key (combat/noMercy.js; the `NoMercy` action, Numpad7 by default): each press
// flips it for the loaded character and says the new state in the notice line. The HUD status row shows a tile while
// it is on (ui/hudStatus.js).
import { eventActions, isTextEntryTarget, hostPaused } from './input.js';
import { NO_MERCY_ACTION, toggleNoMercy, noMercyLine } from '../combat/noMercy.js';

/**
 * The key: each press flips it and says the new state.
 * @param {{ say: (s: string) => void, win?: any }} deps
 */
export function installNoMercyKey({ say, win = globalThis.window }) {
  if (!win?.addEventListener || win.__noMercyKey) return;
  win.__noMercyKey = true;
  const press = (/** @type {any} */ e) => {
    if (hostPaused() === true) return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    say(noMercyLine(toggleNoMercy()));
  };
  win.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.repeat || e.metaKey || isTextEntryTarget(e.target) || !eventActions(e).includes(NO_MERCY_ACTION)) return;
    press(e);
  }, true);
  win.addEventListener('mousedown', (/** @type {MouseEvent} */ e) => {
    const m = { code: `Mouse${e.button}`, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey };
    if (eventActions(m).includes(NO_MERCY_ACTION)) press(e);
  }, true);
}
