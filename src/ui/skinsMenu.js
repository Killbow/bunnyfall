// @ts-check
import { storedSession, serviceBase } from '../net/accountClient.js';
import { mountSkinsPanel } from './skinsPanel.js';
import { selfSiteUrl } from '../net/selfHost.js';
import { t } from './textManager.js';

const STYLE_ID = 'bf-skin-mark-style';
const CSS = `
.bf-skinmark { position: absolute; top: 72px; left: 18px; z-index: 5; }
.bf-skinmark > button { cursor: pointer; background: rgba(10,12,17,0.55); border: 2px solid var(--ui-edge-mid); color: #d9b45a; font: 13px/1 monospace; padding: 10px 12px; }
.bf-skinmark > button:hover, .bf-skinmark > button:focus-visible { border-color: #d9b45a; outline: none; }
.bf-skinwin { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.6); }
.bf-skinwin > div { width: min(560px, 92vw); max-height: 86vh; overflow: auto; background: #12161c; border: 2px solid var(--ui-edge-mid); padding: 14px 16px; color: var(--ui-text); font: 14px/1.45 system-ui, sans-serif; }
.bf-skinwin h2 { margin: 0 0 8px; font-size: 16px; letter-spacing: .08em; text-transform: uppercase; color: #d9b45a; }
.bf-skinwin .foot { display: flex; justify-content: space-between; gap: 10px; margin-top: 10px; }
.bf-skinwin .foot a, .bf-skinwin .foot button { color: #d9b45a; font: inherit; background: none; border: 2px solid #5a5444; padding: 5px 12px; cursor: pointer; text-decoration: none; }
@media (max-width: 700px) { .bf-skinmark { top: 64px; left: 10px; } }
`;

/** Adds the skins windows' styles once; the in-game Looks window calls it too, since the menu may never have run. */
export function skinWindowStyle(/** @type {Document} */ doc = globalThis.document) {
  if (!doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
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
  btn.textContent = t('skins.menu.paperdoll', 'Paperdoll');
  btn.title = t('skins.menu.tip', 'Choose the custom paperdoll you wear online');
  box.append(btn);
  const io = () => { const s = storedSession(storage); return s ? { fetch: (/** @type {any[]} */ ...a) => globalThis.fetch(.../** @type {[any, any]} */ (a)), base: serviceBase(storage), secret: s.secret } : null; };
  btn.addEventListener('click', () => {
    const win = doc.createElement('div'); win.className = 'bf-skinwin';
    const card = doc.createElement('div');
    const h = doc.createElement('h2'); h.textContent = t('skins.menu.title', 'Paperdoll online');
    const body = doc.createElement('div');
    const foot = doc.createElement('div'); foot.className = 'foot';
    const up = doc.createElement('a'); up.href = selfSiteUrl('skins.html'); up.target = '_blank'; up.rel = 'noopener'; up.textContent = t('skins.menu.manage', 'Upload or manage skins');
    const close = doc.createElement('button'); close.type = 'button'; close.textContent = t('skins.menu.close', 'Close');
    const shut = () => win.remove();
    close.onclick = shut; win.addEventListener('click', (e) => { if (e.target === win) shut(); });
    foot.append(up, close); card.append(h, body, foot); win.append(card); doc.body.append(win);
    mountSkinsPanel(body, { io, manage: false });
  });
  return box;
}
