// @ts-check
import { RENOWN_REPORT_MS, RENOWN_COALESCE_MS, RENOWN_XP_REPORT_MAX, renownProgress } from './renown.js';
import { KNIGHT_CITY_WATCH } from '../characters/mobileTypes.js';

export const RENOWN_ASSIST_MS = 30_000;

// Stamps live in a WeakMap because other code streams and saves the enemy record; a field would leak into both.
/** @type {WeakMap<object, { at: number, paid: boolean }>} */
let _struck = new WeakMap();
/** @type {((foe: any) => void)|null} */
let _onKill = null;

export function setRenownKillHandler(fn) { _onKill = typeof fn === 'function' ? fn : null; }

const neverPays = (foe) => foe.mobileType === KNIGHT_CITY_WATCH || foe.entity?.team === 'PlayerAlly' || foe.entity?.mobileTeam === 'PlayerAlly';

export function renownFoeStruck(foe, now = Date.now()) {
  if (!foe || typeof foe !== 'object') return;
  const never = neverPays(foe);
  const e = _struck.get(foe);
  if (e) { e.at = now; if (never) e.paid = true; } else _struck.set(foe, { at: now, paid: never });
}

export function renownStruckAt(foe) {
  const e = foe && typeof foe === 'object' ? _struck.get(foe) : null;
  return e ? e.at : null;
}

export function renownFoeCarry(from, to) {
  if (!from || !to || typeof from !== 'object' || typeof to !== 'object' || from === to) return;
  const e = _struck.get(from);
  if (e) _struck.set(to, { at: e.at, paid: e.paid });
}

export function renownFoeRevived(foe) {
  if (foe && typeof foe === 'object') _struck.delete(foe);
}

export function renownFoeDied(foe, now = Date.now()) {
  const e = foe && typeof foe === 'object' ? _struck.get(foe) : null;
  if (!e || e.paid || !(now - e.at <= RENOWN_ASSIST_MS) || now < e.at) return false;
  e.paid = true;
  try { _onKill?.(foe); } catch (err) { console.error('[renown] a kill could not be counted:', err); }
  return true;
}

export function renownFoeLevel(foe) {
  const l = foe?.streamedLevel ?? foe?.entity?.level ?? foe?.builtLevel;
  return Number.isFinite(l) && l > 0 ? l : 1;
}

export function _resetRenownKillsForTests() { _struck = new WeakMap(); _onKill = null; }

export function renownAnswer(data, sent, said = null) {
  const level = Number.isSafeInteger(data?.level) && data.level >= 1 ? data.level : null;
  const order = typeof data?.order === 'string' && data.order ? data.order : null;
  const announce = level !== null && data?.rose === true && (said === null || level > said) ? level : null;
  const capped = Number.isSafeInteger(data?.credited) && data.credited < sent && !data?.max && !data?.repeat;
  const xp = Number.isSafeInteger(data?.xp) && data.xp >= 0 ? data.xp : null;
  const room = Number.isSafeInteger(data?.room) && data.room >= 0 ? data.room : null;
  return { level, order, announce, capped, xp, room };
}

/**
 * @param {{ xp: number|null, pending: number, room: number|null, capped: boolean, hourLeftMs?: number|null }} o
 */
export function renownReportSoon({ xp, pending, room, capped, hourLeftMs = null }) {
  if (capped) return true;
  if (Number.isFinite(hourLeftMs) && /** @type {number} */ (hourLeftMs) <= RENOWN_REPORT_MS) return true;
  if (!Number.isSafeInteger(xp) || !Number.isSafeInteger(room)) return true;
  const n = Number.isFinite(pending) && pending > 0 ? pending : 0;
  if (n >= /** @type {number} */ (room)) return true;
  const p = renownProgress(/** @type {number} */ (xp));
  return p.need > 0 && n >= p.need - p.into;
}

const PERMANENT = new Set(['renown-character', 'renown-xp', 'renown-full', 'progress-seat', 'trade-held']);

export const RENOWN_BACKOFF_MAX_MS = 15 * 60_000;

export function renownRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = rand(new Uint8Array(8));
  let out = '';
  for (const x of b) out += x.toString(16).padStart(2, '0');
  return out;
}

