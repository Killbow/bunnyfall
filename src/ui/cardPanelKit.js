// @ts-check
import { frameCss, scopeRules, FRAME_TONES } from './enhancedFrame.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { STONE_DIM, STONE_WORD, STONE_RED } from './enhancedPlusStyle.js';
import { PIXEL_FONT_CSS } from './pixelifyFive.js';
import { t } from './textManager.js';

export const CARD_KIT_STYLE_ID = 'dfcards-kit-style';
export const isCardPanelSelector = (/** @type {string} */ sel) => /\.df(?:cards|iliac|gambit)(?![\w-])|\.dfgambit-[a-z]/.test(sel);
export const cardKitCss = () => scopeRules(frameCss(), isCardPanelSelector);

/** @param {any} doc */
export function dressCardPanel(doc = globalThis.document) {
  if (!doc?.createElement) return false;
  if (doc.head) injectEnhancedFonts(doc);
  return false;
  const st = doc.createElement('style');
  st.id = CARD_KIT_STYLE_ID;
  st.textContent = cardKitCss();
  (doc.head ?? doc.body)?.append(st);
  return true;
}

const CHROME_ROOT = '.card-panel-root';
const CHROME_CSS = `
.card-panel-root, .card-panel-root * { box-sizing: border-box; }
.card-panel-root { position: fixed; z-index: 13; margin: 0; padding: 0 12px 10px; border-width: 2px; border-style: solid; ${PIXEL_FONT_CSS} font-size: var(--ui-fs-sm, 14px); line-height: 1.35;
  color: var(--ui-text); --cp-dim: #b9ab93; --cp-word: #d8cfae; --cp-red: #ff9a8a;
  max-height: calc(100vh - 36px); overflow: auto; overscroll-behavior: contain; }
.card-panel-root .tablehead { display: flex; align-items: center; gap: 8px; margin: 0 -12px 8px; padding: 7px 12px 6px; border-bottom-width: 2px; border-bottom-style: solid;
  font: inherit; font-size: var(--ui-fs-sm, 14px); }
.card-panel-root .tabletitle { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: 0.12em;
  text-transform: uppercase; color: #efe0b8; text-shadow: 2px 2px 0 var(--ui-text-edge); }
.card-panel-root .fold { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-width: 2px; border-style: solid;
  color: var(--ui-text); line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none; }
.card-panel-root .tablenote { margin: 0 0 6px; font-size: var(--ui-fs-xs, 12px); color: var(--cp-dim); }
.card-panel-root .msg { margin: 6px 0 0; padding: 3px 0 3px 8px; border-left: 3px solid transparent; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.card-panel-root .msg.warn { color: #ffc4bb; border-left-color: #b83a2e; background: rgba(120,30,20,0.3); }
.card-panel-root .msg.wait { color: var(--cp-word); border-left-color: ${FRAME_TONES.brassLo}; }
.card-panel-root .msg.turn { color: ${FRAME_TONES.brassHi}; border-left-color: ${FRAME_TONES.brassHi}; background: linear-gradient(90deg, color-mix(in srgb, var(--ui-accent-hi) 13%, transparent), transparent 85%); }
.card-panel-root .tableacts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
.card-panel-root button { margin: 0; padding: 3px 10px; border-width: 2px; border-style: solid; font: inherit; font-size: 13px; color: var(--ui-text); text-align: center; cursor: pointer; }
.card-panel-root button[data-kind="primary"] { color: #fff2cc; }
.card-panel-root button[data-kind="quiet"], .card-panel-root button[data-kind="warn"] { margin-left: auto; }
.card-panel-root button:disabled { color: rgba(239,232,214,0.45); cursor: default; }
.card-panel-root input { font: inherit; }
.card-panel-root input[type=range] { accent-color: ${FRAME_TONES.brass}; }
/* the log: room for four lines of 16px under its rule, the first 4px down - so scrolled to the newest, the top of its
   window stands on a whole line (a line a fixed box: the five's own face would grow one that holds a 5) */
.card-panel-root .log { margin-top: 8px; padding: 0 0 4px; border-top-width: 2px; border-top-style: solid; max-height: 70px; overflow-y: auto; font-size: var(--ui-fs-xs, 12px); color: var(--cp-dim); }
.card-panel-root .log > div { height: 16px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card-panel-root .log > div:first-child { margin-top: 4px; }
.card-panel-root.collapsed .tablenote, .card-panel-root.collapsed .log { display: none; }
:root[data-plus-theme="stone"] .card-panel-root { --cp-dim: ${STONE_DIM}; --cp-word: ${STONE_WORD}; --cp-red: ${STONE_RED}; }
@media (pointer: coarse) { .card-panel-root button, .card-panel-root .fold { min-height: 44px; } .card-panel-root .fold { width: 44px; } }
`;
export const cardPanelChromeCss = (/** @type {string} */ root) => CHROME_CSS.replaceAll(CHROME_ROOT, root);

/**
 * @param {any} fold
 * @param {boolean} collapsed
 */
export function foldWords(fold, collapsed) {
  const words = collapsed ? t('cards.table.fold.show', 'Expand panel') : t('cards.table.fold.hide', 'Collapse panel');
  fold.title = words;
  fold.setAttribute?.('aria-label', words);
}
