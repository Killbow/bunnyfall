// @ts-check
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from './accountClient.js';
import { PLAY_BEAT_S, PLAY_GRACE_S } from './playClock.js';
import { NOTICE_TRIES, NOTICE_RETRY_MS } from './noticeBook.js';

export const HEARTBEAT_TICK_MS = 1000;
export const RIDE_EARLY_MS = 5_000;
export const BEAT_RIDE_MS = 120_000;
export const BEAT_GRACE_MARGIN_MS = 15_000;
const RETRY = Object.freeze(['offline', 'server']);

/** @typedef {{ due: (t: number) => boolean, soon: (t: number, early: number) => boolean, body: () => any, take: (r: any) => void, every?: number, extra?: () => Record<string, any> }} HeartbeatPart */

export const whileLive = (/** @type {HeartbeatPart} */ part, /** @type {() => boolean} */ live) => ({
  ...part,
  due: (/** @type {number} */ t) => live() && part.due(t),
  soon: (/** @type {number} */ t, /** @type {number} */ early) => live() && part.soon(t, early),
});

export const partAnswer = (/** @type {any} */ v) => (v && typeof v === 'object'
  ? (typeof v.error === 'string' ? { ok: false, error: v.error } : { ok: true, data: v })
  : { ok: false, error: 'server', ...(v === undefined ? { missing: true } : {}) });

/**
 * @param {{ fetch: any, storage: any, now?: () => number, visible?: () => boolean,
 *   setInterval?: (fn: () => void, ms: number) => unknown, clearInterval?: (id: unknown) => void,
 *   sleep?: (ms: number) => Promise<void>, waitMs?: number }} io
 */
export function createHeartbeat({
  fetch, storage, now = () => Date.now(), visible = () => true,
  setInterval = globalThis.setInterval, clearInterval = globalThis.clearInterval,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), waitMs = ACCOUNT_ACT_WAIT_MS,
}) {
  /** @type {Map<string, HeartbeatPart>} */
  const parts = new Map();
  let beatAt = /** @type {number|null} */ (null);
  /** @type {Array<() => void>} */
  let beatWaiters = [];
  /** @type {Promise<any>|null} */
  let flying = null;
  let creditedAt = /** @type {number|null} */ (null);
  const waited = (/** @type {any} */ url, /** @type {any} */ init) => fetch(url, {
    ...init, signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined,
  });

  const waitLeft = (/** @type {number} */ t) => (creditedAt == null ? 0
    : Math.min(BEAT_RIDE_MS - (t - /** @type {number} */ (beatAt)), creditedAt + PLAY_GRACE_S * 1000 - BEAT_GRACE_MARGIN_MS - t));
  const rideComing = (/** @type {number} */ t) => {
    const left = waitLeft(t);
    return left > 0 && [...parts.values()].some((p) => p.soon(t, left));
  };

  async function send(/** @type {Array<[string, HeartbeatPart]>} */ riding, /** @type {boolean} */ withBeat, keepalive = false) {
    /** @type {Record<string, any>} */
    const body = {};
    /** @type {Array<[string, HeartbeatPart]>} */
    const sent = [];
    for (const [name, p] of riding) {
      let b;
      try { b = p.body(); } catch (e) { console.warn(`[heartbeat] the ${name} part's body threw`, e); continue; }
      if (b === undefined) continue;
      body[name] = b;
      if (p.extra) Object.assign(body, p.extra());
      sent.push([name, p]);
    }
    const waiters = withBeat ? beatWaiters : [];
    if (withBeat) { body.beat = true; beatAt = null; beatWaiters = []; }
    const done = () => { for (const w of waiters) w(); };
    if (!sent.length && !withBeat) return null;
    /** @type {any} */
    let r = { ok: false, error: 'offline' };
    try {
      const session = storedSession(storage);
      if (!session) r = { ok: false, error: 'no-session' };
      else {
        for (let i = 0; i < NOTICE_TRIES; i++) {
          if (i > 0) await sleep(NOTICE_RETRY_MS[Math.min(i - 1, NOTICE_RETRY_MS.length - 1)]);
          const at = now();
          r = await call({ fetch: waited, base: serviceBase(storage), secret: session.secret, keepalive }, '/v1/heartbeat', body);
          if (r.ok && withBeat && partAnswer(r.data?.beat).ok) creditedAt = at;
          if (r.ok || !RETRY.includes(r.error)) break;
        }
      }
    } catch (e) {
      console.warn('[heartbeat] the request threw', e);
      r = { ok: false, error: 'offline' };
    }
    for (const [name, p] of sent) {
      try { p.take(r.ok ? partAnswer(r.data?.[name]) : { ok: false, error: r.error, ...(r.status ? { status: r.status } : {}) }); }
      catch (e) { console.warn(`[heartbeat] the ${name} part's answer threw`, e); }
    }
    done();
    return r.error === 'no-session' ? null : r;
  }

  function tick(t = now()) {
    if (flying) return null;
    if (!visible()) {
      if (beatAt == null) return null;
      flying = send([], true, true).finally(() => { flying = null; });
      return flying;
    }
    const due = [...parts].filter(([, p]) => p.due(t));
    const beatDue = beatAt != null && (due.length > 0 || !rideComing(t));
    if (!due.length && !beatDue) return null;
    const going = [...parts].filter(([name, p]) => due.some(([n]) => n === name) || p.soon(t, RIDE_EARLY_MS));
    const pace = Math.min(...going.map(([, p]) => p.every ?? Infinity));
    const riding = Number.isFinite(pace)
      ? [...parts].filter(([name, p]) => going.some(([n]) => n === name) || ((p.every ?? 0) >= pace && p.soon(t, pace - RIDE_EARLY_MS)))
      : going;
    flying = send(riding, beatAt != null).finally(() => { flying = null; });
    return flying;
  }

  const timer = setInterval(() => { tick(); }, HEARTBEAT_TICK_MS);
  return {
    add(/** @type {string} */ name, /** @type {HeartbeatPart} */ part) { parts.set(name, part); },
    remove(/** @type {string} */ name) { parts.delete(name); },
    beat() {
      if (beatAt == null) beatAt = now();
      const p = new Promise((r) => { beatWaiters.push(() => r(undefined)); });
      tick();
      return p;
    },
    tick,
    stop() { clearInterval(timer); },
    get flying() { return flying; },
  };
}

// A waiting beat must still land inside the play clock's grace, so a beat carried late credits its whole gap.
if (BEAT_RIDE_MS > (PLAY_GRACE_S - PLAY_BEAT_S) * 1000) throw new Error('heartbeat.js: BEAT_RIDE_MS outruns the play clock\'s grace');
