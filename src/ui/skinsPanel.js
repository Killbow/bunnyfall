// @ts-check
/* global btoa */
import { skinsMine, skinsUpload, skinsDelete, skinsWear, skinsGet, accountRefusalText } from '../net/accountClient.js';
import {
  SKIN_HEIGHT_MIN, SKIN_HEIGHT_MAX, SKIN_HEIGHT_STEP, SKIN_NAME_MAX, SKIN_MAX_PER_ACCOUNT, SKIN_PNG_MAX_BYTES, skinHeight, skinName, skinPngSize,
} from '../net/skinLaw.js';
import { t } from './textManager.js';
import { confirmDialog } from './kit/kit.js';

const STYLE_ID = 'bf-skins-style';
// Build only: cards, buttons and fields wear the kit's role classes, so the theme paints them.
const CSS = `
.bf-sk { display: flex; flex-direction: column; gap: var(--ui-gap); }
.bf-sk .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.bf-sk .row .ui-input { width: auto; flex: 1 1 12em; }
.bf-sk .card { flex-direction: row; align-items: center; gap: 12px; padding: 8px; margin: 6px 0; }
.bf-sk .card.worn { box-shadow: 0 0 0 2px var(--ui-mark); }
.bf-sk .card img { height: 84px; image-rendering: pixelated; background: var(--ui-surface-sunk); }
.bf-sk .meta { flex: 1; min-width: 0; }
.bf-sk input[type=range] { width: 180px; accent-color: var(--ui-accent); }
`;
// The kit's roles by the names this file has always used: a line's tone, and what a tag wears.
const NOTE_KIND = { dim: null, bad: 'danger', ok: 'ok' };
const TAG_ROLE = { button: 'ui-btn', h3: 'ui-heading' };
const CLS_ROLE = { card: 'card ui-panel', 'card worn': 'card worn ui-panel' };
/** @param {HTMLElement} e @param {string} cls */
function dress(e, cls) {
  if (Object.hasOwn(NOTE_KIND, cls)) {
    e.className = 'ui-note';
    const k = NOTE_KIND[/** @type {keyof typeof NOTE_KIND} */ (cls)];
    if (k) e.dataset.kind = k; else delete e.dataset.kind;
  } else e.className = [/** @type {any} */ (CLS_ROLE)[cls] ?? cls, /** @type {any} */ (TAG_ROLE)[e.tagName.toLowerCase()]].filter(Boolean).join(' ');
  return e;
}
const ensureStyle = (/** @type {Document} */ doc) => { if (doc.getElementById(STYLE_ID)) return; const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); };
const el = (/** @type {string} */ tag, /** @type {string} */ text = '', /** @type {string} */ cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; return dress(e, cls); };
const words = (/** @type {any} */ r) => accountRefusalText(r?.error ?? 'server');
const STATUS_TEXT = { pending: 'Waiting for staff', approved: 'Approved', rejected: 'Not approved' };

