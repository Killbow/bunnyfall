// BUNNYFALL: the Merchants' League clerk's window (trade/counter/counterClerk.js). The account's League ledger; for each
// house the character owns, its shop's level and every upgrade (owned, for sale at its price, or what it still needs);
// and the flex pieces for the account's homes, each with its title and price. A purchase locks the window until it is
// answered; the answer is said below. Dressed in the active UI skin, as the haggle window is (ui/counterWindow.js).
import { counterLedgerLine, counterMembersLine } from '../trade/counter/counterWords.js';
import { counterClerkView } from '../trade/counter/counterClerk.js';
import { t } from './textManager.js';
import { el, windowShell } from './tavernServiceWindow.js';
import { isEnhanced } from './uiSkin.js';

const STYLE_ID = 'counter-clerk-style';
const STYLE = `
.cc-clerk{position:relative;width:min(640px,100%);max-height:calc(100dvh - 48px);overflow:auto;padding:22px 24px;text-align:left;box-sizing:border-box}
.cc-clerk header{text-align:center}.cc-clerk h1{line-height:1.15}
.cc-clerk h2{font-size:17px;font-weight:normal;margin:18px 0 2px}
.cc-clerk .cc-note{font-size:14px;margin:4px 0!important;opacity:.9}
.cc-clerk .cc-ledger{text-align:center;font-size:14px;margin:6px 0 0!important}
.cc-clerk .cc-house{margin-top:10px;padding-top:6px}
.cc-row{display:flex;align-items:center;gap:10px;min-height:38px;padding:3px 0;border-bottom:1px solid #0002}
.cc-row .cc-name{flex:1 1 auto;min-width:0}.cc-row .cc-price{white-space:nowrap;font-variant-numeric:tabular-nums}
.cc-row .cc-state{white-space:nowrap;font-size:13px;font-style:italic;opacity:.85}
.cc-row .ts-button{min-width:84px;padding:6px 12px}
.cc-clerk .ts-status{font-size:14px;min-height:1.4em;margin:12px 0 4px!important;text-align:center}
.cc-clerk footer{margin-top:8px;text-align:center}
.cc-enhanced{color:#392719;border:1px solid #b4874e;border-radius:6px;background:linear-gradient(120deg,#eddbb3,#c6a374);box-shadow:0 15px 45px #0008,inset 0 0 0 4px #58341c33}
.cc-enhanced .ts-kicker,.cc-enhanced h2{color:#8b5933}.cc-enhanced .cc-house{border-top:1px solid #8b593355}.cc-enhanced .cc-price{color:#6b3f12}
.cc-classic{color:#efe3b6;border:3px solid;border-color:#9a9a9a #3a3a3a #3a3a3a #9a9a9a;border-radius:0;background:#4f4f4f;box-shadow:0 10px 30px #000a;font-family:monospace;text-shadow:1px 1px 0 #000}
.cc-classic .ts-kicker,.cc-classic h2{color:#d9c06a}.cc-classic .cc-house{border-top:2px solid #3a3a3a}.cc-classic .cc-row{border-bottom-color:#3a3a3a}
.ts-window .cc-classic .ts-button{border-radius:0;border:2px solid;border-color:#a8a8a8 #2e2e2e #2e2e2e #a8a8a8;background:#6a6a6a;color:#f3e7bb;box-shadow:none;text-shadow:1px 1px 0 #000}
.ts-window .cc-classic .ts-button:hover:not(:disabled){background:#7b7b7b}.ts-window .cc-classic .ts-primary{background:#5b3a2a;border-color:#a1785a #2b1a12 #2b1a12 #a1785a}
@media(max-width:620px){.cc-clerk{padding:16px 12px}.cc-row{flex-wrap:wrap;gap:4px 10px}.cc-row .cc-name{flex-basis:100%}.cc-row .ts-button{margin-left:auto}}
`;
const goldText = (/** @type {number} */ n) => t('counter.clerk.gold', '{gold} gold', { gold: Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US') });

/**
 * @param {{ clerk: { read: () => Promise<any>, upgrade: (map: number, building: number, id: string) => Promise<any>, flex: (id: string) => Promise<any>, last: () => any },
 *   houseName?: (h: any) => string }} props
 * @returns the window's overlay, or null without a document
 */
export function createCounterClerkWindow({ clerk, houseName }) {
  if (typeof document === 'undefined') return null;
  const title = t('counter.clerk.window', 'The League clerk');
  const w = windowShell(`cc-clerk ${isEnhanced() ? 'cc-enhanced' : 'cc-classic'}`, title, ['Escape']);
  if (!document.getElementById(STYLE_ID)) { const style = el('style'); style.id = STYLE_ID; style.textContent = STYLE; document.head.append(style); }
  const header = el('header', '', undefined, w.body);
  el('p', 'ts-kicker', t('counter.clerk.kicker', "Merchants' League"), header);
  el('h1', '', title, header);
  const ledger = el('p', 'cc-ledger', '', header);
  const books = el('div', '', undefined, w.body);
  const status = el('p', 'ts-status', t('counter.clerk.reading', "The clerk opens the League's books…"), w.body);
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const foot = el('footer', '', undefined, w.body);
  w.button(foot, t('counter.clerk.leave', 'Leave the clerk (Esc)'), () => w.close(), 'ts-quiet');
  let working = false;

  /** One row: a name, a price, and a button to buy or what it still needs. */
  function row(/** @type {any} */ parent, /** @type {any} */ x, /** @type {() => Promise<any>} */ buy) {
    const r = el('div', 'cc-row', undefined, parent);
    el('span', 'cc-name', x.name, r);
    el('span', 'cc-price', goldText(x.gold), r);
    if (x.state === 'owned') el('span', 'cc-state', t('counter.clerk.owned', 'Yours'), r);
    else if (x.state === 'locked') el('span', 'cc-state', x.need ?? '', r);
    else {
      const b = w.button(r, t('counter.clerk.buy', 'Buy'), () => { void run(buy); }, 'ts-primary');
      b.disabled = working;
      b.setAttribute('aria-label', t('counter.clerk.buyFor', 'Buy {name} for {gold}', { name: x.name, gold: goldText(x.gold) }));
    }
  }
  function paint() {
    if (w.overlay.done) return;
    const v = counterClerkView(clerk.last(), { houseName });
    books.replaceChildren();
    if (!v) return;
    ledger.textContent = counterLedgerLine(v.ledger);
    if (!v.member) { el('p', 'cc-note', counterMembersLine(), books); return; }
    el('h2', '', t('counter.clerk.shops', 'Your shops'), books);
    if (!v.houses.length) el('p', 'cc-note', t('counter.clerk.noHouse', 'You own no house for a shop to grow in.'), books);
    for (const h of v.houses) {
      const box = el('section', 'cc-house', undefined, books);
      el('p', 'cc-note', h.name, box).style.fontWeight = 'bold';
      el('p', 'cc-note', h.line, box);
      for (const u of h.upgrades) row(box, u, () => clerk.upgrade(h.map, h.building, u.id));
    }
    el('h2', '', t('counter.clerk.pieces', 'Pieces for your homes'), books);
    el('p', 'cc-note', t('counter.clerk.piecesNote', 'Bought once, then placed free from the decorator in any of your homes.'), books);
    const list = el('section', '', undefined, books);
    for (const f of v.flex) row(list, f, () => clerk.flex(f.id));
  }
  async function run(/** @type {() => Promise<any>} */ buy) {
    if (working) return;
    working = true; status.textContent = t('counter.clerk.writing', 'The clerk writes it into the books…'); paint();
    let r = null;
    try { r = await buy(); } finally { working = false; }
    status.textContent = r?.text ?? '';
    paint();
  }
  w.overlay.input = (code) => { if (code === 'Escape') w.close(); };
  paint(); w.focus();
  void clerk.read().then((data) => {
    if (w.overlay.done) return;
    status.textContent = data ? '' : t('counter.clerk.unread', "The League's books could not be read. Try again in a moment.");
    paint(); w.focus();
  });
  return w.overlay;
}
