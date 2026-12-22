// The kit's sheet: the build of every shared piece (sizes, spacing, type) and the paint of the few pieces the frame
// sheet does not dress (tooltip, menu rows, toast, states). It names tokens only: a colour here is a bug, and
// tools/uiCheck.mjs fails on one.

import { Z_CSS } from './layers.js';

export const KIT_STYLE_ID = 'ui-kit';

export const KIT_CSS = `
/* ── THE KIT (ui/kit/kitCss.js). Build here; paint in ui/enhancedFrame.js and the theme's tokens. ── */
${Z_CSS}

.ui-layer { position: fixed; inset: 0; display: grid; place-items: center; padding: 16px; box-sizing: border-box;
  z-index: var(--ui-z-window); pointer-events: none; }
/* One row the layer's own height: a window's max-height (a share of that row) then holds while the row is sized, and a
   window taller than its content box scrolls in its body, centred, instead of the row growing past the screen. */
.ui-layer { grid-template-rows: minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); }
.ui-layer > * { pointer-events: auto; }
.ui-layer[aria-modal="true"] { background: var(--ui-overlay); pointer-events: auto; }

.ui-window { box-sizing: border-box; display: flex; flex-direction: column; min-width: min(300px, 100%);
  max-width: min(960px, 100%); max-height: min(88dvh, 100%); border: var(--ui-frame-width) solid transparent;
  color: var(--ui-text); font-family: var(--ui-font); font-size: var(--ui-fs-md); line-height: var(--ui-lh); }
.ui-window[data-size="sm"] { width: min(420px, 100%); }
.ui-window[data-size="md"] { width: min(640px, 100%); }
.ui-window[data-size="lg"] { width: min(920px, 100%); }
/* A question is read whole: a small window's title wraps instead of being cut. */
.ui-window[data-size="sm"] .ui-title { white-space: normal; overflow: visible; font-size: var(--ui-fs-lg); }
.ui-head { display: flex; align-items: center; gap: var(--ui-gap); padding: 8px var(--ui-pad); border-bottom: 2px solid transparent;
  flex: none; }
.ui-title { flex: 1; min-width: 0; margin: 0; font-family: var(--ui-font-title); font-size: var(--ui-fs-xl); font-weight: 400;
  line-height: 1.15; color: var(--ui-title); text-transform: var(--ui-title-case); letter-spacing: var(--ui-title-track);
  text-shadow: var(--ui-text-shadow); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-sub { margin: 0; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.ui-body { flex: 1; min-height: 0; overflow: auto; padding: var(--ui-pad); display: flex; flex-direction: column; gap: var(--ui-gap);
  scrollbar-color: var(--ui-scroll-thumb) var(--ui-scroll-track); }
.ui-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--ui-gap);
  padding: 10px var(--ui-pad); border-top: 2px solid transparent; flex: none; }
.ui-foot > .ui-note { margin-right: auto; }

.ui-panel { box-sizing: border-box; border: 2px solid transparent; padding: var(--ui-pad); color: var(--ui-text);
  display: flex; flex-direction: column; gap: var(--ui-gap); }
.ui-heading { margin: 0; padding-bottom: 4px; border-bottom: 2px solid transparent; font-family: var(--ui-font-title);
  font-size: var(--ui-fs-lg); font-weight: 400; color: var(--ui-heading); text-transform: var(--ui-title-case);
  letter-spacing: var(--ui-title-track); text-shadow: var(--ui-text-shadow); }
.ui-note { margin: 0; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.ui-note[data-kind="ok"] { color: var(--ui-ok); }
.ui-note[data-kind="warn"] { color: var(--ui-warn); }
.ui-note[data-kind="danger"] { color: var(--ui-danger); }
.ui-rule { height: 0; margin: 4px 0; border: 0; border-top: 1px solid var(--ui-line-soft); }
.ui-stack { display: flex; flex-direction: column; gap: var(--ui-gap); min-width: 0; }
.ui-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-gap); min-width: 0; }
.ui-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--ui-grid-min, 180px), 1fr)); gap: var(--ui-gap); }

.ui-btn, .ui-close { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: var(--ui-control); padding: 0 14px; border: 2px solid transparent; border-radius: var(--ui-radius);
  font-family: var(--ui-font-title); font-size: var(--ui-fs-md); line-height: 1; color: var(--ui-btn-text);
  text-transform: var(--ui-title-case); letter-spacing: var(--ui-title-track); cursor: pointer; user-select: none;
  white-space: nowrap; }
a.ui-btn { text-decoration: none; }
.ui-btn.ui-btn--primary { color: var(--ui-btn-primary-text); }
.ui-btn.ui-btn--danger { color: var(--ui-btn-danger-text); }
.ui-btn.ui-btn--quiet { min-height: calc(var(--ui-control) - 8px); padding: 0 10px; font-size: var(--ui-fs-sm); }
.ui-btn:disabled, .ui-btn[disabled], .ui-close:disabled { color: var(--ui-text-mute); cursor: default; }
.ui-btn[aria-busy="true"] { cursor: progress; }
.ui-btn[aria-busy="true"]::after { content: ''; width: 8px; height: 8px; background: currentColor;
  animation: ui-fade var(--ui-dur-slow) steps(2, end) infinite alternate; }
.ui-btn:focus-visible, .ui-close:focus-visible, .ui-tab:focus-visible, .ui-tile:focus-visible, .ui-row:focus-visible,
.ui-menu-item:focus-visible, .ui-check:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-close { min-width: var(--ui-control); padding: 0 12px; }
.ui-key { display: inline-block; min-width: 1.4em; padding: 1px 4px; border: 1px solid var(--ui-line); font-family: var(--ui-font-data);
  font-size: var(--ui-fs-xs); line-height: 1.2; text-align: center; color: var(--ui-text-dim); text-transform: none; letter-spacing: 0; }

.ui-tabs { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.ui-tab { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; min-height: var(--ui-control); padding: 0 12px;
  border: 0; border-bottom: 2px solid transparent; background: none; font-family: var(--ui-font-title); font-size: var(--ui-fs-sm);
  color: var(--ui-text-dim); text-transform: var(--ui-title-case); letter-spacing: var(--ui-title-track); cursor: pointer; }
.ui-tab.on, .ui-tab[aria-selected="true"] { color: var(--ui-mark); border-bottom-color: var(--ui-accent); }
.ui-tab .ui-count { font-family: var(--ui-font-data); font-size: var(--ui-fs-xs); color: inherit; opacity: 0.85; }

.ui-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ui-label { font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.ui-input { box-sizing: border-box; width: 100%; min-height: var(--ui-control); padding: 0 10px; border: 2px solid transparent;
  border-radius: var(--ui-radius); font-family: var(--ui-font); font-size: var(--ui-fs-md); color: var(--ui-input-text); }
textarea.ui-input { padding: 8px 10px; min-height: 84px; resize: vertical; line-height: var(--ui-lh); }
.ui-input::placeholder { color: var(--ui-text-mute); opacity: 1; }
.ui-input[aria-invalid="true"] { border-color: var(--ui-danger); }
.ui-check { display: inline-flex; align-items: center; gap: 8px; min-height: var(--ui-control); cursor: pointer; color: var(--ui-text); }
.ui-check input { width: 16px; height: 16px; margin: 0; accent-color: var(--ui-accent); }

.ui-list { box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; overflow: auto; margin: 0; padding: 0;
  border: 2px solid transparent; background-color: var(--ui-surface-sunk); list-style: none;
  scrollbar-color: var(--ui-scroll-thumb) var(--ui-scroll-track); }
.ui-row { box-sizing: border-box; display: flex; align-items: center; gap: var(--ui-gap); min-height: var(--ui-row); padding: 4px 10px;
  border: 0; border-bottom: 1px solid transparent; background-color: transparent; font: inherit; color: var(--ui-text);
  text-align: left; width: 100%; }
button.ui-row, .ui-row[role="option"], .ui-row[tabindex] { cursor: pointer; }
.ui-row:hover, .ui-row:focus-visible { background-color: var(--ui-surface-hover); }
.ui-row.on, .ui-row[aria-selected="true"] { background-color: var(--ui-surface-selected); color: var(--ui-mark); }
.ui-row > .ui-row-main { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-row > .ui-row-note { flex: none; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.ui-row > .ui-row-value { flex: none; font-family: var(--ui-font-data); font-variant-numeric: lining-nums tabular-nums; }

.ui-tile { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  min-height: 64px; padding: 8px; border: 2px solid transparent; font: inherit; color: var(--ui-btn-text); cursor: pointer; text-align: center; }
.ui-tile.on, .ui-tile[aria-pressed="true"] { color: var(--ui-mark); }
.ui-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 1px solid transparent;
  font-size: var(--ui-fs-xs); line-height: 1.4; color: var(--ui-text); white-space: nowrap; }
.ui-chip[data-kind="ok"] { color: var(--ui-ok); }
.ui-chip[data-kind="warn"] { color: var(--ui-warn); }
.ui-chip[data-kind="danger"] { color: var(--ui-danger); }
.ui-chip[data-kind="info"] { color: var(--ui-info); }
.ui-well { box-sizing: border-box; border: 2px solid transparent; background-color: var(--ui-surface-sunk); padding: 8px; }

.ui-meter { box-sizing: border-box; position: relative; height: 14px; border: 2px solid transparent; background-color: var(--ui-track); overflow: hidden; }
.ui-meter-fill { display: block; height: 100%; width: calc(var(--ui-meter, 0) * 100%); background-color: var(--ui-accent);
  transition: width var(--ui-dur) var(--ui-ease); }
.ui-meter[data-kind="health"] .ui-meter-fill { background-color: var(--ui-health); }
.ui-meter[data-kind="magicka"] .ui-meter-fill { background-color: var(--ui-magicka); }
.ui-meter[data-kind="fatigue"] .ui-meter-fill { background-color: var(--ui-fatigue); }
.ui-meter[data-kind="ok"] .ui-meter-fill { background-color: var(--ui-ok); }
.ui-meter[data-kind="warn"] .ui-meter-fill { background-color: var(--ui-warn); }
.ui-meter[data-kind="danger"] .ui-meter-fill { background-color: var(--ui-danger); }

.ui-tip { position: fixed; z-index: var(--ui-z-tip); box-sizing: border-box; max-width: min(320px, calc(100vw - 16px)); padding: 6px 10px;
  border: 1px solid var(--ui-tip-line); background-color: var(--ui-tip); color: var(--ui-tip-text); font-family: var(--ui-font);
  font-size: var(--ui-fs-sm); line-height: 1.35; box-shadow: var(--ui-shadow-soft); pointer-events: none; white-space: pre-line; }
.ui-tip > strong { display: block; font-weight: 400; color: var(--ui-tip-text); font-family: var(--ui-font-title); }

.ui-menu { position: fixed; z-index: var(--ui-z-menu); box-sizing: border-box; min-width: 180px; max-width: min(340px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px); overflow: auto; padding: 4px; gap: 0; border: 2px solid transparent; font-family: var(--ui-font);
  font-size: var(--ui-fs-md); }
.ui-menu-item { box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%; min-height: var(--ui-row);
  padding: 4px 10px; border: 0; background: none; font: inherit; color: var(--ui-text); text-align: left; cursor: pointer; }
.ui-menu-item:hover, .ui-menu-item:focus-visible { background-color: var(--ui-surface-hover); color: var(--ui-mark); }
.ui-menu-item[data-kind="danger"] { color: var(--ui-danger); }
.ui-menu-item:disabled { color: var(--ui-text-mute); cursor: default; background: none; }
.ui-menu-item > .ui-row-note { margin-left: auto; font-size: var(--ui-fs-xs); color: var(--ui-text-mute); }

.ui-toasts { position: fixed; right: 16px; bottom: 16px; z-index: var(--ui-z-toast); display: flex; flex-direction: column;
  align-items: flex-end; gap: 6px; pointer-events: none; }
.ui-toast { box-sizing: border-box; display: flex; flex-direction: column; max-width: min(380px, calc(100vw - 32px));
  padding: 8px 12px; border: 2px solid transparent; border-left-width: 4px; font-family: var(--ui-font); font-size: var(--ui-fs-sm); color: var(--ui-text); gap: 2px; }
.ui-toast[data-kind="ok"] { border-left-color: var(--ui-ok); }
.ui-toast[data-kind="warn"] { border-left-color: var(--ui-warn); }
.ui-toast[data-kind="danger"] { border-left-color: var(--ui-danger); }

.ui-empty, .ui-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  min-height: 96px; padding: var(--ui-pad); text-align: center; color: var(--ui-text-dim); font-size: var(--ui-fs-sm); }
.ui-empty > strong { font-weight: 400; font-family: var(--ui-font-title); font-size: var(--ui-fs-md); color: var(--ui-text); }
.ui-empty[data-kind="error"] > strong { color: var(--ui-warn); }
.ui-empty > .ui-btn { margin-top: 4px; }
.ui-liststate { grid-column: 1 / -1; list-style: none; margin: 0; padding: 0; }
.ui-loading::before { content: ''; width: 10px; height: 10px; background: var(--ui-accent);
  animation: ui-fade var(--ui-dur-slow) steps(2, end) infinite alternate; }

@media (max-width: 520px) {
  .ui-layer { padding: 6px; }
  .ui-window { max-height: 100%; }
  .ui-foot { justify-content: stretch; }
  .ui-foot > .ui-btn { flex: 1; }
}
`;

export function mountKitStyle(doc = globalThis.document) { mountSheet(KIT_STYLE_ID, KIT_CSS, doc); }

// A window's own layout sheet, mounted once by id. Layout only (grid, sizes, gaps): colours, fonts and borders come
// from role classes and tokens (docs/UI.md, "A window that needs a layout of its own").
export function mountSheet(id, css, doc = globalThis.document) {
  if (!doc?.head || doc.getElementById(id)) return;
  const st = doc.createElement('style');
  st.id = id;
  st.textContent = css;
  doc.head.append(st);
}
