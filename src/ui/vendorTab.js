// @ts-check
import { accountRefusalText } from '../net/accountClient.js';
import { goldText, wearOf, wearText, MARKET_PRICE_MAX } from '../net/marketLaw.js';
import { vendorSearch, VENDOR_LISTING_S } from '../net/vendorLaw.js';
import { pictureNode, frameWake } from './menuGlyphs.js';
import { packPickerNode, packCardNode, freshPackSift, packTierWord } from './packPicker.js';
import { t } from './textManager.js';
import { isStolen, stolenTag } from '../justice/stolenGoods.js';

const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', `act ${cls}`, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e?.stopPropagation?.(); return onPress(); };
  return b;
};
const intOf = (s, lo, hi) => { const n = Math.floor(Number(s)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const listHead = (names) => {
  const h = el('div', 'market-listhead market-piece');
  h.setAttribute('aria-hidden', 'true');
  for (const n of names) h.append(el('span', null, n));
  return h;
};
export function standsText(expiresAt, nowS) {
  const left = Math.max(0, Number(expiresAt) - nowS);
  const days = Math.floor(left / 86_400);
  if (days >= 1) return `${days} day${days === 1 ? '' : 's'} left`;
  const hours = Math.max(1, Math.ceil(left / 3600));
  return `${hours} hour${hours === 1 ? '' : 's'} left`;
}
export function vendorStatsNode(stats, el = (t, c = null, x = null) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }) {
  if (!stats || (!stats.rows?.length && !stats.magic?.length && !stats.stolen)) return null;
  const box = el('div', 'vendor-stats');
  if (stats.rows?.length) {
    const dl = el('div', 'vendor-statrows');
    for (const r of stats.rows) dl.append(el('span', 'vendor-stat', r));
    box.append(dl);
  }
  if (stats.magic?.length) {
    const ul = el('ul', 'vendor-magic');
    for (const m of stats.magic) ul.append(el('li', null, m));
    box.append(ul);
  }
  if (stats.stolen) box.append(el('p', 'vendor-stolen', stats.stolen));
  return box;
}
export const VENDOR_STATS_CSS = `.vendor-stats { flex: 1 1 100%; display: flex; flex-direction: column; gap: 4px; margin: 2px 0; text-align: left; }
.vendor-statrows { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--ui-fs-xs, 12px); color: #d9cfbd; }
.vendor-stat { white-space: nowrap; }
.vendor-magic { margin: 0; padding: 0 0 0 14px; font-size: var(--ui-fs-xs, 12px); color: var(--ui-accent-hi); }
.vendor-magic li { margin: 1px 0; }
.vendor-stolen { margin: 0; font-size: var(--ui-fs-xs, 12px); color: #e3a08f; }`;
export function injectVendorStatsCss() {
  if (typeof document === 'undefined' || document.getElementById?.('vendor-stats-css')) return;
  const st = document.createElement('style');
  st.id = 'vendor-stats-css';
  st.textContent = VENDOR_STATS_CSS;
  document.head?.append(st);
}

export const VENDOR_TEXT = Object.freeze({
  boardEmpty: 'No trader in this region has anything for sale.',
  searchEmpty: 'No trader\'s goods match that search.',
  stallEmpty: 'The trader has nothing for sale.',
  ownEmpty: 'Your trader has nothing for sale yet. Put up a piece from your pack below.',
  reading: 'Reading the traders...',
  cold: 'The traders did not load.',
  boardTip: 'Buy at the trader\'s stall in the owner\'s house. Pick a row to see its stats and set a waypoint.',
  noGold: 'Only a character whose gold is kept online can trade here.',
  packEmpty: 'Nothing in your pack can be put up for sale.',
  stockTip: `Each piece stays up ${Math.round(VENDOR_LISTING_S / 86_400)} days, then comes back to you. Collect your takings on the Vendor page (pause menu, Professions).`,
});

/**
 * @param {any} v
 * @param {{ busy: () => boolean, run: (start: () => Promise<any>) => Promise<void>, rerender: () => void, nowS: () => number, alive: () => boolean }} ui
 */
export function createVendorTab(v, ui) {
  const st = { data: /** @type {any} */ (null), error: /** @type {string|null} */ (null), loading: false, query: '', picked: /** @type {string|null} */ (null), price: 100, good: /** @type {any} */ (null), putQty: 1, putFor: /** @type {any} */ (null), qty: /** @type {Record<string, number>} */ ({}),
    sift: freshPackSift() };
  const stall = v.mode === 'stall';
  const nameOf = (it) => { try { return v.nameOf?.(it) || t('vendor.name.piece', 'a piece'); } catch { return t('vendor.name.piece', 'a piece'); } };
  const townOf = (map) => { try { return v.townOf?.(map) || t('vendor.name.town', 'a town'); } catch { return t('vendor.name.town', 'a town'); } };
  let seq = 0;
  async function load() {
    const mine = ++seq;
    st.loading = true; ui.rerender();
    let r = null;
    try { r = await v.read(); } catch { r = { ok: false, error: 'offline' }; }
    if (!ui.alive() || mine !== seq) return;
    st.loading = false;
    st.data = r?.ok ? r.data : st.data;
    st.error = r?.ok ? null : (r?.error ?? 'server');
    ui.rerender();
  }
  function open() {
    if (stall && v.settle) {
      ui.run(async () => {
        // Acts on the market book settle through the window's door, so Buy waits for it.
        const r = await v.settle();
        if (r?.settled) load();
        const refused = (r?.refused ?? []).find(Boolean);
        return { ok: !!r?.ok && !refused, text: refused ? accountRefusalText(refused) : '' };
      });
    }
    return load();
  }
  const act = (start) => ui.run(async () => {
    let r = null;
    try { r = await start(); } catch { r = { ok: false, text: accountRefusalText('server') }; }
    load();
    return r;
  });

  // One wake for every row's picture, so pictures that land repaint the board once, not once per row.
  const wake = frameWake(() => ui.rerender());
  function rowNodes(row, { buy = false, take = false, where = false } = {}) {
    const b = el('button', `market-row market-piece market-good${st.picked === row.id ? ' on' : ''}`);
    b.setAttribute('type', 'button');
    b.setAttribute('aria-expanded', st.picked === row.id ? 'true' : 'false');
    b.onclick = () => { st.picked = st.picked === row.id ? null : row.id; ui.rerender(); };
    const count = Number(row.units) > 1 ? Number(row.units) : 1;
    const name = el('b', null, count > 1 ? `${nameOf(row.item)} × ${count}` : nameOf(row.item));
    const pic = pictureNode(v.picture?.(row.item, wake) ?? null, el, 'market-pic');
    if (pic) { if (name.prepend) name.prepend(pic); else name.append(pic); }
    b.append(name,
      el('span', 'market-quality', wearText(wearOf(row.item)) ?? 'whole'),
      el('span', 'market-price', count > 1 ? t('vendor.row.each', '{price} each', { price: goldText(row.price) }) : goldText(row.price)),
      el('span', 'market-where', where ? `${row.owner ?? 'someone'}'s house, ${townOf(row.map)}` : standsText(row.expiresAt, ui.nowS())));
    if (isStolen(row.item)) b.append(el('span', 'market-stolen', stolenTag()));
    if (row.mine && !stall) b.append(el('span', 'market-mine', 'yours'));
    if (st.picked !== row.id) return [b];
    const bar = el('div', 'market-bar');
    let stats = null;
    try { stats = v.stats?.(row.item) ?? null; } catch { stats = null; }
    const look = vendorStatsNode(stats, el);
    if (look) bar.append(look);
    if (where) {
      const set = v.waypointKey?.() === `${row.map}:${row.buildingKey}`;
      bar.append(el('span', 'market-ask', `Sold at ${row.owner ?? 'someone'}'s house in ${townOf(row.map)}.`));
      bar.append(set
        ? button('market-cancel', t('vendor.where.clear', 'Clear waypoint'), () => { v.clearWaypoint?.(); ui.rerender(); })
        : button('primary market-buy', t('vendor.where.set', 'Set waypoint'), () => { v.waypoint?.(row); ui.rerender(); }));
    }
    if (buy) {
      const purse = v.purse?.();
      const want = Math.max(1, Math.min(count, st.qty[row.id] ?? 1));
      const total = row.price * want;
      const short = purse != null && purse < total;
      if (count > 1) {
        const qty = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-num'));
        qty.type = 'number'; qty.min = '1'; qty.max = String(count); qty.value = String(want);
        qty.setAttribute('aria-label', t('vendor.buy.qty', 'How many to buy'));
        qty.setAttribute('data-focus', 'vendor-qty');
        qty.oninput = () => { st.qty[row.id] = intOf(qty.value, 1, count); ui.rerender(); };
        const max = button('market-cancel', t('vendor.buy.all', 'All {n}', { n: count }), () => { st.qty[row.id] = count; ui.rerender(); });
        bar.append(el('span', 'market-ask', t('vendor.buy.howMany', 'How many? ({n} on offer)', { n: count })), qty, max);
      }
      const what = want > 1 ? `${want} × ${nameOf(row.item)}` : nameOf(row.item);
      bar.append(el('span', 'market-ask', purse == null ? VENDOR_TEXT.noGold : `Buy ${what} for ${goldText(total)}?${short ? t('vendor.buy.short', ' You cannot pay that.') : ''}`));
      const go = button('primary market-buy', ui.busy() ? t('vendor.buy.busy', 'Buying...') : t('vendor.buy.go', 'Buy'), () => act(() => v.buy(row, want)));
      go.disabled = ui.busy() || purse == null || short;
      bar.append(go);
    }
    if (take) {
      bar.append(el('span', 'market-ask', count > 1
        ? t('vendor.take.stack', 'Take the remaining {n} of {name} off sale and back into your pack?', { n: count, name: nameOf(row.item) })
        : `Take ${nameOf(row.item)} off sale and back into your pack?`));
      const back = button('market-cancel', t('vendor.take.back', 'Take back'), () => act(() => v.take(row)));
      back.disabled = ui.busy();
      bar.append(back);
    }
    return [b, bar];
  }

  function searchNode() {
    const row = el('div', 'market-filters');
    const search = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-search'));
    search.placeholder = t('vendor.search.placeholder', 'Search items, owners, towns');
    search.setAttribute('aria-label', t('vendor.search.label', 'Search the traders'));
    search.setAttribute('data-focus', 'vendor-search');
    search.value = st.query;
    search.oninput = () => { st.query = search.value; st.picked = null; ui.rerender(); };
    search.type = 'search';
    row.append(search);
    return row;
  }

  function putNode() {
    const box = el('div', 'market-listform');
    box.append(el('h4', null, t('vendor.put.heading', 'Put up a piece from your pack')));
    const all = v.goods?.() ?? [];
    const goods = all.filter((g) => !g.why);
    if (!goods.some((g) => g.item === st.good)) st.good = null;
    if (!all.length) { box.append(el('p', 'notice-tip', VENDOR_TEXT.packEmpty)); return box; }
    const entries = all.map((g) => ({ item: g.item, name: nameOf(g.item), sub: [packTierWord(g.item), wearText(wearOf(g.item))].filter(Boolean).join(' · ') || null, why: g.why ?? null }));
    box.append(packPickerNode({ entries, chosen: st.good, sift: st.sift, pick: (it) => { st.good = st.good === it ? null : it; ui.rerender(); },
      picture: v.picture ?? null, wake, label: t('market.list.packLabel', 'The pieces in your pack'), focus: 'vendor-good', empty: VENDOR_TEXT.packEmpty,
      refusedWhat: t('vendor.put.refused', 'Cannot be sold here'), redraw: () => ui.rerender() }),
    packCardNode(entries.find((e) => e.item === st.good) ?? null, { picture: v.picture ?? null, wake, look: (it) => v.stats?.(it) ?? null,
      none: t('market.list.pickPack', 'Press a piece above to look at it and set its price.') }));
    const have = Math.max(1, Math.trunc(Number(st.good?.stackCount) || 1));
    if (st.putFor !== st.good) { st.putFor = st.good; st.putQty = have; }
    st.putQty = Math.max(1, Math.min(have, st.putQty));
    const qtyIn = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-num'));
    qtyIn.type = 'number'; qtyIn.min = '1'; qtyIn.max = String(have); qtyIn.value = String(st.putQty);
    qtyIn.setAttribute('aria-label', t('vendor.put.qty', 'How many to put up'));
    qtyIn.setAttribute('data-focus', 'vendor-put-qty');
    qtyIn.oninput = () => { st.putQty = intOf(qtyIn.value, 1, have); };
    const price = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-num'));
    price.type = 'number'; price.min = '1'; price.max = String(MARKET_PRICE_MAX); price.value = String(st.price);
    price.setAttribute('aria-label', have > 1 ? t('vendor.put.priceEach', 'Price in gold, each') : t('vendor.put.price', 'Price in gold'));
    price.setAttribute('data-focus', 'vendor-price');
    price.oninput = () => { st.price = intOf(price.value, 1, MARKET_PRICE_MAX); };
    const chosen = st.good;
    const go = button('primary market-post', ui.busy() ? t('vendor.put.busy', 'Putting up...') : t('vendor.put.go', 'Put up for sale'), () => act(() => v.put(chosen, st.price, have > 1 ? st.putQty : 1)));
    go.setAttribute('data-focus', 'vendor-post');
    go.disabled = ui.busy() || !chosen;
    const field = (name, input, cls = '') => { const f = el('label', `market-field${cls ? ` ${cls}` : ''}`); f.append(el('span', 'notice-label', name), input); return f; };
    const fields = el('div', 'market-fields');
    if (have > 1) fields.append(field(t('vendor.put.qtyField', 'How many (you have {n})', { n: have }), qtyIn));
    fields.append(field(have > 1 ? t('vendor.put.priceEach', 'Price in gold, each') : t('vendor.put.price', 'Price in gold'), price), go);
    box.append(fields, el('p', 'notice-tip', v.stockTip ?? VENDOR_TEXT.stockTip));
    return box;
  }

  function body() {
    injectVendorStatsCss();
    const box = el('div', 'notice-cork market-body vendor-body');
    if (st.error && !st.data) {
      const p = el('p', 'notice-empty', st.error === 'offline' || st.error === 'server' ? VENDOR_TEXT.cold : accountRefusalText(st.error));
      p.append(button('notice-retry', t('vendor.retry', 'Try again'), () => load()));
      box.append(p);
      return box;
    }
    if (st.loading && !st.data) { box.append(el('p', 'notice-empty', VENDOR_TEXT.reading)); return box; }
    const rows = st.data?.rows ?? [];
    const list = el('div', 'market-rows');
    if (!stall) {
      box.append(el('p', 'notice-tip', VENDOR_TEXT.boardTip), searchNode());
      const found = vendorSearch(rows, st.query, { nameOf, townOf });
      if (found.length) list.append(listHead([t('vendor.head.item', 'Item'), t('vendor.head.condition', 'Condition'), t('vendor.head.price', 'Price'), t('vendor.head.soldAt', 'Sold at')]));
      for (const r of found) list.append(...rowNodes(r, { where: true }));
      if (st.data && !found.length) list.append(el('p', 'notice-empty', rows.length ? VENDOR_TEXT.searchEmpty : VENDOR_TEXT.boardEmpty));
      box.append(list);
      return box;
    }
    const own = v.own === true;
    if (rows.length) list.append(listHead([t('vendor.head.item', 'Item'), t('vendor.head.condition', 'Condition'), t('vendor.head.price', 'Price'), t('vendor.head.staysUp', 'Stays up')]));
    for (const r of rows) list.append(...rowNodes(r, { buy: !own && !r.mine, take: own && r.mine }));
    if (st.data && !rows.length) list.append(el('p', 'notice-empty', own ? VENDOR_TEXT.ownEmpty : VENDOR_TEXT.stallEmpty));
    box.append(list);
    if (own) box.append(putNode());
    return box;
  }

  return { body, open, load, state: st };
}
