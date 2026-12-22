// @ts-check
// BUNNYFALL: Interface size. One factor for every window, menu and dialog, the same in every theme. Auto keeps the
// 1080p size and grows it on larger screens, so a 1440p or 4K screen does not get small windows. Applied with CSS zoom
// on each window's root (WINDOW_ROOTS), never on the page, so the game's canvas and the HUD keep their own sizes
// (the HUD has its own scale). Pref `windowScale`: 'auto' or one of WINDOW_SCALE_CHOICES.
import { getPref, setPref, onPrefChange } from './uiPrefs.js';

export const WINDOW_SCALE_PREF = 'windowScale';
export const WINDOW_SCALE_BASE = Object.freeze({ w: 1920, h: 1080 });
export const WINDOW_SCALE_MIN = 0.8;
export const WINDOW_SCALE_MAX = 2;
export const WINDOW_SCALE_CHOICES = Object.freeze(['auto', 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]);
export const WINDOW_SCALE_VAR = '--ui-window-scale';

/** The factor for a window of `width` x `height` CSS pixels and the player's choice. */
export function windowScaleFor(width, height, pref = 'auto') {
  const n = typeof pref === 'number' ? pref : pref === 'auto' || pref == null ? NaN : Number(pref);
  if (Number.isFinite(n) && n > 0) return Math.max(WINDOW_SCALE_MIN, Math.min(WINDOW_SCALE_MAX, n));
  const w = Number(width), h = Number(height);
  if (!(w > 0) || !(h > 0)) return 1;
  const k = Math.min(w / WINDOW_SCALE_BASE.w, h / WINDOW_SCALE_BASE.h);
  if (!(k > 1)) return 1;
  return Math.min(WINDOW_SCALE_MAX, Math.floor(k * 20) / 20);
}

export const windowScalePref = () => {
  const p = getPref(WINDOW_SCALE_PREF);
  return WINDOW_SCALE_CHOICES.includes(p) ? p : 'auto';
};

export const windowScaleNow = (win = globalThis) => windowScaleFor(win?.innerWidth, win?.innerHeight, windowScalePref());

export const windowScaleLabel = (pref, width, height) => {
  const pct = (k) => `${Math.round(k * 100)}%`;
  return pref === 'auto' || pref == null ? `Auto (${pct(windowScaleFor(width, height))})` : pct(windowScaleFor(width, height, pref));
};

export function nextWindowScale(pref, dir) {
  const i = Math.max(0, WINDOW_SCALE_CHOICES.indexOf(WINDOW_SCALE_CHOICES.includes(pref) ? pref : 'auto'));
  return WINDOW_SCALE_CHOICES[Math.max(0, Math.min(WINDOW_SCALE_CHOICES.length - 1, i + Math.sign(dir)))];
}

export function setWindowScale(pref, doc = globalThis.document) {
  if (!WINDOW_SCALE_CHOICES.includes(pref)) return false;
  setPref(WINDOW_SCALE_PREF, pref);
  applyWindowScale(doc);
  return true;
}

/** Writes the factor to the page. Safe to call again and again. */
export function applyWindowScale(doc = globalThis.document) {
  const root = doc?.documentElement;
  if (!root?.style) return 1;
  const k = windowScaleNow(doc.defaultView ?? globalThis);
  const v = String(k);
  if (root.style.getPropertyValue(WINDOW_SCALE_VAR) !== v) root.style.setProperty(WINDOW_SCALE_VAR, v);
  return k;
}

let _followed = null;
/** Keeps the factor current as the window is resized or the choice changes. */
export function followWindowScale(doc = globalThis.document) {
  if (_followed === doc) return;
  _followed = doc;
  applyWindowScale(doc);
  doc?.defaultView?.addEventListener?.('resize', () => applyWindowScale(doc));
  onPrefChange?.((key) => { if (key === WINDOW_SCALE_PREF) applyWindowScale(doc); });
}

// The roots of the windows that stand over the game: each is zoomed once, so nothing inside is zoomed twice.
// Tips, menus and toasts are left out: they are placed by the pointer in page coordinates. The held map
// (#enhanced-travelmap, heldMap.js) is left out too: it sizes its canvases to device pixels and maps pointer
// positions onto the sheet itself, and has its own size setting (mapScale). Zoomed, its ink was stretched (blurry
// text) and clicks landed on the wrong place.
export const WINDOW_ROOTS = Object.freeze([
  '.ui-layer', '.dlg-shell',
  '#enhanced-book', '#enhanced-chronicle', '#enhanced-inventory', '#enhanced-levelup', '#enhanced-menu',
  '#enhanced-merchant-repair', '#enhanced-merchant-service', '#enhanced-pause', '#enhanced-player-trade',
  '#enhanced-rest', '#enhanced-sheetpage', '#enhanced-spellbook', '#enhanced-talk', '#enhanced-tavern',
  '#enhanced-trade', '#enhanced-yesno', '#enhanced-inputbox', '#enhanced-padbinds',
]);

export const WINDOW_SCALE_CSS = `
/* WINDOW-SCALE (ui/windowScale.js): Interface size, in every theme. */
/* --ui-wz is the zoom a window's contents sit under (1 outside the roots). Inside a zoomed root a vw or dvh length is
   zoomed too, so a window's size cap divides it by --ui-wz to stay inside the screen. */
:root { --ui-wz: 1; }
:where(${WINDOW_ROOTS.join(', ')}) { zoom: var(${WINDOW_SCALE_VAR}, 1); --ui-wz: var(${WINDOW_SCALE_VAR}, 1); }
:where(${WINDOW_ROOTS.join(', ')}) :where(${WINDOW_ROOTS.join(', ')}) { zoom: 1; }
`;

/**
 * How many page pixels one of `el`'s own CSS pixels covers: the window's Interface size zoom (and any zoom above it), or
 * 1. getBoundingClientRect answers in page pixels while offsetWidth, clientWidth and style lengths are in `el`'s own,
 * so a rect measured to place or hit-test something inside a zoomed window is divided by this first.
 * @param {Element} el
 */
export function zoomOf(el) {
  const w = /** @type {HTMLElement} */ (el)?.offsetWidth, r = el?.getBoundingClientRect?.();
  return w > 0 && r?.width > 0 ? r.width / w : 1;
}

/**
 * A pointer event's position inside `el`, in `el`'s own CSS pixels (the space clientWidth and drawing use).
 * @param {Element} el
 * @param {{ clientX: number, clientY: number }} e
 */
export function pointInside(el, e) {
  const r = el.getBoundingClientRect(), k = zoomOf(el);
  return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
}
