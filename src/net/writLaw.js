// @ts-check
import { material } from './nodeLaw.js';
import { STORES_MAX, looseOnly } from './professionLaw.js';
import { MARKS_MAX } from './marksLaw.js';
import { marketCatalogue, pieceListable, priceOk, UNYIELDED } from './marketLaw.js';
import { recipeById, takesQuality, MASTERWORK } from './recipeLaw.js';
import { RAID_KEY_RE } from './raidLaw.js';

const DAY_S = 86_400;

export const WRIT_S = 7 * DAY_S;
export const GUILD_WRITS_MAX = 20;
export const WRIT_UNITS_MAX = STORES_MAX;
export const WRIT_PAY_PCT = 150;
export const WRIT_BUDGET_MAX = MARKS_MAX;
export const WRIT_POSTS_MAX = 20;
export const WRIT_OPS_MAX = 120;
export const WRIT_WINDOW_S = 3600;
export const GUILD_STORES_OPS_MAX = 1000;
export const WRIT_SETTLE_MAX = 20;
export const WRIT_SHOWN = 50;
export const WRIT_RECENT_S = 7 * DAY_S;
export const WRIT_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;
export const WRIT_ID_RE = /^[A-Za-z0-9_-]{4,40}$/;

export const writMaterialOk = (key) => typeof key === 'string' && marketCatalogue().some((m) => m.key === key);
export const writUnitsOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= WRIT_UNITS_MAX;
export const writPayMax = (key) => {
  const m = material(key);
  return m ? Math.floor((m.value * WRIT_PAY_PCT) / 100) : 0;
};
export const writPayOk = (key, pay) => Number.isSafeInteger(pay) && pay >= 1 && pay <= writPayMax(key);
export const writBudgetOk = (n) => Number.isSafeInteger(n) && n >= 0 && n <= WRIT_BUDGET_MAX;

export const SEAT_WEEK_S = 7 * DAY_S;
// Equals SEAT_WEEK0_MS in townSeatLaw.js, in seconds.
export const SEAT_WEEK_ZERO_S = Date.UTC(2026, 8, 20, 18, 0, 0) / 1000;
export const seatWeek = (nowS) => Math.floor((nowS - SEAT_WEEK_ZERO_S) / SEAT_WEEK_S);
export const seatWeekStart = (week) => SEAT_WEEK_ZERO_S + week * SEAT_WEEK_S;

export const GUILD_STORES_MAX = 50_000;
export const guildMoveOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= STORES_MAX;
export const GUILD_STORE_MOVES_SHOWN = 20;

export const COMMISSIONS_MAX = 5;
export const COMMISSIONS_FOR_MAX = 20;
export const commissionPayOk = (n) => priceOk(n);
export const commissionUnyielded = (recipeId) => !!recipeById(recipeId)?.inputs.some((i) => UNYIELDED.includes(i.key) || looseOnly(i.key));
export const commissionable = (recipeId) => pieceListable(recipeId) && !commissionUnyielded(recipeId);
export const commissionTakesQuality = (recipeId) => {
  const r = recipeById(recipeId);
  return !!r && takesQuality(r);
};
export const commissionQualityOk = (recipeId, q) => (commissionTakesQuality(recipeId)
  ? Number.isInteger(q) && q >= 0 && q <= MASTERWORK
  : q === null);
export const commissionFilledBy = (c, piece) => !!piece && piece.recipe === c.recipe
  && (c.quality == null || (Number.isInteger(piece.quality) && piece.quality >= c.quality));

export const WRIT_POWERS = Object.freeze({
  postWrit: Object.freeze([0, 1]),
  writBudget: Object.freeze([0]),
  storesWithdraw: Object.freeze([0, 1]),
});
export const writMay = (rank, power) => (Object.hasOwn(WRIT_POWERS, power) ? WRIT_POWERS[power] : []).includes(rank);
export const guildTakeMay = (rank, units, ownDeposit) => writMay(rank, 'storesWithdraw')
  || (Number.isSafeInteger(rank) && Number.isSafeInteger(ownDeposit) && units <= ownDeposit);
export const writDeliverMay = (rank) => rank == null || !writMay(rank, 'storesWithdraw');

export const CONTRACT_KINDS = Object.freeze(['raid']);
export const CONTRACT_S = WRIT_S;
export const GUILD_CONTRACTS_MAX = 5;
export const CONTRACT_PAY_MAX = 50;
export const CONTRACT_DEEDS_MAX = 500;
export const CONTRACTS_PAID_MAX = 3;
export const contractKindOk = (k) => typeof k === 'string' && CONTRACT_KINDS.includes(k);
export const contractPayOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= CONTRACT_PAY_MAX;
export const contractDeedsOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= CONTRACT_DEEDS_MAX;
export const contractRegionOfRaid = (key) => {
  if (typeof key !== 'string' || !RAID_KEY_RE.test(key)) return null;
  return Number(key.slice(0, key.indexOf(':')));
};
export const contractPaidMay = (rank) => rank == null || !writMay(rank, 'postWrit');
