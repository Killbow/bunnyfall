import { FRAME_HEX, frameSvg, BAND, EDGE, OUTSET, GRAIN, MARBLE, GRIT } from './theme/frameArt.js';
import { withKitRoles } from './kit/roles.js';
import { PALETTES, DEFAULT_PALETTE } from './theme/themes.js';

export { FRAME_HEX, frameSvg, BAND, EDGE, OUTSET };

// The frame's tones, as the design tokens that carry them (ui/theme/tokens.js). Every sheet that writes
// ${FRAME_TONES.brassHi} into its CSS follows the active theme. For a literal colour (a canvas, an SVG) read FRAME_HEX.
export const FRAME_TONES = Object.freeze({
  outline: 'var(--ui-outline)',
  stoneHi: 'var(--ui-edge-hi)', stoneLit: 'var(--ui-edge-lit)', stoneMid: 'var(--ui-edge-mid)', stoneLo: 'var(--ui-edge-lo)',
  stoneDim: 'var(--ui-edge-dim)', stoneDark: 'var(--ui-edge-dark)',
  brassHi: 'var(--ui-accent-hi)', brass: 'var(--ui-accent)', brassLo: 'var(--ui-accent-lo)', brassDark: 'var(--ui-accent-dark)',
  ground: 'var(--ui-surface)', groundPanel: 'var(--ui-surface-raised)',
  groundButton: 'var(--ui-btn)', groundButtonHi: 'var(--ui-btn-hi)', groundChip: 'var(--ui-chip)',
  gold: 'var(--ui-mark)', groove: 'var(--ui-line-soft)',
});
const T = FRAME_TONES;
export const TOAST_FADE_MS = 700;

