// @ts-check
import { PIXEL_STACK } from './pixelifyFive.js';
import { injectEnhancedStyle } from './enhancedStyle.js';
import { placeHudPieces } from './hudPlacer.js';
import { isTouchDevice } from './touchDevice.js';
import { t } from './textManager.js';
import { getPref, setPref } from './uiPrefs.js';

export const ENHANCED_SADDLE_ID = 'enhanced-saddle';
const SADDLE_STYLE_ID = 'enhanced-saddle-style';

export const SADDLE_ACTIONS = Object.freeze({ mount: 'HorseMount', view: 'TogglePerspective', run: 'Run' });

export const STANDING_MPS = 0.3;
export const SADDLE_BREATH_LOW = 0.25;
const WAGON_TONE = Object.freeze({ sound: 'ok', worn: 'ok', rickety: 'warn', failing: 'low' });
const HUNGER_TONE = Object.freeze({ fed: 'ok', hungry: 'warn', starving: 'low' });
const hungerTone = (h) => { const tone = HUNGER_TONE[h.hungerKey] ?? 'ok'; return h.hungerCosts === false && tone === 'low' ? 'warn' : tone; };
const wagonTone = (w) => { const tone = WAGON_TONE[w.stateKey] ?? 'ok'; return w.wearSlows === false && tone === 'low' ? 'warn' : tone; };
const failingSlows = (w) => w?.stateKey === 'failing' && w.wearSlows !== false;

/**
 * @param {string} mode
 * @param {number|null|undefined} speed
 * @param {boolean} [galloping]
 * @param {boolean} [walks]
 */
export function saddleGait(mode, speed, galloping = false, walks = false) {
  if (!Number.isFinite(speed) || /** @type {number} */ (speed) < STANDING_MPS) return t('saddle.gait.standing', 'Standing');
  if (mode === 'Horse' && galloping) return t('saddle.gait.galloping', 'Galloping');
  if (mode === 'Cart') return t('saddle.gait.rolling', 'Rolling');
  return walks ? t('saddle.gait.walking', 'Walking') : t('saddle.gait.trotting', 'Trotting');
}
/** @param {number|null|undefined} speed */
export const saddleSpeedText = (speed) => (Number.isFinite(speed) ? `${Math.round(Math.max(0, /** @type {number} */ (speed)) * 3.6)} km/h` : '');

/** @param {any} s */
export function saddleTitle(s) {
  if (s.mode === 'Cart') return `Driving the ${s.wagonName || 'wagon'}`;
  return s.name ? `Riding ${s.name}` : t('saddle.title.riding', 'Riding');
}

const pct = (share) => `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`;
export const fedText = (hours) => (hours >= 2 ? `${Math.floor(hours)}h` : `${Math.max(1, Math.round(hours * 60))}m`);

/** @param {any} s */
export function saddleMeters(s) {
  if (!s) return [];
  const out = [];
  const h = s.horse;
  if (h) {
    if (h.breath != null) {
      const low = h.winded || h.breath < SADDLE_BREATH_LOW || h.hungerKey === 'starving';
      out.push({ key: 'breath', label: 'Breath', share: h.breath, text: h.winded ? t('saddle.meter.winded', 'Winded') : pct(h.breath), tone: low ? 'low' : 'ok' });
    }
    out.push({ key: 'hunger', label: h.team > 1 ? t('saddle.meter.team', 'Team') : t('saddle.meter.hunger', 'Hunger'), text: h.hungerKey === 'fed' && h.fedHours > 0 ? `Fed ${fedText(h.fedHours)}` : h.hunger, tone: hungerTone(h) });
    const span = h.next ? h.next.at - (h.tierAt ?? 0) : 0;
    const share = h.next ? (span > 0 ? (h.bond - (h.tierAt ?? 0)) / span : 0) : 1;
    out.push({ key: 'bond', label: 'Bond', share: Math.max(0, Math.min(1, share)), text: h.tier, tone: 'bond', title: h.next ? `${Math.floor(h.bond)} of ${h.next.at} to ${h.next.name}` : `${h.tier}: the bond is complete` });
  }
  const w = s.wagon;
  if (w) out.push({ key: 'wagon', label: w.name, share: w.share, text: `${w.state} ${pct(w.share)}`, tone: wagonTone(w) });
  const ld = s.load;
  if (ld && ld.limit > 0) {
    const share = ld.kg / ld.limit;
    out.push({ key: 'load', label: 'Load', share: Math.min(1, share), text: `${Math.round(ld.kg)}/${Math.round(ld.limit)} kg`, tone: share > 1 ? 'low' : share > 0.85 ? 'warn' : 'ok' });
  }
  return out;
}

