import { getPref, setPref } from './uiPrefs.js';
import { pageParam } from '../platform/pageQuery.js';

export const SKINS = Object.freeze(['enhanced', 'classic']);
export const DEFAULT_SKIN = 'enhanced';

export const SKIN_NAMES = Object.freeze({ enhanced: 'Enhanced Plus', classic: 'Classic' });

const clean = (v) => (SKINS.includes(v) ? v : null);

export function skinOverride(search = globalThis.location?.search ?? '') {
  return clean(pageParam('skin', search));
}

export function uiSkin(search) {
  return skinOverride(search) ?? clean(getPref('skin')) ?? DEFAULT_SKIN;
}

export const isEnhanced = (search) => uiSkin(search) === 'enhanced';

export const isEnhancedPlus = (search) => isEnhanced(search);

export const hotbarInForce = () => isEnhanced() && HOTBAR_STYLES.includes(getPref('quickbarStyle'));
export const HOTBAR_STYLES = Object.freeze(['hotbar', 'diamond']);

export function setUiSkin(skin) {
  if (!clean(skin)) return clean(getPref('skin')) ?? DEFAULT_SKIN;
  // A refused save returns null, so the caller carries the skin in the URL and the reload keeps the choice.
  return setPref('skin', skin) === false ? null : skin;
}

export const otherSkin = (skin = uiSkin()) => (skin === 'classic' ? 'enhanced' : 'classic');
