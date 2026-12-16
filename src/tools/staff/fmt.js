// Formatting for the staff panel: times, gold, counts, field names and staff acts in plain words. No DOM here, so
// tools/staffPanelFormat.test.mjs can test it in node.

const DAY_S = 86400;

/** @param {unknown} s epoch seconds */
export const isStamp = (s) => typeof s === 'number' && s > 1e9 && s < 1e11;

/** @param {unknown} s epoch seconds @returns {string} */
export function when(s) {
  if (!isStamp(s)) return '-';
  return new Date(/** @type {number} */ (s) * 1000).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** @param {unknown} s epoch seconds @param {number} [nowMs] @returns {string} */
export function ago(s, nowMs = Date.now()) {
  if (!isStamp(s)) return '-';
  const d = nowMs / 1000 - /** @type {number} */ (s);
  const a = Math.abs(d);
  const span = a < 45 ? '' : a < 5400 ? `${Math.max(1, Math.round(a / 60))} min` : a < 129600 ? `${Math.round(a / 3600)} h` : a < 45 * DAY_S ? `${Math.round(a / DAY_S)} days`
    : a < 545 * DAY_S ? `${Math.round(a / (30 * DAY_S))} months` : `${Math.round(a / (365 * DAY_S))} years`;
  if (!span) return 'just now';
  return d >= 0 ? `${span} ago` : `in ${span}`;
}

/** @param {unknown} sec a length of time in seconds @returns {string} */
export function span(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return '-';
  if (n < 60) return `${Math.round(n)} s`;
  if (n < 3600) return `${Math.round(n / 60)} min`;
  if (n < 2 * DAY_S) { const hh = Math.floor(n / 3600), mm = Math.round((n % 3600) / 60); return mm ? `${hh} h ${mm} min` : `${hh} h`; }
  return `${Math.round(n / DAY_S)} days`;
}

/** @param {unknown} n @returns {string} */
export const num = (n) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : n == null || n === '' ? '-' : String(n));
/** @param {unknown} n @returns {string} */
export const gold = (n) => (typeof n === 'number' && Number.isFinite(n) ? `${n.toLocaleString('en-US')} g` : '-');
/** @param {number} n @param {string} one @param {string} [many] */
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

/** A UTC day number (days since 1970) as a date. @param {unknown} d */
export const dayDate = (d) => (typeof d === 'number' && d > 10000 && d < 40000 ? new Date(d * DAY_S * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }) : String(d ?? '-'));
/** An hour number (hours since 1970) as a time. @param {unknown} hr */
export const hourDate = (hr) => (typeof hr === 'number' && hr > 100000 ? when(hr * 3600) : String(hr ?? '-'));

