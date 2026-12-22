// @ts-check
// BUNNYFALL: the Merchant's Counter haggle window. The customer, the piece they want, their offer, what the player can
// read of them, and a dial of the asking price as a percentage of worth. Keyboard: Left/Right +-5, Up/Down +-25,
// Enter asks, R refuses, Esc (or the close-window key) steps away and leaves the shop open; only the "Close the shop"
// button closes it. While an ask is out the customer weighs it. Below, the shop's level and its way to the next, and the
// account's League ledger and the next title it reaches. At a market stall (Phase C), above the shop's level, which home
// shop the stall counts as.
// A kit window (ui/counterShell.js): the theme the player wears paints it, the same size and arrangement in every theme.
import { COUNTER_PCT_MIN, COUNTER_PCT_MAX, COUNTER_PCT_STEP } from '../net/counterLaw.js';
import { counterKindName, counterLedgerLine, counterRetryLine } from '../trade/counter/counterWords.js';
import { t } from './textManager.js';
import { h, uiButton, uiNote } from './kit/kit.js';
import { openCounterWindow } from './counterShell.js';

export const COUNTER_WINDOW_ID = 'counter-haggle';
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'NumpadEnter', 'KeyR'];

const clampPct = (/** @type {number} */ n) => Math.max(COUNTER_PCT_MIN, Math.min(COUNTER_PCT_MAX, n));
const at = (/** @type {number} */ pct) => `${((pct - COUNTER_PCT_MIN) / (COUNTER_PCT_MAX - COUNTER_PCT_MIN)) * 100}%`;
// The dial's marks: where the player can read the customer (a band), their offer and the player's own ask. Layout here,
// tones from the theme's tokens.
const MARK = { position: 'absolute', top: '0', bottom: '0' };

/**
 * @param {{ view: any, worthGold: number, goldFor?: (pct: number) => number, wantName?: string, name?: string, waiting?: boolean,
 *   retryPct?: number | null, shopLine?: string, placeLine?: string, onAsk: (pct: number) => void, onRefuse: () => void, onClose: () => void }} props
 * `retryPct`: an ask whose answer was lost and is sent again as it was; the dial shows it and does not move.
 * @returns the window's overlay, with `update(props)` to show a new view or the weighing state in place
 */
