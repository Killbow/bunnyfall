// @ts-check
import { PIXEL_FONT_CSS } from './pixelifyFive.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { t } from './textManager.js';

export const SPYGLASS_STYLE_ID = 'dfglass-style';
export const GLASS_FIELD = 0.92;
export const GLASS_TONES = Object.freeze({ hostile: '#e8705e', pirate: '#d9a05a', friendly: '#9fd69a', neutral: '#e6dcb8', unknown: '#b8c2ca' });

const CSS = `
.dfglass { position: fixed; left: var(--g-x, 0px); top: var(--g-y, 0px); width: var(--g-w, 100vw); height: var(--g-h, 100vh); --g-m: 1vmin;
  pointer-events: none; z-index: 4; ${PIXEL_FONT_CSS} color: #e6dcb8; --g-scale: 1; }
.dfglass-tube { position: absolute; inset: 0;
  background: radial-gradient(circle closest-side at 50% 50%, rgba(5,6,8,0) 0, rgba(5,6,8,0) ${Math.round(GLASS_FIELD * 100) - 4}%, rgba(5,6,8,0.86) ${Math.round(GLASS_FIELD * 100)}%, #050608 ${Math.round(GLASS_FIELD * 100) + 3}%); }
.dfglass-ring { position: absolute; left: 50%; top: 50%; width: calc(${GLASS_FIELD * 100} * var(--g-m)); height: calc(${GLASS_FIELD * 100} * var(--g-m)); transform: translate(-50%, -50%);
  border-radius: 50%; box-shadow: inset 0 0 0 2px rgba(201,162,92,0.55), inset 0 0 calc(6 * var(--g-m)) color-mix(in srgb, var(--ui-outline) 55%, transparent); }
.dfglass-hair { position: absolute; background: rgba(230,220,184,0.7); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-outline) 35%, transparent); }
.dfglass-hair.h { height: 1px; top: 50%; }
.dfglass-hair.v { width: 1px; left: 50%; }
.dfglass-hair.l { left: calc(50% - 30 * var(--g-m)); width: calc(27 * var(--g-m)); }
.dfglass-hair.r { left: calc(50% + 3 * var(--g-m)); width: calc(27 * var(--g-m)); }
.dfglass-hair.t { top: calc(50% - 30 * var(--g-m)); height: calc(27 * var(--g-m)); }
.dfglass-hair.b { top: calc(50% + 3 * var(--g-m)); height: calc(27 * var(--g-m)); }
.dfglass-pip { position: absolute; left: 50%; top: 50%; width: calc(1.6 * var(--g-m)); height: calc(1.6 * var(--g-m)); transform: translate(-50%, -50%); border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(230,220,184,0.8); }
.dfglass.held .dfglass-pip { box-shadow: 0 0 0 2px rgba(230,220,184,0.95); }
.dfglass-card { position: absolute; left: 50%; top: calc(50% + 8 * var(--g-m)); width: max(260px, calc(40 * var(--g-m))); transform: translateX(-50%) scale(var(--g-scale)); transform-origin: 50% 0;
  background: rgba(10,12,16,0.72); border: 1px solid rgba(201,162,92,0.55); padding: 8px 10px 9px; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfglass-title { display: block; font-size: 17px; line-height: 1.15; }
.dfglass-sub { display: block; font-size: var(--ui-fs-xs, 12px); opacity: 0.8; margin-top: 2px; }
.dfglass-study { display: block; height: 3px; margin: 6px 0 4px; background: rgba(230,220,184,0.15); }
.dfglass-study i { display: block; height: 100%; width: 0; background: #c9a25c; }
.dfglass-rows { display: grid; grid-template-columns: auto 1fr; column-gap: 10px; row-gap: 2px; font-size: var(--ui-fs-xs, 12px); margin-top: 4px; }
.dfglass-rows b { font-weight: normal; opacity: 0.7; }
.dfglass-hint { display: block; font-size: var(--ui-fs-xs, 12px); margin-top: 6px; color: #c9a25c; }
.dfglass-foot { position: absolute; left: 50%; bottom: calc(50% - ${GLASS_FIELD * 50} * var(--g-m) + 2 * var(--g-m)); transform: translateX(-50%) scale(var(--g-scale)); transform-origin: 50% 100%;
  font-size: var(--ui-fs-xs, 12px); text-align: center; white-space: nowrap; text-shadow: 1px 1px 0 var(--ui-text-edge); opacity: 0.85; }
.dfglass-btn { display: none; pointer-events: auto; margin-left: 10px; padding: 6px 12px; font-size: 13px; color: #e6dcb8; background: rgba(10,12,16,0.8);
  border: 1px solid rgba(201,162,92,0.7); touch-action: none; }
.dfglass.touch .dfglass-btn { display: inline-block; }
`;

