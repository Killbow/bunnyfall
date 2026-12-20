// @ts-check
// ROYAL CARAVAN phase B (2026-12-02): the Star Reader's root menu - Read the Stars, Stargazing, Royal upgrades (the
// owner's alone) and Close. The Broker skin of the star menu (starMenuWindow.js), with its overlay plumbing. With no
// document (node tests) the window is headless: the same rows and `choose`, nothing drawn.
import { registerOverlay, closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectBrokerSkinStyle } from './brokerWindow.js';
import { t } from './textManager.js';

/** @typedef {'read' | 'gaze' | 'upgrades' | 'close'} ReaderRow */

/** The menu's rows, pure: a guest in someone else's Royal Caravan gets no upgrades. @param {{ owner: boolean }} o @returns {ReaderRow[]} */
export function readerMenuRows({ owner }) {
  return owner ? ['read', 'gaze', 'upgrades', 'close'] : ['read', 'gaze', 'close'];
}

/** @param {boolean} gazing @returns {Record<ReaderRow, string>} */
const labelsOf = (gazing) => ({
  read: t('royal.menu.read', 'Read the Stars'),
  gaze: gazing ? t('royal.menu.gazeStop', 'Stop stargazing') : t('royal.menu.gaze', 'Stargazing'),
  upgrades: t('royal.menu.upgrades', 'Royal upgrades'),
  close: t('royal.menu.close', 'Close'),
});

const READER_CSS = `
#star-reader-menu .broker-win { border-color: #c5a05a; box-shadow: 0 0 0 1px #291c40, 0 12px 40px rgba(24, 38, 61, 0.7); max-width: 340px; }
#star-reader-menu .broker-title h2 { color: #f0cf7a; }
#star-reader-menu .broker-body { display: block !important; padding: 4px 16px 16px; }
#star-reader-menu .reader-rows { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
body #star-reader-menu .broker-win .reader-row { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; cursor: pointer;
  font-family: 'Cormorant', Georgia, serif; font-weight: 600; font-size: 20px; letter-spacing: 0.03em; color: #fbecc4; padding: 9px 14px;
  background: rgba(41, 28, 64, 0.06); border: 1px solid rgba(197, 160, 90, 0.6); border-radius: 3px; }
body #star-reader-menu .broker-win .reader-row::before { content: '\\2726'; color: #c5a05a; font-size: var(--ui-fs-sm, 14px); }
body #star-reader-menu .broker-win .reader-row:hover, body #star-reader-menu .broker-win .reader-row:focus-visible {
  border-color: #c5a05a; outline: none; background: rgba(163, 217, 239, 0.16); box-shadow: 0 0 10px rgba(197, 160, 90, 0.45); }
body #star-reader-menu .broker-win .reader-row[data-row="close"] { font-weight: 400; opacity: 0.85; }
`;

/**
 * The Star Reader's root menu. Each row closes the menu, then calls its action.
 * @param {{ owner: boolean, gazing: boolean, onRead: () => void, onGaze: () => void, onUpgrades: () => void, onClose?: (() => void) | null }} deps
 */
export function createStarReaderMenu(deps) {
  const rows = readerMenuRows({ owner: !!deps.owner });
  const labels = labelsOf(!!deps.gazing);
  let fired = false;
  /** @type {() => void} */
  let teardown = () => {};
  const close = () => {
    if (fired) return;
    fired = true;
    teardown();
    deps.onClose?.();
  };
  const actions = { read: deps.onRead, gaze: deps.onGaze, upgrades: deps.onUpgrades, close: () => {} };
  /** @param {string} id */
  const choose = (id) => {
    if (fired || !rows.includes(/** @type {ReaderRow} */ (id))) return;
    close();
    actions[/** @type {ReaderRow} */ (id)]?.();
  };

  if (typeof document !== 'undefined') {
    injectEnhancedStyle(); injectEnhancedFonts(); injectBrokerSkinStyle();
    if (!document.getElementById('star-reader-menu-style')) { const st = document.createElement('style'); st.id = 'star-reader-menu-style'; st.textContent = READER_CSS; document.head.append(st); }
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
    document.body.append(host);
    const shell = document.createElement('div');
    shell.className = 'broker-shell';
    shell.id = 'star-reader-menu';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-label', t('royal.reader', 'Star Reader'));
    host.append(shell);
    const win = document.createElement('div');
    win.className = 'broker-win';
    shell.append(win);
    const head = document.createElement('header');
    head.className = 'broker-head';
    const title = document.createElement('div');
    title.className = 'broker-title';
    const h2 = document.createElement('h2');
    h2.textContent = t('royal.reader', 'Star Reader');
    const sub = document.createElement('p');
    sub.className = 'broker-sub';
    sub.textContent = t('royal.menu.sub', 'The brass rings turn; the sky waits.');
    title.append(h2, sub);
    head.append(title);
    win.append(head);
    const body = document.createElement('div');
    body.className = 'broker-body';
    const list = document.createElement('ul');
    list.className = 'reader-rows';
    for (const id of rows) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'reader-row';
      b.setAttribute('type', 'button');
      b.dataset.row = id;
      b.textContent = labels[id];
      b.onclick = (e) => { e.stopPropagation(); choose(id); };
      li.append(b);
      list.append(li);
    }
    body.append(list);
    win.append(body);
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    globalThis.addEventListener('keydown', onKey, { capture: true });
    const offOutside = closeOnOutsideTap(shell, '.broker-win', close);
    const unregister = registerOverlay(close);
    teardown = () => {
      unregister();
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      host.remove();
    };
  }

  return {
    isChoiceWindow: true,
    rows,
    labels,
    choose,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close(); },
    repaint() { },
  };
}
