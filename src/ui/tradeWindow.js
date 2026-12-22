// @ts-check
// The Trade window at a Wagon Yard: Buy, Sell, Rumors and Regions. It draws tradeView (src/trade/overland/tradeView.js)
// and hands every press to the trade host, which runs the desk and the book.
import { registerOverlay, closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectBrokerSkinStyle } from './brokerWindow.js';
import { howManyField } from './howManyField.js';
import { amountOf } from '../trade/overland/tradeView.js';
import { t } from './textManager.js';

/** @typedef {ReturnType<typeof import('../trade/overland/tradeView.js').tradeView>} TradeViewModel */

/** Wording for every refusal the desk and the book give. */
export const TRADE_REFUSAL = Object.freeze({
  get modOff() { return t('trade.refuse.modOff', 'Turn on Horse Cart and Cargo to carry trade goods in your wagon.'); },
  get reach() { return t('trade.refuse.reach', 'Bring your wagon into the yard first.'); },
  get persistence() { return t('trade.refuse.persistence', 'Your wagon must be kept in the world to carry trade goods (Physical Persistence).'); },
  get notMade() { return t('trade.refuse.notMade', 'This town does not make that.'); },
  get tier() { return t('trade.refuse.tier', 'Your trading level is too low for that.'); },
  get stock() { return t('trade.refuse.stock', 'There is none of that left today.'); },
  get gold() { return t('trade.refuse.gold', 'You cannot afford that.'); },
  get room() { return t('trade.refuse.room', 'Your wagon has no room for that.'); },
  get notCity() { return t('trade.refuse.notCity', "Only a city's Trade Administrator buys trade goods."); },
  get missing() { return t('trade.refuse.missing', 'Those crates are no longer in your wagon.'); },
  get held() { return t('trade.refuse.held', 'You already hold that region.'); },
  get points() { return t('trade.refuse.points', 'You do not have enough points for that region.'); },
  get region() { return t('trade.refuse.region', 'That region cannot be invested in.'); },
});
/** @param {string|null|undefined} reason */
export const refusalText = (reason) => (reason && reason in TRADE_REFUSAL ? TRADE_REFUSAL[/** @type {keyof typeof TRADE_REFUSAL} */ (reason)] : t('trade.refuse.other', 'That cannot be done.'));
/** A region's cost: "1 point", "3 points". @param {number} n */
export const pointsText = (n) => (n === 1 ? t('trade.regions.costOne', '1 point') : t('trade.regions.cost', '{n} points', { n }));
/** Why a crate sold where it was bought pays no more than it cost. */
export const localSaleText = () => t('trade.sell.local', 'Sold too close to where it was bought: no profit');

/** A trading level reached, and the tier of goods it opened if any. @param {number} level @param {number|null} tier */
export const levelUpText = (level, tier) => {
  const up = t('trade.levelUp', 'Trading level {n}!', { n: level });
  return tier ? `${up} ${t('trade.tierOpen', 'Tier {n} goods are now for sale.', { n: tier })}` : up;
};

const TRADE_CSS = `
#trade-desk .broker-body { display: block !important; overflow-y: auto !important; overflow-x: hidden !important; max-height: 64vh; padding: 0 16px 16px; }
#trade-desk .trade-tabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 8px 16px 0; border-bottom: 2px solid color-mix(in srgb, var(--ui-outline) 60%, transparent); }
#trade-desk .trade-tab { padding: 6px 14px 5px; font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: -2px; }
#trade-desk .trade-tab.on { color: var(--brass-hi); }
#trade-desk .trade-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 12px 0 6px; }
#trade-desk .trade-why { margin: 10px 0 4px; opacity: 0.9; }
#trade-desk .broker-offers { display: flex !important; flex-direction: column !important; gap: 6px; margin: 0; padding: 0; list-style: none; grid-template-columns: none !important; }
#trade-desk .broker-offer { display: grid !important; grid-template-columns: 1fr auto auto !important; align-items: center; gap: 12px; padding: 8px 12px; min-height: 0 !important; width: auto !important; }
#trade-desk .broker-frame { display: none !important; }
#trade-desk .broker-offer-body { display: flex !important; flex-direction: column; gap: 2px; min-width: 0; }
#trade-desk .broker-name { display: block !important; font-size: var(--ui-fs-md, 16px); white-space: normal; }
#trade-desk .broker-set { display: block !important; font-size: 13px; white-space: normal; opacity: 0.85; }
#trade-desk .broker-price { white-space: nowrap; }
#trade-desk .broker-buy { min-width: 100px; }
#trade-desk .trade-locked { opacity: 0.55; }
#trade-desk .trade-rank { display: flex; flex-direction: column; gap: 4px; min-width: 150px; margin-right: 12px; align-self: center; }
#trade-desk .trade-rank-name { font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
#trade-desk .trade-rank-track { height: 6px; background: var(--ui-track); overflow: hidden; }
#trade-desk .trade-rank-fill { height: 100%; width: 0; background: var(--ui-accent); transition: width 0.4s ease; }
#trade-desk .trade-levelup { margin: 4px 0 0; color: var(--ui-mark); font-weight: bold; letter-spacing: 0.04em; }
`;

