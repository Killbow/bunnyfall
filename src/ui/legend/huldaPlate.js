// @ts-check
// GRIMSBANE'S DEEP HALL's HUD (Legend chapter 4): a kit panel low on the screen with what the player carries, the
// footing of the six bays (a meter each, marked where a bay will hold her), the bays caved in and the stalls broken.
// Its host (src/systems/legend/huldaHost.js) sets it every frame; nothing here knows the fight's rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const HULDA_PLATE_TEXT = Object.freeze({
  title: () => t('legend.hulda.plate.title', 'The deep hall'),
  carryNone: () => t('legend.hulda.plate.carryNone', 'Hands free. Planks and ore are by the hoist.'),
  carryPlank: () => t('legend.hulda.plate.carryPlank', 'Carrying a plank. Strike a shore post to wedge it in.'),
  carryOre: () => t('legend.hulda.plate.carryOre', 'Carrying ore. Strike a shore post to lay it there as bait.'),
  stalls: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.hulda.plate.stalls', 'Wounds: {n} of {of}', { n, of }),
  caved: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.hulda.plate.caved', 'Bays caved in: {n} of {of}', { n, of }),
  bay: (/** @type {number} */ n) => t('legend.hulda.plate.bay', 'Bay {n}', { n }),
});

/** @typedef {{ carry: null|'plank'|'ore', stab: number[], caved: boolean[], dark: boolean[], here: number, wounds: number, of: number, cavedN: number, lose: number, hold: number }} HuldaPlateView */

/** @param {{ doc?: any }} [o] */
export function createHuldaPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const carry = h('div', { doc, class: 'hulda-plate-carry', style: { fontSize: 'var(--ui-fs-sm)' } });
  const meters = Array.from({ length: 6 }, (_, i) => {
    const m = uiMeter({ value: 0, max: 1, label: HULDA_PLATE_TEXT.bay(i + 1), doc });
    const tag = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)', textAlign: 'center' } }, String(i + 1));
    const mark = h('div', { doc, style: { position: 'absolute', top: '0', bottom: '0', width: '2px', background: 'var(--ui-text)' } });
    const box = h('div', { doc, style: { position: 'relative' } }, m.node, mark);
    const cell = h('div', { doc, style: { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' } }, box, tag);
    return { m, mark, tag, cell };
  });
  const row = h('div', { doc, class: 'hulda-plate-bays', style: { display: 'flex', gap: 'var(--ui-gap)', margin: '6px 0' } }, ...meters.map((x) => x.cell));
  const stalls = h('div', { doc, class: 'hulda-plate-stalls' });
  const caved = h('div', { doc, class: 'hulda-plate-caved' });
  const foot = h('div', { doc, style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: 'var(--ui-fs-sm)' } }, stalls, caved);
  const node = uiPanel({ heading: HULDA_PLATE_TEXT.title(), doc, className: 'hulda-plate' }, [carry, row, foot]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(380px, 86vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {HuldaPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.carry}|${v.stab.map((x) => Math.round(x * 40)).join(',')}|${v.caved.join(',')}|${v.dark.join(',')}|${v.here}|${v.wounds}|${v.cavedN}`;
      if (k === key) return;
      key = k;
      carry.textContent = v.carry === 'plank' ? HULDA_PLATE_TEXT.carryPlank() : v.carry === 'ore' ? HULDA_PLATE_TEXT.carryOre() : HULDA_PLATE_TEXT.carryNone();
      meters.forEach((x, i) => {
        x.m.set(v.caved[i] ? 0 : v.stab[i]);
        x.m.node.dataset.kind = v.caved[i] ? '' : v.stab[i] >= v.hold ? 'ok' : 'danger';
        x.mark.style.left = `${v.hold * 100}%`;
        x.tag.style.color = v.here === i ? 'var(--ui-danger)' : v.caved[i] || v.dark[i] ? 'var(--ui-text-mute)' : 'var(--ui-text-dim)';
        x.cell.style.opacity = v.caved[i] ? '0.35' : '1';
      });
      stalls.textContent = HULDA_PLATE_TEXT.stalls(v.wounds, v.of);
      caved.textContent = HULDA_PLATE_TEXT.caved(v.cavedN, v.lose);
      caved.dataset.kind = v.cavedN > 0 ? 'danger' : '';
    },
    dispose() { node.remove(); },
  };
}
