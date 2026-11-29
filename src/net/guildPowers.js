// @ts-check
import { GUILD_POWERS, GUILD_RANK_MASTER, GUILD_RANK_OFFICER, GUILD_RANK_MEMBER, GUILD_RANK_RECRUIT, GUILD_RANK_NAMES } from './guildLaw.js';
import { HALL_POWERS } from './hallLaw.js';
import { WRIT_POWERS, writDeliverMay, contractPaidMay } from './writLaw.js';
import { SEAT_POWERS, SEAT_LEVER_RANKS } from './townSeatLaw.js';
import { VAULT_RANK_DEFAULTS } from './guildVaultLaw.js';

const TABLES = Object.freeze({ guild: GUILD_POWERS, hall: HALL_POWERS, writ: WRIT_POWERS, seat: SEAT_POWERS });
// The farm rule and the any and master rows restate rank checks in server-account (farms.js, farmGardens.js,
// guildBoard.js, seatBattles.js); update a row when its check changes.
const RULES = Object.freeze({ deliver: writDeliverMay, paid: contractPaidMay, farm: (/** @type {number} */ r) => r <= GUILD_RANK_OFFICER });
const RANKS = Object.freeze([GUILD_RANK_MASTER, GUILD_RANK_OFFICER, GUILD_RANK_MEMBER, GUILD_RANK_RECRUIT]);

/** @type {readonly Readonly<{ table?: string, power?: string, any?: boolean, master?: boolean, rule?: string, vault?: boolean, words?: string }>[]} */
export const GUILD_RANK_ACTS = Object.freeze([
  Object.freeze({ table: 'guild', power: 'deposit', words: 'put gold and Imperial Argents into the treasuries' }),
  Object.freeze({ vault: true }),
  Object.freeze({ any: true, words: 'pin notes on the guild\'s board' }),
  Object.freeze({ any: true, words: 'put materials into the guild Stores, and take their own back out' }),
  Object.freeze({ rule: 'deliver', words: 'fill the guild\'s own writs for their pay' }),
  Object.freeze({ rule: 'paid', words: 'be paid by the guild\'s own contracts' }),
  Object.freeze({ table: 'guild', power: 'invite', words: 'invite new members, and pin the guild\'s call for them on a town\'s Notice Board' }),
  Object.freeze({ table: 'guild', power: 'promote', words: 'promote and demote the ranks below their own' }),
  Object.freeze({ table: 'guild', power: 'remove', words: 'remove a member of a lower rank' }),
  Object.freeze({ rule: 'farm', words: 'buy Company farms, choose their crops, and let them go' }),
  Object.freeze({ rule: 'farm', words: 'buy a farm\'s animals, order its workshops and improvements, and burn seeds off its shelf' }),
  Object.freeze({ table: 'hall', power: 'hallEntry', words: 'choose who may enter the hall' }),
  Object.freeze({ table: 'hall', power: 'decorate', words: 'decorate the hall, its yard and its outside' }),
  Object.freeze({ table: 'hall', power: 'notes', words: 'take down anyone\'s note on the guild\'s board' }),
  Object.freeze({ table: 'writ', power: 'postWrit', words: 'post guild writs and contracts (Officers within the weekly budget the guildmaster sets) and withdraw the ones they posted' }),
  Object.freeze({ table: 'writ', power: 'storesWithdraw', words: 'take any materials out of the guild Stores' }),
  Object.freeze({ table: 'seat', power: 'pledge', words: 'pledge the guild to a seat in the Muster' }),
  Object.freeze({ table: 'levers', power: 'levers', words: 'run a held seat: its Tithe, Edict, battle window, Works, fealty and Pacts' }),
  Object.freeze({ table: 'guild', power: 'withdraw', words: 'take gold and Imperial Argents out of the treasuries' }),
  Object.freeze({ table: 'writ', power: 'writBudget', words: 'set the Officers\' weekly Imperial Argents budget for guild writs and contracts' }),
  Object.freeze({ master: true, words: 'withdraw any guild writ or contract' }),
  Object.freeze({ table: 'seat', power: 'tribute', words: 'pay Tribute at the seat the guild pledged' }),
  Object.freeze({ master: true, words: 'hire Sellswords for the guild\'s battles' }),
  Object.freeze({ master: true, words: 'give a held Charter up' }),
  Object.freeze({ table: 'hall', power: 'hall', words: 'buy and sell the hall' }),
  Object.freeze({ table: 'hall', power: 'heraldry', words: 'choose the guild\'s arms' }),
  Object.freeze({ table: 'guild', power: 'vaultGrant', words: 'grant or take back each member\'s use of the vault' }),
  Object.freeze({ table: 'guild', power: 'renameRanks', words: 'rename the ranks' }),
  Object.freeze({ table: 'guild', power: 'rename', words: 'give the guild a new name, for a price' }),
  Object.freeze({ table: 'guild', power: 'handOver', words: 'hand the guild on' }),
  Object.freeze({ table: 'guild', power: 'disband', words: 'disband it' }),
]);

