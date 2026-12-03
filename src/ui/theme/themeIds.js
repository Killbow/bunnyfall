// The interface themes' ids and the one-time move from the old look prefs. A leaf: no imports, so the prefs store,
// the theme manager and the staff page can all read it.

export const THEME_IDS = Object.freeze(['classic', 'enhanced', 'grimoire', 'bunnyfall-grimoire']);
export const DEFAULT_THEME = 'bunnyfall-grimoire';
export const THEME_PREF = 'interfaceTheme';

export const cleanThemeId = (v) => (THEME_IDS.includes(v) ? v : null);

// The old look was three prefs: skin ('classic' | 'enhanced', default 'enhanced'), uiPack ('none' | 'grimoire', read
// under the classic skin only) and plusDress ('none' | 'grimoire', default 'grimoire', read under the enhanced skin
// only). A value equal to its default was never stored, so a missing key means the default.
export function themeFromLegacyLook(stored) {
  const p = stored && typeof stored === 'object' ? stored : {};
  if (p.skin === 'classic') return p.uiPack === 'grimoire' ? 'grimoire' : 'classic';
  return p.plusDress === 'none' ? 'enhanced' : 'bunnyfall-grimoire';
}

export const LEGACY_LOOK_KEYS = Object.freeze(['skin', 'uiPack', 'plusDress']);

// Old page addresses still open the look they named: ?skin=classic, ?uipack=grimoire, ?dress=none. ?theme= is the
// address to use now.
export function themeFromSearch(params) {
  const direct = cleanThemeId(params.get('theme'));
  if (direct) return direct;
  const skin = params.get('skin'), pack = params.get('uipack'), dress = params.get('dress');
  if (skin === 'classic') return pack === 'grimoire' ? 'grimoire' : 'classic';
  if (skin === 'enhanced') return dress === 'none' ? 'enhanced' : dress === 'grimoire' ? 'bunnyfall-grimoire' : null;
  if (dress === 'none') return 'enhanced';
  if (dress === 'grimoire') return 'bunnyfall-grimoire';
  return null;
}
