// @ts-check
// A hidden boss's kill receipts, carried from the relay to the account service (server-account/src/bestiary.js
// claimBoss) as Engine Fall's are (net/engineFall/engineClaims.js): kept in storage until the service has answered for
// good, retried on a slow beat, and each answer told in a line. Card: tools/codex/cards/bestiary-boss-receipts.md.
import { readBossReceipt } from '../net/bestiary/bossReceipt.js';
import { t } from '../ui/textManager.js';
import { registry } from './registry.js';

/** The words for a kill that took nothing: a boss's own lock in hours, else the week. @param {string} slug @param {string} name */
const noneText = (slug, name) => { const a = registry.bySlug(slug)?.boss?.rewards?.againS; return Number.isInteger(a) ? BOSS_CLAIM_TEXT.noneHours(name, Math.round(a / 3600)) : BOSS_CLAIM_TEXT.none(name); };

export const BOSS_CLAIMS_KEY = 'bestiary.claims';
export const BOSS_CLAIMS_MAX = 16;
export const BOSS_CLAIM_RETRY_MS = 10 * 60 * 1000;
/** Refusals a later try can mend: a clock or a verify that threw. Anything else the service said is final. */
export const BOSS_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

export const BOSS_CLAIM_TEXT = Object.freeze({
  exclusive: (/** @type {string} */ name) => t('bestiary.claim.exclusive', 'Your first kill of {name}. Its rewards are yours.', { name }),
  ordinary: (/** @type {string} */ name) => t('bestiary.claim.ordinary', 'You killed {name} again. Its ordinary spoils are yours.', { name }),
  none: (/** @type {string} */ name) => t('bestiary.claim.none', '{name} drops no more spoils for you until a week after your last claim.', { name }),
  // a boss with its own repeat lock (its file's `rewards.againS`), in whole hours
  noneHours: (/** @type {string} */ name, /** @type {number} */ hours) => t('bestiary.claim.noneHours', '{name} drops no more spoils for you until {hours} hours after your last claim.', { name, hours }),
  guest: () => t('bestiary.claim.guest', 'This kill is not saved yet. Add a username within a week to keep it.'),
});

/** @param {any} answer @returns {'done'|'keep'} */
export function bossClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'not-yours') return 'done';
  return answer?.error === 'receipt' && !BOSS_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

/**
 * @param {{ claim: (receipt: string) => Promise<any>, me: () => string|null, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   say?: (text: string) => void, nameOf?: (slug: string) => string, onSpoils?: (data: any) => void, nowS?: () => number, nowMs?: () => number }} deps
 */
export function createBossClaims({ claim, me, store = null, say = () => {}, nameOf = (s) => s, onSpoils = () => {}, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now() }) {
  let busy = false, again = false, lastAt = -Infinity, guestSaid = false;
  /** @type {string[]} */
  let memory = [];
  const live = (/** @type {unknown} */ r) => { const c = readBossReceipt(r); return c && c.signed && c.exp > nowS() ? c : null; };
  function kept() {
    let v;
    try { v = store ? store.get(BOSS_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((r) => live(r));
  }
  const keep = (/** @type {string[]} */ list) => { memory = list; try { store?.set(BOSS_CLAIMS_KEY, list); } catch { /* memory holds it */ } };

  async function flush() {
    if (busy) { again = true; return; }
    busy = true;
    lastAt = nowMs();
    try {
      const list = kept();
      keep(list);
      const mine = me();
      for (const r of list) {
        const c = live(r);
        if (!c || !mine || c.s !== mine) continue;
        let answer;
        try { answer = await claim(r); } catch { answer = { ok: false, error: 'offline' }; }
        const d = answer?.ok ? answer.data : null;
        if (d?.ok === true && !d.again) {
          say(d.spoils === 'exclusive' ? BOSS_CLAIM_TEXT.exclusive(nameOf(c.b)) : d.spoils === 'ordinary' ? BOSS_CLAIM_TEXT.ordinary(nameOf(c.b)) : noneText(c.b, nameOf(c.b)));
          try { onSpoils(d); } catch (e) { console.warn('[bestiary] spoils hook', e?.message ?? e); }
        } else if (d?.why === 'guest' && !guestSaid) { guestSaid = true; say(BOSS_CLAIM_TEXT.guest()); }
        if (bossClaimVerdict(answer) === 'done') keep(kept().filter((k) => k !== r));
      }
    } finally { busy = false; }
    if (again) { again = false; await flush(); }
  }

  return {
    /** A receipt the relay handed: kept, then claimed. @param {string} r */
    add(r) {
      if (!live(r)) return false;
      const list = kept();
      if (!list.includes(r)) keep([...list, r].slice(-BOSS_CLAIMS_MAX));
      void flush();
      return true;
    },
    /** A slow beat: what is still kept is tried again. */
    tick() { if (!busy && nowMs() - lastAt >= BOSS_CLAIM_RETRY_MS && kept().length) void flush(); },
    flush,
    pending: () => kept().length,
  };
}
