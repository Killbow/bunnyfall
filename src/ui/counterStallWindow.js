// @ts-check
// BUNNYFALL: the market stall's owner window (Merchant's Counter, Phase C; trade/counter/counterStall.js). For the stall's
// own character: how long the rental still runs; Renew at the band's fee today (shut, with the reason, while the stall is
// paid more than three hours ahead); Pack up behind a confirm, since unsold goods then go to the bank; the stall's
// listings (twelve at most) with Reprice and Take back; Add from pack, which is the home trader's own page with the stall
// as its vendor; and Open shop, which starts the haggling shift at the stall. Anyone else who presses a stall (another
// player, or another character of the owner's account) gets the single-trader page (trade/vendorHost.js) instead.
// The window's model (createCounterStallPanel) holds no DOM, so its rules are tested in node
// (tools/counterStallWindow.test.mjs); the window paints it as a kit window (ui/counterShell.js), as the haggle window is.
import { STALL_SLOTS, stallFeeOf, stallRenewRefusal } from '../net/counterStallLaw.js';
import {
  counterRefusalText, stallTitle, stallLeftLine, stallRenewRow, stallPackRow, stallPackAsk, stallPackKeep, stallSlotsLine,
  stallShelfHead, stallShelfEmpty, stallShelfCold, stallAddRow, stallRepriceRow, stallSetPriceRow, stallTakeRow, stallOpenShopRow,
  stallLeaveRow, stallPriceLine,
} from '../trade/counter/counterWords.js';
import { MARKET_PRICE_MAX } from '../net/marketLaw.js';
import { t } from './textManager.js';
import { h, uiButton, uiNote, uiInput, setLabel } from './kit/kit.js';
import { openCounterWindow } from './counterShell.js';

export const COUNTER_STALL_WINDOW_ID = 'counter-stall';

/**
 * @typedef {{
 *   host: { mine: () => any, isMine: (s: any) => boolean, renew: () => Promise<any>, pack: () => Promise<any>, reprice: (listing: string, price: number) => Promise<any> },
 *   now?: () => number, bandOf?: (map: number) => (string | null),
 *   stock?: (vendor: { map: number, id: string }) => (Promise<any> | null), take?: (row: any) => Promise<any>,
 *   nameOf?: (item: any) => string, stockPage?: (vendor: { map: number, id: string }, stall: any) => any,
 *   shop?: () => ({ label: string, disabled?: boolean, action: () => void } | null),
 *   traderPage?: (o: { vendor: { map: number, id: string }, own: boolean, owner: string }) => any,
 *   openOwner?: (stall: any) => any, showOverlay?: (overlay: any) => void, say?: (line: string) => void,
 * }} StallWindowDeps
 * `host` is the stall's client host; `stock(vendor)` reads a trader's listings (accountClient.vendor); `take(row)` takes a
 * listing back to the pack (vendorHost.js vendorTake); `stockPage(vendor)` opens the home trader's own page for the stall;
 * `shop()` is the stall shift's row (counterHost.js offerRow); `traderPage` the single-trader page for a visitor.
 */

/** The stall's vendor, as the trader machinery keys it. @param {any} stall */
const vendorOf = (stall) => ({ map: stall.map, id: stall.id });
/** A shift row's words as a button's: without the key hint the choice window gives it. @param {string} label */
const buttonWords = (label) => { const s = String(label ?? '').replace(/^[A-Z]: /, ''); return s ? s[0].toUpperCase() + s.slice(1) : s; };

/**
 * The owner window's model: what it shows and what each press does, with no DOM.
 * @param {StallWindowDeps} deps @param {any} stall the stall as pressed (a StallView)
 */