export const FRAME_ROLES = withKitRoles({
  window: ['.dlg-win', '.px-win', '.pack-win', '.loot-win', '.px-about', '.px-profile', '.hmbox',
    '.px-support',
    '.travelpanel-bar',
    '.tview-bar', '.tview-side', '.tview-confirm', '#wp-menu', '#travel-pace-box',
    '.helmpanel-bar',
    '.saddlepanel-bar',
    '.hmroot .hmtools',
    'body .dfdecor-card',
    'body .broker-win',
    'body .lk-win',
    'body .dfnaval-win',
    'body .bounty-win',
    'body .notice-win',
    'body .aw-win',
    'body .dfcards', 'body .dfiliac',
    'body .dfgambit',
    'body .lgs-win',
    'body .fmt-bar', 'body .fmt-side', 'body .fmt-confirmbox',
    'body .eg-win'],
  windowGround: ['.talk-shell .talk-panel'],
  panel: ['body .rvncard', '.pack-shell .fate-confirm', '.px-sys .rvn-row', '.px-sys .cmp-row', '.px-sys .hld-row', '.px-sys .hld-refit', '.px-sys .fam-node', '.px-sys .fam-card', '.px-sys .fam-hallrow', 'body .lgs-card',
     '.port-host .port-card', '.pack-shell .statflip-back', '.pack-shell .packdetail .card', '.pack-shell .card', '.hmcard', '.px-sys .card', '.px-sys .dcard',
    '.shell .card', '.shell .dcard', '.notice', '.inputbox', '.lv-note', '.cr-shell .cr-entry',
    '.cr-shell .cr-sharebox', '.shell .ft-rail', '.shell .look-panel',
    '.trade-shell .trade-detail', '.trade-shell .sb-ask .card', '.tavern-shell .sb-ask .card',
    'body .dfsocial', 'body .dfprofile-card', 'body .dfchat-box',
    '.inv-tip > .card', '.inv-menu', '.inv-info > .card', '.pbind > .card',
    'body .dfpage-card', 'body .dfpeer-card', 'body .dfsocial-toast', 'body .dfduel-toast', 'body .dfdecor-bar',
    'body .broker-card',
    'body .dfnaval-plate', 'body .dfnaval-card',
    'body .bounty-card',
    'body .arena-plate',
    'body .aw-card',
    'body .dfcards .seat', 'body .dfiliac .hold', '.px-sys .binder-deck',
    'body .dfgambit-sec', 'body .dfgambit-info', 'body .dfgambit-result',
    '.px-win .card.acctin ul.acctfacts.acctrecord li',
    'body .fmt-tip', 'body .fmt-say', 'body .fmt-owe', 'body .fmt-hint',
    'body .eg-hud', 'body .eg-k-sec',
    'body .star-hud',
    'body .evboard',
    '.px-sys .cmp-sheet',
    '.px-sys .coll-whole',
    '.px-sys .codex-whole'],
  panelAccent: ['body .rvncard', '.notice', '.inputbox', 'body .dfsocial-toast', 'body .dfdecor-bar'],
  button: ['.farming-hud[data-skin="enhanced"] .farm-tool', '.port-host .port-btn', '.pack-shell .statflip-btn', '.inv-info .act', '.pbind .act', '.px-sys .act', '.shell .act', '.px-win .card .act', '.pack-shell .act', '.px-setwrap .act',
    '.px-setwrap .step', '.shell .step', '.wizard .bigbtn', '.wizard .reflexbtn', '.lv-pick .lv-arrow',
    '.lv-pick .lv-press', '.shell .look-arrow', '.cr-shell .cr-rm', '.px-winclose', '.talk-head .act', '.talk-say .act',
    '.px-qwhere .act', '.px-qentry-where .act', '.cr-shell .cr-where .act',
    '.px-qmeta .act',
    '.px-qoffer .act',
    'body .dfsocial-btn', 'body .dfsocial-close', 'body .dfprofile-close', '.dlg-shell .dlg-btn',
    'body .broker-shell .act',
    'body .lk-acts button',
    'body .bounty-shell .act',
    'body .lgs-shell .act',
    'body .notice-shell .act',
    'body .aw-shell .act',
    'body .arena-shout',
    '.trade-shell .act', '.tavern-shell .act',
    '.sb-shell .act', '.cr-shell .act',
    '.trade-shell .packtab',
    '.travelpanel-act',
    '.tview-back', '.tview-mode', '.tview-filter', '.tview-map',
    '.tview-pace-step', '.travelpanel-pace-step', '.pbox-pace-step', '.tview-wp-go', '.tview-wp-x',
    '#wp-menu .wpm-btn', '#wp-menu .wpm-kind',
    '.helmpanel-btn',
    '.saddlepanel-btn',
    '.hmroot .hmtool',
    'body .dfpage-btn', 'body .dfpeer-btn:not(.cancel)', 'body .dfduel-btn', 'body .dfprofile-duel', 'body .dfdecor-btn', 'body .dfdecor-open',
    'body .dfprofile-wed',
    'body .dfnaval-btn',
    'body .dfcards button', 'body .dfcards .fold', 'body .dfiliac button', 'body .dfiliac .fold',
    'body .dfgambit button', 'body .dfgambit .fold',
    '.px-menu .doorbtn',
    'body .fmt-btn',
    'body .eg-k-btn', 'body .eg-k-x', 'body .eg-spire.enhanced .eg-fold', 'body .eg-spire.enhanced .eg-touch button'],
  primary: ['.lv-ok', '.hmroot .act:not(.hmtool)', 'body .dfdecor-place', 'body .bounty-shell .act.primary', 'body .lgs-shell .act.primary', 'body .notice-shell .act.primary',
    'body .aw-shell .act.primary',
    'body .dfnaval-take',
    'body .dfcards button[data-kind="primary"]', 'body .dfiliac button[data-kind="primary"]',
    'body .dfgambit button[data-kind="primary"]',
    'body .fmt-btn.fmt-go',
    'body .eg-k-btn[data-kind="primary"]'],
  warn: ['body .dfsocial-btn.warn', 'body .dfprofile-duel',
    'body .dfnaval-scuttle',
    '.pack-shell .fate-confirm .act.warn', '.px-sys .cmp-acts .act.warn',
    'body .dfdecor-btn.warn',
    '.trade-shell .act.trade-steal',
    'body .dfiliac button[data-kind="warn"]',
    'body .dfgambit button[data-kind="warn"]',
    'body .fmt-btn.fmt-exit'],
  tile: ['.px-qoffer .px-qpiece',
    '.port-host .port-tile', '.pack-shell .sf-chip', '.port-host .port-iconcell', '.pack-shell .itemrow', '.pack-shell .equipped .wornrow', '.pack-shell .wornsock', '.wizard .racegrid button',
    '.wizard .facegrid button', '.shell .ft-tile', '.shell .ft-seg', '.shell .ft-mchip', '.shell .ft-tile-more',
    '.sb-shell .sb-chip', '.cr-shell .sb-chip', '.piletab',
    '.hmpick',
    'body .dfdecor-chip',
    'body .dfnaval-choice',
    'body .dfiliac .opt',
    'body .dfgambit-unit', 'body .dfgambit-stake', 'body .dfgambit-crown',
    '.px-sys .cmp-vent',
    '.px-sys .coll-part', '.px-sys .binder-filter', '.px-sys .binder-chip',
    '.px-sys .coll-filter', '.px-sys .coll-with', '.px-sys .coll-retry',
    'body .eg-k-tile'],
  chip: ['body .lk-meta > span',   'body .rvncard-rank', '.px-sys .rvn-rank', '.px-sys .hld-state', '.px-sys .fam-chip',
     'body .dfgambit-chip',
     'body .rvncard-mood', '.px-sys .rvn-mood', '.pack-shell .fate-mood', '.px-sys .cmp-rank', '.px-sys .cmp-mood', '.hud-qspell', '.hud-temp', '.pack-shell .sf-tile', '.pack-shell .sf-pill', '.hud-qstag', '.hud-readied', '.lv-note-key',
    '.shell .subbtn .count', '.hb .hb-caption',
    'body .dfnaval-chip', 'body .dfnaval-gun',
    'body .arena-timer', 'body .arena-tag',
    'body .aw-chip',
    'body .dfcards .pot', 'body .dfiliac .pw',
    'body .fmt-purse',
    '.px-sys .cmp-odds',
    '.px-sys .coll-tag',
    'body .eg-k-chip', 'body .eg-spire.enhanced .eg-chip'],
  well: ['body .lk-canvas',   'body .rvncard-face', '.px-sys .rvn-face', '.px-sys .hld-art', '.px-sys .hld-field', '.px-sys .fam-view', '.px-sys .fam-card .fam-face', 'body .lgs-face',
     '.pack-shell .fate-face', '.px-sys .cmp-face', '.px-sys .cmp-slot', '.px-sys .cmp-gslot', '.trade-shell .packcol', '.pack-shell .sf-sec', '.shell .opt-search', '.shell .ft-tile-drawer',
    '.port-host .port-field', '.port-host .port-canvas', '.port-host .port-picture img', '.port-host .port-pictureword', '.wizard .namebox', '.sb-shell .sb-rename input', '.cr-shell .cr-compose input', '.hmsearch input',
    '.talk-face', '.pack-shell .figure-doll', '.pack-shell .wornmap-doll.noart', '.shell .look-pic',
    '.shell .dcard code', '.px-setwrap .dcard code', '.px-meter', '.shell .swatch', '.px-setwrap .swatch',
    '.travelpanel-accel',
    '.tview-pace-num', '.travelpanel-pace-num', '.pbox-pace-num',
    '.tview-compass',
    'body .dfpage-leaf', 'body .dfdecor-list', 'body .dfdecor-preview', 'body .dfdecor-thumb', 'body .dfdecor-search', 'body .dfparty-face',
    'body .dfnaval-holdlist',
    'body .dfcards .board', 'body .dfiliac .tray', 'body .dfiliac .season',
    'body .dfgambit-face', 'body .dfgambit-meter',
    '.px-sys .binder-edit input'],
  input: ['.shell .opt-search', '.wizard .namebox', '.sb-shell .sb-rename input', '.cr-shell .cr-compose input', '.hmsearch input',
    'body .dfsocial-field', 'body .dfchat-input', 'body .dfdecor-search',
    '.tview-wp-pick', '#wp-menu input.wpm-name',
    '.px-sys .binder-edit input',
    'body .fmt-find'],
  meterFill: ['.px-fill', 'body .dfgambit-fill'],
  header: ['.port-host .port-head', '.px-win .px-tabs', '.talk-head', '.sb-shell .sb-top', '.cr-shell .sb-top', '.trade-shell .sb-top',
    'body .broker-head',
    'body .lk-head',
    'body .dfnaval-winhead',
    'body .bounty-head',
    'body .notice-head',
    'body .aw-head',
    '.tavern-shell .sb-top', '.pack-shell .pack-id', '.hmbox-title', '.loot-win .remotehead',
    '.trade-shell .remotehead',
    'body .dfsocial-head', 'body .dfchat-tabs', 'body .dfsocial-tabs',
    'body .dfcards .tablehead', 'body .dfiliac .tablehead', 'body .dfgambit .tablehead',
    'body .eg-k-head'],
  headerRule: ['body .rvncard-name', '.shell .ft-drawer-label', '.pack-shell .sf-sec h4', '.pack-shell .card h3', '.hmcard h3', '.hmcard h2', '.lv-crown', '.talk-modes', '.talk-cats',
    'body .dfsocial-sec', 'body .dfpeer-name', 'body .dfdecor-head',
    'body .dfnaval-sechead',
    'body .dfgambit-sec > summary', 'body .dfgambit-sec > h3',
    'body .eg-k-sechead'],
  footer: ['.port-host .port-foot', '.dlg-shell .dlg-acts', '.trade-shell .trade-footer', '.pack-shell .pack-dock', '.pack-shell .packbar', '.talk-say',
    'body .eg-k-dock'],
  footerRule: ['.lv-foot', '.wizard .actionbar'],
  rule: ['.port-host .port-stat', '.pack-shell .sf-row', '.pack-shell .sf-th', '.px-stat', '.px-sys .row', '.shell .row', '.px-setwrap .row', '.hmresult', '.hmpair', '.cr-shell .cr-head',
    'body .dfprofile-head', 'body .dfsocial-letterhead',
    'body .dfsocial-row'],
  ruleTop: ['.px-qarch', '.wplaque-list', 'body .dfchat-form', 'body .dfcards .log', 'body .dfiliac .log', 'body .dfgambit .log',
    'body .eg-k-foot'],
  listRow: ['.pack-shell .loot-win .itemrow', '.trade-shell .itemrow',
    'body .dfdecor-row',
    'body .broker-offer',
    'body .wardrobe-look',
    'body .dfnaval-item',
    'body .bounty-post',
    'body .aw-tier',
    '.px-sys .codex-line',
    '.px-sys .coll-row',
    'body .dfgambit-regular', 'body .dfgambit-armyrow', 'body .dfgambit-piece',
    'body .eg-k-row'],
  wing: ['.px-qwing'],
  wingFlip: ['.px-qwing.px-flip'],
  railRight: ['.px-qrail', '.shell .side', '.shell .subrail'],
  railLeft: ['.talk-topics', '.shell .detail', 'body .dfchat-who'],
  tabs: ['.px-tabs button', '.talk-mode', 'body .dfsocial-tab', 'body .dfchat-tab', 'body .eg-k-tab'],
  chosen: ['.ft-seg:not(.ft-seg-switch) .ft-segb[aria-pressed="true"]', '.ft-seg.ft-seg-switch .ft-segb:not(.off)[aria-pressed="true"]'],
  chosenLocked: ['.ft-seg.locked:not(.ft-seg-switch) .ft-segb[aria-pressed="true"]'],
  qrow: ['.port-host .port-row', '.pack-shell .sf-tr', '.pick-shell .pick-row', '.px-qrow', '.talk-row'],
  square: ['body .dfsocial', 'body .dfprofile-card', 'body .dfchat-box', 'body .dfsocial-btn', 'body .dfsocial-close',
    'body .dfprofile-close', 'body .dfsocial-field', 'body .dfchat-input',
    'body .dfsocial-toast', 'body .dfsocial-badge', 'body .dfsocial-letter', 'body .dfprofile-renown', 'body .dfprofile-duel', 'body .dfprofile-wed',
    'body .dfpage-card', 'body .dfpage-leaf', 'body .dfpage-btn', 'body .dfpeer-card', 'body .dfpeer-btn',
    'body .dfduel-toast', 'body .dfduel-btn', 'body .dfdecor-card', 'body .dfdecor-open', 'body .dfdecor-search', 'body .dfdecor-chip',
    'body .dfdecor-list', 'body .dfdecor-thumb', 'body .dfdecor-preview', 'body .dfdecor-btn', 'body .dfdecor-bar'],
});

