import { codeForAction } from './inputActions.js';
import { buttonText } from './controlsConfig.js';
import { t } from './textManager.js';

// Pushed down by input.js, never imported, so this module stays a leaf and cannot close an import ring.
let _store = null;
export function setStatusBindings(store) { _store = store ?? null; }

export function statusReadoutHint() {
  const code = _store ? codeForAction(_store, 'Status') : null;
  const key = code ? buttonText(code, true) : null;
  return key ? t('status.hint.key', 'press {key} or ESC to close', { key }) : t('status.hint.noKey', 'press the status key or ESC to close');
}

let _live = null;
let _drop = null;

export function holdStatusReadout(box, drop = null) { _live = box; _drop = drop; }
export function forgetStatusReadout(box) { if (_live === box) { _live = null; _drop = null; } }

export const statusReadoutUp = () => !!_live;

export function closeStatusReadout() {
  if (!_live) return false;
  const box = _live, drop = _drop;
  box.input();
  forgetStatusReadout(box);
  try { drop?.(box); } catch { }
  return true;
}

export const STATUS_YIELD_ACTIONS = Object.freeze(new Set([
  'Escape',
  'CharacterSheet', 'Inventory', 'LogBook', 'NoteBook', 'AutoMap', 'TravelMap',
  'CastSpell',
  'Rest', 'Transport',
  'QuickSave', 'QuickLoad',
]));

export function statusReadoutTakesAction(act) {
  if (!statusReadoutUp() || !STATUS_YIELD_ACTIONS.has(act)) return false;
  closeStatusReadout();
  // Escape is spent here, so it closes the readout without also opening the pause menu.
  return act === 'Escape';
}

export function _resetStatusReadout() { _live = null; _drop = null; _store = null; }
