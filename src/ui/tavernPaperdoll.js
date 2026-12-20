// @ts-check
import { storedSession, serviceBase, skinsMine, skinsGet, skinsWear, accountRefusalText } from '../net/accountClient.js';
import { t } from './textManager.js';
import { selfSiteUrl } from '../net/selfHost.js';
import { TAVERN_ART } from './tavernFrontDoor.js';
import { APP_ROOT } from '../platform/appRoot.js';

const STYLE_ID = 'bf-tavern-doll-style';
// Build only: the panel, the arrows and the presses wear the kit's role classes, so the theme paints them.
const CSS = `
.td-doll-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; border-bottom: 2px solid var(--ui-line-soft); padding-bottom: 8px; }
.td-doll-head h2 { margin: 0; font-family: var(--ui-font-title); font-weight: 400; font-size: 40px; line-height: 1; color: var(--ui-title); }
.td-doll-head span { font-size: var(--ui-fs-sm, 14px); letter-spacing: .12em; text-transform: uppercase; color: var(--ui-text-dim); }
.td-doll-stage { display: flex; align-items: center; gap: 8px; }
.td-home .td-arrow { width: 44px; height: 44px; flex: none; padding: 0; font-size: 22px; }
.td-well { flex: 1; height: 350px; display: flex; align-items: flex-end; justify-content: center; padding: 0 0 18px; overflow: hidden; }
.td-well img { max-height: 300px; max-width: 100%; width: auto; height: auto; image-rendering: pixelated; }
.td-well .td-usual { align-self: center; padding: 0 16px; text-align: center; color: var(--ui-text-dim); font-size: var(--ui-fs-md, 16px); }
.td-doll-name { text-align: center; display: flex; flex-direction: column; }
.td-doll-name b { font-family: var(--ui-font-title); font-weight: 400; font-size: 36px; line-height: 1.1; color: var(--ui-text); }
.td-doll-name span { font-size: var(--ui-fs-sm, 14px); letter-spacing: .06em; color: var(--ui-text-dim); }
.td-doll-msg { min-height: 20px; margin: 0; text-align: center; font-size: var(--ui-fs-sm, 14px); color: var(--ui-text-dim); }
.td-doll-msg.bad { color: var(--ui-danger); }
.td-doll-acts { display: flex; gap: 14px; margin-top: auto; }
.td-home .td-doll-acts .td-parch { flex: 1; align-items: center; justify-content: center; padding: 8px 14px; font-size: var(--ui-fs-sm, 14px); letter-spacing: .12em; text-transform: uppercase; min-height: 44px; }
`;

/**
 * @param {{ storage: any, doc?: Document, fetch?: typeof globalThis.fetch }} deps
 * @returns {HTMLElement | null}
 */
