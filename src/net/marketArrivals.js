// @ts-check
// A collect is guarded on the delivery, so it lands once whoever asks, and a second one answers `market-gone`.
// A sweep waits for `ready` so nothing is collected into a pack the boot has not restored.
import { t } from '../ui/textManager.js';

export const ARRIVALS_FIRST_MS = 15_000;
export const ARRIVALS_AGAIN_MS = 60_000;
export const ARRIVALS_SOON_MS = 10_000;
export const ARRIVALS_LATE_MS = 5_000;
export const ARRIVALS_WAIT_MAX_MS = 30 * 60_000;
export const ARRIVALS_TRIES = 5;
const NOT_YET = Object.freeze(['offline', 'server', 'rate', 'no-session', 'auth', 'busy', 'market-busy', 'held', 'market-rate']);
const SHUT = Object.freeze(['market-closed', 'prof-need-account']);

export const marketArrivedText = (/** @type {string} */ name) => t('market.arrived.bought', 'A purchase has arrived: {name} is in your pack.', { name });
export const marketBackText = (/** @type {string} */ name) => t('market.arrived.returned', '{name} has come back from the market and is in your pack.', { name });

const defaultLater = (/** @type {() => void} */ fn, /** @type {number} */ ms) => {
  const h = setTimeout(fn, ms);
  /** @type {any} */ (h)?.unref?.();
  return () => clearTimeout(h);
};

/** @param {{ book: any, settle: () => Promise<any>, ready?: () => boolean, later?: (fn: () => void, ms: number) => (() => void), now?: () => number }} o */
export function createMarketArrivals({ book, settle, ready = () => true, later = defaultLater, now = () => Date.now() }) {
  /** @type {(() => void) | null} */
  let cancel = null;
  /** @type {Promise<any> | null} */
  let sweeping = null;
  let tries = 0, shut = false;
  let poked = false;
  const schedule = (/** @type {number} */ ms) => { cancel?.(); cancel = later(tick, Math.max(0, Math.round(ms))); };
  const me = () => { try { return book?.me?.() ?? null; } catch { return null; } };
  const mine = () => (book?.state?.road ?? []).filter((/** @type {any} */ x) => (x?.kind === 'item' || x?.kind === 'piece') && x.character != null && x.character === me());

  function after(/** @type {any} */ road, /** @type {any} */ s) {
    cancel?.();
    cancel = null;
    const words = [road?.ok ? null : road?.error, ...(Array.isArray(s?.refused) ? s.refused : [])];
    if (words.some((w) => SHUT.includes(w))) { shut = true; return; }
    const waiting = mine().filter((x) => x.ready).length > 0;
    if (words.some((w) => NOT_YET.includes(w)) || (s?.ok === false && NOT_YET.includes(s?.error)) || (waiting && road?.ok)) {
      if (++tries <= ARRIVALS_TRIES) { schedule(ARRIVALS_AGAIN_MS); return; }
    } else tries = 0;
    const nowS = now() / 1000;
    const due = mine().filter((x) => !x.ready && Number.isFinite(Number(x.arrivesAt))).map((x) => (Number(x.arrivesAt) - nowS) * 1000 + ARRIVALS_LATE_MS)
      .map((ms) => (ms > 0 ? ms : ARRIVALS_AGAIN_MS));
    if (due.length && tries <= ARRIVALS_TRIES) schedule(Math.min(ARRIVALS_WAIT_MAX_MS, Math.max(ARRIVALS_LATE_MS, Math.min(...due))));
  }

  function sweep() {
    if (sweeping) return sweeping;
    sweeping = (async () => {
      let road = null, s = null;
      try {
        road = typeof book?.road === 'function' ? await book.road() : { ok: true };
        s = await settle();
      } catch (e) {
        console.warn('[market] the arrivals\' sweep', /** @type {any} */ (e)?.message ?? e);
        s = { ok: false, error: 'server', settled: 0, refused: [] };
      }
      try { after(road, s); } catch { }
      if (poked && !shut) schedule(ARRIVALS_SOON_MS);
      poked = false;
      return s ?? { ok: false, error: 'server', settled: 0, refused: [] };
    })().finally(() => { sweeping = null; });
    return sweeping;
  }

  function tick() {
    cancel = null;
    if (shut) return;
    let go = false;
    try { go = ready() === true; } catch { go = false; }
    if (!go) { schedule(ARRIVALS_FIRST_MS); return; }
    void sweep();
  }

  return {
    start() { if (!cancel && !shut) schedule(ARRIVALS_FIRST_MS); },
    sweep,
    soon() { tries = 0; if (sweeping) poked = true; if (!shut) schedule(ARRIVALS_SOON_MS); },
  };
}
