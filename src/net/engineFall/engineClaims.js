// @ts-check
// The relay signs, the account service counts and pays, and this file carries the receipts.
import { readEngineReceipt } from './engineReceipt.js';
import { engineCinders } from './engineFallLaw.js';
import { t } from '../../ui/textManager.js';

export const ENGINE_CLAIMS_KEY = 'engine.claims';
export const ENGINE_CID_RE = /^[0-9a-f]{16}$/;
const mintCid = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
export const ENGINE_CLAIMS_MAX = 24;
export const ENGINE_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const ENGINE_ME_POLL_MS = 1000;
/** Refusals a later try can mend: a clock or a verify that threw. Anything else the service said is final. */
export const ENGINE_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export const ENGINE_CLAIM_TEXT = Object.freeze({
  paid: (/** @type {number} */ n, /** @type {number} */ total) => t('engineFall.claim.paid', '+{n} Star Cinders. You hold {total}.', { n, total }),
  heart: () => t('engineFall.claim.heart', 'A Heart Cinder came out of the ashes.'),
  guest: () => t('engineFall.claim.guest', 'Your cinders are not saved yet. Add a username within a week to keep them.'),
});

/** @param {any} answer @returns {'done'|'keep'} */
export function engineClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'not-yours') return 'done';
  return answer?.error === 'receipt' && !ENGINE_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

/** @param {{ claim: (receipt: string, cid: string) => Promise<any>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void, onPaid?: (data: any) => void, me?: () => (string|null), cid?: () => string }} deps */
export function createEngineClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onPaid = () => {}, me = () => null, cid = mintCid }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set();
  let guestSaid = false;
  const live = (/** @type {unknown} */ r) => { const c = typeof r === 'string' ? readEngineReceipt(r) : null; const now = nowS(); return c && c.signed && (now == null || c.exp > now) ? c : null; };
  const entry = (/** @type {any} */ e) => (e && typeof e === 'object' && live(e.r) && typeof e.cid === 'string' && ENGINE_CID_RE.test(e.cid) ? e : null);
  /** @type {Array<{ r: string, cid: string }>} */
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(ENGINE_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (/** @type {any[]} */ list) => { memory = list; try { store?.set(ENGINE_CLAIMS_KEY, list); } catch { } };

  async function flush() {
    if (busy) { again = true; return 0; }
    busy = true;
    lastAt = nowMs();
    let paid = 0;
    try {
      const list = kept();
      keep(list);
      const mine = me();
      for (const e of list) {
        if (!mine || live(e.r)?.s !== mine) continue;
        let answer;
        try { answer = await claim(e.r, e.cid); } catch { answer = { ok: false, error: 'offline' }; }
        const d = answer?.ok ? answer.data : null;
        if (d?.ok === true) {
          paid++;
          try { onPaid(d); } catch (err) { console.warn('[engine] claim hook', err?.message ?? err); }
          const c = live(e.r);
          say(ENGINE_CLAIM_TEXT.paid(c ? engineCinders({ waves: c.w, boss: c.b === 1 }) : 0, Number.isSafeInteger(d.cinders) ? d.cinders : 0));
          if (d.heart === true) say(ENGINE_CLAIM_TEXT.heart());
        } else if (d?.why === 'guest') { if (!guestSaid) { guestSaid = true; say(ENGINE_CLAIM_TEXT.guest()); } }
        else if (d?.why === 'claimed') { try { onPaid(d); } catch (err) { console.warn('[engine] claim hook', err?.message ?? err); } }
        if (engineClaimVerdict(answer) === 'done') { settled.add(e.r); keep(kept().filter((k) => k.r !== e.r)); }
      }
    } finally { busy = false; }
    if (again) { again = false; void flush(); }
    return paid;
  }

  return {
    /** @param {string} r */
    add(r) {
      const c = live(r);
      if (!c || settled.has(r)) return false;
      const list = kept();
      if (!list.some((k) => { const o = readEngineReceipt(k.r); return k.r === r || (o?.n === c.n && o?.s === c.s); })) {
        keep([...list, { r, cid: cid() }].slice(-ENGINE_CLAIMS_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const now = nowMs(), due = now - lastAt >= ENGINE_CLAIM_RETRY_MS;
      if (!due && now - meAt < ENGINE_ME_POLL_MS) return false;
      meAt = now;
      const mine = me(), signedIn = mine !== lastMe;
      lastMe = mine;
      if (!signedIn && !due) return false;
      if (!kept().some((e) => mine && live(e.r)?.s === mine)) { lastAt = nowMs(); return false; }
      void flush();
      return true;
    },
    flush,
    kept,
  };
}
