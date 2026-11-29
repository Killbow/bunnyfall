// @ts-check
import { chapterRollSeatsOf, chapterSeasonOf, chapterPatronOf, hallHidden } from './npcChapterLaw.js';
import { heraldryOf } from './heraldryLaw.js';

export const SHEET_KEPT_MS = 10 * 60_000;
export const SHEET_STOPS = Object.freeze(['chapters-closed', 'no-session', 'auth']);

const sheetPatronOf = (/** @type {any} */ p) => { const k = chapterPatronOf(p); return k ? { ...k, heraldry: heraldryOf(p?.heraldry) } : null; };

/** @param {{ door: { list: () => Promise<any> }, nowMs?: () => number }} o */
export function createChapterSheet({ door, nowMs = () => Date.now() }) {
  /** @type {Map<string, { strength: number, seats: { seat: string, name: string }[], season: ReturnType<typeof chapterSeasonOf>, patron: any }>} */
  let strengths = new Map();
  /** @type {{ of: Map<string, any> | null, by: Map<number, any[]> }} */
  let patronIndex = { of: null, by: new Map() };
  let readAt = -Infinity;
  let busy = false;
  let stopped = false;
  const refresh = () => {
    if (stopped || busy || nowMs() - readAt < SHEET_KEPT_MS) return false;
    busy = true;
    readAt = nowMs();
    Promise.resolve().then(() => door.list()).then((r) => {
      if (r?.ok && Array.isArray(r.data?.chapters)) {
        /** @type {Map<string, { strength: number, seats: { seat: string, name: string }[], season: ReturnType<typeof chapterSeasonOf>, patron: any }>} */
        const next = new Map();
        for (const c of r.data.chapters) if (Number.isSafeInteger(c?.f) && Number.isSafeInteger(c?.region) && Number.isFinite(c?.strength)) next.set(`${c.f}|${c.region}`, { strength: c.strength, seats: chapterRollSeatsOf(c.seats), season: chapterSeasonOf(c), patron: sheetPatronOf(c.patron) });
        strengths = next;
      } else if (SHEET_STOPS.includes(r?.error)) {
        stopped = true;
        strengths = new Map();
      }
    }, () => { }).finally(() => { busy = false; });
    return true;
  };
  return {
    refresh,
    strengthOf(/** @type {unknown} */ faction, /** @type {unknown} */ region) {
      refresh();
      const s = strengths.get(`${faction}|${region}`);
      return s === undefined ? null : s.strength;
    },
    chapterOf(/** @type {unknown} */ faction, /** @type {unknown} */ region) {
      refresh();
      const s = strengths.get(`${faction}|${region}`);
      return s === undefined ? null : { strength: s.strength, seats: s.seats.map((x) => ({ ...x })), ...s.season, sides: s.season.sides ? [...s.season.sides] : null,
        patron: s.patron ? { ...s.patron } : null };
    },
    /** @param {unknown} region */
    patronsIn(region) {
      refresh();
      if (patronIndex.of !== strengths) {
        /** @type {Map<number, Map<string, { p: any, n: number }>>} */
        const by = new Map();
        for (const [k, s] of strengths) {
          const [f, r] = k.split('|').map(Number);
          if (!s.patron || hallHidden(f)) continue;
          if (!by.has(r)) by.set(r, new Map());
          const g = /** @type {Map<string, { p: any, n: number }>} */ (by.get(r));
          const e = g.get(s.patron.id);
          if (e) e.n += 1; else g.set(s.patron.id, { p: s.patron, n: 1 });
        }
        patronIndex = { of: strengths, by: new Map([...by].map(([r, g]) => [r, [...g.values()]
          .sort((a, b) => b.n - a.n || (a.p.name < b.p.name ? -1 : a.p.name > b.p.name ? 1 : 0)).map((e) => e.p)])) };
      }
      return (patronIndex.by.get(/** @type {number} */ (region)) ?? []).map((p) => ({ ...p }));
    },
    get stopped() { return stopped; },
  };
}
