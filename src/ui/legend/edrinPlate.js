// @ts-check
// HALE'S POST's HUD (Legend chapter 6): a kit panel low on the screen. At the gate it counts the crossbowmen kneeling;
// through the night it shows the gate's hold, how near dawn is and which braziers on the road still burn; at dawn it
// puts Edrin's question. Its host (src/systems/legend/edrinHost.js) sets it every frame; nothing here knows the rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const EDRIN_PLATE_TEXT = Object.freeze({
  title: () => t('legend.edrin.plate.title', "Hale's Post"),
  kneel: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.edrin.plate.kneel', 'Crossbowmen kneeling: {n} of {of}', { n, of }),
  spare: () => t('legend.edrin.plate.spare', 'Beat them until they kneel. Don\'t strike a man who is kneeling.'),
  truce: () => t('legend.edrin.plate.truce', 'Edrin Hale is listening.'),
  hold: () => t('legend.edrin.plate.hold', 'The gate'),
  dawn: (/** @type {number} */ s) => t('legend.edrin.plate.dawn', 'Dawn in {s} s', { s }),
  braziers: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.edrin.plate.braziers', 'Braziers burning: {n} of {of}', { n, of }),
  fallen: () => t('legend.edrin.plate.fallen', 'The gate gave. The night begins again.'),
  ask: () => t('legend.edrin.plate.ask', 'Who holds the road now? Strike the Guild\'s standard, or take his shield.'),
});

/** @typedef {{ phase: string, kneel: number, of: number, hold: number, dawnLeft: number, dawnFrac: number, lit: boolean[] }} EdrinPlateView */

/** @param {{ doc?: any }} [o] */
export function createEdrinPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, style: { fontSize: 'var(--ui-fs-sm)' } });
  const sub = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const holdLabel = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } }, EDRIN_PLATE_TEXT.hold());
  const hold = uiMeter({ value: 1, max: 1, doc });
  const dawn = uiMeter({ value: 0, max: 1, doc });
  const holdBox = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, holdLabel, hold.node);
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, dawn.node, holdBox, sub);
  const node = uiPanel({ heading: EDRIN_PLATE_TEXT.title(), doc, className: 'edrin-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(360px, 84vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {EdrinPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const lit = v.lit.filter(Boolean).length;
      const k = `${v.phase}|${v.kneel}|${Math.round(v.hold * 20)}|${v.dawnLeft}|${lit}`;
      if (k === key) return;
      key = k;
      const night = v.phase === 'night' || v.phase === 'fallen';
      line.textContent = v.phase === 'test' ? EDRIN_PLATE_TEXT.kneel(v.kneel, v.of) : v.phase === 'truce' ? EDRIN_PLATE_TEXT.truce()
        : night ? EDRIN_PLATE_TEXT.dawn(v.dawnLeft) : EDRIN_PLATE_TEXT.ask();
      sub.textContent = v.phase === 'test' ? EDRIN_PLATE_TEXT.spare() : v.phase === 'fallen' ? EDRIN_PLATE_TEXT.fallen() : night ? EDRIN_PLATE_TEXT.braziers(lit, v.lit.length) : '';
      sub.style.display = sub.textContent ? '' : 'none';
      dawn.node.style.display = night ? '' : 'none';
      dawn.set(v.dawnFrac);
      holdBox.style.display = night ? 'flex' : 'none';
      hold.set(v.hold); hold.node.dataset.kind = v.hold < 0.4 ? 'danger' : 'ok';
    },
    dispose() { node.remove(); },
  };
}
