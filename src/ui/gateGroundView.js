// @ts-check
import { injectEnhancedFonts } from './enhancedStyle.js';
import { GAZE_BLIND_MS } from '../net/gateBrain.js';
import { t } from './textManager.js';

export const GROUND_BITE_MS = 650;
export const GROUND_BREATH_HZ = 1.6;
export const GROUND_EDGE_IN = Object.freeze([0.28, 0.46]);
export const GROUND_EDGE_BITE = 0.62;
export const GROUND_EDGE_STEP = 0.02;
export const PERIL_EDGE = Object.freeze([0.25, 0.7]);
export const PERIL_EDGE_NOW = 0.9;
export const PERIL_ARROW_R = 72;
export const PERIL_ARROW_R_LOW = 36;
export const PERIL_ARROW_STEP = 3;
export const BLIND_PEAK = 0.92;
export const BLIND_STEP = 0.04;
export const GROUND_VIEW_TEXT = Object.freeze({
  warn: (ground) => `${ground || t('gate.ground.burning', 'Burning ground')}. Step out!`,
  peril: (name) => `${name}. Move!`,
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const rgbOf = (c) => `${Math.round(clamp01(c[0]) * 255)}, ${Math.round(clamp01(c[1]) * 255)}, ${Math.round(clamp01(c[2]) * 255)}`;

/** @param {{ inside?: boolean, ground?: string, color?: ReadonlyArray<number>|null, biteAt?: number, biteColor?: ReadonlyArray<number>|null, now: number, peril?: { name: string, t: number, now?: boolean, color: ReadonlyArray<number>, arrow?: number|null, order?: string }|null, blindAt?: number }} m */
export function groundViewModel({ inside = false, ground = '', color = null, biteAt = -Infinity, biteColor = null, now, peril = null, blindAt = -Infinity }) {
  const since = now - biteAt;
  const bite = since >= 0 && since < GROUND_BITE_MS ? 1 - since / GROUND_BITE_MS : 0;
  const dazzle = now - blindAt, blindK = dazzle >= 0 && dazzle < GAZE_BLIND_MS ? 1 - dazzle / GAZE_BLIND_MS : 0;
  const blind = Math.round((BLIND_PEAK * Math.sqrt(blindK)) / BLIND_STEP) * BLIND_STEP;
  if (!inside && !(bite > 0) && !peril && !(blind > 0)) return null;
  const breath = inside ? GROUND_EDGE_IN[0] + (GROUND_EDGE_IN[1] - GROUND_EDGE_IN[0]) * (0.5 + 0.5 * Math.sin((now / 1000) * GROUND_BREATH_HZ * Math.PI * 2)) : 0;
  const t = peril ? clamp01(peril.t) : 0;
  const rise = peril ? (peril.now ? PERIL_EDGE_NOW : PERIL_EDGE[0] + (PERIL_EDGE[1] - PERIL_EDGE[0]) * t * t) : 0;
  const edge = clamp01(Math.max(breath, rise, breath + bite * bite * GROUND_EDGE_BITE));
  const c = (bite > 0 && biteColor) || (peril && peril.color) || color || biteColor || [1, 0.4, 0.1];
  const arrow = peril && Number.isFinite(peril.arrow) ? Math.round(peril.arrow / PERIL_ARROW_STEP) * PERIL_ARROW_STEP : null;
  return { edge: Math.round(edge / GROUND_EDGE_STEP) * GROUND_EDGE_STEP, rgb: rgbOf(c), warn: peril ? peril.order ?? GROUND_VIEW_TEXT.peril(peril.name) : inside ? GROUND_VIEW_TEXT.warn(ground) : null, arrow, blind };
}

export const GROUND_VIEW_STYLE_ID = 'dagger-gate-ground-style';
export const GROUND_VIEW_CSS = `
.wb-ground-edge { position: fixed; inset: 0; pointer-events: none; z-index: 28; opacity: 0; }
.wb-ground-blind { position: fixed; inset: 0; pointer-events: none; z-index: 31; opacity: 0; background: radial-gradient(ellipse at 50% 45%, #fffef6 0%, #fff4dc 60%, #ffe9c0 100%); }
.wb-ground-warn { position: fixed; left: 50%; top: 60%; transform: translateX(-50%); pointer-events: none; z-index: 30;
  font: 700 17px 'Cormorant', Georgia, serif; letter-spacing: 0.16em; text-transform: uppercase; white-space: nowrap;
  text-shadow: 0 0 3px #000, 0 0 12px rgba(0,0,0,0.95); animation: wb-ground-warn 0.62s ease-in-out infinite alternate; }
@keyframes wb-ground-warn { from { opacity: 0.72; } to { opacity: 1; } }
.wb-ground-arrow { position: fixed; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; z-index: 30; }
.wb-ground-arrow svg { position: absolute; left: -14px; top: ${-PERIL_ARROW_R - 14}px; width: 28px; height: 28px;
  filter: drop-shadow(0 0 2px #000) drop-shadow(0 0 6px rgba(0,0,0,0.9)); }
@media (max-height: 480px) { .wb-ground-arrow svg { top: ${-PERIL_ARROW_R_LOW - 14}px; } }
`;
const ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 22 16h-6v6H8v-6H2z"/></svg>';

let edgeNode = null, warnNode = null, arrowNode = null, blindNode = null;
let shown = { edge: -1, rgb: '', warn: null, vis: '', arrow: null, blind: 0 };

function build(doc) {
  if (doc.getElementById && !doc.getElementById(GROUND_VIEW_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = GROUND_VIEW_STYLE_ID;
    st.textContent = GROUND_VIEW_CSS;
    (doc.head ?? doc.body)?.append(st);
    if (doc.head) injectEnhancedFonts(doc);
  }
  edgeNode = doc.createElement('div');
  edgeNode.className = 'wb-ground-edge';
  warnNode = doc.createElement('div');
  warnNode.className = 'wb-ground-warn';
  warnNode.style.display = 'none';
  arrowNode = doc.createElement('div');
  arrowNode.className = 'wb-ground-arrow';
  arrowNode.style.display = 'none';
  arrowNode.innerHTML = ARROW_SVG;
  blindNode = doc.createElement('div');
  blindNode.className = 'wb-ground-blind';
  (doc.body ?? doc.documentElement)?.append(edgeNode, warnNode, arrowNode, blindNode);
}

export function drawGateGround(model, { hidden = false, doc = globalThis.document } = {}) {
  const want = !hidden && !!model;
  const blind = model?.blind ?? 0;
  if (!edgeNode) {
    if ((!want && !(blind > 0)) || !doc?.createElement) return;
    build(doc);
  }
  if (blind !== shown.blind) { shown.blind = blind; blindNode.style.opacity = String(blind); }
  const vis = want ? 'on' : 'off';
  if (vis !== shown.vis) {
    shown.vis = vis;
    if (!want) { edgeNode.style.opacity = '0'; warnNode.style.display = 'none'; arrowNode.style.display = 'none'; shown.edge = 0; shown.warn = null; shown.arrow = null; }
  }
  if (!want || !model) return;
  if (model.rgb !== shown.rgb) {
    shown.rgb = model.rgb;
    edgeNode.style.background = `radial-gradient(ellipse at 50% 50%, rgba(${model.rgb}, 0) 42%, rgba(${model.rgb}, 0.55) 78%, rgba(${model.rgb}, 1) 100%)`;
    warnNode.style.color = `rgb(${model.rgb})`;
    arrowNode.style.color = `rgb(${model.rgb})`;
  }
  if (model.edge !== shown.edge) { shown.edge = model.edge; edgeNode.style.opacity = String(model.edge); }
  if (model.warn !== shown.warn) {
    shown.warn = model.warn;
    warnNode.style.display = model.warn ? '' : 'none';
    if (model.warn) warnNode.textContent = model.warn;
  }
  const arrow = model.arrow ?? null;
  if (arrow !== shown.arrow) {
    shown.arrow = arrow;
    arrowNode.style.display = arrow == null ? 'none' : '';
    if (arrow != null) arrowNode.style.transform = `rotate(${arrow}deg)`;
  }
}

export function destroyGateGround() {
  edgeNode?.remove?.(); warnNode?.remove?.(); arrowNode?.remove?.(); blindNode?.remove?.();
  edgeNode = null; warnNode = null; arrowNode = null; blindNode = null;
  shown = { edge: -1, rgb: '', warn: null, vis: '', arrow: null, blind: 0 };
}