/** @param {any} s */
export function saddleButtons(s) {
  if (!s) return [];
  const out = [];
  const h = s.horse;
  if (h) {
    const why = !s.near ? t('saddle.why.horseAway', 'Your horse is not here') : h.full ? t('saddle.why.full', 'Full. It will not eat yet') : '';
    out.push({ act: 'feed', label: `Feed oats (${s.oats | 0})`, disabled: !(s.oats > 0) || !!why, why: why || (s.oats > 0 ? '' : t('saddle.why.noOats', 'No oats. Stables sell them')) });
    if (s.apples > 0) out.push({ act: 'treat', label: `Apple (${s.apples | 0})`, disabled: !!why, why });
  }
  if (s.wagon && s.wagon.kitWorks) {
    const why = !(s.kits > 0) ? t('saddle.why.noKit', 'No repair kit. Wagon Yards sell them') : !s.wagonNear ? t('saddle.why.wagonFar', 'The wagon is out of reach') : '';
    out.push({ act: 'kit', label: `Repair kit (${s.kits | 0})`, disabled: !!why, why });
  }
  if (s.cargo != null) out.push({ act: 'cargo', label: 'Cargo', disabled: !s.cargo, why: s.cargo ? '' : t('saddle.why.wagonFar', 'The wagon is out of reach') });
  out.push({ act: 'stable', label: 'Stable' });
  if (s.view) out.push({ act: 'view', label: 'View', action: SADDLE_ACTIONS.view });
  out.push({ act: 'dismount', label: s.mode === 'Cart' ? t('saddle.act.climbDown', 'Climb down') : t('saddle.act.dismount', 'Dismount'), action: s.hcc ? SADDLE_ACTIONS.mount : null });
  return out;
}

/**
 * @param {any} s
 * @param {{ touch?: boolean, mouseFree?: boolean, freeKey?: string, keyOf?: (a: string) => string }} state
 */
export function saddleHint(s, state = {}) {
  const h = s.horse, w = s.wagon;
  if (h?.winded) return t('saddle.hint.winded', 'Winded. Ease off and let it breathe');
  if (h?.hungerKey === 'starving') return s.mode === 'Horse' ? t('saddle.hint.starvingGallop', 'Starving. It will not gallop until it eats') : t('saddle.hint.starving', 'Starving. Feed your horse');
  if (failingSlows(w)) return `The ${w.name.toLowerCase()} is failing. Mend it to restore its pace`;
  if (state.touch) return '';
  const parts = [];
  const run = state.keyOf?.(SADDLE_ACTIONS.run) ?? '';
  if (s.mode === 'Horse' && h && run) parts.push(`Gallop: hold ${run}`);
  if (!state.mouseFree) parts.push(`Free the mouse (${state.freeKey || 'Y'}) to use these`);
  return parts.join(' · ');
}

export const SADDLE_PANEL_PREF = 'saddlePanel';
export const SADDLE_PANEL_MODES = Object.freeze(['auto', 'always', 'off']);
export const SADDLE_HELLO_MS = 6000;
export const saddlePanelMode = () => { const v = getPref(SADDLE_PANEL_PREF); return SADDLE_PANEL_MODES.includes(v) ? v : 'auto'; };

