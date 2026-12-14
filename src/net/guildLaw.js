// @ts-check
export const GUILD_FOUND_GOLD = 10_000;
export const GUILD_FOUND_RENOWN = 5;
export const GUILD_MEMBERS_MAX = 10;
export const GUILD_NAME_MIN = 3;
export const GUILD_NAME_MAX = 32;
export const GUILD_TAG_RE = /^[A-Z0-9]{2,4}$/;
export const GUILD_RANK_MASTER = 0;
export const GUILD_RANK_OFFICER = 1;
export const GUILD_RANK_MEMBER = 2;
export const GUILD_RANK_RECRUIT = 3;
export const GUILD_RANK_NAMES = Object.freeze(['Captain', 'Officer', 'Member', 'Recruit']);
export const GUILD_RANK_NAME_MAX = 20;
export const GUILD_POWERS = Object.freeze({
  invite: Object.freeze([0, 1]),
  remove: Object.freeze([0, 1]),
  promote: Object.freeze([0, 1]),
  deposit: Object.freeze([0, 1, 2, 3]),
  withdraw: Object.freeze([0]),
  renameRanks: Object.freeze([0]),
  handOver: Object.freeze([0]),
  disband: Object.freeze([0]),
  rename: Object.freeze([0]),
  vaultGrant: Object.freeze([0]),
});
export const GUILD_MOVE_MAX = 1_000_000;
export const GUILD_TREASURY_MAX = 1_000_000_000;
export const GUILD_LEDGER_SHOWN = 50;
export const GUILD_OPS_MAX = 300;
export const GUILD_OPS_WINDOW_S = 3600;
export const GUILD_INVITE_TTL_S = 7 * 24 * 3600;

export const GUILD_ID_RE = /^g[0-9a-z]{10}$/;
export const GUILD_MEMBER_RE = /^m[0-9]{1,15}$/;

const RANKS = [GUILD_RANK_MASTER, GUILD_RANK_OFFICER, GUILD_RANK_MEMBER, GUILD_RANK_RECRUIT];
export const guildRankOk = (r) => RANKS.includes(r);

export const guildMay = (rank, power) => (GUILD_POWERS[power] ?? []).includes(rank);

export const guildOutranks = (actor, target) => guildRankOk(actor) && guildRankOk(target) && actor < target;

export function guildMayMove(actor, from, to) {
  if (!guildMay(actor, 'promote') || !guildRankOk(from) || !guildRankOk(to) || from === to) return false;
  return guildOutranks(actor, from) && guildOutranks(actor, to);
}

export function guildNameOf(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/\s+/g, ' ').trim();
  if (s.length < GUILD_NAME_MIN || s.length > GUILD_NAME_MAX) return null;
  return /^[A-Za-z0-9][A-Za-z0-9 '\-]*[A-Za-z0-9]$/.test(s) ? s : null;
}
export const guildNameKey = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function guildTagOf(raw) {
  if (typeof raw !== 'string') return null;
  const t = raw.trim().toUpperCase();
  return GUILD_TAG_RE.test(t) ? t : null;
}

export const guildTagText = (tag) => (typeof tag === 'string' && GUILD_TAG_RE.test(tag) ? `<${tag}>` : null);

export function guildRankNamesOf(raw) {
  if (!Array.isArray(raw) || raw.length !== RANKS.length) return null;
  const out = raw.map((n) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim() : ''));
  const ok = out.every((n) => n.length >= 1 && n.length <= GUILD_RANK_NAME_MAX && /^[A-Za-z0-9 '\-]+$/.test(n));
  return ok && new Set(out.map((n) => n.toLowerCase())).size === out.length ? out : null;
}

export const GUILD_RENAME_GOLD = 25_000;
export const GUILD_RENAME_COOLDOWN_S = 14 * 24 * 3600;
export const guildRenameAt = (renamedAt) => (Number.isSafeInteger(renamedAt) && renamedAt > 0 ? renamedAt + GUILD_RENAME_COOLDOWN_S : null);
export const guildRenameOpen = (renamedAt, nowS) => { const at = guildRenameAt(renamedAt); return at === null || nowS >= at; };

export const guildGoldOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= GUILD_MOVE_MAX;
