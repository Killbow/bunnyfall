// @ts-check
import { EG_LAST_WORD_MS, egCountHold, egCountRun } from './egLaw.js';
import { EG_ROLE, EG_FL } from './egBodies.js';

export const EG_GAP_MS = 2000;
export const EG_REJOIN_MS = 180_000;
export const EG_INSTANT_SLACK_MS = 60_000;
// A law stays in EG_LAWS for EG_LAW_KEEP_DAYS days before it may leave.
export const EG_LAW_KEEP_DAYS = 7;
// A breach records the spec law it opened under (`egv`); each law here maps to the day it became the law.
export const EG_LAWS = Object.freeze({ 4: '2026-10-11', 5: '2026-10-12', 6: '2026-10-13', 7: '2026-10-13', 8: '2026-10-15', 9: '2026-10-16', 10: '2026-10-18' });
export const egLawKnown = (/** @type {any} */ v) => Number.isSafeInteger(v) && Object.hasOwn(EG_LAWS, String(v));
export const EG_LIVE_MAX = 64;
export const EG_LIVE_KEY = 'eglive';
export const EG_LIVE_SAID_MS = 2000;
export const EG_LIVE_PATH = '/v1/eg/live';
export const EG_INTERNAL_LIVE = '/internal/eg/live';
export const EG_INTERNAL_STAGE = '/internal/eg/stage';

export const egBetween = (/** @type {any} */ B) => !!B && !B.end && B.wk > 0 && (B.sg === 'closing' || B.sg === 'rest' || B.sg === 'arrive');
const living = (B) => Object.entries(B.mem ?? {}).filter(([, m]) => m.in && m.alive && !m.home);
const KEPT = new Set(['op', 'endAt', 'tk', 'gv', 'hold', 'rc', 'zs', 'co', 'owe', 'rs', 'egv', 'seed']);

/**
 * @param {any} B
 * @param {number} gap
 * @param {number} now
 * @param {((o: any, k: string, v: number) => boolean)|null} [moves]
 */
export function egGiveBack(B, gap, now, moves = null) {
  if (!B || !(gap > 0) || !(B.wk > 0) || B.end) return 0;
  instantsOf(B, now, (o, k, v) => { if (!moves || moves(o, k, v)) o[k] = v + gap; });
  B.gv = (B.gv ?? 0) + gap;
  return gap;
}
function instantsOf(B, now, fn) {
  const lo = B.op - EG_INSTANT_SLACK_MS, hi = now + EG_LAST_WORD_MS, seen = new Set();
  const walk = (o, top) => {
    if (seen.has(o) || Object.isFrozen(o)) return;
    seen.add(o);
    for (const k of Object.keys(o)) {
      if (top && KEPT.has(k)) continue;
      const v = o[k];
      if (typeof v === 'number') { if (v >= lo && v <= hi) fn(o, k, v); }
      else if (v && typeof v === 'object') walk(v, false);
    }
  };
  walk(B, true);
}
/**
 * @param {any} B
 * @param {number} at
 * @param {number} now
 * @returns {number[]}
 */
function holdFind(B, at, now) {
  const f = new Set();
  instantsOf(B, now, (_o, _k, v) => { if (v > at) f.add(v); });
  return [...f].sort((a, b) => a - b);
}

/**
 * @param {any} B
 * @param {number} now
 * @param {number} [voidBefore]
 * @returns {'void'|'hold'|'gave'|null}
 */
export function egResume(B, now, voidBefore = 0) {
  if (!B || B.end) return null;
  if (!egLawKnown(B.egv) || egForceVoided(B, voidBefore)) return 'void';
  if (!(B.wk > 0)) { B.tk = now; return null; }
  const last = Number.isFinite(B.tk) && B.tk <= now ? B.tk : now;
  if (B.hold) return 'hold';
  if (egBetween(B)) { egHoldBegin(B, last, now); return 'hold'; }
  B.tk = now;
  return now - last > EG_GAP_MS && egGiveBack(B, now - last, now) > 0 ? 'gave' : null;
}
/**
 * @param {any} B
 * @param {number} at
 * @param {number} now
 */
export function egHoldBegin(B, at, now) {
  const ran = B.cnt?.at > 0 ? 1 : 0;
  if (B.cnt) B.cnt = egCountHold(B.cnt, at);
  B.hold = { at, until: now + EG_REJOIN_MS, ran, f: holdFind(B, at, now) };
}
/**
 * @param {any} B
 * @param {number} now
 * @param {Set<string>} present
 */
export function egHoldDone(B, now, present) {
  if (!B?.hold) return true;
  if (now >= B.hold.until) return true;
  const L = living(B);
  return !L.length || L.every(([sub]) => present.has(sub));
}
/**
 * @param {any} B
 * @param {number} now
 */
export function egRelease(B, now) {
  const h = B?.hold;
  if (!h) return 0;
  B.hold = null;
  const found = Array.isArray(h.f) ? new Set(h.f) : null;
  const gap = egGiveBack(B, Math.max(0, now - h.at), now, found ? (_o, _k, v) => v <= h.at || found.has(v) : null);
  if (h.ran && B.cnt) B.cnt = egCountRun(B.cnt, now);
  B.tk = now;
  return gap;
}
/**
 * @param {any} B
 * @param {number} now
 */
export function egBeatGap(B, now) {
  const last = B?.tk;
  if (B) B.tk = now;
  return Number.isFinite(last) && now - last > EG_GAP_MS ? egGiveBack(B, now - last, now, (o, k, v) => v <= last || v > now) : 0;
}

