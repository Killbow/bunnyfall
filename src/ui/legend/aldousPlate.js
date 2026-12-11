// @ts-check
// SIFRIT'S GREY HALL's HUD (Legend chapter 5): a kit panel low on the screen naming what the staff has made of Aldous,
// how far the answer to it has come, and, while he is the frightened man, how much nerve he has left. Its host
// (src/systems/legend/aldousHost.js) sets it every frame; nothing here knows the fight's rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const ALDOUS_PLATE_TEXT = Object.freeze({
  title: () => t('legend.aldous.plate.title', "The Wabbajack's game"),
  forms: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.aldous.plate.forms', 'Forms answered: {n} of {of}', { n, of }),
  rats: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.aldous.plate.rats', 'Rats in the sigil: {n} of {of}', { n, of }),
  giant: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.aldous.plate.giant', 'Times tripped and beaten: {n} of {of}', { n, of }),
  copy: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.aldous.plate.copy', 'Blows on your copy: {n} of {of}', { n, of }),
  man: (/** @type {number} */ s) => t('legend.aldous.plate.man', 'Hold them off: {s} s', { s }),
  nerve: () => t('legend.aldous.plate.nerve', 'His nerve'),
  turning: () => t('legend.aldous.plate.turning', 'The staff is choosing what he will be.'),
});

/** @typedef {{ form: 'rats'|'giant'|'copy'|'man'|null, done: number, of: number, n: number, need: number, frac: number, nerve: number | null }} AldousPlateView */

/** @param {{ doc?: any }} [o] */
export function createAldousPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, class: 'aldous-plate-line', style: { fontSize: 'var(--ui-fs-sm)' } });
  const progress = uiMeter({ value: 0, max: 1, doc });
  const nerveLabel = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } }, ALDOUS_PLATE_TEXT.nerve());
  const nerve = uiMeter({ value: 1, max: 1, doc });
  const nerveBox = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, nerveLabel, nerve.node);
  const forms = h('div', { doc, class: 'aldous-plate-forms', style: { fontSize: 'var(--ui-fs-sm)', color: 'var(--ui-text-dim)' } });
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, progress.node, nerveBox, forms);
  const node = uiPanel({ heading: ALDOUS_PLATE_TEXT.title(), doc, className: 'aldous-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(340px, 84vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {AldousPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.form}|${v.done}|${v.n}|${Math.round(v.frac * 50)}|${v.nerve === null ? '' : Math.round(v.nerve * 20)}`;
      if (k === key) return;
      key = k;
      line.textContent = v.form === 'rats' ? ALDOUS_PLATE_TEXT.rats(v.n, v.need) : v.form === 'giant' ? ALDOUS_PLATE_TEXT.giant(v.n, v.need)
        : v.form === 'copy' ? ALDOUS_PLATE_TEXT.copy(v.n, v.need) : v.form === 'man' ? ALDOUS_PLATE_TEXT.man(v.n) : ALDOUS_PLATE_TEXT.turning();
      progress.set(v.frac);
      progress.node.style.display = v.form ? '' : 'none';
      nerveBox.style.display = v.nerve === null ? 'none' : 'flex';
      if (v.nerve !== null) { nerve.set(v.nerve); nerve.node.dataset.kind = v.nerve < 0.5 ? 'danger' : 'ok'; }
      forms.textContent = ALDOUS_PLATE_TEXT.forms(v.done, v.of);
    },
    dispose() { node.remove(); },
  };
}