export const GLASS_EASE_S = 0.12;
export function easeLens(lens, want, dt) {
  const next = lens + (want - lens) * (1 - Math.exp(-Math.max(0, dt) / GLASS_EASE_S));
  return Math.abs(want - next) < 0.01 ? want : next;
}
export const glassFov = (fov, lens) => (lens > 1 ? 2 * Math.atan(Math.tan(fov / 2) / lens) : fov);
export const glassLookScale = (lens) => 1 / Math.max(1, lens);

export const GLASS_NEAR_MIN = 0.2;
export const GLASS_NEAR_MAX = 120;
export const GLASS_CLEAR_PAD = 0.5;
export const GLASS_SEA_MARGIN = 0.6;
export const GLASS_SEA_SHARE = 0.85;
export function glassNear({ lens = 1, zoom = 1, fovY = 1, pitch = 0, eyeOverSea = 0, own = 0 } = {}) {
  if (!(lens > 1) || !(zoom > 1) || !(own > 0)) return GLASS_NEAR_MIN;
  const t = Math.min(1, (lens - 1) / (zoom - 1)), half = fovY / 2, dip = half - pitch, h = eyeOverSea - GLASS_SEA_MARGIN;
  let reach = Math.min(GLASS_NEAR_MAX, own + GLASS_CLEAR_PAD);
  // The near plane stops short of where the view's lower edge meets the sea, or the sea would be cut open.
  if (dip > 1e-3) reach = h > 0 ? Math.min(reach, (GLASS_SEA_SHARE * h * Math.cos(half)) / Math.sin(dip)) : GLASS_NEAR_MIN;
  return GLASS_NEAR_MIN + (Math.max(GLASS_NEAR_MIN, reach) - GLASS_NEAR_MIN) * t;
}
const BOX_FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
export function glassClearDepth({ box = null, eye = [0, 0, 0], yaw = 0, pitch = 0, field = 0 } = {}) {
  if (!box || !(field > 0)) return 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = [sy * cp, sp, cy * cp], r = [cy, 0, -sy], u = [-sy * sp, cp, -cy * sp];
  const k = Math.tan(Math.min(field, 1.5));
  const P = [];
  for (let i = 0; i < 8; i++) {
    const w = [0, 1, 2].map((d) => box.c[d] - eye[d] + (i & 1 ? 1 : -1) * box.ax[d] * box.h[0] + (i & 2 ? 1 : -1) * box.ay[d] * box.h[1] + (i & 4 ? 1 : -1) * box.az[d] * box.h[2]);
    P.push([w[0] * r[0] + w[1] * r[1] + w[2] * r[2], w[0] * u[0] + w[1] * u[1] + w[2] * u[2], w[0] * f[0] + w[1] * f[1] + w[2] * f[2]]);
  }
  const sides = [[1, 0, -k], [-1, 0, -k], [0, 1, -k], [0, -1, -k]];
  let deepest = 0;
  for (const face of BOX_FACES) {
    let poly = face.map((i) => P[i]);
    for (const n of sides) {
      const kept = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const da = n[0] * a[0] + n[1] * a[1] + n[2] * a[2], db = n[0] * b[0] + n[1] * b[1] + n[2] * b[2];
        if (da <= 0) kept.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
      }
      poly = kept;
      if (!poly.length) break;
    }
    for (const p of poly) if (p[2] > deepest) deepest = p[2];
  }
  return deepest;
}
export function glassEyeOverSea({ eyeX = 0, eyeZ = 0, yaw = 0, eyeY = 0, seaY = 0, fovY = 1, pitch = 0, groundAt = null } = {}) {
  const h = eyeY - seaY, dip = fovY / 2 - pitch;
  if (!groundAt || !(h > 0) || !(dip > 1e-3)) return h;
  const run = h / Math.tan(dip), g = groundAt(eyeX + Math.sin(yaw) * run, eyeZ + Math.cos(yaw) * run);
  return eyeY - (Number.isFinite(g) ? Math.max(seaY, g) : seaY);
}

/** @param {{ zoom?: number, keys?: { glass?: string|null, zoom?: string|null }, touch?: boolean, pad?: boolean }} [o] */
export function glassFootWords({ zoom = 4, keys = {}, touch = false, pad = false } = {}) {
  if (touch) return `x${Math.round(zoom)}`;
  const magnify = pad ? (keys.zoom ? `${keys.zoom}: magnify` : null) : t('spyglass.wheelMagnify', 'Wheel: magnify');
  const lower = keys.glass ? `${keys.glass}: lower the glass` : t('spyglass.lowerGlass', 'Lower the glass');
  return [`x${Math.round(zoom)}`, magnify, lower].filter(Boolean).join(' - ');
}
export const nextGlassZoom = (zoom) => (zoom >= 8 ? 2 : zoom >= 4 ? 8 : 4);
const taps = { zoom: 0, lower: 0 };
export function spyglassTaps() { const t = { zoom: taps.zoom > 0, lower: taps.lower > 0 }; taps.zoom = 0; taps.lower = 0; return t; }

