// @ts-check
import { t } from './textManager.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectNavalKit } from './navalHud.js';
import { injectNavalWindowStyle } from './navalPlunderWindow.js';
import { yardText, yardNote } from './navalYardWindow.js';
import { whereWords, refitLine, refitRowWords } from './fleetPage.js';
import { SHIP_NAME_MAX, REFIT_NUMERALS } from '../systems/naval/fleet.js';
import { CREW_ROLES } from '../systems/naval/shipCrew.js';
import { CREW_SIGN_TEXT } from '../systems/naval/crewHall.js';

export const SHIPYARD_STYLE_ID = 'dagger-shipyard-style';
export const SHIPYARD_TABS = Object.freeze([
  Object.freeze({ id: 'ships', label: 'Ships for sale' }),
  Object.freeze({ id: 'fleet', label: 'Your fleet' }),
  Object.freeze({ id: 'yard', label: 'Shipwright' }),
  Object.freeze({ id: 'refits', label: 'Refits' }),
  Object.freeze({ id: 'crew', label: 'Crew Hall' }),
]);
export const SHIPYARD_TAB_ICONS = Object.freeze({ ships: 'ship', fleet: 'anchor', yard: 'saw', refits: 'anvil', crew: 'people' });
export const SHIPYARD_CSS = `
.dfyard-pic { display: block; color: #c9bba1; } .dfyard-card .dfyard-pic::before { width: 40px; height: 40px; margin: 0 0 4px; }
.dfyard-card[data-hull="0"] .dfyard-pic::before { width: 24px; height: 24px; }   /* MENU-ORDER: her picture her size - a rowboat small, a galley great */
.dfyard-card[data-hull="1"] .dfyard-pic::before { width: 30px; height: 30px; }
.dfyard-card[data-hull="2"] .dfyard-pic::before { width: 38px; height: 38px; }
.dfyard-card[data-hull="4"] .dfyard-pic::before { width: 44px; height: 44px; }
.dfyard-card[data-hull="3"] .dfyard-pic::before { width: 50px; height: 50px; }
/* MENU-ORDER: and her own picture over the glyph once the host has drawn her (scenes/shipPortraits.js) - at her size
   still, a rowboat's the card's half and a galley's its width */
.dfyard-shipimg { display: block; width: 100%; height: auto; aspect-ratio: 2 / 1; margin: 0 0 4px; border: 1px solid color-mix(in srgb, var(--ui-edge-mid) 35%, transparent); }
.dfyard-shipimg:not([src]) { display: none; }
.dfyard-pic:has(> .dfyard-shipimg[src])::before { display: none; }
.dfyard-card[data-hull="0"] .dfyard-shipimg { width: 50%; }
.dfyard-card[data-hull="1"] .dfyard-shipimg { width: 62%; }
.dfyard-card[data-hull="2"] .dfyard-shipimg { width: 76%; }
.dfyard-card[data-hull="4"] .dfyard-shipimg { width: 88%; }
.dfyard-tab[data-dficon] { display: inline-flex; align-items: center; justify-content: center; gap: 2px; }
.dfyard-tabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 16px 0; }
.dfyard-tab { flex: 1 1 auto; padding: 5px 10px; font: inherit; font-size: 13px; letter-spacing: 0.06em; color: #d8cfae; border: 2px solid; cursor: pointer;
  background: rgba(4,5,7,0.4); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfyard-tab[aria-selected="true"] { color: #f3d58a; background: rgba(40,32,14,0.55); }
.dfyard-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dfyard-card { display: flex; flex-direction: column; gap: 5px; padding: 10px 11px; border: 2px solid; background: rgba(4,5,7,0.5); white-space: normal; }
.dfyard-card b { font-weight: normal; font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfyard-card .dfyard-line { font-size: var(--ui-fs-xs, 12px); color: #c9bfa4; }
.dfyard-card .dfyard-figs { font-size: var(--ui-fs-xs, 12px); color: #b3a684; }   /* MENU-ORDER: a step larger */
.dfyard-card .dfyard-why { font-size: var(--ui-fs-xs, 12px); color: #e59a8e; }
.dfyard-card .dfnaval-btn { min-width: 0; margin-top: 4px; font-size: 13px; padding: 5px 10px; }
.dfyard-row { display: grid; grid-template-columns: minmax(110px, 1fr) minmax(0, 1.6fr) fit-content(40%); align-items: center; gap: 10px; padding: 6px 0; border-bottom: 1px solid color-mix(in srgb, var(--ui-outline) 60%, transparent); white-space: normal; }
.dfyard-row:last-child { border-bottom-color: transparent; }
.dfyard-acts .dfnaval-btn[aria-disabled="true"] { cursor: default; color: var(--ui-text-dim); opacity: 0.55; }
.dfyard-row b { font-weight: normal; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ui-text); font-size: 13px; }
.dfyard-row span { font-size: var(--ui-fs-xs, 12px); color: #b9ab93; }
.dfyard-row .dfyard-acts { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.dfyard-row .dfnaval-btn { min-width: 0; font-size: var(--ui-fs-xs, 12px); padding: 4px 9px; }
/* FIELD BUGS 2026-10-16b YARD-ROWS ("Shipyard formatting is cooked"): an \`auto\` acts track took its every press on one
   line before the fr tracks had a pixel, so a ship's words stood a word a line; the acts' track is held to fit-content,
   and a ship of the fleet carries hers on a line of their own under her words, as the Holdings card does
   (ui/fleetPage.js shipCard's hld-acts) */
.dfyard-fleetrow { grid-template-columns: minmax(110px, 1fr) minmax(0, 1.6fr); }
.dfyard-fleetrow .dfyard-acts { grid-column: 1 / -1; }
.dfyard-choose { display: flex; flex-wrap: wrap; gap: 6px; }
.dfyard-choose .dfnaval-btn { min-width: 0; font-size: var(--ui-fs-xs, 12px); padding: 4px 10px; }
.dfyard-choose .dfnaval-btn[aria-pressed="true"] { color: #f3d58a; }
.dfyard-name { display: flex; gap: 6px; }
.dfyard-name input { flex: 1 1 auto; min-width: 0; font: inherit; font-size: 13px; padding: 4px 6px; color: var(--ui-text); background: rgba(4,5,7,0.6); border: 2px solid; }
.dfyard-quote { font-style: italic; }
.dfyard-post { font: inherit; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); background: rgba(4,5,7,0.6); border: 2px solid; }
.dfyard-acts .dfyard-post { min-width: 0; max-width: 12em; text-overflow: ellipsis; }   /* YARD-ROWS' audit: a long hand's name in the swap picker never holds the presses' track past its fit-content cap */
@media (max-width: 560px) {
  .dfyard-cards { grid-template-columns: 1fr; }
  .dfyard-row { grid-template-columns: 1fr; gap: 4px; }
  .dfyard-row .dfyard-acts { justify-content: flex-start; }
}
`;

