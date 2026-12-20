import { PIXEL_STACK } from './pixelifyFive.js';

export const DIALOG_CSS = `
/* ── DLG1: THE DECISION BOX (ui/enhanced/enhancedDialog.js) ───────────────── */
.dlg-shell { position: fixed; inset: 0; z-index: 38; display: flex; align-items: center; justify-content: center;
  padding: 24px; background: rgba(5,6,8,0.5); font-family: ${PIXEL_STACK};
  -webkit-font-smoothing: none; font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0;
  color: #d8cfae; }
/* A staff message stands over play without dimming it or taking the pointer from the world; only its window takes clicks. */
.dlg-shell.staffmsg { background: none; pointer-events: none; }
.dlg-shell.staffmsg .dlg-win { pointer-events: auto; }
.dlg-shell .dlg-win { width: auto; height: auto; min-width: min(340px, 92vw); max-width: min(560px, 92vw);
  max-height: 80dvh; }
/* UX-04: the box is a kit window (ui/dialogFace.js); its row text keeps the box's reading size and centring. */
.dlg-shell .dlg-win .dlg-body { padding: 22px 28px 18px; }
.dlg-shell .dlg-win .dlg-acts { justify-content: center; }
.dlg-body { padding: 22px 28px 18px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px;
  text-align: center; }
.dlg-row { margin: 0; font-size: 17px; line-height: 1.45; text-shadow: 2px 2px 0 rgba(0,0,0,0.85);
  overflow-wrap: anywhere; }
.dlg-row.hl { color: rgb(219,130,40); }
.dlg-row .dlg-cell + .dlg-cell { margin-left: 18px; }
.dlg-acts { display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; padding: 12px 20px 14px;
  border-top: 2px solid color-mix(in srgb, var(--ui-edge-mid) 55%, transparent); }
.dlg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  min-width: 112px; min-height: 44px; padding: 6px 18px; border: 2px solid color-mix(in srgb, var(--ui-edge-mid) 55%, transparent);
  font: inherit; font-size: var(--ui-fs-md, 16px); letter-spacing: 0.16em; text-indent: 0.16em; text-transform: uppercase;
  color: #d8cfae; cursor: pointer; text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.dlg-btn:hover, .dlg-btn:focus-visible, .dlg-btn.primary { color: var(--ui-mark); text-shadow: 2px 2px 0 rgb(93,77,12); }
.dlg-key { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px;
  padding: 0 4px; font-size: var(--ui-fs-xs, 12px); letter-spacing: 0; text-indent: 0; color: #0e1013; text-shadow: none;
  background: #c9bfa4; box-shadow: inset -2px -2px 0 #7a7260, inset 2px 2px 0 #efe8d6, 0 0 0 1px var(--ui-outline); }
.dlg-btn.primary .dlg-key { background: #e2b064; box-shadow: inset -2px -2px 0 #7a5424, inset 2px 2px 0 #f3cf86, 0 0 0 1px var(--ui-outline); }
/* PLEA-LOOP: a keyed menu another window covers is painted and takes no pointer - the press falls through to the
   canvas, and the host hands it to the window on top (ui/enhanced/enhancedDialog.js drawEnhancedChoice) */
.dlg-shell.dlg-covered { pointer-events: none; }
`;