const TABS = /** @type {const} */ (['buy', 'sell', 'rumors', 'regions']);
/** @typedef {typeof TABS[number]} TradeTab */
const tabLabel = (/** @type {TradeTab} */ k) => ({
  buy: t('trade.tab.buy', 'Buy'), sell: t('trade.tab.sell', 'Sell'), rumors: t('trade.tab.rumors', 'Rumors'), regions: t('trade.tab.regions', 'Regions'),
})[k];

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const pct = (/** @type {number} */ x) => Math.round(x * 100);
const unitsOf = (/** @type {{ unit: string, units: string }} */ r, /** @type {number} */ n) => (n === 1 ? r.unit : r.units);

const badAmount = () => t('trade.amount.bad', 'Type a whole number of 1 or more.');

/**
 * @param {{
 *   title: string, sub: string, view: () => TradeViewModel, purse: () => number,
 *   buy: (goodId: string, n: number) => ({ ok: true, bought: number, cost: number } | { ok: false, reason: string }),
 *   sell: (item: any, n: number) => ({ ok: true, sold: number, gold: number, xp?: number, levelUp?: number|null, unlocked?: number|null } | { ok: false, reason: string }),
 *   invest: (region: number) => ({ ok: boolean, reason?: string }), withdraw: (region: number) => ({ ok: boolean }),
 *   onClose?: (() => void) | null,
 * }} deps
 */
