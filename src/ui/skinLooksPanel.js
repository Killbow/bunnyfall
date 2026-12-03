// @ts-check
// BUNNYFALL: the Looks window by the paperdoll: which paperdoll this character wears, by situation or by hand.
import { currentSkinLooks } from '../characters/skinLooks.js';
import { approvedSkins, refreshSkins } from '../characters/customSkins.js';
import { SKIN_SITUATIONS } from '../net/skinLaw.js';
import { accountRefusalText } from '../net/accountClient.js';
import { selfSiteUrl } from '../net/selfHost.js';
import { t } from './textManager.js';
import { skinWindowStyle } from './skinsMenu.js';

const STYLE_ID = 'bf-skinlooks-style';
const WIN_ID = 'bf-skinlooks-win';
/** Closes the open Looks window, if any. @type {(() => void)|null} */
let _shut = null;
const CSS = `
.bf-looks { color: var(--ui-text); font: 14px/1.45 system-ui, sans-serif; }
.bf-looks h3 { margin: 14px 0 6px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: #d9b45a; }
.bf-looks .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin: 6px 0; }
.bf-looks .dim { color: #9a9482; } .bf-looks .bad { color: #d4614f; } .bf-looks .ok { color: #6fae6a; }
.bf-looks .grid { display: flex; flex-wrap: wrap; gap: 8px; }
.bf-looks button, .bf-looks select { font: inherit; color: var(--ui-text); background: #0a0d11; border: 2px solid #5a5444; padding: 5px 10px; }
.bf-looks button { cursor: pointer; } .bf-looks button:hover { border-color: #d9b45a; } .bf-looks button.worn { border-color: #d9b45a; }
`;

/** @param {string} why @returns {string} */
export function reasonLabel(why) {
  switch (why) {
    case 'beast': return t('skins.looks.beast', 'Beast form');
    case 'swim': return t('skins.looks.swim', 'Swimming');
    case 'ride': return t('skins.looks.ride', 'Riding');
    case 'drawn': return t('skins.looks.drawn', 'Weapon drawn');
    case 'rest': return t('skins.looks.rest', 'Resting');
    case 'inside': return t('skins.looks.inside', 'Inside a building');
    case 'dungeon': return t('skins.looks.dungeon', 'In a dungeon');
    case 'town': return t('skins.looks.town', 'In town');
    case 'night': return t('skins.looks.night', 'At night');
    case 'hand': return t('skins.looks.hand', 'Picked by hand');
    case 'default': return t('skins.looks.default', "This character's default");
    case 'account': return t('skins.looks.account', "Your account's paperdoll");
    default: return t('skins.looks.usual', 'The usual paperdoll');
  }
}

/**
 * Runs saves one at a time, in order. Pushes that arrive while one is in flight collapse to the latest;
 * every waiting push gets the result of the save that carried it.
 * @template P, R
 * @param {(payload: P) => Promise<R>} send
 */
export function createSaveQueue(send) {
  let running = false;
  /** @type {{ p: P, waiters: Array<(r: any) => void> }|null} */ let pending = null;
  /** @param {P} p @param {Array<(r: any) => void>} waiters */
  async function run(p, waiters) {
    running = true;
    /** @type {any} */ let r;
    try { r = await send(p); } catch { r = { ok: false, error: 'network' }; }
    for (const w of waiters) w(r);
    running = false;
    if (pending) { const n = pending; pending = null; void run(n.p, n.waiters); }
  }
  return {
    /** @param {P} p @returns {Promise<any>} */
    push(p) {
      return new Promise((resolve) => {
        if (!running) { void run(p, [resolve]); return; }
        if (pending) { pending.p = p; pending.waiters.push(resolve); } else pending = { p, waiters: [resolve] };
      });
    },
  };
}

/** Closes the Looks window (the world calls it on teardown). */
export function closeSkinLooks() { _shut?.(); }
/** True while the Looks window is open. */
export const skinLooksOpen = () => _shut != null;

/** @typedef {{ defaultSkin: string|null, rules: Record<string, string> }} LooksWork */

/**
 * Drops from a character's looks every skin that is no longer approved. `approved` is null while the list is
 * unknown (no answer yet, or a failed refresh with nothing known), and then the looks are left as they are.
 * @param {LooksWork} work @param {string[]|null} approved @returns {LooksWork}
 */
export function pruneLooks(work, approved) {
  if (!approved) return { defaultSkin: work.defaultSkin, rules: { ...work.rules } };
  const ok = new Set(approved);
  /** @type {Record<string, string>} */ const rules = {};
  for (const [k, v] of Object.entries(work.rules)) if (ok.has(v)) rules[k] = v;
  return { defaultSkin: work.defaultSkin && ok.has(work.defaultSkin) ? work.defaultSkin : null, rules };
}

/**
 * @param {{ looks?: ReturnType<typeof currentSkinLooks>, doc?: Document }} [deps]
 */