/** @param {any} s */
export function saddleAlert(s) {
  const h = s?.horse, w = s?.wagon;
  if (h && (h.winded || (h.breath != null && h.breath < SADDLE_BREATH_LOW))) return 'breath';
  if (h && (h.hungerKey === 'hungry' || h.hungerKey === 'starving')) return 'hunger';
  if (w && (w.stateKey === 'rickety' || w.stateKey === 'failing') && w.wearSlows !== false) return 'wagon';
  if (s?.load && s.load.limit > 0 && s.load.kg > s.load.limit) return 'load';
  return null;
}
/** @param {any} s */
export function saddleNote(s) {
  const h = s?.horse, w = s?.wagon;
  switch (saddleAlert(s)) {
    case 'breath': return h.winded ? t('saddle.note.winded', 'Winded. Ease off and let it breathe') : t('saddle.note.breath', 'Short of breath. Ease off');
    case 'hunger': return h.hungerKey === 'starving'
      ? (s.mode === 'Horse' ? t('saddle.note.starvingGallop', 'Starving. It will not gallop until it eats') : t('saddle.note.starving', 'Starving. Feed your horse'))
      : t('saddle.note.hungry', 'Hungry. Feed it oats');
    case 'wagon': return w.stateKey === 'failing'
      ? t('saddle.note.failing', 'The {wagon} is failing. Mend it to restore its pace', { wagon: w.name.toLowerCase() })
      : t('saddle.note.rickety', 'The {wagon} is rickety. A repair kit or a Wagon Yard will mend it', { wagon: w.name.toLowerCase() });
    case 'load': return t('saddle.note.load', 'Overloaded. Your team pulls it more slowly');
    default: return '';
  }
}
export const SADDLE_OPEN_PREF = 'saddlePanelOpen';
export const SADDLE_PANEL_ACTION = 'SaddlePanel';
export function saddlePanelOpen(mode = saddlePanelMode()) {
  const v = getPref(SADDLE_OPEN_PREF);
  return v && typeof v === 'object' && v.mode === mode && typeof v.open === 'boolean' ? v.open : mode === 'always';
}
export function toggleSaddlePanel(mode = saddlePanelMode()) {
  const next = !saddlePanelOpen(mode);
  setPref(SADDLE_OPEN_PREF, { open: next, mode });
  return next;
}
/**
 * @param {any} s
 * @param {{ open?: boolean, touch?: boolean, since?: number }} state
 * @param {string} [mode]
 */
export function saddleShown(s, state = {}, mode = 'auto') {
  if (!s) return 'none';
  if (state.open ?? mode === 'always') return 'full';
  if (mode === 'off') return state.touch ? 'chip' : 'none';
  if (saddleAlert(s)) return 'note';
  if (state.touch) return 'chip';
  return (state.since ?? Infinity) < SADDLE_HELLO_MS ? 'hello' : 'none';
}
export const saddleHello = (s, key = '') => (key ? t('saddle.hello.key', '{key}: saddle panel', { key }) : t('saddle.hello.none', 'Saddle panel: assign a key in Controls'));

