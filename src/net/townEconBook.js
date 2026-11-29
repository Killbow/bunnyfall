// @ts-check
import { readWatchReceipt } from './watchReceipt.js';
import { jittered } from './backoff.js';
import { TOWN_WATCH_CLAIM_MAX, TOWN_ECON_KEPT_S, TOWN_SEA_REACH_PX, TOWN_SEA_TICK_S, townReportOf } from './townEconLaw.js';
import { turnedDayOf } from './dayTurn.js';

export const TOWN_ECON_WATCH_KEY = 'townecon.watch';
export const TOWN_ECON_WATCH_HELD_MAX = 60;
export const TOWN_ECON_CLAIM_EVERY_MS = 10 * 60_000;
export const TOWN_ECON_RETRY_MS = 30_000;
export const TOWN_ECON_REPORTED_KEY = 'townecon.towns';
export const TOWN_ECON_REPORTED_MAX = 200;
export const TOWN_ECON_DONE = 1_000_000;
export const TOWN_ECON_STOPS = Object.freeze(['towns-need-account', 'no-session', 'auth', 'towns-closed']);
export const TOWN_ECON_DUE_LOOK_MS = 30_000;
export const TOWN_SEA_SEEN_MAX = 8;
const WATCH_SETTLED = Object.freeze(['bad-watch', 'towns-need-account']);

