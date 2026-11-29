// @ts-check
import { readKetchReceipt } from './ketchReceipt.js';
import { noteAct } from '../../systems/questlines/qlActs.js';
import { t } from '../../ui/textManager.js';

export const KT_CLAIMS_KEY = 'kt.ketchClaims';
export const KT_CID_RE = /^[0-9a-f]{16}$/;
const mintCid = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
export const KT_CLAIMS_MAX = 8;
export const KT_CLAIMS_ALL_MAX = 64;
export const KT_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const KT_ME_POLL_MS = 1000;
export const KT_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export const KT_CLAIM_TEXT = Object.freeze({
  recorded: (n) => t('ketch.claim.recorded', 'You claim your share for the voyage. Voyages sailed: {n}.', { n }),
  get taken() { return t('ketch.claim.taken', 'You already took a share this voyage with another crew. Each voyage pays one share.'); },
});

export function ketchClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.guest === true && answer.data?.recorded !== true && answer.data?.why !== 'taken' && answer.data?.why !== 'claimed' ? 'keep' : 'done';
  return answer?.error === 'receipt' && !KT_CLAIM_MENDABLE.includes(answer.why) ? 'done' : answer?.error === 'not-yours' ? 'done' : 'keep';
}
export function ketchRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.sailed) || rec.sailed < 0) return null;
  return rec.sailed > 0 ? String(rec.sailed) : t('ketch.claim.none', 'None yet');
}

/** @param {{ claim: (receipt: string, cid: string) => Promise<any>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void, me?: () => (string|null), paid?: (claims: any, answer: any) => void, cid?: () => string, }} deps */
export function createKetchClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, me = () => null, paid = () => {}, cid = mintCid }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readKetchReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  const entry = (e) => (e && typeof e === 'object' && live(e.r) && typeof e.cid === 'string' && KT_CID_RE.test(e.cid) ? e : null);
  let memory = [];
  /** @returns {Array<{ r: string, cid: string, a?: number }>} */
  function kept() {
    let v;
    try { v = store ? store.get(KT_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (list) => { memory = list; try { store?.set(KT_CLAIMS_KEY, list); } catch { } };

  async function flush() {
    if (busy) { again = true; return 0; }
    busy = true;
    lastAt = nowMs();
    let n = 0;
    try {
      const list = kept();
      keep(list);
      const mine = me();
      for (const e of list) {
        const { r } = e, c = live(r);
        if (!mine || c?.s !== mine) continue;
        let answer;
        try { answer = await claim(r, e.cid); } catch { answer = { ok: false, error: 'offline' }; }
        const d = answer?.ok ? answer.data ?? {} : null;
        if (d?.recorded === true) { n++; if (Number.isSafeInteger(d.sailed)) say(KT_CLAIM_TEXT.recorded(d.sailed)); }
        if (d && d.share === true) {
          // The act flag is saved before the act is noted, so a retried claim cannot note it twice.
          if (!kept().find((k) => k.r === r)?.a) { keep(kept().map((k) => (k.r === r ? { ...k, a: 1 } : k))); noteAct('warden-felled'); }
          try { paid(c, d); } catch (err) { console.warn('[kt] spoils', err?.message ?? err); }
        } else if (d && d.why === 'taken') say(KT_CLAIM_TEXT.taken);
        if (ketchClaimVerdict(answer) === 'done') { settled.add(r); keep(kept().filter((k) => k.r !== r)); }
      }
    } finally { busy = false; }
    if (again) { again = false; void flush(); }
    return n;
  }
  return {
    add(r) {
      const c = live(r);
      if (!c || settled.has(r)) return false;
      const list = kept();
      if (!list.some((k) => { const o = readKetchReceipt(k.r); return k.r === r || (o?.d === c.d && o?.s === c.s && o?.o === c.o); })) {
        const theirs = list.filter((k) => readKetchReceipt(k.r)?.s === c.s);
        const drop = theirs.length >= KT_CLAIMS_MAX ? theirs[0] : null;
        keep([...list.filter((k) => k !== drop), { r, cid: cid() }].slice(-KT_CLAIMS_ALL_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const t = nowMs(), due = t - lastAt >= KT_CLAIM_RETRY_MS;
      if (!due && t - meAt < KT_ME_POLL_MS) return false;
      meAt = t;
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