export const SADDLE_CSS = `
/* STEED-UI: THE SADDLE PANEL (ui/enhanced/enhancedSaddle.js) - above the HUD and below every window. UI-CALM: LOW, over the vitals
   and the hotbar (--sp-bottom, measured off them each few frames: placeBar), never across the compass and the sky; and
   only what is wanted stands (data-show, saddleShown) */
.saddlepanel { position: fixed; inset: 0; z-index: 5; pointer-events: none; font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none;
  font-variant-ligatures: none; color: #d8cfae; --sp-bottom: calc(16px + env(safe-area-inset-bottom, 0px)); }
.saddlepanel[data-show="none"] { display: none; }
.saddlepanel-bar { position: absolute; right: calc(16px + env(safe-area-inset-right, 0px)); bottom: var(--sp-bottom); display: flex; flex-direction: column;
  align-items: stretch; gap: 8px; padding: 10px 12px; width: 300px; max-width: calc(100vw - 32px); box-sizing: border-box; border: 2px solid; border-radius: 0; }
.saddlepanel-title { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 12px; }
.saddlepanel-name { font-size: var(--ui-fs-md, 16px); letter-spacing: 0.04em; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.saddlepanel-gait { font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.04em; color: #d9c48a; text-shadow: 1px 1px 0 var(--ui-text-edge); font-variant-numeric: lining-nums tabular-nums; }
.saddlepanel-gait:empty { display: none; }
.saddlepanel-hint { font-size: 13px; letter-spacing: 0.03em; color: #bdb4a0; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.saddlepanel-hint:empty { display: none; }
.saddlepanel-hint.warn { color: #e8b04a; }
/* the block: a meter a row - its word, its bar, its reading - in one grid, so the bars stand in one column */
.saddlepanel-meters { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 5px 10px; }
.saddlepanel-meters:empty { display: none; }
.saddlepanel-meter { display: contents; font-size: 13px; letter-spacing: 0.04em; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.saddlepanel-meter > * { font-size: 13px; letter-spacing: 0.04em; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.saddlepanel-meter:not(:has(.saddlepanel-track)) .saddlepanel-mtext { grid-column: 2 / -1; }
.saddlepanel-mlabel { color: #bdb4a0; }
.saddlepanel-mtext { color: #e6dec6; font-variant-numeric: lining-nums tabular-nums; }
.saddlepanel-track { position: relative; width: 100%; height: 8px; background: rgba(5,6,8,0.75); border: 1px solid var(--ui-edge-lo); box-sizing: border-box; }
.saddlepanel-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: #7fae5a; }
.saddlepanel-meter.ok .saddlepanel-fill { background: #7fae5a; }
.saddlepanel-meter.warn .saddlepanel-fill { background: #d9a441; }
.saddlepanel-meter.warn .saddlepanel-mtext { color: #e8b04a; }
.saddlepanel-meter.low .saddlepanel-fill { background: #c4523e; }
.saddlepanel-meter.low .saddlepanel-mtext { color: #e2735e; }
.saddlepanel-meter.bond .saddlepanel-fill { background: var(--ui-accent); }
.saddlepanel-meter.bond .saddlepanel-mtext { color: var(--ui-accent-hi); }
/* the block's presses: two to a row, each a block of its own */
.saddlepanel-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.saddlepanel-btn:last-child:nth-child(odd) { grid-column: 1 / -1; }
.saddlepanel-btns:empty { display: none; }
.saddlepanel-btn { pointer-events: auto; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 4px 8px;
  border: 2px solid; border-radius: 0; font: inherit; font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.04em; color: #e6dec6; cursor: pointer;
  text-shadow: 1px 1px 0 var(--ui-text-edge); touch-action: none; user-select: none; -webkit-user-select: none; }
.saddlepanel-btn { white-space: nowrap; }
.saddlepanel-btn[disabled] { opacity: 0.45; cursor: default; }
.saddlepanel-key { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.04em; color: #bdb4a0; }
.saddlepanel-key:empty { display: none; }
/* UI-CALM: a NOTE is one line - the name, what needs the rider and its own meter, no presses; the HELLO the name and how
   to call the panel; a finger's CHIP the name alone, a tap away from the panel. Each a small plate, quieter than the panel. */
.saddlepanel:is([data-show="note"], [data-show="hello"], [data-show="chip"]) .saddlepanel-btns,
.saddlepanel:is([data-show="note"], [data-show="hello"], [data-show="chip"]) .saddlepanel-gait { display: none; }
.saddlepanel:is([data-show="note"], [data-show="hello"], [data-show="chip"]) .saddlepanel-bar { width: auto; max-width: 300px; gap: 4px; padding: 6px 12px; }
.saddlepanel:is([data-show="hello"], [data-show="chip"]) .saddlepanel-meters { display: none; }
.saddlepanel[data-show="note"] .saddlepanel-meter:not(.warn):not(.low) { display: none; }
.saddlepanel[data-show="chip"] .saddlepanel-hint { display: none; }
.saddlepanel[data-show="hello"] .saddlepanel-bar { animation: saddlepanel-hello ${SADDLE_HELLO_MS}ms steps(12, end) both; }
@keyframes saddlepanel-hello { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
.saddlepanel.touch .saddlepanel-title { pointer-events: auto; cursor: pointer; min-height: 32px; align-items: center; }
/* the helm's finger place (ui/enhanced/enhancedHelm.js AUDIT NAV1): centred in the room right of the corner's two presses - the
   bottom is the sticks' */
/* a finger: the block at the right, clear of the sticks at the bottom and the corner's two presses at the top left - and
   UNDER THE COMPASS's band (--sp-top, measured: placeTouch), never across it, held above the hotbar and the vitals
   (--sp-maxh) and scrolled inside where a short screen leaves less (AUDIT UICALM-FIRM1 L4 M2) */
.saddlepanel.touch .saddlepanel-bar { bottom: auto; top: var(--sp-top, calc(8px + env(safe-area-inset-top, 0px))); right: calc(8px + env(safe-area-inset-right, 0px));
  max-width: calc(100vw - 144px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)); max-height: var(--sp-maxh, none); overflow-y: auto; }
.saddlepanel.touch .saddlepanel-btn { min-height: 44px; min-width: 44px; }
.saddlepanel.touch .saddlepanel-key { display: none; }
@media (max-width: 560px) { .saddlepanel-btn { padding: 4px 6px; font-size: 13px; } .saddlepanel-bar { width: 260px; } }
@media (prefers-reduced-motion: reduce) { .saddlepanel[data-show="hello"] .saddlepanel-bar { animation: none; } }
`;

