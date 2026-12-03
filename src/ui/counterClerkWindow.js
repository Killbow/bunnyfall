// @ts-check
// BUNNYFALL: the Merchants' League clerk's window (trade/counter/counterClerk.js). The account's League ledger; for each
// house the character owns, its shop's level and every upgrade (owned, for sale at its price, or what it still needs);
// and the flex pieces for the account's homes, each with its title and price. A purchase locks the window until it is
// answered; the answer is said at its foot. A kit window (ui/counterShell.js), as the haggle window is
// (ui/counterWindow.js): the theme the player wears paints it, the same size and arrangement in every theme.
import { counterLedgerLine, counterMembersLine } from '../trade/counter/counterWords.js';
import { counterClerkView } from '../trade/counter/counterClerk.js';
import { t } from './textManager.js';
import { h, uiButton, uiNote } from './kit/kit.js';
import { openCounterWindow } from './counterShell.js';

export const COUNTER_CLERK_WINDOW_ID = 'counter-clerk';
const goldText = (/** @type {number} */ n) => t('counter.clerk.gold', '{gold} gold', { gold: Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US') });
// A row's layout: the name takes the line and wraps rather than being cut; on a narrow window the price and the
// button or state go under it, the last of them kept to the right.
const ROW = { flexWrap: 'wrap', columnGap: 'var(--ui-gap)', rowGap: '2px' };
const NAME = { flex: '1 1 12em', minWidth: '0', whiteSpace: 'normal' };
const END = { marginLeft: 'auto' };

/**
 * @param {{ clerk: { read: () => Promise<any>, upgrade: (map: number, building: number, id: string) => Promise<any>, flex: (id: string) => Promise<any>, last: () => any },
 *   houseName?: (h: any) => string }} props
 * @returns the window's overlay, or null without a document
 */
export function createCounterClerkWindow({ clerk, houseName }) {
  if (typeof document === 'undefined') return null;
  const title = t('counter.clerk.window', 'The League clerk');
  const status = uiNote(t('counter.clerk.reading', "The clerk opens the League's books…"));
  status.classList.add('cc-status');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const leave = uiButton({ label: t('counter.clerk.leave', 'Leave the clerk (Esc)'), onPress: () => overlay.dispose() });
  const opened = openCounterWindow({ id: COUNTER_CLERK_WINDOW_ID, title, foot: [status, leave] });
  if (!opened) return null;
  const { win, overlay, keepFocus } = opened;
  const ledger = h('p', { class: 'cc-ledger', style: { margin: '0' } });
  const books = h('div', { class: 'ui-stack' });
  win.body.append(uiNote(t('counter.clerk.kicker', "Merchants' League")), ledger, books);
  let working = false;

  /** One row: a name, a price, and a button to buy or what it still needs. */
  function row(/** @type {any} */ x, /** @type {() => Promise<any>} */ buy) {
    const r = h('div', { class: 'ui-row cc-row', role: 'listitem', style: ROW },
      h('span', { class: 'ui-row-main', style: NAME }, x.name), h('span', { class: 'ui-row-value' }, goldText(x.gold)));
    if (x.state === 'owned') r.append(h('span', { class: 'ui-row-note', style: END }, t('counter.clerk.owned', 'Yours')));
    else if (x.state === 'locked') r.append(h('span', { class: 'ui-row-note', style: { ...END, flex: '0 1 auto', minWidth: '0', whiteSpace: 'normal' } }, x.need ?? ''));
    else {
      const b = uiButton({ label: t('counter.clerk.buy', 'Buy'), kind: 'primary', onPress: () => run(buy), disabled: working });
      b.style.marginLeft = 'auto';
      b.setAttribute('aria-label', t('counter.clerk.buyFor', 'Buy {name} for {gold}', { name: x.name, gold: goldText(x.gold) }));
      r.append(b);
    }
    return r;
  }
  const list = (/** @type {HTMLElement[]} */ rows) => h('div', { class: 'ui-list', role: 'list', style: { overflow: 'visible' } }, rows);
  function paint() {
    if (overlay.done) return;
    const v = counterClerkView(clerk.last(), { houseName });
    books.replaceChildren();
    if (!v) { keepFocus(); return; }
    ledger.textContent = counterLedgerLine(v.ledger);
    if (!v.member) { books.append(uiNote(counterMembersLine())); keepFocus(); return; }
    books.append(h('h3', { class: 'ui-heading' }, t('counter.clerk.shops', 'Your shops')));
    if (!v.houses.length) books.append(uiNote(t('counter.clerk.noHouse', 'You own no house for a shop to grow in.')));
    for (const house of v.houses) {
      books.append(h('section', { class: 'cc-house ui-stack', style: { gap: '4px' } },
        h('strong', { style: { fontWeight: '700' } }, house.name), h('p', { style: { margin: '0' } }, house.line),
        house.upgrades.length ? list(house.upgrades.map((u) => row(u, () => clerk.upgrade(house.map, house.building, u.id)))) : null));
    }
    books.append(h('h3', { class: 'ui-heading' }, t('counter.clerk.pieces', 'Pieces for your homes')),
      uiNote(t('counter.clerk.piecesNote', 'Bought once, then placed free from the decorator in any of your homes.')),
      list(v.flex.map((f) => row(f, () => clerk.flex(f.id)))));
    keepFocus();
  }
  async function run(/** @type {() => Promise<any>} */ buy) {
    if (working) return;
    working = true; status.textContent = t('counter.clerk.writing', 'The clerk writes it into the books…'); paint();
    let r = null;
    try { r = await buy(); } finally { working = false; }
    status.textContent = r?.text ?? '';
    paint();
    return r;
  }
  paint();
  void clerk.read().then((data) => {
    if (overlay.done) return;
    status.textContent = data ? '' : t('counter.clerk.unread', "The League's books could not be read. Try again in a moment.");
    paint();
  });
  return overlay;
}
