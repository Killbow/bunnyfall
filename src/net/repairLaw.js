// @ts-check
// The account service (server-account/src/review.js) and tools/realmReview.mjs both read this law.
import { FACTION_FLAGS } from '../formats/factionFile.js';
import { POST_BATCH_RE } from './postLaw.js';
import { creditSave, REALM_EMPIRE_ACCOUNT } from './realmGoldLaw.js';
import { GOLD_INT_MAX } from '../items/itemLaw.js';
import { INVITE_SENT, THIEVES_GUILD_TALLY_TARGET, DARK_BROTHERHOOD_TALLY_TARGET, THIEVES_GUILD_INITIATION_QUEST, DARK_BROTHERHOOD_INITIATION_QUEST, THIEVES_GUILD_FACTION_ID, DARK_BROTHERHOOD_FACTION_ID } from '../guilds/crimeGuilds.js';

/** @type {readonly number[]} */
export const REPAIR_FLAGS = Object.freeze(Object.values(FACTION_FLAGS));
export const REPAIR_GOLD_MAX = 1_000_000;
export const REPAIR_FACTION_MAX = 0xffff;
export const REPAIR_TICKET_RE = POST_BATCH_RE;

/**
 * @param {any} v
 * @returns {{ ticket: string, faction: number, flag: number, gold: number } | null}
 */
export function repairOf(v) {
  if (!v || typeof v !== 'object') return null;
  const { ticket, faction, flag, gold } = v;
  if (typeof ticket !== 'string' || !REPAIR_TICKET_RE.test(ticket)) return null;
  if (!Number.isSafeInteger(faction) || faction < 1 || faction > REPAIR_FACTION_MAX) return null;
  if (!REPAIR_FLAGS.includes(flag)) return null;
  if (!Number.isSafeInteger(gold) || gold < 0 || gold > REPAIR_GOLD_MAX) return null;
  return { ticket, faction, flag, gold };
}

/**
 * @param {any} save
 * @param {{ faction: number, flag: number, gold: number }} repair
 * @returns {{ was: number } | 'repair-no-faction' | 'repair-not-set'}
 */
export function applyRepair(save, { faction, flag, gold }) {
  const store = save?.factionRep;
  const at = Array.isArray(store?.ids) && Array.isArray(store?.flags) ? store.ids.indexOf(faction) : -1;
  if (at < 0 || !Number.isSafeInteger(store.flags[at])) return 'repair-no-faction';
  const was = store.flags[at];
  if ((was & flag) === 0) return 'repair-not-set';
  store.flags[at] = was & ~flag;
  // Gold goes back as a letter of credit, never coin: a large purse of coin is too heavy to carry.
  if (gold > 0) creditSave(save, gold, { letter: true });
  return { was };
}

/**
 * @param {any} v
 * @returns {{ ticket: string, was: number, gold: number } | null}
 */
export function purseMendOf(v) {
  if (!v || typeof v !== 'object') return null;
  const { ticket, was, gold } = v;
  if (typeof ticket !== 'string' || !REPAIR_TICKET_RE.test(ticket)) return null;
  if (!Number.isSafeInteger(was) || was >= 0) return null;
  if (!Number.isSafeInteger(gold) || gold < 0 || gold > GOLD_INT_MAX) return null;
  return { ticket, was, gold };
}

/**
 * @param {any} save
 * @param {{ was: number, gold: number }} mend
 * @returns {{ was: number } | 'mend-not-negative' | 'mend-moved'}
 */
export function applyPurseMend(save, { was, gold }) {
  const purse = save?.goldPieces;
  if (!Number.isSafeInteger(purse) || purse >= 0) return 'mend-not-negative';
  if (purse !== was) return 'mend-moved';
  save.goldPieces = 0;
  // A purse mends to zero plus one letter of credit for what it is owed, for the same weight reason.
  if (gold > 0) creditSave(save, gold, { letter: true });
  return { was: purse };
}

/**
 * @param {any} save
 */
export const bankTotalOf = (save) => Math.min(Number.MAX_SAFE_INTEGER, Math.max(-Number.MAX_SAFE_INTEGER, (Array.isArray(save?.bankAccounts) ? save.bankAccounts : [])
  .reduce((/** @type {number} */ s, /** @type {any} */ a) => s + (typeof a?.accountGold === 'number' && Number.isFinite(a.accountGold) ? a.accountGold : 0), 0)));

/**
 * @param {any} v
 * @returns {{ ticket: string, was: number, gold: number } | null}
 */
export function bankSetOf(v) {
  if (!v || typeof v !== 'object') return null;
  const { ticket, was, gold } = v;
  if (typeof ticket !== 'string' || !REPAIR_TICKET_RE.test(ticket)) return null;
  if (typeof was !== 'number' || !Number.isFinite(was)) return null;
  if (!(Number.isSafeInteger(gold) && gold >= 0 && gold <= GOLD_INT_MAX)) return null;
  return { ticket, was, gold };
}