export function createCounterWindow(props) {
  if (typeof document === 'undefined') return null;
  let p = props;

  const closeShop = uiButton({ label: t('counter.closeShop', 'Close the shop'), kind: 'quiet', onPress: () => shut() });
  const refuseButton = uiButton({ label: t('counter.refuse', 'Refuse (R)'), onPress: () => { if (!p.waiting) p.onRefuse(); } });
  const askButton = uiButton({ label: t('counter.ask', 'Ask this price (Enter)'), kind: 'primary', onPress: () => submit() });
  const opened = openCounterWindow({ id: COUNTER_WINDOW_ID, title: t('counter.window', 'Your shop counter'), keys: KEYS, foot: [closeShop, refuseButton, askButton] });
  if (!opened) return null;
  const { win, overlay, keepFocus } = opened;

  const who = h('h3', { class: 'ui-heading cw-who' });
  const want = h('p', { class: 'cw-want', style: { margin: '0' } });
  const offer = h('p', { class: 'cw-offer', style: { margin: '0' } });
  const read = h('p', { class: 'cw-read', style: { margin: '0', fontStyle: 'italic', minHeight: '1.4em' } });
  const band = h('span', { style: { ...MARK, backgroundColor: 'var(--ui-accent)', opacity: '0.6' } });
  const track = h('span', { class: 'ui-meter', style: { position: 'absolute', left: '0', right: '0', top: '7px', height: '14px' } }, band);
  const theirs = h('span', { style: { ...MARK, width: '3px', marginLeft: '-1px', backgroundColor: 'var(--ui-danger)' } });
  const mine = h('span', { style: { ...MARK, width: '5px', marginLeft: '-2px', backgroundColor: 'var(--ui-text)', boxShadow: '0 0 0 1px var(--ui-outline)' } });
  const dial = h('div', { class: 'cw-dial', 'aria-hidden': 'true', style: { position: 'relative', height: '28px', margin: '6px 4px 0' } }, track, theirs, mine);
  const pctText = h('strong', { style: { fontFamily: 'var(--ui-font-title)', fontWeight: '400', fontSize: 'calc(var(--ui-fs-xl) * 1.5)', lineHeight: '1' } });
  const goldText = h('span', { style: { fontSize: 'var(--ui-fs-lg)' } });
  const ask = h('p', { class: 'cw-ask', 'aria-live': 'polite',
    style: { display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '14px', margin: '0' } }, pctText, goldText);
  const steps = [-25, -5, 5, 25].map((d) => {
    const b = uiButton({ label: d > 0 ? `+${d}%` : `−${-d}%`, onPress: () => turn(d) });
    b.setAttribute('aria-label', t('counter.turn', 'Change your price by {n}%', { n: d }));
    return b;
  });
  const pads = h('div', { class: 'cw-pads', style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--ui-gap)' } }, steps);
  const status = uiNote('');
  status.classList.add('cw-status');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  status.style.minHeight = '2.8em';
  const placeLine = uiNote('');
  placeLine.classList.add('cw-place');
  const shopLine = uiNote('');
  const ledger = uiNote('');
  win.body.append(who, want, offer, read, dial, ask, pads, status, placeLine, shopLine, ledger);


  let pct = 100;
  const customer = () => p.view?.customer ?? null;
  // The host says what a sale at a percentage pays (a counter-bought piece is capped at its price paid).
  const gold = (/** @type {number} */ n) => (p.goldFor ? p.goldFor(n) : Math.round(Number(p.worthGold) * n / 100) || 0);
  function paint() {
    if (overlay.done) return;
    const c = customer();
    if (!c) { overlay.dispose(); return; }
    const retry = Number.isFinite(p.retryPct) ? /** @type {number} */ (p.retryPct) : null;
    if (retry !== null) pct = clampPct(retry);
    const name = p.name ?? counterKindName(c.kind);
    who.textContent = name;
    want.textContent = t('counter.wants', 'Wants: {item} (worth {gold} gold)', { item: p.wantName ?? '', gold: p.worthGold });
    offer.textContent = t('counter.offer', 'Their offer: {gold} gold ({pct}%)', { gold: gold(c.offer), pct: c.offer });
    read.textContent = c.read ? t('counter.read', 'Their limit, as you read it: {lo}% to {hi}%.', { lo: c.read.lo, hi: c.read.hi }) : t('counter.noRead', "You can't read their limit.");
    band.hidden = !c.read;
    if (c.read) { band.style.left = at(c.read.lo); band.style.width = `calc(${at(c.read.hi)} - ${at(c.read.lo)})`; }
    theirs.style.left = at(clampPct(c.offer));
    mine.style.left = at(pct);
    pctText.textContent = `${pct}%`;
    goldText.textContent = t('counter.askGold', '{gold} gold', { gold: gold(pct) });
    const locked = !!p.waiting;
    for (const b of steps) b.disabled = locked || retry !== null;
    askButton.disabled = locked; refuseButton.disabled = locked;
    status.textContent = locked ? t('counter.weighs', '{name} weighs your offer…', { name })
      : retry !== null ? counterRetryLine(retry)
        : t('counter.keys', 'Left and Right move your price by 5%, Up and Down by 25%. Esc steps away; the shop stays open.');
    placeLine.textContent = p.placeLine ?? '';
    placeLine.hidden = !p.placeLine;
    shopLine.textContent = p.shopLine ?? '';
    shopLine.hidden = !p.shopLine;
    ledger.textContent = Number.isFinite(p.view?.ledger) ? counterLedgerLine(p.view.ledger) : '';
    ledger.hidden = !ledger.textContent;
    keepFocus();
  }
  function turn(/** @type {number} */ d) { if (p.waiting || Number.isFinite(p.retryPct)) return; pct = clampPct(pct + d); paint(); }
  function submit() { if (!p.waiting && pct % COUNTER_PCT_STEP === 0) p.onAsk(pct); }
  function shut() { overlay.dispose(); p.onClose(); }
  overlay.input = (/** @type {string} */ code) => {
    // Esc steps away from the counter: the shop stays open and the trader's "back to the counter" returns.
    if (code === 'Escape') overlay.dispose();
    else if (code === 'ArrowLeft') turn(-COUNTER_PCT_STEP);
    else if (code === 'ArrowRight') turn(COUNTER_PCT_STEP);
    else if (code === 'ArrowDown') turn(-5 * COUNTER_PCT_STEP);
    else if (code === 'ArrowUp') turn(5 * COUNTER_PCT_STEP);
    else if (code === 'Enter' || code === 'NumpadEnter') submit();
    else if (code === 'KeyR' && !p.waiting) p.onRefuse();
  };
  overlay.update = (/** @type {any} */ next) => { p = { ...p, ...next }; paint(); };
  paint();
  askButton.focus({ preventScroll: true });
  return overlay;
}
