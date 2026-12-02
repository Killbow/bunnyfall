// Every character, read once and kept: names for account and character ids anywhere in the panel, the search box,
// and the lists. One request at a time; a refresh older than STALE_MS happens in the background.
import { call } from './core.js';
import { norm } from './fmt.js';

const STALE_MS = 45_000;
/** @type {any[]} */
let chars = [];
let at = 0;
/** @type {Promise<any[]> | null} */
let loading = null;
/** @type {Map<string, any>} */ let byId = new Map();
/** @type {Map<string, { id: string, name: string, chars: any[] }>} */ let byAccount = new Map();
/** @type {Set<() => void>} */
const listeners = new Set();

export const allChars = () => chars;
export const charsReady = () => at > 0;
/** @param {() => void} fn @returns {() => void} */
export const onChars = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function index() {
  byId = new Map(chars.map((c) => [c.id, c]));
  byAccount = new Map();
  for (const c of chars) {
    const a = byAccount.get(c.account.id) ?? { id: c.account.id, name: c.account.name, chars: [] };
    a.chars.push(c);
    byAccount.set(c.account.id, a);
  }
}

/** @param {boolean} [force] @returns {Promise<any[]>} */
export function loadChars(force = false) {
  if (loading) return loading;
  if (!force && at && Date.now() - at < STALE_MS) return Promise.resolve(chars);
  loading = call('/v1/staff/chars').then((j) => {
    loading = null;
    if (!j.error) { chars = j.chars ?? []; at = Date.now(); index(); listeners.forEach((f) => f()); }
    return chars;
  });
  // A stale list answers at once while the new one loads.
  return at && !force ? Promise.resolve(chars) : loading;
}

/** @param {string} id */
export const charById = (id) => byId.get(id) ?? null;
/** @param {string} id */
export const account = (id) => byAccount.get(id) ?? null;
/** The best character to open for an account: playing, else living and newest. @param {string} id */
export function mainChar(id) {
  const list = byAccount.get(id)?.chars ?? [];
  return list.find((c) => c.playing) ?? list.find((c) => !c.dead) ?? list[0] ?? null;
}
/** A readable name for any id: a character, an account, else null. @param {unknown} id */
export function nameOf(id) {
  if (typeof id !== 'string' || !id) return null;
  return byId.get(id)?.name ?? byAccount.get(id)?.name ?? null;
}

/** Set flags on an account's characters after an act, without reloading the list. @param {string} accountId @param {Record<string, any>} flags */
export function patchAccount(accountId, flags) {
  for (const c of byAccount.get(accountId)?.chars ?? []) Object.assign(c, flags);
  listeners.forEach((f) => f());
}

/** @param {string} q @param {number} [max] */
export function findChars(q, max = 30) {
  const n = norm(q).trim();
  if (!n) return [];
  const hit = chars.filter((c) => norm(c.name).includes(n) || norm(c.account?.name).includes(n) || c.id === q || c.account?.id === q);
  hit.sort((a, b) => Number(norm(b.name).startsWith(n)) - Number(norm(a.name).startsWith(n)) || Number(b.playing) - Number(a.playing) || (b.savedAt ?? 0) - (a.savedAt ?? 0));
  return hit.slice(0, max);
}
