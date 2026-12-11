// @ts-check
// THE CAUSEWAY's HUD (Legend chapter 7): a kit panel low on the screen. In the duel it counts the bouts and shows the
// challenger's breath; in the dark it shows how many of Veyl's men still stand and how many creatures are left; at the
// end it says he has yielded. Its host (src/systems/legend/veylHost.js) sets it every frame; nothing here knows the rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const VEYL_PLATE_TEXT = Object.freeze({
  title: () => t('legend.veyl.plate.title', 'The Null Circle'),
  bouts: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.veyl.plate.bouts', 'Bouts won: {n} of {of}', { n, of }),
  breath: () => t('legend.veyl.plate.breath', 'Your breath'),
  rule: () => t('legend.veyl.plate.rule', 'No spells work in the circle. Strike right after his blow lands.'),
  spent: () => t('legend.veyl.plate.spent', 'Out of breath. Step out of the circle until it comes back.'),
  dark: () => t('legend.veyl.plate.dark', 'The light is going.'),
  men: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.veyl.plate.men', "Veyl's men standing: {n} of {of}", { n, of }),
  beasts: (/** @type {number} */ n) => t('legend.veyl.plate.beasts', 'Creatures left: {n}', { n }),
  fallen: () => t('legend.veyl.plate.fallen', 'His men fell. The dark comes on again.'),
  yielded: () => t('legend.veyl.plate.yielded', 'Brannoc Veyl has yielded.'),
});

/** @typedef {{ phase: string, bouts: number, of: number, breath: number, spent: boolean, men: number, menOf: number, beasts: number }} VeylPlateView */

/** @param {{ doc?: any }} [o] */
export function createVeylPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, style: { fontSize: 'var(--ui-fs-sm)' } });
  const sub = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const breathLabel = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } }, VEYL_PLATE_TEXT.breath());
  const breath = uiMeter({ value: 1, max: 1, doc });
  const breathBox = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, breathLabel, breath.node);
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, breathBox, sub);
  const node = uiPanel({ heading: VEYL_PLATE_TEXT.title(), doc, className: 'veyl-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(360px, 84vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {VeylPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.phase}|${v.bouts}|${Math.round(v.breath * 30)}|${v.spent}|${v.men}|${v.beasts}`;
      if (k === key) return;
      key = k;
      const duel = v.phase === 'duel';
      line.textContent = duel ? VEYL_PLATE_TEXT.bouts(v.bouts, v.of) : v.phase === 'dark' ? VEYL_PLATE_TEXT.dark()
        : v.phase === 'beasts' || v.phase === 'fallen' ? VEYL_PLATE_TEXT.men(v.men, v.menOf) : VEYL_PLATE_TEXT.yielded();
      sub.textContent = duel ? (v.spent ? VEYL_PLATE_TEXT.spent() : VEYL_PLATE_TEXT.rule()) : v.phase === 'beasts' ? VEYL_PLATE_TEXT.beasts(v.beasts)
        : v.phase === 'fallen' ? VEYL_PLATE_TEXT.fallen() : '';
      sub.style.display = sub.textContent ? '' : 'none';
      breathBox.style.display = duel ? 'flex' : 'none';
      breath.set(v.breath); breath.node.dataset.kind = v.spent || v.breath < 0.25 ? 'danger' : 'ok';
    },
    dispose() { node.remove(); },
  };
}
