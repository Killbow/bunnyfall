import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { growthPageAt } from './growth/growthPages.js';
import { revenantStarsOver } from './firmamentOver.js';
import { levelUpScreenFor } from './charSheetDoor.js';
import { playerEntity } from '../characters/playerEntity.js';
import { profPagesShown, PROF_PAGE_SECTIONS, professionsKeyAt } from './profPages.js';
import { FAMILY_PAGE_SECTIONS, familyTabShown, familyProvider, noFamilyLine } from './familyPages.js';
import { hudText } from './notify.js';
import { t } from './textManager.js';
import { isTextEntryTarget } from './input.js';
import {
  openClassicPauseFlow as openClassicPauseWindow,
  pauseArtLoaded,
  preloadPauseFlowArt,
} from './pauseWindow.js';

export { preloadPauseFlowArt, pauseArtLoaded };

export function pauseDoorReady() {
  return isEnhanced() || pauseArtLoaded();
}

/**
 * @param {{ at?: string|null, setPlayerPos?: ((p: any) => void)|null }|null|undefined} opts
 * @returns {{ at: string|null, setPlayerPos: ((p: any) => void)|null }}
 */
export function pauseOpts(opts) {
  // Not a default parameter: callers pass null, which a default does not catch.
  const o = opts ?? {};
  return { at: o.at ?? null, setPlayerPos: o.setPlayerPos ?? null };
}

export function pauseMenuHooks(base, seamsOf) {
  return {
    ...base,
    quickSave: () => { const n = seamsOf()?.takePickedSaveName?.() ?? null; return n && typeof base.saveAs === 'function' ? base.saveAs(n) : base.quickSave?.(); },
    quickLoad: () => { const k = seamsOf()?.takePickedSaveKey?.() ?? null; return k != null && typeof base.loadKey === 'function' ? base.loadKey(k) : base.quickLoad?.(); },
  };
}

export function pauseMenuAct(hooks, close) {
  return (action) => {
    close();
    if (action === 'handoff') return;
    if (action === 'resume' && typeof hooks.onResume === 'function') { hooks.onResume(); return; }
    if (action !== 'exit') hooks.relock?.();
    if (action === 'save') hooks.quickSave?.();
    else if (action === 'load') hooks.quickLoad?.();
    else if (action === 'exit') hooks.exitToMenu?.();
  };
}

export const PROF_PAGES_CLOSED_LINE = 'Professions are online only. Your Professions, Crafting, and Stores pages are available while playing online.';
export const profPagesClosedLine = () => t('pause.profPagesClosed', PROF_PAGES_CLOSED_LINE);
export const profPageAt = (at) => PROF_PAGE_SECTIONS.some(([id]) => id === at);
export const familyPageAt = (at) => at === 'family' || FAMILY_PAGE_SECTIONS.some(([id]) => id === at);

let _pauseShown = null;
export const pauseFlowShowing = () => !!_pauseShown && !_pauseShown.done;
const shown = (win) => { if (win) _pauseShown = win; return win; };
const openClassicPauseFlow = (show, hooks) => shown(openClassicPauseWindow(show, hooks));

export function openPauseFlow(show, hooks = {}) {
  return shown(openPauseFlowNow(show, hooks));
}

function openPauseFlowNow(show, hooks) {
  if (profPageAt(hooks.at)) {
    if (!profPagesShown()) { hudText(profPagesClosedLine()); return null; }
    if (typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks.at === 'professions' ? { ...hooks, at: professionsKeyAt() } : hooks);
  }
  if (familyPageAt(hooks.at)) {
    if (!familyTabShown()) { hudText(noFamilyLine(familyProvider())); return null; }
    if (typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks);
  }
  if ((hooks.at === 'mailbox' || hooks.at === 'report' || hooks.at === 'season') && typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks);
  if (growthPageAt(hooks.at) && typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks);
  if ((hooks.at === 'quests' || hooks.at === 'roleplay') && typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks);
  if (isEnhanced() && typeof document !== 'undefined') return enhancedPauseOverlay(show, hooks);
  return classicPauseWithSettings(show, hooks);
}

function classicPauseWithSettings(show, hooks) {
  const again = () => classicPauseWithSettings(show, hooks);
  const openSettings = typeof document !== 'undefined'
    ? () => shown(enhancedPauseOverlay(show, { ...hooks, at: 'settings', onResume: again }))
    : null;
  return openClassicPauseFlow(show, { ...hooks, openSettings });
}

function enhancedPauseOverlay(show, base) {
  let fired = false;
  let view = null;
  let seams = null;
  const hooks = {
    ...pauseMenuHooks(base, () => seams),
    ascendScreen: () => (playerEntity ? levelUpScreenFor(playerEntity) : null),
    get openRevenantStars() { return rvnStars.hook; },
  };
  const rvnStars = revenantStarsOver({
    alive: () => !fired,
    below: () => { try { view?.unmount(); } catch { } view = null; },
    back: () => { if (!fired && seams) view = seams.mountEnhancedMenu(host, { mode: 'pause', hooks, onAction: act, at: 'companions' }); },
  });
  const host = document.createElement('div');
  host.id = 'enhanced-pause';
  host.setAttribute?.('data-dom-focus', '');
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  host.addEventListener?.('keydown', (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && !isTextEntryTarget(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  const tabIn = (/** @type {KeyboardEvent} */ e) => {
    if (fired) { document.removeEventListener?.('keydown', tabIn, true); return; }
    if (e.key !== 'Tab' || host.contains?.(/** @type {any} */ (document.activeElement))) return;
    const all = [...(host.querySelectorAll?.('button:not([disabled]), [href], select, input, [tabindex]:not([tabindex="-1"])') ?? [])].filter((n) => !n.closest?.('[inert]'));
    const to = e.shiftKey ? all.at(-1) : all[0];
    if (!to) return;
    e.preventDefault();
    /** @type {any} */ (to).focus?.({ preventScroll: true });
  };
  document.addEventListener?.('keydown', tabIn, true);
  const focusIn = () => {
    const to = host.querySelector?.('.px-tabs button.on') ?? host.querySelector?.('button:not([disabled])');
    /** @type {any} */ (to)?.focus?.({ preventScroll: true });
  };

  const close = () => {
    if (fired) return;
    rvnStars.drop();
    document.removeEventListener?.('keydown', tabIn, true);
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
  };

  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    tick() { },
    draw() { },
    dispose() { close(); },
  };

  const act = pauseMenuAct(hooks, close);

  show(overlay);

  mountEnhancedChunk({
    load: () => import('./enhancedMenu.js'),
    mount: (mod) => {
      const { mountEnhancedMenu } = mod;
      seams = mod;
      view = mountEnhancedMenu(host, { mode: 'pause', hooks, onAction: act, at: hooks.at ?? null });
      focusIn();
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'pause',
  });

  return overlay;
}
