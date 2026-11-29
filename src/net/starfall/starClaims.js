// @ts-check
// The relay signs, the account service counts and pays, and this file carries the receipts.
import { readStarReceipt } from './starReceipt.js';
import { t } from '../../ui/textManager.js';
import { noteAct } from '../../systems/questlines/qlActs.js';
import { heartStar } from '../../systems/starfall/starfallNight.js';

export const STAR_CLAIMS_KEY = 'star7.claims';
export const STAR_ACTS_KEY = 'star7.acts';
export const STAR_ACTS_MAX = 64;
export const STAR_SETTLED_KEY = 'star7.settled';
export const STAR_SETTLED_MAX = 64;
export const STAR_CID_RE = /^[0-9a-f]{16}$/;
const mintCid = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const settledKeyOf = (c) => `${c.night}.${c.star}|${c.s}`;
// Stays under SPOILS_SPENT_MAX in src/worldEvents/spoilsPool.js so re-offered receipts never outlive it.
export const STAR_CLAIMS_MAX = 24;
export const STAR_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const STAR_ME_POLL_MS = 1000;

export const STAR_CLAIM_TEXT = Object.freeze({
  recorded: (n, xp) => (xp > 0
    ? t('starfall.claim.recordedXp', 'Star recorded. Stars held: {n}. +{xp} toward your Renown.', { n, xp })
    : t('starfall.claim.recorded', 'Star recorded. Stars held: {n}.', { n })),
  guest: () => t('starfall.claim.guest', 'Star not recorded. Add a username within a week to keep it.'),
  dayFull: () => t('starfall.claim.dayFull', 'You have held enough stars for today.'),
});

export const STAR_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function starClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'renown-character') return 'done';
  return answer?.error === 'receipt' && !STAR_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

export function starRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.held) || rec.held < 0) return null;
  return rec.held > 0 ? String(rec.held) : t('starfall.claim.noneYet', 'None yet');
}

