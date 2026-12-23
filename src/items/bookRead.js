// @ts-check
// Book read listeners: the book door tells each opened book here, so a book can teach something when read
// (systems/druid/ teaches The Borrowed Skins). Imports nothing, so any module can listen.

const _listeners = new Map();
/** @param {string} name @param {((item: any) => void) | null} fn */
export function registerBookReadListener(name, fn) { if (typeof fn === 'function') _listeners.set(name, fn); else _listeners.delete(name); }
/** @param {any} item */
export function tellBookRead(item) {
  for (const fn of _listeners.values()) { try { fn(item); } catch { } }
}
