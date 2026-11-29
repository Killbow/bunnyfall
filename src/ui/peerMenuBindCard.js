import { peerMenuBind, setPeerMenuBind, resetPeerMenuBinds, PEER_MENU_DEFAULTS } from './peerMenuBind.js';
import { buttonText } from './controlsConfig.js';
import { hdGlyphName } from './padGlyphsHD.js';
import { padFamily } from './padGlyphs.js';
import { setPlusBindCapture } from './plusPad.js';
import { t } from './textManager.js';

let armed = null;
let quietUntil = 0;
let listener = null, repaintFn = () => {};

export const peerBindBusy = () => !!armed || Date.now() < quietUntil;

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const nameOf = (kind, code) => (code == null ? 'NONE' : kind === 'pad' ? (hdGlyphName(padFamily() ?? 'xbox', code) ?? code) : buttonText(code, true));

function disarm() {
  armed = null;
  setPlusBindCapture(false);
  if (listener) { document.removeEventListener('keydown', listener, true); listener = null; }
}

function arm(kind) {
  disarm();
  armed = kind;
  if (kind === 'pad') setPlusBindCapture(true);
  listener = (e) => {
    const code = e.code || e.key;
    if (!armed) return;
    const isPad = typeof code === 'string' && code.startsWith('Joystick');
    if (code === 'Escape' && !isPad) { e.preventDefault(); e.stopImmediatePropagation(); disarm(); quietUntil = Date.now() + 250; repaintFn(); return; }
    if ((armed === 'pad') !== isPad) return;
    if (isPad && /^JoystickAxis(1|2|3|4|5)Button[01]$/.test(code)) { e.stopImmediatePropagation(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!['Shift', 'Control', 'Alt', 'Meta'].some((m) => code.startsWith(m))) {
      setPeerMenuBind(armed, { code });
      // A captured pad B still sends its Back a moment later, so the card swallows it instead of backing out.
      quietUntil = Date.now() + 600;
      disarm();
      repaintFn();
    }
  };
  document.addEventListener('keydown', listener, true);
  repaintFn();
}

export function peerMenuBindCard(render = () => {}) {
  repaintFn = render;
  const c = el('div', 'card ctl-group ctl-peermenu');
  c.append(el('h3', null, 'Player menu (online mode only)'));
  c.append(el('p', 'meta', 'Trade, invite to a party or inspect. Aim at a nearby player and use this to open their menu; '
    + 'use it again or look away to close it. Set to Hold, a quick tap still does the key\'s usual job (E still interacts). Saves at once.'));
  for (const [kind, label] of [['key', 'Keyboard'], ['pad', 'Controller']]) {
    const b = peerMenuBind(kind);
    const row = el('div', 'row ctl-row');
    const main = el('div', 'row-main');
    main.append(el('div', 'row-name', label));
    row.append(main);
    const ctl = el('div', 'ctl');
    const key = el('button', `act rowact ctl-key${armed === kind ? ' ctl-arm' : ''}`,
      armed === kind ? (kind === 'pad' ? t('ctl.peermenu.pressPad', 'PRESS A CONTROLLER BUTTON') : t('ctl.peermenu.pressKey', 'PRESS A KEY')) : nameOf(kind, b.code));
    key.type = 'button';
    key.onclick = (e) => { e.stopPropagation(); if (armed === kind) { disarm(); render(); } else arm(kind); };
    const mode = el('button', 'act rowact ctl-holdmode', b.hold ? t('ctl.peermenu.hold', 'Hold') : t('ctl.peermenu.press', 'Press'));
    mode.type = 'button';
    mode.title = t('ctl.peermenu.modeTip', 'Hold: fires after holding the button a moment. Press: fires at once.');
    mode.onclick = (e) => { e.stopPropagation(); setPeerMenuBind(kind, { hold: !b.hold }); render(); };
    const clear = el('button', 'act ctl-clear', '\u2715');
    clear.type = 'button';
    clear.title = `Unbind (${label.toLowerCase()})`;
    clear.disabled = b.code == null;
    clear.onclick = (e) => { e.stopPropagation(); setPeerMenuBind(kind, { code: null }); render(); };
    ctl.append(key, mode, clear);
    row.append(ctl);
    c.append(row);
  }
  const reset = el('button', 'act', `Defaults (hold ${buttonText(PEER_MENU_DEFAULTS.key.code)} / hold ${nameOf('pad', PEER_MENU_DEFAULTS.pad.code)})`);
  reset.type = 'button';
  reset.onclick = (e) => { e.stopPropagation(); disarm(); resetPeerMenuBinds(); render(); };
  c.append(reset);
  return c;
}

export const discardPeerMenuCapture = () => disarm();