/** @param {{ claim: (receipt: string, character: string, name: string|null, cid: string) => Promise<any>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void, onRecorded?: (data: any, entry: { r: string, ch: string, nm: string|null, lv: number, cid: string }) => void, onSpoils?: (entry: { r: string, ch: string, nm: string|null, lv: number, cid: string }, data: any) => (void|Promise<any>), onMarks?: (data: any) => (string|string[]|null), me?: () => (string|null), who?: () => (string|null), cid?: () => string, }} deps */
export function createStarClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onRecorded = () => {}, onSpoils = () => {}, onMarks = () => null, me = () => null, who = () => null, cid = mintCid }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  let dayFullSaid = false;
  const live = (r) => { const c = typeof r === 'string' ? readStarReceipt(r) : null; const now = nowS(); return c && c.signed && (now == null || c.e > now) ? c : null; };
  const entry = (e) => (e && typeof e === 'object' && live(e.r) && typeof e.ch === 'string' && e.ch && typeof e.cid === 'string' && STAR_CID_RE.test(e.cid) ? e : null);
  const settledHere = () => { let v; try { v = store ? store.get(STAR_SETTLED_KEY) : undefined; } catch { v = undefined; } return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []; };
  const markSettled = (c) => { if (!c) return; const list = settledHere().filter((k) => k !== settledKeyOf(c)); try { store?.set(STAR_SETTLED_KEY, [...list, settledKeyOf(c)].slice(-STAR_SETTLED_MAX)); } catch { } };
  const hear = (fn, ...args) => { try { fn(...args); } catch (e) { console.warn('[star] claim hook', e?.message ?? e); } };
  // onSpoils is awaited: a grant that fails leaves the receipt unsettled, so the next offer asks again.
  const granted = async (fn, ...args) => { try { await fn(...args); return true; } catch (e) { console.warn('[star] claim hook', e?.message ?? e); return false; } };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(STAR_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (list) => { memory = list; try { store?.set(STAR_CLAIMS_KEY, list); } catch { } };
  const mark = (e, lost) => { e.lost = lost; keep(kept().map((k) => (k.r === e.r ? { ...k, lost } : k))); };

  let owedMemory = [];
  function owed() {
    let v;
    try { v = store ? store.get(STAR_ACTS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? owedMemory : []).filter((o) => o && typeof o.ch === 'string' && o.ch);
  }
  const keepOwed = (list) => { owedMemory = list; try { store?.set(STAR_ACTS_KEY, list); } catch { } };
  const noteStar = (heart) => { noteAct('star-held'); if (heart) noteAct('heart-star-held'); };
  function owe(e) {
    const c = readStarReceipt(e.r);
    const heart = !!c && heartStar(c.night, c.star);
    const ch = who();
    if (ch && ch === e.ch) { noteStar(heart); return; }
    keepOwed([...owed(), { ch: e.ch, h: heart ? 1 : 0 }].slice(-STAR_ACTS_MAX));
  }
  function payOwed() {
    const ch = who();
    if (!ch) return false;
    const list = owed(), i = list.findIndex((o) => o.ch === ch);
    if (i < 0) return false;
    keepOwed(list.filter((_, j) => j !== i));
    noteStar(list[i].h === 1);
    return true;
  }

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
        const given = answer?.ok && answer.data?.spoils === true ? await granted(onSpoils, e, answer.data) : true;
        const counted = answer?.ok && answer.data?.recorded === true;
        const found = !counted && answer?.ok && answer.data?.why === 'claimed' && answer.data?.own === true && e.lost === true;
        if (counted || found) {
          recorded++;
          owe(e);
          const n = Number.isSafeInteger(answer.data.held) ? answer.data.held : null;
          const xp = Number.isSafeInteger(answer.data.renown?.credited) ? answer.data.renown.credited : 0;
          if (n != null) say(STAR_CLAIM_TEXT.recorded(n, xp));
          let lines = null;
          if (counted) { try { lines = onMarks(answer.data); } catch (err) { console.warn('[star] silver lines', err?.message ?? err); } }
          for (const line of Array.isArray(lines) ? lines : [lines]) if (typeof line === 'string' && line) say(line);
          hear(onRecorded, answer.data, e);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(e.r)) {
          guestSaid.add(e.r);
          say(STAR_CLAIM_TEXT.guest());
        } else if (answer?.ok && answer.data?.why === 'day-full' && !dayFullSaid) {
          dayFullSaid = true;
          say(STAR_CLAIM_TEXT.dayFull());
        }
        // An attempt with no answer and no refusal from the service may have landed, so the entry is marked lost.
        const unheard = !answer?.ok && answer?.error !== 'no-session' && !(answer?.status >= 400 && answer?.status < 500);
        if (unheard !== !!e.lost && (unheard || answer?.ok)) mark(e, unheard);
        if (given && starClaimVerdict(answer) === 'done') { settled.add(e.r); markSettled(live(e.r)); keep(kept().filter((k) => k.r !== e.r)); }
      }
    } finally { busy = false; }
    if (again) { again = false; void flush(); }
    return recorded;
  }

  return {
    add(r, character, name = null, level = 1) {
      const c = live(r);
      if (!c || settled.has(r) || settledHere().includes(settledKeyOf(c)) || typeof character !== 'string' || !character) return false;
      const list = kept();
      if (!list.some((k) => { const o = readStarReceipt(k.r); return k.r === r || (o?.night === c.night && o?.star === c.star && o?.s === c.s); })) {
        const lv = Math.max(1, Math.floor(Number(level) || 1));
        keep([...list, { r, ch: character, nm: typeof name === 'string' ? name : null, lv, cid: cid() }].slice(-STAR_CLAIMS_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const now = nowMs(), due = now - lastAt >= STAR_CLAIM_RETRY_MS;
      if (!due && now - meAt < STAR_ME_POLL_MS) return false;
      meAt = now;
      payOwed();
      const mine = me(), signedIn = mine !== lastMe;
      lastMe = mine;
      if (!signedIn && !due) return false;
      if (!kept().some((e) => mine && live(e.r)?.s === mine)) { lastAt = nowMs(); return false; }
      void flush();
      return true;
    },
    flush,
    kept,
    owed,
  };
}