const list = (sels, suffix = '') => sels.map((s) => `${s}${suffix}`).join(',\n');

const RAISED = `${T.stoneLit} ${T.stoneDim} ${T.stoneDark} ${T.stoneMid}`;
const RAISED_SOFT = `${T.stoneMid} color-mix(in srgb, ${T.stoneDim} 80%, #000) ${T.stoneDark} ${T.stoneLo}`;
const SUNK = `${T.stoneDark} ${T.stoneMid} ${T.stoneLit} ${T.stoneDim}`;
const BRASS = `${T.brassHi} ${T.brassLo} ${T.brassDark} ${T.brass}`;
const BLOOD = '#e0584a #5a130f #3d0d0a #b83a2e';
const BLOOD_HI = '#ff8a76 #7a1d16 #5a130f #e0584a';
const BLOOD_SUNK = '#3d0d0a #b83a2e #e0584a #5a130f';
const RING = `0 0 0 1px ${T.outline}`;
const LIT_BAND = 'linear-gradient(180deg, rgba(255,255,255,0.08) 0 2px, transparent 2px calc(100% - 3px), rgba(0,0,0,0.32) calc(100% - 3px))';
export const WINDOW_FRAME = Object.freeze({
  image: 'var(--ui-frame)',
  ground: `var(--ui-texture), ${T.ground}`,
  shadow: 'var(--ui-shadow)',
});

