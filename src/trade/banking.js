// Banking rules from the classic bank manager and loan checker. Offline there is one account per region, and the
// readers validate the region index.

import { CRIMES } from '../justice/court.js';
import { BUILDING_TYPES, isResidence } from '../world/buildingNames.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { stampLayout, layoutStampOfMapId, recordStands } from '../world/layoutPins.js';
import { GOLD_PIECE_WEIGHT_KG, letterOfCredit } from '../items/inventory.js';
import {
  DAYS_PER_YEAR, DAYS_PER_MONTH, MINUTES_PER_DAY,
  dateString, dateFromClassicMinutes,
} from '../world/gameDate.js';
import { localizedText, getLocalizedRegionName } from '../ui/textManager.js';

// Values are TEXT.RSC record ids for the bank's spoken lines, except NONE (nothing to say) and TOO_HEAVY (a
// sentinel).
export const TRANSACTION_RESULT = Object.freeze({
  NONE: 0,
  TOO_HEAVY: 1,
  PURCHASED_HOUSE: 282,
  PURCHASED_SHIP: 283,
  ALREADY_OWN_SHIP: 284,
  NOT_PORT_TOWN: 285,
  ALREADY_OWN_HOUSE: 286,
  NO_HOUSES_FOR_SALE: 287,
  ALREADY_DEFAULTED: 288,
  ALREADY_HAVE_LOAN: 289,
  NOT_ENOUGH_ACCOUNT: 290,
  DEPOSIT_LOC: 291,
  NOT_ENOUGH_ACCOUNT_LOC: 292,
  LOC_REQUEST_TOO_SMALL: 293,
  OVERPAID_LOAN: 294,
  LOAN_REQUEST_TOO_HIGH: 295,
  LOAN_REQUEST_TOO_LOW: 296,
  BOUNTY_DEFAULT_LOAN: 297,
  SELL_HOUSE_OFFER: 298,
  SELL_SHIP_OFFER: 299,
  NOT_ENOUGH_GOLD: 454,
});

export const TRANSACTION_TYPE = Object.freeze({
  None: 'None',
  Depositing_gold: 'Depositing_gold',
  Withdrawing_gold: 'Withdrawing_gold',
  Withdrawing_Letter: 'Withdrawing_Letter',
  Depositing_LOC: 'Depositing_LOC',
  Repaying_loan: 'Repaying_loan',
  Borrowing_loan: 'Borrowing_loan',
  Repaying_loan_from_account: 'Repaying_loan_from_account',
  Buy_house: 'Buy_house',
  Sell_house: 'Sell_house',
  Buy_ship: 'Buy_ship',
  Sell_ship: 'Sell_ship',
});

export const SHIP_TYPES = Object.freeze({ None: -1, Small: 0, Large: 1 });
export const SHIP_PRICES = Object.freeze([100000, 200000]);
export const SHIP_MODEL_IDS = Object.freeze([910, 909]);
export const SHIP_CAMERA_DIST = Object.freeze([-30, -50]);
export const SHIP_COORDS = Object.freeze([{ x: 2, y: 2 }, { x: 5, y: 5 }]);
export const DEED_SELL_MULT = 0.85;
export const HOUSE_PRICE_MULT = 1280;
export const LOAN_REPAY_MINUTES = DAYS_PER_YEAR * MINUTES_PER_DAY;
export const LOAN_MAX_PER_LEVEL = 50000;
export const LOC_COMMISSION = 1.01;
export const LOC_MINIMUM = 100;
export const LOAN_MINIMUM = 100;
export const MINUTES_PER_MONTH = MINUTES_PER_DAY * DAYS_PER_MONTH;
export const LOAN_REMINDER_MONTHS = Object.freeze([6, 3, 1]);

export const shipPrice = (ship) => (ship >= 0 ? SHIP_PRICES[ship] : 0);
export const shipSellPrice = (ship) => Math.trunc(shipPrice(ship) * DEED_SELL_MULT);

export const housePrice = (meshRadius) => Math.trunc(meshRadius * HOUSE_PRICE_MULT);
export const houseSellPrice = (meshRadius) => Math.trunc(housePrice(meshRadius) * DEED_SELL_MULT);

export const BANK_REGION_COUNT = 62;

