// @ts-check
import { goldText, wearOf, wearText } from '../net/marketLaw.js';
import { vendorSearch, VENDOR_LISTING_S } from '../net/vendorLaw.js';
import { accountRefusalText } from '../net/accountClient.js';
import { vendorStatsNode, injectVendorStatsCss } from './vendorTab.js';
import { isStolen, stolenTag } from '../justice/stolenGoods.js';
import { pictureNode } from './menuGlyphs.js';
import { t } from './textManager.js';

export const VENDOR_PAGE_SECTIONS = Object.freeze([Object.freeze(['vendor', 'Vendor'])]);
export const VENDOR_PAGE_FRESH_MS = 30_000;
export const VENDOR_PAGE_TEXT = Object.freeze({
  noTraders: 'You have no trader. Place one in a home you own (Decorate, Catalog, Vendors), then make it the "Hired trader" station.',
  noStock: 'Nothing is up for sale. Click your trader in its home to put up a piece from your pack.',
  noSales: 'Your traders have sold nothing yet.',
  noneFound: 'No trader in that region has anything for sale.',
  noMatch: 'No trader\'s goods match that search.',
  cold: 'The counting-house is not answering. Your traders can\'t be checked right now.',
  reading: 'Asking after your traders...',
  takings: (g) => (g > 0 ? `Takings waiting: ${goldText(g)}` : t('vendor.page.noTakings', 'No takings waiting.')),
  look: 'Click a piece to see its stats.',
  stays: `A piece stays with a trader for ${Math.round(VENDOR_LISTING_S / 86_400)} days, then comes back to you.`,
});

let _provider = /** @type {any} */ (null);
export function setVendorPage(p) { _provider = p ?? null; }
export const vendorPageShown = () => { try { return !!_provider && _provider.shown() === true; } catch { return false; } };

const _st = {
  mine: /** @type {any} */ (null), mineAt: -Infinity, mineErr: /** @type {string|null} */ (null), mineBusy: false,
  region: /** @type {number|null} */ (null), found: /** @type {any} */ (null), foundFor: /** @type {number|null} */ (null), foundBusy: false,
  query: '', picked: /** @type {string|null} */ (null), word: /** @type {{ ok: boolean, text: string }|null} */ (null), busy: false,
};
export function resetVendorPage() {
  Object.assign(_st, { mine: null, mineAt: -Infinity, mineErr: null, mineBusy: false, region: null, found: null, foundFor: null, foundBusy: false, query: '', picked: null, word: null, busy: false });
}

