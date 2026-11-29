// @ts-check
import { tagOf, inEarshot } from './chat.js';
import { sanitizeName, readBadge, readGuildTag } from './wire.js';

export const ROSTER_ROWS_MAX = 200;

/**
 * @typedef {{ id: string, name: string, tag: string, me: boolean, title?: string|null, glyphs?: string[], gt?: string|null }} RosterRow
 */

/**
 * @typedef {{ id?: string|null, name?: string|null, title?: any, glyphs?: any, gt?: string|null, hidden?: boolean,
 *             peers?: Map<string, { id?: string|null, name?: string|null, gt?: string|null }>|null,
 *             roomCount?: number|null, label?: string|null,
 *             guildOnline?: Map<string, { id?: string|null, name?: string|null, gt?: string|null }>|null,
 *             hubOnline?: Map<string, { id?: string|null, name?: string|null, gt?: string|null }>|null,
 *             hubFound?: { q?: string, l?: any[] }|null }} RosterSource
 */

export const NAME_ORDER = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const byNameThenTag = (a, b) => {
  const n = NAME_ORDER.compare(a.name, b.name);
  return n !== 0 ? n : (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0);
};
export const ROW_MEMO_MAX = 4096;
// Rows are keyed by id and reused only while every input is equal, even an array changed in place.
const _rowMemo = new Map();
let _lastIn = /** @type {RosterRow[]} */ ([]), _lastOut = /** @type {readonly RosterRow[]} */ (Object.freeze([]));
let _lastAll = /** @type {readonly RosterRow[]} */ (_lastOut);
let _scratchIn = /** @type {RosterRow[]} */ ([]);
let _call = 0;
const sameInput = (kept, now) => {
  if (!Array.isArray(kept) || !Array.isArray(now)) return Object.is(kept, now);
  if (kept.length !== now.length) return false;
  for (let i = 0; i < kept.length; i++) if (!Object.is(kept[i], now[i])) return false;
  return true;
};
const keepInput = (v) => (Array.isArray(v) ? v.slice() : v);
// Rows are shared by every caller while their inputs hold, so they are frozen whole.
const freezeRow = (row) => { Object.freeze(row.glyphs); if (row.ts) Object.freeze(row.ts); return Object.freeze(row); };

/**
 * @param {RosterSource|null|undefined} session
 * @returns {{ rows: readonly RosterRow[], total: number, shown: number, label: string }}
 */
export function rosterRows(session) {
  const call = ++_call;
  if (_rowMemo.size > ROW_MEMO_MAX) for (const [k, m] of _rowMemo) if (m.call < call - 1) _rowMemo.delete(k);
  /** @type {RosterRow[]} */
  const rows = _scratchIn;
  rows.length = 0;
  /**
   * @param {string|null|undefined} id
   * @param {string|null|undefined} name
   * @param {boolean} me
   */
  const push = (id, name, me, from = null) => {
    if (id == null) return;
    let m = _rowMemo.get(id);
    if (m && m.call === call) return;
    const f = /** @type {any} */ (from);
    if (!m || m.name !== name || m.me !== me || m.title !== f?.title || !sameInput(m.glyphs, f?.glyphs) || !sameInput(m.ts, f?.ts) || m.gt !== f?.gt) {
      const row = { id, name: sanitizeName(name), tag: tagOf(id), me, ...readBadge(from), gt: readGuildTag(from) };
      freezeRow(row);
      m = { name, me, title: f?.title, glyphs: keepInput(f?.glyphs), ts: keepInput(f?.ts), gt: f?.gt, row, call };
      _rowMemo.set(id, m);
    }
    m.call = call;
    rows.push(m.row);
  };
  // The relay sends no own entry, so the session adds it; a hidden staff socket stays out, as in the relay.
  if (session?.hidden !== true) push(session?.id ?? null, session?.name ?? '', true, session);
  for (const p of session?.peers?.values?.() ?? []) push(p?.id ?? null, p?.name ?? '', false, p);
  for (const p of session?.hubOnline?.values?.() ?? []) push(p?.id ?? null, p?.name ?? '', false, p);

  let same = rows.length === _lastIn.length;
  for (let i = 0; same && i < rows.length; i++) same = rows[i] === _lastIn[i];
  if (!same) {
    const sorted = rows.slice().sort(byNameThenTag);
    const out = Object.freeze(sorted.slice(0, ROSTER_ROWS_MAX));
    _scratchIn = _lastIn;
    _lastIn = rows;
    _lastOut = out;
    _lastAll = sorted.length > ROSTER_ROWS_MAX ? Object.freeze(sorted) : out;
  }
  const n = Number(session?.roomCount);
  const total = Number.isFinite(n) && n > rows.length ? n : rows.length;
  const label = typeof session?.label === 'string' && session.label ? session.label : 'Online';
  return Object.defineProperty({ rows: _lastOut, total, shown: Math.min(rows.length, ROSTER_ROWS_MAX), label }, 'all', { value: withHubFound(_lastAll, session) });
}