export function frameCss(r = FRAME_ROLES) {
  const pressable = [...r.button, ...r.primary];
  return `
/* ── FRAME1: THE STONE-AND-BRASS KIT (ui/enhanced/enhancedFrame.js) ─────────
   Generated: every rule below comes from a role list in that module.
   Paint only - no widths, no padding, no sizes. */

/* WINDOW */
${list(r.window)} {
  border-image: var(--ui-frame);
  background: var(--ui-texture), ${T.ground};
  box-shadow: var(--ui-shadow);
  outline: none; }
${list(r.windowGround)} { background: var(--ui-texture), ${T.ground}; }
/* the brass fittings stand where the gems stood */
${list(r.window, ' .px-corner')} { display: none; }

/* PANEL */
${list(r.panel)} {
  border-color: ${RAISED};
  background-color: ${T.groundPanel};
  box-shadow: ${RING}, inset 0 0 0 1px rgba(5,6,8,0.75), inset 0 3px 0 -1px rgba(255,255,255,0.04),
    3px 3px 0 1px rgba(0,0,0,0.4);
  outline: none; }
${list(r.panelAccent)} { border-left-color: ${T.brass}; }

/* BUTTON + PRIMARY - raised; brass under the pointer or the pad; sunk
   while held; flat when it cannot be pressed. */
${list(pressable)} {
  border-color: ${RAISED};
  background-color: ${T.groundButton}; background-image: ${LIT_BAND};
  box-shadow: ${RING}, 2px 2px 0 1px rgba(0,0,0,0.45);
  transition: none; }
${list(r.primary)} { border-color: ${BRASS}; background-color: var(--ui-btn-primary); }
${list(pressable, ':hover')},
${list(pressable, ':focus-visible')},
${list(r.button, '.on')},
${list(r.button, '.primary')} {
  border-color: ${BRASS}; background-color: ${T.groundButtonHi}; background-image: ${LIT_BAND}; }
${list(r.primary, ':hover')}, ${list(r.primary, ':focus-visible')} { background-color: var(--ui-btn-primary-hi); }
/* WARN - a press that costs something: the edge in blood, brighter under the pointer (never brass), sunk while
   held; before the disabled rule, so a warn that cannot be pressed goes flat like any other. AUDIT MERGE-PLUS D4:
   the lit band is said in the warn's own rules (a lane's native \`background\` shorthand outweighed the kit's and
   wiped it - at rest on Leave, under the pointer on Challenge), and the sunk blood edge comes AFTER the pressable's
   sunk stone, which stood at the same weight and won on the duel. (A theme's ground stands under a warn, as under
   every press; the blood edge is its mark.) */
${list(r.warn)} { border-color: ${BLOOD}; background-color: var(--ui-btn-danger); background-image: ${LIT_BAND}; color: var(--ui-btn-danger-text); }
${list(r.warn, ':hover:not(:disabled)')}, ${list(r.warn, ':focus-visible')} { border-color: ${BLOOD_HI}; background-color: var(--ui-btn-danger-hi); background-image: ${LIT_BAND}; color: var(--ui-btn-danger-text); }
${list(pressable, ':active:not(:disabled)')} {
  border-color: ${SUNK}; translate: 1px 1px;
  box-shadow: ${RING}, inset 2px 2px 0 rgba(0,0,0,0.5); }
${list(r.warn, ':active:not(:disabled)')} { border-color: ${BLOOD_SUNK}; }
${list(pressable, ':disabled')},
${list(pressable, '[disabled]')} {
  border-color: color-mix(in srgb, ${T.stoneMid} 30%, transparent); background-color: var(--ui-btn-disabled); background-image: none;
  box-shadow: 0 0 0 1px rgba(5,6,8,0.6); translate: none; }

/* TILE - the button without its drop, for dense grids */
${list(r.tile)} {
  border-color: ${RAISED_SOFT};
  background-image: linear-gradient(180deg, rgba(255,255,255,0.06) 0 2px, transparent 2px);
  box-shadow: ${RING}; transition: none; }
${list(r.tile, ':hover')}, ${list(r.tile, ':focus-visible')} { border-color: ${BRASS}; }
${list(r.tile, '.on')}, ${list(r.tile, '.sel')}, ${list(r.tile, '[aria-pressed="true"]')} {
  border-color: ${BRASS};
  background-image: linear-gradient(180deg, color-mix(in srgb, ${T.brassHi} 14%, transparent) 0 2px, color-mix(in srgb, ${T.brass} 8%, transparent) 2px); }
${list(r.tile, '.dragover')} { box-shadow: ${RING}, inset 0 2px 0 ${T.brass}; }
${list(r.tile, ':active')} { border-color: ${SUNK}; }

/* CHIP - a readout, never pressed */
${list(r.chip)} {
  border-color: ${RAISED_SOFT}; background-color: ${T.groundChip};
  box-shadow: ${RING}, 2px 2px 0 1px rgba(0,0,0,0.35); }

/* WELL - sunk into the surface. Inputs light brass while typed in. */
${list(r.well)} {
  border-color: ${SUNK};
  box-shadow: ${RING}, inset 2px 2px 0 rgba(0,0,0,0.5); }
${list(r.input)} { background-color: var(--ui-input); }
${list(r.input, ':focus')} { border-color: ${T.brassLo} ${T.brass} ${T.brassHi} ${T.brassLo}; outline: none; }

/* METERS - the fill banded like the vitals: lit top, shaded foot, a lit leading edge */
${list(r.meterFill)} {
  box-shadow: inset 0 2px 0 rgba(255,255,255,0.28), inset 0 -2px 0 rgba(0,0,0,0.35),
    inset -2px 0 0 rgba(255,255,255,0.4); }
.px-skill .px-fill { box-shadow: inset 0 1px 0 rgba(255,255,255,0.3), inset -2px 0 0 rgba(255,255,255,0.4); }

/* HEADER - the band that names a window: a lit ground over a groove */
${list(r.header)} {
  border-bottom-color: ${T.outline};
  background-image: linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.015));
  box-shadow: 0 1px 0 ${T.groove}, inset 0 1px 0 rgba(255,255,255,0.05); }
${list(r.headerRule)} { border-bottom-color: ${T.outline}; box-shadow: 0 1px 0 ${T.groove}; }

/* FOOTER - the band the window's actions stand on */
${list(r.footer)} {
  border-top-color: ${T.outline};
  background-image: linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.2));
  box-shadow: inset 0 1px 0 ${T.groove}; }
${list(r.footerRule)} { border-top-color: ${T.outline}; box-shadow: inset 0 1px 0 ${T.groove}; }

/* RULES AND RAILS - engraved: a dark cut with the light catching under it */
${list(r.rule)} { border-bottom-color: rgba(5,6,8,0.6); box-shadow: 0 1px 0 rgba(163,152,128,0.13); }
${list(r.railRight)} { border-right-color: rgba(5,6,8,0.75); }
${list(r.railLeft)} { border-left-color: rgba(5,6,8,0.75); }

/* WHERE YOU ARE - the chosen tab and quest row carry a brass mark, not only a colour */
${list(r.tabs, '.on')} { box-shadow: inset 0 -2px 0 ${T.brass}; background: color-mix(in srgb, ${T.brass} 8%, transparent); }
${list(r.tabs, ':hover:not(.on)')} { box-shadow: inset 0 -2px 0 color-mix(in srgb, ${T.brass} 40%, transparent); }
${list(r.qrow, '.on')} { box-shadow: inset 2px 0 0 ${T.brass}; background: color-mix(in srgb, ${T.brass} 7%, transparent); }

${list(r.ruleTop)} { border-top-color: rgba(5,6,8,0.6); box-shadow: inset 0 1px 0 rgba(163,152,128,0.13); }
.px-qarch.px-qfirst { box-shadow: none; }   /* the first heading has no rule above it */
${list(r.square)} { border-radius: 0; }

/* LIST ROWS - lines, not boxes; the chosen one carries the brass mark */
${list(r.listRow)} { border-bottom-color: rgba(5,6,8,0.55); background-image: none;
  box-shadow: 0 1px 0 rgba(163,152,128,0.1); }
${list(r.listRow, ':hover')}, ${list(r.listRow, ':focus-visible')} { border-bottom-color: rgba(5,6,8,0.55);
  box-shadow: 0 1px 0 rgba(163,152,128,0.1), inset 2px 0 0 color-mix(in srgb, ${T.brass} 45%, transparent); }
${list(r.listRow, '.on')} { border-bottom-color: rgba(5,6,8,0.55); background-image: none;
  box-shadow: 0 1px 0 rgba(163,152,128,0.1), inset 2px 0 0 ${T.brass}; }

/* THE QUEST PAGE'S WINGS AND DIVIDERS - engraved, fading out */
${list(r.wing)} { background: linear-gradient(180deg, rgba(5,6,8,0.85) 0 1px, rgba(163,152,128,0.55) 1px);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000); mask-image: linear-gradient(90deg, transparent, #000); }
${list(r.wingFlip)} { -webkit-mask-image: linear-gradient(90deg, #000, transparent); mask-image: linear-gradient(90deg, #000, transparent); }
.px-divider::before, .px-divider::after { background: linear-gradient(180deg, rgba(5,6,8,0.85) 0 1px, rgba(163,152,128,0.55) 1px); }

/* THE HOTBAR - ten sockets cut into stone: a stone rim, a sunk face,
   and brass for what is in hand. Prefixed with .hb because the hotbar's
   own sheet is injected after this one. */
.hb .hb-slot { background-color: var(--ui-chip); background-image: var(--ui-texture-face, none); background-size: var(--ui-texture-size, auto);   /* a plain sunk face - no dot dither */
  box-shadow: ${RING}, 2px 2px 0 1px rgba(0,0,0,0.5); }
.hb .hb-frame { border-color: ${RAISED_SOFT};
  box-shadow: inset 0 0 0 1px rgba(5,6,8,0.8), inset 2px 2px 0 1px rgba(0,0,0,0.35); }
.hb .hb-slot.hb-empty .hb-frame { border-style: solid; border-color: rgba(122,114,96,0.35) rgba(37,34,27,0.6) rgba(37,34,27,0.6) rgba(122,114,96,0.3); }
.hb .hb-slot.hb-active .hb-frame { border-color: ${BRASS};
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.6), inset 0 0 14px color-mix(in srgb, ${T.brass} 35%, transparent); }
.hb .hb-key { color: #c9bfa4; text-shadow: 1px 1px 0 #000; }
.hb .hb-wear { box-shadow: 0 0 0 1px ${T.outline}; }
.hb .hb-slot.hb-strike .hb-frame { border-color: ${T.brassHi} ${T.brass} ${T.brassLo} ${T.brassHi}; }

/* THE QUICKSLOT DIAMOND - the rim is a clipped rhombus, so its bevel is
   a BACKGROUND lit from the top left; the ground inside it is sunk. */
.hud-qdiamond .hud-qframe { background: linear-gradient(135deg, ${T.stoneHi} 0%, ${T.stoneMid} 45%, ${T.stoneDim} 70%, ${T.stoneDark} 100%); }
.hud-qdiamond .hud-qground { background: linear-gradient(135deg, color-mix(in srgb, var(--ui-page) 92%, transparent) 0%, color-mix(in srgb, ${T.groundPanel} 92%, transparent) 55%, color-mix(in srgb, ${T.groundButton} 84%, transparent) 100%); }
.hud-qdiamond .hud-qcell.socket .hud-qframe { background: linear-gradient(135deg, rgba(122,114,96,0.55), rgba(37,34,27,0.55)); }
.hud-qdiamond .hud-qcell.cycling .hud-qframe { background: linear-gradient(135deg, #fff39a, ${T.gold} 50%, #9a8a14); }
/* DIAMOND-HB: the hotbar's diamond slots (Diamond, Diamonds) take the same stone rim as the old diamond, brass when in
   hand (ui/enhanced/enhancedHotbar.js reads these) */
.hb { --gem-rim: linear-gradient(135deg, ${T.stoneHi} 0%, ${T.stoneMid} 45%, ${T.stoneDim} 70%, ${T.stoneDark} 100%);
  --gem-rim-empty: linear-gradient(135deg, rgba(122,114,96,0.55), rgba(37,34,27,0.55));
  --gem-rim-active: linear-gradient(135deg, ${T.brassHi}, ${T.brass} 50%, ${T.brassLo});
  --gem-rim-strike: linear-gradient(135deg, #fff39a, ${T.gold} 50%, #9a8a14); }

/* THE HUD'S OTHER TRACKS (target, breath) wear the vitals' frame */
.hud-track { border-color: ${RAISED}; background-color: var(--ui-track);
  box-shadow: ${RING}, 2px 2px 0 1px rgba(0,0,0,0.45); }
.hud-foe .hud-track { box-shadow: ${RING}; }   /* FOE-SHADOW (2026-10-06, the player: "dont let the foe health bar have 2 shadows"): the ring alone */
.hud-foe .hud-fill { background: linear-gradient(180deg, color-mix(in srgb, var(--ui-health) 55%, #fff) 0 1px, var(--ui-health) 1px calc(100% - 1px), color-mix(in srgb, var(--ui-health) 55%, #000) calc(100% - 1px)); }
.hud-breath .hud-fill { box-shadow: inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -1px 0 rgba(0,0,0,0.35); }
.hud-compass { border-bottom-color: ${T.stoneLit}; box-shadow: 0 2px 0 rgba(5,6,8,0.55); }

/* TOASTS - a HUD line (a skill up, a loot tally, a hunger line) is WORDS, not a box:
   no ground, no frame, a dark outline so it reads against any sky - and it FADES where
   it stands when its time is up (TOAST_FADE_MS, ui/enhanced/enhancedNotice.js), not slide away. */
/* PLUS1b: the toasts keep their panel (the kit's panel dress, through .notice) - only the leaving changed. */
.notice.notice-toast.notice-out { transform: translateX(0); opacity: 0; transition: opacity ${TOAST_FADE_MS}ms ease-out; }

/* SKILL2: A SKILL-UP IS WORDS, NOT A BOX - the level-up strip above the vitals
   (ui/levelUp/levelNotice.js) keeps its box for the level row, the one row you act on; a
   skill line is yellow outlined text like the other HUD lines, and every line that
   expires fades where it stands over FADE_MS (700ms) instead of blinking off. */
.lv-note.lv-note-skill { background: none; border-color: transparent; box-shadow: none; }
.lv-note.lv-note-skill .lv-note-gem, .lv-note.lv-note-skill .lv-note-title, .lv-note.lv-note-skill .lv-note-sub {
  color: ${T.gold};
  text-shadow: -1px 0 0 ${T.outline}, 1px 0 0 ${T.outline}, 0 -1px 0 ${T.outline}, 0 1px 0 ${T.outline}, 2px 2px 0 rgb(93,77,12); }
.lv-note.lv-fading { animation: lv-note-fade 700ms ease-out forwards; }
@keyframes lv-note-fade { from { opacity: 1; } to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .lv-note.lv-fading { animation-duration: 1ms; } }

/* THE CROSSHAIR PLAQUE - it sits on the world you are looking at, so it is a veil, not a
   slab: the panel dress stays (frame, ring), the ground lets the scene through. */
.wplaque, .wplaque-stats { background-color: color-mix(in srgb, var(--ui-chip) 86%, transparent);
  box-shadow: ${RING}, inset 0 0 0 1px rgba(5,6,8,0.45), 2px 2px 0 1px rgba(0,0,0,0.25); }
.wplaque { border-color: rgba(154,144,121,0.6) rgba(58,53,42,0.6) rgba(37,34,27,0.6) rgba(110,103,85,0.6); }

/* THE CHOSEN OPTION - green, banded like the fatigue bar, lit on top */
${list(r.chosen)} {
  background: linear-gradient(180deg, #5fc27c 0 1px, #3a9a5a 1px 3px, #2f8a4f 3px calc(100% - 3px), #216b3b calc(100% - 3px));
  color: #f2fbe8; text-shadow: 1px 1px 0 #0a2413; box-shadow: 0 0 0 1px ${T.outline}; }
${list(r.chosen, ':hover:not(:disabled)')} { color: #ffffff; }
/* an option the online lane has set keeps its brass words, on the same green */
${list(r.chosenLocked)} { color: ${T.brassHi}; }

/* SCROLLBARS - a stone slider in a sunk channel */
.shell ::-webkit-scrollbar-thumb, .px-win ::-webkit-scrollbar-thumb {
  background: var(--ui-scroll-thumb); border-color: ${RAISED}; }
.shell ::-webkit-scrollbar-track, .px-win ::-webkit-scrollbar-track { background: var(--ui-scroll-track); }

@media (prefers-reduced-motion: reduce) {
  ${list(pressable, ':active:not(:disabled)')} { translate: none; }
}
:root[data-ui-motion="reduced"] :is(${list(pressable, ':active:not(:disabled)')}) { translate: none; }
`;
}

