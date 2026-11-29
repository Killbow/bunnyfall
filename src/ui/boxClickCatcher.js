// @ts-check
import { overlayOpen } from './enhancedOverlays.js';
import { pauseWhileOpen, windowCovered } from './windowStack.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';

export const BOX_CLICK_CATCHER_Z = 29;
export const BOX_CLICK_CATCHER_CLASS = 'box-click-catcher';
const DRAW_WATCH_MS = 400;

/**
 * @typedef {object} ClickableBox
 * @property {boolean} done
 * @property {() => unknown} click
 * @property {boolean} [pauseWhileOpen]
 */

/** @typedef {{ layer: any, watchdog: any }} HeldLayer */

/** @type {WeakMap<ClickableBox, HeldLayer>} */
const layers = new WeakMap();

/** @param {ClickableBox} box */
function boxWantsTheClicks(box) {
  if (box.done) return false;
  if (!pauseWhileOpen(box)) return false;
  if (!overlayOpen()) return false;
  return !windowCovered(box);
}

/** @param {any} doc @param {ClickableBox} box */
function buildLayer(doc, box) {
  const layer = doc.createElement('div');
  layer.className = BOX_CLICK_CATCHER_CLASS;
  layer.style.cssText = `position:fixed;inset:0;z-index:${BOX_CLICK_CATCHER_Z};background:transparent`;
  /** @param {any} e */
  const takeClick = (e) => {
    e.preventDefault?.();
    e.stopPropagation?.();
    box.click();
  };
  layer.addEventListener('click', takeClick);
  layer.addEventListener('auxclick', takeClick);
  layer.addEventListener('contextmenu', (/** @type {any} */ e) => e.preventDefault?.());
  doc.body.append(layer);
  const focused = doc.activeElement;
  if (focused && focused !== doc.body) focused.blur?.();
  return layer;
}

/**
 * @param {ClickableBox} box
 * @param {any} [doc]
 */
export function catchBoxClicks(box, doc = globalThis.document) {
  if (!doc?.createElement || !doc.body || !boxWantsTheClicks(box)) {
    releaseBoxClicks(box);
    return false;
  }
  let held = layers.get(box);
  if (!held) {
    held = { layer: buildLayer(doc, box), watchdog: null };
    layers.set(box, held);
  }
  disarmDraw(held.watchdog);
  held.watchdog = armDrawWatchdog(DRAW_WATCH_MS, () => releaseBoxClicks(box));
  return true;
}

/** @param {ClickableBox} box */
export function releaseBoxClicks(box) {
  const held = layers.get(box);
  if (!held) return;
  layers.delete(box);
  disarmDraw(held.watchdog);
  held.layer.remove?.();
}
