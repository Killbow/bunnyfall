// @ts-check
// Trade law shared by the client and server-account/src/realmTrade.js; the service moves both saves in one write.
// Revisions start at REALM_TRADE_REV_BASE (net/tradeSession.js), so an older peer numbering from 0 never confirms.

import { canon } from './canon.js';
import { TRADE_ITEMS_MAX, TRADE_GOLD_MAX } from './wire.js';
import { isBagItem } from './bagLaw.js';
import { intlLocale, t } from '../ui/textManager.js';
import { activeWagonItem } from '../travel/wagonKinds.js';

export const REALM_TRADE_SID_RE = /^[A-Za-z0-9]{6,16}$/;
export const REALM_TRADE_TTL_S = 60;
// Equal to GOLD_TEMPLATE in src/items/inventory.js.
export const GOLD_PIECES_TEMPLATE = 276;
// Equal to LETTER_OF_CREDIT_TEMPLATE in src/items/inventory.js.
export const VALUE_IS_IDENTITY_TEMPLATES = Object.freeze([275]);
export const RECEIVER_MARKS = Object.freeze(['equipSlot', 'questItem', 'acquired', 'wagonEntry', 'horseBond', 'horseFed', 'appearance']);
export const TRADE_VOLATILE_FIELDS = Object.freeze(['stackCount', 'value', ...RECEIVER_MARKS]);
export const REALM_TRADE_RECORD_MAX = 4096;
// Every template row registered with `bound` (isBound in src/items/itemBound.js reads it; this Worker cannot).
export const BOUND_TEMPLATES = Object.freeze([570, 571, 572, 575, 580, 582, 633, 2000, 2001, 2100]);
export const boundRecord = (/** @type {any} */ rec) => rec?.bound === true || BOUND_TEMPLATES.includes(rec?.templateIndex);
// Equal to BOAT_PARTS_TEMPLATE and BOAT_DEED_TEMPLATE in src/systems/naval/comeSailAwayItems.js.
// Neither leaves in a trade.
export const BOAT_TEMPLATES = Object.freeze([1320, 1321]);

const plain = (/** @type {unknown} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const recordCount = (/** @type {any} */ rec) => (Number.isSafeInteger(rec?.stackCount) && rec.stackCount >= 1 ? rec.stackCount : 1);

export function realmTradeSideOf(/** @type {any} */ v) {
  if (!plain(v)) return null;
  const items = v.items ?? [];
  const gold = v.gold ?? 0;
  if (!Array.isArray(items) || items.length > TRADE_ITEMS_MAX || !items.every(plain)) return null;
  if (!Number.isSafeInteger(gold) || gold < 0 || gold > TRADE_GOLD_MAX) return null;
  return { items, gold };
}

export function realmTradePickOf(/** @type {unknown} */ pick, /** @type {number} */ n) {
  if (!Array.isArray(pick) || pick.length !== n || !pick.every((i) => Number.isSafeInteger(i) && i >= 0)) return null;
  return new Set(pick).size === n ? pick : null;
}

export function realmTradeHalfOf(/** @type {any} */ v) {
  if (!plain(v)) return null;
  const give = realmTradeSideOf(v.give), get = realmTradeSideOf(v.get);
  if (!give || !get) return null;
  if (!give.items.length && !give.gold && !get.items.length && !get.gold) return null;
  const pick = realmTradePickOf(v.pick ?? [], give.items.length);
  if (!pick) return null;
  return { give, get, pick };
}

export const halvesAgree = (/** @type {any} */ a, /** @type {any} */ b) => canon(a.give) === canon(b.get) && canon(a.get) === canon(b.give);

export function tradeableRecord(/** @type {any} */ rec) {
  if (!plain(rec)) return false;
  if (rec.equipSlot != null) return false;
  if (rec.questItem) return false;
  if ((rec.timeForItemToDisappear ?? 0) !== 0) return false;
  if (boundRecord(rec)) return false;
  if (rec.group === 'Currency' && rec.templateIndex === GOLD_PIECES_TEMPLATE) return false;
  if (BOAT_TEMPLATES.includes(rec.templateIndex)) return false;
  if (isBagItem(rec)) return false;
  return true;
}

