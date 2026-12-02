// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the relay's `rc` receipts claimed at the account service. The claim queue is
// net/engineFall/engineClaims.js (retries, guests, chat lines); this file feeds it each receipt once per session and
// keeps the cinder balance the tracker shows, fetched when the tracker first shows and after every claim answer.
import { createEngineClaims } from '../../net/engineFall/engineClaims.js';
import { accountEngine } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { spoilsStore } from '../../worldEvents/spoilsPool.js';

const count = (/** @type {any} */ n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);

/** @param {any} host */
export function createEngineRewards(host) {
  const storage = host.rewardsStorage !== undefined ? host.rewardsStorage : appStorage();
  const account = host.engineAccount ?? accountEngine({ fetch: (u, i) => globalThis.fetch(u, i), storage });
  /** @type {{ cinders: number, hearts: number } | null} */
  let held = null;
  let askedFor = /** @type {string | null | undefined} */ (undefined), asking = false;
  const queued = new Set();
  function adopt(/** @type {any} */ d) {
    const cinders = count(d?.cinders), hearts = count(d?.hearts);
    if (cinders !== null) held = { cinders, hearts: hearts ?? held?.hearts ?? 0 };
  }
  const claims = createEngineClaims({
    claim: account.claimEngine, me: account.me, store: spoilsStore(storage),
    nowS: () => host.relayNowS?.() ?? null,
    say: (text) => host.chatNotice?.(text),
    onPaid: (d) => adopt(d),
  });
  async function refresh() {
    if (asking) return;
    asking = true;
    try {
      const a = await account.engineCinders();
      if (a?.ok) adopt(a.data ?? a);
    } catch { /* the balance stays as it was */ } finally { asking = false; }
  }
  return {
    /** A receipt the relay handed over: queued once per session. @param {string} r */
    receipt(r) {
      if (typeof r !== 'string' || queued.has(r)) return false;
      queued.add(r);
      return claims.add(r);
    },
    tick: () => claims.tick(),
    /** The balance, or null while unknown; asks the service once per signed-in account. */
    balance() {
      const me = account.me();
      if (me !== askedFor) {
        askedFor = me;
        if (!me) held = null;
        else void refresh();
      }
      return held;
    },
    claims,
  };
}
