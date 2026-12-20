// @ts-check
import { staffVanish } from '../net/accountClient.js';
import { hudArranging } from './hudLayout.js';
import { pauseFlowShowing } from './pauseDoor.js';
import { loadingHeld } from './loadingScreen.js';
import { t } from './textManager.js';

const TAB_ID = 'bf-staff-tab', WIN_ID = 'bf-staff-dock', PLACE_KEY = 'bunnyfall.staffDock.place';
const ASK_EVERY_MS = 60_000;
const CSS = `
/* The staff tab and its window (ui/staffDock.js). Paint from the theme's tokens; the page inside follows the theme itself. */
#${TAB_ID} { position: fixed; right: 14px; top: calc(38% + 2px); z-index: var(--ui-z-picker, 40); width: 44px; height: 44px; padding: 0;
  border-radius: var(--ui-radius); border: 2px solid var(--ui-accent); cursor: pointer; font-family: var(--ui-font-title); font-size: 13px; letter-spacing: .04em;
  background: var(--ui-btn); color: var(--ui-btn-text); box-shadow: 0 0 0 1px var(--ui-outline), var(--ui-shadow-soft); }
#${TAB_ID}:hover, #${TAB_ID}:focus-visible { background: var(--ui-btn-hi); border-color: var(--ui-accent-hi); outline: none; }
#${TAB_ID}.on { background: var(--ui-btn-primary); color: var(--ui-btn-primary-text); }
#${WIN_ID} { position: fixed; z-index: 65; display: flex; flex-direction: column; min-width: 380px; min-height: 260px;
  background: var(--ui-page); border: var(--ui-frame-width) solid transparent; border-image: var(--ui-frame); box-shadow: var(--ui-shadow);
  resize: both; overflow: hidden; }
#${WIN_ID} .bar { display: flex; align-items: center; gap: 8px; padding: 4px 6px 4px 10px; cursor: move; user-select: none;
  background: var(--ui-rail); color: var(--ui-title); font-family: var(--ui-font-title); font-size: 13px; letter-spacing: var(--ui-title-track);
  text-transform: var(--ui-title-case); border-bottom: 1px solid var(--ui-line); }
#${WIN_ID} .bar span { flex: 1; }
#${WIN_ID} .bar button { font-family: var(--ui-font-title); font-size: var(--ui-fs-xs, 12px); color: var(--ui-btn-text); background: var(--ui-btn); cursor: pointer;
  border: 1px solid var(--ui-line-strong); border-radius: var(--ui-radius); padding: 2px 8px; }
#${WIN_ID} .bar button:hover, #${WIN_ID} .bar button:focus-visible { border-color: var(--ui-accent-hi); background: var(--ui-btn-hi); outline: none; }
#${WIN_ID} iframe { flex: 1; width: 100%; border: 0; background: var(--ui-page); }
#${WIN_ID}.dragging iframe { pointer-events: none; }
`;

const readPlace = () => {
  try {
    const p = JSON.parse(globalThis.localStorage?.getItem(PLACE_KEY) ?? 'null');
    if (p && [p.x, p.y, p.w, p.h].every(Number.isFinite)) return p;
  } catch { }
  return null;
};
const keepPlace = (/** @type {HTMLElement} */ w) => {
  try { globalThis.localStorage?.setItem(PLACE_KEY, JSON.stringify({ x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight })); } catch { }
};

export function staffPageUrl(loc = globalThis.location, embed = true) {
  return `${loc.origin}/staff.html${embed ? '?embed=1' : ''}`;
}