let root = null, parts = null;
const said = new Map();
const set = (key, v, write) => { if (said.get(key) !== v) { said.set(key, v); write(v); } };
function el(doc, tag, cls) { const n = doc.createElement(tag); if (cls) n.className = cls; return n; }
function build(doc) {
  if (doc.head && !doc.getElementById?.(SPYGLASS_STYLE_ID)) {
    const st = el(doc, 'style', null);
    st.id = SPYGLASS_STYLE_ID;
    st.textContent = CSS;
    doc.head.append(st);
    injectEnhancedFonts(doc);
  }
  root = el(doc, 'div', 'dfglass');
  root.setAttribute?.('aria-hidden', 'true');
  const tube = el(doc, 'div', 'dfglass-tube'), ring = el(doc, 'div', 'dfglass-ring'), pip = el(doc, 'div', 'dfglass-pip');
  const hairs = ['h l', 'h r', 'v t', 'v b'].map((k) => el(doc, 'div', `dfglass-hair ${k}`));
  const card = el(doc, 'div', 'dfglass-card'), title = el(doc, 'span', 'dfglass-title'), sub = el(doc, 'span', 'dfglass-sub');
  const study = el(doc, 'span', 'dfglass-study'), fill = el(doc, 'i', null), rows = el(doc, 'div', 'dfglass-rows'), hint = el(doc, 'span', 'dfglass-hint');
  study.append(fill);
  card.append(title, sub, study, rows, hint);
  const foot = el(doc, 'div', 'dfglass-foot'), footText = el(doc, 'span', 'dfglass-foot-words');
  const zoomBtn = el(doc, 'span', 'dfglass-btn zoom'), lowerBtn = el(doc, 'span', 'dfglass-btn lower');
  zoomBtn.textContent = t('spyglass.magnify', 'Magnify');
  lowerBtn.textContent = t('spyglass.lower', 'Lower');
  const tapper = (k) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); taps[k]++; };
  zoomBtn.addEventListener?.('touchstart', tapper('zoom'), { passive: false });
  lowerBtn.addEventListener?.('touchstart', tapper('lower'), { passive: false });
  foot.append(footText, zoomBtn, lowerBtn);
  root.append(tube, ring, ...hairs, pip, card, foot);
  (doc.body ?? doc.documentElement)?.append(root);
  parts = { card, title, sub, study, fill, rows, hint, foot: footText };
}

/**
 * @param {{ card: any, zoom: number } | null} model
 * @param {{ doc?: any, keys?: { glass?: string|null, zoom?: string|null }, scale?: number, touch?: boolean, pad?: boolean, covered?: boolean, rect?: { x: number, y: number, w: number, h: number } | null }} [o]
 */
export function drawSpyglass(model, { doc = globalThis.document, keys = {}, scale = 1, touch = false, pad = false, covered = false, rect = null } = {}) {
  const on = !!model && !covered;
  if (!root) {
    if (!on || !doc?.createElement) return;
    build(doc);
  }
  set('on', on, (v) => { root.style.display = v ? '' : 'none'; });
  if (!on) { taps.zoom = 0; taps.lower = 0; return; }
  set('scale', String(scale), (v) => { root.style.setProperty?.('--g-scale', v); });
  const box = rect && rect.w > 0 && rect.h > 0 ? `${Math.round(rect.x)},${Math.round(rect.y)},${Math.round(rect.w)},${Math.round(rect.h)}` : '';
  set('rect', box, (v) => {
    const [x, y, w, h] = v ? v.split(',').map(Number) : [];
    for (const [k, n] of [['--g-x', x], ['--g-y', y], ['--g-w', w], ['--g-h', h]]) root.style.setProperty?.(k, v ? `${n}px` : '');
    root.style.setProperty?.('--g-m', v ? `${Math.min(w, h) / 100}px` : '');
  });
  const c = model.card;
  set('held', `${!!c}|${!!touch}`, () => { root.className = `dfglass${c ? ' held' : ''}${touch ? ' touch' : ''}`; parts.card.style.display = c ? '' : 'none'; });
  set('foot', glassFootWords({ zoom: model.zoom, keys, touch, pad }), (v) => { parts.foot.textContent = v; });
  if (!c) return;
  set('title', c.title, (v) => { parts.title.textContent = v; });
  set('tone', GLASS_TONES[c.tone] ?? GLASS_TONES.neutral, (v) => { parts.title.style.color = v; });
  set('sub', c.sub ?? '', (v) => { parts.sub.textContent = v; });
  const study = Math.max(0, Math.min(1, Number(c.study) || 0));
  set('studying', study < 1, (v) => { parts.study.style.display = v ? '' : 'none'; });
  set('study', Math.round(study * 100), (v) => { parts.fill.style.width = `${v}%`; });
  set('rows', JSON.stringify(c.rows ?? []), () => {
    parts.rows.textContent = '';
    for (const [label, text] of c.rows ?? []) {
      const b = el(doc, 'b', null), s = el(doc, 'span', null);
      b.textContent = label;
      s.textContent = text;
      parts.rows.append(b, s);
    }
  });
  set('hint', c.hint ?? '', (v) => { parts.hint.textContent = v; parts.hint.style.display = v ? '' : 'none'; });
}