/**
 * @param {{ report: (c: string, xp: number, name: string|null, rid: string, region?: number|null) => Promise<any>,
 *   leave?: ((c: string, xp: number, name: string|null, rid: string, region?: number|null) => any)|null,
 *   character: () => string|null, name?: () => string|null, earning?: () => boolean, now?: () => number,
 *   onAnswer?: (data: any, sent: number) => void, onStop?: (error: string) => void, rid?: () => string,
 *   region?: () => number|null, soon?: () => boolean }} o
 */
export function createRenownTracker({ report, leave = null, character, name = () => null, earning = () => true, now = () => Date.now(), onAnswer = () => {}, onStop = () => {}, rid = () => renownRid(), region = () => null, soon = () => true }) {
  const pend = new Map();
  const pendingXp = () => { let n = 0; for (const v of pend.values()) n += v; return n; };
  // A held report keeps its id until the service answers, so a retry repeats the same report.
  /** @type {{ character: string, xp: number, rid: string, region: number|null }|null} */
  let held = null;
  let inFlight = false;
  let lastAt = -Infinity;
  let refused = 0;
  let stopped = false;

  const earn = (xp) => {
    if (stopped || !earning()) return 0;
    const n = Number.isFinite(xp) ? Math.max(0, Math.trunc(xp)) : 0;
    if (n > 0) {
      let r = null;
      try { r = region(); } catch { r = null; }
      const k = Number.isSafeInteger(r) && r >= 0 && r <= 61 ? r : null;
      pend.set(k, (pend.get(k) ?? 0) + n);
    }
    return n;
  };

  const mint = (k) => {
    const v = pend.get(k) ?? 0;
    if (!(v > 0)) return null;
    let c = null;
    try { c = character(); } catch { c = null; }
    if (typeof c !== 'string' || !c) return null;
    const xp = Math.min(v, RENOWN_XP_REPORT_MAX);
    let id = null;
    try { id = rid(); } catch { id = null; }
    if (typeof id !== 'string' || !id) return null;
    if (v - xp > 0) pend.set(k, v - xp); else pend.delete(k);
    return { character: c, xp, rid: id, region: k };
  };
  const form = () => {
    if (held) return held;
    const first = [...pend].find(([, v]) => v > 0);
    if (!first) return null;
    held = mint(first[0]);
    return held;
  };

  const soonNow = () => { try { return soon() !== false; } catch { return true; } };
  const waitMs = () => (refused ? Math.min(RENOWN_BACKOFF_MAX_MS, RENOWN_REPORT_MS * 2 ** (refused - 1)) : soonNow() ? RENOWN_REPORT_MS : RENOWN_COALESCE_MS);

  const due = (t = now()) => !stopped && !inFlight && (held !== null || pendingXp() > 0)
    && (t - lastAt >= waitMs() || (!refused && held === null && pendingXp() >= RENOWN_XP_REPORT_MAX));

  const flush = async (t = now()) => {
    if (stopped || inFlight) return null;
    const h = form();
    if (!h) return null;
    inFlight = true;
    lastAt = t;
    let r;
    try { r = await report(h.character, h.xp, name?.() ?? null, h.rid, h.region); } catch { r = { ok: false, error: 'offline' }; } finally { inFlight = false; }
    if (r?.ok) {
      if (held === h) held = null;
      refused = 0;
      try { onAnswer(r.data, h.xp); } catch (err) { console.error('[renown] the answer could not be shown:', err); }
      return r.data ?? null;
    }
    if (PERMANENT.has(r?.error)) { stopped = true; held = null; pend.clear(); try { onStop(r.error); } catch { } }
    else if (r?.error === 'auth' || r?.error === 'no-session') { held = null; pend.clear(); }
    else refused++;
    return null;
  };

  return {
    earn,
    due,
    flush,
    tick: (t = now()) => (due(t) ? flush(t) : null),
    // Other regions go first and the held report last, because the service keeps the last id a track took.
    leave: () => {
      if (stopped || typeof leave !== 'function') return false;
      const h = form();
      if (!h) return false;
      for (const k of [...pend.keys()]) {
        const r = mint(k);
        if (!r) continue;
        try { leave(r.character, r.xp, name?.() ?? null, r.rid, r.region); } catch { pend.set(k, (pend.get(k) ?? 0) + r.xp); }
      }
      try { leave(h.character, h.xp, name?.() ?? null, h.rid, h.region); return true; } catch { return false; }
    },
    pending: () => pendingXp() + (held?.xp ?? 0),
    stopped: () => stopped,
  };
}