export function createBankAccounts(regionCount = BANK_REGION_COUNT) {
  return Array.from({ length: regionCount }, (_, regionIndex) => ({
    regionIndex, accountGold: 0, loanTotal: 0, loanDueDate: 0, hasDefaulted: false,
  }));
}
export function createHouses(regionCount) {
  return Array.from({ length: regionCount }, (_, regionIndex) => ({
    regionIndex, location: '', mapId: 0, buildingKey: 0,
  }));
}

export const ownsHouse = (houses, regionIndex) => (houses?.[regionIndex]?.buildingKey ?? 0) > 0;
export const ownedHouseKey = (houses, regionIndex) => houses?.[regionIndex]?.buildingKey ?? 0;
// Ownership is keyed by the current region, as in classic: the registry holds one house per region.
export function isHouseOwned(houses, regionIndex, buildingKey) {
  if (!(buildingKey > 0)) return false;
  return ownedHouseKey(houses, regionIndex) === buildingKey && deedStands(houses?.[regionIndex]);
}
export const deedStands = (slot) => recordStands(slot);

export function allocateHouseToPlayer(houses, regionIndex, { buildingKey, mapId, location = '' }, {
  discoverBuilding = null, addPermanentScene = null, addNote = null,
  playerName = '', regionName = '',
} = {}) {
  const slot = houses[regionIndex];
  slot.location = location;
  slot.mapId = mapId;
  slot.buildingKey = buildingKey;
  delete slot.crossed;
  stampLayout(slot, layoutStampOfMapId(mapId));
  discoverBuilding?.(buildingKey, `${playerName}'s residence`);
  addPermanentScene?.(mapId, buildingKey);
  addNote?.(`Deed to a house in ${location}, ${getLocalizedRegionName(regionIndex, () => regionName)}.`);
  return slot;
}

export function purchaseHouse(accounts, houses, regionIndex, house, player, {
  meshRadius = 0, mapId = 0, location = '', sideEffects = {}, online = isOnlinePage(),
} = {}) {
  if (!(house?.buildingKey > 0)) return { result: TRANSACTION_RESULT.NONE };
  const amount = housePrice(meshRadius);
  // The affordability gate counts coins plus letters of credit; deposits and withdrawals count coins only.
  const purse = player.totalGold?.() ?? player.gold();
  const bank = accounts[goldRegion(accounts, regionIndex, online)];
  const account = bank.accountGold;
  if (amount > purse + account) return { result: TRANSACTION_RESULT.NOT_ENOUGH_GOLD, amount };
  // deductGold returns the shortfall the purse could not cover, so the account pays exactly the remainder.
  bank.accountGold -= player.deductGold(amount);
  allocateHouseToPlayer(houses, regionIndex, {
    buildingKey: house.buildingKey, mapId, location,
  }, sideEffects);
  return { result: TRANSACTION_RESULT.PURCHASED_HOUSE, amount };
}

export function sellHouse(accounts, houses, regionIndex, { meshRadius = 0, found = true, online = isOnlinePage(), price = houseSellPrice(meshRadius) } = {}, {
  removePermanentScene = null, undiscoverBuilding = null,
} = {}) {
  const slot = houses[regionIndex];
  if (!(slot.buildingKey > 0)) return { kind: 'none' };
  if (online && slot.crossed) return { kind: 'crossed' };
  // A sale happens only when the building resolves; otherwise nothing is credited and the deed stays, as in
  // classic.
  if (!found) return { kind: 'none' };
  accounts[goldRegion(accounts, regionIndex, online)].accountGold += price;
  removePermanentScene?.(slot.mapId, slot.buildingKey);
  undiscoverBuilding?.(slot.buildingKey);
  houses[regionIndex] = { regionIndex, location: '', mapId: 0, buildingKey: 0 };
  return { kind: 'sold', price };
}

export const SHIP_INTERIOR_MAP_IDS = Object.freeze([1050578, 2102157]);

export const ownedShipType = (player) => player?.ownedShip ?? SHIP_TYPES.None;
export const ownsShip = (player) => ownedShipType(player) !== SHIP_TYPES.None;

export const shipCoords = (player) => (ownsShip(player) ? SHIP_COORDS[ownedShipType(player)] : null);
export const shipModelId = (ship) => (ship >= 0 ? SHIP_MODEL_IDS[ship] : 0);
export const shipCameraDist = (ship) => (ship >= 0 ? SHIP_CAMERA_DIST[ship] : 0);

