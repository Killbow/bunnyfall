// Buttons that share a bar share a size, in every theme: a row is equal columns that wrap evenly. A theme paints the
// buttons, it never decides where they stand or how wide they are (docs/UI.md).
import { FRAME_ROLES } from './enhancedFrame.js';

// The same buttons the frame sheet paints, less the two that are laid out by their own windows.
export const ROW_BUTTONS = Object.freeze(FRAME_ROLES.button.filter((s) => !/doorbtn|packtab/.test(s)));
const BTN = `:where(${ROW_BUTTONS.join(', ')})`;
const ROW = ':is(.acts, .sb-acts, .px-sheetdoors)';
const EVEN = `${ROW}:not([hidden]):has(> ${BTN} ~ ${BTN})`;

// Build only: no tone is written here.
export const ACTION_ROWS_CSS = `
/* EVEN-BUTTONS (ui/actionRows.js): one arrangement for a bar of buttons, whatever the theme. */
${EVEN} { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5em), 1fr)); gap: 8px !important;
  align-items: stretch; justify-items: stretch; }
${EVEN} > ${BTN} { width: auto !important; min-width: 0 !important; margin: 0 !important; justify-content: center; text-align: center; }
/* A toolbar's buttons sit at its end at their own width: the bar is as wide as its buttons, so columns would stack. */
.opt-tools .acts.acts { display: flex !important; flex-wrap: wrap; justify-content: flex-end; }
.opt-tools .acts.acts > ${BTN} { width: auto !important; }
`;
