// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the relay's `rc` receipts claimed at the account service. The claim queue is
// net/engineFall/engineClaims.js (retries, guests, chat lines); this file feeds it each receipt once per session and
// keeps the cinder balance the tracker shows, fetched when the tracker first shows and after every claim answer.
import { createEngineClaims } from '../../net/engineFall/engineClaims.js';
import { accountEngine } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { spoilsStore } from '../../worldEvents/spoilsPool.js';

const count = (/** @type {any} */ n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);

export const ENGINE_BALANCE_RETRY_MS = 30_000;

/** @param {any} host @param {{ say?: (text: string) => void, nowS?: () => (number|null), nowMs?: () => number }} [o] */
export function createEngineRewards(host, { say = (text) => host.chatNotice?.(text), nowS = () => host.relayNowS?.() ?? null, nowMs = () => Date.now() } = {}) {
  const storage = host.rewardsStorage !== undefined ? host.rewardsStorage : appStorage();
  const account = host.engineAccount ?? accountEngine({ fetch: (u, i) => globalThis.fetch(u, i), storage });
  /** @type {{ cinders: number, hearts: number } | null} */
  let held = null;
  // `version` counts adoptions: a balance answer that was asked before the latest one is stale and dropped.
  let version = 0, asking = false, askedFor = /** @type {string | null | undefined} */ (undefined), retryAt = 0;
  const queued = new Set();
  function adopt(/** @type {any} */ d) {
    const cinders = count(d?.cinders), hearts = count(d?.hearts);
    if (cinders === null) return;
    askedFor = account.me();
    held = { cinders, hearts: hearts ?? held?.hearts ?? 0 };
    version++;
  }
  const claims = createEngineClaims({
    claim: account.claimEngine, me: account.me, store: spoilsStore(storage), nowS, say,
    onPaid: (d) => adopt(d),
  });
  async function refresh(/** @type {string} */ who) {
    asking = true;
    const asked = version;
    let ok = false;
    try {
      const a = await account.engineCinders();
      if (account.me() !== who) return;
      if (a?.ok) { ok = true; if (version === asked) adopt(a.data ?? a); }
    } catch { /* the balance stays as it was */ } finally {
      asking = false;
      if (!ok && account.me() === who) retryAt = nowMs() + ENGINE_BALANCE_RETRY_MS;
    }
  }
  return {
    /** A receipt the relay handed over: queued once per session. @param {string} r */
    receipt(r) {
      if (typeof r !== 'string' || queued.has(r)) return false;
      queued.add(r);
      return claims.add(r);
    },
    tick: () => claims.tick(),
    /** The balance, or null while unknown; asks the service for a signed-in account until it answers. */
    balance() {
      const me = account.me();
      if (me !== askedFor) { askedFor = me; held = null; version++; retryAt = 0; }
      if (me && !held && !asking && nowMs() >= retryAt) void refresh(me);
      return held;
    },
    claims,
  };
}
