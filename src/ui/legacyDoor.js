// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { noteFirstUse } from './tutorials.js';

/** @type {any} */ let _open = null;

export function walkButtons(root, code, e = null) {
  const btns = [...(root?.querySelectorAll?.('button') ?? [])].filter((b) => !b.disabled);
  if (!btns.length) return false;
  const doc = root.ownerDocument ?? globalThis.document;
  const at = btns.indexOf(doc?.activeElement);
  const step = (d) => { const i = at < 0 ? (d > 0 ? 0 : btns.length - 1) : (at + d + btns.length) % btns.length; btns[i].focus?.(); return true; };
  if (code === 'ArrowDown' || code === 'ArrowRight' || (code === 'Tab' && !e?.shiftKey)) return step(1);
  if (code === 'ArrowUp' || code === 'ArrowLeft' || (code === 'Tab' && e?.shiftKey)) return step(-1);
  if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { if (!e?.repeat) (btns[at] ?? btns[0]).click?.(); return true; }
  return false;
}
export const successionOpen = () => !!_open && !_open.done;

/**
 * @param {any} deps
 * @returns {any}
 */
export function createSuccessionOverlay(deps) {
  noteFirstUse('legacy');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'legacy-succession-host';
  host.setAttribute?.('data-no-back', '');
  host.style.cssText = 'position:fixed;inset:0;z-index:14;background:transparent;overflow:hidden';
  document.body.append(host);
  const close = () => {
    if (fired) return;
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    if (_open === overlay) _open = null;
    deps.onClose?.();
  };
  const overlay = {
    isChoiceWindow: true,
    holdsTop: true,
    get done() { return fired; },
    input(code, e = null) { walkButtons(host, code, e); },
    click() {},
    wheel() {},
    hover() {},
    tick() {},
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  _open = overlay;
  mountEnhancedChunk({
    load: () => import('./legacySuccession.js'),
    mount: (m) => {
      view = m.mountSuccession(host, {
        ...deps,
        choose: (key) => deps.choose(key),
        end: deps.end ? { ...deps.end, act: () => { deps.end.act(); } } : null,
      });
    },
    alive: () => !fired, host, onDismiss: () => close(), label: 'legacy-succession',
  });
  return overlay;
}

/**
 * @param {{ title:string, lines:string[], who:any, name:string, sub:string, act:string, why:string|null, faces?:any, play:() => {ok:boolean, why?:string}, talk:() => void }} deps
 * @returns {any}
 */
export function createKinOverlay(deps) {
  if (typeof document === 'undefined') return null;
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'legacy-kin-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:14;background:transparent;overflow:hidden';
  document.body.append(host);
  const close = () => {
    if (fired) return;
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
  };
  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input(code, e = null) {
      if (code === 'Escape') { close(); return; }
      walkButtons(host, code, e);
    },
    click() {},
    wheel() {},
    hover() {},
    tick() {},
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  mountEnhancedChunk({
    load: () => import('./legacySuccession.js'),
    mount: (m) => {
      view = m.mountSuccession(host, {
        title: deps.title, lines: deps.lines, faces: deps.faces,
        choices: [{ key: 'play', who: deps.who, name: deps.name, sub: deps.sub, act: deps.act, why: deps.why, confirm: `Yes - ${deps.act.charAt(0).toLowerCase()}${deps.act.slice(1)}` }],
        lit: 'lgs-act-talk',
        choose: () => { const r = deps.play(); if (r?.ok) close(); return r; },
        acts: [{ key: 'talk', label: 'Talk', act: () => { close(); deps.talk(); } }, { key: 'bye', label: 'Goodbye', act: () => close() }],
      });
    },
    alive: () => !fired, host, onDismiss: () => close(), label: 'legacy-kin',
  });
  return overlay;
}
