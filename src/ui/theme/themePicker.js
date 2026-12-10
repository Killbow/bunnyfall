// The Interface Theme picker: one tile a theme, each with a live preview. A preview is not a picture: it is a small
// window built from the kit's own frame rules (ui/enhancedFrame.js frameCss) and given that theme's tokens, so it
// changes when a theme's values do. It stands in a shadow tree, where the page's worn theme cannot reach it.

import { h, uiChip } from '../kit/kit.js';
import { frameCss, FRAME_ROLES } from '../enhancedFrame.js';
import { THEMES, themeList } from './themes.js';
import { activeThemeId, playerPalette, setTheme, themeOverride } from './themeManager.js';
import { t } from '../textManager.js';
import { THEME_TEXT_FONT, TEXT_STACKS, textFontChoice, fontFaceCss } from '../textFont.js';

export const THEME_PICKER_STYLE_ID = 'ui-theme-picker';

const PV_ROLES = Object.freeze({
  window: ['.pv-win'], button: ['.pv-btn'], primary: ['.pv-btn.primary'], header: ['.pv-head'], footer: ['.pv-foot'],
  tabs: ['.pv-tab'], listRow: ['.pv-row'], well: ['.pv-meter', '.pv-list'], meterFill: ['.pv-fill'], chip: ['.pv-chip'],
});
const block = (sel, tokens) => `${sel} { ${Object.entries(tokens).map(([k, v]) => `${k}: ${v};`).join(' ')} }`;

let _pvCss = null;
// The preview's sheet: the frame's own paint for the preview's pieces, their build, and each theme's lettering on a
// control. Built once, on first use.
export function previewCss() {
  if (_pvCss) return _pvCss;
  const roles = Object.fromEntries(Object.keys(FRAME_ROLES).map((k) => [k, PV_ROLES[k] ?? ['.pv-none']]));
  const onControl = Object.values(THEMES).filter((th) => th.onControl)
    .map((th) => block(`.pv[data-theme="${th.id}"] .pv-control`, th.onControl)).join('\n');
  _pvCss = `${frameCss(roles)}
:host { display: block; }
.pv { box-sizing: border-box; padding: 12px 14px 14px 12px; background: var(--ui-page); font-family: var(--ui-font); font-size: 12px;
  line-height: 1.3; color: var(--ui-text); text-align: left; }
.pv-win { display: flex; flex-direction: column; border: 12px solid transparent; }
.pv-head { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-bottom: 2px solid transparent; }
.pv-title { flex: 1; font-family: var(--ui-font-title); font-size: 14px; color: var(--ui-title); text-transform: var(--ui-title-case);
  letter-spacing: var(--ui-title-track); text-shadow: var(--ui-text-shadow); white-space: nowrap; }
.pv-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 20px; padding: 0 8px; border: 2px solid transparent;
  font-family: var(--ui-font-title); font-size: 11px; color: var(--ui-btn-text); text-transform: var(--ui-title-case);
  letter-spacing: var(--ui-title-track); white-space: nowrap; }
.pv-btn.primary { color: var(--ui-btn-primary-text); }
.pv-body { display: flex; flex-direction: column; gap: 5px; padding: 6px 8px 8px; }
.pv-tabs { display: flex; gap: 2px; }
.pv-tab { padding: 2px 8px; border-bottom: 2px solid transparent; font-size: 11px; color: var(--ui-text-dim); text-transform: var(--ui-title-case); }
.pv-tab.on { color: var(--ui-mark); border-bottom-color: var(--ui-accent); }
.pv-list { border: 2px solid transparent; background-color: var(--ui-surface-sunk); }
.pv-row { display: flex; justify-content: space-between; gap: 8px; padding: 2px 6px; border-bottom: 1px solid transparent; color: var(--ui-text); white-space: nowrap; }
.pv-row.on { color: var(--ui-mark); background-color: var(--ui-surface-selected); }
.pv-row .rare { color: var(--ui-rarity-rare); }
.pv-row .num { font-family: var(--ui-font-data); color: var(--ui-text-dim); }
.pv-meter { height: 8px; border: 2px solid transparent; background-color: var(--ui-track); }
.pv-fill { display: block; height: 100%; width: 68%; background-color: var(--ui-health); }
.pv-foot { display: flex; justify-content: flex-end; gap: 6px; padding: 5px 8px; border-top: 2px solid transparent; }
/* On parchment the title bar, the foot and the tabs are wood. */
.pv[data-family="parchment"] :is(.pv-head, .pv-foot) { background-color: var(--ui-chip); }
.pv[data-family="parchment"] .pv-tab { background-color: var(--ui-btn); }
.pv[data-family="parchment"] .pv-tab.on { background-color: var(--ui-btn-primary); }
${onControl}`;
  return _pvCss;
}

/**
 * A live preview of a theme: a small window with a title bar, tabs, a list, a bar and two buttons.
 * @param {{ id: string, family: string, palette: string | null }} th
 * @param {string | null} [palette]  The palette a recolourable theme is shown in.
 */
