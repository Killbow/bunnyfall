// @ts-check
import { readSiegeReceipt, readRoyalReceipt } from './siegeReceipt.js';
import { readDuelReceipt } from './duelReceipt.js';

export const SIEGE_CLAIMS_KEY = 'seat2a.siegeClaims';
export const SIEGE_CLAIMS_MAX = 16;
export const SIEGE_CLAIM_RETRY_MS = 10 * 60 * 1000;
// A receipt refusal the service can mend keeps the receipt; any other receipt refusal settles it.
const MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);
export function siegeClaimSettles(r) {
  if (r?.ok) return true;
  if (r?.error === 'honours-twice' || r?.error === 'battle-none' || r?.error === 'battle-void') return true;
  if (r?.error === 'receipt') return !MENDABLE.includes(r?.why);
  return false;
}

export function createSiegeClaims({ claim, me = () => null, nowMs = () => Date.now(), storage = null, onClaimed = null,
  storeKey = SIEGE_CLAIMS_KEY, read = readSiegeReceipt, settles = siegeClaimSettles, max = SIEGE_CLAIMS_MAX, mine = (c, who) => c?.s === who }) {
  /** @type {string[]} */
  let kept = [];
  try { const v = JSON.parse(storage?.getItem(storeKey) ?? '[]'); if (Array.isArray(v)) kept = v.filter((x) => typeof x === 'string' && read(x)); } catch { kept = []; }
  let offeredAt = -Infinity;
  let busy = false;
  const save = () => { try { storage?.setItem(storeKey, JSON.stringify(kept)); } catch { } };
  const live = (r, nowS) => { const c = read(r); return !!c && c.signed && c.e > nowS; };
  return {
    list: () => kept.slice(),
    due: () => !busy && kept.length > 0 && nowMs() - offeredAt >= SIEGE_CLAIM_RETRY_MS,
    keep(r) {
      const nowS = Math.floor(nowMs() / 1000);
      if (!live(r, nowS) || kept.includes(r)) return false;
      kept.push(r);
      if (kept.length > max) kept = kept.slice(-max);
      save();
      offeredAt = -Infinity;
      return true;
    },
    async offer({ force = false } = {}) {
      const now = nowMs(), nowS = Math.floor(now / 1000);
      if (busy || (!force && now - offeredAt < SIEGE_CLAIM_RETRY_MS)) return 0;
      const who = me();
      if (!who) return 0;
      busy = true; offeredAt = now;
      let settled = 0;
      try {
        kept = kept.filter((r) => live(r, nowS));
        for (const r of kept.slice()) {
          if (!mine(read(r), who)) continue;
          let a;
          try { a = await claim(r); } catch { a = { ok: false, error: 'offline' }; }
          if (!settles(a)) continue;
          kept = kept.filter((x) => x !== r);
          settled++;
          onClaimed?.(a, r);
        }
      } finally { busy = false; save(); }
      return settled;
    },
  };
}

export const ROYAL_CLAIMS_KEY = 'crown1.royalClaims';
export const ROYAL_CLAIMS_MAX = 40;
export function royalClaimSettles(r) {
  if (r?.ok) return true;
  if (r?.error === 'royal-none' || r?.error === 'royal-over') return true;
  if (r?.error === 'receipt') return !MENDABLE.includes(r?.why);
  return false;
}
export const createRoyalClaims = (o) => createSiegeClaims({ ...o, storeKey: ROYAL_CLAIMS_KEY, read: readRoyalReceipt, settles: royalClaimSettles, max: ROYAL_CLAIMS_MAX });

export const DUEL_CLAIMS_KEY = 'int8.duelClaims';
export const DUEL_CLAIMS_MAX = 24;
export function duelClaimSettles(r) {
  if (r?.ok) return true;
  if (r?.error === 'not-yours') return true;
  if (r?.error === 'receipt') return !MENDABLE.includes(r?.why);
  return false;
}
export const createDuelClaims = (o) => createSiegeClaims({ ...o, storeKey: DUEL_CLAIMS_KEY, read: readDuelReceipt, settles: duelClaimSettles, max: DUEL_CLAIMS_MAX,
  mine: (c, who) => Array.isArray(c?.f) && c.f.includes(who) });
