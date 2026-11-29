// @ts-check
import { t } from '../textManager.js';
import { pageStorage } from './poiStorage.js';

export const POI_LAYOUT_KEY = 'bunnyfall.poieditor.layout';
export const POI_PREFS_KEY = 'bunnyfall.poieditor.prefs';
export const POI_LAYOUT_DEFAULTS = Object.freeze({ left: 250, right: 300, dm: /** @type {number | null} */ (null) });
export const POI_LAYOUT_BOUNDS = Object.freeze({ left: [200, 560], right: [240, 640], dm: [160, 900], gap: 360 });
const DOCK_TOP = 56, DOCK_BOTTOM = 40, TIPS_ROOM = 52;

export const POI_LAYOUT_STYLE_ID = 'dfpoi-layout-style';
export const POI_LAYOUT_CSS = `
.dfpoi-split { pointer-events: auto; position: absolute; touch-action: none; border-radius: 3px; }
.dfpoi-split:hover, .dfpoi-split[data-drag="1"] { background: rgba(216, 183, 122, .35); }
/* the side splitters lie on the docks' own inner edges, so they cover nothing the docks do not already cover */
.dfpoi-split-v { bottom: ${DOCK_BOTTOM}px; width: 6px; cursor: col-resize; }
.dfpoi-split-left { top: var(--dfpoi-left-top, ${DOCK_TOP}px); left: calc(2px + var(--dfpoi-left-w, 250px)); }
.dfpoi-split-right { top: var(--dfpoi-right-top, ${DOCK_TOP}px); right: calc(2px + var(--dfpoi-right-w, 300px)); }
.dfpoi-split-dm { height: 8px; cursor: row-resize; left: calc(16px + var(--dfpoi-left-w, 250px)); right: calc(16px + var(--dfpoi-right-w, 300px)); bottom: calc(${DOCK_BOTTOM}px + var(--dfpoi-dm-h, min(56vh, 600px))); }
.dfpoi-split[hidden], .dfpoi[data-on="0"] .dfpoi-split { display: none; }
`;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (/** @type {number} */ v, /** @type {readonly number[]} */ r) => Math.min(r[1], Math.max(r[0], v));
const storageOf = (/** @type {any} */ s) => (s !== undefined ? s : pageStorage());

/** @param {Storage | null} storage */
export function readPoiLayout(storage) {
  let got = {};
  try { got = JSON.parse(storage?.getItem(POI_LAYOUT_KEY) ?? '{}') ?? {}; } catch { got = {}; }
  return { left: num(got.left) ?? POI_LAYOUT_DEFAULTS.left, right: num(got.right) ?? POI_LAYOUT_DEFAULTS.right, dm: num(got.dm) ?? POI_LAYOUT_DEFAULTS.dm };
}

/**
 * @param {{ left: number, right: number, dm: number | null }} sz
 * @param {number} w
 * @param {number} h
 * @param {number} [top]
 */
export function fitPoiLayout(sz, w, h, top = DOCK_TOP) {
  const B = POI_LAYOUT_BOUNDS;
  let left = clamp(sz.left, B.left), right = clamp(sz.right, B.right);
  const room = (Number.isFinite(w) ? w : Infinity) - 32 - B.gap;
  if (left + right > room) right = Math.max(B.right[0], room - left);
  if (left + right > room) left = Math.max(B.left[0], room - right);
  const tallest = Math.max(B.dm[0], (Number.isFinite(h) ? h : Infinity) - Math.max(DOCK_TOP, top) - TIPS_ROOM - DOCK_BOTTOM);
  const dm = sz.dm == null ? null : Math.min(clamp(sz.dm, B.dm), tallest);
  return { left: Math.round(left), right: Math.round(right), dm: dm == null ? null : Math.round(dm) };
}

/**
 * @param {{ left: number, right: number, bottom: number, height: number } | null | undefined} bar
 * @param {{ left: number, right: number }} f
 * @param {number} w
 */
export function dockTops(bar, f, w) {
  if (!bar || !(bar.height > 0)) return { left: DOCK_TOP, right: DOCK_TOP, free: DOCK_TOP };
  const below = Math.max(DOCK_TOP, Math.ceil(bar.bottom) + 8);
  return { left: bar.left < 16 + f.left ? below : DOCK_TOP, right: bar.right > w - 16 - f.right ? below : DOCK_TOP, free: below };
}

