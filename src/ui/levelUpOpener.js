import { bindings } from './input.js';
import { codeForAction, getCombo } from './inputActions.js';

export const levelUpDoorBound = () => codeForAction(bindings(), 'CharacterSheet') != null;

const synth = (win, type, code) => win.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));

export function openLevelUpWindow({ defer = false, win = globalThis } = {}) {
  const code = codeForAction(bindings(), 'CharacterSheet');
  if (code == null || typeof win?.dispatchEvent !== 'function' || typeof KeyboardEvent === 'undefined') return false;
  const codes = getCombo(code) ?? [code];
  const press = () => {
    for (const c of codes) synth(win, 'keydown', c);
    for (const c of [...codes].reverse()) synth(win, 'keyup', c);
  };
  if (defer) setTimeout(press, 0); else press();
  return true;
}
