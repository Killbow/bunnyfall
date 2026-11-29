import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { drawPixelGround } from './pixelGround.js';
import { isEnhanced } from './uiSkin.js';
import { pageHas } from '../platform/pageQuery.js';
import { getPref } from './uiPrefs.js';
import { loadingShot, shotCaption, GALLERY_MAX } from './shotGallery.js';
import { t } from './textManager.js';

export const LOADING_ID = 'enhanced-loading';
export const LOADING_PREF = 'loadingScreen';
export const LOADING_MODES = Object.freeze(['shots', 'art', 'off']);
export const LOADING_Z = 19;
export const APPEAR_MS = 280;
export const MIN_SHOWN_MS = 650;
export const LOADING_FADE_MS = 240;
export const HOLD_MAX_MS = 180_000;

export const LOADING_TIPS = Object.freeze([
  `Up to ${GALLERY_MAX} of your screenshots are kept under Screenshots in the menu, and can appear on this screen while the world loads.`,
  'Banks keep your gold, write letters of credit for the road and lend to those in good standing.',
  'Members of the Mages Guild can make spells of their own at the guild’s spellmaker.',
  'Ask anyone in town where a place is, and they may mark it on your map.',
]);

export function loadingMode(search = globalThis.location?.search ?? '') {
  if (pageHas('shot', search) || pageHas('noloading', search)) return 'off';
  if (!isEnhanced(search)) return 'off';
  const v = getPref(LOADING_PREF);
  return LOADING_MODES.includes(v) ? v : 'shots';
}

export const tipAt = (now = Date.now()) => LOADING_TIPS[Math.floor(now / 60_000) % LOADING_TIPS.length];

const holds = new Set();
let node = null;
let shownAt = 0;
let appearTimer = null;
let leaveTimer = null;
let place = '';
let line = '';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/**
 * @param {{ place?: string, line?: string, delay?: number, maxMs?: number, why?: string, boot?: boolean }} [opts]
 * @returns {{ end: () => void, line: (text: string) => void, place: (text: string) => void, readonly open: boolean }}
 */
export function beginLoading({ place: p = '', line: l = '', delay = APPEAR_MS, maxMs = HOLD_MAX_MS, why = 'a load', boot = false } = {}) {
  let open = true;
  let ceiling = null;
  const hold = {
    end() {
      if (!open) return;
      open = false;
      if (ceiling) { clearTimeout(ceiling); ceiling = null; }
      holds.delete(hold);
      if (!holds.size) settle();
    },
    line(text) { if (open) setLoadingLine(text); },
    place(text) { if (open) setLoadingPlace(text); },
    get open() { return open; },
  };
  const bootPlate = boot && !pageHas('shot') && !pageHas('noloading');
  if (typeof document === 'undefined' || (loadingMode() === 'off' && !bootPlate)) { open = false; return hold; }
  if (!holds.size) { place = String(p ?? ''); line = String(l ?? ''); }
  else { if (p) place = String(p); if (l) line = String(l); }
  holds.add(hold);
  if (Number.isFinite(maxMs) && maxMs > 0) {
    ceiling = setTimeout(() => { console.warn(`[loading] ${why} held the loading screen past ${maxMs} ms - letting it go`); hold.end(); }, maxMs);
  }
  if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
  if (node) { node._keepHidden = false; paint(); paintAside(); }
  else if (!appearTimer) {
    if (delay > 0) appearTimer = setTimeout(() => { appearTimer = null; if (holds.size && !node) build(); }, delay);
    else build(boot);
  }
  return hold;
}

const asideFor = new Set();
let revealOnSync = false;
const hiddenNow = () => asideFor.size > 0 || revealOnSync;
/** @param {'film'|'window'} reason @param {boolean} on */
export function setLoadingAside(reason, on) {
  const had = asideFor.has(reason);
  if (on) asideFor.add(reason); else asideFor.delete(reason);
  if (had && !on && !asideFor.size && framed?.open) revealOnSync = true;
  paintAside();
}
export function stepAsideLoading(on) { setLoadingAside('film', on); }
export const loadingAside = () => hiddenNow();
function paintAside() {
  if (node) node.classList.toggle('aside', hiddenNow() || !!node._keepHidden);
  paintHudVeil();
}
function paintHudVeil() {
  globalThis.document?.body?.classList?.toggle('ld-up', !!node && !hiddenNow() && !node._keepHidden);
}

export function setLoadingLine(text) { if (!holds.size) return; line = String(text ?? ''); if (node) paint(); }
export function setLoadingPlace(text) { if (!holds.size) return; place = String(text ?? ''); if (node) paint(); }
export const loadingShown = () => !!node;
export const loadingHeld = () => holds.size > 0;

/**
 * @template T
 * @param {Parameters<typeof beginLoading>[0]} opts
 * @param {(hold: ReturnType<typeof beginLoading>) => T} fn
 * @returns {Promise<Awaited<T>>}
 */
export async function withLoading(opts, fn) {
  const hold = beginLoading(opts);
  try { return await fn(hold); } finally { hold.end(); }
}

