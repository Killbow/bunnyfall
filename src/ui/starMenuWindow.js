// @ts-check
// ROYAL WAGON (2026-12-02): the star menu the Star Reader opens in the royal wagon's room - the account's three upgrade
// tracks, each with what it does now, what the next tier does and costs, and a Buy; and the Star gates, shown locked.
// The Broker skin, laid out as Nyx's window is (nyxWindow.js).
import { registerOverlay, closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectBrokerSkinStyle } from './brokerWindow.js';
import { t } from './textManager.js';
import {
  ROYAL_TRACKS, ROYAL_MAX, nextTierCost, royalSpeedMult, royalAvoid, homingCooldownMs, homingBringsParty, gatesOpen,
} from '../net/royalWagon/royalWagonLaw.js';

const TITLES = { speed: () => t('royal.speed', 'Speed'), security: () => t('royal.security', 'Security'), homing: () => t('royal.homing', 'Homing star') };
const hours = (/** @type {number} */ ms) => (ms >= 3_600_000 ? t('royal.hours', '{n} h', { n: ms / 3_600_000 }) : t('royal.minutes', '{n} min', { n: ms / 60_000 }));

/** What tier `n` of `track` does, in words. @param {string} track @param {number} n */
function effectOf(track, n) {
  if (track === 'speed') return t('royal.speedFx', '+{n}% speed on the road', { n: Math.round((royalSpeedMult(n) - 1) * 100) });
  if (track === 'security') { const a = royalAvoid(n); return t('royal.securityFx', '+{n}% to slip past an ambush, then {s} s of safety', { n: a.bonus, s: a.safeS }); }
  const cd = homingCooldownMs(n) ?? 0;
  return homingBringsParty(n) ? t('royal.homingPartyFx', 'Back to your wagon with your party, every {cd}', { cd: hours(cd) }) : t('royal.homingFx', 'Back to your wagon every {cd}', { cd: hours(cd) });
}

/** @typedef {{ track: string, title: string, now: string, next: string | null, cost: { gold: number, cinders: number, hearts: number } | null, buy: 'ok' | 'max' | 'short-gold' | 'short-cinders' | 'short-hearts' | 'locked' }} StarRow */

/**
 * The menu's rows, pure. `purse` is the gold the service can take (payableOf(save), no region); `balance` the account's
 * cinders, null while unread (then nothing is buyable).
 * @param {{ speed: number, security: number, homing: number }} tiers
 * @param {{ cinders: number, hearts: number } | null} balance
 * @param {number} purse @returns {StarRow[]}
 */
export function starMenuRows(tiers, balance, purse) {
  const rows = /** @type {StarRow[]} */ (ROYAL_TRACKS.map((track) => {
    const tier = tiers[/** @type {'speed'} */ (track)] ?? 0, max = ROYAL_MAX[/** @type {'speed'} */ (track)];
    const cost = tier < max ? nextTierCost(track, tier) : null;
    const now = tier > 0 ? t('royal.tierNow', 'Tier {n} of {max}: {fx}', { n: tier, max, fx: effectOf(track, tier) }) : t('royal.tierNone', 'Not bought yet');
    const next = cost ? t('royal.tierNext', 'Tier {n}: {fx}', { n: tier + 1, fx: effectOf(track, tier + 1) }) : null;
    const buy = !cost ? 'max' : purse < cost.gold ? 'short-gold' : (balance?.cinders ?? 0) < cost.cinders ? 'short-cinders' : (balance?.hearts ?? 0) < cost.hearts ? 'short-hearts' : 'ok';
    return { track, title: TITLES[/** @type {'speed'} */ (track)](), now, next, cost, buy };
  }));
  const gates = gatesOpen(tiers) ? t('royal.gatesLater', 'Coming later') : t('royal.gatesShut', 'Opens at Security 6 and Homing star 3');
  rows.push({ track: 'gates', title: t('royal.gates', 'Star gates'), now: gates, next: null, cost: null, buy: 'locked' });
  return rows;
}

