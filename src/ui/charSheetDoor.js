import { isEnhanced } from './uiSkin.js';
import { PIXEL_FAMILIES } from './pixelifyFive.js';
import { eventActions } from './input.js';
import { mountEnhancedChunk, paintChunkNotice } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { revenantStarsOver } from './firmamentOver.js';
import { pauseMenuHooks, pauseMenuAct, openPauseFlow } from './pauseDoor.js';
import { CharSheet, LevelUpScreen, charSheetArtLoaded } from './charsheet.js';
import { charSheetHooks } from './charSheetNav.js';
import { VirtueLevelUpScreen } from './virtueLevelUp.js';
import { levelNotices } from './levelNotice.js';
import { usesVirtueLeveling } from '../characters/oblivionLeveling.js';
import { releaseCapLatch } from '../characters/levelCap.js';
import { spendPoolLowest } from '../characters/chargen.js';
import { noteFirstUse } from './tutorials.js';

export { charSheetArtLoaded };

export function warmLevelUpWindow() {
  if (!isEnhanced() || typeof document === 'undefined') return null;
  return import('./enhancedLevelUp.js').catch(() => null);
}

export function charSheetDoorReady() {
  return isEnhanced() || charSheetArtLoaded();
}

const fanfared = new WeakMap();
export function levelUpScreenFor(entity, virtue = !entity?.oghmaLevelUp && usesVirtueLeveling(entity)) {
  releaseCapLatch(entity);
  if (!entity?.readyToLevelUp) return null;
  const level = `${entity.pendingLevel ?? 'oghma'}:${entity.level ?? 0}`;
  const fanfare = levelNotices.fanfareOwed(entity.pendingLevel ?? null) && fanfared.get(entity) !== level;
  if (fanfare) fanfared.set(entity, level);
  return virtue ? new VirtueLevelUpScreen(entity, { fanfare }) : new LevelUpScreen(entity, undefined, { fanfare });
}

export function createCharSheetWindow(deps = {}) {
  noteFirstUse(deps.entity?.readyToLevelUp ? 'level-up' : 'character-sheet');
  releaseCapLatch(deps.entity);
  if (deps.entity?.readyToLevelUp) {
    const virtue = !deps.entity?.oghmaLevelUp && usesVirtueLeveling(deps.entity);
    const rollout = () => levelUpScreenFor(deps.entity, virtue);
    if (isEnhanced() && typeof document !== 'undefined') return enhancedLevelUpOverlay(rollout(), deps.entity);
    if (virtue) return new VirtueLevelUpScreen(deps.entity);
    if (isEnhanced()) return new LevelUpScreen(deps.entity);
  }
  const hooks = charSheetHooks(deps);
  if (isEnhanced() && typeof document !== 'undefined') {
    return enhancedSheetPageOverlay(hooks, deps.entity, deps.pause ?? null);
  }
  if (typeof document !== 'undefined') hooks.growth = (at) => openPauseFlow(() => {}, { ...(deps.pause?.() ?? {}), at, onResume: () => {}, relock: () => {} });
  return new CharSheet(deps.entity, hooks);
}

export function sheetPageDoors(bag, close) {
  const door = (arm) => (typeof bag?.[arm] === 'function' ? () => { close(); return bag[arm](); } : undefined);
  return { openPack: door('openPack'), openSpellbook: door('openSpellbook'), openChronicle: door('openChronicle'), openArena: door('openArena') };
}

