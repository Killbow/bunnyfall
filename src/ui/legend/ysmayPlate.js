// @ts-check
// INSIDE THE VEIL's HUD (Legend chapter 8): a kit panel low on the screen. It counts the threads cut, says which
// colour to trust and how many creatures are mending, and at the end that she has stayed as a door. Its host
// (src/systems/legend/ysmayHost.js) sets it every frame; nothing here knows the rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const YSMAY_PLATE_TEXT = Object.freeze({
  title: () => t('legend.ysmay.plate.title', 'The Veil'),
  threads: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.ysmay.plate.threads', 'Threads cut: {n} of {of}', { n, of }),
  rule: () => t('legend.ysmay.plate.rule', 'Gold is her voice: stand in it. Violet is a lie. Strike only the bright thread\'s anchor.'),
  menders: (/** @type {number} */ n) => t('legend.ysmay.plate.menders', 'Mending a thread: {n}', { n }),
  door: () => t('legend.ysmay.plate.door', 'Ysmay Arden stays, as a door.'),
});

/** @typedef {{ phase: string, cut: number, of: number, menders: number }} YsmayPlateView */

/** @param {{ doc?: any }} [o] */
export function createYsmayPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, style: { fontSize: 'var(--ui-fs-sm)' } });
  const threads = uiMeter({ value: 0, max: 1, doc });
  const sub = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const warn = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-danger)' } });
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, threads.node, warn, sub);
  const node = uiPanel({ heading: YSMAY_PLATE_TEXT.title(), doc, className: 'ysmay-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(360px, 84vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {YsmayPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.phase}|${v.cut}|${v.menders}`;
      if (k === key) return;
      key = k;
      const weave = v.phase === 'weave';
      line.textContent = weave ? YSMAY_PLATE_TEXT.threads(v.cut, v.of) : YSMAY_PLATE_TEXT.door();
      threads.node.style.display = weave ? '' : 'none';
      threads.set(v.cut / Math.max(1, v.of));
      warn.textContent = weave && v.menders > 0 ? YSMAY_PLATE_TEXT.menders(v.menders) : '';
      warn.style.display = warn.textContent ? '' : 'none';
      sub.textContent = weave ? YSMAY_PLATE_TEXT.rule() : '';
      sub.style.display = sub.textContent ? '' : 'none';
    },
    dispose() { node.remove(); },
  };
}