let host = null;
/** @type {any} */
let parts = null;
/** @type {any} */
let last = null;
let mountedAt = 0;
export const SADDLE_PLACE_EVERY = 15;

function injectSaddleStyle(doc) {
  if (doc.getElementById?.(SADDLE_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = SADDLE_STYLE_ID;
  st.textContent = SADDLE_CSS;
  (doc.head ?? doc.body)?.append?.(st);
}
const swallowPresses = (node) => {
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'wheel', 'contextmenu']) node.addEventListener(t, swallow);
};
const span = (doc, cls) => { const n = doc.createElement('span'); n.className = cls; return n; };
const clear = (node) => { if (typeof node.replaceChildren === 'function') node.replaceChildren(); else node.textContent = ''; };

function build(doc) {
  try { injectEnhancedStyle(doc); } catch { }
  injectSaddleStyle(doc);
  const root = doc.createElement('div');
  root.className = 'saddlepanel';
  const bar = doc.createElement('div');
  bar.className = 'saddlepanel-bar';
  const title = doc.createElement('div');
  title.className = 'saddlepanel-title';
  const name = span(doc, 'saddlepanel-name'), gait = span(doc, 'saddlepanel-gait'), hint = span(doc, 'saddlepanel-hint');
  title.append(name, gait, hint);
  title.addEventListener('click', (e) => { if (!last?.touch) return; e.preventDefault?.(); toggleSaddlePanel(last.mode); });
  const meters = doc.createElement('div');
  meters.className = 'saddlepanel-meters';
  const btns = doc.createElement('div');
  btns.className = 'saddlepanel-btns';
  bar.append(title, meters, btns);
  root.append(bar);
  swallowPresses(root);
  return { root, bar, name, gait, hint, meters, btns, buttons: new Map(), meterParts: new Map() };
}

function makeMeters(doc, parts, list) {
  clear(parts.meters);
  parts.meterParts.clear();
  for (const m of list) {
    const n = doc.createElement('span');
    n.className = `saddlepanel-meter saddlepanel-m-${m.key}`;
    n.dataset.key = m.key;
    const label = span(doc, 'saddlepanel-mlabel');
    n.append(label);
    let fill = null;
    if (m.share != null) {
      const track = span(doc, 'saddlepanel-track');
      fill = span(doc, 'saddlepanel-fill');
      track.append(fill);
      n.append(track);
    }
    const text = span(doc, 'saddlepanel-mtext');
    n.append(text);
    parts.meters.append(n);
    parts.meterParts.set(m.key, { node: n, label, fill, text });
  }
}

function makeButtons(doc, parts, list, hooks) {
  clear(parts.btns);
  parts.buttons.clear();
  for (const b of list) {
    const n = doc.createElement('button');
    n.type = 'button';
    n.className = `saddlepanel-btn saddlepanel-${b.act}`;
    n.dataset.act = b.act;
    const label = span(doc, 'saddlepanel-label'), key = span(doc, 'saddlepanel-key');
    n.append(label, key);
    n.addEventListener('mousedown', (e) => e.preventDefault?.());
    n.addEventListener('click', (e) => {
      e.preventDefault?.();
      n.blur?.();
      if (n.disabled) return;
      hooks[b.act]?.();
    });
    parts.btns.append(n);
    parts.buttons.set(b.act, { node: n, label, key });
  }
}

