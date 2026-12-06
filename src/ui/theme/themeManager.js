// The theme manager: the one place that knows which interface theme is worn. It reads the choice (a page address
// first, then the player's pref, then the default), writes it to the page as html[data-ui-theme] with every token's
// value, mounts the theme's decoration and tells whoever asked to hear of a change. Nothing else decides a look.

import { getPref, setPref, loadPrefs } from '../uiPrefs.js';
import { THEME_PREF, DEFAULT_THEME, THEME_IDS, cleanThemeId, themeFromSearch } from './themeIds.js';
import { THEMES, PALETTES, DEFAULT_PALETTE } from './themes.js';
import { LEGACY_ALIASES } from './tokens.js';

export const THEME_STYLE_ID = 'ui-theme-tokens';
export const PALETTE_PREF = 'plusTheme';

let _params = null, _paramsOf = null;
const paramsOf = (search) => {
  if (_paramsOf !== search) { _params = new URLSearchParams(search); _paramsOf = search; }
  return _params;
};

export function themeOverride(search = globalThis.location?.search ?? '') {
  return themeFromSearch(paramsOf(search));
}
export function activeThemeId(search) {
  return themeOverride(search) ?? cleanThemeId(getPref(THEME_PREF)) ?? DEFAULT_THEME;
}
export const activeTheme = (search) => THEMES[activeThemeId(search)];
export const themeFamily = (search) => activeTheme(search).family;

export const cleanPalette = (id) => (Object.hasOwn(PALETTES, id) ? id : null);
// The palette the player picked for a theme that can be recoloured, whatever theme is worn now.
export const playerPalette = () => cleanPalette(getPref(PALETTE_PREF)) ?? DEFAULT_PALETTE;
// A theme with a fixed palette wears it; one without wears the player's.
export function activePalette(search) {
  const th = activeTheme(search);
  if (th.family !== 'stone') return DEFAULT_PALETTE;
  return th.palette ?? playerPalette();
}

// The Grimoire's choices: a theme that fixes one answers for it, otherwise the player's pref does.
export const dressOption = (key, prefValue, search) => activeTheme(search).dressOptions?.[key] ?? prefValue;
export const dressOptionFixed = (key, search) => activeTheme(search).dressOptions?.[key] !== undefined;

// A decoration is the part of a theme family that is more than tokens: the Grimoire's book art and page turns.
// Each registers itself here, so this module stays below them.
const _decorations = new Map();
export function registerDecoration(family, { mount, unmount }) { _decorations.set(family, { mount, unmount }); }

const _listeners = new Set();
export function onThemeChange(fn) { _listeners.add(fn); return () => _listeners.delete(fn); }
export const themeListenerCount = () => _listeners.size;

// The controls whose lettering stands on the control's own ground, and the pages that set it back.
export const CONTROL_CONTEXT = Object.freeze(['.ui-btn', '.ui-tab', '.ui-chip', '.ui-tile', '.ui-head', '.ui-foot', '.ui-slot', '[data-grim="wood"]']);
export const PAGE_CONTEXT = Object.freeze(['.ui-window', '.ui-panel', '.ui-menu', '.ui-toast', '[data-grim="ink"]']);

const block = (sel, tokens) => `${sel} {\n${Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`;

export function themeTokensCss(themes = THEMES) {
  const out = ['/* The design tokens, one block a theme (ui/theme/themeManager.js). Generated: edit ui/theme/themes.js. */'];
  // The keys any theme changes on a control: a preview of a theme that changes none must set them back, because the
  // page round it may wear a theme that does.
  const controlKeys = [...new Set(THEME_IDS.flatMap((id) => Object.keys(themes[id].onControl ?? {})))];
  for (const id of THEME_IDS) {
    const th = themes[id];
    const root = `:root[data-ui-theme="${id}"]`;
    // A preview of the theme (ui/theme/themePicker.js) is any element wearing data-ui-preview: the tokens inherit
    // into it, shadow tree included.
    const pv = `[data-ui-preview="${id}"]`;
    const over = th.overWorld;
    const control = `:is(${CONTROL_CONTEXT.join(', ')})`;
    const pageSel = `:is(${PAGE_CONTEXT.join(', ')})`;
    if (over) {
      // The root is "over the world"; a page sets the page's values back, and so does a preview, which shows a window.
      out.push(block(root, { ...th.tokens, ...over }));
      out.push(block(pv, th.tokens));
      const keys = [...new Set([...Object.keys(over), ...Object.keys(th.onControl ?? {})])];
      out.push(block(`${root} ${pageSel}`, Object.fromEntries(keys.map((k) => [k, th.tokens[k]]))));
    } else {
      out.push(block(`${root}, ${pv}`, th.tokens));
    }
    // The older names follow the tokens on stone. On parchment they keep their dark values, which the Grimoire's
    // own sheet repaints for the windows not yet moved to the tokens.
    if (th.family === 'stone') out.push(block(root, LEGACY_ALIASES));
    if (th.onControl) {
      const page = Object.fromEntries(Object.keys(th.onControl).map((k) => [k, th.tokens[k]]));
      out.push(block(`${root} ${control}, :root ${pv}${pv} ${control}`, th.onControl));
      out.push(block(`${root} ${control} ${pageSel}`, page));
    } else if (controlKeys.length) {
      out.push(block(`:root ${pv}${pv} ${control}`, Object.fromEntries(controlKeys.map((k) => [k, th.tokens[k]]))));
    }
    if (th.family === 'stone' && th.palette === null) {
      for (const [pid, p] of Object.entries(PALETTES)) {
        if (Object.keys(p.tokens).length) out.push(block(`${root}[data-ui-palette="${pid}"], ${pv}[data-ui-palette="${pid}"]`, p.tokens));
      }
    }
  }
  out.push(block(':root:not([data-ui-theme])', { ...themes[DEFAULT_THEME].tokens, ...(themes[DEFAULT_THEME].overWorld ?? {}) }));
  return out.join('\n');
}

