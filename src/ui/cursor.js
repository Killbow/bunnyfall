import { isEnhanced } from './uiSkin.js';
import { APP_ROOT } from '../platform/appRoot.js';

export const DFU_CURSOR_FILE = 'art/dfu-cursor/Cursor2.png';
export const DFU_CURSOR_HOTSPOT = Object.freeze([0, 0]);
export const dfuCursorUrl = (root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(DFU_CURSOR_FILE, root).href;

export const MAX_CURSOR_DIP = 32;

export const classicCursorCss = (url = dfuCursorUrl()) => {
  const arrow = `url("${url}") ${DFU_CURSOR_HOTSPOT[0]} ${DFU_CURSOR_HOTSPOT[1]}, auto`;
  return `
html, html *, html *::before, html *::after { cursor: ${arrow} !important; }
html canvas[style*="cursor: none"] { cursor: none !important; }
html input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), html textarea, html [contenteditable="true"] { cursor: text !important; }
`;
};

export const CURSOR_SCROLLBAR_CSS = `@media (any-pointer: fine) {
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: rgba(0,0,0,0.3); }
::-webkit-scrollbar-thumb { background: rgba(125,116,96,0.5); border: 2px solid rgba(0,0,0,0.3); border-radius: 0; } }`;

export const CLASSIC_CURSOR_STYLE_ID = 'df-classic-cursor';
const SCROLLBAR_STYLE_ID = 'df-cursor-scrollbars';

export function installCursor(doc = globalThis.document, { classic = !isEnhanced() } = {}) {
  if (!classic || !doc?.head || !doc.createElement) return false;
  const lay = (id, css) => {
    if (doc.getElementById?.(id)) return;
    const st = doc.createElement('style');
    st.id = id; st.textContent = css;
    doc.head.append(st);
  };
  lay(CLASSIC_CURSOR_STYLE_ID, classicCursorCss());
  lay(SCROLLBAR_STYLE_ID, CURSOR_SCROLLBAR_CSS);
  return true;
}
