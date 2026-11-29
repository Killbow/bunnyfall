import { getBool, setValue } from '../platform/settings.js';
import { hotkeyHit } from './dialogShortcuts.js';
import { toggleRetroPostprocessing } from '../render/retroMode.js';

let _renderHud = true;

export const hudRenderEnabled = () => _renderHud;

export function toggleHudRender() {
  _renderHud = !_renderHud;
  return _renderHud;
}

export function _resetHudRender() { _renderHud = true; }

export function hudShortcutKey(e, keys = null) {
  if (!e || e.repeat) return false;
  if (hotkeyHit('LargeHUDToggle', e.code, e, keys)) {
    setValue('GUI', 'LargeHUD', !getBool('GUI', 'LargeHUD'));
    return true;
  }
  if (hotkeyHit('HUDToggle', e.code, e, keys)) {
    toggleHudRender();
    return true;
  }
  if (hotkeyHit('ToggleRetroPP', e.code, e, keys)) {
    toggleRetroPostprocessing();
    return true;
  }
  return false;
}

export const retroToggleKey = (e, keys = null) => !!e && hotkeyHit('ToggleRetroPP', e.code, e, keys);
