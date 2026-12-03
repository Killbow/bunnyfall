// What is left of the two skins. There is one interface now (docs/UI.md) and a theme decides only how it looks
// (ui/theme/themeManager.js), so nothing here reads a pref. The hotbar's switch lives here until it moves to the
// quickslots.
import { getPref } from './uiPrefs.js';

export const HOTBAR_STYLES = Object.freeze(['hotbar', 'diamond']);
export const hotbarInForce = () => HOTBAR_STYLES.includes(getPref('quickbarStyle'));
