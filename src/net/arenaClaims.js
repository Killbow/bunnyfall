// @ts-check
// Carries bout receipts to the account service (/v1/arena/claim). Only the signed-in account's receipts are
// offered.
import { readArenaReceipt } from './arenaReceipt.js';

export const ARENA_CLAIMS_KEY = 'arena4.claims';
export const ARENA_CLAIMS_MAX = 32;
export const ARENA_CLAIM_RETRY_MS = 5 * 60 * 1000;
export const ARENA_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function arenaClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  return answer?.error === 'receipt' && !ARENA_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}
export const arenaReceiptIsMine = (c, me) => !!c && !!me && (c.a === 'l' ? c.s === me : Array.isArray(c.f) && c.f.includes(me));
export const arenaKeptReceipt = (e) => (typeof e === 'string' ? e : typeof e?.r === 'string' ? e.r : null);
export const arenaKeptEntry = (r, character = null, name = null) => (typeof character === 'string' && character
  ? { r, c: character, ...(typeof name === 'string' && name ? { n: name } : {}) } : r);

/** @param {{ claim: (receipt: string, character?: string|null, name?: string|null) => Promise<any>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, nowS?: () => (number|null), nowMs?: () => number, me?: () => (string|null), character?: () => (string|null), name?: () => (string|null), onCounted?: (data: any) => void, onGuest?: () => void, onRenown?: (data: any) => void, }} deps */
export function createArenaClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), me = () => null, character = () => null, name = () => null, onCounted = () => {}, onGuest = () => {}, onRenown = () => {} }) {
  let running = null, again = false, lastAt = -Infinity, lastMe;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readArenaReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(ARENA_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => live(arenaKeptReceipt(e)));
  }
  const keep = (list) => { memory = list; try { store?.set(ARENA_CLAIMS_KEY, list); } catch { } };

  // A flush asked for while one runs reruns when it finishes.
  function flush() {
    if (running) { again = true; return running; }
    running = run().finally(() => { running = null; if (again) { again = false; void flush(); } });
    return running;
  }
  async function run() {
    lastAt = nowMs();
    let recorded = 0;
    {
      const list = kept();
      keep(list);
      const mine = me();
      for (const e of list) {
        const r = arenaKeptReceipt(e);
        if (!arenaReceiptIsMine(live(r), mine)) continue;
        let answer;
        try { answer = await claim(r, typeof e === 'string' ? null : e.c ?? null, typeof e === 'string' ? null : e.n ?? null); } catch { answer = { ok: false, error: 'offline' }; }
        if (answer?.ok && answer.data?.recorded === true) { recorded++; onCounted(answer.data); }
        else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(r)) { guestSaid.add(r); onGuest(); }
        if (answer?.ok && answer.data?.renown) onRenown(answer.data);
        if (arenaClaimVerdict(answer) === 'done') { settled.add(r); keep(kept().filter((k) => arenaKeptReceipt(k) !== r)); }
      }
    }
    return recorded;
  }
  async function idle() { while (running) await running.catch(() => 0); }
  const ladderKept = () => { const mine = me(); return kept().some((e) => { const c = live(arenaKeptReceipt(e)); return !!c && arenaReceiptIsMine(c, mine) && c.a === 'l' && typeof c.z === 'string'; }); };

  return {
    add(r) {
      const c = live(r);
      if (!c || settled.has(r)) return false;
      const list = kept();
      // The relay can resend a bout's receipt after a reconnect, so entries are matched by bout id.
      if (!list.some((k) => arenaKeptReceipt(k) === r || readArenaReceipt(arenaKeptReceipt(k))?.j === c.j)) keep([...list, arenaKeptEntry(r, character(), name())].slice(-ARENA_CLAIMS_MAX));
      void flush();
      return true;
    },
    tick() {
      if (running) return false;
      const t = nowMs(), due = t - lastAt >= ARENA_CLAIM_RETRY_MS;
      const mine = me(), signedIn = mine !== lastMe;
      lastMe = mine;
      if (!signedIn && !due) return false;
      if (!kept().some((e) => arenaReceiptIsMine(live(arenaKeptReceipt(e)), mine))) { lastAt = t; return false; }
      void flush();
      return true;
    },
    flush,
    idle,
    ladderKept,
    kept,
  };
}
