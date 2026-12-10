// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S BAR - her name and her five ore parts as kit meters (docs/UI.md), at
// the top of the screen while she is awake and the player is in her den. Her host (src/systems/mine/widowHost.js) sets
// it from each state; a broken part's meter is empty, and the core's is marked shut until every other part is gone.
import { h, uiMeter, uiPanel } from './kit/kit.js';
import { t } from './textManager.js';
import { WIDOW_PARTS, widowCoreOpen, widowPartMax } from '../net/mine/mineWidowLaw.js';

export const WIDOW_BAR_TEXT = Object.freeze({
  name: () => t('mine.widow.name', 'Vaskarra, the Ore-Widow'),
  legL: () => t('mine.widow.part.legL', 'Left leg plate'),
  legR: () => t('mine.widow.part.legR', 'Right leg plate'),
  crystalA: () => t('mine.widow.part.crystalA', 'Crystal'),
  crystalB: () => t('mine.widow.part.crystalB', 'Crystal'),
  core: () => t('mine.widow.part.core', 'Core'),
});

/** @param {{ doc?: any }} [o] */
export function createWidowBar({ doc = globalThis.document } = {}) {
  const meters = WIDOW_PARTS.map((p) => {
    const m = uiMeter({ value: 1, max: 1, label: WIDOW_BAR_TEXT[/** @type {keyof typeof WIDOW_BAR_TEXT} */ (p.key)](), doc });
    const row = h('div', { doc, class: 'widow-bar-part', style: { display: 'grid', gridTemplateColumns: '8em 1fr', alignItems: 'center', gap: 'var(--ui-gap, 6px)' } },
      h('span', { doc }, WIDOW_BAR_TEXT[/** @type {keyof typeof WIDOW_BAR_TEXT} */ (p.key)]()), m.node);
    return { ...m, row, part: p };
  });
  const node = uiPanel({ heading: WIDOW_BAR_TEXT.name(), doc, className: 'widow-bar' }, meters.map((m) => m.row));
  Object.assign(node.style, { position: 'fixed', top: '58px', left: '50%', transform: 'translateX(-50%)', width: 'min(420px, 88vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  // the panel's sheet sets its display, which outweighs `hidden`: both are set
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    node,
    /** @param {any} boss @param {boolean} show */
    set(boss, show) {
      const on = !!boss && show && boss.ph !== 'sleep' && boss.ph !== 'dead';
      reveal(on);
      if (!on) return;
      const open = widowCoreOpen(boss), k = `${boss.hp.map((v) => Math.round(v)).join(',')}|${open}|${boss.party}`;
      if (k === key) return;
      key = k;
      for (const m of meters) {
        const hp = Math.max(0, boss.hp[m.part.id] ?? 0);
        m.set(hp, widowPartMax(m.part, boss.party));
        m.node.dataset.kind = hp <= 0 ? 'broken' : m.part.kind === 'core' && !open ? 'shut' : m.part.kind;
      }
    },
    dispose() { node.remove(); },
  };
}