const WORD_FIX = { id: 'ID', sql: 'SQL', rps: 'requests a second', db: 'database', xp: 'XP', uid: 'item ID', nyx: 'Dusk Tokens', sid: 'trade ID', seq: 'save number' };
/** A server field name in plain words: `bannedUntil` -> "Banned until". @param {string} k */
export function pretty(k) {
  const words = String(k).replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().toLowerCase().split(/\s+/)
    .map((w) => /** @type {Record<string, string>} */ (WORD_FIX)[w] ?? w);
  const s = words.join(' ');
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Field names whose numbers are times, gold, day numbers or hour numbers. */
export const TIME_KEY = /(^at$|At$|^until$|Until$|^since$|^last$|^lastUsed$|^cursor$|_at$|^when$|^expires)/;
export const GOLD_KEY = /^(gold|worth|wealth|price|total|amount|escrow|purse|banks?|pay|high|opening|courier|allowance|gain|loss|goldIn|goldOut|marketPurse|value)$/i;
export const DAY_KEY = /^(day|from|to)$/;
export const ID_KEYS = Object.freeze(['sub', 'target', 'player', 'actor', 'account', 'other', 'seller', 'buyer', 'poster', 'filler', 'author', 'by', 'pid', 'a_player', 'b_player']);
export const NOISE_KEYS = Object.freeze(['next', 'cursor', 'keyId', 'li', 'i', 'judgedSeq', 'seq', 'sort', 'key', 't']);

/** Every staff act the audit log records, in words. A missing one reads as its code made plain. */
export const ACT_WORDS = Object.freeze({
  login: 'signed in', logout: 'signed out', storyteller: 'lent the storyteller tools', 'moment-clear': 'cleared a shared moment', refused: 'was refused', 'chars-read': 'opened the character list', 'player-read': 'looked at a player',
  'players-search': 'searched players', 'devices-read': 'looked at devices', 'signout-all': 'signed a player out everywhere', rename: 'renamed',
  'content-unpublish': 'unpublished reported content', 'content-restore': 'restored reported content', 'content-dismiss': 'dismissed content reports',
  mute: 'muted', ban: 'banned', unban: 'unbanned', dismiss: 'dismissed a report', claim: 'took a report', release: 'let go of a report',
  freeze: 'froze', unfreeze: 'unfroze', 'freeze-push': 'pushed a freeze to the game', 'freezes-read': 'looked at frozen players',
  'note-add': 'added a note', 'notes-read': 'read notes', 'watch-add': 'started watching', 'watch-remove': 'stopped watching', 'watch-read': 'read the watch list',
  notice: 'posted a notice', 'notice-remove': 'took a notice down', greed: 'gave gold or Dusk Tokens', 'seals-grant': 'gave Psijic Seals',
  'seals-grant-all': 'gave everyone Psijic Seals', 'item-give': 'gave an item', 'item-take': 'took an item', 'purge-dupes': 'destroyed copied items',
  rollback: 'rolled a character back', 'fix-bank': 'set bank gold', 'fix-repair': 'repaired', 'fix-mend': 'mended', 'fix-letter': 'fixed a letter of credit',
  'trade-hold': 'put a trade hold', 'trade-unhold': 'lifted a trade hold', message: 'sent an on-screen message', 'chat-open': 'opened a chat',
  'chat-line': 'wrote in a chat', 'chat-close': 'closed a chat', 'chat-read': 'read a chat', 'chats-read': 'read the chats',
  event: 'ran an event', 'event-start': 'started an event', 'event-end': 'ended an event', 'event-boss': 'called an event boss', 'event-clear': 'cleared an event',
  invite: 'invited to staff', cut: 'cut from staff', 'cut-relay': 'pushed a staff cut to the game', 'mod-add': 'made a moderator', 'mod-remove': 'removed a moderator',
  'key-forget': 'forgot a staff key', 'audit-read': 'read the audit log', 'team-read': 'looked at the staff team', 'mods-read': 'looked at moderators',
  'data-query': 'ran a database query', 'data-tables': 'listed database tables', 'data-export': 'downloaded a save', 'data-saves': 'listed saves',
  'skin-review': 'reviewed a skin', 'skin-approve': 'approved a paperdoll', 'skin-reject': 'rejected a paperdoll', 'skin-ban': 'banned a player from skins', hide: 'hid from player lists', follow: 'followed a player',
  'economy-read': 'looked at the economy', 'banned-read': 'looked at banned players', 'home-read': 'opened the staff home', 'limit-set': 'set a status limit',
  'census-read': 'looked at the item census', 'settings-save': 'saved staff settings', give: 'gave an item', take: 'took an item', 'put-back': 'put evidence back',
  'case-claim': 'took a report', 'case-release': 'let go of a report', 'board-moderate': 'moderated a board post', 'skin-disable': 'turned a skin off',
  'skin-enable': 'turned a skin on', 'monster-flag': 'flagged a monster owner', 'reactions-keep': 'kept reaction rows', enrolled: 'enrolled a staff key',
  'login-refused': 'failed to sign in', 'hidden-home': 'hid (home)', 'hidden-lapsed': 'stopped hiding', 'hidden-token': 'hid in a room',
});
/** @param {string} act */
export const actWords = (act) => /** @type {Record<string, string>} */ (ACT_WORDS)[act] ?? pretty(act).toLowerCase();
/** Acts that only read: the audit log hides them unless asked. @param {string} act */
export const isReadAct = (act) => /-read$|-check$|^players-search$|^data-tables$|^data-saves$|^login$|^logout$|^watch-events$|^contested-trail$|^hidden-/.test(act);

/** One audit detail as a short sentence. @param {any} d */
export function detailWords(d) {
  if (!d || typeof d !== 'object') return '';
  const bits = [];
  if (d.minutes != null) bits.push(d.minutes ? `${d.minutes} min` : 'lifted');
  if (d.days != null) bits.push(d.days ? `${d.days} days` : 'forever');
  if (d.reason) bits.push(`"${d.reason}"`);
  if (d.gold) bits.push(`${Number(d.gold).toLocaleString('en-US')} gold`);
  if (d.nyx) bits.push(`${d.nyx} Dusk Tokens`);
  if (d.delta) bits.push(`${d.delta > 0 ? '+' : ''}${d.delta} seals`);
  if (d.subject) bits.push(`"${d.subject}"`);
  if (d.tab) bits.push(`${pretty(d.tab).toLowerCase()} tab`);
  if (d.note) bits.push(`note: ${d.note}`);
  if (d.from && d.to) bits.push(`${d.from} -> ${d.to}`);
  if (d.error) bits.push(`failed: ${pretty(d.error).toLowerCase()}`);
  if (d.need) bits.push(`needs ${d.need}`);
  if (d.sql) bits.push(String(d.sql).slice(0, 80));
  return bits.join(' · ');
}

/**
 * A staff error code in words.
 * @type {Readonly<Record<string, string>>}
 */
export const WORDS = Object.freeze({
  'staff-login': 'Wrong handle or password, or this account is not staff.', rate: 'Too many tries. Wait a minute.', offline: 'The server could not be reached.',
  'staff-admin': 'Only an Admin can do that.', 'staff-owner': 'Only the owner can do that.', 'staff-session': 'Signed out. Sign in again.', 'staff-session-lapsed': 'Signed out after a while idle. Sign in again.',
  'content-reapprove': 'A POI comes back only through an approved revision.', 'content-unsupported': 'Adventures cannot be unpublished yet.',
  'no-player': 'No such player.', ambiguous: 'More than one guest has that name.', 'no-data': 'No save data there.', 'bad-query': 'Only one SELECT.',
  'staff-reason': 'Pick a reason.', 'staff-note': 'Write a note: it goes in the audit log.', seq: 'Their save changed meanwhile. Try again.', body: 'Something in the form is missing or wrong.',
  'no-realm-character': 'No such character.', 'staff-self': 'Not on yourself.', 'not-found': 'The server does not know this yet (restart the account service).',
  'staff-item-template': 'That item cannot be made like that (count, material or kind).', 'staff-item-enchant': 'Those enchantments do not fit.',
  'staff-item-unlawful': 'The game would flag that item as impossible.', dead: 'That character is dead.', 'no-clean': 'There is no clean save to roll back to.',
  'service-moved': 'The server moved items since the clean save (a sale or trade), so a rollback would duplicate them.', 'bank-moved': 'Their bank changed meanwhile. Open it again.',
  'greed-amount': 'Give between 1 and 1,000,000 gold, or 1 and 1,000 Dusk Tokens.', 'greed-no-player': 'No such player.', 'greed-bad': 'That gift cannot be sent.', 'greed-gone': 'That gift is gone.',
  'seals-amount': 'Give or adjust between -100 and 100 Psijic Seals (not zero).', 'seals-no-player': 'No such player.',
  'bad-minutes': 'Pick a time.', 'bad-days': 'A ban is 1 to 365 days, or forever.', 'bad-reason': 'Write a reason: they see it.',
  'no-case': 'That case is already closed.', 'case-closed': 'That case is already closed.', 'case-acted': 'Someone is acting on that case right now. Refresh.',
  'staff-claimed': 'Another staff member has taken that case.', 'not-developer': 'Only a developer can do that.', 'not-moderator': 'Only a moderator can do that.',
  'watch-full': 'Your watch list is full.', 'not-watched': 'Not on your watch list.', 'staff-message-long': 'Keep it under 200 characters.', 'staff-message-rate': 'Too many messages to them. Wait a little.',
  'freeze-moved': 'Someone else changed their freeze meanwhile. Refresh.', 'not-frozen': 'They are not frozen.', protected: 'Staff cannot be frozen.',
  'no-thread': 'That chat is closed. Open it again.', 'freeze-thread': 'A freeze chat closes when the freeze ends.', 'bad-text': 'Write something first.',
  'no-handle': 'A guest has no account to do that with.', 'no-staff': 'That account is not staff.', 'staff-already': 'They are staff already.',
  'staff-config': 'That staff member is set in accounts.toml; change it there.', 'staff-suspended': 'That account was cut from staff. Invite them again first.',
  'staff-banned': 'They are banned.', 'no-key': 'No such key.', 'no-notice': 'That notice is already gone.', 'board-rid': 'Send it again.',
  'rename-bad': 'That name is not allowed.', 'rename-same': 'That is already their name.', 'rename-taken': 'Someone already has that name.',
  'rename-listed': 'Staff names are set in accounts.toml.', 'rename-moved': 'Their name changed meanwhile. Refresh.', 'no-character': 'No such character on that account.',
  'census-no-tally': 'The census does not count that.', 'no-piece': 'No such item.', 'no-dupes': 'No marked copies there.', 'staff-evidence-gone': 'That evidence is gone.',
  'event-live': 'An event is already running there.', 'event-gone': 'That event is over.', 'event-relay': 'The game server did not answer.',
  'staff-data': 'That needs database access (the owner).', 'no-storage': 'Save storage is not set up on this server.', 'staff-keys-full': 'Too many keys. Forget one first.',
});
const EVENT_FIELDS = Object.freeze({ paykills: 'kills needed', bossname: 'boss name', words: 'text', label: 'map label', announce: 'announce switch', mids: 'mid bosses', wave: 'wave' });
/** @param {any} j a server answer with `error` @returns {string} */
export function why(j) {
  const e = String(j?.error ?? '');
  if (e.startsWith('event-bad-')) return `The event's ${/** @type {Record<string, string>} */ (EVENT_FIELDS)[e.slice(10)] ?? e.slice(10)} is not right.`;
  const said = WORDS[e] ?? (e ? `${pretty(e)}.` : 'Something went wrong.');
  return `${said}${j?.message ? ` (${j.message})` : ''}`;
}

/** @param {string} s */
export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