function enhancedSheetPageOverlay(hooks, entity = null, pause = null) {
  let fired = false;
  let view = null;
  let seams = null;
  let unregister = () => {};
  const host = document.createElement('div');
  host.id = 'enhanced-sheetpage';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let landing = 'stats';
  const rvnStars = revenantStarsOver({
    alive: () => !fired,
    below: () => { try { view?.unmount?.(); } catch { } view = null; },
    back: () => remountPage('companions'),
  });
  const close = () => {
    if (fired) return;
    rvnStars.drop();
    try { view?.unmount?.(); } catch { }
    view = null;
    host.remove();
    // Set fired once the DOM is gone: the door must not read done while its DOM is still up.
    fired = true;
    globalThis.removeEventListener?.('keydown', onSheetKey, true);
    unregister();
  };
  const dialClose = () => { if (view?.asksFirst?.()) { unregister = registerOverlay(dialClose); return; } close(); };
  // Register after close and dialClose exist; the const arrows are not hoisted, only onSheetKey is.
  unregister = registerOverlay(dialClose);
  function onSheetKey(e) {
    if (e.metaKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const acts = eventActions(e);
    const pack = acts.includes('Inventory') ? sheetPageDoors(pause?.(), close).openPack : undefined;
    if (!acts.includes('CharacterSheet') && !pack) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const toPack = !acts.includes('CharacterSheet');
    if (view?.asksFirst?.() || rvnStars.asks()) return;
    if (toPack) pack();
    else close();
  }
  function pageOpts() {
    const bag = pause?.() ?? {};
    const menuHooks = pauseMenuHooks({
      ...bag,
      ...sheetPageDoors(bag, close),
      ascendScreen: entity ? () => levelUpScreenFor(entity) : undefined,
      openRevenantStars: rvnStars.hook,
    }, () => seams);
    return {
      mode: 'pause',
      at: 'stats',
      onAction: pauseMenuAct(menuHooks, close),
      hooks: menuHooks,
      ...(landing === 'stats' ? {} : { at: landing }),
    };
  }

  function remountPage(at = 'stats') {
    landing = at;
    mountEnhancedChunk({
      load: () => import('./enhancedMenu.js'),
      alive: () => !fired, host, onDismiss: close, label: 'charsheet',
      mount: (mod) => { seams = mod; view = mod.mountEnhancedMenu(host, pageOpts()); },
    });
  }

  globalThis.addEventListener?.('keydown', onSheetKey, true);
  mountEnhancedChunk({
    load: () => import('./enhancedMenu.js'),
    alive: () => !fired, host, onDismiss: close, label: 'charsheet',
    mount: (mod) => { seams = mod; view = mod.mountEnhancedMenu(host, pageOpts()); },
  });
  return {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    close,
    dispose: close,
    destroy: close,
  };
}

export const RISEN_WAIT_TEXT = 'You have risen.';
export const OGHMA_WAIT_TEXT = 'The Oghma Infinium.';
export const LEVELUP_WAIT_MS = 120;

export function paintLevelUpWait(host, { oghma = false } = {}) {
  if (!host?.ownerDocument) return null;
  const doc = host.ownerDocument;
  const el = doc.createElement('div');
  el.id = 'levelup-wait';
  el.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;'
    + `background:#0a0c11;color:#d8cfae;font:500 20px/1.6 ${PIXEL_FAMILIES},system-ui,sans-serif;letter-spacing:0.18em;`
    + 'text-transform:uppercase;text-align:center;padding:24px';
  el.textContent = oghma ? OGHMA_WAIT_TEXT : RISEN_WAIT_TEXT;
  host.append(el);
  return el;
}

function enhancedLevelUpOverlay(screen, entity) {
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'enhanced-levelup';
  host.style.cssText = 'position:fixed;inset:0;z-index:14;background:transparent;overflow:hidden';
  document.body.append(host);
  let wait = null;
  let waitTimer = setTimeout(() => { wait = paintLevelUpWait(host, { oghma: !!screen?.oghma }); }, LEVELUP_WAIT_MS);
  const stopWaiting = () => {
    if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
    try { wait?.remove(); } catch { }
    wait = null;
  };
  const close = () => {
    if (fired) return;
    stopWaiting();
    try { view?.destroy?.(); } catch { }
    view = null;
    host.remove();
    // Set fired last: the door must not read done while its DOM is still up.
    fired = true;
  };
  mountEnhancedChunk({
    load: () => import('./enhancedLevelUp.js'),
    alive: () => !fired, host, onDismiss: close, label: 'levelup',
    mount: ({ mountEnhancedLevelUp }) => {
      stopWaiting();
      view = mountEnhancedLevelUp(host, { screen, entity, onExit: close });
    },
    notice: (h, o) => { stopWaiting(); return paintChunkNotice(h, o); },
  });
  return {
    isEnhancedLevelUp: true,
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    spendRemainingHeadless() {
      if (screen?.isVirtueLevelUp) { screen.spendRemainingHeadless(); close(); return true; }
      if (screen?.working) {
        spendPoolLowest(screen.working, Object.keys(screen.working), screen.pool ?? 0);
        screen.pool = 0;
        screen.input('confirm');
      }
      close();
      return true;
    },
    close,
    dispose: close,
    destroy: close,
  };
}

