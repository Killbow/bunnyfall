// @ts-check
// The staff panel wears the game's interface theme. It is its own page (staff.html, or a frame in the game's staff
// window), so it loads the same tokens, the same frame rules and the kit, and follows the player's choice as it
// changes. Its sheet (staff.html) names tokens only; nothing here knows what a staff member may do.
import { followTheme, contextCss } from '../../ui/theme/themeManager.js';
import { frameCss, FRAME_ROLES } from '../../ui/enhancedFrame.js';
import { mountKit } from '../../ui/kit/kit.js';

export const STAFF_FRAME_ID = 'ui-staff-frame';

// The panel's pieces in the frame sheet's vocabulary (ui/enhancedFrame.js FRAME_ROLES).
export const STAFF_ROLES = Object.freeze({
  window: ['.dialog'],
  panel: ['.card', '.tile', '.tool-card', '.drop', '.slot', '.watch', '.skin-card', '.toast'],
  button: ['button', 'nav a'],
  primary: ['button.primary'],
  warn: ['button.danger'],
  chip: ['.chip', 'kbd'],
  well: ['pre', '.picklist', '.meter', '.chat-log'],
  input: ['input', 'textarea', 'select'],
  meterFill: ['.meter span'],
  header: ['body > header'],
  listRow: ['.li', '.picklist .item', '.drop .item'],
});
const PAGES = ['.card', '.tile', '.tool-card', '.drop', '.slot', '.watch', '.skin-card', '.toast', '.dialog', '.error-box', '.note-box'];
const CONTROLS = ['button', '.chip', 'kbd', '.badge', 'body > header', 'nav a'];

// The panel's own names are read again wherever a theme's context changes: a name set once on the page's root
// would keep the root's value inside a card.
const NAMES = '--bg: var(--ui-page); --card: var(--ui-surface); --card2: var(--ui-btn); --line: var(--ui-line); --ink: var(--ui-text); '
  + '--dim: var(--ui-text-dim); --gold: var(--ui-accent); --gold2: var(--ui-accent-hi); --bad: var(--ui-danger); --ok: var(--ui-ok); --blue: var(--ui-info);';

const STAFF_CSS = `
${[...PAGES, ...CONTROLS].join(', ')} { ${NAMES} }
/* The pages of the panel stand on a theme's page ground; quiet buttons stay flat until pointed at. */
${PAGES.join(', ')} { background: var(--ui-texture), var(--ui-surface); color: var(--ui-text); }
.tile, .tool-card { color: var(--ui-text); }
button.ghost, nav button, nav a { background-color: transparent; background-image: none; box-shadow: none; border-color: transparent; }
nav a.on, nav button.on, .tabs button.on { border-color: var(--ui-accent); color: var(--ui-mark); }
.dialog { border: var(--ui-frame-width) solid transparent; }
button { color: var(--ui-btn-text); }
button.primary { color: var(--ui-btn-primary-text); font-weight: 400; }
button.danger, button.danger.solid { color: var(--ui-btn-danger-text); }
button:disabled { color: var(--ui-text-mute); opacity: 1; }
`;

/** Dresses the staff page in the worn theme and keeps it in step. @param {Document} [doc] */
export function wearTheme(doc = document) {
  const stop = followTheme(doc);
  mountKit(doc);
  if (!doc.getElementById(STAFF_FRAME_ID)) {
    const roles = Object.fromEntries(Object.keys(FRAME_ROLES).map((k) => [k, /** @type {any} */ (STAFF_ROLES)[k] ?? ['.ui-staff-none']]));
    const st = doc.createElement('style');
    st.id = STAFF_FRAME_ID;
    st.textContent = `${frameCss(roles)}\n${contextCss({ page: PAGES, control: CONTROLS })}\n${STAFF_CSS}`;
    doc.head.append(st);
  }
  return stop;
}