/** @param {{ io: () => any, ready?: () => boolean, win?: any, now?: () => number }} deps */
export function createStaffDock({ io, ready = () => true, win = globalThis.window, now = () => Date.now() }) {
  let staff = /** @type {boolean|null} */ (null);
  let askedAt = -Infinity, asking = false, lastSecret = /** @type {string|null} */ (null);
  let frame = /** @type {HTMLIFrameElement|null} */ (null), box = /** @type {HTMLElement|null} */ (null), tab = /** @type {HTMLElement|null} */ (null);
  let open = false;
  const origin = win?.location?.origin;

  win?.addEventListener?.('message', (/** @type {MessageEvent} */ e) => {
    const m = /** @type {any} */ (e.data);
    if (!frame?.contentWindow || !m || e.origin !== origin) return;
    if (m.dfoStaffDock === 'close' && e.source === frame.contentWindow) { show(false); return; }
    if (typeof m.dfoStaff !== 'string') return;
    // Panel posts are re-posted tagged _fromPanel so the next line does not send them back into the frame.
    if (e.source === frame.contentWindow) { win.postMessage({ ...m, _fromPanel: true }, origin); return; }
    if (e.source === win && !m._fromPanel) frame.contentWindow.postMessage(m, origin);
  });

  function style() {
    if (document.getElementById(`${TAB_ID}-css`)) return;
    const s = document.createElement('style'); s.id = `${TAB_ID}-css`; s.textContent = CSS; document.head.append(s);
  }
  const shield = (/** @type {HTMLElement} */ n) => {
    for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'wheel', 'contextmenu']) n.addEventListener(ty, (e) => { if (!hudArranging()) e.stopPropagation(); });
  };

  function makeWindow() {
    if (box) return;
    style();
    box = document.createElement('div'); box.id = WIN_ID; box.style.display = 'none';
    const p = readPlace();
    const W = win.innerWidth || 1280, H = win.innerHeight || 720;
    const w = Math.min(p?.w ?? 820, W - 20), h = Math.min(p?.h ?? 600, H - 20);
    Object.assign(box.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(0, Math.min(p?.x ?? (W - w) / 2, W - 120))}px`, top: `${Math.max(0, Math.min(p?.y ?? 40, H - 40))}px` });
    const bar = document.createElement('div'); bar.className = 'bar';
    const title = document.createElement('span'); title.textContent = t('staff.dock.title', 'Staff panel');
    const pop = document.createElement('button'); pop.type = 'button'; pop.textContent = t('staff.dock.popOut', 'Own window'); pop.title = t('staff.dock.popOutTip', 'Open the staff page in its own window (Follow and the live map stay with this one)');
    pop.onclick = () => win.open(staffPageUrl(win.location, false), '_blank');
    const close = document.createElement('button'); close.type = 'button'; close.textContent = t('staff.dock.close', 'Close');
    close.onclick = () => show(false);
    bar.append(title, pop, close);
    frame = document.createElement('iframe');
    frame.src = staffPageUrl(win.location);
    frame.title = t('staff.dock.title', 'Staff panel');
    box.append(bar, frame);
    shield(box);
    bar.addEventListener('pointerdown', (e) => {
      if (/** @type {HTMLElement} */ (e.target).tagName === 'BUTTON' || !box) return;
      const b = box, sx = e.clientX - b.offsetLeft, sy = e.clientY - b.offsetTop;
      b.classList.add('dragging');
      const move = (/** @type {PointerEvent} */ ev) => {
        b.style.left = `${Math.max(0, Math.min(ev.clientX - sx, (win.innerWidth || 1280) - 120))}px`;
        b.style.top = `${Math.max(0, Math.min(ev.clientY - sy, (win.innerHeight || 720) - 30))}px`;
      };
      const up = () => { b.classList.remove('dragging'); win.removeEventListener('pointermove', move); win.removeEventListener('pointerup', up); keepPlace(b); };
      win.addEventListener('pointermove', move); win.addEventListener('pointerup', up);
    });
    box.addEventListener('mouseup', () => { if (box && open) keepPlace(box); });
    document.body.append(box);
  }

  function show(/** @type {boolean} */ on) {
    if (!box) return;
    open = on;
    box.style.display = on ? 'flex' : 'none';
    tab?.classList.toggle('on', on);
    if (on) { try { document.exitPointerLock?.(); } catch { } frame?.focus(); }
  }

  function drawTab(/** @type {boolean} */ visible) {
    if (!visible) { if (tab) tab.style.display = 'none'; return; }
    if (!tab) {
      style();
      tab = document.createElement('button');
      tab.id = TAB_ID; tab.setAttribute('type', 'button'); tab.textContent = 'ST';
      tab.title = t('staff.dock.title', 'Staff panel');
      tab.setAttribute('aria-label', t('staff.dock.openAria', 'Open the staff panel'));
      shield(tab);
      tab.addEventListener('click', (e) => { e.preventDefault(); if (hudArranging()) return; e.stopPropagation(); show(!open); });
      document.body.append(tab);
    }
    tab.style.display = '';
  }

  async function ask() {
    const door = io();
    if (!door || asking) return;
    asking = true; askedAt = now();
    try {
      const r = await staffVanish(door);
      if (r?.ok && r.data?.staff) staff = true;
      else if (r?.error === 'staff-only') staff = false;
    } catch { } finally { asking = false; }
  }

  return {
    frame() {
      const door = io();
      const secret = door?.secret ?? null;
      if (secret !== lastSecret) { lastSecret = secret; staff = null; askedAt = -Infinity; }
      if (staff === null && door && now() - askedAt > ASK_EVERY_MS) ask();
      if (staff === true) makeWindow();
      else if (box) { box.remove(); box = null; frame = null; open = false; }
      drawTab(staff === true && (ready() ?? true) && !pauseFlowShowing() && !loadingHeld());
    },
    toggle: () => { if (staff === true) { makeWindow(); show(!open); } return staff === true; },
    isOpen: () => open,
  };
}