/**
 * @param {any} save
 * @param {{ was: number, gold: number }} set
 * @returns {{ was: number } | 'bank-none' | 'bank-moved'}
 */
export function applyBankSet(save, { was, gold }) {
  const accounts = Array.isArray(save?.bankAccounts) ? save.bankAccounts : null;
  const empire = accounts?.[REALM_EMPIRE_ACCOUNT];
  if (!empire || typeof empire !== 'object') return 'bank-none';
  // The record's bank must still equal `was`; the Empire account then takes `gold` and every other account zeroes.
  const total = bankTotalOf(save);
  if (total !== was) return 'bank-moved';
  accounts.forEach((/** @type {any} */ a, /** @type {number} */ i) => {
    if (i !== REALM_EMPIRE_ACCOUNT && a && typeof a === 'object' && a.accountGold != null && a.accountGold !== 0) a.accountGold = 0;
  });
  empire.accountGold = gold;
  return { was: total };
}

export const GUILD_LETTERS = Object.freeze({
  db: Object.freeze({ tally: 'darkBrotherhoodRequirementTally', clock: 'timeForDarkBrotherhoodLetter', target: DARK_BROTHERHOOD_TALLY_TARGET, quest: DARK_BROTHERHOOD_INITIATION_QUEST, faction: DARK_BROTHERHOOD_FACTION_ID, guild: 'DarkBrotherhood' }),
  tg: Object.freeze({ tally: 'thievesGuildRequirementTally', clock: 'timeForThievesGuildLetter', target: THIEVES_GUILD_TALLY_TARGET, quest: THIEVES_GUILD_INITIATION_QUEST, faction: THIEVES_GUILD_FACTION_ID, guild: 'ThievesGuild' }),
});
export const GUILD_LETTER_OPS = Object.freeze({ send: 1, cancel: 2 });

/**
 * @param {any} v
 * @returns {{ ticket: string, guild: 'db' | 'tg', op: 'send' | 'cancel' } | null}
 */
export function guildLetterOf(v) {
  if (!v || typeof v !== 'object') return null;
  const { ticket, guild, op } = v;
  if (typeof ticket !== 'string' || !REPAIR_TICKET_RE.test(ticket)) return null;
  if (typeof guild !== 'string' || !Object.hasOwn(GUILD_LETTERS, guild)) return null;
  if (typeof op !== 'string' || !Object.hasOwn(GUILD_LETTER_OPS, op)) return null;
  return { ticket, guild: /** @type {'db' | 'tg'} */ (guild), op: /** @type {'send' | 'cancel'} */ (op) };
}

const memberOf = (/** @type {any} */ save, /** @type {string} */ guild) => {
  const store = save?.guildMemberships;
  if (!store || typeof store !== 'object') return false;
  // A save from before the mortal and vampire books holds its memberships directly in the store.
  const books = Object.hasOwn(store, 'mortal') || Object.hasOwn(store, 'vampire') ? [store.mortal, store.vampire] : [store];
  return books.some((b) => b && typeof b === 'object' && Object.values(b).some((m) => m && typeof m === 'object' && m.guild === guild));
};
const questHeld = (/** @type {any} */ save, /** @type {string} */ name) => {
  const m = save?.quest?.machine;
  return [m?.quests, m?.toInvoke].some((list) => Array.isArray(list) && list.some((q) => String(q?.questName ?? '').toUpperCase() === name));
};

/**
 * @param {any} save
 * @param {{ guild: 'db' | 'tg', op: 'send' | 'cancel' }} fix
 * @returns {{ was: number } | 'letter-member' | 'letter-quest' | 'letter-pending' | 'letter-none'}
 */
export function applyGuildLetter(save, { guild, op }) {
  const g = GUILD_LETTERS[guild];
  const was = Number.isSafeInteger(save?.[g.tally]) ? save[g.tally] : 0;
  const pending = Number.isSafeInteger(save?.[g.clock]) && save[g.clock] > 0;
  if (op === 'send') {
    if (memberOf(save, g.guild)) return 'letter-member';
    if (questHeld(save, g.quest)) return 'letter-quest';
    if (pending) return 'letter-pending';
    save[g.tally] = g.target;
    save[g.clock] = 1;
    return { was };
  }
  if (was === INVITE_SENT && !pending) return 'letter-none';
  save[g.tally] = INVITE_SENT;
  save[g.clock] = 0;
  return { was };
}

/**
 * @param {unknown} raw
 */
export function repairFlagOf(raw) {
  const s = String(raw ?? '').trim();
  if (Object.hasOwn(FACTION_FLAGS, s)) return FACTION_FLAGS[/** @type {keyof typeof FACTION_FLAGS} */ (s)];
  const n = /^0x[0-9a-f]+$/i.test(s) ? parseInt(s, 16) : /^[0-9]+$/.test(s) ? Number(s) : NaN;
  return REPAIR_FLAGS.includes(n) ? n : null;
}