export function guildActRanks(/** @type {any} */ row) {
  if (row?.any) return [...RANKS];
  if (row?.master) return [GUILD_RANK_MASTER];
  if (row?.vault) return RANKS.filter((r) => guildVaultActsOf(r).length > 0);
  if (typeof row?.rule === 'string') { const may = /** @type {any} */ (RULES)[row.rule]; return typeof may === 'function' ? RANKS.filter((r) => may(r)) : []; }
  if (row?.table === 'levers') return [...SEAT_LEVER_RANKS];
  const table = /** @type {Record<string, readonly number[]>} */ (/** @type {any} */ (TABLES)[row?.table] ?? {});
  return Object.hasOwn(table, row?.power) ? [...table[row.power]] : [];
}

const vaultDefaultOf = (/** @type {number} */ rank) => /** @type {Record<number, { level: string, limit: number }>} */ (VAULT_RANK_DEFAULTS)[rank] ?? null;
const takeWords = (/** @type {number} */ limit) => (limit > 0 ? `${limit} a day` : 'any number');
/** @typedef {{ key: string, words: string, limit?: number }} Act */
export function guildVaultActsOf(/** @type {number} */ rank) {
  const d = vaultDefaultOf(rank);
  /** @type {Act[]} */
  const out = [];
  if (d?.level === 'deposit' || d?.level === 'withdraw') out.push({ key: 'vault-in', words: 'put pieces into the vault' });
  if (d?.level === 'withdraw') out.push({ key: 'vault-out', words: `take pieces out of the vault, ${takeWords(d.limit)}`, limit: d.limit });
  return out;
}

function actsOf(/** @type {number} */ rank) {
  /** @type {Act[]} */
  const out = [];
  GUILD_RANK_ACTS.forEach((row, i) => {
    if (row.vault) { out.push(...guildVaultActsOf(rank)); return; }
    if (guildActRanks(row).includes(rank)) out.push({ key: `act-${i}`, words: /** @type {string} */ (row.words) });
  });
  return out;
}
export const guildRankActsOf = (/** @type {number} */ rank) => actsOf(rank).map((a) => a.words);

export function guildRankActsText(/** @type {number} */ rank) {
  const acts = guildRankActsOf(rank);
  if (!acts.length) return 'Nothing yet.';
  const said = acts.join('; ');
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}.`;
}

const covers = (/** @type {Act} */ a, /** @type {Act} */ b) => a.key === b.key
  && (a.key !== 'vault-out' || a.limit === 0 || (b.limit !== 0 && Number(a.limit) >= Number(b.limit)));
const theRank = (/** @type {string} */ name) => (/^the\s/i.test(name) ? name : `the ${name}`);
const EXCEPT_MAX = 2;
/**
 * @param {(rank: number) => Act[]} acts
 * @param {readonly string[]} [names]
 */
export function rankLinesOf(acts, names = GUILD_RANK_NAMES) {
  const nameOf = (/** @type {number} */ r) => String(names?.[r] ?? GUILD_RANK_NAMES[r]);
  return RANKS.map((rank, i) => {
    const all = acts(rank).map((a) => a.words);
    let text = all.length ? `${all.join('; ').charAt(0).toUpperCase()}${all.join('; ').slice(1)}.` : 'Nothing yet.';
    const below = i + 1 < RANKS.length ? RANKS[i + 1] : null;
    if (below !== null) {
      const mine = acts(rank), theirs = acts(below);
      const more = mine.filter((a) => !theirs.some((t) => t.key === a.key && t.words === a.words)).map((a) => a.words);
      const less = theirs.filter((t) => !mine.some((a) => covers(a, t))).map((t) => t.words);
      const them = theRank(nameOf(below));
      if (!less.length) text = more.length ? `Everything ${them} may, and: ${more.join('; ')}.` : `The same as ${them}.`;
      else if (less.length <= EXCEPT_MAX && more.length) text = `Everything ${them} may except ${less.join(' or ')}, and: ${more.join('; ')}.`;
    }
    return { rank, name: nameOf(rank), text };
  });
}
/** @param {readonly string[]} [names] */
export const guildRankLines = (names = GUILD_RANK_NAMES) => rankLinesOf(actsOf, names);

export const GUILD_RANK_ACTS_NOTE = 'The guildmaster can grant or remove each member\'s vault access on this page.';
