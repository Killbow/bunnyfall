// @ts-check
// CORVIN'S ORRERY's HUD (Legend chapter 3): a kit panel at the top of the screen with the rings still turning and the
// marks taken, and a full-screen dimming at the edges while something above the dome pays attention. Its host
// (src/systems/legend/orreryHost.js) sets both every frame; nothing here knows the fight's rules.
import { h, uiPanel } from '../kit/kit.js';
import { t } from '../textManager.js';

export const ORRERY_PLATE_TEXT = Object.freeze({
  title: () => t('legend.orrery.plate.title', "Corvin's orrery"),
  rings: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.orrery.plate.rings', 'Rings turning: {n} of {of}', { n, of }),
  marks: (/** @type {number} */ n) => t('legend.orrery.plate.marks', 'Marks: {n}', { n }),
  down: () => t('legend.orrery.plate.down', 'Eyes on the floor.'),
});

/** @param {{ doc?: any }} [o] */
export function createOrreryPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dim() {}, dispose() {} };
  const rings = h('div', { doc, class: 'orrery-plate-rings' });
  const marks = h('div', { doc, class: 'orrery-plate-marks' });
  const hint = h('div', { doc, class: 'orrery-plate-hint', style: { color: 'var(--ui-text-dim)', fontSize: 'var(--ui-fs-sm)' } }, ORRERY_PLATE_TEXT.down());
  const node = uiPanel({ heading: ORRERY_PLATE_TEXT.title(), doc, className: 'orrery-plate' }, [rings, marks, hint]);
  // Low on the screen, as Odile's plate: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(320px, 80vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  // The dimming: the theme's own overlay drawn in from the edges, twice over at its strongest. It stands on the world's
  // rung, over the game and under the HUD, so the vitals and the bar stay readable while it darkens the view.
  const veil = h('div', { doc, class: 'orrery-veil', 'aria-hidden': 'true' });
  Object.assign(veil.style, {
    position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: 'var(--ui-z-world)', opacity: '0',
    background: 'radial-gradient(ellipse at center, transparent 22%, var(--ui-overlay) 58%, var(--ui-overlay) 100%), radial-gradient(ellipse at center, transparent 38%, var(--ui-overlay) 82%, var(--ui-overlay) 100%)',
  });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(veil, node);
  let key = '', shownDim = -1;
  return {
    /** @param {{ left: number, of: number, marks: number } | null} s */
    set(s) {
      reveal(!!s);
      if (!s) return;
      const k = `${s.left}|${s.of}|${s.marks}`;
      if (k === key) return;
      key = k;
      rings.textContent = ORRERY_PLATE_TEXT.rings(s.left, s.of);
      marks.textContent = ORRERY_PLATE_TEXT.marks(s.marks);
      marks.dataset.kind = s.marks > 0 ? 'danger' : '';
    },
    /** The dimming, 0 (none) to 1 (strongest). */
    dim(/** @type {number} */ v) {
      const q = Math.round(Math.max(0, Math.min(1, v)) * 50) / 50;
      if (q === shownDim) return;
      shownDim = q;
      veil.style.opacity = String(q);
    },
    dispose() { node.remove(); veil.remove(); },
  };
}
