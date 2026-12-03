// BUNNYFALL: the Merchant's Counter haggle window. The customer, the piece they want, their offer, what the player can
// read of them, and a dial of the asking price as a percentage of worth. Keyboard: Left/Right +-5, Up/Down +-25,
// Enter asks, R refuses, Esc (or Tab) steps away and leaves the shop open; only the "Close the shop" button closes it.
// While an ask is out the customer weighs it. Below, the shop's level and its way to the next, and the account's League
// ledger and the next title it reaches.
import { COUNTER_PCT_MIN, COUNTER_PCT_MAX, COUNTER_PCT_STEP } from '../net/counterLaw.js';
import { counterKindName, counterLedgerLine, counterRetryLine } from '../trade/counter/counterWords.js';
import { t } from './textManager.js';
import { el, windowShell } from './tavernServiceWindow.js';
import { isEnhanced } from './uiSkin.js';

const STYLE_ID = 'counter-window-style';
const KEYS = ['Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'NumpadEnter', 'KeyR'];
const STYLE = `
.cw-shop{position:relative;width:min(560px,100%);max-height:calc(100dvh - 48px);overflow:auto;padding:22px 24px;text-align:center}
.cw-shop .ts-kicker{margin-bottom:6px}.cw-shop h1{line-height:1.15}
.cw-want{font-size:15px;margin-top:6px!important}.cw-offer{font-size:15px;margin-top:10px!important}
.cw-read{font-size:14px;font-style:italic;margin-top:4px!important;min-height:1.4em}
.cw-ledger{font-size:13px;opacity:.85;margin:6px 0 0!important}
.cw-dial{position:relative;height:16px;margin:22px 4px 8px;border-radius:8px}
.cw-dial i{position:absolute;top:0;bottom:0;border-radius:8px}
.cw-dial b{position:absolute;top:-6px;width:4px;height:28px;margin-left:-2px;border-radius:2px}
.cw-dial s{position:absolute;top:-3px;width:2px;height:22px;margin-left:-1px;opacity:.75}
.cw-ask{display:flex;align-items:baseline;justify-content:center;gap:14px;margin:8px 0 4px}
.cw-ask strong{font-size:clamp(30px,5vw,42px);font-weight:normal}.cw-ask span{font-size:17px}
.cw-pads{margin:10px 0}.cw-pads .ts-button{min-width:62px}
.cw-shop .ts-status{font-size:14px;min-height:1.4em;margin:8px 0!important}
.cw-shop footer{margin-top:8px}
.cw-enhanced{color:#392719;border:1px solid #b4874e;border-radius:6px;background:linear-gradient(120deg,#eddbb3,#c6a374);box-shadow:0 15px 45px #0008,inset 0 0 0 4px #58341c33}
.cw-enhanced .ts-kicker{color:#8b5933}
.cw-enhanced .cw-dial{background:#6b4a2b33;box-shadow:inset 0 2px 5px #311c1355}.cw-enhanced .cw-dial i{background:#d8b56a99}
.cw-enhanced .cw-dial b{background:#48251e}.cw-enhanced .cw-dial s{background:#8e3545}
.cw-classic{color:#efe3b6;border:3px solid;border-color:#9a9a9a #3a3a3a #3a3a3a #9a9a9a;border-radius:0;background:#4f4f4f;box-shadow:0 10px 30px #000a;font-family:monospace;text-shadow:1px 1px 0 #000}
.cw-classic .ts-kicker{color:#d9c06a}
.ts-window .cw-classic .ts-button{border-radius:0;border:2px solid;border-color:#a8a8a8 #2e2e2e #2e2e2e #a8a8a8;background:#6a6a6a;color:#f3e7bb;box-shadow:none;text-shadow:1px 1px 0 #000}
.ts-window .cw-classic .ts-button:hover:not(:disabled){background:#7b7b7b}.ts-window .cw-classic .ts-primary{background:#5b3a2a;border-color:#a1785a #2b1a12 #2b1a12 #a1785a}
.cw-classic .cw-dial{border-radius:0;background:#2b2b2b;border:2px solid;border-color:#2e2e2e #a8a8a8 #a8a8a8 #2e2e2e}.cw-classic .cw-dial i{border-radius:0;background:#8f7a3a}
.cw-classic .cw-dial b{background:#f3e7bb;border-radius:0}.cw-classic .cw-dial s{background:#c04040}
@media(max-width:620px){.cw-shop{padding:16px 12px}.cw-pads .ts-button{min-width:52px;padding:10px 8px}}
`;

const clampPct = (/** @type {number} */ n) => Math.max(COUNTER_PCT_MIN, Math.min(COUNTER_PCT_MAX, n));
const at = (/** @type {number} */ pct) => `${((pct - COUNTER_PCT_MIN) / (COUNTER_PCT_MAX - COUNTER_PCT_MIN)) * 100}%`;

/**
 * @param {{ view: any, worthGold: number, goldFor?: (pct: number) => number, wantName?: string, name?: string, waiting?: boolean,
 *   retryPct?: number | null, shopLine?: string, onAsk: (pct: number) => void, onRefuse: () => void, onClose: () => void }} props
 * `retryPct`: an ask whose answer was lost and is sent again as it was; the dial shows it and does not move.
 * @returns the window's overlay, with `update(props)` to show a new view or the weighing state in place
 */
export function createCounterWindow(props) {
  if (typeof document === 'undefined') return null;
  let p = props;
  const w = windowShell(`cw-shop ${isEnhanced() ? 'cw-enhanced' : 'cw-classic'}`, t('counter.window', 'Your shop counter'), KEYS);
  // After the shell's own sheet, so the counter's dress wins over the tavern's.
  if (!document.getElementById(STYLE_ID)) { const style = el('style'); style.id = STYLE_ID; style.textContent = STYLE; document.head.append(style); }
  const header = el('header', '', undefined, w.body);
  el('p', 'ts-kicker', t('counter.window', 'Your shop counter'), header);
  const who = el('h1', '', '', header);
  const want = el('p', 'cw-want', '', header);
  const offer = el('p', 'cw-offer', '', w.body);
  const read = el('p', 'cw-read', '', w.body);
  const dial = el('div', 'cw-dial', undefined, w.body);
  dial.setAttribute('aria-hidden', 'true');
  const band = el('i', '', undefined, dial), theirs = el('s', '', undefined, dial), mine = el('b', '', undefined, dial);
  const ask = el('p', 'cw-ask', undefined, w.body);
  const pctText = el('strong', '', '', ask), goldText = el('span', '', '', ask);
  ask.setAttribute('aria-live', 'polite');
  const pads = el('footer', 'cw-pads', undefined, w.body);
  const steps = [-25, -5, 5, 25].map((d) => {
    const b = w.button(pads, d > 0 ? `+${d}%` : `−${-d}%`, () => turn(d));
    b.setAttribute('aria-label', t('counter.turn', 'Change your price by {n}%', { n: d }));
    return b;
  });
  const status = el('p', 'ts-status', '', w.body);
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const foot = el('footer', '', undefined, w.body);
  const askButton = w.button(foot, t('counter.ask', 'Ask this price (Enter)'), () => submit(), 'ts-primary');
  const refuseButton = w.button(foot, t('counter.refuse', 'Refuse (R)'), () => { if (!p.waiting) p.onRefuse(); });
  w.button(foot, t('counter.closeShop', 'Close the shop'), () => shut(), 'ts-quiet');
  const shopLine = el('p', 'cw-ledger', '', w.body);
  const ledger = el('p', 'cw-ledger', '', w.body);

  let pct = 100;
  const customer = () => p.view?.customer ?? null;
  // The host says what a sale at a percentage pays (a counter-bought piece is capped at its price paid).
  const gold = (/** @type {number} */ n) => (p.goldFor ? p.goldFor(n) : Math.round(Number(p.worthGold) * n / 100) || 0);
  function paint() {
    if (w.overlay.done) return;
    const c = customer();
    if (!c) { w.close(); return; }
    const retry = Number.isFinite(p.retryPct) ? /** @type {number} */ (p.retryPct) : null;
    if (retry !== null) pct = clampPct(retry);
    const name = p.name ?? counterKindName(c.kind);
    who.textContent = name;
    want.textContent = t('counter.wants', 'Wants: {item} (worth {gold} gold)', { item: p.wantName ?? '', gold: p.worthGold });
    offer.textContent = t('counter.offer', 'Their offer: {gold} gold ({pct}%)', { gold: gold(c.offer), pct: c.offer });
    read.textContent = c.read ? t('counter.read', 'You read them at {lo}% to {hi}%.', { lo: c.read.lo, hi: c.read.hi }) : t('counter.noRead', "You can't read them.");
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
    shopLine.textContent = p.shopLine ?? '';
    shopLine.hidden = !p.shopLine;
    ledger.textContent = Number.isFinite(p.view?.ledger) ? counterLedgerLine(p.view.ledger) : '';
  }
  function turn(/** @type {number} */ d) { if (p.waiting || Number.isFinite(p.retryPct)) return; pct = clampPct(pct + d); paint(); }
  function submit() { if (!p.waiting && pct % COUNTER_PCT_STEP === 0) p.onAsk(pct); }
  function shut() { w.close(); p.onClose(); }
  w.overlay.input = (code) => {
    // Esc steps away from the counter, as Tab does: the shop stays open and the trader's "back to the counter" returns.
    if (code === 'Escape') w.close();
    else if (code === 'ArrowLeft') turn(-COUNTER_PCT_STEP);
    else if (code === 'ArrowRight') turn(COUNTER_PCT_STEP);
    else if (code === 'ArrowDown') turn(-5 * COUNTER_PCT_STEP);
    else if (code === 'ArrowUp') turn(5 * COUNTER_PCT_STEP);
    else if (code === 'Enter' || code === 'NumpadEnter') submit();
    else if (code === 'KeyR' && !p.waiting) p.onRefuse();
  };
  const overlay = /** @type {any} */ (w.overlay);
  overlay.update = (/** @type {any} */ next) => { p = { ...p, ...next }; paint(); };
  paint(); w.focus();
  return overlay;
}
