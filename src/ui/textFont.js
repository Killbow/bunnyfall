import { getPref, setPref } from './uiPrefs.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { activeTheme, onThemeChange } from './theme/themeManager.js';

export const TEXT_FONT_STYLE_ID = 'dfo-text-font';
// 'theme' is the face the active interface theme starts with (ui/theme/themes.js): the pixel face in Classic, the
// Book face in the others. It is the default, so a player who never chose follows the theme.
export const THEME_TEXT_FONT = 'theme';
export const TEXT_FONTS = Object.freeze({ theme: 'Theme’s own', book: 'Book', alegreya: 'Alegreya', game: 'Pixel', sans: 'Sans', mono: 'Monospace', dyslexic: 'Dyslexic', system: 'My font' });
export const DEFAULT_TEXT_FONT = 'book';
// The Book face is Vollkorn (2026-12-01); Alegreya, the Book face before it, stays a choice of its own.
export const BOOK_FAMILY = 'Vollkorn';
export const BOOK_DIR = 'fonts/vollkorn';
export const ALEGREYA_FAMILY = 'Alegreya';
export const ALEGREYA_DIR = 'fonts/alegreya';
export const DYSLEXIC_FAMILY = 'OpenDyslexic';
export const DYSLEXIC_DIR = 'fonts/opendyslexic';
export const TEXT_STACKS = Object.freeze({
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif",
  mono: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace",
  dyslexic: `'${DYSLEXIC_FAMILY}', 'Comic Sans MS', sans-serif`,
  book: `'${BOOK_FAMILY}', Georgia, 'Palatino Linotype', 'Book Antiqua', serif`,
  alegreya: `'${ALEGREYA_FAMILY}', Georgia, 'Palatino Linotype', 'Book Antiqua', serif`,
});
export const KEEP_SELECTORS = Object.freeze(['.px-wordmark', '.shell .brand h1', '.look-emblem']);

export const cleanFamily = (name) => String(name ?? '').replace(/["'\\{}<>;\n\r]/g, '').replace(/\s+/g, ' ').trim().slice(0, 64);

// What the player chose (may be 'theme'), and the face that choice means right now.
export const textFontChoice = () => (Object.hasOwn(TEXT_FONTS, getPref('textFont')) ? getPref('textFont') : THEME_TEXT_FONT);
export const textFont = () => {
  const id = textFontChoice();
  if (id !== THEME_TEXT_FONT) return id;
  const own = activeTheme().textFont;
  return Object.hasOwn(TEXT_FONTS, own) && own !== THEME_TEXT_FONT ? own : DEFAULT_TEXT_FONT;
};
export const textFontSystem = () => cleanFamily(getPref('textFontSystem'));

export function wordStack(id = textFont(), system = textFontSystem()) {
  if (id === 'system') return system ? `'${system}', ${TEXT_STACKS.sans}` : null;
  return TEXT_STACKS[id] ?? null;
}

const fontUrl = (file, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/', dir = DYSLEXIC_DIR) => new URL(`${dir}/${file}`, root).href;

export function fontFaceCss(id) {
  if (id === 'dyslexic') {
    return `@font-face { font-family: '${DYSLEXIC_FAMILY}'; font-weight: 400; font-display: swap; src: url("${fontUrl('opendyslexic-latin-400-normal.woff2')}") format('woff2'); }
@font-face { font-family: '${DYSLEXIC_FAMILY}'; font-weight: 700; font-display: swap; src: url("${fontUrl('opendyslexic-latin-700-normal.woff2')}") format('woff2'); }
`;
  }
  const serifFaces = (family, dir, stem) => {
    const at = (f) => fontUrl(f, undefined, dir);
    return `@font-face { font-family: '${family}'; font-weight: 400; font-display: swap; src: url("${at(`${stem}-latin-400-normal.woff2`)}") format('woff2'); }
@font-face { font-family: '${family}'; font-weight: 400; font-style: italic; font-display: swap; src: url("${at(`${stem}-latin-400-italic.woff2`)}") format('woff2'); }
@font-face { font-family: '${family}'; font-weight: 700; font-display: swap; src: url("${at(`${stem}-latin-700-normal.woff2`)}") format('woff2'); }
`;
  };
  if (id === 'book') return serifFaces(BOOK_FAMILY, BOOK_DIR, 'vollkorn');
  if (id === 'alegreya') return serifFaces(ALEGREYA_FAMILY, ALEGREYA_DIR, 'alegreya');
  return '';
}

// Vollkorn and Alegreya draw old-style figures by default, so a 0 reads as the letter o in counts and prices ("o items",
// "GOLD o"). The page asks for lining figures once, on the body, and every element inherits them; a rule that sets its
// own font-variant-numeric names lining-nums with it.
export function textFontCss(id = textFont(), system = textFontSystem()) {
  const words = wordStack(id, system);
  const keep = [...KEEP_SELECTORS, ...KEEP_SELECTORS.map((q) => `${q} *`)].join(', ');
  let css = '/* TEXT-FONT: ui/textFont.js */\n';
  css += fontFaceCss(id);
  if (words) {
    css += `:root { --dfo-text-font: ${words}; }
body, body *:not(:is(${keep})) { font-family: var(--dfo-text-font) !important; -webkit-font-smoothing: auto !important; font-synthesis: weight style !important; }
body { font-variant-numeric: lining-nums; }
`;
  }
  return css;
}

let _following = false;
export function mountTextFont(doc = globalThis.document) {
  if (!doc?.head) return false;
  // A theme brings its own face for a player who never chose one.
  if (!_following) { _following = true; onThemeChange((now, was, d) => mountTextFont(d ?? doc)); }
  const root = doc.documentElement;
  if (root?.dataset) root.dataset.textFont = textFont();
  let st = doc.getElementById(TEXT_FONT_STYLE_ID);
  if (!st) { st = doc.createElement('style'); st.id = TEXT_FONT_STYLE_ID; }
  st.textContent = textFontCss();
  // Append every time, so the sheet stays after the skin and dress sheets.
  doc.head.append(st);
  return true;
}

export function setTextFont(id, doc = globalThis.document) {
  if (!Object.hasOwn(TEXT_FONTS, id)) return false;
  setPref('textFont', id);
  mountTextFont(doc);
  return true;
}
export function setTextFontSystem(name, doc = globalThis.document) {
  setPref('textFontSystem', cleanFamily(name));
  mountTextFont(doc);
  return true;
}

export async function installedFamilies(win = globalThis) {
  if (typeof win?.queryLocalFonts !== 'function') return [];
  try {
    const fonts = await win.queryLocalFonts();
    return [...new Set(fonts.map((f) => f.family).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  } catch { return []; }
}
export const canListFonts = (win = globalThis) => typeof win?.queryLocalFonts === 'function';

/**
 * @param {string[]} families
 * @param {string} typed
 */
export function fontMatches(families, typed) {
  const q = String(typed ?? '').trim().toLowerCase();
  if (!q || families.some((f) => f.toLowerCase() === q)) return [...families];
  const starts = [], holds = [];
  for (const f of families) { const n = f.toLowerCase(); if (n.startsWith(q)) starts.push(f); else if (n.includes(q)) holds.push(f); }
  return [...starts, ...holds];
}
