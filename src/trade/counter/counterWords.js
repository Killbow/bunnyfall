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

// Phase C: the market stall (counterStall.js, stallPlace.js and the Wagon Yard's row).
/** The Wagon Yard keeper's row: the town's fee today, paid when the stall is set down. @param {number} gold */
export const stallYardLine = (gold) => t('counter.stall.yard', 'Rent a market stall: {gold} gold, pay when you set it down', { gold: num(gold) });
/** The same row while a stall rented at this yard waits to be set down. */
export const stallSetDownRow = () => t('counter.stall.setDownRow', 'Set down your market stall');
/** @param {number} gold */
export const stallRentedLine = (gold) => t('counter.stall.rented', 'The wagonwright hands you a market stall. Set it down in the street within ten minutes; you pay {gold} gold then.', { gold: num(gold) });
/** The placement ghost's line. @param {number} gold */
export const stallGhostLine = (gold) => t('counter.stall.ghost', 'Walk to choose a spot in the street. Enter sets the stall down for {gold} gold, R turns it, Esc puts it away.', { gold: num(gold) });
/** @param {number} gold */
export const stallPlacedLine = (gold) => t('counter.stall.placed', 'Your stall stands for three hours. {gold} gold paid.', { gold: num(gold) });
/** @param {number} gold */
export const stallRenewedLine = (gold) => t('counter.stall.renewed', 'Your stall stands three hours longer. {gold} gold paid.', { gold: num(gold) });
export const stallPackedLine = () => t('counter.stall.packed', 'You pack up your stall. Unsold goods wait at any bank as returned goods.');
/** @param {number} gold */
export const stallRepricedLine = (gold) => t('counter.stall.repriced', 'The new price is {gold} gold.', { gold: num(gold) });
export const stallLapsedLine = () => t('counter.stall.lapsed', 'Your stall went back to the Wagon Yard: it was not set down within ten minutes. Nothing was paid.');
export const stallAwayLine = () => t('counter.stall.away', 'You put the stall away for now. Ask at the Wagon Yard to set it down.');
export const stallRetryLine = () => t('counter.stall.retry', 'The stall keeper did not answer. Try again to finish it without paying twice.');
/** A stall's name on its plaque. @param {string} owner @param {boolean} mine */
export const stallTitle = (owner, mine) => (mine ? t('counter.stall.titleMine', 'Your market stall')
  : owner ? t('counter.stall.title', "{owner}'s market stall", { owner }) : t('counter.stall.titleAnon', 'A market stall'));
/** A stall's plaque row: the owner tends it, a visitor browses it. @param {boolean} mine */
export const stallUseRow = (mine) => (mine ? t('counter.stall.tend', 'Tend') : t('counter.stall.browse', 'Browse'));
/** How long a stall still stands. @param {number} seconds */
export function stallLeftLine(seconds) {
  const m = Math.max(1, Math.ceil(Number(seconds) / 60) || 1);
  if (m < 60) return m === 1 ? t('counter.stall.leftOne', '1 minute left') : t('counter.stall.leftMin', '{n} minutes left', { n: m });
  const h = Math.floor(m / 60), r = m % 60;
  return r ? t('counter.stall.leftHourMin', '{h} h {m} min left', { h, m: r }) : t('counter.stall.leftHour', '{h} h left', { h });
}
// The owner's stall window (ui/counterStallWindow.js) and the shift at a stall.
/** Renew's button: three more hours at the band's fee today. @param {number} gold */
export const stallRenewRow = (gold) => t('counter.stall.renewRow', 'Renew: three more hours for {gold} gold', { gold: num(gold) });
export const stallPackRow = () => t('counter.stall.packRow', 'Pack up');
export const stallPackAsk = () => t('counter.stall.packAsk', 'Pack up your stall now? Unsold goods go to the bank, to collect as returned goods.');
export const stallPackKeep = () => t('counter.stall.packKeep', 'Keep it standing');
/** How full the stall is. @param {number} n @param {number} of */
export const stallSlotsLine = (n, of) => t('counter.stall.slots', '{n} of {of}', { n, of });
export const stallShelfHead = () => t('counter.stall.shelf', 'On your stall');
export const stallShelfEmpty = () => t('counter.stall.shelfEmpty', 'Nothing is on your stall yet. Add pieces from your pack.');
export const stallShelfCold = () => t('counter.stall.shelfCold', 'Your stall\'s goods could not be read. Try again in a moment.');
export const stallAddRow = () => t('counter.stall.add', 'Add from pack');
export const stallRepriceRow = () => t('counter.stall.reprice', 'Reprice');
export const stallSetPriceRow = () => t('counter.stall.setPrice', 'Set price');
export const stallTakeRow = () => t('counter.stall.take', 'Take back');
export const stallOpenShopRow = () => t('counter.stall.openShop', 'Open shop');
export const stallLeaveRow = () => t('counter.stall.leave', 'Leave the stall (Esc)');
/** A listing's price on the owner's window. @param {number} gold @param {number} units */
export const stallPriceLine = (gold, units) => (units > 1 ? t('counter.stall.priceEach', '{gold} gold each', { gold: num(gold) }) : t('counter.stall.price', '{gold} gold', { gold: num(gold) }));
/** The haggle window's label at a stall: the home shop it counts as, or a plain shop.
 *  @param {string | null} house the house's name, null for none @param {number} [level] */
