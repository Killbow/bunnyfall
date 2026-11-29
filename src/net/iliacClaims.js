// @ts-check
import { readIliacReceipt } from './iliacReceipt.js';
import { ARENA_CLAIM_MENDABLE } from './arenaClaims.js';

export const ILIAC_CLAIMS_KEY = 'cards10.iliacClaims';
export const ILIAC_CLAIMS_MAX = 32;
export const ILIAC_CLAIM_RETRY_MS = 5 * 60 * 1000;

export function iliacClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  return answer?.error === 'receipt' && !ARENA_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

/**
 * @param {{
 *   claim: (receipt: string) => Promise<any>,
 *   store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   nowS?: () => (number|null), nowMs?: () => number, me?: () => (string|null),
 *   onCounted?: (data: any) => void, onGuest?: () => void, onFoeGuest?: () => void,
 *   read?: (r: unknown) => any, key?: string,
 * }} deps
 */
export function createIliacClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), me = () => null, onCounted = () => {}, onGuest = () => {}, onFoeGuest = () => {}, read = readIliacReceipt, key = ILIAC_CLAIMS_KEY }) {
  let running = null, again = false, lastAt = -Infinity, lastMe;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? read(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  const mineOf = (c, id) => !!c && !!id && c.f.includes(id);
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(key) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((r) => live(r));
  }
  const keep = (list) => { memory = list; try { store?.set(key, list); } catch { } };
  function flush() {
    if (running) { again = true; return running; }
    running = run().finally(() => { running = null; if (again) { again = false; void flush(); } });
    return running;
  }
  async function run() {
    lastAt = nowMs();
    let recorded = 0;
    const list = kept();
    keep(list);
    const id = me();
    for (const r of list) {
      if (!mineOf(live(r), id)) continue;
      let answer;
      try { answer = await claim(r); } catch { answer = { ok: false, error: 'offline' }; }
      if (answer?.ok && answer.data?.recorded === true) { recorded++; onCounted(answer.data); }
      else if (answer?.ok && answer.data?.why === 'claimed' && Number.isFinite(answer.data?.rating)) onCounted(answer.data);
      else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(r)) { guestSaid.add(r); onGuest(); }
      else if (answer?.ok && answer.data?.why === 'foe-unregistered') onFoeGuest();
      if (iliacClaimVerdict(answer) === 'done') { settled.add(r); keep(kept().filter((k) => k !== r)); }
    }
    return recorded;
  }
  return {
    add(r) {
      const c = live(r);
      if (!c || settled.has(r)) return false;
      const list = kept();
      if (!list.some((k) => k === r || read(k)?.j === c.j)) keep([...list, r].slice(-ILIAC_CLAIMS_MAX));
      void flush();
      return true;
    },
    tick() {
      if (running) return false;
      const t = nowMs(), due = t - lastAt >= ILIAC_CLAIM_RETRY_MS;
      const id = me(), signedIn = id !== lastMe;
      lastMe = id;
      if (!signedIn && !due) return false;
      if (!kept().some((r) => mineOf(live(r), id))) { lastAt = t; return false; }
      void flush();
      return true;
    },
    flush,
    kept,
  };
}
