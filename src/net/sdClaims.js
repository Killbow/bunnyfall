// @ts-check
import { readSdReceipt } from './sdReceipt.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const SD_CLAIMS_KEY = 'sd9.sdClaims';
export const SD_CLAIMS_MAX = 96;
export const SD_CLAIMS_ALL_MAX = 256;
export const SD_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const SD_ME_POLL_MS = 1000;

export const SD_CLAIM_TEXT = Object.freeze({
  recorded: (n) => `The Hour is broken. Hours broken: ${n}.`,
  title: 'The Hour names you Hourbreaker.',
  aura: 'You earn the Turning Hour aura.',
  guest: 'Hour not recorded. Add a username within a week to keep it.',
});

export const SD_HONOUR_KEYS = Object.freeze({ title: 'hourbreaker', aura: 'turninghour' });

// A receipt refusal the service can mend keeps the receipt; any other receipt refusal lets it go.
export const SD_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function sdClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  return answer?.error === 'receipt' && !SD_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

export function sdRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.broken) || rec.broken < 0) return null;
  return rec.broken > 0 ? String(rec.broken) : 'None yet';
}

/**
 * @param {{
 *   claim: (receipt: string) => Promise<any>,
 *   store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void, onBroken?: (broken: number) => void,
 *   me?: () => (string|null), announce?: (kind: 'title'|'aura', key: string) => any,
 * }} deps
 */
export function createSdClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onBroken = () => {}, me = () => null, announce = () => {} }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readSdReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(SD_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((r) => live(r));
  }
  const keep = (list) => { memory = list; try { store?.set(SD_CLAIMS_KEY, list); } catch { } };

  async function flush() {
    if (busy) { again = true; return 0; }
    busy = true;
    lastAt = nowMs();
    let recorded = 0;
    try {
      const list = kept();
      keep(list);
      const mine = me();
      for (const r of list) {
        if (!mine || live(r)?.s !== mine) continue;
        let answer;
        try { answer = await claim(r); } catch { answer = { ok: false, error: 'offline' }; }
        if (answer?.ok && answer.data?.recorded === true) {
          recorded++;
          noteAct('hour-broken');
          const n = Number.isSafeInteger(answer.data.broken) ? answer.data.broken : null;
          if (n != null) { onBroken(n); say(SD_CLAIM_TEXT.recorded(n)); }
          if (answer.data.title === true) say(SD_CLAIM_TEXT.title);
          if (answer.data.aura === true) say(SD_CLAIM_TEXT.aura);
          if (answer.data.titleNew === true) announce('title', SD_HONOUR_KEYS.title);
          if (answer.data.auraNew === true) announce('aura', SD_HONOUR_KEYS.aura);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(r)) {
          guestSaid.add(r);
          say(SD_CLAIM_TEXT.guest);
        }
        if (sdClaimVerdict(answer) === 'done') { settled.add(r); keep(kept().filter((k) => k !== r)); }
      }
    } finally { busy = false; }
    if (again) { again = false; void flush(); }
    return recorded;
  }

  return {
    add(r) {
      const c = live(r);
      if (!c || settled.has(r)) return false;
      const list = kept();
      if (!list.some((k) => { const o = readSdReceipt(k); return k === r || (o?.d === c.d && o?.s === c.s); })) {
        const theirs = list.filter((k) => readSdReceipt(k)?.s === c.s);
        const drop = theirs.length >= SD_CLAIMS_MAX ? theirs[0] : null;
        keep([...list.filter((k) => k !== drop), r].slice(-SD_CLAIMS_ALL_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const t = nowMs(), due = t - lastAt >= SD_CLAIM_RETRY_MS;
      if (!due && t - meAt < SD_ME_POLL_MS) return false;
      meAt = t;
      const mine = me(), signedIn = mine !== lastMe;
      lastMe = mine;
      if (!signedIn && !due) return false;
      if (!kept().some((r) => mine && live(r)?.s === mine)) { lastAt = nowMs(); return false; }
      void flush();
      return true;
    },
    flush,
    kept,
  };
}
