// @ts-check
// THE HEART's HUD (Legend chapter 9): a kit panel low on the screen. It counts the lanterns lit and the ones carried,
// shows the haze clock, says what to do (light, hold, read), and at the end that the city has answered. Its host
// (src/systems/legend/ilsabetHost.js) sets it every frame; nothing here knows the rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const ILSABET_PLATE_TEXT = Object.freeze({
  title: () => t('legend.ilsabet.plate.title', 'The Heart'),
  lit: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.ilsabet.plate.lit', 'Lanterns lit: {n} of {of}', { n, of }),
  carry: (/** @type {number} */ n) => t('legend.ilsabet.plate.carry', 'Carrying: {n}', { n }),
  haze: (/** @type {string} */ clock, /** @type {number} */ pct) => (pct > 0 ? t('legend.ilsabet.plate.hazeFaster', 'Haze {clock} · lanterns burn {pct}% faster', { clock, pct }) : t('legend.ilsabet.plate.haze', 'Haze {clock}', { clock })),
  rule: () => t('legend.ilsabet.plate.rule', 'Break doors for lanterns. Stand still near her people. Lead creatures away from the cellars. Don\'t strike anyone who is hers.'),
  read: () => t('legend.ilsabet.plate.read', 'Stand in front of her while every lantern burns.'),
  reading: (/** @type {number} */ pct) => t('legend.ilsabet.plate.reading', 'The plea: {pct}% read', { pct }),
  answered: () => t('legend.ilsabet.plate.answered', 'Ilsabet Corrow remembers her name.'),
});

/** @typedef {{ phase: string, lit: number, of: number, carry: number, clock: string, faster: number, read: number }} IlsabetPlateView */

/** @param {{ doc?: any }} [o] */
export function createIlsabetPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, style: { fontSize: 'var(--ui-fs-sm)' } });
  const meter = uiMeter({ value: 0, max: 1, doc });
  const haze = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const sub = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, meter.node, haze, sub);
  const node = uiPanel({ heading: ILSABET_PLATE_TEXT.title(), doc, className: 'ilsabet-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(360px, 84vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {IlsabetPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.phase}|${v.lit}|${v.carry}|${v.clock}|${v.faster}|${Math.round(v.read * 20)}`;
      if (k === key) return;
      key = k;
      const answered = v.phase === 'answer', seen = v.phase === 'seen';
      line.textContent = answered ? ILSABET_PLATE_TEXT.answered() : seen ? ILSABET_PLATE_TEXT.reading(Math.round(v.read * 100)) : `${ILSABET_PLATE_TEXT.lit(v.lit, v.of)}   ${ILSABET_PLATE_TEXT.carry(v.carry)}`;
      meter.node.style.display = answered ? 'none' : '';
      meter.set(seen ? v.read : v.lit / Math.max(1, v.of));
      haze.textContent = answered ? '' : ILSABET_PLATE_TEXT.haze(v.clock, v.faster);
      haze.style.display = haze.textContent ? '' : 'none';
      sub.textContent = answered ? '' : seen ? ILSABET_PLATE_TEXT.read() : ILSABET_PLATE_TEXT.rule();
      sub.style.display = sub.textContent ? '' : 'none';
    },
    dispose() { node.remove(); },
  };
}