/** @param {HTMLElement | null} n @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (n, tag, cls = null, text = null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  n?.append(e);
  return e;
};

const STAR_CSS = `
#star-menu .broker-win { border-color: #c9a24a; box-shadow: 0 0 0 1px #5a1018, 0 12px 40px rgba(40, 10, 20, 0.6); }
#star-menu .broker-title h2 { color: #f0cf7a; }
#star-menu .broker-price { color: #f0cf7a; white-space: nowrap; }
#star-menu .broker-body { display: block !important; overflow-y: auto !important; overflow-x: hidden !important; max-height: 70vh; padding: 0 16px 16px; }
#star-menu .broker-offers { display: flex !important; flex-direction: column !important; gap: 6px; margin: 0; padding: 0; list-style: none; grid-template-columns: none !important; }
#star-menu .broker-offer { display: grid !important; grid-template-columns: 1fr auto auto !important; align-items: center; gap: 12px; padding: 8px 12px; min-height: 0 !important; width: auto !important; }
#star-menu .broker-frame { display: none !important; }
#star-menu .broker-offer-body { display: flex !important; flex-direction: column; gap: 2px; min-width: 0; }
#star-menu .broker-name { display: block !important; color: #fbecc4; font-size: var(--ui-fs-md, 16px); white-space: normal; }
#star-menu .broker-set { display: block !important; font-size: 13px; white-space: normal; opacity: 0.85; }
#star-menu .broker-buy { min-width: 110px; }
`;

const BUY_WORDS = {
  ok: () => t('royal.buy', 'Buy'), max: () => t('royal.max', 'Complete'), locked: () => t('royal.locked', 'Locked'),
  'short-gold': () => t('royal.shortGold', 'Need gold'), 'short-cinders': () => t('royal.shortCinders', 'Need cinders'), 'short-hearts': () => t('royal.shortHearts', 'Need hearts'),
};

/** @param {{ gold: number, cinders: number, hearts: number } | null} c */
const priceText = (c) => (!c ? '' : [
  t('royal.gold', '{n} gold', { n: c.gold.toLocaleString('en-US') }),
  t('royal.cinders', '{n} cinders', { n: c.cinders }),
  ...(c.hearts ? [t('royal.hearts', '{n, plural, one {# Heart Cinder} other {# Heart Cinders}}', { n: c.hearts })] : []),
].join(' · '));

/**
 * The star menu window.
 * @param {{ purse: () => number, balance: () => ({ cinders: number, hearts: number } | null), rows: () => StarRow[], buy: (track: string) => Promise<{ ok: boolean, text: string }>, load?: (() => Promise<void>) | null, onClose?: (() => void) | null }} deps
 */
export function createStarMenu(deps) {
  if (typeof document === 'undefined') return null;
  injectEnhancedStyle(); injectEnhancedFonts(); injectBrokerSkinStyle();
  if (!document.getElementById('star-menu-style')) { const st = document.createElement('style'); st.id = 'star-menu-style'; st.textContent = STAR_CSS; document.head.append(st); }
  let fired = false, pending = /** @type {string | null} */ (null), note = /** @type {{ ok: boolean, text: string } | null} */ (null);
  const host = el(document.body, 'div');
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  const shell = el(host, 'div', 'broker-shell');
  shell.id = 'star-menu';
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', t('royal.reader', 'Star Reader'));
  const win = el(shell, 'div', 'broker-win');
  const head = el(win, 'header', 'broker-head');
  const title = el(head, 'div', 'broker-title');
  el(title, 'h2', null, t('royal.reader', 'Star Reader'));
  el(title, 'p', 'broker-sub', t('royal.sub', 'Your account\'s Royal Caravan · Paid in gold and Star Cinders'));
  const noteLine = el(title, 'p', 'broker-note');
  noteLine.setAttribute('aria-live', 'polite');
  const purse = el(head, 'span', 'broker-purse');
  const closeBtn = el(head, 'button', 'act broker-close', t('royal.close', 'Close'));
  closeBtn.setAttribute('type', 'button');
  const body = el(win, 'div', 'broker-body');

  function render() {
    if (fired) return;
    const bal = deps.balance();
    purse.textContent = [t('royal.purse', '{n} gold', { n: deps.purse().toLocaleString('en-US') }),
      bal ? t('royal.balance', '{c} cinders, {h} hearts', { c: bal.cinders, h: bal.hearts }) : t('royal.balanceUnread', 'balance unavailable')].join(' · ');
    noteLine.textContent = note?.text ?? '';
    noteLine.className = `broker-note${note?.ok ? ' ok' : ''}`;
    if (!note?.text) noteLine.setAttribute('hidden', ''); else noteLine.removeAttribute('hidden');
    for (const c of [...body.children]) c.remove();
    const list = el(body, 'ul', 'broker-offers');
    for (const r of deps.rows()) {
      const li = el(list, 'li', 'broker-offer');
      el(li, 'span', 'broker-frame');
      const text = el(li, 'div', 'broker-offer-body');
      el(text, 'span', 'broker-name', r.title);
      el(text, 'span', 'broker-set', r.now);
      if (r.next) el(text, 'span', 'broker-set', r.next);
      el(li, 'span', 'broker-price', priceText(r.cost));
      const b = el(li, 'button', 'act broker-buy', pending === r.track ? t('royal.buying', 'Buying...') : BUY_WORDS[r.buy]());
      b.setAttribute('type', 'button');
      const can = r.buy === 'ok' && !pending;
      if (!can) b.setAttribute('disabled', '');
      b.onclick = (e) => {
        e.stopPropagation();
        if (!can) return;
        pending = r.track; render();
        deps.buy(r.track).then((res) => { note = res; }, () => { note = { ok: false, text: t('royal.failed', 'The Star Reader could not do that right now.') }; })
          .finally(() => { pending = null; render(); });
      };
    }
  }
  const close = () => {
    if (fired) return;
    fired = true;
    unregister();
    globalThis.removeEventListener('keydown', onKey, { capture: true });
    offOutside();
    clearInterval(tick);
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
  const tick = setInterval(render, 1000);
  render();
  if (deps.load) Promise.resolve().then(() => deps.load?.()).catch(() => null).then(() => render());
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
