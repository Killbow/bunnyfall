// Where the panel is, as an address (#chars, #char/<id>, #tool/audit): Back, refresh and links all work.
/* global HashChangeEvent */
// Pages register here; the entry (staffPanel.js) draws them.
import { account, charById, loadChars, mainChar } from './store.js';

/** @typedef {{ key: string, label: string, nav?: boolean, group?: string, hint?: string, admin?: boolean, owner?: boolean, draw: (root: HTMLElement, arg: string) => void | (() => void) }} Page */
/** @type {Map<string, Page>} */
export const PAGES = new Map();
/** @param {Page} p */
export const page = (p) => { PAGES.set(p.key, p); };

/** @param {string} key @param {string} [arg] */
export function go(key, arg = '') {
  const to = `#${key}${arg ? `/${encodeURIComponent(arg)}` : ''}`;
  if (location.hash === to) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = to;
}
/** @returns {{ key: string, arg: string }} */
export function here() {
  const [key, ...rest] = location.hash.slice(1).split('/');
  return { key: key || 'home', arg: decodeURIComponent(rest.join('/')) };
}

/** @param {any} c a character (from the store) */
export const openChar = (c) => go('char', c.id ?? `acct:${c.account?.id}`);
/** Open a player by account id: their playing or newest character. @param {string} id */
export async function openAccount(id) {
  if (!account(id)) await loadChars(true);
  const c = mainChar(id);
  go('char', c ? c.id : `acct:${id}`);
}
/** Open whatever an id names: a character, else an account. @param {string} id */
export function openId(id) {
  if (charById(id)) go('char', id); else openAccount(id);
}