export function themePreview(th, palette = null, doc = globalThis.document) {
  const host = h('div', { doc, class: 'theme-pv', 'aria-hidden': 'true', data: { uiPreview: th.id, uiPalette: th.palette === null && th.family === 'stone' ? palette : null } });
  // A player who follows the theme's own face sees each preview in its theme's face, not in the worn theme's.
  if (textFontChoice() === THEME_TEXT_FONT) host.style?.setProperty?.('--dfo-text-font', TEXT_STACKS[th.textFont] ?? 'initial');
  const root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  const s = (cls, ...kids) => h('span', { doc, class: cls }, kids);
  const d = (cls, ...kids) => h('div', { doc, class: cls }, kids);
  const st = doc.createElement('style');
  st.textContent = previewCss();
  const pv = h('div', { doc, class: 'pv', data: { theme: th.id, family: th.family } },
    d('pv-win',
      d('pv-head pv-control', s('pv-title', t('menu.theme.pvTitle', 'Inventory')), s('pv-btn', '✕')),
      d('pv-body',
        d('pv-tabs', s('pv-tab pv-control on', t('menu.theme.pvTabA', 'Weapons')), s('pv-tab pv-control', t('menu.theme.pvTabB', 'Armor'))),
        d('pv-list',
          d('pv-row on', s(null, t('menu.theme.pvRowA', 'Steel Longsword')), s('num', '12')),
          d('pv-row', s('rare', t('menu.theme.pvRowB', 'Elven Dagger')), s('num', '3')),
          d('pv-row', s(null, t('menu.theme.pvRowC', 'Leather Boots')), s('num', '2'))),
        d('pv-meter', s('pv-fill'))),
      d('pv-foot pv-control', s('pv-btn pv-control', t('menu.theme.pvDrop', 'Drop')), s('pv-btn pv-control primary', t('menu.theme.pvEquip', 'Equip')))));
  root.append(st, pv);
  return host;
}

export const THEME_PICKER_CSS = `
/* The Interface Theme picker (ui/theme/themePicker.js). Build only: the tiles wear the kit's tile role. */
.theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(176px, 1fr)); gap: 12px; align-items: stretch; }
.theme-tile { position: relative; display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 6px;
  padding: 8px; text-align: left; min-width: 0; }
.theme-tile .theme-pv { overflow: hidden; pointer-events: none; border: 1px solid var(--ui-line); }
.theme-top { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
/* The name wraps rather than ending in an ellipsis: beside the In use chip, "Bunnyfall Grimoire" was cut to "Bunnyfall Grim...". */
.theme-name { flex: 1 1 auto; min-width: 0; font-family: var(--ui-font-title); font-size: var(--ui-fs-md); text-transform: var(--ui-title-case);
  letter-spacing: var(--ui-title-track); overflow-wrap: anywhere; }
.theme-by { font-size: var(--ui-fs-xs); opacity: 0.75; }
.theme-blurb { font-size: var(--ui-fs-sm); line-height: 1.4; opacity: 0.9; white-space: normal; }
.theme-swatches { display: flex; gap: 3px; margin-top: auto; }
.theme-swatches i { width: 14px; height: 14px; border: 1px solid var(--ui-outline); }
.theme-fixed { margin: 8px 0 0; }
`;

function mountStyle(doc) {
  if (!doc?.head || doc.getElementById(THEME_PICKER_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = THEME_PICKER_STYLE_ID;
  // The faces the previews letter in: a face loads only where a preview uses it.
  st.textContent = THEME_PICKER_CSS + [...new Set(themeList().map((th) => th.textFont))].map(fontFaceCss).join('');
  doc.head.append(st);
}

/**
 * The picker: four tiles. Pressing one wears that theme at once and calls onPick.
 * @param {{ onPick?: (id: string) => void, doc?: Document }} [o]
 */
export function themePicker({ onPick = null, doc = globalThis.document } = {}) {
  mountStyle(doc);
  const now = activeThemeId();
  const palette = playerPalette();
  const grid = h('div', { doc, class: 'theme-grid', role: 'group', 'aria-label': t('menu.theme.group', 'Interface theme') });
  for (const th of themeList()) {
    const on = th.id === now;
    const tile = h('button', { doc, type: 'button', class: ['ui-tile', 'theme-tile', on ? 'on' : ''], 'aria-current': on ? 'true' : null, data: { theme: th.id },
      title: on ? t('menu.theme.worn', 'This is the theme you are wearing.') : t('menu.theme.wear', 'Wear {name} now', { name: th.name }),
      onclick: (e) => { e.stopPropagation(); if (setTheme(th.id, doc)) onPick?.(th.id); } },
      themePreview(th, palette, doc),
      h('span', { doc, class: 'theme-top' }, h('span', { doc, class: 'theme-name' }, th.name), on ? uiChip(t('menu.ovh.inUse', 'In use'), 'ok', doc) : null),
      h('span', { doc, class: 'theme-by' }, th.by),
      h('span', { doc, class: 'theme-blurb' }, th.blurb),
      h('span', { doc, class: 'theme-swatches' }, th.swatches.map((c) => h('i', { doc, style: { background: c } }))));
    grid.append(tile);
  }
  const fixed = themeOverride();
  const wrap = h('div', { doc, class: 'theme-picker' }, grid,
    fixed ? h('p', { doc, class: 'ui-note theme-fixed', data: { kind: 'warn' } },
      t('menu.theme.fixed', 'This page’s address asks for {name}, so that is what you see here. Your pick is saved for every other visit.', { name: THEMES[fixed].name })) : null);
  return wrap;
}
