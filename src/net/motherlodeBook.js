// @ts-check
import { readWatchReceipt } from './watchReceipt.js';
import { motherlodeOpen, motherlodeWarnS, motherlodeWatchOk, MOTHERLODE_STRIKERS, MOTHERLODE_SILVER } from './motherlodeLaw.js';
import { marksText } from './marksLaw.js';

export const MOTHERLODE_READ_MS = 5 * 60_000;
export const MOTHERLODE_RETRY_MS = 60_000;
export const MOTHERLODE_WATCH_KEPT = 8;
export const MOTHERLODE_ACT_S = 120;
export const MOTHERLODE_TURN_SPREAD_MS = 90_000;
export const MOTHERLODE_ME_MS = 1000;

export const MOTHERLODE_TEXT = Object.freeze({
  warn: (ore, where, minutes) => `The surveyors report a Motherlode of ${ore} will break ground in ${where} in ${minutes} minutes. Look for it on your compass.`,
  risen: (ore, where) => `A Motherlode of ${ore} has broken ground in ${where}. The first ${MOTHERLODE_STRIKERS} miners to strike it each find ${marksText(MOTHERLODE_SILVER)}.`,
  watch: 'The Watch has not seen you on the Motherlode lately. Keep moving on its ground: the Watch checks every 2 minutes.',
  found: 'You have found your Motherlode today. Another breaks ground tomorrow.',
  full: 'Its twenty miners have struck it. The Motherlode is spent.',
});

