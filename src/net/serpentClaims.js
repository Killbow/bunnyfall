// @ts-check
import { readSerpentReceipt } from './serpentReceipt.js';
import { serpentBossById } from './serpentLaw.js';
import { t } from '../ui/textManager.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const SERPENT_CLAIMS_KEY = 'serpent1.claims';
export const SERPENT_SETTLED_KEY = 'serpent1.settled';
export const SERPENT_SETTLED_MAX = 32;
export const SERPENT_CID_RE = /^[0-9a-f]{16}$/;
const mintCid = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const settledKeyOf = (c) => `${c.d}|${c.s}`;
// Kept below SPOILS_SPENT_MAX (worldEvents/spoilsPool.js), so offered receipts never outlive the spent memory.
export const SERPENT_CLAIMS_MAX = 24;
export const SERPENT_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const SERPENT_ME_POLL_MS = 1000;

export const SERPENT_CLAIM_TEXT = Object.freeze({
  recorded: (n, xp, boss) => `The Bay will remember ${boss.name}'s fall. Serpents slain: ${n}.${xp > 0 ? ` +${xp} toward your Renown.` : ''}`,
  guest: 'This serpent is not on your record yet: only registered accounts keep one. Add a username this week and it counts.',
  title: () => t('serpent.honour.title', 'The Bay names you Coilbreaker.'),
  aura: () => t('serpent.honour.aura', 'The Maelstrom turns about you.'),
});

export const SERPENT_HONOUR_KEYS = Object.freeze({ title: 'coilbreaker', aura: 'maelstrom' });

export const SERPENT_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export function serpentClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'renown-character') return 'done';
  return answer?.error === 'receipt' && !SERPENT_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

export function serpentRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.slain) || rec.slain < 0) return null;
  return rec.slain > 0 ? String(rec.slain) : 'None yet';
}

/**
 * @param {{
 *   claim: (receipt: string, character: string, name: string|null, cid: string) => Promise<any>,
 *   store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void,
 *   onRecorded?: (data: any, entry: { r: string, ch: string, nm: string|null, lv: number, cid: string }) => void,
 *   onSpoils?: (entry: { r: string, ch: string, nm: string|null, lv: number, cid: string }, data: any) => (void|Promise<any>),
 *   onMarks?: (data: any) => (string|string[]|null),
 *   me?: () => (string|null), cid?: () => string,
 *   announce?: (kind: 'title'|'aura', key: string) => void,
 * }} deps
 */
export function createSerpentClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onRecorded = () => {}, onSpoils = () => {}, onMarks = () => null, me = () => null, announce = () => {}, cid = mintCid }) {
  let busy = false, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readSerpentReceipt(r) : null; const t = nowS(); return c && c.signed && (t == null || c.e > t) ? c : null; };
  const entry = (e) => (e && typeof e === 'object' && live(e.r) && typeof e.ch === 'string' && e.ch && typeof e.cid === 'string' && SERPENT_CID_RE.test(e.cid) ? e : null);
  const settledHere = () => { let v; try { v = store ? store.get(SERPENT_SETTLED_KEY) : undefined; } catch { v = undefined; } return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []; };
  const markSettled = (c) => { if (!c) return; const list = settledHere().filter((k) => k !== settledKeyOf(c)); try { store?.set(SERPENT_SETTLED_KEY, [...list, settledKeyOf(c)].slice(-SERPENT_SETTLED_MAX)); } catch { } };
  const hear = (fn, ...args) => { try { fn(...args); } catch (e) { console.warn('[serpent] claim hook', e?.message ?? e); } };
  // The hoard grant is awaited: a failure leaves the receipt unsettled, so the next offer asks again.
  const granted = async (fn, ...args) => { try { await fn(...args); return true; } catch (e) { console.warn('[serpent] claim hook', e?.message ?? e); return false; } };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(SERPENT_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (list) => { memory = list; try { store?.set(SERPENT_CLAIMS_KEY, list); } catch { } };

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
        if (answer?.ok && answer.data?.recorded === true) {
          recorded++;
          noteAct('serpent-slain');
          const n = Number.isSafeInteger(answer.data.slain) ? answer.data.slain : null;
          const xp = Number.isSafeInteger(answer.data.renown?.credited) ? answer.data.renown.credited : 0;
          if (n != null) say(SERPENT_CLAIM_TEXT.recorded(n, xp, serpentBossById(live(e.r)?.b)));
          let lines = null;
          try { lines = onMarks(answer.data); } catch (err) { console.warn('[serpent] silver lines', err?.message ?? err); }
          for (const line of Array.isArray(lines) ? lines : [lines]) if (typeof line === 'string' && line) say(line);
          if (answer.data.title === true) say(SERPENT_CLAIM_TEXT.title());
          if (answer.data.aura === true) say(SERPENT_CLAIM_TEXT.aura());
          if (answer.data.titleNew === true) hear(announce, 'title', SERPENT_HONOUR_KEYS.title);
          if (answer.data.auraNew === true) hear(announce, 'aura', SERPENT_HONOUR_KEYS.aura);
          hear(onRecorded, answer.data, e);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(e.r)) {
          guestSaid.add(e.r);
          say(SERPENT_CLAIM_TEXT.guest);
        }
        if (given && serpentClaimVerdict(answer) === 'done') { settled.add(e.r); markSettled(live(e.r)); keep(kept().filter((k) => k.r !== e.r)); }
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
      if (!list.some((k) => { const o = readSerpentReceipt(k.r); return k.r === r || (o?.d === c.d && o?.s === c.s); })) {
        const lv = Math.max(1, Math.floor(Number(level) || 1));
        keep([...list, { r, ch: character, nm: typeof name === 'string' ? name : null, lv, cid: cid() }].slice(-SERPENT_CLAIMS_MAX));
      }
      void flush();
      return true;
    },
    tick() {
      if (busy) return false;
      const t = nowMs(), due = t - lastAt >= SERPENT_CLAIM_RETRY_MS;
      if (!due && t - meAt < SERPENT_ME_POLL_MS) return false;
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
