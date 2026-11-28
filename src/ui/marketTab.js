// @ts-check
import { accountRefusalText } from '../net/accountClient.js';
import { MARKET_MOVED, MARKET_KEPT_TEXT } from '../net/marketBook.js';
import {
  MARKET_VIEWS, MARKET_FAMILIES, CRAFTED_FAMILIES, MARKET_PRICE_MAX, MARKET_UNITS_MAX, MARKET_LISTINGS_MAX, MARKET_ORDERS_MAX, MARKET_WORTH_MAX,
  listingFee, saleTax, fillTaxOn, sellerGets, courierFee, wearOf, wearText, medianText, marketCatalogue, AUCTION_S, AUCTION_RAISE_PCT, AUCTION_LATE_S, AUCTION_ADD_S, AUCTION_BID_MAX,
  goldText, goldSaleOf, GOODS_FAMILIES, MARKET_HELD_MAX,
  MARKET_SHOWN, MARKET_PAGED_VIEWS, MARKET_PAGES_MAX, MARKET_SORTS, MARKET_QUERY_MAX, marketQueryOf, recipesNamed,
} from '../net/marketLaw.js';
import { QUALITY_NAMES, MASTERWORK } from '../net/recipeLaw.js';
import { marksText, MARK_WORTH_GOLD } from '../net/marksLaw.js';
import { pictureNode, frameWake } from './menuGlyphs.js';
import { t, currentLocale } from './textManager.js';
import { mintPiece, asMinted } from '../professions/smithItems.js';
import { itemLongName } from '../items/itemInfo.js';
import { walledText } from './storesWalled.js';
import { isStolen, stolenTag, stolenLine } from '../justice/stolenGoods.js';
import { typedField } from './workSift.js';
import { packPickerNode, packCardNode, freshPackSift, packTierWord } from './packPicker.js';
import { itemLookRows } from '../items/itemLook.js';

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
  b.onclick = (e) => { e?.stopPropagation?.(); return onPress(); };
  return b;
};
const chipButton = (cls, text, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', `notice-tab ${cls}`, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e?.stopPropagation?.(); return onPress(); };
  return b;
};
const numberInput = (value, min, max, label, focus) => {
  const i = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-num'));
  i.type = 'number'; i.min = String(min); i.max = String(max); i.value = String(value);
  i.setAttribute('aria-label', label);
  i.setAttribute('data-focus', focus);
  return i;
};
const select = (options, value, onChange, label = null) => {
  const s = /** @type {HTMLSelectElement} */ (el('select', 'notice-select market-select'));
  if (label) s.setAttribute('aria-label', label);
  for (const [v, label] of options) { const o = /** @type {HTMLOptionElement} */ (el('option', null, label)); o.value = v; if (v === value) o.selected = true; s.append(o); }
  s.onchange = () => { s.setAttribute('data-chosen', '1'); onChange(s.value); };
  return s;
};
const intOf = (s, lo, hi) => { const n = Math.floor(Number(s)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const PICK_UNITS = 20;
export const LIST_KINDS = Object.freeze([['item', 'own'], ['material', 'ore'], ['piece', 'station'], ['auction', 'gavel']].map((k) => Object.freeze(k)));
const listKindWord = (k) => (k === 'item' ? t('market.list.kindPack', 'From your pack') : k === 'material' ? t('market.list.kindStores', 'From the Stores')
  : k === 'piece' ? t('market.list.kindCrafted', 'A crafted piece') : t('market.list.kindAuction', 'An auction (Masterworks)'));
const KIND_KEPT = new WeakMap();
const MOVED = MARKET_MOVED;
export const SPOILED_DISH_WHY = 'spoiled. Only fresh dishes you made can be sold';
export const CHANGED_PIECE_WHY = 'changed since you made it. Trade it, or sell it at a counter';
export const changedPieceWhy = () => t('market.why.changedPiece', CHANGED_PIECE_WHY);
const LISTED_FAMILIES = Object.freeze(MARKET_FAMILIES.filter(([f]) => marketCatalogue().some((c) => c.family === f)));
const SHUT = ['market-closed', 'prof-need-account'];
const SEARCHED_VIEWS = Object.freeze(['crafted', 'auctions']);
const _shown = new Map();
export function recipeShownName(/** @type {any} */ r) {
  const key = `${currentLocale()}|${r?.id}`;
  if (!_shown.has(key)) {
    let name = null;
    try { const it = mintPiece({ recipe: r.id, quality: 1, seed: 0, maker: null }, '0000000000000000'); name = it ? itemLongName(it) : null; } catch { name = null; }
    _shown.set(key, name);
  }
  return _shown.get(key);
}
export const MARKET_VIEW_ICONS = Object.freeze({ materials: 'ore', crafted: 'station', auctions: 'gavel', goods: 'own', orders: 'list', mine: 'treasure', history: 'chart' });
export const MARKET_VIEW_GROUPS = Object.freeze([
  /** @type {const} */ (['Buy', Object.freeze(['materials', 'crafted', 'auctions', 'goods'])]),
  /** @type {const} */ (['Sell', Object.freeze(['orders', 'mine'])]),
  /** @type {const} */ (['', Object.freeze(['history'])]),
].map((g) => Object.freeze(g)));
export const MARKET_WORDS = Object.freeze({
  reading: 'Reading the market...',
  slow: 'The market did not load.',
  settled: 'Your waiting trades are settled.',
  suppliers: 'Suppliers: fixed prices, delivered straight into your Stores',
  noMaterials: 'Nothing like that is for sale.',
  noCrafted: 'No crafted pieces like that are for sale.',
  noGoods: 'Nobody is selling gear from their pack.',
  noGoodsKind: 'Nothing like that is for sale.',
  noOrders: 'No buy orders right now.',
  noHistory: 'Nothing has sold this week.',
  noListings: 'You have nothing on the market.',
  yourListings: 'Your listings',
  noStores: 'You have no materials to sell.',
});
const plural = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
export const priceText = (n, currency) => (currency === 'gold' ? goldText(n) : marksText(n));
const CURRENCY_VIEWS = Object.freeze(['materials', 'crafted', 'history']);
export const listableUnits = (s, currency) => (s ? s.own + (currency === 'gold' ? (s.gold | 0) : s.bought) : 0);
export function arrivalText(atS, nowS) {
  const s = (Number(atS) || 0) - nowS;
  if (s <= 0) return 'arrived';
  const m = Math.ceil(s / 60);
  return m < 90 ? plural(m, 'minute') : plural(Math.round(m / 60), 'hour');
}
const agoText = (atS, nowS) => {
  const s = Math.max(0, nowS - (Number(atS) || 0));
  if (s >= 86400) return `${plural(Math.floor(s / 86400), 'day')} ago`;
  if (s >= 3600) return `${plural(Math.floor(s / 3600), 'hour')} ago`;
  return t('market.when.justNow', 'just now');
};

/** @param {Array<number|null>} line */
export function medianLineNode(line) {
  const pts = (line ?? []).map((v, i) => [i, v]).filter(([, v]) => v != null);
  const doc = globalThis.document;
  if (pts.length < 2 || !doc.createElementNS) return null;
  const NS = 'http://www.w3.org/2000/svg';
  const vals = pts.map(([, v]) => Number(v));
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 60 16');
  svg.setAttribute('class', 'market-line');
  svg.setAttribute('aria-hidden', 'true');
  const poly = doc.createElementNS(NS, 'polyline');
  poly.setAttribute('points', pts.map(([i, v]) => `${((Number(i) / 6) * 58 + 1).toFixed(1)},${(hi === lo ? 8 : 15 - ((Number(v) - lo) / (hi - lo)) * 14).toFixed(1)}`).join(' '));
  svg.append(poly);
  return svg;
}

/**
 * @param {{ book: any, stores: () => Map<string, { material: string, own: number, bought: number }>, region: number, regionName: string, regionNameOf: (r: number) => string, hubs: Record<string, number[]>, name: (key: string) => string, countName: (key: string, n: number) => string, pieces: () => Array<{ item: any, where: string, name: string }>, take: (item: any, where: string) => boolean, putBack: (item: any, where: string) => void, mint: (piece: any, why: string) => void, pieceName: (piece: any) => string, drop?: (item: any, where: string) => void, weavers: ReadonlyArray<{ key: string, marks: number }>, stock: (key: string, n: number) => Promise<{ ok: boolean, text?: string }>, apothecaries?: ReadonlyArray<{ key: string, marks: number }>, goods?: () => Array<{ item: any, name: string, why: string|null }>, good?: (item: any) => { offered: any, pick: number, take: () => ((() => void) | null) }, goodName?: (rec: any) => string, board?: number[]|null, tithe?: () => number|null, carried?: () => Map<string, number>, putIn?: (key: string, n: number) => Promise<{ ok: boolean, error?: string }>, picture?: (key: string, wake: () => void) => ({ src: string, w: number, h: number }|null), itemPicture?: (item: any, wake: () => void) => ({ src: string, w: number, h: number }|null), piecePicture?: (piece: any, wake: () => void) => ({ src: string, w: number, h: number }|null), }} m
 * @param {{ busy: () => boolean, run: (start: () => Promise<any>) => Promise<void>, rerender: () => void, nowS: () => number, alive: () => boolean, hush?: () => void }} ui
 */
export function createMarketTab(m, ui) {
  const at = () => (m.board ? { board: m.board } : {});
  const st = {
    view: 'materials', family: /** @type {string|null} */ (null), tier: 0, query: '', picked: /** @type {string|null} */ (null),
    qty: 1, data: /** @type {any} */ (null), error: /** @type {string|null} */ (null), stale: false, loading: false,
    list: { kind: /** @type {string|null} */ (KIND_KEPT.get(m.book) ?? null), material: '', units: 1, price: 1, pieces: { piece: '', auction: '' }, currency: 'marks', good: /** @type {any} */ (null),
      sifts: { item: freshPackSift(), piece: freshPackSift(), auction: freshPackSift() } }, post: { material: '', units: 1, price: 1 },
    currency: 'marks',
    fills: /** @type {Record<string, number>} */ ({}), weave: /** @type {Record<string, number>} */ ({}),
    bid: /** @type {Record<string, number>} */ ({}),
    suppliersOpen: false,
    page: 0, sort: /** @type {string|null} */ (null), find: '', quality: 0, toTop: false,
  };
  const balance = () => m.book.state.balance;
  const short = (marks) => balance() != null && balance() < marks;
  const goldOk = () => m.book.goldOk === true;
  const purse = () => m.book.purse?.(m.region) ?? null;
  const shortOf = (amount, currency) => (currency === 'gold' ? (purse() ?? 0) < amount : short(amount));
  const viewCurrency = () => (goldOk() && CURRENCY_VIEWS.includes(st.view) ? st.currency : 'marks');
  const searched = () => {
    const needle = st.query.trim().toLowerCase();
    if (!needle) return null;
    return marketCatalogue().filter((c) => (!st.family || c.family === st.family) && (!st.tier || c.tier === st.tier)
      && m.name(c.key).toLowerCase().includes(needle)).map((c) => c.key);
  };
  const goodName = (rec) => `${m.goodName?.(rec) ?? t('market.good.aPiece', 'a piece')}${(rec?.stackCount ?? 1) > 1 ? ` x${rec.stackCount}` : ''}`;
  const heldIds = () => [...new Set([...m.pieces().map((p) => p.item?.provenance), ...(m.goods?.() ?? []).map((g) => g.item?.provenance)]
    .filter((pv) => typeof pv === 'string'))].sort().slice(0, MARKET_HELD_MAX);
  const q = () => {
    const found = st.view === 'materials' ? searched() : null;
    return { region: m.region, hubs: m.hubs, ...(['materials', 'orders', 'crafted', 'auctions', 'goods'].includes(st.view) ? { family: st.family } : {}),
      ...at(),
      ...(st.view === 'mine' ? { pieces: heldIds() } : {}),
      ...(st.view === 'materials' && st.tier ? { tier: st.tier } : {}), ...(found ? { materials: found } : {}),
      ...(viewCurrency() === 'gold' ? { currency: 'gold' } : {}),
      ...sifted() };
  };
  const sifted = () => {
    const find = SEARCHED_VIEWS.includes(st.view) ? marketQueryOf(st.find) : '';
    const sorts = /** @type {Record<string, ReadonlyArray<string>>} */ (MARKET_SORTS)[st.view] ?? null;
    const families = st.family ? [st.family] : st.view === 'crafted' ? CRAFTED_FAMILIES.map(([f]) => f) : null;
    return { ...(MARKET_PAGED_VIEWS.includes(st.view) && st.page > 0 ? { page: st.page } : {}),
      ...(sorts && st.sort && st.sort !== sorts[0] ? { sort: st.sort } : {}), ...(find ? { recipes: recipesNamed(find, families, recipeShownName) } : {}),
      ...(st.view === 'crafted' && st.quality > 0 ? { quality: st.quality } : {}) };
  };
  let seq = 0;
  async function load(force = false, { underAct = false } = {}) {
    const mine = ++seq;
    const quick = !force && m.book.fresh?.(st.view, q()) === true;
    st.loading = !quick;
    if (!quick && !(underAct && ui.busy())) ui.rerender();
    const r = await m.book.read(st.view, q(), { force });
    if (!ui.alive() || mine !== seq) return;
    const total = Number(r.data?.total), rows = (st.view === 'orders' ? r.data?.orders : r.data?.rows) ?? [];
    const last = Math.max(0, Math.ceil(total / MARKET_SHOWN) - 1);
    if (r.ok && MARKET_PAGED_VIEWS.includes(st.view) && Number.isSafeInteger(total) && !rows.length && st.page > last) { st.page = last; return load(force, { underAct }); }
    st.loading = false;
    st.data = r.data; st.error = r.ok ? null : r.error; st.stale = !!r.stale;
    redraw();
    collectArrived();
  }
  function redraw() {
    const a = /** @type {any} */ (globalThis.document?.activeElement);
    if (a?.tagName === 'SELECT' && (a.classList?.contains?.('market-select') || a.classList?.contains?.('packpick-menu')) && a.getAttribute?.('data-chosen') !== '1') {
      a.addEventListener?.('blur', () => { if (ui.alive()) ui.rerender(); }, { once: true });
      return;
    }
    ui.rerender();
  }
  const settle = () => ui.run(async () => {
    const r = await m.book.settle(m.mint, m.putBack, m.drop ?? null);
    for (const x of arrived()) if (r?.ok) tried.add(x.id);
    if (r?.settled) load(true, { underAct: true });
    const refused = (r?.refused ?? []).find(Boolean);
    return { ok: !!r?.ok && !refused, text: refused ? accountRefusalText(refused) : r?.settled ? MARKET_WORDS.settled
      : !r?.ok ? accountRefusalText(r?.error) : m.book.pending ? MARKET_KEPT_TEXT : '' };
  });
  const mine = (x) => x.character == null || m.book.me?.() == null || x.character === m.book.me();
  const tried = new Set();
  const arrived = () => (m.book.state.road ?? []).filter((x) => (x.kind === 'piece' || x.kind === 'item') && x.ready && mine(x) && !tried.has(x.id));
  const collectArrived = () => { if (arrived().length && !ui.busy()) settle(); };
  async function open() {
    const settling = m.book.pending || arrived().length ? (st.loading = true, ui.rerender(), settle()) : null;
    const again = prefetchFailed;
    prefetchFailed = false;
    await Promise.all([load(again), settling]);
  }
  let prefetchFailed = false;
  function prefetch() {
    try {
      Promise.resolve(m.book.read(st.view, q(), { force: false })).then((r) => { prefetchFailed = !r?.ok; }, () => { prefetchFailed = true; });
    } catch { }
  }
  const go = (view) => {
    ui.hush?.(); st.view = view; st.picked = null; st.family = null; st.tier = 0;
    st.page = 0; st.sort = null; st.find = ''; st.quality = 0;
    st.data = m.book.cached(view, q()); load(false);
  };
  const sellPackButton = () => {
    const b = chipButton('market-sellpack', t('market.goods.sell', 'Sell from your pack'), () => { st.list.kind = 'item'; KIND_KEPT.set(m.book, 'item'); go('mine'); });
    b.setAttribute('data-dficon', 'own');
    b.setAttribute('data-focus', 'list-kind|item');
    return b;
  };
  const refilter = () => { st.page = 0; st.picked = null; load(false); };
  const act = (start, okText) => ui.run(async () => {
    const r = await start();
    if (r?.ok) { st.picked = null; load(true, { underAct: true }); return { ok: true, text: typeof okText === 'function' ? okText(r.data) : okText }; }
    if (MOVED.includes(r?.error)) { st.picked = null; load(true, { underAct: true }); }
    return { ok: false, text: r?.text ?? accountRefusalText(r?.error) };
  });
  const inStores = (key) => listableUnits(m.stores().get(key), 'marks');
  const carriedOf = (key) => Math.max(0, Math.floor(Number(m.carried?.().get(key)) || 0));
  const held = (key) => inStores(key) + carriedOf(key);
  const fromCarried = async (key, n, then) => {
    if (m.putIn && n > inStores(key)) { const r = await m.putIn(key, n); if (!r?.ok) return { ok: false, error: r?.error ?? 'materials-short' }; }
    return then();
  };
  const where = (row) => (row.region === m.region ? 'here' : m.regionNameOf(row.region));
  const pickOf = (row) => (row.kind === 'piece' || row.kind === 'auction' || row.kind === 'item' ? 1 : Math.max(1, Math.min(row.units, PICK_UNITS)));
  const courierOf = (row, units) => (row.region === m.region ? 0 : row.road ? courierFee(units, row.road.road) * (row.currency === 'gold' ? MARK_WORTH_GOLD : 1) : null);
  const landed = (row) => { const n = pickOf(row), c = courierOf(row, n); return c == null ? Infinity : row.price + c / n; };
  const fillPay = (o, n) => { const c = courierOf(o, n); return c == null ? null : n * o.price - fillTaxOn((o.units - o.left) * o.price, n * o.price, c === 0 && n === o.left) - c; };
  const roadText = (row) => {
    if (row.region === m.region) return '';
    if (!row.road) return t('market.road.noCourier', ' no courier knows the road');
    const n = pickOf(row);
    const c = courierOf(row, n);
    return ` +${row.currency === 'gold' ? goldText(c) : c} courier${row.kind === 'piece' || row.kind === 'item' ? '' : ` for ${n}`}, ${arrivalText(row.road.seconds, 0)}`;
  };

  function viewsNode() {
    const nav = el('nav', 'market-views');
    nav.setAttribute('aria-label', t('market.views.label', 'Market views'));
    const labels = new Map(MARKET_VIEWS.map((r) => [String(r[0]), String(r[1])]));
    for (const [part, ids] of MARKET_VIEW_GROUPS) {
      const g = el('div', 'market-viewgroup');
      if (part) g.append(el('span', 'market-viewpart', part));
      for (const id of ids) {
        const t = el('button', `notice-tab market-view${st.view === id ? ' on' : ''}`, labels.get(id) ?? id);
        t.setAttribute('type', 'button');
        t.setAttribute('data-dficon', MARKET_VIEW_ICONS[id] ?? 'list');
        if (st.view === id) t.setAttribute('aria-current', 'page');
        t.onclick = () => { if (st.view !== id) go(id); };
        g.append(t);
      }
      nav.append(g);
    }
    return nav;
  }
  function listHead(cls, names) {
    const h = el('div', `market-listhead ${cls}`);
    h.setAttribute('aria-hidden', 'true');
    for (const n of names) h.append(el('span', null, n));
    return h;
  }
  function walletNode() {
    const held = m.book.state.held ?? 0;
    const gold = goldOk() && purse() != null ? ` · Your gold here: ${goldText(purse())}` : '';
    return el('p', 'market-wallet', `Your silver: ${balance() == null ? '-' : marksText(balance())}${held > 0 ? ` (${marksText(held)} held in bids)` : ''}${gold}${st.stale ? t('market.wallet.stale', '. The market may be out of date') : ''}`);
  }

  function roadNode() {
    const road = m.book.state.road ?? [];
    if (!road.length) return null;
    const box = el('div', 'market-road');
    box.append(el('h4', null, t('market.road.title', 'On the road')));
    for (const x of road) {
      const from = x.from == null ? '' : ` from ${m.regionNameOf(x.from)}`;
      const what = x.kind === 'material' ? `${x.units} ${m.countName(x.material, x.units)}` : x.kind === 'item' ? goodName(x.item) : m.pieceName(x.piece);
      const when = x.kind === 'material' ? (x.waiting ? t('market.road.waitingRoom', 'arrived, and waiting for room in your Stores') : arrivalText(x.arrivesAt, ui.nowS()))
        : !mine(x) && x.ready ? t('market.road.waitingOther', 'waiting for another of your characters')
          : x.why === 'returned' ? t('market.road.returned', 'back from the market') : arrivalText(x.arrivesAt, ui.nowS());
      box.append(el('p', 'market-roadline', `${what}${from} - ${when}`));
    }
    return box;
  }

  function filtersNode(families) {
    const row = el('div', 'market-filters');
    if (st.view === 'materials') {
      const search = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-search'));
      search.placeholder = t('market.sift.search', 'Search');
      search.setAttribute('aria-label', t('market.sift.materialsLabel', 'Search the materials'));
      search.setAttribute('data-focus', 'search');
      search.value = st.query;
      const typed = typedField(search, 300, () => load(false));
      search.oninput = () => { st.query = search.value; st.picked = null; typed(); };
      row.append(search);
    }
    if (SEARCHED_VIEWS.includes(st.view)) row.append(findNode());
    row.append(select([['', 'All'], ...families], st.family ?? '', (v) => { st.family = v || null; refilter(); }, 'Family'));
    const cur = currencyNode();
    if (cur) row.append(cur);
    if (st.view === 'materials') {
      row.append(select([['0', t('market.sift.anyGrade', 'Any grade')], ...[1, 2, 3, 4, 5, 6, 7].map((t) => [String(t), `Tier ${t}`])], String(st.tier), (v) => { st.tier = Number(v) || 0; st.picked = null; load(false); }, 'Tier'));
    }
    if (st.view === 'crafted') {
      row.append(select([['0', t('market.sift.anyQuality', 'Any quality')], ...QUALITY_NAMES.slice(1).map((n, i) => [String(i + 1), i + 1 === MASTERWORK ? n : t('prof.work.comm.orBetter', '{quality} or better', { quality: n })])],
        String(st.quality), (v) => { st.quality = Math.max(0, Math.min(MASTERWORK, Math.floor(Number(v)) || 0)); refilter(); }, t('market.sift.qualityLabel', 'Least quality')));
    }
    const sorts = /** @type {Record<string, ReadonlyArray<string>>} */ (MARKET_SORTS)[st.view] ?? null;
    if (sorts) row.append(select(sorts.map((k) => [k, sortWord(k)]), st.sort ?? sorts[0], (v) => { st.sort = v; refilter(); }, t('market.sift.sortLabel', 'Order')));
    return row;
  }
  function findNode() {
    const find = /** @type {HTMLInputElement} */ (el('input', 'notice-input market-search'));
    find.placeholder = t('market.sift.find', 'Search by name');
    find.setAttribute('aria-label', t('market.sift.findLabel', 'Search the pieces by name'));
    find.setAttribute('data-focus', `find|${st.view}`);
    find.maxLength = MARKET_QUERY_MAX;
    find.value = st.find;
    const typed = typedField(find, 300, refilter);
    find.oninput = () => { st.find = find.value; typed(); };
    return find;
  }
  const sortWord = (k) => (k === 'dear' ? t('market.sift.dear', 'Dearest first') : k === 'new' ? t('market.sift.new', 'Newest first')
    : k === 'quality' ? t('market.sift.quality', 'Best quality first') : k === 'ending' ? t('market.sift.ending', 'Ending soonest') : t('market.sift.cheap', 'Cheapest first'));
  function pagerNode() {
    const total = Number(st.data?.total);
    if (!MARKET_PAGED_VIEWS.includes(st.view) || !Number.isSafeInteger(total)) return null;
    const page = Number.isSafeInteger(st.data?.page) ? st.data.page : 0;
    const pages = Math.max(page + 1, Math.min(MARKET_PAGES_MAX, Math.ceil(total / MARKET_SHOWN)));
    if (pages <= 1) return null;
    const nav = el('nav', 'market-pager');
    nav.setAttribute('aria-label', t('market.page.label', 'Pages'));
    const turn = (to) => { if (st.loading) return; st.page = to; st.picked = null; st.toTop = true; load(false); };
    const prev = button('market-page market-prev', t('market.page.prev', 'Previous'), () => turn(page - 1));
    const next = button('market-page market-next', t('market.page.next', 'Next'), () => turn(page + 1));
    prev.disabled = page === 0;
    next.disabled = page + 1 >= pages;
    prev.setAttribute('data-focus', 'pager|prev');
    next.setAttribute('data-focus', 'pager|next');
    const said = el('span', 'market-pageof', t('market.page.of', 'Page {page, number} of {pages, number} · {total, number} in all', { page: page + 1, pages, total }));
    said.setAttribute('aria-live', 'polite');
    nav.append(prev, said, next);
    return nav;
  }
  const toTop = (list) => {
    if (!st.toTop || st.loading) return;
    st.toTop = false;
    Promise.resolve().then(() => { try { list.scrollIntoView?.({ block: 'start' }); } catch { } });
  };

  function currencyNode() {
    if (!goldOk() || !CURRENCY_VIEWS.includes(st.view)) return null;
    return select([['marks', 'Argents'], ['gold', 'Gold']], st.currency, (v) => { st.currency = v === 'gold' ? 'gold' : 'marks'; refilter(); }, 'Currency');
  }

  const pick = (row) => { st.picked = st.picked === row.id ? null : row.id; st.qty = pickOf(row); ui.rerender(); };
  const wake = frameWake(() => ui.rerender());
  const named = (text, pic) => { const n = el('b', null, text); if (pic) { if (n.prepend) n.prepend(pic); else n.append(pic); } return n; };
  const matPic = (key) => pictureNode(m.picture?.(key, wake) ?? null, el, 'market-pic');
  const itemPic = (it) => pictureNode(m.itemPicture?.(it, wake) ?? null, el, 'market-pic');
  const piecePic = (p) => pictureNode(m.piecePicture?.(p, wake) ?? null, el, 'market-pic');
  function rowButton(row, cls) {
    const b = el('button', `market-row${cls}${st.picked === row.id ? ' on' : ''}`);
    b.setAttribute('type', 'button');
    b.setAttribute('aria-expanded', st.picked === row.id ? 'true' : 'false');
    b.onclick = () => pick(row);
    return b;
  }
  function materialRow(row) {
    const med = st.data?.medians?.[row.material];
    const b = rowButton(row, '');
    b.append(named(`${m.name(row.material)} x${row.units.toLocaleString('en-US')}`, matPic(row.material)),
      el('span', 'market-price', `${priceText(row.price, row.currency)} each`),
      el('span', 'market-where', `${where(row)}${roadText(row)}`),
      el('span', 'market-median', `median ${medianText(med?.median ?? null)}`));
    const line = medianLineNode(med?.line);
    if (line) b.append(line);
    if (row.mine) b.append(el('span', 'market-mine', 'yours'));
    if (row.reports != null) b.append(el('span', 'market-mod', plural(row.reports, 'report')));
    return b;
  }
  function pieceRow(row) {
    const p = row.piece;
    const b = rowButton(row, ' market-piece');
    b.append(named(m.pieceName(p), piecePic(p)),
      el('span', 'market-quality', [QUALITY_NAMES[p.quality] ?? null, p.maker ? `made by ${p.maker}` : null, wearText(p.wear)].filter(Boolean).join(' · ')),
      el('span', 'market-price', priceText(row.price, row.currency)),
      el('span', 'market-where', `${where(row)}${roadText(row)}`));
    if (row.mine) b.append(el('span', 'market-mine', 'yours'));
    if (row.reports != null) b.append(el('span', 'market-mod', plural(row.reports, 'report')));
    return b;
  }
  function goodRow(row) {
    const it = row.item;
    const b = rowButton(row, ' market-piece market-good');
    b.append(named(goodName(it), itemPic(it)),
      el('span', 'market-quality', wearText(wearOf(it)) ?? 'whole'),
      el('span', 'market-price', priceText(row.price, row.currency)),
      el('span', 'market-where', `${where(row)}${roadText(row)}`));
    if (isStolen(it)) b.append(el('span', 'market-stolen', stolenTag()));
    if (row.mine) b.append(el('span', 'market-mine', 'yours'));
    if (row.reports != null) b.append(el('span', 'market-mod', plural(row.reports, 'report')));
    return b;
  }
  function pickedBar(row) {
    const bar = el('div', 'market-bar');
    const piece = row.kind === 'piece' || row.kind === 'item';
    const unitsNow = () => (piece ? 1 : intOf(st.qty, 1, row.units));
    const what = (units) => (row.kind === 'item' ? goodName(row.item) : piece ? m.pieceName(row.piece) : `${units} ${m.countName(row.material, units)}`);
    const ask = el('span', 'market-ask');
    ask.setAttribute('aria-live', 'polite');
    const gold = row.currency === 'gold';
    const buy = button('primary market-buy', m.book.busy ? t('market.buy.busy', 'Buying...') : t('market.buy.label', 'Buy'), () => {
      const units = unitsNow(), courier = courierOf(row, units), w = what(units);
      return act(() => m.book.buy({ region: m.region, listing: row.id, units, max: units * row.price + (courier ?? 0), hubs: m.hubs, ...at(), ...(gold ? { currency: 'gold' } : {}) }, m.mint),
        (d) => (d?.sale?.here ? `Bought ${w}.` : `Bought ${w}. The courier brings it from ${m.regionNameOf(row.region)} in ${arrivalText(d?.sale?.arrivesAt, ui.nowS())}.`));
    });
    const refresh = () => {
      const units = unitsNow(), courier = courierOf(row, units), total = units * row.price;
      ask.textContent = courier == null ? `The couriers do not know the road to ${m.regionNameOf(row.region)} yet.`
        : gold ? `Buy ${what(units)} for ${goldText(total)}${courier ? ` + ${goldText(courier)} courier` : ''}? From your purse, then your account here.`
          : `Buy ${what(units)} for ${marksText(total)}${courier ? ` + ${courier} courier` : ''}?`;
      buy.disabled = ui.busy() || row.mine || courier == null || (gold && !goldOk()) || shortOf(total + (courier ?? 0), row.currency);
    };
    if (!piece) {
      const n = numberInput(unitsNow(), 1, row.units, t('market.buy.unitsLabel', 'Units to buy'), `qty|${row.id}`);
      n.oninput = () => { st.qty = intOf(n.value, 1, row.units); refresh(); };
      bar.append(n);
    }
    refresh();
    if (row.kind === 'item' && isStolen(row.item)) bar.append(el('p', 'market-stolenline', stolenLine()));
    bar.append(ask, buy);
    if (!row.mine) bar.append(button('market-report', 'Report', () => act(() => m.book.report(row.id), t('market.report.done', 'Reported. A moderator will look at it.'))));
    if (row.reports != null) bar.append(button('market-remove', 'Remove', () => act(() => m.book.remove(row.id), t('market.remove.goodsDone', 'Removed. Its goods go back to its seller.'))));
    return bar;
  }

  const endsText = (endsAt) => (endsAt - ui.nowS() <= 0 ? 'ended' : `ends in ${arrivalText(endsAt, ui.nowS())}`);
  const standing = (a) => (a.high == null ? `opening ${marksText(a.opening)} · no bids yet` : `${marksText(a.high)} (${plural(a.bids, 'bid')})`);
  function auctionRow(a) {
    const p = a.piece;
    const b = rowButton(a, ' market-piece market-auction');
    b.append(named(m.pieceName(p), piecePic(p)),
      el('span', 'market-quality', [QUALITY_NAMES[p.quality] ?? null, p.maker ? `made by ${p.maker}` : null, wearText(p.wear)].filter(Boolean).join(' · ')),
      el('span', 'market-price', standing(a)),
      el('span', 'market-where', `${where(a)}${roadText({ ...a, kind: 'piece' })} · ${endsText(a.endsAt)}`));
    if (a.mine) b.append(el('span', 'market-mine', 'yours'));
    else if (a.leading) b.append(el('span', 'market-mine', t('market.auction.bidLeads', 'your bid leads')));
    if (a.reports != null) b.append(el('span', 'market-mod', plural(a.reports, 'report')));
    return b;
  }
  function auctionBar(a) {
    const bar = el('div', 'market-bar');
    if (a.mine) {
      bar.append(el('span', 'market-ask', a.bids ? `Your auction: ${standing(a)}. It cannot be cancelled once bid on.` : t('market.auction.mineNoBids', 'Your auction. No bids yet.')));
      if (!a.bids) bar.append(button('market-cancel', 'Cancel', () => act(() => m.book.cancel(a.id, m.mint), t('market.cancel.masterworkDone', 'Canceled. Your Masterwork is back, but the fee is kept.'))));
      return bar;
    }
    if (a.leading) {
      bar.append(el('span', 'market-ask', `Your bid of ${marksText(a.high)} leads. It is held until you are outbid or the auction ends.`));
    } else if (a.next > AUCTION_BID_MAX) {
      bar.append(el('span', 'market-ask', `The next bid (${marksText(a.next)}) is more than an account can hold.`));
    } else {
      const courier = courierOf({ ...a, kind: 'piece' }, 1);
      const amountNow = () => Math.max(a.next, intOf(st.bid[a.id] ?? a.next, a.next, AUCTION_BID_MAX));
      const n = numberInput(amountNow(), a.next, AUCTION_BID_MAX, t('market.auction.bidLabel', 'Your bid in Imperial Argents'), `bid|${a.id}`);
      const ask = el('span', 'market-ask');
      ask.setAttribute('aria-live', 'polite');
      const go = button('primary market-bid', 'Bid', () => {
        const amount = amountNow();
        return act(() => m.book.bid({ region: m.region, auction: a.id, amount, hubs: m.hubs }),
          `Your bid of ${marksText(amount)} leads. It is held until you are outbid or the auction ends.`);
      });
      const refresh = () => {
        const amount = amountNow();
        ask.textContent = courier == null ? `The couriers do not know the road to ${m.regionNameOf(a.region)} yet.`
          : `Bid ${marksText(amount)}${courier ? ` + ${courier} courier` : ''}? At least ${marksText(a.next)}.`;
        go.disabled = ui.busy() || courier == null || short(amount + (courier ?? 0));
      };
      n.oninput = () => { st.bid[a.id] = intOf(n.value, a.next, AUCTION_BID_MAX); refresh(); };
      refresh();
      bar.append(n, ask, go);
    }
    bar.append(button('market-report', 'Report', () => act(() => m.book.report(a.id), t('market.report.done', 'Reported. A moderator will look at it.'))));
    if (a.reports != null) bar.append(button('market-remove', 'Remove', () => act(() => m.book.remove(a.id), t('market.remove.auctionDone', 'Removed. Its bid is returned and its piece goes back to its seller.'))));
    return bar;
  }

  function weaversNode() {
    const box = el('div', 'market-counter');
    box.append(el('h4', null, t('market.counter.weavers', 'The Weavers\' counter')));
    for (const w of m.weavers) {
      const row = el('div', 'market-counterrow');
      const count = () => intOf(st.weave[w.key] ?? 1, 1, 100);
      const inp = numberInput(count(), 1, 100, `Bolts of ${m.name(w.key)}`, `weave|${w.key}`);
      const b = button('market-weave', '', () => ui.run(() => m.stock(w.key, count())));
      const refresh = () => {
        b.textContent = `Buy for ${marksText(w.marks * count())}`;
        b.disabled = ui.busy() || short(w.marks * count());
      };
      inp.oninput = () => { st.weave[w.key] = intOf(inp.value, 1, 100); refresh(); };
      refresh();
      row.append(named(m.name(w.key), matPic(w.key)), el('span', 'market-price', `${marksText(w.marks)} a bolt`), inp, b);
      box.append(row);
    }
    box.append(el('p', 'notice-tip', t('market.counter.weaversTip', 'Into your Stores, for the loom.')));
    return box;
  }

  function suppliersNode() {
    const box = /** @type {any} */ (el('details', 'market-suppliers'));
    box.open = st.suppliersOpen === true;
    box.addEventListener?.('toggle', () => { st.suppliersOpen = !!box.open; });
    box.append(el('summary', null, MARKET_WORDS.suppliers), weaversNode());
    if ((m.apothecaries ?? []).length) box.append(apothecariesNode());
    return box;
  }
  function apothecariesNode() {
    const box = el('div', 'market-counter');
    box.append(el('h4', null, t('market.counter.apothecaries', 'The Apothecaries\' counter')));
    for (const w of m.apothecaries ?? []) {
      const row = el('div', 'market-counterrow');
      const count = () => intOf(st.weave[w.key] ?? 1, 1, 100);
      const inp = numberInput(count(), 1, 100, `Measures of ${m.name(w.key)}`, `apothecary|${w.key}`);
      const b = button('market-weave', '', () => ui.run(() => m.stock(w.key, count())));
      const refresh = () => {
        b.textContent = `Buy for ${marksText(w.marks * count())}`;
        b.disabled = short(w.marks * count()) || ui.busy();
      };
      inp.oninput = () => { st.weave[w.key] = intOf(inp.value, 1, 100); refresh(); };
      refresh();
      row.append(named(m.name(w.key), matPic(w.key)), el('span', 'market-price', `${marksText(w.marks)} a measure`), inp, b);
      box.append(row);
    }
    box.append(el('p', 'notice-tip', t('market.counter.apothecariesTip', 'For the alchemy station, into your Stores.')));
    return box;
  }

  const heldState = (pv) => (st.view !== 'mine' ? null : st.data?.ways?.[pv] ?? (st.data?.ways && !heldIds().includes(pv) ? 'unasked' : null));
  const pieceListedAsCrafted = (pv) => (st.data?.ways ? ['yours', 'unasked'].includes(/** @type {string} */ (heldState(pv))) : true);
  const craftedWhy = (item) => {
    if (typeof item?.provenance !== 'string') return null;
    const h = heldState(item.provenance);
    if (h === 'yours' && (item.foodStage ?? 0) > 0) return SPOILED_DISH_WHY;
    if (h === 'yours' && !asMinted(item)) return changedPieceWhy();
    return h === 'other' || h === 'none' || h === 'unasked' ? null : h === 'yours' ? t('market.why.madeByYou', 'made by you. List it as a crafted piece') : h === 'elsewhere' ? t('market.why.listedAlready', 'on the market already') : t('market.why.lookingUp', 'being looked up');
  };
  const field = (name, input, cls = '') => {
    const f = el('label', `market-field${cls ? ` ${cls}` : ''}`);
    f.append(el('span', 'notice-label', name), input);
    return f;
  };
  function kindsNode(kinds) {
    const row = el('div', 'market-kinds');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t('market.list.kinds', 'What to list'));
    for (const [k, icon] of kinds) {
      const b = chipButton(`market-kind${st.list.kind === k ? ' on' : ''}`, listKindWord(k), () => {
        KIND_KEPT.set(m.book, k);
        if (st.list.kind !== k) { st.list.kind = k; ui.rerender(); }
      });
      b.setAttribute('aria-pressed', st.list.kind === k ? 'true' : 'false');
      b.setAttribute('data-kind', k);
      b.setAttribute('data-dficon', icon);
      b.setAttribute('data-focus', `list-kind|${k}`);
      row.append(b);
    }
    return row;
  }
  const goodSub = (it) => [packTierWord(it), wearText(wearOf(it))].filter(Boolean).join(' · ') || null;
  function listForm() {
    const box = el('div', 'market-listform');
    box.append(el('h4', null, t('market.list.title', 'List on the market')));
    const fields = el('div', 'market-fields');
    const above = [];
    const packOk = goldOk() && !!m.goods;
    if (st.list.kind === 'item' && !packOk) st.list.kind = null;
    if (!st.list.kind) st.list.kind = packOk && (m.goods?.() ?? []).some((g) => !(g.why ?? craftedWhy(g.item))) ? 'item' : 'material';
    box.append(kindsNode(LIST_KINDS.filter(([k]) => k !== 'item' || packOk)));
    const gold = goldOk() && st.list.kind !== 'auction' && (st.list.currency === 'gold' || st.list.kind === 'item');
    if (goldOk() && st.list.kind !== 'auction' && st.list.kind !== 'item') {
      fields.append(field(t('market.list.pricedIn', 'Priced in'), select([['marks', t('market.list.pricedMarks', 'Priced in Imperial Argents')], ['gold', t('market.list.pricedGold', 'Priced in gold')]], st.list.currency, (v) => { st.list.currency = v === 'gold' ? 'gold' : 'marks'; ui.rerender(); }, 'Currency')));
    }
    const cur = gold ? 'gold' : 'marks';
    const unitWord = gold ? 'gold' : t('market.list.unitMarks', 'Imperial Argents');
    const price = numberInput(st.list.price, 1, MARKET_PRICE_MAX, `Price in ${unitWord}`, 'list-price');
    const hint = el('p', 'notice-tip');
    const notes = el('div', 'market-formnotes');
    const b = button('primary market-dolist', 'List', () => send());
    b.setAttribute('data-focus', 'list-do');
    const listingsMax = m.book.state.listingsMax ?? MARKET_LISTINGS_MAX;
    const full = (m.book.state.counts?.listings ?? 0) >= listingsMax;
    let can = () => false, send = () => {}, worth = () => 0;
    if (st.list.kind === 'material') {
      const listable = (key) => (gold ? listableUnits(m.stores().get(key), cur) : held(key));
      const keys = [...new Set([...m.stores().keys(), ...(gold ? [] : [...(m.carried?.().keys() ?? [])])])].filter((k) => listable(k) > 0);
      if (!keys.includes(st.list.material)) st.list.material = keys[0] ?? '';
      const most = listable(st.list.material);
      st.list.units = intOf(st.list.units, 1, Math.max(1, Math.min(most, MARKET_UNITS_MAX)));
      const units = numberInput(st.list.units, 1, Math.max(1, Math.min(most, MARKET_UNITS_MAX)), t('market.list.unitsLabel', 'Units to list'), 'list-units');
      const carriedSaid = el('p', 'notice-tip');
      const sayCarried = () => {
        const short = gold || !st.list.material ? 0 : Math.max(0, st.list.units - inStores(st.list.material));
        carriedSaid.textContent = short ? `${plural(short, 'unit')} of it ${short === 1 ? 'goes' : 'go'} into your Stores from your bag and pack first.` : '';
      };
      units.oninput = () => { st.list.units = intOf(units.value, 1, Math.max(1, Math.min(most, MARKET_UNITS_MAX))); sayCarried(); refresh(); };
      fields.append(keys.length ? field('Material', select(keys.map((k) => [k, `${m.name(k)} (${listable(k).toLocaleString('en-US')})`]), st.list.material, (v) => { st.list.material = v; ui.rerender(); }, 'Material'), 'market-field-wide')
        : el('span', 'notice-tip', gold ? t('market.list.noGoldStores', 'Your Stores hold nothing that sells for gold.') : MARKET_WORDS.noStores),
      field('Units', units), field(`${unitWord} each`, price));
      notes.append(carriedSaid);
      const walled = walledText(m.stores(), gold ? 'gold' : 'marks', m.name);
      if (walled) notes.append(el('p', 'notice-tip market-refused', walled));
      worth = () => st.list.units * st.list.price;
      can = () => !!st.list.material && most >= st.list.units && worth() <= MARKET_WORTH_MAX;
      const req = () => ({ region: m.region, kind: 'material', material: st.list.material, units: st.list.units, price: st.list.price, hubs: m.hubs, ...at(), ...(gold ? { currency: 'gold' } : {}) });
      send = () => act(() => (gold ? m.book.list(req()) : fromCarried(st.list.material, st.list.units, () => m.book.list(req()))),
        `Listed ${st.list.units} ${m.countName(st.list.material, st.list.units)} at ${priceText(st.list.price, cur)} each.`);
      sayCarried();
    } else if (st.list.kind === 'item') {
      const all = (m.goods?.() ?? []).map((g) => ({ ...g, why: g.why ?? craftedWhy(g.item) }));
      const goods = all.filter((g) => !g.why);
      if (!goods.some((g) => g.item === st.list.good)) st.list.good = null;
      const chosen = goods.find((g) => g.item === st.list.good) ?? null;
      const entries = all.map((g) => ({ item: g.item, name: goodName(g.item), sub: goodSub(g.item), why: g.why }));
      above.push(packPickerNode({ entries, chosen: st.list.good, sift: st.list.sifts.item, pick: (it) => { st.list.good = st.list.good === it ? null : it; ui.rerender(); },
        picture: m.itemPicture ?? null, wake, label: t('market.list.packLabel', 'The pieces in your pack'), focus: 'list-good',
        empty: t('market.list.packEmpty', 'Nothing in your pack can go on the market.'), refusedWhat: t('market.list.refused', 'Not for the market'), redraw: () => ui.rerender() }),
      packCardNode(entries.find((e) => e.item === chosen?.item) ?? null, { picture: m.itemPicture ?? null, wake, look: itemLookRows,
        none: t('market.list.pickPack', 'Press a piece above to look at it and set its price.') }));
      fields.append(field(t('market.list.priceGold', 'Price in gold'), price));
      worth = () => st.list.price;
      can = () => !!chosen;
      send = () => act(() => {
        const g = /** @type {any} */ (m.good)?.(chosen?.item);
        if (!g?.offered || !(g.pick >= 0)) return Promise.resolve({ ok: false, error: 'piece-held' });
        const hub = m.hubs?.[m.region];
        return m.book.list({ region: m.region, kind: 'item', item: g.offered, pick: g.pick, price: st.list.price, hubs: hub ? { [m.region]: hub } : {}, currency: 'gold' }, null, g);
      }, `Listed ${chosen ? goodName(chosen.item) : 'it'} at ${goldText(st.list.price)}.`);
    } else {
      const auction = st.list.kind === 'auction';
      const all = m.pieces().filter((p) => !auction || p.item.quality === MASTERWORK);
      const pieces = all.filter((p) => pieceListedAsCrafted(p.item.provenance));
      const others = all.filter((p) => heldState(p.item.provenance) === 'other' || heldState(p.item.provenance) === 'none').length;
      const elsewhere = all.filter((p) => heldState(p.item.provenance) === 'elsewhere').length;
      const pk = auction ? 'auction' : 'piece';
      if (!pieces.some((p) => p.item.provenance === st.list.pieces[pk])) st.list.pieces[pk] = '';
      const chosen = pieces.find((p) => p.item.provenance === st.list.pieces[pk]) ?? null;
      const pieceSub = (p) => [packTierWord(p.item), auction ? null : QUALITY_NAMES[p.item.quality] ?? null, wearText(wearOf(p.item)), p.where === 'home' ? t('market.list.yourHome', 'your home') : null].filter(Boolean).join(' · ') || null;
      const entries = pieces.map((p) => ({ key: `piece|${p.item.provenance}`, item: p.item, name: p.name, sub: pieceSub(p), why: null }));
      above.push(packPickerNode({ entries, chosen: chosen?.item ?? null, sift: st.list.sifts[auction ? 'auction' : 'piece'],
        pick: (it) => { st.list.pieces[pk] = st.list.pieces[pk] === it.provenance ? '' : it.provenance; ui.rerender(); },
        words: { find: t('market.sift.find', 'Search by name'), findLabel: t('market.sift.find', 'Search by name'), none: t('pack.pick.noneAny', 'Nothing matches.') },
        picture: m.itemPicture ?? null, wake, label: auction ? t('market.list.mwLabel', 'Your Masterworks') : t('market.list.craftedLabel', 'Your crafted pieces'), focus: auction ? 'list-mw' : 'list-piece',
        empty: auction ? t('market.list.mwEmpty', 'You carry no Masterwork to auction.') : t('market.list.craftedEmpty', 'You carry no crafted piece to sell.'), refusedWhat: t('market.list.refused', 'Not for the market'), redraw: () => ui.rerender() }),
      packCardNode(entries.find((e) => e.item === chosen?.item) ?? null, { picture: m.itemPicture ?? null, wake, look: itemLookRows,
        none: auction ? t('market.list.pickMw', 'Press a Masterwork above to look at it and set its opening bid.') : t('market.list.pickPack', 'Press a piece above to look at it and set its price.') }));
      fields.append(field(auction ? t('market.list.openingBid', 'Opening bid (Imperial Argents)') : `Price in ${unitWord}`, price));
      const them = (n) => (n === 1 ? 'it' : 'them');
      if (others) notes.append(el('p', 'notice-tip', `${plural(others, 'crafted piece')} you hold ${others === 1 ? 'is' : 'are'} made by another player, and only the maker can sell ${them(others)} as crafted.${goldOk() && m.goods ? ` List ${them(others)} from your pack for gold instead.` : ''}`));
      if (elsewhere) notes.append(el('p', 'notice-tip', `${plural(elsewhere, 'crafted piece')} you hold ${elsewhere === 1 ? 'is' : 'are'} already listed, on the road or in a home.`));
      worth = () => st.list.price;
      can = () => !!chosen;
      const piece = () => ({ item: chosen.item, where: chosen.where, take: () => m.take(chosen.item, chosen.where), putBack: m.putBack });
      send = auction
        ? () => act(() => m.book.auction({ region: m.region, provenance: chosen.item.provenance, wear: wearOf(chosen.item), opening: st.list.price, hubs: m.hubs, ...at() }, piece()),
          `${chosen?.name} is up for auction, opening at ${marksText(st.list.price)}.`)
        : () => act(() => m.book.list({ region: m.region, kind: 'piece', provenance: chosen.item.provenance, wear: wearOf(chosen.item), price: st.list.price, hubs: m.hubs, ...at(), ...(gold ? { currency: 'gold' } : {}) }, piece()),
          `Listed ${chosen?.name} at ${priceText(st.list.price, cur)}.`);
    }
    const refresh = () => {
      const fee = listingFee(worth());
      const pct = m.tithe?.() ?? null;
      const less = pct > 0 ? `${saleTax(100)}% tax and the ${pct}% Tithe` : `${saleTax(100)}% tax`;
      const goldGets = goldText(goldSaleOf(0, worth()).gets);
      hint.textContent = full ? `You have ${listingsMax} listings up, the most allowed here. Cancel one or wait for a sale.`
        : worth() > MARKET_WORTH_MAX ? `A listing is worth at most ${priceText(MARKET_WORTH_MAX, cur)}. List fewer, or ask less.`
        : st.list.kind === 'item' ? `No fee to list. Up for 72 hours on every board. If it sells you get ${goldGets} (after a 1% fee and ${saleTax(100)}% tax), collected at a bank. It leaves your pack now and comes back if it does not sell.`
        : gold ? `No fee to list. Up for 72 hours on every board. If it all sells you get ${goldGets} (after a 1% fee and ${saleTax(100)}% tax), collected at a bank. Goods bought with Imperial Argents, and pieces made with them, sell only for Imperial Argents.`
        : st.list.kind === 'auction'
          ? `Fee ${marksText(fee)}, kept if you cancel (only before the first bid). Runs ${AUCTION_S / 3600} hours on every board. Each bid beats the last by ${AUCTION_RAISE_PCT}%, and a bid in the last ${AUCTION_LATE_S / 60} minutes adds ${AUCTION_ADD_S / 60} minutes. You get the top bid, less ${less}${pct == null ? t('market.list.andTithe', ' and any Tithe') : ''}.`
          : `Fee ${marksText(fee)}, kept if you cancel. Up for 72 hours on every board. If it all sells you get ${marksText(sellerGets(worth(), pct ?? 0))}, after ${less}${pct == null ? t('market.list.beforeTithe', ', before any Tithe') : ''}.`;
      b.disabled = ui.busy() || full || !can() || (!gold && short(fee));
    };
    price.oninput = () => { st.list.price = intOf(price.value, 1, MARKET_PRICE_MAX); refresh(); };
    refresh();
    fields.append(b);
    box.append(...above, fields, notes, hint);
    return box;
  }

  function orderForm() {
    const box = el('div', 'market-orderform');
    box.append(el('h4', null, t('market.order.title', 'Post a buy order')));
    const cat = marketCatalogue();
    if (!st.post.material) st.post.material = cat[0]?.key ?? '';
    const units = numberInput(st.post.units, 1, MARKET_UNITS_MAX, t('market.order.unitsLabel', 'Units wanted'), 'post-units');
    const price = numberInput(st.post.price, 1, MARKET_PRICE_MAX, t('market.order.argentsEach', 'Argents each'), 'post-price');
    const fields = el('div', 'market-fields');
    fields.append(field('Material', select(cat.map((c) => [c.key, `${m.name(c.key)} (tier ${c.tier})`]), st.post.material, (v) => { st.post.material = v; ui.rerender(); }, t('market.order.materialLabel', 'Material wanted')), 'market-field-wide'),
      field('Units', units), field(t('market.order.argentsEach', 'Argents each'), price));
    const hint = el('p', 'notice-tip');
    const full = (m.book.state.counts?.orders ?? 0) >= MARKET_ORDERS_MAX;
    const b = button('primary market-post', t('market.order.post', 'Post the order'), () => act(() => m.book.order({ region: m.region, material: st.post.material, units: st.post.units, price: st.post.price, hubs: m.hubs }),
      `Your order for ${st.post.units} ${m.countName(st.post.material, st.post.units)} is up.`));
    const refresh = () => {
      const cost = st.post.units * st.post.price;
      hint.textContent = full ? `You have ${MARKET_ORDERS_MAX} orders up, the most allowed.`
        : `${marksText(cost)} is held while it stands (7 days, on every board). Sellers outside ${m.regionName} pay the courier. What is not filled comes back.`;
      b.disabled = ui.busy() || full || !st.post.material || short(cost);
    };
    units.oninput = () => { st.post.units = intOf(units.value, 1, MARKET_UNITS_MAX); refresh(); };
    price.oninput = () => { st.post.price = intOf(price.value, 1, MARKET_PRICE_MAX); refresh(); };
    refresh();
    fields.append(b);
    box.append(fields, hint);
    return box;
  }

  function orderRow(o) {
    const li = el('li', `market-order${o.mine ? ' mine' : ''}`);
    li.append(el('b', null, `${m.name(o.material)}`), el('span', 'market-price', `${o.left.toLocaleString('en-US')} of ${o.units.toLocaleString('en-US')} wanted at ${marksText(o.price)} each`));
    const med = st.data?.medians?.[o.material];
    if (med) li.append(el('span', 'market-median', `median ${medianText(med.median)}`));
    if (o.mine) {
      li.append(el('span', 'market-mine', 'yours'),
        el('span', 'market-state', o.state === 'open' ? `${plural(Math.max(0, Math.ceil((o.expiresAt - ui.nowS()) / 86400)), 'day')} left` : o.state));
      if (o.state === 'open') li.append(button('market-unorder', 'Withdraw', () => act(() => m.book.unorder(o.id), t('market.order.withdrawn', 'Withdrawn. What was held for it is back.'))));
      return li;
    }
    const have = held(o.material);
    const most = Math.max(1, Math.min(have, o.left));
    const count = () => intOf(st.fills[o.id] ?? Math.min(have, o.left), 1, most);
    const inp = numberInput(count(), 1, most, `Units of ${m.name(o.material)} to fill`, `fill|${o.id}`);
    const b = button('primary market-fill', '', () => { const n = count(); return act(() => fromCarried(o.material, n, () => m.book.fill({ region: m.region, order: o.id, units: n, hubs: m.hubs, least: fillPay(o, n) ?? 1, ...at() })),
      (d) => `Filled: ${marksText(d?.fill?.pay ?? 0)}.`); });
    const stores = inStores(o.material), carried = carriedOf(o.material);
    const haveText = `${stores.toLocaleString('en-US')} in your Stores${carried ? `, ${carried.toLocaleString('en-US')} carried` : ''}`;
    const says = el('span', 'notice-tip');
    says.setAttribute('aria-live', 'polite');
    const refresh = () => {
      const n = count(), pay = fillPay(o, n), c = courierOf(o, n);
      b.textContent = `Fill ${n} from the Stores`;
      b.disabled = ui.busy() || have < 1 || pay == null || pay < 1;
      says.textContent = `${haveText} - ${c == null ? `the couriers do not know the road to ${m.regionNameOf(o.region)} yet`
        : pay < 1 ? (c ? `the courier to ${m.regionNameOf(o.region)} would take all it pays` : t('market.fill.paysNothing', 'after the tax it pays nothing. Fill more at once')) : `pays you ${marksText(pay)}${c ? ` after ${c} courier and tax` : t('market.fill.afterTax', ' after tax')}`}`;
    };
    inp.oninput = () => { st.fills[o.id] = intOf(inp.value, 1, most); refresh(); };
    refresh();
    li.append(el('span', 'market-where', where(o)), inp, b, says);
    return li;
  }

  function goldHeldNode() {
    const n = m.book.state.goldHeld ?? 0;
    if (!goldOk() || !(n > 0)) return null;
    const box = el('div', 'market-goldheld');
    box.append(el('span', 'market-ask', `Your sales hold ${goldText(n)} for you.`),
      button('primary market-collectgold', t('market.gold.collect', 'Collect into your bank here'), () => act(() => m.book.collectGold(m.region),
        (d) => `${goldText(d?.gold ?? n)} into your account at the bank of ${m.regionName}.`)));
    return box;
  }

  function mineNode() {
    const box = el('div', 'market-mine-view');
    const goldHeld = goldHeldNode();
    if (goldHeld) box.append(goldHeld);
    box.append(listForm());
    box.append(el('h4', null, MARKET_WORDS.yourListings));
    const rows = st.data?.rows ?? [];
    const ul = el('ul', 'market-list');
    for (const l of rows) {
      const li = el('li', `market-listing state-${l.state}`);
      li.append(el('b', null, l.kind === 'piece' ? m.pieceName(l.piece) : l.kind === 'item' ? goodName(l.item) : l.state === 'open' ? `${m.name(l.material)} - ${l.units} of ${l.listed} left` : `${m.name(l.material)} x${l.listed}`),
        el('span', 'market-price', `${priceText(l.price, l.currency)}${l.kind === 'material' ? ' each' : ''}`),
        el('span', 'market-where', l.region === m.region ? 'here' : m.regionNameOf(l.region)),
        el('span', 'market-state', l.state === 'open' ? `${plural(Math.max(0, Math.ceil((l.expiresAt - ui.nowS()) / 3600)), 'hour')} left` : l.state));
      if (l.state === 'open') li.append(button('market-cancel', 'Cancel', () => act(() => m.book.cancel(l.id, m.mint), l.currency === 'gold' ? t('market.cancel.goodsGold', 'Canceled. The goods are back.') : t('market.cancel.goodsFee', 'Canceled. The goods are back, but the fee is kept.'))));
      ul.append(li);
    }
    if (!rows.length && st.data) ul.append(el('li', 'notice-empty', MARKET_WORDS.noListings));
    box.append(ul);
    const auctions = st.data?.auctions ?? [];
    if (auctions.length) {
      box.append(el('h4', null, t('market.mine.auctions', 'Your auctions')));
      const al = el('ul', 'market-list');
      const said = { sold: (a) => `sold for ${marksText(a.high)}`, unsold: () => t('market.auction.unsold', 'no bid came, and it is on its way back'), cancelled: () => 'cancelled', removed: () => t('market.auction.removed', 'removed by a moderator') };
      for (const a of auctions) {
        const li = el('li', `market-listing state-${a.state}`);
        li.append(el('b', null, m.pieceName(a.piece)), el('span', 'market-price', standing(a)),
          el('span', 'market-state', a.state === 'open' ? endsText(a.endsAt) : (said[a.state]?.(a) ?? a.state)));
        if (a.state === 'open' && !a.bids) li.append(button('market-cancel', 'Cancel', () => act(() => m.book.cancel(a.id, m.mint), t('market.cancel.masterworkDone', 'Canceled. Your Masterwork is back, but the fee is kept.'))));
        al.append(li);
      }
      box.append(al);
    }
    const bids = st.data?.bids ?? [];
    if (bids.length) {
      box.append(el('h4', null, t('market.mine.bids', 'Your bids')));
      const bl = el('ul', 'market-list');
      for (const b of bids) {
        const word = b.state === 'high' ? (b.auctionState === 'open' ? `leading - ${endsText(b.endsAt)}` : 'leading')
          : b.state === 'won' ? t('market.bid.won', 'won, and it is on its way to you')
            : b.state === 'void' ? (b.returned ? t('market.bid.voidBack', 'void. Your Imperial Argents are back') : t('market.bid.voidLater', 'void. Your Imperial Argents come back the next time you look'))
              : b.returned ? t('market.bid.outbidBack', 'outbid. Your Imperial Argents are back') : t('market.bid.outbidLater', 'outbid. Your Imperial Argents come back the next time you look');
        bl.append(el('li', `market-listing state-${b.state}`, `${m.pieceName(b.piece)} - ${marksText(b.amount)}${b.courier ? ` + ${b.courier} courier` : ''} - ${word}`));
      }
      box.append(bl);
    }
    const orders = st.data?.orders ?? [];
    if (orders.length) {
      box.append(el('h4', null, t('market.mine.orders', 'Your buy orders')));
      const ol = el('ul', 'market-list');
      for (const o of orders) ol.append(orderRow(o));
      box.append(ol);
    }
    return box;
  }

  function historyNode() {
    const box = el('div', 'market-history');
    const cur = currencyNode();
    if (cur) { const row = el('div', 'market-filters'); row.append(cur); box.append(row); }
    const ul = el('ul', 'market-list');
    for (const h of st.data?.history ?? []) {
      const li = el('li', 'market-histrow');
      li.append(el('b', null, m.name(h.material)), el('span', 'market-units', `${h.units.toLocaleString('en-US')} sold this week`),
        el('span', 'market-median', `median ${medianText(h.median)}`));
      const line = medianLineNode(h.line);
      if (line) li.append(line);
      ul.append(li);
    }
    if (st.data && !(st.data.history?.length)) ul.append(el('li', 'notice-empty', MARKET_WORDS.noHistory));
    box.append(ul);
    const trades = st.data?.trades ?? [];
    if (trades.length) {
      box.append(el('h4', null, t('market.history.trades', 'Your trades')));
      const tl = el('ul', 'market-list');
      const verb = { bought: ['Bought', 'paid'], sold: ['Sold', t('market.trade.toYou', 'to you')], filled: [t('market.trade.filledWith', 'Filled an order with'), t('market.trade.toYou', 'to you')], ordered: [t('market.trade.orderTook', 'Your order took'), 'paid'],
        won: [t('market.trade.won', 'Won at auction'), 'paid'], auctioned: [t('market.trade.soldAuction', 'Sold at auction'), t('market.trade.toYou', 'to you')] };
      for (const t of trades) {
        const what = t.kind === 'piece' ? 'a crafted piece' : t.kind === 'item' ? goodName(t.item) : `${t.units} ${m.countName(t.material, t.units)}`;
        const [v, way] = verb[t.side] ?? [t.side, ''];
        tl.append(el('li', 'market-trade', `${v} ${what} - ${priceText(t.total, t.currency)} ${way} - ${agoText(t.at, ui.nowS())}`));
      }
      box.append(tl);
    }
    return box;
  }

  const byLanded = (rows) => {
    const sorts = /** @type {Record<string, ReadonlyArray<string>>} */ (MARKET_SORTS)[st.view] ?? null;
    return sorts && st.sort && st.sort !== sorts[0] ? [...rows] : [...rows].sort((a, b) => landed(a) - landed(b) || a.price - b.price);
  };
  const paged = (box, list) => {
    const pager = pagerNode();
    if (pager) box.append(pager);
    toTop(list);
  };

  function body() {
    const box = el('div', 'notice-cork market-body');
    const shut = !!st.error && !st.data && SHUT.includes(st.error);
    if (!shut) box.append(walletNode());
    box.append(viewsNode());
    const road = roadNode();
    if (road) box.append(road);
    if (st.error && !st.data) {
      const p = el('p', 'notice-empty', shut ? accountRefusalText(st.error) : st.error === 'offline' || st.error === 'server'
        ? MARKET_WORDS.slow : accountRefusalText(st.error));
      if (!shut) p.append(button('notice-retry', t('market.retry', 'Try again'), () => load(true)));
      box.append(p);
      if (shut) return box;
    }
    if (st.loading && !st.data) box.append(el('p', 'notice-empty', MARKET_WORDS.reading));
    if (st.view === 'auctions') {
      box.append(filtersNode(CRAFTED_FAMILIES));
      const rows = st.data?.rows ?? [];
      const list = el('div', 'market-rows');
      if (rows.length) list.append(listHead('market-auction', ['Masterwork', 'Quality', t('market.auction.standingBid', 'Standing bid')]));
      for (const a of rows) {
        list.append(auctionRow(a));
        if (st.picked === a.id) list.append(auctionBar(a));
      }
      if (st.data && !rows.length) list.append(el('p', 'notice-empty', st.family || marketQueryOf(st.find) ? t('market.auction.noneKind', 'No Masterwork of that kind is up for auction.') : t('market.auction.none', 'No Masterwork is up for auction.')));
      box.append(list);
      paged(box, list);
    } else if (st.view === 'materials' || st.view === 'crafted') {
      box.append(filtersNode(st.view === 'materials' ? LISTED_FAMILIES : CRAFTED_FAMILIES));
      const rows = byLanded(st.data?.rows ?? []);
      const list = el('div', 'market-rows');
      if (rows.length) list.append(st.view === 'materials' ? listHead('market-materialhead', ['Material', 'Price', 'From', t('market.head.median7', '7-day median')]) : listHead('market-piece', ['Piece', 'Quality', 'Price', 'From']));
      for (const r of rows) {
        list.append(st.view === 'materials' ? materialRow(r) : pieceRow(r));
        if (st.picked === r.id) list.append(pickedBar(r));
      }
      if (st.data && !rows.length) list.append(el('p', 'notice-empty', st.view === 'materials' ? MARKET_WORDS.noMaterials : MARKET_WORDS.noCrafted));
      box.append(list);
      paged(box, list);
      if (st.view === 'materials') box.append(suppliersNode());
    } else if (st.view === 'goods') {
      const filters = filtersNode(GOODS_FAMILIES);
      if (goldOk() && m.goods) filters.append(sellPackButton());
      box.append(filters);
      const rows = byLanded(st.data?.rows ?? []);
      const list = el('div', 'market-rows');
      if (rows.length) list.append(listHead('market-piece', ['Piece', 'Condition', 'Price', 'From']));
      for (const r of rows) {
        list.append(goodRow(r));
        if (st.picked === r.id) list.append(pickedBar(r));
      }
      if (st.data && !rows.length) list.append(el('p', 'notice-empty', st.family ? MARKET_WORDS.noGoodsKind : MARKET_WORDS.noGoods));
      if (!goldOk()) list.append(el('p', 'notice-tip', accountRefusalText('market-gold-realm')));
      box.append(list);
      paged(box, list);
    } else if (st.view === 'mine') box.append(mineNode());
    else if (st.view === 'orders') {
      box.append(filtersNode(LISTED_FAMILIES));
      const ul = el('ul', 'market-list');
      const orders = st.data?.orders ?? [];
      for (const o of orders) ul.append(orderRow(o));
      if (st.data && !orders.length) ul.append(el('li', 'notice-empty', MARKET_WORDS.noOrders));
      box.append(ul);
      paged(box, ul);
      box.append(orderForm());
    } else box.append(historyNode());
    return box;
  }

  return { body, open, load, prefetch, state: st };
}