export function assignShipToPlayer(player, shipType, { addPermanentScene = null } = {}) {
  if (player.ownedShip !== shipType) delete player.boatCabinLink;
  player.ownedShip = shipType;
  delete player.shipCrossed;
  if (shipType !== SHIP_TYPES.None) addPermanentScene?.(shipType);
  return shipType;
}

export function resetShip(player) { player.ownedShip = SHIP_TYPES.None; delete player.boatCabinLink; delete player.shipCrossed; }

export function purchaseShip(accounts, regionIndex, shipType, player, purse, hooks = {}) {
  if (shipType === SHIP_TYPES.None) return { kind: 'none', result: TRANSACTION_RESULT.NONE };
  const amount = shipPrice(shipType);
  const bank = accounts[goldRegion(accounts, regionIndex, hooks.online ?? isOnlinePage())];
  const accountGold = bank.accountGold;
  if (amount > (purse.totalGold?.() ?? purse.gold()) + accountGold) {
    return { kind: 'refuse', result: TRANSACTION_RESULT.NOT_ENOUGH_GOLD };
  }
  const shortfall = purse.deductGold(amount);
  bank.accountGold -= shortfall;
  assignShipToPlayer(player, shipType, hooks);
  return { kind: 'purchased', result: TRANSACTION_RESULT.PURCHASED_SHIP, price: amount };
}

export function sellShip(accounts, regionIndex, player, { removePermanentScene = null, online = isOnlinePage() } = {}) {
  const ship = ownedShipType(player);
  if (ship === SHIP_TYPES.None) return { kind: 'none' };
  if (online && player.shipCrossed) return { kind: 'crossed' };
  const price = shipSellPrice(ship);
  accounts[goldRegion(accounts, regionIndex, online)].accountGold += price;
  removePermanentScene?.(ship);
  player.ownedShip = SHIP_TYPES.None; delete player.boatCabinLink;
  delete player.shipCrossed;
  return { kind: 'sold', price };
}

export const MAX_HOUSES_FOR_SALE = 20;
export function housesForSale(buildings, { mapId = 0, month = 0, isActiveQuestBuilding = null, stands = null, owned = null } = {}) {
  const maxForSale = Math.min(Math.floor(buildings.length / 10), MAX_HOUSES_FOR_SALE);
  const forSale = [];
  const candidates = [];
  for (const b of buildings) {
    if (stands && !stands(b)) continue;
    if (owned?.(b)) continue;
    if (b.buildingType === BUILDING_TYPES.HouseForSale) forSale.push(b);
    else if (isResidence(b.buildingType) && !(isActiveQuestBuilding?.(b) ?? false)) candidates.push(b);
  }
  // The seed is the location and month. Classic seeds from a per-process hash, which would reshuffle the list on
  // every load.
  let seed = ((mapId * 0x9e3779b1) ^ (month + 1)) >>> 0 || 1;
  const roll = () => {
    seed ^= seed << 13; seed >>>= 0;
    seed ^= seed >>> 17;
    seed ^= seed << 5; seed >>>= 0;
    return seed / 0x100000000;
  };
  for (let c = maxForSale - forSale.length; c > 0 && candidates.length > 0; c--) {
    forSale.push(candidates.splice(Math.floor(roll() * candidates.length), 1)[0]);
  }
  return forSale;
}

export const validateRegion = (accounts, regionIndex) =>
  regionIndex >= 0 && regionIndex < accounts.length;

// Classic getters throw on a bad region, which tells the wilderness (-1) from an empty account; hasLoan and
// hasDefaulted answer false.
const mustValidate = (accounts, regionIndex) => {
  if (!validateRegion(accounts, regionIndex)) {
    throw new RangeError(`region ${regionIndex} is outside the ${accounts.length} bank accounts`);
  }
};

// Online, every branch's gold lives in this one account (Daggerfall's index); a loan stays in the region
// that took it.
// Equal to REALM_EMPIRE_ACCOUNT (17) in src/net/realmGoldLaw.js, which the account service uses.
export const EMPIRE_ACCOUNT_REGION = 17;
export const goldRegion = (accounts, regionIndex, online = isOnlinePage()) =>
  (online && validateRegion(accounts ?? [], EMPIRE_ACCOUNT_REGION) ? EMPIRE_ACCOUNT_REGION : regionIndex);
