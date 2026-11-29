// @ts-check
// Carries relay-signed raid receipts to the account service and keeps each until an answer settles it.
// Each saved receipt has this device's claim id, and only the first claim for a raid and account
// is answered with spoils.
import { readRaidReceipt } from './raidReceipt.js';

export const RAID_CLAIMS_KEY = 'raid4.raidClaims';
export const RAID_SETTLED_KEY = 'raid4.raidSettled';
export const RAID_SETTLED_MAX = 64;
export const RAID_CID_RE = /^[0-9a-f]{16}$/;
const mintCid = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const settledKeyOf = (c) => `${c.w}|${c.s}`;
export const RAID_CLAIMS_MAX = 24;
export const RAID_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const RAID_ME_POLL_MS = 1000;

export const RAID_CLAIM_TEXT = Object.freeze({
  recorded: (n, xp) => `The town will remember you. Towns defended: ${n}.${xp > 0 ? ` +${xp} toward your Renown.` : ''}`,
  guest: 'This town is not on your record yet: only registered accounts keep one. Add a username this week and it counts.',
  dayFull: 'You have been counted for every raid one day allows.',
});

export const RAID_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function raidClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'renown-character') return 'done';
  return answer?.error === 'receipt' && !RAID_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

export function raidRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.defended) || rec.defended < 0) return null;
  return rec.defended > 0 ? String(rec.defended) : 'None yet';
}

/**
 * @param {{
 *   claim: (receipt: string, character: string, name: string|null, cid: string) => Promise<any>,
 *   store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void,
 *   onRecorded?: (data: any, entry: { r: string, ch: string, nm: string|null, lv: number, cid: string, hd?: boolean }) => void,
 *   onSpoils?: (entry: { r: string, ch: string, nm: string|null, lv: number, cid: string, hd?: boolean }, data: any) => void,
 *   onMarks?: (data: any) => (string|string[]|null),
 *   me?: () => (string|null), cid?: () => string,
 * }} deps
 */
export function createRaidClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onRecorded = () => {}, onSpoils = () => {}, onMarks = () => null, me = () => null, cid = mintCid }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  let dayFullSaid = false;
  const live = (r) => { const c = typeof r === 'string' ? readRaidReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  const entry = (e) => (e && typeof e === 'object' && live(e.r) && typeof e.ch === 'string' && e.ch && typeof e.cid === 'string' && RAID_CID_RE.test(e.cid) ? e : null);
  const settledHere = () => { let v; try { v = store ? store.get(RAID_SETTLED_KEY) : undefined; } catch { v = undefined; } return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []; };
  const markSettled = (c) => { if (!c) return; const list = settledHere().filter((k) => k !== settledKeyOf(c)); try { store?.set(RAID_SETTLED_KEY, [...list, settledKeyOf(c)].slice(-RAID_SETTLED_MAX)); } catch { } };
  const hear = (fn, ...args) => { try { fn(...args); } catch (e) { console.warn('[raid] claim hook', e?.message ?? e); } };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(RAID_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (list) => { memory = list; try { store?.set(RAID_CLAIMS_KEY, list); } catch { } };

  async function flush() {
    if (busy) { again = true; return 0; }
    busy = true;
    lastAt = nowMs();
    let recorded = 0;
    try {
      const list = kept();
      keep(list);
      const mine = me();
      for (const e of list) {
        if (!mine || live(e.r)?.s !== mine) continue;
        let answer;
        try { answer = await claim(e.r, e.ch, e.nm ?? null, e.cid); } catch { answer = { ok: false, error: 'offline' }; }
        if (answer?.ok && answer.data?.spoils === true) hear(onSpoils, e, answer.data);
        if (answer?.ok && answer.data?.recorded === true) {
          recorded++;
          const n = Number.isSafeInteger(answer.data.defended) ? answer.data.defended : null;
          const xp = Number.isSafeInteger(answer.data.renown?.credited) ? answer.data.renown.credited : 0;
          if (n != null) say(RAID_CLAIM_TEXT.recorded(n, xp));
          let lines = null;
          try { lines = onMarks(answer.data); } catch (err) { console.warn('[raid] silver lines', err?.message ?? err); }
          for (const line of Array.isArray(lines) ? lines : [lines]) if (typeof line === 'string' && line) say(line);
          hear(onRecorded, answer.data, e);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(e.r)) {
          guestSaid.add(e.r);
          say(RAID_CLAIM_TEXT.guest);
        } else if (answer?.ok && answer.data?.why === 'day-full' && !dayFullSaid) {
          dayFullSaid = true;
          say(RAID_CLAIM_TEXT.dayFull);
        }
        if (raidClaimVerdict(answer) === 'done') { settled.add(e.r); markSettled(live(e.r)); keep(kept().filter((k) => k.r !== e.r)); }
      }
    } finally { busy = false; }
    if (again) { again = false; void flush(); }
    return recorded;
  }

  return {
    add(r, character, name = null, level = 1, held = false) {
      const c = live(r);
      if (!c || settled.has(r) || settledHere().includes(settledKeyOf(c)) || typeof character !== 'string' || !character) return false;
      const list = kept();
      if (!list.some((k) => { const o = readRaidReceipt(k.r); return k.r === r || (o?.w === c.w && o?.s === c.s); })) {
        const lv = Math.max(1, Math.floor(Number(level) || 1));
        keep([...list, { r, ch: character, nm: typeof name === 'string' ? name : null, lv, cid: cid(), hd: held === true }].slice(-RAID_CLAIMS_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const t = nowMs(), due = t - lastAt >= RAID_CLAIM_RETRY_MS;
      if (!due && t - meAt < RAID_ME_POLL_MS) return false;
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
