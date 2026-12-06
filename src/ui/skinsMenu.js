// @ts-check
import { storedSession, serviceBase } from '../net/accountClient.js';
import { mountSkinsPanel } from './skinsPanel.js';
import { selfSiteUrl } from '../net/selfHost.js';
import { t } from './textManager.js';

const STYLE_ID = 'bf-skin-mark-style';
// Build only: the pieces wear the kit's role classes (ui-window, ui-btn), so the theme paints them.
const CSS = `
.bf-skinmark { position: absolute; top: 72px; left: 18px; z-index: 5; }
.bf-skinwin { position: fixed; inset: 0; z-index: var(--ui-z-modal); display: flex; align-items: center; justify-content: center;
  padding: 16px; box-sizing: border-box; background: var(--ui-overlay); }
.bf-skinwin > .ui-window { width: min(560px, 100%); }
.bf-skinwin .ui-foot { justify-content: space-between; }
@media (max-width: 700px) { .bf-skinmark { top: 64px; left: 10px; } }
`;

/** Adds the skins windows' styles once; the in-game Looks window calls it too, since the menu may never have run. */
export function skinWindowStyle(/** @type {Document} */ doc = globalThis.document) {
  if (!doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
}

/**
 * The frame both skin windows share: a kit window in a dimmed page, with a way to the skins page and a Close.
 * @param {Document} doc @param {string} title
 */
export function skinWindowFrame(doc, title) {
  const mk = (/** @type {string} */ tag, /** @type {string} */ cls, text = '') => { const e = doc.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
  const win = mk('div', 'bf-skinwin');
  const card = mk('section', 'ui-window');
  const head = mk('header', 'ui-head');
  const body = mk('div', 'ui-body');
  const foot = mk('footer', 'ui-foot');
  const up = /** @type {HTMLAnchorElement} */ (mk('a', 'ui-btn', t('skins.menu.manage', 'Upload or manage skins')));
  up.href = selfSiteUrl('skins.html'); up.target = '_blank'; up.rel = 'noopener';
  const close = /** @type {HTMLButtonElement} */ (mk('button', 'ui-btn ui-btn--primary', t('skins.menu.close', 'Close')));
  close.type = 'button';
  head.append(mk('h2', 'ui-title', title));
  foot.append(up, close);
  card.append(head, body, foot);
  win.append(card);
  return { win, body, close };
}

/**
 * @param {{ storage: any, doc?: Document }} deps
 */
export function skinMark({ storage, doc = globalThis.document }) {
  skinWindowStyle(doc);
  const box = doc.createElement('div');
  box.className = 'bf-skinmark';
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'ui-btn';
  btn.textContent = t('skins.menu.paperdoll', 'Paperdoll');
  btn.title = t('skins.menu.tip', 'Choose the custom paperdoll you wear online');
  box.append(btn);
  const io = () => { const s = storedSession(storage); return s ? { fetch: (/** @type {any[]} */ ...a) => globalThis.fetch(.../** @type {[any, any]} */ (a)), base: serviceBase(storage), secret: s.secret } : null; };
  btn.addEventListener('click', () => {
    const { win, body, close } = skinWindowFrame(doc, t('skins.menu.title', 'Paperdoll online'));
    const shut = () => win.remove();
    close.onclick = shut;
    win.addEventListener('click', (e) => { if (e.target === win) shut(); });
    doc.body.append(win);
    mountSkinsPanel(body, { io, manage: false, doc });
  });
  return box;
}