export const loadedWagonOf = (/** @type {any} */ save) => ((Array.isArray(save?.wagonItems) ? save.wagonItems.length : 0) > 0 && Array.isArray(save?.items) ? activeWagonItem(save.items) : null);

export function recordIsOffered(/** @type {any} */ rec, /** @type {any} */ offered) {
  if (!Number.isSafeInteger(offered?.templateIndex)) return false;
  for (const k of new Set([...Object.keys(offered), ...(plain(rec) ? Object.keys(rec) : [])])) {
    if (TRADE_VOLATILE_FIELDS.includes(k)) continue;
    if (canon(offered[k]) !== canon(rec?.[k])) return false;
  }
  if (VALUE_IS_IDENTITY_TEMPLATES.includes(rec?.templateIndex) && canon(offered.value) !== canon(rec?.value)) return false;
  return true;
}

/**
 * @param {any} save
 * @param {{ items: any[], gold: number }} side
 * @param {number[]} pick
 */
export function takeTradeGoods(save, side, pick) {
  const items = Array.isArray(save?.items) ? save.items : null;
  if (!items || realmTradePickOf(pick, side.items.length) == null) return null;
  const purse = Number.isSafeInteger(save.goldPieces) ? save.goldPieces : 0;
  if (side.gold > purse) return null;
  const left = items.map((rec) => (tradeableRecord(rec) ? recordCount(rec) : 0));
  // A wagon the save drives while its store holds goods gives nothing,
  // as the client refusal in src/trade/tradePack.js does.
  const loaded = loadedWagonOf(save);
  if (loaded) left[items.indexOf(loaded)] = 0;
  const had = left.slice();
  /** @type {{ at: number, n: number }[]} */
  const picks = [];
  for (let k = 0; k < side.items.length; k++) {
    const offered = side.items[k], at = pick[k], n = recordCount(offered);
    if (!(at < items.length) || left[at] < n || !recordIsOffered(items[at], offered)) return null;
    if (JSON.stringify(items[at]).length > REALM_TRADE_RECORD_MAX) return null;
    left[at] -= n;
    picks.push({ at, n });
  }
  // Every offered record is found before anything moves.
  const moved = picks.map(({ at, n }) => {
    const rec = JSON.parse(JSON.stringify(items[at]));
    if (items[at].stackCount !== undefined || n > 1) rec.stackCount = n;
    for (const k of RECEIVER_MARKS) delete rec[k];
    return rec;
  });
  const lit = items[save.lightSourceIndex];
  save.items = items.flatMap((rec, i) => {
    if (left[i] === had[i]) return [rec];
    if (left[i] <= 0) return [];
    rec.stackCount = left[i];
    return [rec];
  });
  // lightSourceIndex indexes this list, so it follows its record, or becomes -1 once the record left whole.
  if (Number.isSafeInteger(save.lightSourceIndex)) save.lightSourceIndex = save.items.indexOf(lit);
  save.goldPieces = purse - side.gold;
  return moved;
}

export function giveTradeGoods(/** @type {any} */ save, /** @type {any[]} */ moved, /** @type {number} */ gold) {
  if (!Array.isArray(save.items)) save.items = [];
  save.items.push(...moved);
  save.goldPieces = (Number.isSafeInteger(save.goldPieces) ? save.goldPieces : 0) + gold;
}

/**
 * @param {any} saveA
 * @param {any} saveB
 * @param {any} halfA
 * @param {any} halfB
 */
export function settleRealmTrade(saveA, saveB, halfA, halfB) {
  if (!halvesAgree(halfA, halfB)) return { why: 'mismatch' };
  const a = JSON.parse(JSON.stringify(saveA)), b = JSON.parse(JSON.stringify(saveB));
  const fromA = takeTradeGoods(a, halfA.give, halfA.pick);
  const fromB = fromA && takeTradeGoods(b, halfB.give, halfB.pick);
  if (!fromA || !fromB) return { why: 'goods' };
  giveTradeGoods(a, fromB, halfB.give.gold);
  giveTradeGoods(b, fromA, halfA.give.gold);
  return { ok: true, a, b, toA: { items: fromB, gold: halfB.give.gold }, toB: { items: fromA, gold: halfA.give.gold } };
}

