// @ts-check
// The weapon kit counters under the crosshair (combat/kits/kits.js kitView): Edge for long blades, Fury and Bloodrush
// for axes, the Earthshaker chain for blunt weapons, Focus for bows and Momentum (Flow) for bare hands. One row per
// resource above zero, the held weapon's first. enhancedHud.js builds it into the reticle below the short blade
// counters (hudOpportunist.js) and updates it every frame; the look is .hud-kit in enhancedStyle.js.
import { kitView } from '../combat/kits/kits.js';
import { t } from './textManager.js';

/** @typedef {{ key: string, label: string, n: number, of: number, shape: string, fill?: number, full?: boolean, line?: boolean }} KitRow */

/** The row's word, in the player's language. @param {KitRow} row */
export function kitRowWord(row) {
  switch (row.key) {
    case 'edge': return t('hud.kit.edge', 'Edge');
    case 'axe': return t('hud.kit.fury', 'Fury');
    case 'quake': return t('hud.kit.earthshaker', 'Earthshaker');
    case 'focus': return t('hud.kit.focus', 'Focus');
    case 'momentum': return row.full ? t('hud.kit.flow', 'Flow') : t('hud.kit.momentum', 'Momentum');
    default: return row.label;
  }
}

/** What the counters show for this player (an empty list when nothing). @param {object | null | undefined} entity */
export const kitsView = (entity) => /** @type {KitRow[]} */ (kitView(entity));

/** @param {Document} doc */
export function createKitReadout(doc) {
  const make = (/** @type {string} */ tag, /** @type {string} */ cls, text = '') => {
    const n = doc.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const root = make('div', 'hud-kit');
  root.style.display = 'none';
  let shown = '';
  /** @param {KitRow} row */
  const rowOf = (row) => {
    const el = make('div', `hud-opp-row hud-kit-row hud-kit-${row.key}${row.full ? ' full' : ''}`);
    el.append(make('span', 'hud-opp-word', kitRowWord(row)));
    if (row.fill != null) {
      const bar = make('span', 'hud-kit-bar');
      const fill = make('i', 'hud-kit-fill');
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, row.fill)) * 100)}%`;
      bar.append(fill);
      el.append(bar);
    }
    if (row.shape === 'num') el.append(make('span', 'hud-kit-num', String(row.n)));
    else if (row.n > 0 || row.fill == null) {
      const pips = make('span', 'hud-opp-pips');
      pips.append(...Array.from({ length: row.of }, (_, i) => make('i', `hud-kit-pip ${row.shape}${i < row.n ? ' on' : ''}`)));
      el.append(pips);
    }
    if (row.line) el.append(make('span', 'hud-kit-tag', t('hud.kit.holdLine', 'Hold the Line')));
    return el;
  };
  return {
    el: root,
    /** @param {KitRow[] | null} rows @param {boolean} [hidden] */
    update(rows, hidden = false) {
      const list = hidden || !rows ? [] : rows;
      const key = list.map(r => `${r.key}:${r.n}/${r.of}:${r.fill == null ? '' : Math.round(r.fill * 20)}:${r.full ? 1 : 0}:${r.line ? 1 : 0}`).join('|');
      if (key === shown) return;
      shown = key;
      root.style.display = key ? '' : 'none';
      root.replaceChildren(...list.map(rowOf));
    },
  };
}
