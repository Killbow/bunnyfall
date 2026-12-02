// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the Engine Fall's HUD plate: the fall's place, its phase and wave, who is in
// the circle and the cinders. Its lines come from systems/engineFall/engineFallClient.js engineTrackerModel; it sits
// where Starfall's plate does (ui/starfall/starTracker.js), which never stands at the same time.
import { frameCss, scopeRules } from '../enhancedFrame.js';
import { injectEnhancedFonts } from '../enhancedStyle.js';
import { isEnhancedPlus } from '../uiSkin.js';
import { isTouchDevice } from '../touchDevice.js';
import { PIXEL_FONT_CSS } from '../pixelifyFive.js';
import { ENGINE_RED_CSS } from './engineMapMark.js';

export const ENGINE_TRACKER_STYLE_ID = 'dagger-engine-tracker-style';
export const ENGINE_TRACKER_KIT_ID = 'dagger-engine-tracker-kit';
export const ENGINE_TRACKER_KEYS = Object.freeze(['title', 'near', 'phase', 'wave', 'fighters', 'you', 'left', 'cinders']);
export { ENGINE_RED_CSS } from './engineMapMark.js';
const PARTY_TOP = 92, PARTY_TOUCH_TOP = 76;
const under = (line) => `calc(${line}px + var(--dfquest-h, 0px) + env(safe-area-inset-top, 0px))`;

export const ENGINE_TRACKER_CSS = `
.ef-hud { position: fixed; right: calc(8px + env(safe-area-inset-right, 0px)); top: max(24%, ${under(PARTY_TOP)}); width: min(300px, 72vw);
  box-sizing: border-box; pointer-events: none; z-index: 30; padding: 9px 12px 10px; border-width: 2px; border-style: solid;
  ${PIXEL_FONT_CSS} font-size: calc(14px * var(--hud-scale, 1)); line-height: 1.35; color: #f8ece8; text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.ef-hud.touch { top: max(24%, ${under(PARTY_TOUCH_TOP)}); }
.ef-hud-title { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: ${ENGINE_RED_CSS}; }
.ef-hud-near { font-size: 16px; line-height: 1.25; margin-top: 3px; color: #ffffff; }
.ef-hud-phase { font-size: 15px; margin-top: 6px; }
.ef-hud-wave, .ef-hud-fighters, .ef-hud-you, .ef-hud-left, .ef-hud-cinders { font-size: 13px; margin-top: 2px; color: #e3c9c2; font-variant-numeric: tabular-nums; }
.ef-hud.open .ef-hud-you { color: ${ENGINE_RED_CSS}; }
.ef-hud.me .ef-hud-you { color: #ffd0a8; }
.ef-hud.edge .ef-hud-you { color: #ffd23c; }
.ef-hud.held .ef-hud-phase { color: #ffc65a; }
.ef-hud.lost .ef-hud-phase { color: #a99a96; }
.ef-hud-near:empty, .ef-hud-wave:empty, .ef-hud-fighters:empty, .ef-hud-you:empty, .ef-hud-left:empty, .ef-hud-cinders:empty { display: none; }
@media (max-width: 640px) {
  .ef-hud, .ef-hud.touch { top: max(16%, ${under(PARTY_TOUCH_TOP)}); padding: 7px 10px 8px; }
  .ef-hud-near { font-size: 15px; }
}
`;
export const isEngineTrackerSelector = (/** @type {string} */ sel) => /\.ef-hud(?![\w-])/.test(sel);

let root = null, parts = null, touch = false;
/** @type {Record<string, string>} */
const shown = {};

function ensureStyle(doc) {
  const lay = (id, text) => {
    if (doc.getElementById?.(id)) return;
    const st = doc.createElement('style');
    st.id = id;
    st.textContent = text;
    (doc.head ?? doc.body)?.append(st);
  };
  lay(ENGINE_TRACKER_STYLE_ID, ENGINE_TRACKER_CSS);
  if (doc.head) injectEnhancedFonts(doc);
  if (!isEnhancedPlus()) lay(ENGINE_TRACKER_KIT_ID, scopeRules(frameCss(), isEngineTrackerSelector));
}
function build(doc) {
  ensureStyle(doc);
  const part = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
  touch = isTouchDevice();
  root = part('ef-hud');
  parts = Object.fromEntries(ENGINE_TRACKER_KEYS.map((k) => [k, part(`ef-hud-${k}`)]));
  parts.phase.setAttribute?.('aria-live', 'polite');
  root.append(...ENGINE_TRACKER_KEYS.map((k) => parts[k]));
  (doc.body ?? doc.documentElement)?.append(root);
}

/**
 * @param {any} model engineTrackerModel's lines, or null to hide the plate
 * @param {{ hidden?: boolean, doc?: any }} [o]
 */
export function drawEngineTracker(model, { hidden = false, doc = globalThis.document } = {}) {
  const want = !hidden && !!model;
  if (!root) {
    if (!want || !doc?.createElement) return;
    build(doc);
  }
  const vis = want ? 'on' : 'off';
  if (vis !== shown.vis) { shown.vis = vis; root.style.display = want ? '' : 'none'; }
  if (!want) return;
  for (const k of ENGINE_TRACKER_KEYS) { const v = model[k] ?? ''; if (v !== shown[k]) { shown[k] = v; parts[k].textContent = v; } }
  const cls = ['ef-hud', 'on', touch && 'touch', model.open && 'open', model.me && 'me', model.edge && 'edge', model.held && 'held', model.lost && 'lost'].filter(Boolean).join(' ');
  if (cls !== shown.cls) { shown.cls = cls; root.className = cls; }
}
export function destroyEngineTracker() {
  root?.remove?.();
  root = null; parts = null; touch = false;
  for (const k of Object.keys(shown)) delete shown[k];
}