export function tavernPaperdoll({ storage, doc = globalThis.document, fetch = (...a) => globalThis.fetch(.../** @type {[any, any]} */ (a)) }) {
  const session = storedSession(storage);
  if (!session) return null;
  if (!doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
  const io = () => ({ fetch, base: serviceBase(storage), secret: session.secret });
  const el = (/** @type {string} */ tag, /** @type {string} */ cls = '', /** @type {string} */ text = '') => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  const root = el('section', 'td-panel td-doll ui-panel');
  root.setAttribute('aria-label', t('menu.tavern.dollAria', 'Your custom paperdoll'));
  const seal = /** @type {HTMLImageElement} */ (el('img', 'td-seal green'));
  seal.src = new URL(`art/${TAVERN_ART.sealGreen}`, APP_ROOT).href; seal.alt = ''; seal.setAttribute('aria-hidden', 'true');
  const head = el('div', 'td-doll-head');
  head.append(el('h2', '', t('menu.tavern.doll', 'Your Paperdoll')));
  const worn = el('span');
  head.append(worn);
  const prev = /** @type {HTMLButtonElement} */ (el('button', 'td-arrow ui-btn', '‹')); prev.type = 'button'; prev.setAttribute('aria-label', t('menu.tavern.dollPrev', 'Previous paperdoll'));
  const next = /** @type {HTMLButtonElement} */ (el('button', 'td-arrow ui-btn', '›')); next.type = 'button'; next.setAttribute('aria-label', t('menu.tavern.dollNext', 'Next paperdoll'));
  const well = el('div', 'td-well ui-well');
  const stage = el('div', 'td-doll-stage'); stage.append(prev, well, next);
  const nameBox = el('div', 'td-doll-name');
  const msg = el('p', 'td-doll-msg');
  msg.setAttribute('role', 'status');
  const wear = /** @type {HTMLButtonElement} */ (el('button', 'td-parch gold ui-btn ui-btn--primary', t('menu.tavern.dollWear', 'Wear this'))); wear.type = 'button';
  const manage = /** @type {HTMLAnchorElement} */ (el('a', 'td-parch ui-btn', t('menu.tavern.dollManage', 'Upload or manage')));
  // The site's own address: from the desktop app a relative link asks dagger://game, which has none.
  manage.href = selfSiteUrl('skins.html');
  const acts = el('div', 'td-doll-acts'); acts.append(wear, manage);
  root.append(seal, head, stage, nameBox, msg, acts);

  /** @type {Array<any>} */
  let list = [null];
  let wornId = /** @type {string | null} */ (null);
  let at = 0;
  /** @type {Map<string, string>} */ const fronts = new Map();

  const say = (/** @type {string} */ text, bad = false) => { msg.textContent = text; msg.className = `td-doll-msg${bad ? ' bad' : ''}`; };

  async function preview(/** @type {any} */ s) {
    if (!s) return null;
    if (fronts.has(s.id)) return fronts.get(s.id) ?? null;
    const r = await skinsGet(io(), s.id).catch(() => null);
    if (!r?.ok) return null;
    const src = `data:image/png;base64,${r.data.front}`;
    fronts.set(s.id, src);
    return src;
  }

  async function draw() {
    const s = list[at];
    const shown = at;
    well.replaceChildren();
    prev.disabled = next.disabled = list.length < 2;
    worn.textContent = (s?.id ?? null) === wornId ? t('menu.tavern.dollWorn', 'Worn online') : '';
    nameBox.replaceChildren(el('b', '', s ? s.name : t('menu.tavern.dollUsual', 'The usual paperdoll')),
      el('span', '', s ? `${Math.round(s.height * 100)}% ${t('menu.tavern.dollHeight', "of a player's height")}` : t('menu.tavern.dollUsualNote', 'Your character as the game draws it')));
    wear.disabled = (s?.id ?? null) === wornId;
    if (!s) { well.append(el('div', 'td-usual', t('menu.tavern.dollUsualNote', 'Your character as the game draws it'))); return; }
    const src = await preview(s);
    // The player moved on while the picture loaded.
    if (shown !== at) return;
    if (!src) { well.append(el('div', 'td-usual', accountRefusalText('server'))); return; }
    const img = /** @type {HTMLImageElement} */ (el('img')); img.src = src; img.alt = s.name;
    well.append(img);
  }

  const step = (/** @type {number} */ d) => { at = (at + d + list.length) % list.length; say(''); draw(); };
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  wear.onclick = async () => {
    const s = list[at];
    wear.disabled = true; say(t('menu.tavern.dollSaving', 'Saving...'));
    const r = await skinsWear(io(), s?.id ?? null).catch(() => null);
    if (!r?.ok) { say(accountRefusalText(r?.error ?? 'server'), true); wear.disabled = false; return; }
    wornId = s?.id ?? null;
    say(wornId ? t('menu.tavern.dollDone', 'Done. Others see it the next time they meet you.') : t('menu.tavern.dollBack', 'Back to the usual paperdoll.'));
    draw();
  };

  skinsMine(io()).then((r) => {
    if (!r?.ok) { say(accountRefusalText(r?.error ?? 'server'), true); draw(); return; }
    const skins = (r.data.skins ?? []).filter((/** @type {any} */ s) => s.status === 'approved');
    list = [null, ...skins];
    wornId = r.data.worn ?? null;
    at = Math.max(0, list.findIndex((s) => (s?.id ?? null) === wornId));
    if (r.data.disabled) say(accountRefusalText('skin-disabled'), true);
    draw();
  }).catch(() => { say(accountRefusalText('server'), true); draw(); });
  draw();
  return root;
}