export function foldEmpireAccounts(snap) {
  const accounts = Array.isArray(snap?.bankAccounts) ? snap.bankAccounts : null;
  const empire = accounts?.[EMPIRE_ACCOUNT_REGION];
  if (!empire || typeof empire !== 'object') return null;
  let gold = 0, branches = 0;
  accounts.forEach((a, i) => {
    if (i === EMPIRE_ACCOUNT_REGION || !a || typeof a !== 'object' || !Number.isFinite(a.accountGold) || a.accountGold === 0) return;
    empire.accountGold = (Number.isFinite(empire.accountGold) ? empire.accountGold : 0) + a.accountGold;
    gold += a.accountGold;
    a.accountGold = 0;
    branches++;
  });
  return branches > 0 ? { gold, branches } : null;
}
export function empireAccountLines(r) {
  if (!(r?.gold > 0)) return [];
  return ['The Bank of the Empire keeps one account now,', `open at every branch. ${r.gold.toLocaleString('en-US')} gold came in from other regions.`];
}
export const bankedGold = (accounts) => (accounts ?? []).reduce((s, a) => s + (Number.isFinite(a?.accountGold) ? a.accountGold : 0), 0);
export const empireDrawLines = (taken, regionName = '') => (taken > 0
  ? ['The Empire takes', `${taken} gold from your account for your loan${regionName ? ` in ${regionName}` : ''}.`]
  : []);