export function createCounterStallPanel(deps, stall) {
  const now = deps.now ?? (() => Date.now() / 1000);
  /** @type {any[]} */ let rows = [];
  let reading = false, cold = false, asking = false, gone = false, working = false;
  /** @type {string} */ let status = '';
  /** @type {Set<() => void>} */ const watchers = new Set();
  const changed = () => { for (const fn of watchers) fn(); };
  // The stall as the host knows it now (a renewal moves its end), else as it was pressed.
  const current = () => {
    const m = deps.host.mine();
    return m && !('held' in m) && m.id === stall.id ? m : stall;
  };
  const nameOf = (/** @type {any} */ item) => { try { return deps.nameOf?.(item) || t('vendor.name.piece', 'a piece'); } catch { return t('vendor.name.piece', 'a piece'); } };

  async function load() {
    if (!deps.stock || reading || gone) return;
    reading = true; changed();
    /** @type {any} */ let r = null;
    try { r = await deps.stock(vendorOf(stall)); } catch { r = null; }
    reading = false;
    if (r?.ok) { rows = Array.isArray(r.data?.rows) ? r.data.rows.filter((/** @type {any} */ x) => typeof x?.id === 'string') : []; cold = false; } else cold = true;
    changed();
  }
  /** One press that asks the service, then shows its answer and reads the listings again. @param {() => Promise<any>} start */
  async function run(start, reload = true) {
    if (working) return null;
    working = true; changed();
    /** @type {any} */ let r = null;
    try { r = await start(); } catch { r = null; } finally { working = false; }
    status = r?.text ?? '';
    changed();
    if (reload && !gone) await load();
    return r;
  }
  function renewState() {
    const s = current();
    const band = deps.bandOf?.(s.map) ?? null;
    const fee = band ? stallFeeOf(band) : null;
    if (fee == null) return { label: stallRenewRow(0), fee: null, disabled: true, note: counterRefusalText('stall-market') };
    const refused = stallRenewRefusal(s.until, now());
    return { label: stallRenewRow(fee), fee, disabled: !!refused, note: refused ? counterRefusalText(refused) : '' };
  }
  function shopState() {
    let row = null;
    try { row = deps.shop?.() ?? null; } catch { row = null; }
    if (!row) return null;
    // The open row carries the window's own words; the others (back to the counter, close, why not) keep the shift's.
    const opens = /open the shop/i.test(row.label);
    return { label: opens ? stallOpenShopRow() : buttonWords(row.label), disabled: !!row.disabled, action: row.action };
  }

  return {
    /** What the window shows now. */
    view() {
      const s = current();
      return {
        title: stallTitle(s.owner ?? '', true), left: stallLeftLine(s.until - now()), renew: renewState(),
        packing: asking, packAsk: stallPackAsk(), gone, working, reading, cold, status,
        slots: stallSlotsLine(rows.length, STALL_SLOTS),
        rows: rows.map((r) => ({ id: r.id, name: nameOf(r.item), price: Number(r.price) || 0, units: Number(r.units) > 1 ? Number(r.units) : 1 })),
        shop: gone ? null : shopState(),
      };
    },
    load,
    /** Calls `fn` whenever what the window shows has changed. @param {() => void} fn */
    watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
    renew() {
      if (renewState().disabled) return Promise.resolve(null);
      return run(() => deps.host.renew(), false);
    },
    askPack() { if (!gone) { asking = true; changed(); } },
    cancelPack() { asking = false; changed(); },
    /** Packs up: only after the confirm. */
    async confirmPack() {
      if (!asking || gone) return null;
      asking = false;
      const r = await run(() => deps.host.pack(), false);
      if (r?.ok) { gone = true; rows = []; changed(); }
      return r;
    },
    /** @param {string} listing @param {number} price */
    reprice(listing, price) {
      const p = Math.floor(Number(price));
      if (!(p >= 1 && p <= MARKET_PRICE_MAX)) return Promise.resolve(null);
      return run(() => deps.host.reprice(listing, p));
    },
    /** @param {string} listing */
    take(listing) {
      const row = rows.find((r) => r.id === listing);
      if (!row || !deps.take) return Promise.resolve(null);
      return run(() => /** @type {any} */ (deps.take)(row));
    },
    addFromPack() { return deps.stockPage?.(vendorOf(stall), current()) ?? false; },
    openShop() { const row = shopState(); if (row && !row.disabled) row.action(); },
  };
}

/**
 * What pressing a stall does: its own character gets the owner window; anyone else, the owner's other characters too,
 * the single-trader page with the stall as the vendor.
 * @param {StallWindowDeps} deps @returns {(stall: any) => void}
 */
export function counterStallUse(deps) {
  return (stall) => {
    if (!stall) return;
    if (deps.host.isMine(stall)) { (deps.openOwner ?? ((s) => openCounterStallWindow(deps, s)))(stall); return; }
    const opened = deps.traderPage?.({ vendor: vendorOf(stall), own: false, owner: stall.owner ?? '' });
    if (!opened) deps.say?.(`${stallTitle(stall.owner ?? '', false)}. ${stallLeftLine(stall.until - (deps.now?.() ?? Date.now() / 1000))}.`);
  };
}

// A listing's layout: the name takes the line and wraps; on a narrow window the price and the buttons go under it.
const ROW = { flexWrap: 'wrap', columnGap: 'var(--ui-gap)', rowGap: '4px' };
const NAME = { flex: '1 1 12em', minWidth: '0', whiteSpace: 'normal' };
const ACTS = { display: 'flex', flexWrap: 'wrap', gap: 'var(--ui-gap)', marginLeft: 'auto' };

/**
 * The owner window. @param {StallWindowDeps} deps @param {any} stall
 * @returns the window's overlay, or null without a document
 */