/** @param {{ doc?: Document, root: HTMLElement, storage?: Storage | null, win?: any }} o */
export function createPoiLayout({ doc = document, root, storage = undefined, win = globalThis }) {
  const store = storageOf(storage);
  if (doc.getElementById && !doc.getElementById(POI_LAYOUT_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = POI_LAYOUT_STYLE_ID;
    st.textContent = POI_LAYOUT_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  let sz = readPoiLayout(store);
  const view = () => [Number(win?.innerWidth), Number(win?.innerHeight)];
  const page = /** @type {any} */ (doc.documentElement)?.style;
  const barOf = () => /** @type {any} */ (root.querySelector?.('.dfpoi-bar'));
  const fit = () => {
    const [w, h] = view();
    const widths = fitPoiLayout(sz, w, h);
    const top = dockTops(barOf()?.getBoundingClientRect?.(), widths, w);
    return { ...fitPoiLayout(sz, w, h, top.free), top };
  };
  const apply = () => {
    const f = fit();
    page?.setProperty?.('--dfpoi-left-w', `${f.left}px`);
    page?.setProperty?.('--dfpoi-right-w', `${f.right}px`);
    page?.setProperty?.('--dfpoi-left-top', `${f.top.left}px`);
    page?.setProperty?.('--dfpoi-right-top', `${f.top.right}px`);
    if (f.dm == null) page?.removeProperty?.('--dfpoi-dm-h'); else page?.setProperty?.('--dfpoi-dm-h', `${f.dm}px`);
    return f;
  };
  const save = () => { try { store?.setItem(POI_LAYOUT_KEY, JSON.stringify(sz)); } catch { } };

  const swallow = (e) => e.stopPropagation?.();
  /** @param {'left' | 'right' | 'dm'} which @param {string} cls */
  const splitter = (which, cls) => {
    const s = doc.createElement('div');
    s.className = `dfpoi-split ${cls}`;
    s.dataset.split = which;
    s.setAttribute('role', 'separator');
    s.setAttribute('aria-orientation', which === 'dm' ? 'horizontal' : 'vertical');
    s.title = t('poi.layout.splitHint', 'Drag to resize. Double-click to reset.');
    for (const ty of ['pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'touchstart']) s.addEventListener(ty, swallow);
    s.addEventListener('pointerdown', (e) => {
      e.stopPropagation?.(); e.preventDefault?.();
      const start = { x: e.clientX, y: e.clientY, ...apply() };
      if (start.dm == null) start.dm = domHeight();
      s.dataset.drag = '1';
      try { s.setPointerCapture?.(e.pointerId); } catch { }
      const move = (m) => {
        const dx = m.clientX - start.x, dy = m.clientY - start.y;
        if (which === 'left') sz.left = start.left + dx;
        else if (which === 'right') sz.right = start.right - dx;
        else sz.dm = start.dm - dy;
        const f = apply();
        sz = { left: f.left, right: f.right, dm: f.dm };
      };
      const up = () => {
        s.removeEventListener('pointermove', move); s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up);
        delete s.dataset.drag;
        save();
      };
      s.addEventListener('pointermove', move); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    });
    s.addEventListener('dblclick', (e) => { e.stopPropagation?.(); sz = { ...sz, [which]: POI_LAYOUT_DEFAULTS[which] }; apply(); save(); });
    return s;
  };
  const domHeight = () => {
    const dm = /** @type {any} */ (root.querySelector?.('.dfpoi-dm'));
    const h = dm?.getBoundingClientRect?.().height;
    return Number.isFinite(h) && h > 0 ? h : Math.min(0.56 * (view()[1] || 1000), 600);
  };
  const splitters = [splitter('left', 'dfpoi-split-v dfpoi-split-left'), splitter('right', 'dfpoi-split-v dfpoi-split-right'), splitter('dm', 'dfpoi-split-dm')];
  splitters[2].hidden = true;
  const onResize = () => apply();
  win?.addEventListener?.('resize', onResize);
  const watch = typeof win?.ResizeObserver === 'function' ? new win.ResizeObserver(() => apply()) : null;
  if (barOf()) watch?.observe(barOf());
  apply();
  return {
    splitters,
    /** @param {boolean} on */
    setDm(on) { if (splitters[2].hidden === on) splitters[2].hidden = !on; },
    sizes: () => fit(),
    destroy() {
      win?.removeEventListener?.('resize', onResize);
      watch?.disconnect();
      for (const p of ['--dfpoi-left-w', '--dfpoi-right-w', '--dfpoi-left-top', '--dfpoi-right-top', '--dfpoi-dm-h']) page?.removeProperty?.(p);
      for (const s of splitters) s.remove?.();
    },
  };
}

export const POI_SNAP_KEPT_MAX = Object.freeze({ move: 100, turn: 180, size: 10 });

/** @param {Storage | null} storage */
export function readPoiPrefs(storage) {
  let got = {};
  try { got = JSON.parse(storage?.getItem(POI_PREFS_KEY) ?? '{}') ?? {}; } catch { got = {}; }
  /** @type {{ move?: number, turn?: number, size?: number }} */
  const snap = {};
  for (const k of ['move', 'turn', 'size']) { const v = num(got?.snap?.[k]); if (v != null && v > 0 && v <= POI_SNAP_KEPT_MAX[k]) snap[k] = v; }
  const speed = num(got?.speed);
  return { snap, speed: speed != null && speed > 0 ? speed : null };
}

/** @param {{ storage?: Storage | null }} [o] */
export function createPoiPrefs({ storage = undefined } = {}) {
  const store = storageOf(storage);
  let last = null;
  const now = (editor) => JSON.stringify({ snap: editor.snapSteps(), speed: editor.eyeSpeed?.() ?? null });
  return {
    /** @param {any} editor */
    restore(editor) {
      if (typeof editor?.snapSteps !== 'function') return;
      const p = readPoiPrefs(store);
      if (Object.keys(p.snap).length) editor.setSnap?.(editor.snapOn?.() ?? false, p.snap);
      if (p.speed != null) editor.setEyeSpeed?.(p.speed);
      last = now(editor);
    },
    /** @param {any} */
    note(editor) {
      if (typeof editor?.snapSteps !== 'function') return;
      const v = now(editor);
      if (v === last) return;
      last = v;
      try { store?.setItem(POI_PREFS_KEY, v); } catch { }
    },
  };
}