export function drawEnhancedSaddle(state = {}, hooks = {}, { doc = globalThis.document } = {}) {
  if (!doc?.body) return null;
  const s = state.saddle ?? null;
  if (!s) { hideEnhancedSaddle(); return null; }
  const now = Number.isFinite(state.now) ? /** @type {number} */ (state.now) : (globalThis.performance?.now?.() ?? Date.now());
  if (!host) {
    last = {}; parts = build(doc); host = parts.root; mountedAt = now;
    host.id = ENHANCED_SADDLE_ID;
    doc.body.append(host);
    placeHudPieces(doc);
  }
  if (state.covered) {
    if (last.covered !== true) { last.covered = true; parts.root.style.display = 'none'; }
    return parts.root;
  }
  if (last.covered === true) { last.covered = false; parts.root.style.display = ''; }
  paintSaddle(doc, parts, last, state, hooks, now - mountedAt);
  return parts.root;
}

function paintSaddle(doc, parts, last, state, hooks, since = Infinity) {
  const s = state.saddle;
  const hud = /** @type {any} */ (doc.querySelector?.('.hud'));
  const scale = hud?.style?.getPropertyValue?.('--hud-scale') || '1';
  if (last.scale !== scale) { last.scale = scale; parts.root.style.setProperty?.('--hud-scale', scale); }
  const rootClass = `saddlepanel${state.touch ? ' touch' : ''}`;
  if (last.rootClass !== rootClass) { last.rootClass = rootClass; parts.root.className = rootClass; }
  last.touch = !!state.touch;
  const mode = state.panel ?? saddlePanelMode();
  last.mode = mode;
  const show = saddleShown(s, { open: state.open ?? saddlePanelOpen(mode), touch: !!state.touch, since }, mode);
  if (last.show !== show) { last.show = show; parts.root.dataset.show = show; last.place = -1; }
  if (show === 'none') return;
  last.place = ((last.place ?? -1) + 1) % SADDLE_PLACE_EVERY;
  if (last.place === 0) { if (state.touch) placeTouch(doc, parts, last); else placeBar(doc, parts, last); }
  const title = saddleTitle(s);
  if (last.title !== title) { last.title = title; parts.name.textContent = title; }
  const gait = [saddleGait(s.mode, s.speed, s.galloping, s.walks), saddleSpeedText(s.speed)].filter(Boolean).join(' · ');
  if (last.gait !== gait) { last.gait = gait; parts.gait.textContent = gait; }
  const said = show === 'note' ? saddleNote(s) : show === 'hello' ? saddleHello(s, state.keyOf?.(SADDLE_PANEL_ACTION) ?? '') : '';
  const hint = said || saddleHint(s, state);
  const hintWarn = show === 'note' || !!(s.horse?.winded || s.horse?.hungerKey === 'starving' || failingSlows(s.wagon));
  if (last.hint !== hint || last.hintWarn !== hintWarn) { last.hint = hint; last.hintWarn = hintWarn; parts.hint.textContent = hint; parts.hint.className = `saddlepanel-hint${hintWarn ? ' warn' : ''}`; }
  const meters = saddleMeters(s);
  const msig = meters.map((m) => `${m.key}${m.share != null ? '#' : ''}`).join(',');
  if (last.msig !== msig) { last.msig = msig; last.meters = {}; makeMeters(doc, parts, meters); }
  for (const m of meters) {
    const p = parts.meterParts.get(m.key);
    if (!p) continue;
    const width = m.share != null ? `${(Math.max(0, Math.min(1, m.share)) * 100).toFixed(1)}%` : null;
    const was = last.meters[m.key];
    if (!was || was.label !== m.label || was.text !== m.text || was.tone !== m.tone || was.width !== width || was.title !== m.title) {
      last.meters[m.key] = { label: m.label, text: m.text, tone: m.tone, width, title: m.title };
      p.label.textContent = m.label;
      p.text.textContent = m.text;
      p.node.className = `saddlepanel-meter saddlepanel-m-${m.key} ${m.tone}`;
      if (p.fill && width != null) p.fill.style.width = width;
      if (m.title) p.node.setAttribute?.('title', m.title); else p.node.removeAttribute?.('title');
    }
  }
  const list = saddleButtons(s);
  const sig = list.map((b) => b.act).join(',');
  if (last.sig !== sig) { last.sig = sig; last.labels = {}; makeButtons(doc, parts, list, hooks); }
  for (const b of list) {
    const p = parts.buttons.get(b.act);
    if (!p) continue;
    const key = b.action && !state.touch ? (state.keyOf?.(b.action) ?? '') : '';
    const was = last.labels[b.act];
    const why = b.disabled ? (b.why ?? '') : '';
    if (!was || was.label !== b.label || was.key !== key || was.disabled !== !!b.disabled || was.why !== why) {
      last.labels[b.act] = { label: b.label, key, disabled: !!b.disabled, why };
      p.label.textContent = b.label;
      p.key.textContent = key;
      p.node.disabled = !!b.disabled;
      p.node.setAttribute?.('aria-label', why ? `${b.label} - ${why}` : b.label);
      if (why) p.node.setAttribute?.('title', why); else p.node.removeAttribute?.('title');
    }
  }
}