export function createTradeWindow(deps) {
  if (typeof document === 'undefined') return null;
  injectEnhancedStyle(); injectEnhancedFonts(); injectBrokerSkinStyle();
  if (!document.getElementById('trade-desk-style')) { const st = document.createElement('style'); st.id = 'trade-desk-style'; st.textContent = TRADE_CSS; document.head.append(st); }
  let fired = false;
  /** @type {TradeTab} */
  let tab = 'buy';
  const qty = { text: '' };
  /** @type {{ ok: boolean, text: string, up?: string } | null} */
  let note = null;

  const host = el('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  const shell = el('div', 'broker-shell');
  shell.id = 'trade-desk';
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', deps.title);
  const win = el('div', 'broker-win');
  shell.append(win);
  const head = el('header', 'broker-head');
  const title = el('div', 'broker-title');
  const noteLine = el('p', 'broker-note');
  noteLine.setAttribute('aria-live', 'polite');
  // BUNNYFALL (2026-12-03, the owner: "I want the level up message"): a level reached by a sale, said under the note.
  const upLine = el('p', 'trade-levelup');
  upLine.setAttribute('aria-live', 'polite');
  title.append(el('h2', null, deps.title), el('p', 'broker-sub', deps.sub), noteLine, upLine);
  // BUNNYFALL (2026-12-03, the owner: "Where do i see thr current level", "Yes add it"): the trading level and its xp bar.
  const rank = el('div', 'trade-rank');
  const rankName = el('span', 'trade-rank-name');
  const rankTrack = el('div', 'trade-rank-track');
  const rankFill = el('div', 'trade-rank-fill');
  rankTrack.append(rankFill);
  rank.append(rankName, rankTrack);
  const purse = el('span', 'broker-purse');
  const closeBtn = el('button', 'act broker-close', t('trade.close', 'Close'));
  closeBtn.setAttribute('type', 'button');
  head.append(title, rank, purse, closeBtn);
  const tabs = el('nav', 'trade-tabs');
  tabs.setAttribute('role', 'tablist');
  /** @type {Record<string, HTMLElement>} */
  const tabOf = {};
  for (const k of TABS) {
    const b = el('button', 'act trade-tab', tabLabel(k));
    b.setAttribute('type', 'button');
    b.setAttribute('role', 'tab');
    b.onclick = (e) => { e.stopPropagation(); tab = k; note = null; qty.text = ''; render(); };
    tabOf[k] = b;
    tabs.append(b);
  }
  const body = el('div', 'broker-body');
  body.setAttribute('role', 'tabpanel');
  win.append(head, tabs, body);
  host.append(shell);

  /** @param {boolean} ok @param {string} text */
  const say = (ok, text) => { note = { ok, text }; render(); };
  /**
   * @param {string} name @param {string|null} sub @param {string} price @param {string} label
   * @param {() => void} act @param {boolean} [disabled] @param {boolean} [dim]
   */
  const row = (name, sub, price, label, act, disabled = false, dim = false) => {
    const li = el('li', `broker-offer${dim ? ' trade-locked' : ''}`);
    const text = el('div', 'broker-offer-body');
    text.append(el('span', 'broker-name', name));
    if (sub) text.append(el('span', 'broker-set', sub));
    const b = el('button', 'act broker-buy', label);
    b.setAttribute('type', 'button');
    if (disabled) b.setAttribute('disabled', '');
    b.onclick = (e) => { e.stopPropagation(); if (!disabled) act(); };
    li.append(el('span', 'broker-frame'), text, el('span', 'broker-price', price), b);
    return li;
  };
  /** @param {string|null} reason */
  const why = (reason) => { if (reason) body.append(el('p', 'trade-why', refusalText(reason))); };
  /** @param {number} max */
  const qtyBar = (max) => {
    const bar = el('div', 'trade-bar');
    bar.append(howManyField({ max, text: qty.text, onInput: (v) => { qty.text = v; } }));
    body.append(bar);
  };

  /** @param {TradeViewModel} v */
  function drawBuy(v) {
    why(v.notes.buy);
    if (!v.buy.length) { body.append(el('p', 'trade-why', t('trade.buy.none', 'This town makes no trade goods.'))); return; }
    qtyBar(Math.max(1, ...v.buy.map((r) => r.max)));
    const list = el('ul', 'broker-offers');
    for (const r of v.buy) {
      const sub = r.locked !== null
        ? t('trade.buy.locked', 'Needs trading level {n}', { n: r.locked })
        : t('trade.buy.sub', 'Tier {tier} · {kg} kg each · {left} left today', { tier: r.tier, kg: r.kg, left: r.left });
      const act = () => {
        const n = amountOf(qty.text, r.max, 1);
        if (n === null) { say(false, badAmount()); return; }
        const res = deps.buy(r.id, n);
        if (res.ok) say(true, t('trade.bought', 'Bought {n} {units} of {name} for {cost} gold. They are in your wagon.', { n: res.bought, units: unitsOf(r, res.bought), name: r.name, cost: res.cost }));
        else say(false, refusalText('reason' in res ? res.reason : null));
      };
      list.append(row(r.name, sub, t('trade.each', '{n} gold each', { n: r.price }), t('trade.buy', 'Buy'), act, r.max < 1 || !!v.notes.buy, r.locked !== null));
    }
    body.append(list);
  }

  /** @param {import('../trade/overland/tradeView.js').SellRow} r */
  const priceWhy = (r) => {
    const p = r.parts;
    const parts = [
      t('trade.sell.distance', 'distance +{n}%', { n: pct(p.distance) }),
      t('trade.sell.demand', 'demand {n}%', { n: pct(p.demand) }),
      t('trade.sell.bargain', 'bargain +{n}%', { n: pct(p.bargain) }),
      r.linked && r.path ? t('trade.sell.linked', 'linked: {path}', { path: r.path.join(' → ') }) : t('trade.sell.unlinked', 'unlinked: 30%'),
    ];
    const from = r.from ? t('trade.sell.from', 'From {region}', { region: r.from }) : t('trade.sell.fromUnknown', 'From an unknown town');
    if (p.local) parts.unshift(localSaleText());
    return `${from} · ${parts.join(' · ')}`;
  };
  /** @param {TradeViewModel} v */
  function drawSell(v) {
    why(v.notes.sell);
    if (v.notes.sell === 'notCity') return;
    if (!v.sell.length) { body.append(el('p', 'trade-why', t('trade.sell.none', 'Your wagon carries no trade goods.'))); return; }
    qtyBar(Math.max(1, ...v.sell.map((r) => r.n)));
    const list = el('ul', 'broker-offers');
    for (const r of v.sell) {
      const act = () => {
        const n = amountOf(qty.text, r.n, r.n);
        if (n === null) { say(false, badAmount()); return; }
        const res = deps.sell(r.item, n);
        if (!res.ok) { say(false, refusalText('reason' in res ? res.reason : null)); return; }
        const sold = t('trade.sold', 'Sold {n} {units} of {name} for {gold} gold.', { n: res.sold, units: unitsOf(r, res.sold), name: r.name, gold: res.gold });
        const xp = res.xp ? ` ${t('trade.xpGain', '(+{n} trade XP)', { n: res.xp })}` : '';
        note = { ok: true, text: sold + xp, up: res.levelUp ? levelUpText(res.levelUp, res.unlocked ?? null) : undefined };
        render();
      };
      list.append(row(t('trade.sell.name', '{n} × {name}', { n: r.n, name: r.name }), priceWhy(r), t('trade.each', '{n} gold each', { n: r.each }), t('trade.sell', 'Sell'), act, !!v.notes.sell));
    }
    body.append(list);
  }

  /** @param {TradeViewModel} v */
  function drawRumors(v) {
    if (!v.rumors.length) { body.append(el('p', 'trade-why', t('trade.rumors.none', 'No one here has heard what the nearby cities want.'))); return; }
    const list = el('ul', 'broker-offers');
    for (const r of v.rumors) {
      const li = el('li', 'broker-offer');
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', t('trade.rumor', '{city} is paying well for {good}.', { city: r.city, good: r.good })));
      text.append(el('span', 'broker-set', t('trade.rumor.sub', 'About {n}% of the usual price', { n: r.pct })));
      li.append(el('span', 'broker-frame'), text);
      list.append(li);
    }
    body.append(list);
  }

  /** @param {TradeViewModel} v */
  function drawRegions(v) {
    const { earned, spent, rows } = v.regions;
    body.append(el('p', 'trade-why', t('trade.regions.points', 'Points: {spent} of {earned} invested. A sale counts as linked when your regions form a chain from where the goods were bought to where they are sold.', { spent, earned })));
    const list = el('ul', 'broker-offers');
    for (const r of [...rows].sort((a, b) => Number(b.held) - Number(a.held))) {
      const sub = t('trade.regions.sub', 'Costs {cost} · Neighbours: {list}', { cost: r.cost, list: r.neighbours.length ? r.neighbours.join(', ') : t('trade.regions.island', 'none') });
      const act = () => {
        if (r.held) { if (deps.withdraw(r.region).ok) say(true, t('trade.withdrew', 'You withdraw from {name}.', { name: r.name })); return; }
        const res = deps.invest(r.region);
        if (res.ok) say(true, t('trade.invested', 'You invest in {name}.', { name: r.name }));
        else say(false, refusalText('reason' in res ? res.reason : null));
      };
      list.append(row(r.name, sub, r.held ? t('trade.regions.held', 'Held') : pointsText(r.cost),
        r.held ? t('trade.withdraw', 'Withdraw') : t('trade.invest', 'Invest'), act, !r.held && !r.canInvest));
    }
    body.append(list);
  }

  /** @param {TradeViewModel['rank']} r */
  function drawRank(r) {
    const top = r.to === null;
    rankName.textContent = top ? t('trade.levelMax', 'Trading level {n} (max)', { n: r.level }) : t('trade.level', 'Trading level {n}', { n: r.level });
    const share = top ? 1 : Math.max(0, Math.min(1, (r.xp - r.from) / Math.max(1, /** @type {number} */ (r.to) - r.from)));
    rankFill.style.width = `${Math.round(share * 100)}%`;
    rank.title = top ? rankName.textContent : t('trade.xpToNext', '{have} / {need} XP to level {n}', { have: r.xp - r.from, need: /** @type {number} */ (r.to) - r.from, n: r.level + 1 });
  }

  /** What the open tab depends on that can change while the window stays open (the wagon coming in reach). */
  let drawn = '';
  const stateKey = (/** @type {TradeViewModel} */ v) => `${v.notes.buy}|${v.notes.sell}|${deps.purse()}|${v.rank.level}|${v.rank.xp}`;
  /** @param {TradeViewModel} [given] */
  function render(given) {
    if (fired) return;
    purse.textContent = t('trade.purse', '{n} gold', { n: deps.purse() });
    noteLine.textContent = note?.text ?? '';
    noteLine.className = `broker-note${note?.ok ? ' ok' : ''}`;
    if (!note?.text) noteLine.setAttribute('hidden', ''); else noteLine.removeAttribute('hidden');
    for (const k of TABS) { tabOf[k].classList.toggle('on', k === tab); tabOf[k].setAttribute('aria-selected', String(k === tab)); }
    upLine.textContent = note?.up ?? '';
    if (!note?.up) upLine.setAttribute('hidden', ''); else upLine.removeAttribute('hidden');
    for (const c of [...body.children]) c.remove();
    const v = given ?? deps.view();
    drawn = stateKey(v);
    drawRank(v.rank);
    if (tab === 'buy') drawBuy(v);
    else if (tab === 'sell') drawSell(v);
    else if (tab === 'rumors') drawRumors(v);
    else drawRegions(v);
  }
  const close = () => {
    if (fired) return;
    fired = true;
    unregister();
    globalThis.removeEventListener('keydown', onKey, { capture: true });
    offOutside();
    clearInterval(watch);
    host.remove();
    deps.onClose?.();
  };
  closeBtn.onclick = (e) => { e.stopPropagation(); close(); };
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.broker-win', close);
  const unregister = registerOverlay(close);
  // Redrawn only when something it shows has changed, so a half-typed amount keeps its focus.
  const watch = setInterval(() => { if (fired) return; const v = deps.view(); if (stateKey(v) !== drawn) render(v); }, 1000);
  render();
  return {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close(); },
    repaint() { render(); },
  };
}
