// @ts-check
// THE LEGEND SHOW's own pieces of screen (src/systems/legend/legendShow.js): the letterbox bars that close in over a
// chapter's opening and its ending. The title card and the boss bar are the game's own (ui/gateTitleCard.js,
// ui/gateBossBar.js). Read from the theme's tokens; nothing here knows a fight.
import { h } from '../kit/kit.js';

/** @param {{ doc?: any }} [o] */
export function createLegendLetterbox({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  // Twice the theme's overlay, so the bars read as black over any scene.
  const bar = (/** @type {'top'|'bottom'} */ side) => {
    const n = h('div', { doc, class: `legend-letterbox legend-letterbox-${side}`, 'aria-hidden': 'true' });
    Object.assign(n.style, {
      position: 'fixed', left: '0', right: '0', [side]: '0', height: '0', pointerEvents: 'none', zIndex: 'var(--ui-z-hud-over)',
      backgroundImage: 'linear-gradient(var(--ui-overlay), var(--ui-overlay)), linear-gradient(var(--ui-overlay), var(--ui-overlay))',
      transition: 'height var(--ui-dur-slow) var(--ui-ease-out)',
    });
    return n;
  };
  const top = bar('top'), bottom = bar('bottom');
  doc.body?.append(top, bottom);
  let on = false;
  return {
    /** The bars in (true) or out (false). */
    set(/** @type {boolean} */ v) {
      if (v === on) return;
      on = v;
      top.style.height = bottom.style.height = v ? '11vh' : '0';
    },
    dispose() { top.remove(); bottom.remove(); },
  };
}