// STATES - what every window shares whatever it is built from: one focus ring for the keyboard and the pad where a
// sheet draws none of its own (:where keeps these under any sheet's own rule), one selection colour, one "cannot".
export const STATES_CSS = `
:where(.px-win, .pack-win, .loot-win, .dlg-win, .shell, .ui-window, .ui-menu, .hmbox, .talk-shell, .trade-shell, .tavern-shell, .sb-shell, .cr-shell)
  :where(button, [role="button"], [role="tab"], [role="option"], [tabindex]:not([tabindex="-1"]), input, select, textarea, a):focus-visible {
  outline: 2px solid var(--ui-focus); outline-offset: 1px; }
::selection { background: color-mix(in srgb, var(--ui-accent) 45%, transparent); color: var(--ui-text); }
:where(.px-win, .pack-win, .shell, .ui-window) :where(button, input, select, textarea):disabled { cursor: not-allowed; }
`;

function splitSelectors(prelude) {
  const out = [];
  let depth = 0, at = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (c === '(') depth++; else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(prelude.slice(at, i).trim()); at = i + 1; }
  }
  out.push(prelude.slice(at).trim());
  return out.filter(Boolean);
}
export function scopeRules(css, keep) {
  const text = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '', i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < text.length && depth) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; }
    const inner = text.slice(open + 1, j - 1);
    if (/^@(media|supports)\b/.test(prelude)) { const kept = scopeRules(inner, keep); if (kept) out += `${prelude} {\n${kept}}\n`; }
    else if (prelude.startsWith('@')) out += `${prelude} {${inner}}\n`;
    else { const sels = splitSelectors(prelude).filter(keep); if (sels.length) out += `${sels.join(',\n')} {${inner}}\n`; }
    i = j;
  }
  return out;
}