const gold = (n) => `${Math.round(n).toLocaleString('en-US')} gold`;

export function shipCardText(s) {
  const figs = [`${s.length} m long, ${s.beam} m in the beam`];
  if (s.crew > 0) figs.push(`a crew of ${s.crew}, ${s.hands} named on deck`);
  else figs.push(t('shipyard.noCrew', 'no crew (you sail it alone)'));
  if (s.guns > 0) figs.push(`${s.guns} ${s.guns === 1 ? 'gun' : 'guns'}${s.barrels ? ' and fire barrels' : ''}`);
  else if (s.barrels) figs.push(t('shipyard.fireBarrels', 'fire barrels'));
  if (s.ram) figs.push(t('shipyard.ram', 'a ram'));
  figs.push(`hull ${s.hullHp}${s.sailHp > 0 ? `, canvas ${s.sailHp}` : ''}`);
  return {
    name: s.name, line: s.line, figs: figs.join(' · '),
    note: s.docks ? null : t('shipyard.noDock', 'Too big for the quay. It anchors off the harbor.'),
    press: `Buy: ${gold(s.asked)}`,
    why: s.why, can: !s.why,
  };
}
export function fleetRowText(r) {
  const w = whereWords(r);
  const fits = refitLine(r.upgrades);
  return {
    name: r.label, sub: `${r.hullName} - ${w.state}`, where: w.line,
    worth: `Worth ${gold(r.worth)}. The shipmaster offers ${gold(r.offer)}.${fits ? ` Refits: ${fits}.` : ''}`,
    sell: r.sell, canSell: !r.sell, summon: r.can?.summon ?? null, away: r.can?.away ?? null,
    note: r.where === 'away' && r.can?.summon ? r.can.summon : r.sell,
  };
}
export function recruitText(r) {
  const record = r.fights || r.boardings ? `${r.fights} ${r.fights === 1 ? 'fight' : 'fights'}, ${r.boardings} ${r.boardings === 1 ? 'boarding' : 'boardings'}` : t('shipyard.noFights', 'never been in a fight');
  return {
    name: r.name, who: `${r.gradeLabel} ${r.trade} - ${r.className}, ${r.sex === 'female' ? 'she' : 'he'} has ${record}.`,
    quote: `"${r.line}"`, press: `${r.swap ? t('shipyard.signOnInPlace', 'Sign on in place') : t('shipyard.signOn', 'Sign on')} - ${gold(r.price ?? r.fee)}`, why: r.why, can: !r.why,
  };
}

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
/** @param {string} text @param {string} cls @param {() => void} onPress @param {boolean} [can] @param {string|null} [why] @param {((why: string) => void)|null} [tell] */
const button = (text, cls, onPress, can = true, why = null, tell = null) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', cls, text));
  b.setAttribute('type', 'button');
  if (!can) b.setAttribute(tell ? 'aria-disabled' : 'disabled', tell ? 'true' : '');
  if (why) b.title = why;
  b.onclick = (e) => { e.stopPropagation(); if (!can && tell) tell(why ?? ''); else if (!b.disabled) onPress(); };
  return b;
};
function injectStyle(doc = document) {
  if (doc.getElementById?.(SHIPYARD_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = SHIPYARD_STYLE_ID;
  st.textContent = SHIPYARD_CSS;
  (doc.head ?? doc.body).append(st);
}

/**
 * @param {HTMLElement} host
 * @param {{ model: (view: any) => any, act: (verb: string, a?: any, b?: any) => any, page?: string, onDoor?: ((door: any) => void) | null, onExit?: ((reason?: string) => void) | null, now?: () => number, picture?: ((hull: number, where: () => any) => Promise<string|null> | null) | null }} deps
 * @returns {{ repaint: () => void, unmount: () => void }}
 */
export function mountShipyardWindow(host, deps) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectNavalWindowStyle();
  injectStyle();
  injectNavalKit(document);
  const view = { page: SHIPYARD_TABS.some((t) => t.id === deps.page) ? deps.page : 'ships', uid: null };
  /** @type {{ text: string, warn: boolean } | null} */
  let note = null;
  let confirm = null;
  let confirmAt = 0;
  /** @type {Record<string, string>} */
  const swapPick = {};
  let draft = null;
  const now = () => (deps.now ? deps.now() : performance.now());
  const exit = (reason = 'close') => deps.onExit?.(reason);
  const shell = el('div', 'dfnaval-shell');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', t('shipyard.dialogLabel', 'The shipmaster'));
  const win = el('div', 'dfnaval-win');
  win.style.width = 'min(760px, 96vw)';
  shell.append(win);
  const head = el('header', 'dfnaval-winhead');
  const title = el('div', 'dfnaval-wintitle');
  const h2 = el('h2');
  const sub = el('p', 'dfnaval-winsub');
  const noteLine = el('p', 'dfnaval-note');
  noteLine.setAttribute('aria-live', 'polite');
  title.append(h2, sub, noteLine);
  const close = button('Leave', 'dfnaval-btn dfnaval-close', () => exit('close'));
  close.style.minWidth = '0';
  head.append(title, close);
  const tabs = el('div', 'dfyard-tabs');
  tabs.setAttribute('role', 'tablist');
  const body = el('div', 'dfnaval-winbody');
  win.append(head, tabs, body);

  let alive = true;
  /** @type {Map<number, string|null>} */
  const shipPics = new Map();
  /** @type {Map<number, any[]>} */
  const shipWaiting = new Map();
  const shipPicture = (pic, hull) => {
    const img = el('img', 'dfyard-shipimg');
    img.setAttribute('alt', '');
    pic.append(img);
    const url = shipPics.get(hull);
    if (url) { img.setAttribute('src', url); return; }
    if (!deps.picture) return;
    shipWaiting.set(hull, [...(shipWaiting.get(hull) ?? []), img]);
    if (shipPics.has(hull)) return;
    shipPics.set(hull, null);
    const settle = (u) => {
      const imgs = shipWaiting.get(hull) ?? [];
      shipWaiting.delete(hull);
      if (!u || !alive) { shipPics.delete(hull); return; }
      shipPics.set(hull, u);
      for (const i of imgs) i.setAttribute('src', u);
    };
    Promise.resolve(deps.picture(hull, () => (alive ? win.getBoundingClientRect?.() ?? null : null))).then(settle, () => settle(null));
  };
  const said = (r) => { if (r && typeof r.text === 'string' && r.text) note = { text: r.text, warn: !r.ok }; };
  const tell = (why) => { confirm = null; said({ ok: false, text: why }); render(); };
  let asking = false;
  const press = (verb, a, b) => {
    if (asking) return;
    confirm = null;
    const r = deps.act(verb, a, b);
    if (r && typeof r.then === 'function') {
      asking = true;
      note = { text: CREW_SIGN_TEXT.asking, warn: false };
      render();
      r.then((x) => x, () => ({ ok: false, text: CREW_SIGN_TEXT.unread })).then((x) => { asking = false; if (alive) answered(x); });
      return;
    }
    answered(r);
  };
  const answered = (r) => {
    if (r?.door) { deps.onDoor?.(r.door); exit('door'); return; }
    said(r);
    if (r?.ok && typeof r.page === 'string') { view.page = r.page; if (r.uid != null) view.uid = r.uid; }
    render();
  };
  const CONFIRM_MS = 350;
  const twoPress = (key, ask, go) => {
    // A press inside CONFIRM_MS of the asking press is ignored, so a double click never confirms a buy or sale.
    if (confirm === key) { if (now() - confirmAt >= CONFIRM_MS) go(); return; }
    confirm = key; confirmAt = now(); note = { text: ask, warn: true }; render();
  };
  const chooser = (m) => {
    if (!(m.choices?.length > 1)) return null;
    const row = el('div', 'dfyard-choose');
    for (const c of m.choices) {
      const b = button(c.label, 'dfnaval-btn', () => { view.uid = c.uid; render(); });
      b.setAttribute('aria-pressed', String(c.uid === m.uid));
      row.append(b);
    }
    return row;
  };
  const section = (label, count = '') => {
    const sec = el('section', 'dfnaval-sec');
    const sh = el('h3', 'dfnaval-sechead');
    sh.append(el('span', null, label), el('span', 'dfnaval-count', count));
    sec.append(sh);
    return sec;
  };

  function shipsPage(m) {
    const sec = section(t('shipyard.shipsForSale', 'Ships for sale'), `${m.ships.length} on the slips`);
    const cards = el('div', 'dfyard-cards');
    for (const s of m.ships) {
      const t = shipCardText(s);
      const card = el('div', 'dfyard-card');
      card.setAttribute('data-hull', String(s.hull));
      const pic = el('span', 'dfyard-pic');
      pic.setAttribute('data-dficon', 'ship');
      shipPicture(pic, s.hull);
      card.append(pic, el('b', null, t.name), el('span', 'dfyard-line', t.line), el('span', 'dfyard-figs', t.figs));
      if (t.note) card.append(el('span', 'dfyard-figs', t.note));
      if (t.why) card.append(el('span', 'dfyard-why', t.why));
      const key = `buy:${s.hull}`;
      card.append(button(confirm === key ? `Yes, buy for ${gold(s.asked)}` : t.press, 'dfnaval-btn dfnaval-take',
        () => twoPress(key, `Buy the ${t.name} for ${gold(s.asked)}? Press again to confirm.`, () => press('buy', s.hull)), t.can, t.why));
      cards.append(card);
    }
    sec.append(cards);
    body.append(sec);
  }
  function fleetPage(m) {
    const sec = section(t('shipyard.yourFleet', 'Your fleet'), m.fleet.length ? `${m.fleet.length} ${m.fleet.length === 1 ? 'ship' : 'ships'}` : 'none');
    if (!m.fleet.length) sec.append(el('p', 'dfnaval-lede', t('shipyard.noShip', 'You don\'t own a ship. The shipmaster has a few for sale.')));
    for (const r of m.fleet) {
      const t = fleetRowText(r);
      const row = el('div', 'dfyard-row dfyard-fleetrow');
      row.setAttribute('data-uid', String(r.uid));
      const left = el('div');
      left.append(el('b', null, t.name), el('br'), el('span', null, t.sub));
      const mid = el('div');
      mid.append(el('span', null, t.where), el('br'), el('span', null, t.worth));
      if (t.note) mid.append(el('br'), el('span', null, t.note));
      const acts = el('div', 'dfyard-acts');
      const key = `sell:${r.uid}`;
      acts.append(button(confirm === key ? `Yes, sell for ${gold(r.offer)}` : 'Sell', 'dfnaval-btn',
        () => twoPress(key, `Sell ${t.name} for ${gold(r.offer)}? This can't be undone. Press again to confirm.`, () => press('sell', r.uid)), t.canSell, t.sell, tell));
      acts.append(button('Bring here', 'dfnaval-btn', () => press('summon', r.uid), !t.summon, t.summon, tell));
      acts.append(button('Lay up', 'dfnaval-btn', () => press('away', r.uid), !t.away, t.away, tell));
      const named = el('div', 'dfyard-name');
      const input = /** @type {HTMLInputElement} */ (el('input'));
      input.maxLength = SHIP_NAME_MAX;
      input.placeholder = 'Ship name';
      input.value = draft?.uid === r.uid ? draft.text : (r.name ?? '');
      input.oninput = () => { draft = { uid: r.uid, text: input.value }; };
      input.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { press('rename', r.uid, input.value); draft = null; } };
      named.append(input, button('Rename', 'dfnaval-btn', () => { press('rename', r.uid, input.value); draft = null; }));
      acts.append(named);
      row.append(left, mid, acts);
      sec.append(row);
    }
    body.append(sec);
  }
  function yardPage(m) {
    const sec = section('The shipwright', m.ship ? m.ship.label : '');
    const ch = chooser(m);
    if (ch) sec.append(ch);
    if (!m.yard) { sec.append(el('p', 'dfnaval-lede', m.why ?? 'The shipwright has nothing to work on.')); body.append(sec); return; }
    const t = yardText(m.yard);
    sec.append(el('p', 'dfnaval-lede', t.lede));
    for (const r of [...t.rows, ...t.provisions]) {
      const row = el('div', 'dfyard-row');
      row.setAttribute('data-row', r.id);
      const acts = el('div', 'dfyard-acts');
      const prov = t.provisions.includes(r);
      acts.append(button(r.press, 'dfnaval-btn', () => { const res = prov ? m.yard.buyProvision?.(r.id) : m.yard.buy?.(r.id); note = yardNote(res); render(); }, r.can));
      row.append(el('b', null, r.label), el('span', null, r.state), acts);
      sec.append(row);
    }
    if (t.whole) {
      const acts = el('div', 'dfnaval-acts');
      acts.append(button(t.whole, 'dfnaval-btn dfnaval-take dfnaval-whole', () => { note = yardNote(m.yard.buyAll?.()); render(); }, t.canWhole));
      sec.append(acts);
    }
    body.append(sec);
  }
  function refitsPage(m) {
    const sec = section('Refits', m.ship ? m.ship.label : '');
    const ch = chooser(m);
    if (ch) sec.append(ch);
    const o = m.refit;
    if (!o) { sec.append(el('p', 'dfnaval-lede', m.why ?? t('shipyard.noShipToRefit', 'No ship to refit.'))); body.append(sec); return; }
    if (o.why) sec.append(el('p', 'dfnaval-lede', o.why));
    for (const r of o.rows) {
      const row = el('div', 'dfyard-row');
      row.setAttribute('data-line', r.id);
      const w = refitRowWords(r);
      const left = el('div');
      left.append(el('b', null, w.name), el('br'), el('span', null, w.gain));
      const mid = el('span', null, r.next ? [w.asks, w.melt, w.lock].filter(Boolean).join(' ') : t('shipyard.upgradeDone', 'This upgrade line is complete.'));
      const acts = el('div', 'dfyard-acts');
      acts.append(button(r.next ? `Refit: ${REFIT_NUMERALS[r.tier + 1]}` : t('shipyard.refitDone', 'Done'), 'dfnaval-btn', () => press('refit', m.uid, r.id), !!r.next && r.afford && !o.why, o.why ?? w.lock));
      row.append(left, mid, acts);
      sec.append(row);
    }
    body.append(sec);
  }
  function crewPage(m) {
    const sec = section(m.crewName, m.crewmaster ? `Crewmaster: ${m.crewmaster}` : '');
    const ch = chooser(m);
    if (ch) sec.append(ch);
    if (m.why) sec.append(el('p', 'dfnaval-lede', m.why));
    body.append(sec);
    if (m.ship) {
      const crew = section(`${m.ship.label}'s hands`, m.room?.ok ? t('shipyard.roomFor', 'a place for another') : m.room?.full ? t('shipyard.deckFull', 'the deck is full') : t('shipyard.noPlace', 'no place'));
      for (const h of m.hands) {
        const row = el('div', 'dfyard-row');
        const left = el('div');
        left.append(el('b', null, h.name), el('br'), el('span', null, `${h.fights} ${h.fights === 1 ? 'fight' : 'fights'}, ${h.boardings} ${h.boardings === 1 ? 'boarding' : 'boardings'}${h.ashore ? ' · ashore with you' : ''}`));
        const post = /** @type {HTMLSelectElement} */ (el('select', 'dfyard-post'));
        for (const role of [...CREW_ROLES.filter((r) => !(h.bard && r === 'Lookout')), ...(h.bard ? ['Bard'] : [])]) {
          const o = /** @type {HTMLOptionElement} */ (el('option', null, role));
          o.value = role;
          if (role === h.role) o.selected = true;
          post.append(o);
        }
        post.onchange = () => press('role', m.uid, { name: h.name, role: post.value });
        const acts = el('div', 'dfyard-acts');
        const key = `payoff:${m.uid}:${h.name}`;
        const she = h.gender === 'female';
        acts.append(button(confirm === key ? `Yes - pay ${she ? 'her' : 'him'} off` : t('shipyard.payOff', 'Pay off'), 'dfnaval-btn',
          () => twoPress(key, `Pay off ${h.name}? ${she ? t('shipyard.she', 'She') : t('shipyard.he', 'He')} leaves ${m.ship.label} for good. Press again.`, () => press('payoff', m.uid, h.name)),
          !h.ashore, h.ashore ? t('shipyard.ashoreWithYou', 'Ashore with you') : null));
        row.append(left, post, acts);
        crew.append(row);
      }
      body.append(crew);
    }
    const hall = section(t('shipyard.lookingForBerth', 'Looking for a berth'), m.recruits.length ? `${m.recruits.length} at the table` : 'none');
    hall.append(el('p', 'dfnaval-lede', m.recruits.length ? t('shipyard.berthSome', 'Sailors at the crewmaster\'s table, looking for a berth today:') : t('shipyard.berthNone', 'No one is looking for a berth today. Come back tomorrow.')));
    const free = m.hands.filter((h) => !h.ashore);
    for (const r of m.recruits) {
      const t = recruitText(r);
      const row = el('div', 'dfyard-row');
      row.setAttribute('data-recruit', r.id);
      const left = el('div');
      left.append(el('b', null, t.name), el('br'), el('span', null, t.who));
      const mid = el('span', 'dfyard-quote', t.quote);
      const acts = el('div', 'dfyard-acts');
      if (r.swap && free.length) {
        const pick = /** @type {HTMLSelectElement} */ (el('select', 'dfyard-post'));
        pick.setAttribute('aria-label', 'In place of');
        const chosen = free.some((h) => h.name === swapPick[r.id]) ? swapPick[r.id] : free[free.length - 1].name;
        for (const h of free) {
          const o = /** @type {HTMLOptionElement} */ (el('option', null, `in place of ${h.name}, ${h.role}`));
          o.value = h.name;
          if (h.name === chosen) o.selected = true;
          pick.append(o);
        }
        pick.onchange = () => { swapPick[r.id] = pick.value; };
        acts.append(pick, button(t.press, 'dfnaval-btn dfnaval-take', () => press('hire', m.uid, { id: r.id, replace: pick.value }), t.can, t.why));
      } else {
        acts.append(button(t.press, 'dfnaval-btn dfnaval-take', () => press('hire', m.uid, r.id), t.can, t.why));
      }
      row.append(left, mid, acts);
      hall.append(row);
    }
    body.append(hall);
  }

  let waited = null;
  function render() {
    if (!alive) return;
    const m = deps.model({ ...view });
    if (m.wait && m.wait !== waited) { waited = m.wait; Promise.resolve(m.wait).then(() => render(), () => render()); }
    view.page = m.page;
    if (m.uid != null) view.uid = m.uid;
    h2.textContent = m.title;
    sub.textContent = `${m.keeper ? `${m.keeper}, the shipmaster` : t('shipyard.theShipmaster', 'The shipmaster')} · your purse: ${gold(m.gold)}`;
    noteLine.textContent = note ? note.text : '';
    noteLine.className = `dfnaval-note${note?.warn ? ' warn' : ''}`;
    if (note) noteLine.removeAttribute('hidden'); else noteLine.setAttribute('hidden', '');
    for (const c of [...tabs.children]) c.remove();
    for (const t of SHIPYARD_TABS) {
      const b = button(t.id === 'crew' ? m.crewName ?? t.label : t.label, 'dfyard-tab', () => { view.page = t.id; confirm = null; note = null; render(); });
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === m.page));
      b.setAttribute('data-tab', t.id);
      b.setAttribute('data-dficon', SHIPYARD_TAB_ICONS[t.id] ?? 'ship');
      tabs.append(b);
    }
    for (const c of [...body.children]) c.remove();
    if (m.page === 'ships') shipsPage(m);
    else if (m.page === 'fleet') fleetPage(m);
    else if (m.page === 'yard') yardPage(m);
    else if (m.page === 'refits') refitsPage(m);
    else crewPage(m);
  }
  render();
  host.append(shell);
  close.focus?.({ preventScroll: true });
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit('close'); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.dfnaval-win', () => exit('close'));
  return {
    repaint: () => render(),
    unmount() {
      if (!alive) return;
      alive = false;
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      shell.remove();
    },
  };
}
