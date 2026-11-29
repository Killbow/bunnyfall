// @ts-check
import { GUILD_RANK_MASTER, GUILD_RANK_OFFICER, GUILD_RANK_MEMBER, GUILD_RANK_RECRUIT, guildRankOk } from './guildLaw.js';

export const GUILD_VAULT_SLOTS = 50;
export const GUILD_VAULT_HALL_SLOTS = 50;
export const guildVaultSlots = (hasHall) => GUILD_VAULT_SLOTS + (hasHall ? GUILD_VAULT_HALL_SLOTS : 0);
export const GUILD_VAULT_LOG_SHOWN = 40;

export const VAULT_LEVELS = Object.freeze(['none', 'deposit', 'withdraw']);
export const vaultLevelOk = (l) => VAULT_LEVELS.includes(l);
export const VAULT_LIMIT_MAX = 100;
export const vaultLimitOk = (n) => Number.isSafeInteger(n) && n >= 0 && n <= VAULT_LIMIT_MAX;
export const VAULT_LIMIT_CHOICES = Object.freeze([1, 3, 5, 10, 25, 0]);

export const VAULT_RANK_DEFAULTS = Object.freeze({
  [GUILD_RANK_MASTER]: Object.freeze({ level: 'withdraw', limit: 0 }),
  [GUILD_RANK_OFFICER]: Object.freeze({ level: 'withdraw', limit: 10 }),
  [GUILD_RANK_MEMBER]: Object.freeze({ level: 'deposit', limit: 0 }),
  [GUILD_RANK_RECRUIT]: Object.freeze({ level: 'deposit', limit: 0 }),
});

/**
 * @param {number} rank
 * @param {{ level?: string|null, limit?: number|null }|null} [grant]
 */
export function vaultStanding(rank, grant = null) {
  const def = VAULT_RANK_DEFAULTS[guildRankOk(rank) ? rank : GUILD_RANK_RECRUIT];
  if (rank === GUILD_RANK_MASTER || !grant || !vaultLevelOk(grant.level)) return { level: def.level, limit: def.limit, granted: false };
  return { level: grant.level, limit: grant.level === 'withdraw' && vaultLimitOk(grant.limit) ? grant.limit : 0, granted: true };
}
export const vaultMayPut = (s) => s?.level === 'deposit' || s?.level === 'withdraw';
export const vaultMayTake = (s, takenToday = 0) => s?.level === 'withdraw' && (s.limit === 0 || (takenToday | 0) < s.limit);

export const VAULT_GRANT_LIMIT = VAULT_RANK_DEFAULTS[GUILD_RANK_OFFICER].limit;
export function vaultGrantOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { level = null, limit: asked = null } = /** @type {any} */ (raw);
  if (level === null) return { level: null, limit: 0 };
  const limit = asked == null ? (level === 'withdraw' ? VAULT_GRANT_LIMIT : 0) : asked;
  if (!vaultLevelOk(level) || !vaultLimitOk(limit)) return null;
  return { level, limit: level === 'withdraw' ? limit : 0 };
}

export function vaultStandingText(s) {
  if (s?.level === 'withdraw') return s.limit > 0 ? `Takes out, ${s.limit} a day` : 'Takes out, any number';
  if (s?.level === 'deposit') return 'Puts in';
  return 'No access';
}