// The palettes Enhanced Plus may wear, under their old name for the menu. Their colours are tokens (themes.js).
export const PLUS_THEMES = PALETTES;

// What a palette adds that a token cannot say: Stone's marble and grit, laid over every surface, and how much of
// the starfield shows behind the menu. Keyed on the page's palette, so Classic (which wears Stone) has them too.
const MARBLE_IMG = `${GRIT(0.55)}, ${MARBLE(1, 0.2).replace(/ 0 0 \/ .*$/, '')}`;
const MARBLE_SIZES = '96px 96px, 220px 220px';
export function paletteCss(id, r = FRAME_ROLES) {
  const root = `:root[data-ui-palette="${id}"]`;
  const at = (sels, suffix = '') => sels.map((x) => `${root} ${x}${suffix}`).join(',\n');
  if (id !== 'stone') return id === DEFAULT_PALETTE ? '' : `${root} .px-ground { opacity: 0.4; }`;
  const pressable = [...r.button, ...r.primary];
  const rails = [...r.railRight, ...r.railLeft, '.shell > .side', 'aside.side'];
  const textured = (sels, band) => `${at(sels)} { background-image: ${band ? `${band}, ` : ''}${MARBLE_IMG}; background-size: ${band ? 'auto, ' : ''}${MARBLE_SIZES}; }`;
  return `
/* PALETTE: Stone - marble and grit on every surface (ui/enhancedFrame.js paletteCss) */
${root} { --ui-texture-face: ${MARBLE_IMG}; --ui-texture-size: ${MARBLE_SIZES}; }
${textured(r.panel)}
${textured(pressable, LIT_BAND)}
${textured(r.tile, 'linear-gradient(180deg, rgba(255,255,255,0.06) 0 2px, transparent 2px)')}
${textured(r.chip)}
${textured(rails)}
${root} .px-ground { opacity: 0; }
${root} body { background: var(--ui-texture), var(--ui-page); }`;
}
/* The rails stand on the theme's rail ground; the Ascend screen's bars fade from the window's ground to the page's. */
const TOKEN_GROUNDS_CSS = `
${list([...FRAME_ROLES.railRight, ...FRAME_ROLES.railLeft], '')} { background-color: var(--ui-rail); }
.lv-sky .lv-crown, .lv-sky .lv-foot { background: linear-gradient(180deg, color-mix(in srgb, var(--ui-surface) 92%, transparent), color-mix(in srgb, var(--ui-page) 90%, transparent)); }`;
export const THEME_CSS = `${TOKEN_GROUNDS_CSS}\n${Object.keys(PALETTES).map((id) => paletteCss(id)).join('\n')}`;