/** @param {{ door: { econ: () => Promise<any>, witness: (town: any, receipt: string) => Promise<any>, watch: (receipts: string[], sea?: number[]) => Promise<any> }, storage?: any, nowMs?: () => number, me?: () => (string|null), isTownPixel?: (x: number, y: number) => boolean, relayNowS?: () => (number|null), rand?: () => number, turnMs?: number }} o */
export function createTownEconBook({ door, storage = null, nowMs = () => Date.now(), me = () => null, isTownPixel = () => false, relayNowS = () => null, rand = Math.random, turnMs = 0 }) {
  /** @type {Map<number, number>} */
  let shares = new Map();
  let readAt = -Infinity, busy = false, stopped = false, heard = false;
  const refresh = () => {
    if (stopped || busy || nowMs() - readAt < TOWN_ECON_KEPT_S * 1000) return false;
    busy = true;
    readAt = nowMs();
    Promise.resolve().then(() => door.econ()).then((r) => {
      if (r?.ok && Array.isArray(r.data?.towns)) {
        /** @type {Map<number, number>} */
        const next = new Map();
        for (const t of r.data.towns) if (Array.isArray(t) && Number.isSafeInteger(t[0]) && Number.isFinite(t[1]) && t[1] > 0) next.set(t[0] >>> 0, t[1]);
        shares = next;
        heard = true;
      } else if (TOWN_ECON_STOPS.includes(r?.error)) { stopped = true; heard = true; shares = new Map(); }
    }, () => { }).finally(() => { busy = false; });
    return true;
  };

  /** @typedef {{ r: string, s: string, i: number, e: number, sea?: true }} HeldTick */
  /** @type {HeldTick[] | null} */
  let watchList = null;
  let watchBusy = false, watchFails = 0, watchRetryAt = -Infinity, watchStopped = false;
  const watchHeld = () => {
    if (watchList) return watchList;
    watchList = [];
    try {
      const v = JSON.parse(storage?.getItem?.(TOWN_ECON_WATCH_KEY) ?? 'null');
      if (Array.isArray(v)) {
        watchList = v.filter((w) => w && typeof w.r === 'string' && typeof w.s === 'string' && Number.isSafeInteger(w.i) && Number.isSafeInteger(w.e)).slice(-TOWN_ECON_WATCH_HELD_MAX)
          .map((w) => ({ r: w.r, s: w.s, i: w.i, e: w.e, ...(w.sea === true ? { sea: /** @type {true} */ (true) } : {}) }));
      }
    } catch { }
    return watchList;
  };
  const writeWatch = (/** @type {HeldTick[]} */ list) => {
    watchList = list.slice(-TOWN_ECON_WATCH_HELD_MAX);
    try { storage?.setItem?.(TOWN_ECON_WATCH_KEY, JSON.stringify(watchList)); } catch { }
  };
  const alive = (/** @type {{ e: number }} */ w, /** @type {number|null} */ t) => t == null || w.e > t;
  const mine = () => { const who = me(), t = relayNowS(); return watchHeld().filter((w) => w.s === who && alive(w, t)); };
  const due = () => {
    if (watchBusy || watchStopped || nowMs() < watchRetryAt) return false;
    const held = mine();
    if (!held.length) return false;
    const t = relayNowS();
    const oldest = Math.min(...held.map((w) => w.i)) * 1000;
    return held.length >= TOWN_WATCH_CLAIM_MAX || (t == null ? nowMs() : t * 1000) - oldest >= TOWN_ECON_CLAIM_EVERY_MS;
  };

  const fullAt = new Map();
  let dueLookAt = -Infinity;

  /** @type {Array<{ r: string, s: string, x: number, y: number, i: number, e: number }>} */
  const seen = [];
  /** @type {Set<string>} */
  const seaSpent = new Set();

  /** @type {Record<string, number> | null} */
  let reported = null;
  let witnessStopped = false;
  const table = () => {
    if (reported) return reported;
    reported = {};
    try {
      const v = JSON.parse(storage?.getItem?.(TOWN_ECON_REPORTED_KEY) ?? 'null');
      if (v && typeof v === 'object' && !Array.isArray(v)) reported = v;
    } catch { }
    return /** @type {Record<string, number>} */ (reported);
  };
  const writeTable = (/** @type {Record<string, number>} */ t) => {
    reported = Object.fromEntries(Object.entries(t).sort((a, b) => (b[1] % TOWN_ECON_DONE) - (a[1] % TOWN_ECON_DONE)).slice(0, TOWN_ECON_REPORTED_MAX));
    try { storage?.setItem?.(TOWN_ECON_REPORTED_KEY, JSON.stringify(reported)); } catch { }
  };
  const dayNow = () => turnedDayOf(nowMs(), turnMs);
  /** @type {Map<number, any>} */
  const waiting = new Map();
  /** @param {number} x @param {number} y */
  const tickAt = (x, y) => {
    const who = me(), t = relayNowS();
    const all = [...watchHeld(), ...seen].filter((w) => w.s === who && alive(w, t));
    const at = all.filter((w) => { const c = readWatchReceipt(w.r); return !!c && c.x === x && c.y === y; });
    return at.sort((a, b) => b.i - a.i)[0]?.r ?? null;
  };
  const sendWitness = async (/** @type {any} */ t, /** @type {string} */ receipt) => {
    const tab = table();
    tab[String(t.map)] = dayNow();
    writeTable(tab);
    let r = null;
    try { r = await door.witness(t, receipt); } catch { }
    if (TOWN_ECON_STOPS.includes(r?.error) || (r?.ok && r.data?.why === 'young')) witnessStopped = true;
    const done = r?.ok && (r.data?.confirmed === true || r.data?.why === 'known' || r.data?.why === 'struck' || (r.data?.counted === true && r.data?.why !== 'taken'));
    if (done) { const now = table(); now[String(t.map)] = TOWN_ECON_DONE + dayNow(); writeTable(now); }
    return true;
  };

  const book = {
    refresh,
    /** @param {unknown} mapId */
    shareOf(mapId) {
      refresh();
      if (nowMs() - dueLookAt >= TOWN_ECON_DUE_LOOK_MS) { dueLookAt = nowMs(); if (due()) book.claim(); }
      return mapId == null || !Number.isFinite(Number(mapId)) ? 0 : shares.get(Number(mapId) >>> 0) ?? 0;
    },
    get stopped() { return stopped; },
    get heard() { return heard; },
    /** @param {unknown} r */
    keepWatch(r) {
      const c = readWatchReceipt(r);
      const t = relayNowS();
      if (watchStopped || !c || !c.signed || c.s !== me() || (t != null && c.e <= t)) return false;
      if (!seen.some((w) => w.r === r)) seen.push({ r: /** @type {string} */ (r), s: c.s, x: c.x, y: c.y, i: c.i, e: c.e });
      if (seen.length > TOWN_SEA_SEEN_MAX) seen.splice(0, seen.length - TOWN_SEA_SEEN_MAX);
      for (const [map, t] of waiting) if (t.px === c.x && t.py === c.y) { waiting.delete(map); if (!witnessStopped) sendWitness(t, /** @type {string} */ (r)); }
      if (!isTownPixel(c.x, c.y)) return false;
      if (fullAt.get(`${c.x},${c.y}`) === dayNow()) return false;
      const list = watchHeld().filter((w) => alive(w, t));
      if (list.some((w) => w.r === r)) return false;
      list.push({ r: /** @type {string} */ (r), s: c.s, i: c.i, e: c.e });
      writeWatch(list);
      if (due()) book.claim();
      return true;
    },
    watchHeldCount: () => mine().length,
    /**
     * @param {number} px
     * @param {number} py
     */
    seaDeal(px, py) {
      if (watchStopped || !Number.isSafeInteger(px) || !Number.isSafeInteger(py)) return false;
      const who = me(), t = relayNowS() ?? Math.floor(nowMs() / 1000);
      const list = watchHeld().filter((w) => alive(w, t));
      const near = (/** @type {{ r: string, s: string, i: number, e: number }} */ w) => {
        if (w.s !== who || !alive(w, t) || t - w.i > TOWN_SEA_TICK_S || seaSpent.has(w.r) || list.some((h) => h.r === w.r && h.sea)) return false;
        const c = readWatchReceipt(w.r);
        return !!c && Math.abs(c.x - px) <= TOWN_SEA_REACH_PX && Math.abs(c.y - py) <= TOWN_SEA_REACH_PX;
      };
      const pick = [...list.filter((w) => !w.sea), ...seen].filter(near).sort((a, b) => b.i - a.i)[0];
      if (!pick) return false;
      seaSpent.add(pick.r);
      const held = list.find((w) => w.r === pick.r);
      if (held) held.sea = true;
      else list.push({ r: pick.r, s: pick.s, i: pick.i, e: pick.e, sea: true });
      writeWatch(list);
      if (due()) book.claim();
      return true;
    },
    async claim({ force = false } = {}) {
      if (watchBusy || watchStopped || (!force && !due())) return null;
      const batch = mine().slice(0, TOWN_WATCH_CLAIM_MAX);
      if (!batch.length) return null;
      watchBusy = true;
      let r;
      const sea = batch.flatMap((w, k) => (w.sea ? [k] : []));
      try { r = await door.watch(batch.map((w) => w.r), sea); } catch { r = { ok: false, error: 'offline' }; } finally { watchBusy = false; }
      if (r?.ok || WATCH_SETTLED.includes(r?.error)) {
        const gone = new Set(batch.map((w) => w.r));
        writeWatch(watchHeld().filter((w) => !gone.has(w.r)));
        watchFails = 0; watchRetryAt = -Infinity;
        if ((r?.ok && r.data?.why?.young) || r?.error === 'towns-need-account') watchStopped = true;
        if (r?.ok && Array.isArray(r.data?.full)) for (const k of r.data.full) if (typeof k === 'string' && /^\d{1,3},\d{1,3}$/.test(k)) fullAt.set(k, dayNow());
      } else if (TOWN_ECON_STOPS.includes(r?.error)) watchStopped = true;
      else {
        watchFails += 1;
        watchRetryAt = nowMs() + jittered(Math.min(TOWN_ECON_CLAIM_EVERY_MS, TOWN_ECON_RETRY_MS * 2 ** (watchFails - 1)), rand);
      }
      return r?.ok ? r.data : null;
    },
    /** @param {any} town */
    async witness(town) {
      const t = townReportOf(town);
      if (!t || witnessStopped) return false;
      const at = table()[String(t.map)];
      if (at === dayNow() || at >= TOWN_ECON_DONE) return false;
      const receipt = tickAt(t.px, t.py);
      if (!receipt) { waiting.set(t.map, t); if (waiting.size > 8) waiting.delete(waiting.keys().next().value); return false; }
      waiting.delete(t.map);
      return sendWitness(t, receipt);
    },
  };
  return book;
}