export const stallShopLine = (house, level) => (house
  ? t('counter.stall.countsAs', 'Your stall: counts as {house} (level {level})', { house, level: Math.max(1, Math.floor(Number(level) || 1)) })
  : t('counter.stall.plainShop', 'Your stall: a plain shop'));
/** Pressing a stall in steal mode. */
export const stallStealLine = () => t('counter.stall.steal', 'The stall is watched. Its goods are for sale, not for the taking.');
/** The owner's home trader's row while their shop is open at their stall: it closes the shop there. */
export const counterStallCloseRow = () => t('counter.stall.closeThere', 'O: close the shop at your market stall');
/** The owner's home trader while their shop is open at their stall. */
export const counterStallElsewhereLine = () => t('counter.stall.elsewhere', 'Your shop is open at your market stall. Close it there first.');

const STALL_WORDS = Object.freeze({
  'stall-ahead': () => t('counter.stall.refusal.ahead', 'Your stall is paid for long enough. Renew it when it has less than three hours left.'),
  'stall-bad': () => t('counter.stall.refusal.bad', 'The stall keeper could not take that. Try again.'),
  'stall-building': () => t('counter.stall.refusal.building', 'A stall cannot stand inside a building. Find open street.'),
  'stall-door': () => t('counter.stall.refusal.door', 'Too close to a door. Leave the way in clear.'),
  'stall-full': () => t('counter.stall.refusal.full', 'Your stall holds twelve pieces. Take one back first.'),
  'stall-gone': () => t('counter.stall.refusal.gone', 'Your stall is no longer standing.'),
  'stall-have': () => t('counter.stall.refusal.have', 'You already have a market stall. Pack it up first.'),
  'stall-market': () => t('counter.stall.refusal.market', 'This town keeps no market for stalls just now.'),
  'stall-not-yours': () => t('counter.stall.refusal.notYours', 'That stall is not yours to keep.'),
  'stall-place': () => t('counter.stall.refusal.place', 'Stand at your stall for that.'),
  'stall-too-near': () => t('counter.stall.refusal.tooNear', 'Too close to another stall. Leave eight paces between them.'),
  'stall-town': () => t('counter.stall.refusal.town', 'Set the stall down in the street of the town where you rented it.'),
  'stall-unrented': () => t('counter.stall.refusal.unrented', 'You have no stall waiting to be set down. Rent one at a Wagon Yard.'),
  'stall-water': () => t('counter.stall.refusal.water', 'A stall cannot stand in water.'),
});
// What a home's words become when the trader is a stall.
const AT_STALL = Object.freeze({
  'counter-place': () => t('counter.stall.refusal.counterPlace', 'Stand at your stall to sell.'),
  'counter-not-yours': () => t('counter.stall.refusal.counterNotYours', "Only the stall's keeper can keep shop at it."),
  'vendor-gone': () => t('counter.stall.refusal.vendorGone', 'That stall is no longer standing.'),
});

/**
 * Refusals of /v1/counter/shift, /v1/counter/clerk and /v1/counter/stall, plus `counter-cap` (the League's ledger is full
 * for today), which the client says. `left`: for `counter-cooldown`, the seconds until the shop may open again, when
 * known. `stall`: the trader is a market stall, so a home's words speak of the stall. `have`: for `stall-have`, whose
 * stall it is when this character cannot pack it (a hold at another yard, or the account's other character's).
 * @param {string} error @param {{ left?: number, stall?: boolean, have?: 'hold' | 'other' }} [o]
 */
export function counterRefusalText(error, { left, stall = false, have } = {}) {
  if (error === 'counter-cooldown' && Number(left) > 0) return counterWaitLine(Number(left));
  if (error === 'stall-have' && have === 'hold') return t('counter.stall.refusal.haveHold', 'The stall you rented at another yard goes back there in a few minutes. Wait until then.');
  if (error === 'stall-have' && have === 'other') return t('counter.stall.refusal.haveOther', 'Your other character already keeps a market stall. Pack it up from there.');
  if (stall && Object.hasOwn(AT_STALL, error)) return AT_STALL[/** @type {keyof typeof AT_STALL} */ (error)]();
  if (Object.hasOwn(STALL_WORDS, error)) return STALL_WORDS[/** @type {keyof typeof STALL_WORDS} */ (error)]();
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
    'counter-expired': () => t('counter.refusal.expired', 'Your hour-long shift is over. Open the shop again.'),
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