/** @param {{ door: { motherlodes: (character: string) => Promise<any> }, character: () => (string|null), me: () => (string|null), nowS: () => number, onChange?: (lode: any) => void, say?: (text: string) => void, regionName?: (region: number) => string, oreName?: (material: string) => string, nowMs?: () => number, rand?: () => number, }} deps */
export function createMotherlodeBook({ door, character, me, nowS, onChange = () => {}, say = () => {}, regionName = (r) => `region ${r}`, oreName = (m) => m, nowMs = () => Date.now(), rand = Math.random }) {
  const state = {
    day: /** @type {number|null} */ (null),
    lodes: /** @type {any[]} */ ([]),
    found: /** @type {string|null} */ (null),
  };
  let readAt = -Infinity, busy = false, readMe = /** @type {string|null} */ (null), readChar = /** @type {string|null} */ (null);
  let askedAt = -Infinity;
  const turnMs = Math.floor(Math.max(0, Math.min(1, rand())) * MOTHERLODE_TURN_SPREAD_MS);
  let meNowV = /** @type {string|null} */ (null), meAt = -Infinity;
  function meNow(force = false) {
    const t = nowMs();
    if (!force && t - meAt < MOTHERLODE_ME_MS) return meNowV;
    meAt = t;
    const m = me() ?? null;
    if (m !== meNowV) {
      meNowV = m;
      watches.clear();
      state.found = null;
    }
    return meNowV;
  }
  const said = new Set();
  const stood = new Map();
  const watches = new Map();
  const hear = (fn, ...a) => { try { fn(...a); } catch (e) { console.warn('[motherlode]', e?.message ?? e); } };

  const standing = (l, t) => motherlodeOpen(l, t) && (l.struck ?? 0) < MOTHERLODE_STRIKERS && !state.found;
  function settle(t) {
    for (const l of state.lodes) {
      const now = standing(l, t);
      if (stood.get(l.key) !== now) { stood.set(l.key, now); hear(onChange, l); }
    }
  }

  async function read() {
    const m = meNow(true);
    const c = character();
    if (!c || busy) return null;
    busy = true;
    askedAt = nowMs();
    try {
      let r;
      try { r = await door.motherlodes(c); } catch { r = { ok: false, error: 'offline' }; }
      if (meNow(true) !== m || character() !== c) return null;
      readMe = m; readChar = c;
      if (!r?.ok) { readAt = nowMs() - MOTHERLODE_READ_MS + MOTHERLODE_RETRY_MS; return r; }
      readAt = nowMs();
      const d = r.data ?? {};
      state.day = Number.isSafeInteger(d.day) ? d.day : null;
      state.lodes = Array.isArray(d.lodes) ? d.lodes.filter((l) => l && typeof l.key === 'string') : [];
      state.found = typeof d.found === 'string' ? d.found : null;
      settle(nowS());
      return r;
    } finally { busy = false; }
  }

  return {
    state,
    read,
    tick({ sense = false } = {}) {
      const t = nowS();
      const today = Math.floor(t / 86400);
      const m = meNow(), c = character();
      const turned = state.day != null && state.day !== today && (t - today * 86400) * 1000 >= turnMs && nowMs() - askedAt >= MOTHERLODE_RETRY_MS;
      if (!busy && (nowMs() - readAt >= MOTHERLODE_READ_MS || turned || m !== readMe || c !== readChar)) void read();
      const ahead = motherlodeWarnS(sense);
      for (const l of state.lodes) {
        if (state.day !== today) break;
        if (state.found) break;
        if (t >= l.opensAt - ahead && t < l.opensAt && !said.has(`warn|${l.key}`)) {
          said.add(`warn|${l.key}`);
          say(MOTHERLODE_TEXT.warn(oreName(l.material), regionName(l.region), Math.max(1, Math.ceil((l.opensAt - t) / 60))));
        }
        if (motherlodeOpen(l, t) && (l.struck ?? 0) < MOTHERLODE_STRIKERS && !said.has(`risen|${l.key}`)) {
          said.add(`risen|${l.key}`);
          say(MOTHERLODE_TEXT.risen(oreName(l.material), regionName(l.region)));
        }
      }
      settle(t);
    },
    watch(r) {
      const c = readWatchReceipt(r);
      if (!c || !c.signed || c.s !== meNow(true)) return false;
      const k = `${c.x},${c.y}`;
      if ((watches.get(k)?.i ?? -Infinity) >= c.i) return false;
      watches.delete(k);
      watches.set(k, { r, i: c.i, s: c.s });
      while (watches.size > MOTHERLODE_WATCH_KEPT) watches.delete(watches.keys().next().value);
      return true;
    },
    watchFor(x, y, aheadS = MOTHERLODE_ACT_S) {
      const m = meNow(true);
      const w = watches.get(`${x},${y}`);
      return w && w.s === m && motherlodeWatchOk(w.i, nowS() + Math.max(0, aheadS)) ? w.r : null;
    },
    standingOn(px, py) {
      meNow(true);
      const t = nowS();
      return state.lodes.filter((l) => l.x === px && l.y === py && state.day === Math.floor(t / 86400) && standing(l, t));
    },
    standingAll(out = []) {
      meNow();
      out.length = 0;
      const t = nowS();
      if (state.day !== Math.floor(t / 86400)) return out;
      for (const l of state.lodes) if (standing(l, t)) out.push(l);
      return out;
    },
    markedAll(out = []) {
      meNow();
      out.length = 0;
      const t = nowS();
      if (state.day !== Math.floor(t / 86400) || state.found) return out;
      for (const l of state.lodes) {
        if (standing(l, t) || (said.has(`warn|${l.key}`) && t < l.opensAt && (l.struck ?? 0) < MOTHERLODE_STRIKERS)) out.push(l);
      }
      return out;
    },
    sensedAll(out = []) {
      meNow();
      out.length = 0;
      const t = nowS();
      if (state.found || state.day !== Math.floor(t / 86400)) return out;
      for (const l of state.lodes) if (t < l.closesAt && (l.struck ?? 0) < MOTHERLODE_STRIKERS) out.push(l);
      return out;
    },
    lodeOf: (key) => state.lodes.find((l) => l.key === key) ?? null,
    found: () => { meNow(); return state.found; },
    heard(data) {
      if (!data?.motherlode) return;
      state.found = typeof data.node === 'string' ? data.node : state.found;
      const l = state.lodes.find((x) => x.key === data.node);
      if (l && Number.isSafeInteger(data.lode?.struck)) l.struck = data.lode.struck;
      settle(nowS());
    },
    refused(key, error) {
      const l = state.lodes.find((x) => x.key === key) ?? null;
      if (error === 'motherlode-full') { if (l) l.struck = Math.max(l.struck ?? 0, MOTHERLODE_STRIKERS); }
      else if (error === 'motherlode-found') state.found = state.found ?? key;
      else if (error !== 'motherlode-closed' && error !== 'bad-node' && error !== 'prof-day') return false;
      settle(nowS());
      if (error !== 'motherlode-full') void read();
      return true;
    },
  };
}
