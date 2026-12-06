// Whether the hotbar is on: the quick bar's style pref (ui/enhancedHotbar.js draws it, items/quickslots.js and
// ui/input.js ask).
import { getPref } from './uiPrefs.js';

export const HOTBAR_STYLES = Object.freeze(['hotbar', 'diamond']);
export const hotbarInForce = () => HOTBAR_STYLES.includes(getPref('quickbarStyle'));