const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
const leftText = (expiresAt) => {
  const left = Math.max(0, Number(expiresAt) - Date.now() / 1000);
  return left >= 86_400 ? `${Math.floor(left / 86_400)}d left` : `${Math.max(1, Math.ceil(left / 3600))}h left`;
};
const agoText = (at) => {
  const s = Math.max(0, Date.now() / 1000 - Number(at));
  return s < 3600 ? `${Math.max(1, Math.round(s / 60))}m ago` : s < 86_400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86_400)}d ago`;
};

const VENDOR_PAGE_CSS = `/* HOME-VENDOR: the Stores' list rows (PROF_CSS .prof-smelt) - name, its line, the button; the Plus palette */
.vendor-rows { display: flex; flex-direction: column; gap: 0; margin: 2px 0 6px; }
.vendor-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 10px; padding: 6px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--ui-accent) 18%, transparent); font-size: var(--ui-fs-sm, 14px); color: #d9cfbd; text-align: left; }
.vendor-row b { grid-column: 1; grid-row: 1; color: #efe0b8; font-weight: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vendor-row .vendor-meta { grid-column: 1; grid-row: 2; font-size: var(--ui-fs-xs, 12px); color: #9d917d; }
.vendor-row .act { grid-column: 2; grid-row: 1 / span 2; }
.vendor-price { color: var(--ui-accent-hi); }
.vendor-pic { vertical-align: middle; margin-right: 8px; image-rendering: pixelated; }   /* MENU-ORDER: the piece's own picture */
.vendor-word { margin: 6px 0; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); } .vendor-word.bad { color: #e59a8e; }
.vendor-takings, .vendor-waypoint { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
.vendor-line { margin: 4px 0; font-size: var(--ui-fs-sm, 14px); color: #efe0b8; text-align: left; }
.vendor-takings .vendor-line, .vendor-waypoint .vendor-line { flex: 1 1 0; min-width: 0; }
.vendor-sum { margin: 6px 0 2px; font-size: 13px; color: #b9ab93; text-align: left; }
.vendor-look { cursor: pointer; } .vendor-look:hover b { color: var(--ui-accent-hi); }
.vendor-look.on { background: color-mix(in srgb, var(--ui-accent) 10%, transparent); box-shadow: inset 2px 0 0 var(--brass, #c08a3e); padding-left: 8px; }
.vendor-row .vendor-rowstats { grid-column: 1 / -1; grid-row: 3; }
@media (pointer: coarse) { .vendor-row { min-height: 40px; } }`;
function injectVendorCss() {
  if (typeof document === 'undefined' || document.getElementById?.('vendor-page-css')) return;
  const st = document.createElement('style');
  st.id = 'vendor-page-css';
  st.textContent = VENDOR_PAGE_CSS;
  document.head?.append(st);
}

/**
 * @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: (tag: string, cls?: string|null, text?: string|null) => any, divider: (t: string) => any }} kit
 */
export function drawVendorPage(detail, rerender, kit) {
  const p = _provider;
  if (!p) return;
  const { el, divider } = kit;
  injectVendorCss();
  injectVendorStatsCss();
  const btn = (cls, text, onPress, disabled = false) => {
    const b = el('button', `act ${cls}`, text);
    b.type = 'button';
    b.disabled = disabled || _st.busy;
    b.onclick = (e) => { e?.stopPropagation?.(); onPress(); };
    return b;
  };
  const nameOf = (it) => safe(() => p.nameOf(it), t('vendor.page.aPiece', 'a piece')) || t('vendor.page.aPiece', 'a piece');
  const townOf = (map) => safe(() => p.townOf(map), t('vendor.page.aTown', 'a town')) || t('vendor.page.aTown', 'a town');
  const named = (item) => {
    const n = el('b', null, nameOf(item));
    const pic = pictureNode(safe(() => p.picture?.(item, rerender), null), el, 'vendor-pic');
    if (pic) { if (n.prepend) n.prepend(pic); else n.append(pic); }
    return n;
  };
  const act = async (start) => {
    if (_st.busy) return;
    _st.busy = true; rerender();
    let r = null;
    try { r = await start(); } catch { r = { ok: false, text: accountRefusalText('server') }; }
    _st.busy = false;
    _st.word = { ok: !!r?.ok, text: r?.text ?? '' };
    // Any act marks my traders stale, so the next draw reads them again.
    _st.mineAt = -Infinity;
    rerender();
  };

  const lookable = (row, key, item) => {
    const open = _st.picked === key;
    row.classList?.add?.('vendor-look');
    if (open) row.classList?.add?.('on');
    const name = row.querySelector?.('b');
    if (name) { name.setAttribute?.('role', 'button'); name.setAttribute?.('aria-expanded', open ? 'true' : 'false'); name.title = open ? t('vendor.page.hideStats', 'Hide its stats') : t('vendor.page.showStats', 'Show its stats'); }
    row.onclick = (e) => { if (e?.target?.closest?.('button')) return; _st.picked = open ? null : key; rerender(); };
    if (open) {
      let stats = null;
      try { stats = p.stats?.(item) ?? null; } catch { stats = null; }
      const look = vendorStatsNode(stats, el);
      if (look) { look.classList?.add?.('vendor-rowstats'); row.append(look); }
    }
  };
  if (!_st.mineBusy && Date.now() - _st.mineAt > VENDOR_PAGE_FRESH_MS) {
    _st.mineBusy = true;
    Promise.resolve(safe(() => p.mine(), null)).then((r) => {
      _st.mineBusy = false; _st.mineAt = Date.now();
      if (r?.ok) { _st.mine = r.data; _st.mineErr = null; } else _st.mineErr = r?.error ?? 'server';
      rerender();
    }, () => { _st.mineBusy = false; _st.mineAt = Date.now(); _st.mineErr = 'offline'; rerender(); });
  }
  if (_st.region == null) _st.region = safe(() => p.regionHere(), null) ?? 0;
  if (!_st.foundBusy && _st.foundFor !== _st.region) {
    const want = _st.region;
    _st.foundBusy = true;
    Promise.resolve(safe(() => p.search(want), null)).then((r) => {
      _st.foundBusy = false; _st.foundFor = want;
      _st.found = r?.ok ? r.data : { rows: [], error: r?.error ?? 'server' };
      rerender();
    }, () => { _st.foundBusy = false; _st.foundFor = want; _st.found = { rows: [], error: 'offline' }; rerender(); });
  }

  if (_st.word?.text) detail.append(el('p', `vendor-word${_st.word.ok ? '' : ' bad'}`, _st.word.text));

  detail.append(divider(t('vendor.page.yourTraders', 'Your traders')));
  const mine = _st.mine;
  if (!mine) detail.append(el('p', 'px-note', _st.mineErr ? (_st.mineErr === 'offline' || _st.mineErr === 'server' ? VENDOR_PAGE_TEXT.cold : accountRefusalText(_st.mineErr)) : VENDOR_PAGE_TEXT.reading));
  else {
    const traders = mine.traders ?? [];
    if (!traders.length) detail.append(el('p', 'px-note', VENDOR_PAGE_TEXT.noTraders));
    for (const t of traders) {
      const here = (mine.stock ?? []).filter((l) => l.vendor?.map === t.map && l.vendor?.id === t.id);
      detail.append(el('p', 'vendor-line', `${townOf(t.map)}: ${here.length} piece${here.length === 1 ? '' : 's'} for sale`));
    }
    const takings = el('div', 'vendor-takings');
    takings.append(el('span', 'vendor-line', VENDOR_PAGE_TEXT.takings(Number(mine.gold) || 0)));
    if (Number(mine.gold) > 0) takings.append(btn('vendor-collect', t('vendor.page.collectHere', 'Collect here'), () => act(() => p.collectGold())));
    detail.append(takings);

    detail.append(divider(t('vendor.page.forSale', 'For sale')));
    const stock = mine.stock ?? [];
    if (!stock.length) detail.append(el('p', 'px-note', traders.length ? VENDOR_PAGE_TEXT.noStock : ''));
    const grid = el('div', 'vendor-rows');
    for (const l of stock) {
      const row = el('div', 'vendor-row');
      row.append(named(l.item), el('span', 'vendor-meta', `${wearText(wearOf(l.item)) ?? 'whole'} · ${goldText(l.price)} · ${townOf(l.vendor?.map)} · ${leftText(l.expiresAt)}`),
        btn('vendor-take', t('vendor.page.takeBack', 'Take back'), () => act(() => p.take(l))));
      lookable(row, `s:${l.id}`, l.item);
      grid.append(row);
    }
    detail.append(grid, el('p', 'vendor-sum', VENDOR_PAGE_TEXT.stays));

    detail.append(divider('Sold'));
    const sold = [...(mine.sold ?? []), ...(mine.patronSold ?? [])].sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
    if (!sold.length) detail.append(el('p', 'px-note', VENDOR_PAGE_TEXT.noSales));
    const sg = el('div', 'vendor-rows');
    let total = 0;
    for (const s of sold) {
      total += Number(s.gets) || 0;
      const row = el('div', 'vendor-row');
      const who = s.patron ? safe(() => p.patronName?.(s.patron), null) : null;
      row.append(named(s.item), el('span', 'vendor-meta', `${who ? `Sold to ${who}: ` : ''}${goldText(s.total)} · you got ${goldText(s.gets)} · ${townOf(s.vendor?.map)} · ${agoText(s.at)}`));
      lookable(row, `d:${s.listing}:${s.at}`, s.item);
      sg.append(row);
    }
    if (sold.length) sg.append(el('p', 'vendor-sum', `${sold.length} sale${sold.length === 1 ? '' : 's'} shown, ${goldText(total)} to you.`));
    detail.append(sg);
  }

  detail.append(divider(t('vendor.page.findTraders', 'Find traders')));
  const wp = safe(() => p.waypoint0(), null);
  if (wp) {
    const line = el('div', 'vendor-waypoint');
    line.append(el('span', 'vendor-line', `Waypoint: ${wp.owner || t('vendor.page.aTrader', 'a trader')}'s house in ${wp.town || townOf(wp.map)}`), btn('vendor-clear', t('vendor.page.clearWaypoint', 'Clear waypoint'), () => { p.clearWaypoint(); rerender(); }));
    detail.append(line);
  }
  const head = el('div', 'prof-storehead');
  const search = el('input', 'prof-search');
  search.type = 'search'; search.placeholder = t('vendor.page.searchHint', 'Search items, owners, towns'); search.value = _st.query;
  search.setAttribute?.('data-focus', 'vendor-search');
  search.oninput = () => { _st.query = search.value; _st.picked = null; rerender(); };
  const region = el('select', 'prof-sort');
  const names = p.regionNames ?? [];
  const here = safe(() => p.regionHere(), null);
  names.forEach((n, i) => {
    if (!n) return;
    const o = el('option', null, i === here ? `${n} (here)` : n);
    o.value = String(i);
    if (i === _st.region) o.selected = true;
    region.append(o);
  });
  region.onchange = () => { _st.region = Number(region.value); _st.picked = null; rerender(); };
  head.append(search, region);
  detail.append(head, el('p', 'vendor-sum', VENDOR_PAGE_TEXT.look));
  const found = _st.foundFor === _st.region ? _st.found : null;
  if (!found) { detail.append(el('p', 'px-note', t('vendor.page.askingTraders', 'Asking after the traders...'))); return; }
  if (found.error && !(found.rows ?? []).length) { detail.append(el('p', 'px-note', found.error === 'offline' || found.error === 'server' ? VENDOR_PAGE_TEXT.cold : accountRefusalText(found.error))); return; }
  const rows = /** @type {any[]} */ (vendorSearch(found.rows ?? [], _st.query, { nameOf, townOf }));
  if (!rows.length) { detail.append(el('p', 'px-note', (found.rows ?? []).length ? VENDOR_PAGE_TEXT.noMatch : VENDOR_PAGE_TEXT.noneFound)); return; }
  const fg = el('div', 'vendor-rows');
  const wpKey = safe(() => p.waypointKey(), null);
  for (const r of rows) {
    const row = el('div', 'vendor-row');
    const set = wpKey === `${r.map}:${r.buildingKey}`;
    row.append(named(r.item), el('span', 'vendor-meta', `${goldText(r.price)} · ${r.owner ?? 'someone'}'s house, ${townOf(r.map)}${r.mine ? t('vendor.page.yours', ' · yours') : ''}${isStolen(r.item) ? ` · ${stolenTag()}` : ''}`),
      set ? btn('vendor-clear', t('vendor.page.clearWaypoint', 'Clear waypoint'), () => { p.clearWaypoint(); rerender(); })
        : btn('vendor-wp', t('vendor.page.setWaypoint', 'Set waypoint'), () => { p.waypoint(r); rerender(); }));
    lookable(row, `f:${r.id}`, r.item);
    fg.append(row);
  }
  detail.append(fg);
}
