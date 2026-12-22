import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export const MERCHANT_ICONS = Object.freeze({ Talk: 'talk', Sell: 'treasure', Banking: 'treasure', 'Repair item': 'anvil', Exit: 'back' });

let host = null;
let title = '';
let buttons = [];
let onExit = () => {};
let unregisterOutside = () => {};
let keyHandler = null;

function render() {
  if (!host) return;
  host.innerHTML = '';
  const shell = el('div', 'px-home px-over tavern-shell merchant-shell');
  const win = el('div', 'px-win tavern-win');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'sb-top');
  const who = el('div', 'sb-who');
  who.append(el('h2', null, title));
  head.append(el('span', 'sb-spacer'), who);
  win.append(head);

  const body = el('div', 'px-body');
  const wrap = el('div', 'tavern-menu-acts');
  for (const b of buttons) {
    const btn = el('button', 'act tavern-act', b.label);
    const icon = b.icon ?? MERCHANT_ICONS[b.label];
    if (icon) btn.setAttribute('data-dficon', icon);
    btn.onclick = b.onClick;
    wrap.append(btn);
  }
  body.append(wrap);
  win.append(body);

  shell.append(win);
  host.append(shell);
  unregisterOutside();
  unregisterOutside = closeOnOutsideTap(shell, '.px-win', onExit);
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (overlayAction(e) === 'back') { e.preventDefault(); onExit(); }
}

export function mountEnhancedMerchantPanel(hostEl, { title: t, buttons: btns, onExit: exit }) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  // One panel at a time: a second open closes the first through its own door, or it would stay on screen dead.
  if (host && host !== hostEl) { const prevExit = onExit; try { prevExit(); } catch (e) { console.warn('[merchant] closing the earlier panel threw', e); } }
  const mine = hostEl;
  host = hostEl;
  title = t;
  buttons = btns;
  onExit = exit ?? (() => {});
  render();
  keyHandler = onKey;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  return {
    repaint: render,
    unmount() {
      if (host !== mine) return;
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      keyHandler = null;
      unregisterOutside();
      unregisterOutside = () => {};
      host = null;
      buttons = [];
    },
  };
}