// The first 32 bits of HMAC-SHA-256 over sub|R|kind, so a re-woken room mints the same roll again.
/**
 * @param {string} rs
 * @param {string} sub
 * @param {number} R
 * @param {string} kind
 * @param {SubtleCrypto} subtle
 */
export async function egReceiptSeed(rs, sub, R, kind, subtle) {
  const raw = new Uint8Array((String(rs).match(/[0-9a-f]{2}/g) ?? []).map((h) => parseInt(h, 16)));
  if (raw.length !== 32) throw new TypeError('egReceiptSeed needs the room\'s 32-byte secret');
  const key = await subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await subtle.sign('HMAC', key, new TextEncoder().encode(`${sub}|${R}|${kind}`)));
  return ((mac[0] << 24) | (mac[1] << 16) | (mac[2] << 8) | mac[3]) >>> 0;
}

export const EG_VOID_MAX_S = 7 * 24 * 3600;
export const EG_DONE_KEY = 'egdone';
export const EG_DONE_MAX = 8;
export const EG_OPEN_HUB_TRIES = 3;
export const EG_INTERNAL_VOID = '/internal/eg/void';
export const EG_INTERNAL_CALLED = '/internal/eg/called';
export const EG_INTERNAL_RCPT = '/internal/eg/rcpt';
export const EG_RC_PREFIX = 'egrc:';
export const egRcKey = (/** @type {string} */ sub) => `${EG_RC_PREFIX}${sub}`;
export const EG_RC_KEEP = 16;
export const EG_RC_TELL_MS = 5000;
export const EG_RC_OWED_MAX = 64;
export const egRcId = (/** @type {any} */ c) => `${c.b}:${c.q}:${Number.isSafeInteger(c.w) ? c.w : 0}`;
/**
 * @param {any} kept
 * @param {Array<{id: string, r: string, e: number, spent?: number}>} add
 * @param {number} nowS
 */
export function egRcFold(kept, add, nowS) {
  const by = new Map();
  for (const x of [...(Array.isArray(kept) ? kept : []), ...add]) {
    if (!x || typeof x.id !== 'string' || !(Number.isSafeInteger(x.e) && x.e > nowS) || (!x.spent && typeof x.r !== 'string')) continue;
    if (by.get(x.id)?.spent) continue;
    by.delete(x.id);
    by.set(x.id, x);
  }
  const all = [...by.values()], held = all.filter((x) => !x.spent).slice(-EG_RC_KEEP), spent = all.filter((x) => x.spent).slice(-EG_RC_KEEP);
  return all.filter((x) => held.includes(x) || spent.includes(x));
}
export const egRcSpent = (/** @type {any} */ kept, /** @type {string} */ id, /** @type {number} */ nowS, /** @type {number} */ e) => egRcFold((Array.isArray(kept) ? kept : []).filter((x) => x?.id !== id), [{ id, spent: 1, e, r: '' }], nowS);
export const egRcLive = (/** @type {any} */ kept, /** @type {number} */ nowS) => (Array.isArray(kept) ? kept : []).filter((x) => x && !x.spent && typeof x.r === 'string' && x.e > nowS).map((x) => x.r);
/**
 * @param {any} done
 * @param {string} ez
 * @param {string} why
 * @param {string|null} r
 * @param {number} nowS
 */
export function egDoneWith(done, ez, why, r, nowS) {
  const z = (Array.isArray(done?.z) ? done.z : []).filter((e) => Array.isArray(e) && e[0] !== ez);
  return { until: nowS + EG_VOID_MAX_S, z: [...z, [ez, why, r ?? '']].slice(-EG_DONE_MAX) };
}
export const egDoneOf = (/** @type {any} */ done, /** @type {string} */ ez) => (Array.isArray(done?.z) ? done.z.find((e) => Array.isArray(e) && e[0] === ez) ?? null : null);
/** @param {any} B */
export const egVoidable = (B) => !!B && !B.end && !B.called && !(B.wk > 0) && !Object.values(B.mem ?? {}).some((m) => m?.in);
// A force deploy stamps EG_VOID_BEFORE (selfhost/upstream-ci/workflows/relay-deploy.yml); older breaches void.
export const egForceVoided = (/** @type {any} */ B, /** @type {number} */ before) => Number.isSafeInteger(before) && before > 0 && !!B && !B.end && B.op < before;

export const EG_BEAT_TRIAL_MS = 250;
export const EG_BEAT_SLOW_MS = 1000;
export const egTrialRuns = (/** @type {any} */ B) => !!B && !B.end && (B.sg === 'trial' || (B.sg === 'closing' && (B.F?.bodies ?? []).some((t) => t.role !== EG_ROLE.obj && t.hp > 0 && !(t.fl & EG_FL.friend) && !(t.fl & EG_FL.fell))));
/**
 * @param {any} B
 * @param {number} now
 * @param {boolean} here
 */
export function egTickAt(B, now, here) {
  if (B.sg === 'wait') return Math.max(now + EG_BEAT_TRIAL_MS, B.su);
  if (here && egTrialRuns(B)) return now + EG_BEAT_TRIAL_MS;
  return B.su > now ? Math.min(now + EG_BEAT_SLOW_MS, Math.max(now + EG_BEAT_TRIAL_MS, B.su)) : now + EG_BEAT_SLOW_MS;
}