const SADDLE_PREVIEW = Object.freeze({
  mode: 'Horse', name: '', wagonName: '', speed: 0, galloping: false, walks: false,
  horse: Object.freeze({ breath: 1, winded: false, hunger: 'Fed', hungerKey: 'fed', fedHours: 8, full: false, feed: 0, team: 1, tier: 'Familiar', bond: 45, tierAt: 35, next: Object.freeze({ name: 'Trusting', at: 55 }) }),
  wagon: null, oats: 1, apples: 0, kits: 0, load: null, near: true, wagonNear: true, cargo: null, view: false, hcc: false,
});

export function buildSaddlePreview(doc) {
  const p = build(doc);
  paintSaddle(doc, p, {}, { saddle: SADDLE_PREVIEW, touch: isTouchDevice(doc.defaultView ?? globalThis.window), mouseFree: true, open: true }, {});
  p.name.textContent = t('menu.hud.preview.saddle', 'Riding panel (preview)');
  return p.root;
}

function placeBar(doc, parts, last) {
  const vh = Number(globalThis.innerHeight);
  const me = /** @type {any} */ (parts.bar)?.getBoundingClientRect?.();
  if (!(vh > 0) || !me || !(me.width > 0)) return;
  let top = Infinity;
  for (const sel of ['.hud .hb', '.hud .hud-bottom']) {
    const r = /** @type {any} */ (doc.querySelector?.(sel))?.getBoundingClientRect?.();
    if (r && r.width > 0 && r.height > 0 && r.right > me.left - 8 && r.left < me.right + 8) top = Math.min(top, r.top);
  }
  const v = Number.isFinite(top) ? `${Math.max(12, Math.round(vh - top + 10))}px` : '';
  if (last.bottom === v) return;
  last.bottom = v;
  if (v) parts.root.style.setProperty?.('--sp-bottom', v); else parts.root.style.removeProperty?.('--sp-bottom');
}

function placeTouch(doc, parts, last) {
  const band = /** @type {any} */ (doc.querySelector?.('.hud .hud-top'))?.getBoundingClientRect?.();
  const top = band && band.height > 0 ? Math.round(band.bottom + 6) : null;
  let floor = Infinity;
  for (const sel of ['.hud .hb', '.hud .hud-bottom']) {
    const r = /** @type {any} */ (doc.querySelector?.(sel))?.getBoundingClientRect?.();
    if (r && r.width > 0 && r.height > 0) floor = Math.min(floor, r.top);
  }
  const v = top != null ? `${top}px` : '';
  const mh = top != null && Number.isFinite(floor) && floor > top ? `${Math.max(48, Math.round(floor - top - 8))}px` : '';
  if (last.top !== v) { last.top = v; if (v) parts.root.style.setProperty?.('--sp-top', v); else parts.root.style.removeProperty?.('--sp-top'); }
  if (last.maxh !== mh) { last.maxh = mh; if (mh) parts.root.style.setProperty?.('--sp-maxh', mh); else parts.root.style.removeProperty?.('--sp-maxh'); }
}

export function hideEnhancedSaddle() {
  if (!host) return;
  try { host.remove(); } catch { }
  host = null; parts = null; last = null;
}

export const enhancedSaddleMounted = () => !!host;
export const enhancedSaddleBar = () => (host && last?.covered !== true && last?.show !== 'none' ? parts.bar : null);
