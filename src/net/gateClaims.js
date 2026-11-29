// @ts-check
import { readReceipt } from './gateReceipt.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const GATE_CLAIMS_KEY = 'wb5.gateClaims';
export const GATE_CLAIMS_MAX = 14;
export const GATE_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const GATE_ME_POLL_MS = 1000;

export const GATE_CLAIM_TEXT = Object.freeze({
  recorded: (n) => `Breach recorded. Breaches closed: ${n}.`,
  rite: 'Rite recorded.',
  guest: 'Breach not recorded. Add a username within a week to keep it.',
  guestRite: 'Rite not recorded. Add a username within a week to keep it.',
});

export const GATE_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function gateClaimVerdict(answer, claims = null) {
  if (answer?.ok) {
    if (answer.data?.why === 'guest') return 'keep';
    if (claims?.r === 1 && !Number.isSafeInteger(answer.data?.stones)) return 'keep';
    return 'done';
  }
  if (claims?.x === 'rite' && answer?.error === 'receipt' && answer.why === 'claims') return 'keep';
  return answer?.error === 'receipt' && !GATE_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

export function gateRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.closed) || rec.closed < 0) return null;
  return rec.closed > 0 ? String(rec.closed) : 'None yet';
}

/** @param {{ claim: (receipt: string) => Promise<any>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void, onClosed?: (closed: number) => void, me?: () => (string|null), onMarks?: (marks: any, data?: any) => (string|string[]|null), }} deps `claim` is net/accountClient.js accountGates' - `{ ok, data }` or `{ ok: false, error, why? }`, never a */
export function createGateClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onClosed = () => {}, me = () => null, onMarks = () => null }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(GATE_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((r) => live(r));
  }
  const keep = (list) => { memory = list; try { store?.set(GATE_CLAIMS_KEY, list); } catch { } };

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
          const c = readReceipt(r);
          if (c && c.x !== 'rite') noteAct('breach-closed');
          if (c && (c.x === 'rite' || c.r === 1)) noteAct('rite-broken');
          const n = Number.isSafeInteger(answer.data.closed) ? answer.data.closed : null;
          if (n != null) { onClosed(n); say(answer.data.rite === true ? GATE_CLAIM_TEXT.rite : GATE_CLAIM_TEXT.recorded(n)); }
          const marksLine = answer.data.marks || answer.data.deed ? onMarks(answer.data.marks ?? null, answer.data) : null;
          for (const line of Array.isArray(marksLine) ? marksLine : [marksLine]) if (typeof line === 'string' && line) say(line);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(r)) {
          guestSaid.add(r);
          say(live(r)?.x === 'rite' ? GATE_CLAIM_TEXT.guestRite : GATE_CLAIM_TEXT.guest);
        }
        if (gateClaimVerdict(answer, live(r)) === 'done') { settled.add(r); keep(kept().filter((k) => k !== r)); }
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
      if (!list.some((k) => { const o = readReceipt(k); return k === r || (o?.d === c.d && o?.s === c.s); })) keep([...list, r].slice(-GATE_CLAIMS_MAX));
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const t = nowMs(), due = t - lastAt >= GATE_CLAIM_RETRY_MS;
      if (!due && t - meAt < GATE_ME_POLL_MS) return false;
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
