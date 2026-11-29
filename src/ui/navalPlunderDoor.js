// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';

/** @typedef {{ id: string, label: string, load: () => Promise<any>, mount: (mod: any, host: HTMLElement, deps: any) => any, open: any }} NavalWindowSlot */
/** @type {NavalWindowSlot} */
const PLUNDER = {
  id: 'naval-plunder-host', label: 'naval-plunder', open: null,
  load: () => import('./navalPlunderWindow.js'),
  mount: ({ mountNavalPlunderWindow }, host, deps) => mountNavalPlunderWindow(host, deps),
};
/** @type {NavalWindowSlot} */
const YARD = {
  id: 'naval-yard-host', label: 'naval-yard', open: null,
  load: () => import('./navalYardWindow.js'),
  mount: ({ mountNavalYardWindow }, host, deps) => mountNavalYardWindow(host, deps),
};
/** @type {NavalWindowSlot} */
const ETHER_CHART = {
  id: 'ether-chart-host', label: 'ether-chart', open: null,
  load: () => import('./etherChartWindow.js'),
  mount: ({ mountEtherChartWindow }, host, deps) => mountEtherChartWindow(host, deps),
};
/** @type {NavalWindowSlot} */
const SHIPYARD = {
  id: 'shipyard-host', label: 'shipyard', open: null,
  load: () => import('./shipyardWindow.js'),
  mount: ({ mountShipyardWindow }, host, deps) => mountShipyardWindow(host, deps),
};
/** @type {NavalWindowSlot} */
const CAPTAIN_STARS = {
  id: 'captain-stars-host', label: 'captain-stars', open: null,
  load: () => import('./captainTreeWindow.js'),
  mount: ({ mountCaptainTreeWindow }, host, deps) => mountCaptainTreeWindow(host, deps),
};
/** @type {NavalWindowSlot} */
const DECK_PLAN = {
  id: 'deck-plan-host', label: 'deck-plan', open: null,
  load: () => import('./deckPlanWindow.js'),
  mount: ({ mountDeckPlanWindow }, host, deps) => mountDeckPlanWindow(host, deps),
};
/** @param {NavalWindowSlot} slot */
const isOpen = (slot) => !!slot.open && !slot.open.done;
/** @param {NavalWindowSlot} slot */
function shut(slot) {
  const was = isOpen(slot);
  slot.open?.dispose();
  return was;
}

/**
 * @param {() => any} viewOf
 * @param {() => boolean} firedOf
 * @param {(why: string) => void} close
 * @param {(closer: () => void) => void} again
 */
export function dialCloser(viewOf, firedOf, close, again) {
  return function closer() {
    const view = viewOf();
    if (typeof view?.tryClose !== 'function') { close('close'); return; }
    if (view.tryClose() === false && !firedOf()) again(closer);
  };
}

function openNavalWindow(slot, deps) {
  if (slot !== ETHER_CHART && slot !== CAPTAIN_STARS && slot !== DECK_PLAN) noteFirstUse(slot === PLUNDER ? 'naval-combat' : 'shipyard');
  if (typeof document === 'undefined') return null;
  slot.open?.dispose();
  let fired = false;
  let view = null;
  let why = 'close';
  const host = document.createElement('div');
  host.id = slot.id;
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  /** @param {string} [reason] */
  const close = (reason) => {
    if (fired) return;
    if (typeof reason === 'string') why = reason;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    if (slot.open === overlay) slot.open = null;
    deps.onClose?.(why);
  };
  unregister = registerOverlay(dialCloser(() => view, () => fired, close, (closer) => { unregister = registerOverlay(closer); }));
  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  slot.open = overlay;
  mountEnhancedChunk({
    load: slot.load,
    mount: (mod) => { view = slot.mount(mod, host, { ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close('close'); }, label: slot.label,
  });
  return overlay;
}

export const navalPlunderOpen = () => isOpen(PLUNDER);
export const closeNavalPlunder = () => shut(PLUNDER);
/**
 * @param {any} deps
 * @returns {any}
 */
export const createNavalPlunderOverlay = (deps) => openNavalWindow(PLUNDER, deps);

export const navalYardOpen = () => isOpen(YARD);
export const closeNavalYard = () => shut(YARD);
export const createNavalYardOverlay = (deps) => openNavalWindow(YARD, deps);
export const repaintNavalYard = () => { YARD.open?.repaint?.(); };

export const etherChartOpen = () => isOpen(ETHER_CHART);
export const closeEtherChart = () => shut(ETHER_CHART);
export const createEtherChartOverlay = (deps) => openNavalWindow(ETHER_CHART, deps);

export const shipyardOpen = () => isOpen(SHIPYARD);
export const closeShipyard = () => shut(SHIPYARD);
export const createShipyardOverlay = (deps) => openNavalWindow(SHIPYARD, deps);

export const captainStarsOpen = () => isOpen(CAPTAIN_STARS);
export const closeCaptainStars = () => shut(CAPTAIN_STARS);
export const createCaptainStarsOverlay = (deps) => openNavalWindow(CAPTAIN_STARS, deps);

export const deckPlanOpen = () => isOpen(DECK_PLAN);
export const closeDeckPlan = () => shut(DECK_PLAN);
export const createDeckPlanOverlay = (deps) => openNavalWindow(DECK_PLAN, deps);