export function openSkinLooks({ looks = currentSkinLooks(), doc = document } = {}) {
  skinWindowStyle(doc);
  if (!doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
  const open = doc.getElementById(WIN_ID);
  if (open) { open.focus?.(); return open; }
  const el = (/** @type {string} */ tag, /** @type {string} */ text = '', /** @type {string} */ cls = '') => { const e = doc.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const win = el('div', '', 'bf-skinwin');
  win.id = WIN_ID; win.tabIndex = -1;
  const card = el('div');
  const body = el('div', '', 'bf-looks');
  const foot = el('div', '', 'foot');
  const up = /** @type {HTMLAnchorElement} */ (el('a', t('skins.looks.manage', 'Upload or manage skins')));
  up.href = selfSiteUrl('skins.html'); up.target = '_blank'; up.rel = 'noopener';
  const close = /** @type {HTMLButtonElement} */ (el('button', t('skins.menu.close', 'Close'))); close.type = 'button';
  const view = doc.defaultView;
  // Escape closes this window only: heard first on the window, it goes no further (the pack checks skinLooksOpen).
  const onKey = (/** @type {KeyboardEvent} */ e) => { if (e.key !== 'Escape') return; e.stopPropagation(); e.preventDefault(); shut(); };
  const shut = () => { view?.removeEventListener('keydown', onKey, true); win.remove(); if (_shut === shut) _shut = null; };
  view?.addEventListener('keydown', onKey, true);
  _shut = shut;
  close.onclick = shut;
  win.addEventListener('click', (e) => { if (e.target === win) shut(); });
  foot.append(up, close);
  card.append(el('h2', t('skins.looks.title', 'Looks')), body, foot);
  win.append(card);
  doc.body.append(win);

  if (!looks) {
    body.append(el('div', t('skins.panel.signIn', 'Sign in to the game first, then come back.'), 'bad'));
    return win;
  }
  const live = looks;
  const msg = el('div', '', 'dim');

  /** @param {string|null} value @param {string} noneText */
  function select(value, noneText) {
    const sel = /** @type {HTMLSelectElement} */ (el('select'));
    const none = /** @type {HTMLOptionElement} */ (el('option', noneText)); none.value = '';
    sel.append(none);
    for (const k of approvedSkins()) { const o = /** @type {HTMLOptionElement} */ (el('option', k.name)); o.value = k.id; sel.append(o); }
    sel.value = value && approvedSkins().some((k) => k.id === value) ? value : '';
    return sel;
  }

  /** The window's own copy of what is being edited; the selects change it, saves send all of it. */
  /** @type {LooksWork} */ let work = { defaultSkin: live.state().defaultSkin, rules: { ...live.state().rules } };
  /** Set once this window's refresh has answered: whether it worked, and whether the account is a guest. */
  let settled = false, refreshed = false, guest = false;
  /** The approved ids once they are known for sure, else null (so a failed refresh never empties the looks). */
  const known = () => (settled && (refreshed || approvedSkins().length > 0) ? approvedSkins().map((k) => k.id) : null);
  /** @type {HTMLElement|null} */ let nowRow = null;
  const queue = createSaveQueue((p) => live.save(p.defaultSkin, p.rules));

  function drawNow() {
    if (!nowRow) return;
    const st = live.state();
    const skinName = approvedSkins().find((k) => k.id === st.id)?.name ?? reasonLabel('usual');
    nowRow.replaceChildren(el('b', `${t('skins.looks.now', 'Now')}: ${skinName}`), el('span', reasonLabel(st.why), 'dim'));
  }

  async function save() {
    msg.className = 'dim'; msg.textContent = '';
    const r = /** @type {any} */ (await queue.push(pruneLooks(work, known())));
    if (!r?.ok) {
      const st = live.state();
      work = pruneLooks({ defaultSkin: st.defaultSkin, rules: st.rules }, known());
      draw();
      msg.className = 'bad'; msg.textContent = accountRefusalText(r?.error ?? 'server');
      return;
    }
    msg.className = 'ok'; msg.textContent = t('skins.looks.saved', 'Saved.');
    drawNow();
  }

  function draw() {
    const st = live.state();
    const keep = msg.textContent;
    body.replaceChildren();
    nowRow = el('div', '', 'row');
    body.append(nowRow);
    drawNow();
    if (st.why === 'hand') {
      const f = /** @type {HTMLButtonElement} */ (el('button', t('skins.looks.follow', 'Follow my rules again'))); f.type = 'button';
      f.onclick = () => { live.followRules(); draw(); };
      body.append(f);
    }
    body.append(el('h3', t('skins.looks.defaultHead', 'This character')));
    const drow = el('div', '', 'row');
    const dsel = select(work.defaultSkin, reasonLabel('usual'));
    dsel.onchange = () => { work.defaultSkin = dsel.value || null; void save(); };
    drow.append(el('span', reasonLabel('default')), dsel);
    body.append(drow);
    body.append(el('h3', t('skins.looks.rulesHead', 'By situation')));
    for (const sit of SKIN_SITUATIONS) {
      const row = el('div', '', 'row');
      const sel = select(work.rules[sit] ?? null, t('skins.looks.none', 'None'));
      sel.onchange = () => {
        if (sel.value) work.rules[sit] = sel.value; else delete work.rules[sit];
        void save();
      };
      row.append(el('span', reasonLabel(sit)), sel);
      body.append(row);
    }
    body.append(el('h3', t('skins.looks.handHead', 'Pick by hand')));
    const grid = el('div', '', 'grid');
    const mk = (/** @type {string|null} */ id, /** @type {string} */ name) => {
      const b = /** @type {HTMLButtonElement} */ (el('button', name, st.id === id ? 'worn' : '')); b.type = 'button';
      b.onclick = () => { live.pickByHand(id); draw(); };
      grid.append(b);
    };
    mk(null, reasonLabel('usual'));
    for (const k of approvedSkins()) mk(k.id, k.name);
    msg.textContent = keep;
    body.append(grid, msg);
    if (guest) body.append(el('div', accountRefusalText('skin-need-account'), 'bad'));
    else if (settled && !approvedSkins().length) body.append(el('div', t('skins.panel.noApproved', 'You have no approved skins yet. Upload one on the skins page and wait for staff.'), 'dim'));
  }

  draw();
  void refreshSkins().then((r) => {
    settled = true; refreshed = !!r?.ok; guest = r?.error === 'skin-need-account';
    work = pruneLooks(work, known());
    if (win.isConnected) draw();
  }, () => {});
  return win;
}