let _applied = new WeakMap();

// Writes the active theme to a document. Safe to call again and again: it adds nothing twice, and a call that
// changes nothing touches nothing.
export function applyTheme(doc = globalThis.document, search) {
  const root = doc?.documentElement;
  if (!root?.dataset || !doc.head) return null;
  const th = activeTheme(search);
  const palette = activePalette(search);
  if (!doc.getElementById(THEME_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = THEME_STYLE_ID;
    st.textContent = themeTokensCss();
    // First in the head: every other sheet reads these, none of them outranks a later one by order.
    doc.head.prepend(st);
  }
  const was = _applied.get(doc);
  if (root.dataset.uiTheme !== th.id) root.dataset.uiTheme = th.id;
  if (root.dataset.uiFamily !== th.family) root.dataset.uiFamily = th.family;
  if (root.dataset.uiPalette !== palette) root.dataset.uiPalette = palette;
  // The older sheets' colour rules are keyed on this name.
  if (root.dataset.plusTheme !== palette) root.dataset.plusTheme = palette;
  if (was && was.family !== th.family) _decorations.get(was.family)?.unmount?.(doc);
  // Mounted on every apply: a decoration's own options (the Grimoire's pages, lettering) may have changed with the theme.
  _decorations.get(th.family)?.mount?.(doc, th);
  _applied.set(doc, { id: th.id, family: th.family, palette });
  return th;
}

function announce(doc, before) {
  const now = activeThemeId();
  for (const fn of [..._listeners]) {
    try { fn(now, before, doc); } catch (e) { console.warn('[theme] a listener threw', e); }
  }
}

// Wears a theme now, with no reload. An unknown id wears nothing new and returns null.
export function setTheme(id, doc = globalThis.document) {
  const want = cleanThemeId(id);
  if (!want) return null;
  const before = activeThemeId();
  const saved = setPref(THEME_PREF, want);
  applyTheme(doc);
  if (before !== activeThemeId()) announce(doc, before);
  return saved === false ? null : want;
}
export const resetTheme = (doc) => setTheme(DEFAULT_THEME, doc);

export function setPalette(id, doc = globalThis.document) {
  const want = cleanPalette(id);
  if (!want) return false;
  setPref(PALETTE_PREF, want);
  applyTheme(doc);
  announce(doc, activeThemeId());
  return true;
}

// For another document of the game's (the staff page in its frame, the chat's own window): wear what the game wears
// and keep wearing it. Returns the function that stops following.
export function followTheme(doc = globalThis.document, win = doc?.defaultView) {
  applyTheme(doc);
  // The choice was stored by another document: read it again, then wear it.
  const again = () => { loadPrefs(); applyTheme(doc); };
  const onMsg = (e) => { if (e?.data && e.data.uiTheme === 'changed' && e.origin === win.location?.origin) again(); };
  win?.addEventListener?.('storage', again);
  win?.addEventListener?.('message', onMsg);
  return () => { win?.removeEventListener?.('storage', again); win?.removeEventListener?.('message', onMsg); };
}

// The token contexts for a page with selectors of its own (the staff panel's cards and buttons): what a page sets
// back and what a control changes, for every theme that has such contexts.
export function contextCss({ page = [], control = [] } = {}, themes = THEMES) {
  const out = [];
  for (const id of THEME_IDS) {
    const th = themes[id];
    const root = `:root[data-ui-theme="${id}"]`;
    const keys = [...new Set([...Object.keys(th.overWorld ?? {}), ...Object.keys(th.onControl ?? {})])];
    if (th.overWorld && page.length) out.push(block(`${root} :is(${page.join(', ')})`, Object.fromEntries(keys.map((k) => [k, th.tokens[k]]))));
    if (th.onControl && control.length) out.push(block(`${root} :is(${control.join(', ')})`, th.onControl));
  }
  return out.join('\n');
}

export function _resetThemeForTests() { _applied = new WeakMap(); _listeners.clear(); _params = null; _paramsOf = null; }