export const TRADE_HELD_STRIKES = ' Holds add up: a third lasts a week even once the item is gone, and every third after that lasts a month.';
const HELD_LAW = 'Trading, gathering, and crafting are frozen while this character carries an item the game could not have made.';
const HELD_LAW_NAMED = 'Trading, gathering, and crafting are frozen while this character carries a {name} the game could not have made.';
export const TRADE_HELD_NOTICES = Object.freeze({
  get law() { return t('realm.held.law', HELD_LAW + TRADE_HELD_STRIKES); },
  get budget() { return t('realm.held.budget', 'This character is under review because their wealth grew faster than normal play allows. Trading, gathering, and crafting are frozen until their play time catches up.'); },
  get staff() { return t('realm.held.staff', 'Staff have frozen trading, gathering, and crafting for this character. To ask why, send a private report with /bug or ask on the game\'s Discord.'); },
});
export const tradeHeldLawNotice = (/** @type {string} */ name) => t('realm.held.lawNamed', HELD_LAW_NAMED + TRADE_HELD_STRIKES, { name });
export const heldUntilText = (/** @type {number} */ until) => new Date(until * 1000).toLocaleString(intlLocale(), { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const tradeHeldUntilNotice = (/** @type {number} */ until, /** @type {string | null} */ name = null) => (name
  ? t('realm.held.untilPiece', 'This character has been held 3 times, most recently for carrying a {name}. Trading, gathering, and crafting are frozen until {date}, and after that until the {name} is gone.', { name, date: heldUntilText(until) })
  : t('realm.held.until', 'This character has been held 3 times. Trading, gathering, and crafting are frozen until {date}, when they reopen automatically.', { date: heldUntilText(until) }));
/** @type {(() => (string | null)) | null} */
let heldSaid = null;
export const setTradeHeldSaid = (/** @type {(() => (string | null)) | null} */ fn) => { heldSaid = typeof fn === 'function' ? fn : null; };
export const tradeHeldSaid = () => { try { const s = heldSaid?.(); return typeof s === 'string' && s ? s : null; } catch { return null; } };
export const LOCKED_SAID_MAX = 200;

export function realmTradeRefusalText(/** @type {string} */ why, /** @type {string | null} */ held = null, /** @type {string | null | undefined} */ reason = undefined, /** @type {string | null} */ said = null) {
  if (why === 'trade-held' && held === 'mine') {
    const notice = typeof said === 'string' && said ? said : typeof reason === 'string' ? /** @type {Record<string, string>} */ (TRADE_HELD_NOTICES)[reason] : undefined;
    return `${notice ?? 'The realm is reviewing your character, and its trading is frozen.'} Nothing was traded.`;
  }
  if (why === 'trade-held' && held === 'theirs') return `The realm is reviewing the other character in this trade, and its trading is frozen. Nothing changed hands.${reason === null ? ' Your own trading is open.' : ''}`;
  if (why === 'record-unjudged' && held === 'mine') return 'The realm has not read your latest save yet. Nothing changed hands. Try again in a moment.';
  if (why === 'record-unjudged' && held === 'theirs') return 'The realm has not read the other character\'s latest save yet. Nothing changed hands. Try again in a moment.';
  switch (why) {
    case 'expired': return 'The other side never reached the realm. Nothing changed hands.';
    case 'mismatch': return 'The two offers did not match. Nothing changed hands.';
    case 'goods': return 'The realm could not find the goods offered. Nothing changed hands.';
    case 'moved': return 'A character moved on before the trade was settled. Nothing changed hands.';
    case 'offline': return 'The realm could not be reached. Nothing changed hands.';
    case 'trade-held': return 'The realm is reviewing a character in this trade, and its trading is frozen. Nothing changed hands.';
    case 'piece-dupe': return 'An item in this trade is locked because a copy of it was found in the realm. Nothing changed hands.';
    case 'piece-claimed': return 'Another character also has an item in this trade, and the realm is still deciding whose it is. Nothing changed hands.';
    case 'piece-legacy': return 'An item in this trade came from a classic save, and the realm does not trade those. Nothing changed hands.';
    case 'record-unjudged': return 'The realm has not read a character\'s latest save yet. Nothing changed hands. Try again in a moment.';
    default: return 'The realm refused the trade. Nothing changed hands.';
  }
}
