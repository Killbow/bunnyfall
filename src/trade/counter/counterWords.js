// @ts-check
// BUNNYFALL: what the Merchant's Counter says: customers' lines, the shift's end and the service's refusals.
import { t } from '../../ui/textManager.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { COUNTER_KINDS, COUNTER_SKILL, counterNextTitle } from '../../net/counterLaw.js';

/** @param {string} kind */
export function counterKindName(kind) {
  const names = {
    commoner: t('counter.kind.commoner', 'Commoner'), noble: t('counter.kind.noble', 'Noble'), rogue: t('counter.kind.rogue', 'Rogue'),
    orc: t('counter.kind.orc', 'Orc trader'), giant: t('counter.kind.giant', 'Giant'), centaur: t('counter.kind.centaur', 'Centaur'),
    imp: t('counter.kind.imp', 'Imp'), nymph: t('counter.kind.nymph', 'Nymph'), spriggan: t('counter.kind.spriggan', 'Spriggan'),
    harpy: t('counter.kind.harpy', 'Harpy'), dragonkin: t('counter.kind.dragonkin', 'Dragonkin'), daedra: t('counter.kind.daedra', 'Daedra'),
  };
  return names[kind] ?? t('counter.kind.customer', 'Customer');
}

const PLAIN = new Set(/** @type {number[]} */ ([COUNTER_SKILL.Etiquette, COUNTER_SKILL.Streetwise]));
/** A creature trader speaks a tongue skill; commoners, nobles and rogues do not. @param {string} kind */
const creature = (kind) => { const k = COUNTER_KINDS.find((x) => x.id === kind); return !!k && k.skill !== null && !PLAIN.has(k.skill); };
/** @param {string} kind @param {string} line */
const says = (kind, line) => t('counter.says', '{name}: "{line}"', { name: counterKindName(kind), line });

/**
 * The opening line. A creature whose tongue the player cannot read (`read` is null) speaks through gestures.
 * @param {string} kind @param {string} wantName @param {number} offerGold @param {{ lo: number, hi: number } | null} [read]
 */
export function counterGreeting(kind, wantName, offerGold, read) {
  const args = { name: counterKindName(kind), item: wantName, gold: offerGold };
  if (creature(kind) && read === null) {
    return t('counter.greet.gestures', '{name}, speaking only through gestures, points at the {item} and holds up {gold} gold.', args);
  }
  if (kind === 'noble') return says(kind, t('counter.greet.noble', 'The {item} will do. I shall give you {gold} gold for it.', args));
  if (kind === 'rogue') return says(kind, t('counter.greet.rogue', 'That {item}. {gold} gold, and nobody asks where it went.', args));
  if (creature(kind)) return says(kind, t('counter.greet.creature', 'The {item}. {gold} gold. Good gold.', args));
  return says(kind, t('counter.greet.commoner', "Good day. I'd like the {item}. Would you take {gold} gold?", args));
}

/** @param {string} kind @param {number} offerGold */
export const counterCounterLine = (kind, offerGold) => says(kind, t('counter.counter', 'Too rich for me. I could go to {gold} gold.', { gold: offerGold }));

/** @param {string} kind @param {number} gold */
export const counterSaleLine = (kind, gold) => t('counter.sale', "{name} pays {gold} gold. It goes to your trader's takings.", { name: counterKindName(kind), gold });

/** @param {string} kind */
export const counterWalkLine = (kind) => t('counter.walk', '{name} shakes their head and walks out.', { name: counterKindName(kind) });

export const counterGoneLine = () => t('counter.gone', 'The piece is no longer on the shelf. The customer shrugs and leaves.');

/** @param {{ sold: number, earned: number }} shift */
export const counterSummaryLine = ({ sold, earned }) =>
  t('counter.summary', "The shop closes. Pieces sold: {sold}. Earned: {earned} gold, in your trader's takings.", { sold: sold ?? 0, earned: earned ?? 0 });

/** @param {string} title */
export function counterTitleName(title) {
  const names = {
    peddler: t('counter.title.peddler', 'Peddler'), shopkeeper: t('counter.title.shopkeeper', 'Shopkeeper'),
    tradesmerchant: t('counter.title.tradesmerchant', 'Merchant of the League'), merchantprince: t('counter.title.merchantprince', 'Merchant Prince'),
    coinsovereign: t('counter.title.coinsovereign', 'Coin Sovereign'),
  };
  return names[title] ?? title;
}
/** @param {string} title */
export const counterTitleLine = (title) => t('counter.titleLine', "The Merchants' League writes you into its ledger as {title}.", { title: counterTitleName(title) });

/** The account's League ledger and the next title it reaches, or that every title is earned. @param {number} total */
export function counterLedgerLine(total) {
  const gold = Math.max(0, Math.floor(Number(total) || 0));
  const next = counterNextTitle(gold);
  return next
    ? t('counter.ledger', "League ledger: {gold} gold. Next title: {title} at {at} gold.", { gold: gold.toLocaleString('en-US'), title: counterTitleName(next.title), at: next.at.toLocaleString('en-US') })
    : t('counter.ledgerAll', 'League ledger: {gold} gold. Every League title is yours.', { gold: gold.toLocaleString('en-US') });
}