let framed = null;
/** @param {boolean} busy @param {{ place?: () => string, line?: () => string, delay?: number }} [ask] */
export function syncLoading(busy, { place: placeOf = () => '', line: lineOf = () => '', delay = APPEAR_MS } = {}) {
  if (revealOnSync) {
    revealOnSync = false;
    if (!busy && node) node._keepHidden = true;
    paintAside();
  }
  if (!busy) {
    if (framed) { const h = framed; framed = null; h.end(); }
    return;
  }
  if (!framed) framed = beginLoading({ place: placeOf(), line: lineOf(), delay, why: 'a world move' });
  else if (framed.open) { framed.place(placeOf()); framed.line(lineOf()); }
}

export function loadingPlaceOf({ dest = null, moving = false, placeAt = () => '', here = () => '' } = {}) {
  if (dest) return placeAt(dest.x, dest.y);
  return moving ? '' : here();
}

export function bootLine(step) {
  const s = String(step ?? '').trim();
  if (!s) return t('loading.boot.loading', 'Loading');
  if (s === 'loading data') return t('loading.boot.data', 'Reading the game data');
  if (s === 'indexing locations') return t('loading.boot.locations', 'Charting the Iliac Bay');
  if (s === 'reading the towns of the homes') return t('loading.boot.towns', 'Reading the towns');
  if (s.startsWith('building player pixel') || s.startsWith('streaming world')) return t('loading.boot.land', 'Raising the land');
  return s[0].toUpperCase() + s.slice(1);
}
export const BOOT_HOLD_MAX_MS = 600_000;

/** @returns {Promise<ReturnType<typeof beginLoading>>} */
export async function raiseBootPlate() {
  const hold = beginLoading({ delay: 0, boot: true, line: t('loading.boot.opening', 'Opening the world'), maxMs: BOOT_HOLD_MAX_MS, why: 'the menu door' });
  if (hold.open) await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 100); });
  return hold;
}

function settle() {
  if (appearTimer) { clearTimeout(appearTimer); appearTimer = null; }
  if (!node) { place = ''; line = ''; return; }
  const wait = Math.max(0, MIN_SHOWN_MS - (Date.now() - shownAt));
  leaveTimer = setTimeout(() => { leaveTimer = null; if (!holds.size) leave(); }, wait);
}

function leave() {
  const gone = node;
  node = null;
  place = ''; line = '';
  paintHudVeil();
  if (!gone) return;
  gone.classList.add('out');
  setTimeout(() => teardown(gone), LOADING_FADE_MS);
}

function teardown(root) {
  root._stop?.();
  root.remove();
}

export function removeLoadingScreen() {
  framed = null;
  revealOnSync = false;
  for (const h of [...holds]) h.end();
  holds.clear();
  if (appearTimer) { clearTimeout(appearTimer); appearTimer = null; }
  if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
  const gone = node;
  node = null;
  place = ''; line = '';
  if (gone) teardown(gone);
  paintHudVeil();
  document?.getElementById?.(LOADING_ID)?.remove();
}
export function _resetLoadingAsideForTests() { asideFor.clear(); revealOnSync = false; }

function paint() {
  if (!node) return;
  const pl = node.querySelector('.ld-place');
  const ln = node.querySelector('.ld-line');
  if (pl && pl.textContent !== place) pl.textContent = place;
  if (ln && ln.textContent !== (line || t('loading.boot.loading', 'Loading'))) ln.textContent = line || t('loading.boot.loading', 'Loading');
  node.classList.toggle('noplace', !place);
}

let groundKept = null;
let groundDraws = 0;
export const loadingGroundDraws = () => groundDraws;
function groundFor(w, h) {
  const c = el('canvas', 'px-ground ld-ground');
  if (!groundKept || groundKept.w !== w || groundKept.h !== h) {
    const kept = el('canvas');
    drawPixelGround(kept, w, h, 0, { keep: false });
    groundDraws++;
    groundKept = { w, h, canvas: kept };
  }
  c.width = groundKept.canvas.width;
  c.height = groundKept.canvas.height;
  c.getContext('2d')?.drawImage(groundKept.canvas, 0, 0);
  return c;
}

