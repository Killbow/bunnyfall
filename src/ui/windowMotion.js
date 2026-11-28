import { pageHas } from '../platform/pageQuery.js';

export const MOTION_WINDOWS = ['.px-win', '.pack-win', '.loot-win', '.px-about', '.px-profile', '.px-support', '.hmbox', '.inputbox', '.dlg-win'];
export const MOTION_IN_MS = 240;
export const MOTION_OUT_MS = 180;
const SEL = MOTION_WINDOWS.join(', ');

const REACH = 24;

export const MOTION_CSS = `
/* ── WM1: WINDOWS UNFOLD AND FOLD (ui/windowMotion.js) ───────────── */
@keyframes wm-unfold {
  0%   { clip-path: inset(50% -${REACH}px 50% -${REACH}px); filter: brightness(1.9); }
  35%  { filter: brightness(1.25); }
  100% { clip-path: inset(-${REACH}px); filter: brightness(1); }
}
@keyframes wm-fold {
  0%   { clip-path: inset(-${REACH}px); filter: brightness(1); opacity: 1; }
  45%  { filter: brightness(1.3); opacity: 1; }
  100% { clip-path: inset(50% -${REACH}px 50% -${REACH}px); filter: brightness(1.9); opacity: 0.2; }
}
@keyframes wm-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes wm-fade-out { from { opacity: 1; } to { opacity: 0; } }
.wm-host-in { animation: wm-fade-in ${MOTION_IN_MS - 60}ms ease-out both; }
.wm-in { animation: wm-unfold ${MOTION_IN_MS}ms steps(8, end) both; }
.wm-ghost { pointer-events: none !important; z-index: 39 !important; }   /* under the asset picker (dataSource.js ASSET_PICKER_Z, MWFIX 1) */
.wm-ghost.wm-host-out { animation: wm-fade-out ${MOTION_OUT_MS}ms ease-in both; }
.wm-ghost .wm-out, .wm-ghost.wm-out { animation: wm-fold ${MOTION_OUT_MS}ms steps(6, end) both; }
@media (prefers-reduced-motion: reduce) {
  .wm-in, .wm-ghost .wm-out, .wm-ghost.wm-out { animation: none; }
  .wm-host-in { animation-duration: 120ms; }
  .wm-ghost.wm-host-out { animation-duration: 100ms; }
}
`;

export function motionEnabled(win = globalThis) {
  const search = win.location?.search ?? '';
  if (pageHas('nomotion', search)) return false;
  if (pageHas('motion', search)) return true;
  return !win.navigator?.webdriver;
}

const windowsIn = (node) => {
  if (node?.nodeType !== 1) return [];
  const out = node.matches?.(SEL) ? [node] : [];
  return out.concat([...(node.querySelectorAll?.(SEL) ?? [])]);
};
const kindOf = (node) => windowsIn(node)[0]?.className ?? '';

const scrolls = new WeakMap();
let installed = null;
let ghostSerial = 0;
const URL_ATTRS = ['fill', 'stroke', 'clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end', 'style'];

/** @returns {Map<string, string>} */
export function renameGhostIds(els, tag) {
  const renamed = new Map();
  for (const el of els) if (el.id) { renamed.set(el.id, el.id + tag); el.id += tag; }
  if (!renamed.size) return renamed;
  const moved = (v) => v.replace(/url\(#([^)]+)\)/g, (m, id) => (renamed.has(id) ? `url(#${renamed.get(id)})` : m));
  for (const el of els) {
    for (const at of URL_ATTRS) {
      const v = el.getAttribute?.(at);
      if (v && v.includes('url(#')) el.setAttribute(at, moved(v));
    }
    const href = el.getAttribute?.('href');
    if (href?.startsWith('#') && renamed.has(href.slice(1))) el.setAttribute('href', `#${renamed.get(href.slice(1))}`);
  }
  return renamed;
}

function afterimage(host, doc) {
  const clone = host.cloneNode(true);
  const a = [host, ...host.querySelectorAll('*')];
  const b = [clone, ...clone.querySelectorAll('*')];
  const restore = [];
  for (let i = 0; i < a.length && i < b.length; i++) {
    if (a[i].tagName === 'CANVAS' && a[i].width && a[i].height) {
      try { b[i].getContext('2d')?.drawImage(a[i], 0, 0); } catch { }
    }
    const s = scrolls.get(a[i]);
    if (s) restore.push([b[i], s]);
  }
  // The window may reopen at once, so the afterimage's svg ids are renamed to avoid a clash.
  renameGhostIds(b, `-wm-ghost${++ghostSerial}`);
  clone.classList.add('wm-ghost', 'wm-host-out');
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  for (const w of windowsIn(clone)) w.classList.add('wm-out');
  doc.body.append(clone);
  for (const [el, s] of restore) { el.scrollTop = s.top; el.scrollLeft = s.left; }
  const drop = () => { try { clone.remove(); } catch { } };
  setTimeout(drop, MOTION_OUT_MS + 60);
}

function unfold(host) {
  host.classList.add('wm-host-in');
  const wins = windowsIn(host);
  for (const w of wins) w.classList.add('wm-in');
  setTimeout(() => {
    host.classList.remove('wm-host-in');
    for (const w of wins) w.classList.remove('wm-in');
  }, MOTION_IN_MS + 60);
}

export function installWindowMotion(doc = globalThis.document) {
  const Observer = (doc?.defaultView ?? globalThis).MutationObserver;
  if (!doc?.body || installed || typeof Observer !== 'function') return;
  if (!motionEnabled(doc.defaultView ?? globalThis)) return;
  // Scroll offsets are noted as they happen, since a removed node has no layout and reads scrollTop 0.
  doc.addEventListener('scroll', (e) => {
    const t = e.target;
    if (t?.nodeType === 1) scrolls.set(t, { top: t.scrollTop, left: t.scrollLeft });
  }, { capture: true, passive: true });
  installed = new Observer((records) => {
    const added = [], removed = [];
    // Afterimages and the Grimoire dress's roll-up ghosts are not windows.
    const copy = (n) => n.classList?.contains('wm-ghost') || n.dataset?.grimGhost != null;
    for (const r of records) {
      for (const n of r.addedNodes) if (windowsIn(n).length && !copy(n)) added.push(n);
      for (const n of r.removedNodes) if (windowsIn(n).length && !copy(n)) removed.push(n);
    }
    // A swap of like for like in one tick is a re-render, so it plays neither fold nor unfold.
    const addedKinds = new Set(added.map(kindOf));
    const removedKinds = new Set(removed.map(kindOf));
    for (const n of removed) if (!addedKinds.has(kindOf(n)) && !n.isConnected) afterimage(n, doc);
    for (const n of added) if (!removedKinds.has(kindOf(n)) && n.isConnected) unfold(n);
  });
  installed.observe(doc.body, { childList: true });
}
