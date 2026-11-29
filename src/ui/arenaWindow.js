// @ts-check
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction, isTextEntryTarget } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { ARENA_WINDOW_CSS } from './enhancedPlusStyle.js';
import { frameCss } from './enhancedFrame.js';
import { isEnhancedPlus } from './uiSkin.js';
import { scopeRules } from './brokerWindow.js';
import { ARENA_TEXT } from '../arena/arenaText.js';
import { ARENA_PAGES, ARENA_BOARDS } from '../arena/arenaBoard.js';
import { repaintKeepingScroll } from './domRepaint.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', `act ${cls}`, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e?.stopPropagation?.(); onPress(); };
  return b;
};
const W = () => ARENA_TEXT.window;
const bannerMark = (p, banner) => {
  p.dataset.banner = banner ?? '';
  const name = ARENA_TEXT.teams.name[banner ?? ''];
  if (name) { p.removeAttribute('aria-hidden'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', name); } else { p.removeAttribute('role'); p.removeAttribute('aria-label'); p.setAttribute('aria-hidden', 'true'); }
  return p;
};
const pennant = (banner, cls = '') => bannerMark(el('span', `aw-pennant${cls ? ` ${cls}` : ''}`), banner);

export const ARENA_SKIN_STYLE_ID = 'arena-window-skin-style';
const KIT_SEL = /\.aw-[a-z]/;
export const arenaSkinCss = () => [ARENA_WINDOW_CSS, scopeRules(frameCss(), (sel) => KIT_SEL.test(sel))].join('\n');
function injectSkin(doc = document) {
  if (isEnhancedPlus() || doc.getElementById?.(ARENA_SKIN_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = ARENA_SKIN_STYLE_ID;
  st.textContent = arenaSkinCss();
  (doc.head ?? doc.body).append(st);
}

/**
 * @param {HTMLElement} host
 * @param {{ board: () => any, act?: (kind: 'watch'|'fight'|'wager'|'queue'|'casual'|'unqueue'|'accept'|'decline'|'spectate'|'replay', data?: any) => ({ ok: boolean, text?: string } | void), page?: string, onExit?: (() => void) | null, }} deps
 */
export function mountArenaWindow(host, deps) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectSkin();
  const exit = () => deps.onExit?.();
  let page = ARENA_PAGES.includes(deps.page ?? '') ? /** @type {string} */ (deps.page) : 'bouts';
  let tierPicked = null;
  let boardPicked = 'pve';
  let wagerOpen = false, wagerSide = null, wagerStake = null;
  let privCode = '';
  let word = null;
  let alive = true;
  let drawn;

  const shell = el('div', 'aw-shell');
  shell.id = 'arena-window';
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', W().title);
  const win = el('div', 'aw-win');
  shell.append(win);
  const head = el('header', 'aw-head');
  const crest = pennant('', 'aw-crest');
  const title = el('div', 'aw-title');
  const sub = el('p', 'aw-sub');
  const note = el('p', 'aw-note');
  note.setAttribute('aria-live', 'polite');
  title.append(el('h2', null, W().title), sub, note);
  const id = el('div', 'aw-id');
  const close = button('aw-close', W().close, exit);
  head.append(crest, title, id, close);
  const tabs = el('nav', 'aw-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', W().title);
  const tabOf = {};
  for (const [i, p] of ARENA_PAGES.entries()) {
    const t = button('aw-tab', W().tabs[p], () => { page = p; wagerOpen = false; render(); });
    t.setAttribute('role', 'tab');
    t.dataset.page = p;
    t.id = `aw-tab-${p}`;
    t.setAttribute('aria-controls', 'aw-page');
    t.setAttribute('aria-keyshortcuts', String(i + 1));
    tabOf[p] = t;
    tabs.append(t);
  }
  const body = el('div', 'aw-body');
  body.setAttribute('role', 'tabpanel');
  body.id = 'aw-page';
  win.append(head, tabs, body);
  host.append(shell);

  const say = (ok, text) => { word = text ? { ok, text } : null; };
  const doAct = (kind, data) => {
    const r = deps.act?.(kind, data);
    if (r && typeof r === 'object') say(!!r.ok, r.text ?? '');
    if (alive) render();
  };
  const press = (a, onPress, cls = '', what = '', { soft = false, quiet = false } = {}) => {
    const wrap = el('span', 'aw-press');
    const b = button(`aw-act${cls ? ` ${cls}` : ''}`, a.label, () => { if (!a.why) onPress(); });
    b.dataset.act = a.act;
    if (a.key) b.dataset.focus = a.key;
    const named = what ? `${a.label} - ${what}` : a.label;
    if (a.why) { b.setAttribute(soft ? 'aria-disabled' : 'disabled', soft ? 'true' : ''); b.setAttribute('title', a.why); b.setAttribute('aria-label', `${named}: ${a.why}`); } else if (what) b.setAttribute('aria-label', named);
    wrap.append(b);
    if (a.why && !quiet) wrap.append(el('span', 'aw-why', a.why));
    return wrap;
  };
  const chip = (text, cls = '') => el('span', `aw-chip${cls ? ` ${cls}` : ''}`, text);

  function renderHead(h) {
    sub.textContent = h.season;
    note.textContent = word?.text ?? '';
    note.className = `aw-note${word?.ok ? ' ok' : ''}`;
    bannerMark(crest, h.banner);
    win.dataset.banner = h.banner ?? '';
    for (const c of [...id.children]) c.remove();
    id.append(el('span', 'aw-name', h.name));
    if (h.title) id.append(chip(h.title, 'aw-titlechip'));
    if (h.banner) id.append(chip(ARENA_TEXT.teams.name[h.banner], `aw-bannerchip b-${h.banner}`));
    if (h.laurel) id.append(chip(W().laurelMark, 'aw-laurel'));
    if (h.rating) id.append(chip(h.rating, 'aw-rating'));
    if (h.rank) id.append(chip(h.rank, `aw-rankchip${h.champion ? ' champ' : ''}`));
    if (Number.isSafeInteger(h.purses) && h.purses > 0) id.append(chip(W().pursesWon(h.purses), 'aw-purse'));
    id.append(el('span', 'aw-rec', h.record));
  }

  function renderBouts(m) {
    const grid = el('div', 'aw-cards');
    for (const c of m.cards) {
      const card = el('section', `aw-card aw-bout-card k-${c.kind}`);
      card.dataset.kind = c.kind;
      const top = el('div', 'aw-cardhead');
      top.append(el('h3', null, c.title), chip(c.state, 'aw-state'));
      card.append(top);
      if (c.tier && c.kind === 'exhibition') card.append(el('p', 'aw-tierline', c.tier));
      if (c.kind === 'exhibition') {
        const vs = el('div', 'aw-versus');
        c.fighters.forEach((f, i) => {
          const box = el('div', `aw-fighter${f.favourite ? ' fav' : ''}`);
          box.dataset.banner = f.banner;
          const nameRow = el('div', 'aw-fname');
          nameRow.append(pennant(f.banner), el('span', 'aw-fn', f.name));
          box.append(nameRow, el('span', 'aw-fbill', f.billing), el('span', 'aw-fkind', f.kind));
          const nums = el('div', 'aw-fnums');
          if (ARENA_TEXT.teams.short[f.banner]) nums.append(chip(ARENA_TEXT.teams.short[f.banner], `aw-bannerchip b-${f.banner}`));
          nums.append(chip(f.record, 'aw-rec-chip'), chip(f.odds, 'aw-odds'));
          if (f.favourite) nums.append(chip(W().favourite, 'aw-fav'));
          box.append(nums);
          vs.append(box);
          if (i === 0) vs.append(el('span', 'aw-vs', W().vs));
        });
        card.append(vs);
        if (c.wager) card.append(el('p', 'aw-wagerline', c.wager));
      }
      if (c.kind === 'ladder' && c.opponents) card.append(el('p', 'aw-opp', c.opponents));
      if (c.kind === 'players' && c.live?.length) {
        const ul = el('ul', 'aw-live');
        for (const b of c.live) {
          const li = el('li', 'aw-liveb');
          li.dataset.kind = b.kind;
          const who = el('div', 'aw-livewho');
          const side = (f) => { const x = el('span', 'aw-livef'); x.append(pennant(f?.banner ?? null), el('span', 'aw-fn', f?.name ?? '')); if (f?.rating != null) x.append(chip(String(f.rating), 'aw-rating')); return x; };
          who.append(side(b.a));
          if (b.b) who.append(el('span', 'aw-vs', W().vs), side(b.b));
          const meta = el('div', 'aw-livemeta');
          meta.append(el('span', 'aw-livet', b.title), chip(b.watching, 'aw-state'));
          const acts = el('div', 'aw-acts');
          for (const a of b.acts) acts.append(press(a, () => doAct(/** @type {any} */ (a.act), { o: b.o }), '', b.b ? `${b.a?.name ?? ''} ${W().vs} ${b.b.name ?? ''}` : `${b.a?.name ?? ''}, ${b.title}`));
          li.append(who, meta, acts);
          ul.append(li);
        }
        card.append(ul);
      }
      if (c.kind === 'challenge' && c.offer) {
        const vs = el('div', 'aw-offer');
        vs.append(pennant(c.offer.banner), el('span', 'aw-fn', c.offer.name));
        if (c.offer.rating != null) vs.append(chip(String(c.offer.rating), 'aw-rating'));
        card.append(vs);
      }
      if (c.kind === 'session' && c.code) {
        const code = el('p', 'aw-privcode');
        const shown = el('span', null, c.code);
        shown.setAttribute('aria-hidden', 'true');
        code.append(shown, el('span', 'aw-sr', `${ARENA_TEXT.online.privCodeLabel}: ${c.code.split('').join(' ')}`));
        card.append(code);
      }
      for (const l of c.lines ?? []) card.append(el('p', 'aw-line', l));
      if (c.acts?.length) {
        const acts = el('div', 'aw-acts');
        for (const a of c.acts) {
          if (a.act === 'wager') acts.append(press(a, () => { wagerOpen = !wagerOpen; wagerSide = null; wagerStake = null; render(); }, wagerOpen ? 'on' : ''));
          else acts.append(press(a, () => doAct(/** @type {any} */ (a.act), a.data ?? { hour: c.hour }), a.act === 'fight' || a.act === 'queue' || a.act === 'accept' || a.act === 'privHost' || a.act === 'privGo' ? 'primary' : '', '', { soft: c.kind === 'session' }));
        }
        card.append(acts);
      }
      if (c.kind === 'session') card.append(...sessionParts(c));
      if (c.kind === 'exhibition' && wagerOpen && !c.acts.find((a) => a.act === 'wager')?.why) card.append(wagerPanel(c));
      grid.append(card);
    }
    body.append(grid);
    if (m.owed > 0) body.append(el('p', 'aw-owed', `${W().owed(m.owed)}.`));
  }
  function sessionParts(c) {
    const O = ARENA_TEXT.online;
    const out = [];
    if (c.members?.length) {
      const ul = el('ul', 'aw-privmembers');
      for (const x of c.members) {
        const li = el('li', `aw-privm${x.red ? ' red' : ''}${x.blue ? ' blue' : ''}${x.me ? ' me' : ''}`);
        const who = el('div', 'aw-privwho');
        who.append(pennant(x.banner), el('span', 'aw-fn', x.name));
        for (const r of x.roles) who.append(chip(r, 'aw-privrole'));
        li.append(who);
        if (x.acts.length) {
          const acts = el('div', 'aw-acts');
          for (const a of x.acts) acts.append(press(a, () => doAct(/** @type {any} */ (a.act), a.data), '', x.name, { soft: true, quiet: true }));
          li.append(acts);
        }
        ul.append(li);
      }
      out.push(ul);
    }
    if (c.results?.length) {
      out.push(el('h4', null, O.privResults));
      const ul = el('ul', 'aw-privresults');
      for (const r of c.results) ul.append(el('li', 'aw-line', r));
      out.push(ul);
    }
    if (c.join) {
      const form = el('div', 'aw-privjoin');
      const label = /** @type {HTMLLabelElement} */ (el('label', 'aw-privlabel', c.join.field));
      const input = /** @type {HTMLInputElement} */ (el('input', 'aw-privinput'));
      input.type = 'text';
      input.id = 'aw-priv-code';
      label.htmlFor = input.id;
      input.value = privCode;
      input.maxLength = 16;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('autocapitalize', 'characters');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('enterkeyhint', 'go');
      input.placeholder = c.join.hint;
      input.dataset.focus = 'aw-priv-code';
      input.addEventListener('input', () => { privCode = input.value.toUpperCase(); });
      const join = () => doAct('privJoin', { code: privCode });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !c.join.why) { e.preventDefault(); join(); } });
      if (c.join.why) input.disabled = true;
      form.append(label, input, press({ act: 'privJoin', label: c.join.label, why: c.join.why, key: 'aw-priv-join' }, join));
      out.push(form);
    }
    return out;
  }
  function wagerPanel(c) {
    const p = el('div', 'aw-wager');
    const sides = el('div', 'aw-wager-sides');
    c.fighters.forEach((f, i) => {
      const b = button(`aw-side${wagerSide === i ? ' on' : ''}`, `${W().back(f.name)} - ${f.odds}`, () => { wagerSide = i; render(); });
      b.dataset.banner = f.banner;
      b.setAttribute('aria-pressed', wagerSide === i ? 'true' : 'false');
      sides.append(b);
    });
    const stakes = el('div', 'aw-stakes');
    for (const s of c.stakes ?? []) {
      const b = button(`aw-stake${wagerStake === s ? ' on' : ''}`, W().gold(s), () => { wagerStake = s; render(); });
      b.setAttribute('aria-pressed', wagerStake === s ? 'true' : 'false');
      stakes.append(b);
    }
    const ready = wagerSide != null && wagerStake != null;
    const place = button('aw-place primary', ready ? ARENA_TEXT.book.wagerOn(wagerStake, c.fighters[wagerSide].name, c.fighters[wagerSide].odds) : W().placeWager, () => {
      if (!ready) return;
      const side = wagerSide, stake = wagerStake;
      wagerOpen = false; wagerSide = null; wagerStake = null;
      doAct('wager', { hour: c.hour, side, stake });
    });
    if (!ready) place.setAttribute('disabled', '');
    p.append(sides, stakes, place);
    return p;
  }

  function renderLadder(m) {
    const wrap = el('div', 'aw-ladder');
    const list = el('ol', 'aw-tiers');
    if (tierPicked == null || !m.tiers[tierPicked]) tierPicked = m.current;
    const shown = tierPicked ?? 0;
    for (const [i, t] of m.tiers.entries()) {
      const item = el('li', 'aw-tierli');
      const row = el('button', `aw-tier${i === shown ? ' on' : ''}`);
      row.setAttribute('type', 'button');
      row.dataset.state = t.state;
      row.setAttribute('aria-pressed', i === shown ? 'true' : 'false');
      row.onclick = (e) => { e?.stopPropagation?.(); tierPicked = i; render(); };
      const pips = el('span', 'aw-pips');
      for (let k = 0; k < 3; k++) { const d = el('i'); if (k < t.won) d.className = 'on'; pips.append(d); }
      const crown = el('i', `crown${t.champion.beaten ? ' on' : ''}`);
      pips.append(crown);
      row.append(el('span', 'aw-tiern', String(t.n)), el('span', 'aw-tiername', t.name), pips, el('span', 'aw-tierstate', W().tierState[t.state]));
      item.append(row);
      list.append(item);
    }
    const t = m.tiers[shown];
    const card = el('section', 'aw-card aw-tiercard');
    card.dataset.state = t.state;
    const top = el('div', 'aw-cardhead');
    top.append(el('h3', null, `${W().cleared(t.n, t.name)}`), chip(W().tierState[t.state], 'aw-state'));
    card.append(top);
    const ul = el('ul', 'aw-tierbouts');
    for (const b of t.bouts) {
      const li = el('li', `aw-tb${b.won ? ' won' : ''}${b.next ? ' next' : ''}`);
      li.append(el('span', 'aw-tbl', b.label), el('span', 'aw-tbo', b.opponents), el('span', 'aw-tbm', b.won ? W().beaten : b.next ? W().nextFight : ''));
      ul.append(li);
    }
    const ch = el('li', `aw-tb champ${t.champion.beaten ? ' won' : ''}${t.champion.next ? ' next' : ''}`);
    ch.append(el('span', 'aw-tbl', t.champion.label), el('span', 'aw-tbo', t.champion.opponents), el('span', 'aw-tbm', t.champion.beaten ? W().beaten : t.champion.next ? W().nextFight : ''));
    ul.append(ch);
    card.append(ul, el('p', 'aw-line', W().tierPurse(t.purse, t.champPurse)), el('p', 'aw-line aw-gives', W().titleGiven(t.title)));
    if (t.beasts) card.append(el('p', 'aw-line aw-warn', W().beastTier));
    if (t.free) card.append(el('p', 'aw-line aw-warn', W().meleeTier));
    if (!m.waiting) {
      const titles = el('div', 'aw-titles');
      titles.append(el('h4', null, W().yourTitles));
      if (m.titles.length) { const row = el('div', 'aw-chips'); for (const x of m.titles) row.append(chip(x, 'aw-titlechip')); titles.append(row); } else titles.append(el('p', 'aw-line', W().noTitles));
      card.append(titles);
    }
    if (m.online) card.append(el('p', 'aw-line aw-online', m.online));
    wrap.append(list, card);
    body.append(wrap);
  }

  function table(cols, rows, pinned, { points = false, heads = null } = {}) {
    const ranked = !heads;
    const lead = heads ?? [W().rank, W().name];
    const t = el('table', 'aw-table');
    const thead = el('thead');
    const hr = el('tr');
    for (const [i, c] of [...lead, ...cols].entries()) { const th = el('th', i - lead.length >= 2 ? 'opt' : i === lead.length - 1 ? 'aw-nm' : ranked && i === 0 ? 'aw-rank' : null, c); th.setAttribute('scope', 'col'); hr.append(th); }
    thead.append(hr);
    const tb = el('tbody');
    const row = (r) => {
      const tr = el('tr', `aw-row${r.you ? ' you' : ''}`);
      if (r.banner) tr.dataset.banner = r.banner;
      const nm = el('td', 'aw-nm');
      const who = el('span', 'aw-who');
      who.append(pennant(r.banner), el('span', 'aw-n', r.name));
      if (r.home) who.append(el('span', 'aw-home', r.home));
      nm.append(who);
      if (ranked) tr.append(el('td', 'aw-rank', String(r.rank)));
      tr.append(nm);
      const cells = points ? [r.title ?? W().noTitle, W().wl(r.wins, r.losses), String(r.points)] : r.cells;
      cells.forEach((c, i) => tr.append(el('td', i >= 2 ? 'opt' : null, c)));
      return tr;
    };
    for (const r of rows) tb.append(row(r));
    if (pinned) {
      const gap = el('tr', 'aw-gap');
      const td = el('td', null, '...');
      td.setAttribute('colspan', String(cols.length + lead.length));
      gap.append(td);
      tb.append(gap, row(pinned));
    }
    t.append(thead, tb);
    return t;
  }
  function renderTeam(m) {
    const T = ARENA_TEXT.teams;
    const st = el('section', 'aw-card aw-season');
    const top = el('div', 'aw-cardhead');
    top.append(el('h3', null, W().standingHead), chip(m.seasonName ?? W().seasonShort(m.season), 'aw-state'));
    st.append(top);
    const split = el('div', 'aw-split');
    split.setAttribute('role', 'img');
    split.setAttribute('aria-label', T.standing(m.standings.red, m.standings.blue));
    const red = el('div', 'aw-split-red');
    red.style.width = `${(m.standings.redShare * 100).toFixed(1)}%`;
    split.append(red, el('div', 'aw-split-mid'));
    const nums = el('div', 'aw-split-nums');
    const side = (b, n) => { const s = el('span', `aw-split-n b-${b}`); s.append(pennant(b), el('span', null, `${T.short[b]} ${n}`)); if (m.laurel === b) s.append(chip(W().laurelMark, 'aw-laurel')); return s; };
    nums.append(side('red', m.standings.red), side('blue', m.standings.blue));
    st.append(nums, split);
    for (const l of m.lines) st.append(el('p', 'aw-line', l));
    if (m.laurelYou) st.append(el('p', 'aw-line aw-gives', T.laurelYou));
    body.append(st);
    if (m.joined) {
      const b = m.banners.find((x) => x.banner === m.joined);
      body.append(bannerCard(b, true));
      const mine = el('div', 'aw-stats');
      for (const [k, v] of [[W().yourPoints, String(m.given)], [W().yourWins, String(m.boutsFor)]]) { const s = el('div', 'aw-stat'); s.append(el('span', 'k', k), el('span', 'v', v)); mine.append(s); }
      body.append(mine);
      const rost = el('section', 'aw-card aw-roster');
      rost.append(el('h3', null, W().rosterHead(b.name)));
      rost.append(table([...ARENA_TEXT.window.cols.pve.slice(0, 1), ARENA_TEXT.window.cols.pve[2], W().pointsCol], b.rows, b.pinned, { points: true }));
      body.append(rost);
    } else {
      const two = el('div', 'aw-cards aw-two');
      for (const b of m.banners) two.append(bannerCard(b, false));
      body.append(two);
    }
  }
  function bannerCard(b, mine) {
    const card = el('section', `aw-card aw-bannercard${mine ? ' mine' : ''}`);
    card.dataset.banner = b.banner;
    const top = el('div', 'aw-bannerhead');
    top.append(pennant(b.banner, 'aw-flag'));
    const words = el('div', 'aw-bannerwords');
    words.append(el('h3', null, b.name), el('p', 'aw-motto', b.motto));
    top.append(words);
    if (b.laurel) top.append(chip(W().laurelMark, 'aw-laurel'));
    card.append(top, el('p', 'aw-line', b.lore));
    if (!mine) {
      const best = el('ol', 'aw-mini');
      for (const r of b.rows.slice(0, 3)) { const li = el('li'); li.append(el('span', 'aw-n', r.name), el('span', 'aw-pts', String(r.points))); best.append(li); }
      card.append(best);
    }
    return card;
  }

  function renderBoards(m) {
    const bar = el('div', 'aw-subtabs');
    for (const k of ARENA_BOARDS) {
      const b = button(`aw-subtab${k === boardPicked ? ' on' : ''}`, m[k].title, () => { boardPicked = k; render(); });
      b.setAttribute('aria-pressed', k === boardPicked ? 'true' : 'false');
      b.dataset.board = k;
      bar.append(b);
    }
    body.append(bar);
    const bd = m[boardPicked];
    const card = el('section', `aw-card aw-board b-${boardPicked}`);
    card.append(el('h3', null, bd.title), el('p', 'aw-boardsub', bd.sub));
    if (bd.champion) card.append(el('p', 'aw-line aw-gives aw-champline', bd.champion));
    if (bd.rows.length) card.append(table(bd.cols, bd.rows, bd.pinned, { heads: bd.heads ?? null }));
    if (bd.empty) card.append(el('p', 'aw-empty', bd.empty));
    body.append(card);
    if (boardPicked === 'fast' && m.hall) body.append(hallCard(m.hall));
  }
  function hallCard(h) {
    const card = el('section', 'aw-card aw-hall');
    card.append(el('h3', null, h.title), el('p', 'aw-boardsub', h.sub));
    if (h.rows.length) {
      const ol = el('ol', 'aw-mini aw-hallrows');
      for (const r of h.rows) { const li = el('li', r.you ? 'you' : null); li.append(el('span', 'aw-n', r.name), el('span', 'aw-pts', r.season)); ol.append(li); }
      card.append(ol);
    }
    if (h.empty) card.append(el('p', 'aw-empty', h.empty));
    return card;
  }

  function renderRecords(m) {
    if (m.online) body.append(el('p', 'aw-line aw-online', m.online));
    const stats = el('div', 'aw-stats');
    for (const s of m.stats) { const t = el('div', 'aw-stat'); t.append(el('span', 'k', s.k), el('span', 'v', s.v)); stats.append(t); }
    body.append(stats);
    if (m.titles.length) { const row = el('div', 'aw-chips'); for (const x of m.titles) row.append(chip(x, 'aw-titlechip')); body.append(row); }
    const card = el('section', 'aw-card aw-history');
    card.append(el('h3', null, W().lastBouts));
    if (!m.bouts.length) card.append(el('p', 'aw-empty', m.empty));
    const ol = el('ol', 'aw-bouts');
    for (const b of m.bouts) {
      const li = el('li', `aw-bout${b.won ? ' won' : b.draw ? ' draw' : ' lost'}`);
      li.dataset.banner = b.banner ?? '';
      const res = chip(b.result, `aw-res ${b.won ? 'won' : b.draw ? 'draw' : 'lost'}`);
      const what = el('div', 'aw-boutwhat');
      what.append(el('span', 'aw-bo', b.opp), el('span', 'aw-bt', `${b.tier}${b.label ? ` - ${b.label}` : ''}${b.how ? `, ${b.how}` : ''}`));
      const tail = el('div', 'aw-bouttail');
      if (b.when) tail.append(el('span', 'aw-bd', b.when));
      if (b.purse > 0) tail.append(el('span', 'aw-bp', W().gold(b.purse)));
      if (b.points > 0) tail.append(el('span', 'aw-bpts', W().pointsWord(b.points)));
      li.append(res, what, tail);
      if (b.replay) { const acts = el('div', 'aw-boutacts'); acts.append(press(b.replay, () => doAct('replay', { i: b.replay.i }), '', `${b.opp}, ${b.when}`)); li.append(acts); }
      ol.append(li);
    }
    card.append(ol);
    body.append(card);
    const wag = el('section', 'aw-card aw-wagers');
    wag.append(el('h3', null, W().wagersHead));
    if (!m.wagers.length) wag.append(el('p', 'aw-empty', W().noWagers));
    const ul = el('ul', 'aw-wagerlist');
    for (const w of m.wagers) { const li = el('li', `aw-wl s-${w.status}`, w.text); ul.append(li); }
    wag.append(ul);
    body.append(wag);
  }

  function renderRules(m) {
    const wrap = el('div', 'aw-rules');
    for (const s of m) {
      const sec = el('section', 'aw-card aw-rule');
      sec.append(el('h3', null, s.head));
      const ul = el('ul');
      for (const l of s.lines) ul.append(el('li', null, l));
      sec.append(ul);
      wrap.append(sec);
    }
    body.append(wrap);
  }

  const said = (m) => { try { return JSON.stringify(m); } catch { return undefined; } };
  function render(m = deps.board()) {
    if (!alive) return;
    drawn = said(m);
    renderHead(m.header);
    for (const [p, t] of Object.entries(tabOf)) { t.setAttribute('aria-selected', p === page ? 'true' : 'false'); t.classList.toggle('on', p === page); t.setAttribute('tabindex', p === page ? '0' : '-1'); }
    body.dataset.page = page;
    body.setAttribute('aria-labelledby', tabOf[page].id);
    repaintKeepingScroll(win, () => {
      for (const c of [...body.children]) c.remove();
      ({ bouts: () => renderBouts(m.bouts), ladder: () => renderLadder(m.ladder), team: () => renderTeam(m.team), boards: () => renderBoards(m.boards), records: () => renderRecords(m.records), rules: () => renderRules(m.rules) })[page]();
    }, { focus: true });
  }
  render();
  function refresh() {
    if (!alive) return false;
    const m = deps.board();
    const now = said(m);
    if (now !== undefined && now === drawn) return false;
    render(m);
    return true;
  }

  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTextEntryTarget(e.target) && e.key !== 'Escape') return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit(); return; }
    const n = /^Digit([1-6])$/.exec(e.code ?? '');
    if (n) { e.preventDefault(); e.stopPropagation(); page = ARENA_PAGES[Number(n[1]) - 1]; wagerOpen = false; render(); tabOf[page]?.focus?.(); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target?.getAttribute?.('role') === 'tab') {
      e.preventDefault();
      const i = ARENA_PAGES.indexOf(page);
      page = ARENA_PAGES[(i + (e.key === 'ArrowRight' ? 1 : ARENA_PAGES.length - 1)) % ARENA_PAGES.length];
      wagerOpen = false; render(); tabOf[page]?.focus?.();
    }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.aw-win', exit);
  return {
    repaint: () => render(),
    refresh,
    page: () => page,
    unmount() {
      if (!alive) return;
      alive = false;
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      shell.remove();
    },
  };
}
