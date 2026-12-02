// @ts-check
// ROYAL WAGON (2026-12-02): the account's Royal Wagon tiers as the game reads them every frame. tiers() is synchronous
// and cheap: zeros offline, for guests and with the switch off; for a signed-in account it asks the service once, then
// again every 30 s after a failure (as engineFall/engineRewards.js does for the cinder balance). A buy or homing answer
// is taken with adopt() without a new read. Times are the service's: whole seconds since the epoch.
import { royalRuns, validTiers, homingCooldownMs } from '../../net/royalWagon/royalWagonLaw.js';

export const ROYAL_RETRY_MS = 30_000;
const ZERO = /** @type {{ speed: number, security: number, homing: number }} */ (Object.freeze({ speed: 0, security: 0, homing: 0 }));
const count = (/** @type {any} */ n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);
const goodTiers = (/** @type {any} */ t) => !!t && typeof t === 'object' && ['speed', 'security', 'homing'].every((k) => count(t[k]) !== null);

/**
 * @param {{ api: { read: () => Promise<any> }, online: () => boolean, registered: () => boolean, now?: () => number, runs?: () => boolean }} deps
 */
export function createRoyalState({ api, online, registered, now = () => Date.now(), runs = royalRuns }) {
  let tiers = { ...ZERO }, balance = /** @type {{ cinders: number, hearts: number } | null} */ (null), readyAt = 0;
  let asking = false, loaded = false, failed = false, retryAt = 0, version = 0;
  const live = () => !!(runs() && online() && registered());

  /** Takes tiers, balances and the homing time out of a buy, homing or read answer; anything without them is ignored. */
  function adopt(/** @type {any} */ a) {
    if (!a || typeof a !== 'object') return;
    if (goodTiers(a.tiers)) {
      tiers = validTiers(a.tiers);
      const cinders = count(a.cinders), hearts = count(a.hearts);
      if (cinders !== null) balance = { cinders, hearts: hearts ?? balance?.hearts ?? 0 };
      loaded = true; version++;
      // A read carries when the stamp was last used; the cooldown is the tier's.
      const cd = homingCooldownMs(tiers.homing);
      if (Number.isFinite(a.homingAt) && a.homingAt > 0 && cd != null) readyAt = a.homingAt + cd / 1000;
    }
    if (Number.isFinite(a.readyAt) && a.readyAt > 0) readyAt = a.readyAt;
  }

  async function refresh() {
    if (!live() || asking) return;
    asking = true;
    const asked = version;
    let ok = false;
    try {
      const r = await api.read();
      if (r?.ok) {
        ok = true;
        const d = r.data ?? r;
        if (version === asked) adopt(d);
        else loaded = true;
      }
    } catch { /* the tiers stay as they were */ } finally {
      asking = false;
      failed = !ok;
      if (!ok) retryAt = now() + ROYAL_RETRY_MS;
    }
  }

  return {
    /** The last known tiers; asks the service in the background until it has answered. */
    tiers() {
      if (!live()) return ZERO;
      if ((!loaded || failed) && !asking && now() >= retryAt) void refresh();
      return tiers;
    },
    refresh,
    adopt,
    balance: () => (live() ? balance : null),
    /** Seconds since the epoch when the homing star is ready again (0 when unknown or never used). */
    homingReadyAt: () => readyAt,
  };
}