export function openCounterStallWindow(deps, stall) {
  if (typeof document === 'undefined' || !stall) return null;
  const panel = createCounterStallPanel(deps, stall);
  const status = uiNote('');
  status.classList.add('cs-status');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const leave = uiButton({ label: stallLeaveRow(), onPress: () => overlay.dispose() });
  const opened = openCounterWindow({ id: COUNTER_STALL_WINDOW_ID, title: panel.view().title, foot: [status, leave], onClose: () => unwatch() });
  if (!opened) return null;
  const { win, overlay, keepFocus } = opened;

  const left = h('p', { class: 'cs-left', style: { margin: '0' } });
  const renewNote = uiNote('');
  const renew = uiButton({ label: '', onPress: () => panel.renew() });
  const pack = uiButton({ label: stallPackRow(), kind: 'danger', onPress: () => panel.askPack() });
  // Renew's words carry the fee and may not fit a phone's width on one line: they wrap rather than run off.
  Object.assign(renew.style, { whiteSpace: 'normal', maxWidth: '100%' });
  const tend = h('div', { class: 'cs-tend', style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--ui-gap)' } }, renew, pack);
  const asking = h('div', { class: 'cs-pack ui-stack', role: 'alertdialog', style: { gap: '6px' } });
  const shelfHead = h('h3', { class: 'ui-heading' });
  const shelf = h('div', { class: 'ui-list cs-rows', role: 'list', style: { overflow: 'visible' } });
  const add = uiButton({ label: stallAddRow(), onPress: () => { overlay.dispose(); panel.addFromPack(); } });
  const shopNote = uiNote('');
  const shop = uiButton({ label: stallOpenShopRow(), kind: 'primary', onPress: () => { overlay.dispose(); panel.openShop(); } });
  const tail = h('div', { class: 'cs-shop', style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--ui-gap)', alignItems: 'center' } }, add, shop);
  win.body.append(left, tend, renewNote, asking, shelfHead, shelf, tail, shopNote);

  /** @type {string | null} the listing whose price is being set */
  let pricing = null;
  /** One listing: its name, price, and Reprice / Take back (or the price field while repricing). @param {any} r @param {any} v */
  function rowNode(r, v) {
    const node = h('div', { class: 'ui-row cs-row', role: 'listitem', style: ROW },
      h('span', { class: 'ui-row-main', style: NAME }, r.units > 1 ? `${r.name} × ${r.units}` : r.name),
      h('span', { class: 'ui-row-value' }, stallPriceLine(r.price, r.units)));
    const acts = h('span', { class: 'cs-acts', style: ACTS });
    if (pricing === r.id) {
      const input = uiInput({ value: String(r.price), type: 'number', label: t('counter.stall.newPrice', 'New price in gold for {name}', { name: r.name }) });
      input.min = '1'; input.max = String(MARKET_PRICE_MAX); input.style.width = '7em';
      const set = uiButton({ label: stallSetPriceRow(), kind: 'primary', disabled: v.working, onPress: () => { const p = Number(input.value); pricing = null; return panel.reprice(r.id, p); } });
      const keep = uiButton({ label: t('counter.stall.keepPrice', 'Keep'), kind: 'quiet', onPress: () => { pricing = null; paint(); } });
      acts.append(input, set, keep);
    } else {
      const re = uiButton({ label: stallRepriceRow(), disabled: v.working, onPress: () => { pricing = r.id; paint(); } });
      re.setAttribute('aria-label', t('counter.stall.repriceOf', 'Reprice {name}', { name: r.name }));
      const back = uiButton({ label: stallTakeRow(), kind: 'quiet', disabled: v.working, onPress: () => panel.take(r.id) });
      back.setAttribute('aria-label', t('counter.stall.takeOf', 'Take back {name}', { name: r.name }));
      acts.append(re, back);
    }
    node.append(acts);
    return node;
  }
  function paint() {
    if (overlay.done) return;
    const v = panel.view();
    left.textContent = v.gone ? t('counter.stall.packedHere', 'Your stall is packed up.') : v.left;
    tend.hidden = v.gone || v.packing;
    setLabel(renew, v.renew.label);
    renew.disabled = v.renew.disabled || v.working;
    renewNote.textContent = v.renew.note;
    renewNote.hidden = v.gone || !v.renew.note;
    pack.disabled = v.working;
    asking.replaceChildren();
    asking.hidden = !v.packing;
    if (v.packing) {
      asking.append(h('p', { style: { margin: '0' } }, v.packAsk), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--ui-gap)' } },
        uiButton({ label: stallPackKeep(), onPress: () => panel.cancelPack() }),
        uiButton({ label: stallPackRow(), kind: 'danger', onPress: () => panel.confirmPack() })));
    }
    shelfHead.textContent = `${stallShelfHead()} (${v.slots})`;
    shelfHead.hidden = v.gone;
    shelf.replaceChildren();
    if (!v.gone) {
      if (v.cold && !v.rows.length) shelf.append(uiNote(stallShelfCold()));
      else if (v.reading && !v.rows.length) shelf.append(uiNote(t('counter.stall.reading', 'Looking over your stall…')));
      else if (!v.rows.length) shelf.append(uiNote(stallShelfEmpty()));
      for (const r of v.rows) shelf.append(rowNode(r, v));
    }
    tail.hidden = v.gone;
    add.disabled = v.working || v.rows.length >= STALL_SLOTS;
    shop.hidden = !v.shop;
    if (v.shop) { setLabel(shop, v.shop.label); shop.disabled = v.shop.disabled || v.working; }
    shopNote.textContent = v.shop?.disabled ? v.shop.label : '';
    shopNote.hidden = !shopNote.textContent;
    if (v.shop?.disabled) shop.hidden = true;
    status.textContent = v.status;
    keepFocus();
  }
  const unwatch = panel.watch(paint);
  paint();
  void panel.load();
  deps.showOverlay?.(overlay);
  return overlay;
}
