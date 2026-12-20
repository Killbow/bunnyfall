import { itemLine, linePicture, markItemFrame, wearBar, itemBriefLines, questWord } from './enhancedInventory.js';
import { lockRefuses, lockedText } from '../items/itemLock.js';
import { setLines } from '../items/sigilSets.js';
import { letterWorthLine } from '../items/walletItem.js';
import { isStolen, stolenTag, stolenLine } from '../justice/stolenGoods.js';
import { SLOT_BOX } from './iconFit.js';
import { fittedImg } from './textureCanvas.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { overlayAction, isTextEntryTarget } from './input.js';
import { landingTiles } from './landingTiles.js';
import { virtualRows } from './virtualRows.js';
import { TABS, tabAccepts } from './nativeInventory.js';
import { TRADE_ITEMS_MAX } from '../net/wire.js';
import { TRADE_RANGE_M } from '../net/tradeSession.js';
import { t } from './textManager.js';

const TAB_LABEL = Object.freeze({ weapons: 'Weapons & Armor', magic: 'Magic Items', clothing: 'Clothing & Misc', ingredients: 'Ingredients' });
const STYLE_ID = 'dagger-ptrade-style';
const PTRADE_CSS = `
@media (min-width: 1101px) { .ptrade-shell .packlists { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.ptrade-shell .goldbox { display: flex; align-items: center; gap: 8px; padding: 8px 4px; }
.ptrade-shell input { font: inherit; }   /* AUDIT DROPS F1: every form control, the stack-quantity field included - a control falls to the browser's face unless told */
.ptrade-shell .goldbox input { width: 110px; background: #0e1013; color: var(--bone, var(--ui-text)); border: 1px solid var(--iron, var(--ui-line));
  border-radius: 3px; padding: 4px 6px; font: inherit; }
.ptrade-shell .lockmark { font-size: var(--ui-fs-xs, 12px); padding: 2px 8px; border-radius: 3px; background: var(--iron, var(--ui-line)); color: var(--dim, var(--ui-text-dim)); }
.ptrade-shell .lockmark.on { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
.ptrade-shell .ptrade-note { margin: 0; padding: 6px 4px; font-size: 12.5px; color: var(--dim, var(--ui-text-dim)); flex: 1 1 100%; }
.ptrade-shell .itemrow.staged { outline: 1px solid var(--brass, var(--ui-accent)); }
.ptrade-shell .trade-detail-info .ptrade-stolen { color: #e3a08f; }   /* AUDIT RPT1026 C4: the market's stolen tone (enhancedPlusStyle.js .market-stolen) */
/* CARD-FIT U4 (the card audit): THE STRIP IS BOUNDED. A set piece's words ran it to 2,174 px on a phone - the three
   lists fell to nothing and Offer and Close under the window's foot. Its words scroll in a box of their own and the
   buttons stay in the row; on a narrow screen the buttons wrap under the words rather than squeeze them a word a line. */
.ptrade-shell .trade-detail-info { max-height: min(30dvh, 180px); overflow-y: auto; overscroll-behavior: contain; }
.ptrade-shell .trade-detail-info ul.rarity { list-style: none; margin: 4px 0 0; padding: 0; font-size: 12.5px; line-height: 1.4; color: #d8cfae; }
@media (max-width: 640px) { .ptrade-shell .trade-detail { flex-wrap: wrap; } .ptrade-shell .trade-detail-info { flex: 1 1 calc(100% - 96px); } }
`;
function injectPtradeStyle() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID; s.textContent = PTRADE_CSS;
  (document.head ?? document.body).append(s);
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function mountEnhancedPlayerTrade(hostEl, { session, deps }) {
  injectEnhancedStyle(); injectEnhancedFonts(); injectPtradeStyle();
  let tab = 'weapons';
  let selected = null;
  let note = '';
  let closing = null;
  let alive = true;
  const DOUBLE_MS = 500;
  let lastClick = { item: null, t: 0 };

  const entries = () => session.mine.entries;
  const stagedSet = () => new Set(entries().map((e) => e.item));
  const say = (t) => { note = t ?? ''; };

  let quiet = false;
  const acting = (f) => { quiet = true; try { return f(); } finally { quiet = false; } };
  const applyOffer = (next, gold = session.mine.gold) => {
    const r = acting(() => session.setOffer(next, gold));
    say(r.ok ? '' : r.why);
    render();
  };
  const stage = (item, count = null) => {
    if (session.phase !== 'open' || session.myConfirm) return;
    if (entries().length >= TRADE_ITEMS_MAX) { say(`At most ${TRADE_ITEMS_MAX} items in one trade.`); render(); return; }
    if (lockRefuses(item, 'trade')) { say(lockedText(itemLine(item, deps.entity).name)); render(); return; }
    const n = count ?? Math.max(1, item.stackCount ?? 1);
    applyOffer([...entries(), { item, count: n }]);
  };
  const unstage = (item) => { if (session.phase === 'open' && !session.myConfirm) applyOffer(entries().filter((e) => e.item !== item)); };

  const tiles = landingTiles((line, landed) => {
    const pic = linePicture(line, { box: SLOT_BOX.row, onReady: landed });
    if (pic) {
      const tile = el('span', 'tile has-icon'); tile.append(fittedImg(pic)); tile.title = line.name; return tile;
    }
    const tile = el('span', 'tile', line.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
    tile.title = line.name; return tile;
  }, { alive: () => alive });
  const itemTile = (line) => tiles.tile(line);
  let lists = [];
  const keepList = (v) => { lists.push(v); return v; };
  const dropLists = () => { for (const v of lists) v.dispose(); lists = []; };
  const syncLists = (opts) => { for (const v of lists) v.sync(opts); };
  const rowSizes = new Map();
  const fill = (list, items, build, key) => { let sizes = rowSizes.get(key); if (!sizes) rowSizes.set(key, (sizes = new WeakMap())); return keepList(virtualRows(list, items, build, { sizes })); };

  const row = (item, side, count = null) => {
    const line = itemLine(item, deps.entity);
    const b = markItemFrame(el('button', 'itemrow'), item);
    b._tradeItem = item;
    const tile = itemTile(line);
    const bar = wearBar(item);
    if (bar) { tile.append(bar); b.classList.add('hasbar'); }
    b.append(tile);
    const mid = el('span', 'itemname');
    const n = count ?? (line.stack || 0);
    mid.append(el('span', null, line.name + (n > 1 ? ` ×${n}` : '')));
    const sub = [letterWorthLine(item), line.material, line.word, line.quest != null ? questWord() : null, isStolen(item) ? stolenTag() : null].filter(Boolean).join(' · ');
    if (sub) mid.append(el('small', null, sub));
    b.append(mid, el('span', 'itemwt', `${line.weight.toFixed(2)} kg`));
    b.title = [line.name, letterWorthLine(item), ...itemBriefLines(item, deps, { worn: true }), ...setLines(item).slice(1)].filter(Boolean).join('\n');
    if (selected?.item === item) b.classList.add('picked');
    if (side === 'offer') b.classList.add('staged');
    b.onclick = (e) => {
      if (lastClick.item === item && e.timeStamp - lastClick.t <= DOUBLE_MS) {
        lastClick = { item: null, t: 0 }; selected = null;
        if (side === 'pack') stage(item); else if (side === 'offer') unstage(item); else render();
        return;
      }
      lastClick = { item, t: e.timeStamp };
      selected = { item, side }; render();
    };
    return b;
  };

  const lockMark = (on, label) => el('span', `lockmark${on ? ' on' : ''}`, `${label}${on ? t('trade.player.lockedSuffix', ' - locked') : ''}`);

  const packCol = () => {
    const col = el('section', 'packcol');
    const tabs = el('div', 'packtabs');
    for (const t of TABS) { const b = el('button', `packtab${t === tab ? ' on' : ''}`, TAB_LABEL[t]); b.onclick = () => { tab = t; render(); }; tabs.append(b); }
    col.append(tabs);
    const list = el('div', 'remotelist');
    col.append(list);
    const staged = stagedSet();
    const worn = (it) => it.equipSlot != null;
    const items = (deps.items() ?? []).filter((it) => !worn(it) && !staged.has(it) && tabAccepts(it, tab));
    if (!items.length) list.append(el('p', 'packempty', t('trade.player.nothingFits', 'Nothing here fits this page.')));
    else fill(list, items, (it) => row(it, 'pack'), 'pack');
    return col;
  };

  const offerCol = () => {
    const col = el('section', 'packcol packremote');
    const head = el('div', 'remotehead'); const who = el('div', 'remotewho');
    who.append(el('h3', null, t('trade.player.yourOffer', 'Your offer')), el('p', 'meta', `${entries().length} item${entries().length === 1 ? '' : 's'}`));
    head.append(who, lockMark(session.myLock, 'You'));
    col.append(head);
    const list = el('div', 'remotelist');
    col.append(list);
    if (!entries().length) list.append(el('p', 'packempty', t('trade.player.offerHint', 'Double-click an item to offer it.')));
    else fill(list, entries(), (e) => row(e.item, 'offer', e.count), 'offer');
    const gold = el('div', 'goldbox');
    const input = el('input'); input.type = 'number'; input.min = '0'; input.max = String(deps.gold()); input.value = String(session.mine.gold);
    input.disabled = session.phase !== 'open' || session.myConfirm;
    const commit = () => { input.blur(); const v = Math.max(0, Math.floor(Number(input.value) || 0)); if (v !== session.mine.gold) applyOffer(entries(), v); };
    input.onchange = commit;
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } };
    gold.append(el('span', 'meta', t('trade.player.gold', 'Gold')), input, el('span', 'meta', `of ${deps.gold()}`));
    col.append(gold);
    return col;
  };

  const theirCol = () => {
    const col = el('section', 'packcol packremote');
    const head = el('div', 'remotehead'); const who = el('div', 'remotewho');
    const n = session.theirs.items.length;
    who.append(el('h3', null, `${session.peerName}'s offer`), el('p', 'meta', `${n} item${n === 1 ? '' : 's'}`));
    head.append(who, lockMark(session.theirLock, session.peerName));
    col.append(head);
    const list = el('div', 'remotelist');
    col.append(list);
    if (!n) list.append(el('p', 'packempty', t('trade.player.nothingOffered', 'Nothing offered yet.')));
    else fill(list, session.theirs.items, (it) => row(it, 'theirs'), 'theirs');
    col.append(el('div', 'goldbox', `Gold: ${session.theirs.gold}`));
    return col;
  };

  const detail = () => {
    if (!selected) return null;
    const line = itemLine(selected.item, deps.entity);
    const bar = el('div', 'trade-detail'); bar.append(itemTile(line));
    const info = el('div', 'trade-detail-info');
    info.append(el('h4', null, line.name + (line.stack ? ` ×${line.stack}` : '')));
    const bits = [letterWorthLine(selected.item), line.material, line.word, `${line.weight.toFixed(2)} kg`];
    if (line.damage != null) bits.push(`Damage ${line.damage}`);
    if (line.armour != null) bits.push(`Armour ${line.armour}`);
    if (line.armorType != null) bits.push(`${line.armorType} armor`);
    for (const t of line.survival ?? []) bits.push(t);
    info.append(el('p', 'meta', bits.filter(Boolean).join(' · ')));
    if (isStolen(selected.item)) info.append(el('p', 'meta ptrade-stolen', stolenLine()));
    const powers = itemBriefLines(selected.item, deps, { worn: true });
    if (powers.length) {
      const ul = el('ul', 'rarity');
      for (const p of powers) ul.append(el('li', null, p));
      const tiers = setLines(selected.item).slice(1);
      if (tiers.length) ul.title = tiers.join('\n');
      info.append(ul);
    }
    bar.append(info);
    const stack = Math.max(1, selected.item.stackCount ?? 1);
    if (selected.side === 'pack' && session.phase === 'open' && !session.myConfirm) {
      let qty = null;
      if (stack > 1) { qty = el('input'); qty.type = 'number'; qty.min = '1'; qty.max = String(stack); qty.value = String(stack); qty.style.width = '64px'; bar.append(qty); }
      const b = el('button', 'act primary', t('trade.player.offer', 'Offer')); b.onclick = () => { const it = selected.item; selected = null; stage(it, qty ? Math.min(stack, Math.max(1, Math.floor(Number(qty.value) || 1))) : null); }; bar.append(b);
    } else if (selected.side === 'offer' && session.phase === 'open' && !session.myConfirm) {
      const b = el('button', 'act', t('trade.player.remove', 'Remove')); b.onclick = () => { const it = selected.item; selected = null; unstage(it); }; bar.append(b);
    }
    const c = el('button', 'act', t('trade.player.close', 'Close')); c.onclick = () => { selected = null; render(); }; bar.append(c);
    return bar;
  };

  const footer = () => {
    const bar = el('div', 'remoteacts trade-footer');
    const status = session.phase === 'committing' ? t('trade.player.exchanging', 'Exchanging goods...')
      : session.phase === 'done' || session.phase === 'cancelled' ? (session.lastMessage || '')
        : session.withdrawing ? `Canceling. Waiting for ${session.peerName} to answer...`
        : session.bothLocked ? t('trade.player.bothLocked', 'Both locked. Press Confirm to finish, or change your offer to reopen.')
          : session.myLock ? `Locked. Waiting for ${session.peerName} to lock...`
            : `Any change to either offer unlocks both sides. Stay within ${TRADE_RANGE_M} m of ${session.peerName}.`;
    bar.append(el('p', 'ptrade-note', note || status));
    const open = session.phase === 'open';
    const cancel = el('button', 'act', open ? t('trade.player.cancelTrade', 'Cancel trade') : t('trade.player.close', 'Close'));
    cancel.disabled = session.phase === 'committing' || session.withdrawing;
    cancel.onclick = () => (open ? session.cancel() : deps.onExit());
    bar.append(cancel);
    const lock = el('button', 'act', session.myLock ? t('trade.player.unlock', 'Unlock') : t('trade.player.lock', 'Lock'));
    lock.disabled = !open || session.myConfirm || (!session.myLock && !session.hasContent);
    lock.onclick = () => { const r = acting(() => (session.myLock ? session.unlock() : session.lock())); say(r.ok ? '' : (r.why ?? '')); render(); };
    const confirm = el('button', 'act primary', session.myConfirm ? t('trade.player.confirmed', 'Confirmed') : t('trade.player.confirm', 'Confirm'));
    confirm.disabled = !open || !session.bothLocked || session.myConfirm;
    confirm.onclick = () => { const r = acting(() => session.confirm()); say(r.ok ? '' : (r.why ?? '')); render(); };
    bar.append(lock, confirm);
    return bar;
  };

  function render() {
    if (!alive || quiet) return;
    const prev = Array.from(hostEl.querySelectorAll('.packcol')).map((c) => c.scrollTop);
    const focusedGold = document.activeElement?.tagName === 'INPUT' && hostEl.contains(document.activeElement);
    if (focusedGold) return;
    dropLists();
    tiles.clear();
    hostEl.innerHTML = '';
    const shell = el('div', 'px-home px-over trade-shell ptrade-shell');
    const win = el('div', 'px-win trade-win');
    for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));
    const head = el('header', 'sb-top'); const who = el('div', 'sb-who');
    who.append(el('h2', null, `Trade with ${session.peerName}`));
    head.append(el('span', 'sb-spacer'), who);
    win.append(head);
    const body = el('div', 'px-body trade-body'); const lists = el('div', 'packlists');
    lists.append(packCol(), offerCol(), theirCol());
    body.append(lists);
    const d = detail(); if (d) body.append(d);
    win.append(body, footer());
    shell.append(win); hostEl.append(shell);
    syncLists({ draw: false });
    hostEl.querySelectorAll('.packcol').forEach((c, i) => { if (prev[i] != null) c.scrollTop = prev[i]; });
    syncLists();
    if (session.isOver && !closing) closing = setTimeout(() => deps.onExit(), session.phase === 'done' ? 1400 : 600);
  }

  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') {
      if (isTextEntryTarget(e.target)) { e.target.blur?.(); e.preventDefault(); return; }
      e.preventDefault(); e.stopImmediatePropagation();
      if (session.phase === 'open') session.cancel(); else if (session.isOver) deps.onExit();
    }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const onResize = () => syncLists({ remeasure: true });
  globalThis.addEventListener?.('resize', onResize);
  render();
  return {
    repaint: render,
    unmount() {
      alive = false; if (closing) clearTimeout(closing);
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      globalThis.removeEventListener?.('resize', onResize);
      dropLists(); tiles.clear();
    },
  };
}