/** An ask whose answer was lost: it is sent again at its own percentage. @param {number} pct */
export const counterRetryLine = (pct) => t('counter.retryAsk', 'Retrying your ask of {pct}%.', { pct });

/** The owner's trader in a home other than the shift's: the shop is kept elsewhere, so this one does not open. */
export const counterElsewhereLine = () => t('counter.elsewhere', 'Your shop is open at another of your traders. Close it there first.');

const num = (/** @type {number} */ n) => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US');

/** The shop's level and its way to the next, from the shift's `view.shop`; '' with no shop.
 *  @param {{ level: number, xp: number, next: { level: number, xp: number } | null } | null | undefined} shop */
export function counterShopLine(shop) {
  if (!shop || !(Number(shop.level) >= 1)) return '';
  return shop.next
    ? t('counter.shopLine', 'Shop level {level}: {xp} of {at} experience toward level {next}.', { level: shop.level, xp: num(shop.xp), at: num(shop.next.xp), next: shop.next.level })
    : t('counter.shopLineTop', 'Shop level {level}: {xp} experience, the highest level.', { level: shop.level, xp: num(shop.xp) });
}

/** The reopen cooldown: how long until the account may open a shop again. @param {number} seconds */
export function counterWaitLine(seconds) {
  const minutes = Math.max(1, Math.ceil(Number(seconds) / 60) || 1);
  return minutes === 1 ? t('counter.waitOne', 'Your shop can open again in 1 minute.') : t('counter.wait', 'Your shop can open again in {n} minutes.', { n: minutes });
}
/** Another character of the account keeps shop now. */
export const counterBusyLine = () => t('counter.busy', 'Another of your characters is keeping shop. Close that shop first.');
/** The League clerk serves its members alone. */
export const counterMembersLine = () => t('counter.membersOnly', 'The League sells only to its own.');

/**
 * Refusals of /v1/counter/shift and /v1/counter/clerk, plus `counter-cap` (the League's ledger is full for today), which
 * the client says. `left`: for `counter-cooldown`, the seconds until the shop may open again, when known.
 * @param {string} error @param {{ left?: number }} [o]
 */
export function counterRefusalText(error, { left } = {}) {
  if (error === 'counter-cooldown' && Number(left) > 0) return counterWaitLine(Number(left));
  const words = {
    'counter-account-busy': counterBusyLine,
    'counter-cooldown': () => t('counter.refusal.cooldown', 'Your shop has only just closed. Give it a few minutes before you open again.'),
    'counter-member': counterMembersLine,
    'counter-not-owner': () => t('counter.refusal.notOwner', 'Only an owner of that house can buy its upgrades.'),
    'counter-level': () => t('counter.refusal.level', "That house's shop has not reached the level that upgrade needs."),
    'counter-requires': () => t('counter.refusal.requires', 'That upgrade needs the one before it first.'),
    'counter-owned': () => t('counter.refusal.owned', 'That is already yours.'),
    'counter-title': () => t('counter.refusal.title', 'The League sells that piece only to merchants of a higher title.'),
    'counter-no-upgrade': () => t('counter.refusal.noUpgrade', 'The League clerk has no such upgrade to sell.'),
    'counter-no-flex': () => t('counter.refusal.noFlex', 'The League clerk has no such piece to sell.'),
    'counter-bad': () => t('counter.refusal.bad', 'The counter could not take that. Try again.'),
    'counter-cap': () => t('counter.refusal.cap', "The League's ledger is full for today. Open the shop again tomorrow."),
    'counter-empty': () => t('counter.refusal.empty', 'Your trader has nothing on its shelf a customer could buy.'),
    'counter-expired': () => t('counter.refusal.expired', 'The shift has run its hour. Open the shop again.'),
    'counter-not-yours': () => t('counter.refusal.notYours', "Only this home's owner can keep shop at its trader."),
    'counter-off': () => t('counter.refusal.off', "The Merchant's Counter is closed for now."),
    'counter-other-shift': () => t('counter.refusal.otherShift', 'You are still keeping shop at another trader. Close that shop first.'),
    'counter-place': () => t('counter.refusal.place', 'Stand in your home, by its trader, to keep shop.'),
    'counter-rate': () => t('counter.refusal.rate', 'That is enough haggling for one shift.'),
    'counter-too-soon': () => t('counter.refusal.tooSoon', 'The next customer is still on their way.'),
    'counter-version': () => t('counter.refusal.version', 'The shop was brought up to date. Try again.'),
    'no-data': () => t('counter.refusal.noData', "The realm could not read this character's record. Save, then try again."),
    'prof-need-account': () => t('counter.refusal.needAccount', 'Only registered accounts can keep shop. Add a username first.'),
  };
  return words[error]?.() ?? accountRefusalText(error);
}