function build(instant = false) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectLoadingStyle();
  document.getElementById(LOADING_ID)?.remove();
  const root = el('div', 'ld');
  root.id = LOADING_ID;
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');
  const still = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) root.classList.add('still');
  if (instant) root.classList.add('instant');
  if (hiddenNow()) root.classList.add('aside');

  const ground = groundFor(globalThis.innerWidth || 1280, globalThis.innerHeight || 720);
  const shot = el('img', 'ld-shot');
  shot.alt = '';
  shot.decoding = 'async';
  let shotUrl = null;
  root.append(ground, shot, el('i', 'px-vignette'), el('i', 'ld-veil'));

  const plate = el('div', 'ld-plate');
  const rule = el('div', 'ld-rule');
  rule.append(el('span', 'px-gem'));
  const bar = el('div', 'ld-bar');
  bar.append(el('i', 'ld-run'));
  plate.append(el('div', 'ld-place'), rule, el('div', 'ld-line'), bar);
  const corner = el('div', 'ld-corner');
  corner.append(el('span', 'ld-tip', tipAt()));
  root.append(plate, corner);

  root._stop = () => {
    if (shotUrl) { URL.revokeObjectURL(shotUrl); shotUrl = null; }
  };
  document.body.append(root);
  node = root;
  shownAt = Date.now();
  paint();
  paintHudVeil();

  if (loadingMode() === 'shots') {
    loadingShot().then((s) => {
      if (node !== root || !s?.blob) return;
      shotUrl = URL.createObjectURL(s.blob);
      shot.onload = () => { if (node === root) root.classList.add('shot'); };
      shot.src = shotUrl;
      const cap = shotCaption(s);
      if (cap) corner.replaceChildren(el('span', 'ld-cap', cap));
    }).catch(() => {});
  }
  return root;
}

const LOADING_STYLE_ID = 'enhanced-loading-style';
function injectLoadingStyle(doc = document) {
  if (doc.getElementById(LOADING_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = LOADING_STYLE_ID;
  s.textContent = LOADING_CSS;
  doc.head.append(s);
}

export const LOADING_CSS = `
.ld { position: fixed; inset: 0; z-index: ${LOADING_Z}; overflow: hidden; background: var(--ink, #0e1013);
  color: #d8cfae; font-family: var(--data); pointer-events: auto; cursor: progress; user-select: none;
  animation: ld-in ${LOADING_FADE_MS}ms steps(4, end) both; }
.ld.instant { animation: none; opacity: 1; }
.ld.aside { visibility: hidden; pointer-events: none; }
body.ld-up .wb-gate-banner, body.ld-up .wb-title-card, body.ld-up .wb-dmg-chart, body.ld-up .sg-hud,
body.ld-up .arena-hud, body.ld-up .rvncard-stack, body.ld-up #plus-pad-prompts { visibility: hidden !important; }
.ld.out { animation: ld-out ${LOADING_FADE_MS}ms steps(4, end) both; pointer-events: none; }
@keyframes ld-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes ld-out { from { opacity: 1 } to { opacity: 0 } }
.ld-shot { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0;
  transition: opacity 600ms ease; transform-origin: 50% 60%; }
.ld.shot .ld-shot { opacity: 1; animation: ld-drift 24s ease-out both; }
@keyframes ld-drift { from { transform: scale(1.0) } to { transform: scale(1.06) } }
.ld-veil { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(to bottom, rgba(5,6,8,0) 45%, rgba(5,6,8,0.55) 72%, rgba(5,6,8,0.88) 100%); }
.ld-plate { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 48px 56px;
  display: flex; flex-direction: column; align-items: flex-start; gap: 0; }
.ld-place { font-size: 44px; line-height: 1.1; letter-spacing: 0.06em; color: #e9e4d9;
  text-shadow: 3px 3px 0 rgba(0,0,0,0.85); max-width: min(900px, 92vw); overflow-wrap: anywhere; }
.ld.noplace .ld-place { display: none; }
.ld-rule { display: flex; align-items: center; gap: 14px; width: min(360px, 70vw); margin: 16px 0 14px; padding-left: 4px; }
.ld-rule::after { content: ''; flex: 1; height: 2px; background: #7d7460; opacity: 0.55; }
.ld-line { font-size: 15px; letter-spacing: 0.24em; text-transform: uppercase; color: #9c937d;
  text-shadow: 2px 2px 0 rgba(0,0,0,0.8); min-height: 1.4em; }
.ld-bar { position: relative; width: min(360px, 70vw); height: 6px; margin-top: 14px; overflow: hidden;
  background: rgba(10,12,17,0.65); box-shadow: 0 0 0 2px #3a352a; }
.ld-run { position: absolute; top: 0; bottom: 0; left: 0; width: 28%; background: var(--brass, #c08a3e);
  box-shadow: inset 0 -2px 0 rgba(93,77,12,0.9); animation: ld-run 1.4s steps(28, end) infinite; }
@keyframes ld-run { from { transform: translateX(-100%) } to { transform: translateX(360%) } }
.ld.still .ld-run { animation: none; width: 100%; opacity: 0.6; }
.ld.still .ld-shot, .ld.still .px-ground { animation: none; }
.ld-corner { position: absolute; right: 32px; bottom: 56px; max-width: min(420px, 40vw); text-align: right;
  font-size: 14px; line-height: 1.5; color: #a89f88; text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.ld-cap { letter-spacing: 0.12em; }
@media (max-width: 720px) {
  .ld-plate { padding: 0 20px 92px; }
  .ld-place { font-size: 30px; }
  .ld-line { font-size: 13px; letter-spacing: 0.18em; }
  .ld-corner { left: 20px; right: 20px; bottom: 24px; max-width: none; text-align: left; font-size: 13px; }
}
`;
