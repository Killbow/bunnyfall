import { ActionTextBox } from './actionText.js';

/**
 * @typedef {object} Presenter
 * @property {(win: object, opts: { push: boolean }) => boolean} [mount]
 * @property {(text: string, delay?: number) => boolean} [hudText]
 * @property {(win: object) => boolean} [holds]
 * @property {() => boolean} [active]
 * @property {number} [priority]
 */

/** @type {Array<Presenter>} */
const presenters = [];

export function registerPresenter(p) {
  if (!p || typeof p !== 'object') return () => {};
  presenters.push(p);
  flushWaiting();
  return () => { const i = presenters.indexOf(p); if (i >= 0) presenters.splice(i, 1); };
}

function order() {
  return presenters
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.active?.() !== false)
    .sort((a, b) => ((b.p.priority ?? 0) - (a.p.priority ?? 0)) || (b.i - a.i))
    .map(({ p }) => p);
}

export function windowHeld(win) {
  let asked = false;
  for (const p of order()) {
    if (typeof p.holds !== 'function') continue;
    asked = true;
    if (p.holds(win)) return true;
  }
  return asked ? false : null;
}

export const notifyPresenters = () => order().map((p) => p.priority ?? 0);

export function _resetNotifyForTests() { presenters.length = 0; waiting.length = 0; }

export function toRows(text) {
  if (Array.isArray(text)) return text.length ? text : [''];
  if (text == null) return [''];
  return String(text).split('\n');
}

/**
 * @param {object} win
 * @param {{ push?: boolean }} [opts]
 */
export function mountWindow(win, { push = true } = {}) {
  if (!win) return false;
  for (const p of order()) {
    if (typeof p.mount !== 'function') continue;
    if (p.mount(win, { push: !!push })) return true;
  }
  return false;
}

/**
 * @typedef {object} MessageBoxHandle
 * @property {(rows: any) => MessageBoxHandle} addNext
 * @property {boolean} done
 * @property {boolean} mounted
 * @property {object|null} window
 */

/**
 * @param {string|any[]} text
 * @param {object} [opts]
 * @param {number[]} [opts.highlightColor]
 * @param {boolean} [opts.previousWindow]
 * @param {boolean} [opts.push]
 * @returns {MessageBoxHandle}
 */
export function messageBox(text, { highlightColor = undefined, previousWindow = true, push = true } = {}) {
  const rows = toRows(text);
  const win = new ActionTextBox(rows, { highlightColor, previousWindow });
  const handle = {
    addNext(next) { win.addNext(toRows(next)); return handle; },
    get done() { return win.done; },
    mounted: true,
    window: win,
  };
  if (mountWindow(win, { push })) return handle;
  hudText(rows.map(rowText).join(' '));
  const inert = { addNext: () => inert, done: true, mounted: false, window: null };
  return inert;
}

function rowText(r) {
  if (typeof r === 'string') return r;
  if (Array.isArray(r?.cells)) return r.cells.map((c) => c?.text ?? '').join('  ');
  return r?.text ?? '';
}

/**
 * @param {string} text
 * @param {number} [delay]
 */
export function hudText(text, delay = undefined) {
  flushWaiting();
  return speak(text, delay);
}
function speak(text, delay) {
  for (const p of order()) {
    if (typeof p.hudText !== 'function') continue;
    if (p.hudText(String(text ?? ''), delay)) return true;
  }
  return false;
}

export const popupMessage = (text) => hudText(text);

const waiting = [];
export function hudTextWhenShown(text, delay = undefined) {
  flushWaiting();
  if (waiting.length || !speak(text, delay)) waiting.push([String(text ?? ''), delay]);
}
function flushWaiting() {
  while (waiting.length) {
    const [text, delay] = waiting[0];
    if (!speak(text, delay)) return;
    waiting.shift();
  }
}