const fileBytes = async (/** @type {File} */ f) => new Uint8Array(await f.arrayBuffer());
const toB64 = (/** @type {Uint8Array} */ b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

/**
 * @param {HTMLElement} box
 * @param {{ io: () => any, manage?: boolean, onWorn?: (id: string|null) => void, doc?: Document }} deps
 */
export function mountSkinsPanel(box, { io, manage = false, onWorn = () => {}, doc = document }) {
  ensureStyle(doc);
  box.classList.add('bf-sk');
  const msg = el('div', '', 'dim');
  const list = el('div');
  const form = manage ? el('div') : null;
  box.replaceChildren(...(form ? [form, msg, list] : [msg, list]));
  /** @type {any} */ let state = { skins: [], worn: null };
  const door = () => io();

  async function preview(/** @type {any} */ s, /** @type {HTMLImageElement} */ img) {
    const r = await skinsGet(door(), s.id).catch(() => null);
    if (r?.ok) img.src = `data:image/png;base64,${r.data.front}`;
  }

  function draw() {
    list.replaceChildren();
    const rows = manage ? state.skins : state.skins.filter((/** @type {any} */ s) => s.status === 'approved');
    if (!manage) {
      const none = el('div', '', `card${state.worn == null ? ' worn' : ''}`);
      const m = el('div', '', 'meta'); m.append(el('b', t('skins.panel.usual', 'The usual paperdoll')), el('div', t('skins.panel.usualNote', 'Your character as the game draws it.'), 'dim'));
      const b = /** @type {HTMLButtonElement} */ (el('button', state.worn == null ? t('skins.panel.wornNow', 'Worn') : t('skins.panel.wear', 'Wear'))); b.disabled = state.worn == null; b.onclick = () => wear(null);
      none.append(m, b); list.append(none);
    }
    for (const s of rows) {
      const card = el('div', '', `card${state.worn === s.id ? ' worn' : ''}`);
      const img = /** @type {HTMLImageElement} */ (el('img')); img.alt = s.name; if (s.status !== 'rejected') preview(s, img);
      const m = el('div', '', 'meta');
      m.append(el('b', s.name), el('div', `${Math.round(s.height * 100)}% of a player's height - ${s.w} x ${s.h}`, 'dim'));
      if (manage) m.append(el('div', STATUS_TEXT[/** @type {keyof typeof STATUS_TEXT} */ (s.status)] ?? s.status, s.status === 'approved' ? 'ok' : s.status === 'rejected' ? 'bad' : 'dim'));
      if (s.note) m.append(el('div', `Staff: ${s.note}`, 'dim'));
      card.append(img, m);
      if (s.status === 'approved') { const b = /** @type {HTMLButtonElement} */ (el('button', state.worn === s.id ? t('skins.panel.wornNow', 'Worn') : t('skins.panel.wearOnline', 'Wear online'))); b.disabled = state.worn === s.id; b.onclick = () => wear(s.id); card.append(b); }
      if (manage) { const d = el('button', 'Delete'); d.onclick = () => del(s); card.append(d); }
      list.append(card);
    }
    if (!rows.length && manage) list.append(el('div', t('skins.panel.none', 'No skins yet. Upload one above.'), 'dim'));
    if (!manage && !rows.length) list.append(el('div', t('skins.panel.noApproved', 'You have no approved skins yet. Upload one on the skins page and wait for staff.'), 'dim'));
  }

  async function refresh() {
    const d = door();
    if (!d) { msg.textContent = t('skins.panel.signIn', 'Sign in to the game first, then come back.'); dress(msg, 'bad'); return; }
    const r = await skinsMine(d).catch(() => null);
    if (!r?.ok) { msg.textContent = words(r); dress(msg, 'bad'); return; }
    state = r.data; msg.textContent = r.data.disabled ? `${accountRefusalText('skin-disabled')}${r.data.note ? ` (${r.data.note})` : ''}` : ''; dress(msg, r.data.disabled ? 'bad' : 'dim'); if (form) form.hidden = !!r.data.disabled; draw();
  }
  async function wear(/** @type {string|null} */ id) {
    msg.textContent = t('skins.panel.saving', 'Saving...'); dress(msg, 'dim');
    const r = await skinsWear(door(), id).catch(() => null);
    if (!r?.ok) { msg.textContent = words(r); dress(msg, 'bad'); return; }
    state.worn = id; msg.textContent = id ? t('skins.panel.worn', 'Done. Players near you see it in a moment.') : t('skins.panel.backUsual', 'Back to the usual paperdoll.'); dress(msg, 'ok');
    onWorn(id); draw();
  }
  async function del(/** @type {any} */ s) {
    if (!(await confirmDialog({ doc, title: t('skins.panel.delTitle', 'Delete this paperdoll?'), text: t('skins.panel.delAsk', 'Delete "{name}"? It cannot be brought back.', { name: s.name }), confirm: t('skins.panel.delYes', 'Delete'), danger: true }))) return;
    const r = await skinsDelete(door(), s.id).catch(() => null);
    if (!r?.ok) { msg.textContent = words(r); dress(msg, 'bad'); return; }
    if (state.worn === s.id) onWorn(null);
    await refresh();
  }

  if (form) {
    form.append(el('h3', t('skins.panel.upload', 'Upload a paperdoll')));
    const name = /** @type {HTMLInputElement} */ (el('input')); name.maxLength = SKIN_NAME_MAX; name.className = 'ui-input'; name.placeholder = t('skins.panel.namePlaceholder', 'Name');
    const height = /** @type {HTMLInputElement} */ (el('input')); height.type = 'range'; height.min = String(SKIN_HEIGHT_MIN); height.max = String(SKIN_HEIGHT_MAX); height.step = String(SKIN_HEIGHT_STEP); height.value = '1';
    const hl = el('span', '100%');
    height.oninput = () => { hl.textContent = `${Math.round(Number(height.value) * 100)}%`; };
    const mkFile = (/** @type {string} */ label) => { const i = /** @type {HTMLInputElement} */ (el('input')); i.type = 'file'; i.accept = 'image/png'; const w = el('label', `${label} `); w.append(i); return { i, w }; };
    const front = mkFile('Front'), back = mkFile('Back');
    const r1 = el('div', '', 'row'); r1.append(name, el('span', 'Height'), height, hl);
    const r2 = el('div', '', 'row'); r2.append(front.w, back.w);
    const go = /** @type {HTMLButtonElement} */ (el('button', t('skins.panel.send', 'Send for review')));
    const note = el('div', `PNG, 24 x 48 up to 256 x 512 pixels, under ${Math.round(SKIN_PNG_MAX_BYTES / 1024)} KB each, front and back the same size. Staff look at every skin and approve the ones that fit the world of Tamriel. You may keep ${SKIN_MAX_PER_ACCOUNT}.`, 'dim');
    go.onclick = async () => {
      const n = skinName(name.value), h = skinHeight(Number(height.value));
      const ff = front.i.files?.[0], bf = back.i.files?.[0];
      if (!n || h == null || !ff || !bf) { msg.textContent = t('skins.panel.needAll', 'Give it a name (2 to 24 letters), a height, and both pictures.'); dress(msg, 'bad'); return; }
      const [fb, bb] = await Promise.all([fileBytes(ff), fileBytes(bf)]);
      const fs = skinPngSize(fb), bs = skinPngSize(bb);
      if (!fs || !bs) { msg.textContent = accountRefusalText('skin-png'); dress(msg, 'bad'); return; }
      if (fs.w !== bs.w || fs.h !== bs.h) { msg.textContent = accountRefusalText('skin-same-size'); dress(msg, 'bad'); return; }
      go.disabled = true; msg.textContent = t('skins.panel.sending', 'Sending...'); dress(msg, 'dim');
      const r = await skinsUpload(door(), { name: n, height: h, front: toB64(fb), back: toB64(bb) }).catch(() => null);
      go.disabled = false;
      if (!r?.ok) { msg.textContent = words(r); dress(msg, 'bad'); return; }
      msg.textContent = t('skins.panel.sent', 'Sent. Staff will look at it.'); dress(msg, 'ok');
      name.value = ''; front.i.value = ''; back.i.value = '';
      await refresh();
    };
    form.append(r1, r2, go, note);
  }
  refresh();
  return { refresh };
}
