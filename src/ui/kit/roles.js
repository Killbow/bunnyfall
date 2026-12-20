// The kit's role classes: the names a window gives its pieces so every theme can dress them. A leaf: no imports.
// The frame sheet (ui/enhancedFrame.js) and the Grimoire's kit both read KIT_ROLES, so a piece that wears a role
// class is painted by whichever theme is worn, with no sheet of its own.

export const UI = Object.freeze({
  layer: 'ui-layer', window: 'ui-window', head: 'ui-head', title: 'ui-title', sub: 'ui-sub', body: 'ui-body',
  foot: 'ui-foot', close: 'ui-close',
  panel: 'ui-panel', heading: 'ui-heading', note: 'ui-note',
  btn: 'ui-btn', primary: 'ui-btn--primary', danger: 'ui-btn--danger', quiet: 'ui-btn--quiet',
  tabs: 'ui-tabs', tab: 'ui-tab',
  input: 'ui-input', field: 'ui-field', label: 'ui-label', search: 'ui-search', select: 'ui-select', check: 'ui-check',
  list: 'ui-list', row: 'ui-row', tile: 'ui-tile', chip: 'ui-chip', well: 'ui-well', slot: 'ui-slot',
  meter: 'ui-meter', fill: 'ui-meter-fill',
  tip: 'ui-tip', menu: 'ui-menu', menuItem: 'ui-menu-item', toast: 'ui-toast',
  empty: 'ui-empty', loading: 'ui-loading', listState: 'ui-liststate', key: 'ui-key', rule: 'ui-rule', grid: 'ui-grid', stack: 'ui-stack', bar: 'ui-bar',
});

// Role name → selectors, in the frame sheet's own vocabulary (ui/enhancedFrame.js FRAME_ROLES).
export const KIT_ROLES = Object.freeze({
  window: ['.ui-window'],
  panel: ['.ui-panel', '.ui-menu', '.ui-toast'],
  button: ['.ui-btn', '.ui-close'],
  primary: ['.ui-btn.ui-btn--primary'],
  warn: ['.ui-btn.ui-btn--danger'],
  tile: ['.ui-tile'],
  chip: ['.ui-chip'],
  well: ['.ui-well', '.ui-meter', '.ui-list'],
  input: ['.ui-input'],
  meterFill: ['.ui-meter-fill'],
  header: ['.ui-head'],
  footer: ['.ui-foot'],
  tabs: ['.ui-tab'],
  listRow: ['.ui-row'],
  headerRule: ['.ui-heading'],
});

// Folds the kit's selectors into a role table. Used once, where FRAME_ROLES is built.
export function withKitRoles(roles) {
  const out = { ...roles };
  for (const [role, sels] of Object.entries(KIT_ROLES)) out[role] = [...(roles[role] ?? []), ...sels];
  return out;
}
