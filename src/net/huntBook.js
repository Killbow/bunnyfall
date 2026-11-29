// @ts-check
import { huntClearOf } from './huntLaw.js';
import { utcDay } from './marksLaw.js';

export const HUNT_KEPT_KEY = 'hunt1.kept';
export const HUNT_KEPT_MAX = 32;
export const HUNT_PUMP_MS = 20_000;
export const HUNT_STATE_MS = 120_000;
export const HUNT_CLOSED_MS = 300_000;
export const HUNT_KEEP = Object.freeze(['offline', 'server', 'rate', 'maintenance', 'busy', 'hunt-rate', 'progress-play', 'progress-seat',
  'trade-held', 'auth', 'not-found', 'frozen', 'no-session']);

let _book = /** @type {any} */ (null);
export const setHuntBook = (/** @type {any} */ book) => { _book = book ?? null; };
export const huntBook = () => _book;

/**
 * @param {{ door: { account: () => (string|null), state: (c: string) => Promise<any>, clear: (c: string, id: string, region?: number|null) => Promise<any> },
 *   storage?: any, character: () => (string|null), now?: () => number }} o
 */
export function createHuntBook({ door, storage = null, character, now = () => Date.now() }) {
  let state = /** @type {any} */ (null);
  let stateAt = -Infinity;
  let closed = false;
  let asking = false;
  let pumping = false;
  let pumpAt = -Infinity;
  let memory = /** @type {Record<string, any[]>|null} */ (null);
  const listeners = new Set();
  const tell = () => { for (const fn of [...listeners]) { try { fn(state); } catch { } } };
  const slot = () => `${door?.account?.() ?? ''}:${character?.() ?? ''}`;
  const table = () => {
    if (memory) return memory;
    try { const t = JSON.parse(storage?.getItem?.(HUNT_KEPT_KEY) ?? 'null'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch { return {}; }
  };
  const write = (/** @type {Record<string, any[]>} */ t) => { try { storage?.setItem?.(HUNT_KEPT_KEY, JSON.stringify(t)); memory = null; } catch { memory = t; } };
  const valid = (/** @type {any} */ k) => !!k && typeof k.id === 'string' && (k.region == null || Number.isSafeInteger(k.region));
  const keptOf = () => (Array.isArray(table()[slot()]) ? table()[slot()] : []).filter((k) => valid(k) && !('why' in huntClearOf(k.id, now())));
  const today = () => utcDay(Math.floor(now() / 1000));
  const waitsDay = (/** @type {any} */ k) => Number.isSafeInteger(k.full) && k.full >= today();
  const setKept = (/** @type {any[]} */ list) => {
    const t = table();
    if (list.length) t[slot()] = list.slice(-HUNT_KEPT_MAX); else delete t[slot()];
    write(t);
  };
  const adopt = (/** @type {any} */ data) => {
    if (!data || typeof data !== 'object' || !Number.isSafeInteger(data.clears)) return;
    state = { clears: data.clears, marks: data.marks ?? 0, markDone: data.markDone === true, regions: data.regions ?? {}, account: data.account ?? null };
    stateAt = now();
  };

  async function pump() {
    if (pumping || !door || !character?.()) return;
    pumping = true;
    pumpAt = now();
    try {
      for (const k of keptOf().filter((x) => !waitsDay(x))) {
        const r = await door.clear(/** @type {string} */ (character()), k.id, k.region ?? null);
        if (!r?.ok && HUNT_KEEP.includes(r?.error)) break;
        if (r?.error === 'hunt-need-account') closed = true;
        if (r?.ok && r.data?.why === 'day-full') {
          const full = Number.isSafeInteger(r.data?.account?.day) ? r.data.account.day : today();
          setKept(keptOf().map((x) => ({ ...x, full })));
          adopt(r.data);
          break;
        }
        setKept(keptOf().filter((x) => x.id !== k.id));
        if (r?.ok) adopt(r.data);
      }
    } finally { pumping = false; }
    tell();
  }
  async function refresh() {
    if (asking || !door || !character?.()) return state;
    asking = true;
    try {
      const r = await door.state(/** @type {string} */ (character()));
      if (r?.ok) { adopt(r.data); closed = false; }
      if (r?.error === 'hunt-need-account') { closed = true; state = null; }
      stateAt = now();
    } finally { asking = false; }
    tell();
    return state;
  }
  return {
    get state() { return state; },
    get closed() { return closed; },
    report(/** @type {string} */ id, /** @type {number|null} */ region = null) {
      if (closed || !door || !character?.() || 'why' in huntClearOf(id, now())) return false;
      const list = keptOf().filter((k) => k.id !== id);
      const full = list.find(waitsDay)?.full;
      setKept([...list, { id, ...(Number.isSafeInteger(region) ? { region } : {}), ...(full != null ? { full } : {}) }]);
      void pump();
      return true;
    },
    kept: () => keptOf().map((k) => k.id),
    waitingDay: () => keptOf().filter(waitsDay).length,
    pump, refresh,
    tick() {
      const t = now();
      if (!pumping && t - pumpAt >= HUNT_PUMP_MS && keptOf().some((k) => !waitsDay(k))) void pump();
      if (!asking && t - stateAt >= (closed ? HUNT_CLOSED_MS : HUNT_STATE_MS)) void refresh();
    },
    onChange(/** @type {(s: any) => void} */ fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