let _hubOf = /** @type {any} */ (null), _hubBase = /** @type {readonly RosterRow[]|null} */ (null), _hubOut = _lastAll;
function withHubFound(base, session) {
  const f = session?.hubFound;
  if (!f || !Array.isArray(f.l) || !f.l.length) return base;
  if (f === _hubOf && base === _hubBase) return _hubOut;
  const have = new Set(base.map((r) => r.id));
  const more = [];
  for (const p of f.l) {
    if (!p || typeof p.id !== 'string' || have.has(p.id)) continue;
    have.add(p.id);
    more.push(freezeRow({ id: p.id, name: sanitizeName(p.name), tag: tagOf(p.id), me: false, ...readBadge(p), gt: readGuildTag(p) }));
  }
  _hubOf = f; _hubBase = base;
  _hubOut = more.length ? Object.freeze(base.concat(more).sort(byNameThenTag)) : base;
  return _hubOut;
}

export const rosterTitle = (total, label = 'Online') => `${label} — ${total}`;

/**
 * @param {{ members?: { acct: string, name?: string, online?: boolean, peers?: string[] }[] }|null|undefined} party
 * @param {RosterSource|null|undefined} hub
 * @param {string|null} acct
 * @returns {RosterSource}
 */
export function partyRosterSource(party, hub, acct) {
  const peers = new Map();
  for (const m of party?.members ?? []) {
    if (!m || m.acct === acct || !Array.isArray(m.peers) || !m.peers.length) continue;
    const id = m.peers[0];
    const known = hub?.peers?.get?.(id) ?? null;
    peers.set(id, { ...(known ?? {}), id, name: m.name ?? known?.name ?? '' });
  }
  return { id: hub?.id ?? null, name: hub?.name ?? '', title: hub?.title ?? null, glyphs: hub?.glyphs ?? null, gt: hub?.gt ?? null, hidden: hub?.hidden === true, peers, label: 'Party' };
}

/**
 * @param {RosterSource|null|undefined} hub
 * @param {string|null} tag
 * @returns {RosterSource}
 */
export function guildRosterSource(hub, tag) {
  const peers = new Map();
  if (tag) for (const [id, p] of hub?.peers ?? []) if (p?.gt === tag) peers.set(id, p);
  if (tag) for (const [id, p] of hub?.guildOnline ?? []) if (!peers.has(id)) peers.set(id, p);
  return { id: hub?.id ?? null, name: hub?.name ?? '', title: hub?.title ?? null, glyphs: hub?.glyphs ?? null, gt: hub?.gt ?? null, hidden: hub?.hidden === true, peers, label: 'Company' };
}

/**
 * @param {RosterSource|null|undefined} link
 * @param {string} place
 * @returns {RosterSource}
 */
export function placedRosterSource(link, place) {
  return { id: link?.id ?? null, name: link?.name ?? '', title: link?.title ?? null, glyphs: link?.glyphs ?? null, gt: link?.gt ?? null, hidden: link?.hidden === true, peers: link?.peers ?? null, roomCount: link?.roomCount ?? null, hubOnline: link?.hubOnline ?? null, label: place };
}

/**
 * @param {RosterSource|null|undefined} session
 * @param {{ id: string, feet: number[] }[]|null|undefined} near
 * @param {number[]|null|undefined} here
 * @returns {RosterSource}
 */
export function localRosterSource(session, near, here) {
  const peers = new Map();
  for (const p of near ?? []) {
    if (!p || !inEarshot(here, p.feet)) continue;
    const known = session?.peers?.get?.(p.id);
    if (known) peers.set(p.id, known);
  }
  return { id: session?.id ?? null, name: session?.name ?? '', title: session?.title ?? null, glyphs: session?.glyphs ?? null, gt: session?.gt ?? null, hidden: session?.hidden === true, peers, label: 'Nearby' };
}
