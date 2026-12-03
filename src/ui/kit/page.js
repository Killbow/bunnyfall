// For a page of the game's that is not the game (the paperdoll page, a tool page): the kit's pieces, dressed in the
// theme the player wears and kept in step with it. The page keeps its own look; only kit pieces (a dialog, a toast,
// a button with a ui- class) are painted here.

import { followTheme } from '../theme/themeManager.js';
import { frameCss, FRAME_ROLES } from '../enhancedFrame.js';
import { KIT_ROLES } from './roles.js';
import { mountKit } from './kit.js';

export const KIT_FRAME_ID = 'ui-kit-frame';

// The frame's paint for the kit's own selectors and nothing else.
export function kitFrameCss() {
  const roles = Object.fromEntries(Object.keys(FRAME_ROLES).map((k) => [k, /** @type {any} */ (KIT_ROLES)[k] ?? ['.ui-none']]));
  return frameCss(roles);
}

/** Returns the function that stops following the theme. @param {Document} [doc] */
export function wearKit(doc = globalThis.document) {
  const stop = followTheme(doc);
  mountKit(doc);
  if (doc?.head && !doc.getElementById(KIT_FRAME_ID)) {
    const st = doc.createElement('style');
    st.id = KIT_FRAME_ID;
    st.textContent = kitFrameCss();
    doc.head.append(st);
  }
  return stop;
}