export const FRAME_CSS = `${frameCss()}
${STATES_CSS}
/* ── PLUS2: WHAT A PALETTE ADDS TO ITS TOKENS (after the kit) ── */
${THEME_CSS}
`;

export const SITE_ROLES = Object.freeze({
  window: ['main > section'],
  header: ['main > section > h2'],
  panel: ['.cols > div', '.grid > div', '.step', '.qa > div'],
  button: ['.plaque', '.ask', '.doorlinks a'],
  primary: ['.doorplaques .plaque:first-child'],
  well: ['.step::before'],
});
export const SITE_FITTING = 16;
const fittingAt = (x, y, t = FRAME_HEX) => {
  const F = SITE_FITTING;
  const at = (c, dx, dy, w, h) => `linear-gradient(${c}, ${c}) ${x} ${dx}px ${y} ${dy}px / ${w}px ${h}px no-repeat`;
  const r = F / 2 - 3;
  return [
    at(t.brassHi, r + 2, r + 2, 2, 2), at(t.brassDark, r, r, 6, 6),
    at(t.brassHi, 1, 1, F - 2, 2), at(t.brassHi, 1, 1, 2, F - 2),
    at(t.brassLo, 1, F - 3, F - 2, 2), at(t.brassLo, F - 3, 1, 2, F - 2),
    at(t.brass, 1, 1, F - 2, F - 2), at(t.outline, 0, 0, F, F),
  ];
};
// The website has no token sheet: its kit is written in the literal tones.
export function siteKitCss(r = SITE_ROLES, t = FRAME_HEX) {
  const pressable = [...r.button, ...r.primary];
  const RAISED = `${t.stoneLit} ${t.stoneDim} ${t.stoneDark} ${t.stoneMid}`;
  const SUNK = `${t.stoneDark} ${t.stoneMid} ${t.stoneLit} ${t.stoneDim}`;
  const BRASS = `${t.brassHi} ${t.brassLo} #5c3f1a ${t.brass}`;
  const RING = `0 0 0 1px ${t.outline}`;
  const fittings = [['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']].flatMap(([x, y]) => fittingAt(x, y, t));
  return `/* ── PLUS-SITE: THE STONE-AND-BRASS KIT (ui/enhanced/enhancedFrame.js siteKitCss), the game's tones ── */
/* WINDOW - carved stone: the bevel lit from the top left, the outline, the engraved line inside, the hard drop */
${list(r.window)} {
  border-color: ${t.stoneHi} ${t.stoneDim} ${t.stoneDark} ${t.stoneLit};
  background: ${GRAIN}, ${t.ground};
  box-shadow: 0 0 0 1px ${t.outline}, 0 0 0 3px ${t.stoneLo}, 0 0 0 4px ${t.outline}, inset 0 0 0 1px ${t.outline},
    inset 0 0 0 2px #16140f, 6px 6px 0 4px rgba(0,0,0,0.42); }
/* ...and its brass fittings, one at each corner, standing over the stone as the game's do */
${list(r.window, '::before')} {
  content: ''; position: absolute; inset: -${SITE_FITTING / 2 + 2}px; pointer-events: none;
  background: ${fittings.join(',\n    ')}; }
/* HEADER - the band that names a window: a lit ground over a groove */
${list(r.header)} {
  background: linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0) 70%);
  box-shadow: 0 2px 0 ${t.outline}, 0 3px 0 ${t.groove}; }
/* PANEL - a box inside a window: a stone bevel and an engraved inner line */
${list(r.panel)} {
  border-color: ${RAISED};
  background-color: ${t.groundPanel};
  box-shadow: ${RING}, inset 0 0 0 1px rgba(5,6,8,0.75), inset 0 3px 0 -1px rgba(255,255,255,0.04), 3px 3px 0 1px rgba(0,0,0,0.4); }
/* BUTTON + PRIMARY - raised; brass under the pointer and the keyboard; sunk while held */
${list(pressable)} {
  border-color: ${RAISED};
  background-color: ${t.groundButton}; background-image: ${LIT_BAND};
  box-shadow: ${RING}, 2px 2px 0 1px rgba(0,0,0,0.45); }
${list(r.primary)} { border-color: ${BRASS}; background-color: #2a2217; }
${list(pressable, ':hover')},
${list(pressable, ':focus-visible')} { border-color: ${BRASS}; background-color: ${t.groundButtonHi}; background-image: ${LIT_BAND}; }
${list(r.primary, ':hover')}, ${list(r.primary, ':focus-visible')} { background-color: #3a2e1c; }
${list(pressable, ':active')} { border-color: ${SUNK}; translate: 1px 1px; box-shadow: ${RING}, inset 2px 2px 0 rgba(0,0,0,0.5); }
/* WELL - sunk into the surface */
${list(r.well)} { border-color: ${SUNK}; background-color: rgba(4,5,7,0.7); box-shadow: ${RING}, inset 2px 2px 0 rgba(0,0,0,0.5); }
@media (prefers-reduced-motion: reduce) { ${list(pressable, ':active')} { translate: none; } }
`;
}
export const SITE_KIT_CSS = siteKitCss();

