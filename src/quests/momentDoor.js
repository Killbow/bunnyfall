// @ts-check
// BUNNYFALL (quest files): where shared moments live. On an online page they are the account service's
// (accountMoments, /v1/moments/*), so the first player to set one sets it for everyone; on an offline page the world
// is the player's own, and they keep in this browser's storage. questBridge.js calls wireMoments once.
import { accountMoments } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { setMomentService } from './moments.js';

const LOCAL_KEY = 'bunnyfall.moments';

/** The offline service: one player's world, kept in storage. @param {any} storage */
export function localMoments(storage) {
  const read = () => { try { const v = JSON.parse(storage?.getItem?.(LOCAL_KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  return {
    list: async () => ({ moments: Object.entries(read()).map(([key, m]) => ({ key, value: m?.value ?? null, at: Number(m?.at) || 0 })) }),
    set: async (/** @type {{ key: string, value?: string|null }} */ { key, value }) => {
      const all = read();
      if (all[key]) return /** @type {const} */ ({ set: false, already: { value: all[key].value ?? null, at: Number(all[key].at) || 0 } });
      all[key] = { value: value ?? null, at: Math.floor(Date.now() / 1000) };
      try { storage?.setItem?.(LOCAL_KEY, JSON.stringify(all)); } catch { /* full: the moment holds for this session */ }
      return /** @type {const} */ ({ set: true });
    },
  };
}

/** @param {{ search?: string, fetch?: any, storage?: any }} [opts] */
export function wireMoments({ search, fetch, storage } = {}) {
  const store = storage ?? appStorage();
  if (!isOnlinePage(search)) { setMomentService(localMoments(store)); return 'local'; }
  const door = accountMoments({ fetch: fetch ?? ((/** @type {any} */ u, /** @type {any} */ i) => globalThis.fetch(u, i)), storage: store });
  setMomentService({
    list: () => (door.account() ? door.list() : Promise.resolve(null)),
    set: (body) => (door.account() ? door.set(body) : Promise.resolve(null)),
  });
  return 'account';
}