// The developer command is not guarded here; the service checks whether this player may use it.
export const TOWN_USAGE = 'Usage: /town audit lists the confirmed towns of this region. /town strike <map id> strikes a false town from the registry.';
export function parseTownCommand(/** @type {unknown} */ text) {
  const m = /^\/town(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [op, key, ...more] = (m[1] ?? '').trim().split(/\s+/).filter(Boolean);
  const o = String(op ?? '').toLowerCase();
  if (o === 'audit' && key == null) return { op: 'audit' };
  const k = Number(key);
  if (o !== 'strike' || !/^\d+$/.test(key ?? '') || !Number.isSafeInteger(k) || k < 1 || k > 0xffffffff || more.length) return { error: TOWN_USAGE };
  return { op: 'strike', key: k };
}
export function townAuditLines(/** @type {any} */ data, /** @type {(x: number, y: number) => (number|null|undefined)} */ mapAt) {
  const towns = data?.towns ?? [];
  if (!towns.length) return ['No town of this region is confirmed in the registry.'];
  return towns.map((/** @type {any} */ t) => {
    const here = mapAt(t.px, t.py);
    const own = here == null ? 'no town here at that pixel' : (here >>> 0) === t.map ? 'the town here' : `FALSE - the town here is ${here >>> 0}`;
    return `Town ${t.map} at ${t.px},${t.py} (location ${t.location}): ${own}; confirmed by ${(t.by ?? []).join(', ') || 'nobody kept'}`;
  });
}