export const ONE_PANE = ['.rest-shell .px-body > .card'];
export const ACTION_ROWS = ['.px-sys .acts', '.px-win .card .acts', '.pack-shell .acts', '.sb-shell .sb-acts',
  '.cr-shell .sb-acts', '.hmacts', '.lv-acts'];
export const ACTION_BUTTONS = ['.px-sys .act', '.px-win .card .act', '.pack-shell .act', '.sb-shell .sb-acts .act',
  '.cr-shell .sb-acts .act', '.hmroot .act:not(.hmtool)', '.lv-ok', '.talk-head .act', '.talk-say .act'];
export const LAYOUT_CSS = `
/* ── LAYOUT1: BUTTON ROWS (ui/enhanced/enhancedFrame.js) ─────────────────── */
${list(ACTION_ROWS)} { justify-content: center; gap: 10px; }
${list(ACTION_BUTTONS)} { min-width: 104px; text-align: center; justify-content: center; }

/* ONE PANE - a window whose body is a single card (the rest window: the choice, the
   hours, the sleep, the wake-up) is ONE frame. The card draws no box of its own
   inside the window's, so it is not a screen in a screen. */
${list(ONE_PANE)} { border: 0; background: none; box-shadow: none; outline: none; margin: 0; padding: 18px 22px 16px; }
${list(ONE_PANE.map((s) => `${s}.wake`))} { text-align: center; }
${list(ONE_PANE.map((s) => `${s}.wake p`))} { font-size: 18px; margin: 4px 0 14px; }
${list(ONE_PANE.map((s) => `${s} .acts`))} { justify-content: center; }
`;