export function creditMarksSale(accounts, regionIndex, gold, { online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const bank = accounts[goldRegion(accounts, regionIndex, online)];
  if (!Number.isSafeInteger(gold) || gold <= 0) return bank.accountGold;
  bank.accountGold += gold;
  return bank.accountGold;
}

export const marksSaleCredit = (accounts, here, saved = null) => (gold, region = null) => {
  const total = creditMarksSale(accounts(), Number.isSafeInteger(region) ? region : here(), gold);
  if (Number.isSafeInteger(gold) && gold > 0) saved?.();
  return total;
};

export function accountTotal(accounts, regionIndex) {
  mustValidate(accounts, regionIndex);
  return accounts[regionIndex].accountGold;
}
export function loanedTotal(accounts, regionIndex) {
  mustValidate(accounts, regionIndex);
  return accounts[regionIndex].loanTotal;
}
export function loanDueDate(accounts, regionIndex) {
  mustValidate(accounts, regionIndex);
  return accounts[regionIndex].loanDueDate;
}
export const hasLoan = (accounts, regionIndex) =>
  validateRegion(accounts, regionIndex) && accounts[regionIndex].loanTotal > 0;
export const hasDefaulted = (accounts, regionIndex) =>
  validateRegion(accounts, regionIndex) && accounts[regionIndex].hasDefaulted;
export function setDefaulted(accounts, regionIndex, defaulted) {
  if (!validateRegion(accounts, regionIndex)) return;
  accounts[regionIndex].hasDefaulted = defaulted;
}

let _maxLoanOverride = null;
export function registerMaxBankLoan(fn) { _maxLoanOverride = typeof fn === 'function' ? fn : null; }
export const EMPIRE_LOAN_DIVISOR = 10;
export const calculateMaxBankLoan = (level, online = isOnlinePage()) => {
  const cap = _maxLoanOverride?.(level) ?? level * LOAN_MAX_PER_LEVEL;
  return online ? Math.floor(cap / EMPIRE_LOAN_DIVISOR) : cap;
};
export const calculateBankLoanRepayment = (amount) => Math.trunc(amount + amount * 0.1);

// Online, a deed marked crossed (a house slot crossed, or the ship shipCrossed) is never bought back by the bank.
export const CROSSED_DEED_LINES = Object.freeze([
  'That came into the realm through customs.',
  'The bank of the Empire does not buy it back.',
]);
export function crossedDeedLines(kind, { houses = null, regionIndex = 0, player = null, online = isOnlinePage() } = {}) {
  if (!online) return null;
  const slot = houses?.[regionIndex];
  const crossed = kind === 'ship' ? ownsShip(player) && !!player?.shipCrossed : slot?.buildingKey > 0 && !!slot.crossed;
  return crossed ? CROSSED_DEED_LINES : null;
}

export const empireLoanRegion = (accounts) => (accounts ?? []).findIndex((a) => a?.loanTotal > 0);
export function empireRefusal(accounts) {
  const defaulted = (accounts ?? []).findIndex((a) => !!a?.hasDefaulted);
  if (defaulted >= 0) return { result: TRANSACTION_RESULT.ALREADY_DEFAULTED, empireRegion: defaulted };
  const loan = empireLoanRegion(accounts);
  return loan >= 0 ? { result: TRANSACTION_RESULT.ALREADY_HAVE_LOAN, empireRegion: loan } : null;
}
export function empireRefusalLines({ result, empireRegion }, regionName = () => '') {
  const where = regionName(empireRegion) || 'another region';
  return result === TRANSACTION_RESULT.ALREADY_DEFAULTED
    ? ['The Empire lends nothing to one', `who defaulted on it, in ${where}.`]
    : ['The Empire lends one loan at a time.', `Yours stands in ${where}.`];
}
export const empireDefaultOwed = (accounts) => (accounts ?? []).reduce((sum, a) => sum + (a?.hasDefaulted && a.loanTotal > 0 ? a.loanTotal : 0), 0);
export function drawEmpireAccounts(accounts, regionIndex, owed = accounts[regionIndex].loanTotal, { online = isOnlinePage() } = {}) {
  const loan = accounts[regionIndex];
  const paidFirst = goldRegion(accounts, regionIndex, online);
  let drawn = 0;
  for (let i = 0; i < accounts.length && drawn < owed; i++) {
    if (i === paidFirst) continue;
    const take = Math.min(owed - drawn, accounts[i].accountGold);
    if (take > 0) { accounts[i].accountGold -= take; drawn += take; }
  }
  loan.loanTotal -= drawn;
  if (loan.loanTotal <= 0) loan.loanDueDate = 0;
  return drawn;
}
export function garnishDeposit(accounts, regionIndex, amount) {
  const account = accounts[regionIndex];
  let taken = 0;
  for (const loan of accounts) {
    if (!loan.hasDefaulted || !(loan.loanTotal > 0)) continue;
    const take = Math.min(loan.loanTotal, amount - taken, account.accountGold);
    if (take <= 0) break;
    account.accountGold -= take;
    loan.loanTotal -= take;
    if (loan.loanTotal <= 0) loan.loanDueDate = 0;
    taken += take;
  }
  return taken;
}
export const empireGarnishLines = (taken) => ['The Empire takes', `${taken} gold of it for your default.`];
export function callInEmpireDebt(accounts, player, { cap = 0, nowMinutes = 0, online = isOnlinePage() } = {}) {
  const out = { called: 0, paid: 0, owed: 0, unpaid: [] };
  const loans = (accounts ?? []).map((_, i) => i).filter((i) => accounts[i]?.loanTotal > 0)
    .sort((x, y) => accounts[y].loanTotal - accounts[x].loanTotal || x - y);
  const kept = calculateBankLoanRepayment(cap);
  loans.forEach((r, n) => {
    const loan = accounts[r];
    const call = n === 0 ? Math.max(0, loan.loanTotal - kept) : loan.loanTotal;
    if (!(call > 0)) return;
    const standing = loan.loanTotal - call;
    const bank = accounts[goldRegion(accounts, r, online)];
    const own = Math.min(call, bank.accountGold);
    bank.accountGold -= own;
    loan.loanTotal -= own;
    if (loan.loanTotal > standing) drawEmpireAccounts(accounts, r, loan.loanTotal - standing, { online });
    if (loan.loanTotal > standing) loan.loanTotal = standing + player.deductGold(loan.loanTotal - standing);
    out.called += call;
    out.paid += call - (loan.loanTotal - standing);
    if (loan.loanTotal > standing) { out.owed += loan.loanTotal - standing; out.unpaid.push(r); loan.loanDueDate = nowMinutes; }
    else if (loan.loanTotal <= 0) loan.loanDueDate = 0;
  });
  return out;
}

export const LOAN_AMNESTY = 1;
// The save field loanAmnesty records which amnesty a character has had; an older save has every loan struck off
// once.
export function forgiveLoans(snap) {
  if (!snap || typeof snap !== 'object') return null;
  if ((Number.isSafeInteger(snap.loanAmnesty) ? snap.loanAmnesty : 0) >= LOAN_AMNESTY) return null;
  snap.loanAmnesty = LOAN_AMNESTY;
  let forgiven = 0, defaulted = 0;
  for (const a of Array.isArray(snap.bankAccounts) ? snap.bankAccounts : []) {
    if (!a || typeof a !== 'object') continue;
    if (!(a.loanTotal > 0) && a.hasDefaulted !== true && !a.loanDueDate) continue;
    if (a.loanTotal > 0) forgiven += Math.trunc(a.loanTotal);
    if (a.hasDefaulted === true) defaulted++;
    a.loanTotal = 0;
    a.loanDueDate = 0;
    a.hasDefaulted = false;
  }
  return forgiven > 0 || defaulted > 0 ? { forgiven, defaulted } : null;
}
export function loanAmnestyLines(r) {
  if (!r) return [];
  return [r.forgiven > 0
    ? `The Bank of the Empire has forgiven your loan of ${r.forgiven.toLocaleString('en-US')} gold.`
    : 'The Bank of the Empire has forgiven your debt.',
  'Its branches will lend to you again.'];
}
export function empireCallInLines({ called, owed }) {
  if (!(called > 0)) return [];
  return owed > 0
    ? [`The Empire calls in ${called} gold of your loans.`, `${owed} gold is unpaid: you are in default.`]
    : [`The Empire calls in ${called} gold of your loans.`, 'Your accounts and purse have paid it.'];
}

export function depositGold(accounts, regionIndex, amount, player, { online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const g = goldRegion(accounts, regionIndex, online);
  const purse = player.gold();
  const wagon = player.wagonGold?.() ?? 0;
  if (amount > purse + wagon) return TRANSACTION_RESULT.NOT_ENOUGH_GOLD;
  accounts[g].accountGold += amount;
  // The wagon counts toward the deposit and is drawn on only for what the purse cannot cover.
  if (amount > purse && wagon > 0) {
    player.takeWagonGold(amount - purse);
    player.deductGold(purse);
  } else {
    player.deductGold(amount);
  }
  if (online) garnishDeposit(accounts, g, amount);
  return TRANSACTION_RESULT.NONE;
}

export function withdrawGold(accounts, regionIndex, amount, player, { online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const bank = accounts[goldRegion(accounts, regionIndex, online)];
  if (amount > bank.accountGold) return TRANSACTION_RESULT.NOT_ENOUGH_ACCOUNT;
  // A withdrawal that would exceed max encumbrance is refused outright, not partially paid.
  if (player.carriedWeightKg() + amount * GOLD_PIECE_WEIGHT_KG > player.maxEncumbranceKg()) {
    return TRANSACTION_RESULT.TOO_HEAVY;
  }
  bank.accountGold -= amount;
  player.addGold(amount);
  return TRANSACTION_RESULT.NONE;
}

export function depositAllLetters(accounts, regionIndex, player, { online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const g = goldRegion(accounts, regionIndex, online);
  let paid = 0;
  for (;;) {
    const loc = player.takeLetter();
    if (!loc) break;
    accounts[g].accountGold += loc.value ?? 0;
    paid += loc.value ?? 0;
  }
  if (online) garnishDeposit(accounts, g, paid);
  return TRANSACTION_RESULT.NONE;
}

export function withdrawLetter(accounts, regionIndex, amount, player, { online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const bank = accounts[goldRegion(accounts, regionIndex, online)];
  // The commission leaves the account and the letter is worth the plain amount. The funds check runs before the
  // minimum, as in classic.
  const amountPlusCommission = Math.trunc(amount * LOC_COMMISSION);
  if (amountPlusCommission > bank.accountGold) {
    return TRANSACTION_RESULT.NOT_ENOUGH_ACCOUNT_LOC;
  }
  if (amount < LOC_MINIMUM) return TRANSACTION_RESULT.LOC_REQUEST_TOO_SMALL;
  bank.accountGold -= amountPlusCommission;
  player.addLetter(letterOfCredit(amount));
  return TRANSACTION_RESULT.NONE;
}

export function repayLoan(accounts, regionIndex, amount, player, { accountOnly = false, online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const account = accounts[regionIndex];
  const bank = accounts[goldRegion(accounts, regionIndex, online)];
  let available = bank.accountGold;
  if (!accountOnly) available += player.totalGold?.() ?? player.gold();

  if (!hasLoan(accounts, regionIndex)) return { result: TRANSACTION_RESULT.NONE, amount };
  if (amount > available) return { result: TRANSACTION_RESULT.NOT_ENOUGH_GOLD, amount };

  let result = TRANSACTION_RESULT.NONE;
  let paid = amount;
  // An overpayment is clamped to the outstanding loan and reported.
  if (paid > account.loanTotal) {
    result = TRANSACTION_RESULT.OVERPAID_LOAN;
    paid = account.loanTotal;
  }
  account.loanTotal -= paid;
  let remainder = paid;
  // deductGold returns what the purse could not cover; the account pays that remainder.
  if (!accountOnly) remainder = player.deductGold(paid);
  if (remainder > 0) bank.accountGold -= remainder;
  if (account.loanTotal <= 0) account.loanDueDate = 0;
  return { result, amount: paid };
}

export function borrowLoan(accounts, regionIndex, amount, { level = 1, nowMinutes = 0, online = isOnlinePage() } = {}) {
  mustValidate(accounts, regionIndex);
  const empire = online ? empireRefusal(accounts) : null;
  if (empire) return empire.result;
  if (amount < LOAN_MINIMUM) return TRANSACTION_RESULT.LOAN_REQUEST_TOO_LOW;
  if (amount > calculateMaxBankLoan(level)) return TRANSACTION_RESULT.LOAN_REQUEST_TOO_HIGH;
  const account = accounts[regionIndex];
  // The account is credited with the amount and the loan is debited with amount plus 10%, so repaying early saves
  // nothing.
  account.loanTotal += calculateBankLoanRepayment(amount);
  accounts[goldRegion(accounts, regionIndex, online)].accountGold += amount;
  account.loanDueDate = nowMinutes + LOAN_REPAY_MINUTES;
  return TRANSACTION_RESULT.NONE;
}

export function checkOverdueLoans(accounts, lastGameMinutes, gameMinutes) {
  const reminders = [];
  const overdue = [];
  for (let regionIndex = 0; regionIndex < accounts.length; regionIndex++) {
    const due = accounts[regionIndex].loanDueDate;
    if (!due) continue;
    if (due < gameMinutes) { overdue.push(regionIndex); continue; }
    const lastRemaining = Math.trunc((due - lastGameMinutes) / MINUTES_PER_MONTH);
    const remaining = Math.trunc((due - gameMinutes) / MINUTES_PER_MONTH);
    // A reminder fires when a 6, 3, or 1 month mark is crossed between ticks, not whenever fewer months remain.
    if (remaining >= lastRemaining) continue;
    if (LOAN_REMINDER_MONTHS.some((m) => lastRemaining >= m && remaining < m)) {
      reminders.push({ regionIndex, owed: accounts[regionIndex].loanTotal, months: remaining + 1 });
    }
  }
  return { reminders, overdue };
}

export function settleOverdueLoan(accounts, regionIndex, player, { online = isOnlinePage() } = {}) {
  // The account is drawn first, and only a loan that remains afterward is a default.
  const transfer = Math.min(loanedTotal(accounts, regionIndex), accountTotal(accounts, goldRegion(accounts, regionIndex, online)));
  repayLoan(accounts, regionIndex, transfer, player, { accountOnly: true, online });
  if (online && hasLoan(accounts, regionIndex)) drawEmpireAccounts(accounts, regionIndex, undefined, { online });
  if (!hasLoan(accounts, regionIndex)) return { kind: 'settled' };
  if (hasDefaulted(accounts, regionIndex)) return { kind: 'alreadyDefaulted' };
  setDefaulted(accounts, regionIndex, true);
  return { kind: 'defaulted', crime: CRIMES.LoanDefault };
}

export function bankButtonEnabled(button, { transactionType = TRANSACTION_TYPE.None, accounts = null, regionIndex = 0 } = {}) {
  if (transactionType !== TRANSACTION_TYPE.None) return false;
  if (button === 'loanRepay') return !!accounts && hasLoan(accounts, regionIndex);
  return true;
}

export function toggleTransactionInput(current, next) {
  if (current === next) return current;
  // Switching from one live transaction directly to another is refused; only a move through None is allowed.
  if (current !== TRANSACTION_TYPE.None && next !== TRANSACTION_TYPE.None) return current;
  return next;
}

export function parseTransactionAmount(text) {
  if (text == null || text === '') return null;
  const n = Number.parseInt(text, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return n;
}

export function borrowDecision(accounts, regionIndex, { online = isOnlinePage() } = {}) {
  // A defaulted region is refused first, even when it also has a loan outstanding.
  if (hasDefaulted(accounts, regionIndex)) return { kind: 'refuse', result: TRANSACTION_RESULT.ALREADY_DEFAULTED };
  if (hasLoan(accounts, regionIndex)) return { kind: 'refuse', result: TRANSACTION_RESULT.ALREADY_HAVE_LOAN };
  const empire = online ? empireRefusal(accounts) : null;
  if (empire) return { kind: 'refuse', ...empire };
  return { kind: 'input', transactionType: TRANSACTION_TYPE.Borrowing_loan };
}

export function buyHouseDecision({ ownsHouse = false, housesForSale = 0 } = {}) {
  if (ownsHouse) return { kind: 'refuse', result: TRANSACTION_RESULT.ALREADY_OWN_HOUSE };
  if (housesForSale < 1) return { kind: 'refuse', result: TRANSACTION_RESULT.NO_HOUSES_FOR_SALE };
  return { kind: 'pick' };
}
export function buyShipDecision({ ownsShip = false, isPortTown = false } = {}) {
  if (ownsShip) return { kind: 'refuse', result: TRANSACTION_RESULT.ALREADY_OWN_SHIP };
  if (!isPortTown) return { kind: 'refuse', result: TRANSACTION_RESULT.NOT_PORT_TOWN };
  return { kind: 'pick' };
}

export function sellDecision(kind, { owns = false, price = 0 } = {}) {
  if (!owns) return { kind: 'ignore' };
  return {
    kind: 'offer',
    result: kind === 'ship' ? TRANSACTION_RESULT.SELL_SHIP_OFFER : TRANSACTION_RESULT.SELL_HOUSE_OFFER,
    price,
  };
}

export const BANKING_STATUS_COLUMNS = Object.freeze([0, 60, 120, 180]);
const HEADER_REGION = 'Region', HEADER_ACCOUNT = 'Account', HEADER_LOAN = 'Loan', HEADER_DUE_DATE = 'Loan Due Date';
export const BANKING_STATUS_HEADERS = Object.freeze([HEADER_REGION, HEADER_ACCOUNT, HEADER_LOAN, HEADER_DUE_DATE]);
export const NO_ACCOUNT_TEXT = 'None';

export const shortenName = (name, maxLength) => (String(name ?? '').length <= maxLength
  ? String(name ?? '')
  : `${String(name).slice(0, maxLength - 1)}...`);

const loansLine = (cells, highlight = false) => ({
  center: false,
  highlight,
  cells: cells.map((text, i) => ({ x: BANKING_STATUS_COLUMNS[i], text: String(text ?? '') })),
});

export function bankingStatusRows(accounts, { regionName = () => '', dueText = null } = {}) {
  const headers = [localizedText('region', HEADER_REGION), localizedText('account', HEADER_ACCOUNT),
    localizedText('loan', HEADER_LOAN), localizedText('dueDate', HEADER_DUE_DATE)];
  // The header and a blank row print even when no account qualifies.
  const rows = [loansLine(headers), { text: '', center: false }];
  let found = false;
  for (let i = 0; i < (accounts?.length ?? 0); i++) {
    if (!(accountTotal(accounts, i) > 0 || hasLoan(accounts, i))) continue;
    const due = loanDueDate(accounts, i);
    rows.push(loansLine([
      shortenName(getLocalizedRegionName(i, regionName), 12),
      String(accountTotal(accounts, i)),
      String(loanedTotal(accounts, i)),
      due > 0 ? (dueText?.(due) ?? dateString(dateFromClassicMinutes(due))) : '',
    ], hasDefaulted(accounts, i)));
    found = true;
  }
  if (!found) rows.push({ text: localizedText('noAccount', NO_ACCOUNT_TEXT), center: false });
  return rows;
}
