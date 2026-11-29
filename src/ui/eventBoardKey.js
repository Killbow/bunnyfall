// @ts-check
import { eventActions, isTextEntryTarget, hostPaused } from './input.js';
import { actionKeyWord } from './quickslotTags.js';
import { eventBoardOn, EVENT_BOARD_PREF } from '../worldEvents/eventNotices.js';
import { getPref, setPref } from './uiPrefs.js';
import { hudText } from './notify.js';
import { t } from './textManager.js';

export const EVENT_BOARD_ACTION = 'EventBoard';

export function toggleEventBoard() {
  const turnOn = getPref(EVENT_BOARD_PREF) === false;
  setPref(EVENT_BOARD_PREF, turnOn);
  if (turnOn) {
    hudText(eventBoardOn() ? t('eventBoard.shown', 'Event board shown.') : t('eventBoard.awayInEditor', 'The event board is hidden in the HUD editor.'));
  } else {
    hudText(t('eventBoard.hidden', 'Event board hidden. Press {key} to show it again.', { key: actionKeyWord(EVENT_BOARD_ACTION) || '=' }));
  }
  return turnOn;
}

let installed = false;
export function installEventBoardKey(win = globalThis.window) {
  if (installed || !win?.addEventListener) return;
  installed = true;
  win.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.repeat || e.metaKey || isTextEntryTarget(e.target)) return;
    if (hostPaused() === true) return;
    if (!eventActions(e).includes(EVENT_BOARD_ACTION)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toggleEventBoard();
  }, true);
}
