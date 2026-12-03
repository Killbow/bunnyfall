// @ts-check
import { PIXEL_STACK } from './pixelifyFive.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { WILD_MARK } from '../ai/wildAlert.js';

export const WILD_MARKS_STYLE_ID = 'dfwild-style';
export const WILD_MARKS_MAX = 12;
export const WILD_MARK_LIFT = 6;
export const WILD_MARK_RANGE = 140;
export const WILD_MARK_FADE_FROM = 90;
export const WILD_MARKS_IDLE_MS = 400;

export const wildMarkScale = (distance) => Math.max(0.6, Math.min(1.25, 1.35 - (Math.max(0, distance) / 160)));
export function wildMarkAlpha(distance) {
  if (!(distance > WILD_MARK_FADE_FROM)) return 1;
  if (distance >= WILD_MARK_RANGE) return 0;
  return 1 - ((distance - WILD_MARK_FADE_FROM) / (WILD_MARK_RANGE - WILD_MARK_FADE_FROM)) * (2 / 3);
}

export const WILD_MARKS_CSS = `
.dfwild-marks { position: fixed; inset: 0; pointer-events: none; z-index: 3; overflow: hidden; }   /* AUDIT CAPTAIN'S SEA S17: a world label - under the glass (4) */
.dfwild-mark { position: absolute; left: 0; top: 0; will-change: transform; }
.dfwild-mark > span { display: block; font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none; font-size: 26px; line-height: 1;
  color: var(--ui-mark); letter-spacing: 0;
  text-shadow: -2px 0 0 var(--ui-text-edge), 2px 0 0 var(--ui-text-edge), 0 -2px 0 var(--ui-text-edge), 0 2px 0 var(--ui-text-edge), 2px 2px 0 rgb(93,77,12), 3px 3px 0 rgba(0,0,0,0.45); }
.dfwild-mark.pop > span { animation: dfwild-pop 0.42s steps(6) both; }
@keyframes dfwild-pop { 0% { transform: translateY(6px) scale(0.2); opacity: 0; } 55% { transform: translateY(-4px) scale(1.35); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dfwild-mark.pop > span { animation: none; } }
`;

let root = null;
/** @type {Array<{ n: any, s: any, k: Record<string, any> }>} */
let slots = [];
/** @type {{ id: any, clear: (id: any) => void } | null} */
let watchdog = null;
const unwatch = () => { if (watchdog) { watchdog.clear(watchdog.id); watchdog = null; } };
function watch(on, timers) {
  unwatch();
  if (!on) return;
  const id = timers.set(() => { watchdog = null; destroyWildMarks(); }, WILD_MARKS_IDLE_MS);
  id?.unref?.();
  watchdog = { id, clear: timers.clear };
}
const TIMERS = { set: (fn, ms) => globalThis.setTimeout(fn, ms), clear: (t) => globalThis.clearTimeout(t) };

function inject(doc) {
  if (!doc.getElementById?.(WILD_MARKS_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = WILD_MARKS_STYLE_ID;
    st.textContent = WILD_MARKS_CSS;
    (doc.head ?? doc.documentElement)?.append(st);
  }
  if (doc.head) injectEnhancedFonts(doc);
}

/**
 * @param {Array<{ key: string, x: number, y: number, distance: number }>} points
 * @param {{ covered?: boolean, doc?: any, scale?: number, timers?: { set: (fn: () => void, ms: number) => any, clear: (id: any) => void } }} [opts]
 */
export function drawWildMarks(points, { covered = false, doc = globalThis.document, scale = 1, timers = TIMERS } = {}) {
  const want = covered ? [] : [...(points ?? [])].filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.distance < WILD_MARK_RANGE)
    .sort((a, b) => a.distance - b.distance).slice(0, WILD_MARKS_MAX);
  // A host whose loop stops never says so, so a frame gap past WILD_MARKS_IDLE_MS takes the layer down.
  watch(want.length > 0, timers);
  if (!root) {
    if (!want.length || !doc?.createElement) return;
    inject(doc);
    root = doc.createElement('div');
    root.className = 'dfwild-marks';
    root.setAttribute?.('aria-hidden', 'true');
    (doc.body ?? doc.documentElement)?.append(root);
  }
  while (slots.length < want.length) {
    const n = doc.createElement('div');
    n.className = 'dfwild-mark';
    const s = doc.createElement('span');
    s.textContent = WILD_MARK;
    n.append(s);
    root.append(n);
    slots.push({ n, s, k: {} });
  }
  const wantKeys = new Set(want.map((p) => p.key));
  const free = [];
  // A mark already on screen keeps its element, since the order moves each frame and a handed-over pop is cut.
  const held = new Map();
  for (const slot of slots) {
    if (slot.k.key != null && wantKeys.has(slot.k.key) && !held.has(slot.k.key)) held.set(slot.k.key, slot);
    else free.push(slot);
  }
  for (const p of want) {
    let slot = held.get(p.key);
    if (!slot) {
      slot = free.shift();
      slot.k.key = p.key;
      slot.n.className = 'dfwild-mark';
      // The reflow lets a reused element play the pop again.
      void slot.n.offsetWidth;
      slot.n.className = 'dfwild-mark pop';
    }
    if (slot.k.on !== true) { slot.k.on = true; slot.n.style.display = ''; }
    const sc = Math.round(wildMarkScale(p.distance) * scale * 100) / 100;
    const at = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) scale(${sc}) translate(-50%, calc(-100% - ${WILD_MARK_LIFT}px))`;
    if (slot.k.at !== at) { slot.k.at = at; slot.n.style.transform = at; }
    const al = String(Math.round(wildMarkAlpha(p.distance) * 100) / 100);
    if (slot.k.a !== al) { slot.k.a = al; slot.n.style.opacity = al; }
  }
  for (const slot of free) {
    slot.k.key = null;
    if (slot.k.on !== false) { slot.k.on = false; slot.n.style.display = 'none'; }
  }
}

export function destroyWildMarks() {
  unwatch();
  root?.remove?.();
  root = null; slots = [];
}

export const wildMarksMounted = () => !!root;
