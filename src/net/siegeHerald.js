// @ts-check
import { battleAnnouncement, seatWeekOf, seatWeekStartMs } from './townSeatLaw.js';

export const SIEGE_HERALD_BEFORE_MS = Object.freeze({ day: 24 * 3_600_000, hour: 3_600_000, five: 5 * 60_000 });
export const SIEGE_HERALD_MARKS = Object.freeze(['turning', 'day', 'hour', 'five']);
export const SIEGE_HERALD_TICK_MS = 1000;

export const fightAnnouncement = (f, seatName) => (f && Number.isFinite(f.startsAt) ? battleAnnouncement({ ...f, startsAt: f.startsAt * 1000 }, seatName) : null);

/**
 * @param {number} week
 * @param {number} startMs
 * @returns {Array<[string, number]>}
 */
export function heraldMarks(week, startMs) {
  return [['turning', seatWeekStartMs(week)], ['day', startMs - SIEGE_HERALD_BEFORE_MS.day], ['hour', startMs - SIEGE_HERALD_BEFORE_MS.hour], ['five', startMs - SIEGE_HERALD_BEFORE_MS.five]];
}
export function heraldDue(week, startMs, nowMs) {
  if (!(nowMs < startMs)) return -1;
  let due = -1, dueAt = -Infinity;
  heraldMarks(week, startMs).forEach(([, at], i) => { if (at <= nowMs && at >= dueAt) { due = i; dueAt = at; } });
  return due;
}

// Each mark is said once per battle per page, and a page opened late hears only the latest mark passed.
/**
 * @param {{ seats: () => any, fightOf: (key: number) => any, nameOf: (key: number) => (string|null), say: (text: string, atMs: number) => boolean, nowMs?: () => number }} deps
 */
export function createSiegeHerald({ seats, fightOf, nameOf, say, nowMs = () => Date.now() }) {
  /** @type {Map<number, { week: number, startMs: number|null, line: string|null }>} */
  const known = new Map();
  /** @type {Map<string, number>} */
  const said = new Map();
  let seen = null, lookedAt = -Infinity;
  function fill(entry, f, name) {
    if (!f?.kind || !Number.isFinite(f.startsAt) || f.state === 'void') return;
    entry.startMs = f.startsAt * 1000;
    if (Number.isSafeInteger(f.week)) entry.week = f.week;
    entry.line = fightAnnouncement(f, name);
  }
  function note(list, now) {
    if (!Array.isArray(list)) return;
    const week = seatWeekOf(now);
    const named = new Set(list.filter((s) => s?.battle).map((s) => s.key));
    for (const key of [...known.keys()]) if (!named.has(key)) known.delete(key);
    for (const s of list) {
      if (!s?.battle || !Number.isSafeInteger(s.key)) continue;
      const name = nameOf(s.key);
      if (!name || known.get(s.key)?.week === week) continue;
      const entry = { week, startMs: null, line: null };
      known.set(s.key, entry);
      const b = s.battle;
      if (Number.isFinite(b.startsAt)) { fill(entry, { kind: b.kind, startsAt: b.startsAt, moved: b.moved, state: b.state, attackerGuild: b.guild, defenderGuild: b.against, week }, name); continue; }
      Promise.resolve().then(() => fightOf(s.key)).then((f) => { if (known.get(s.key) === entry) fill(entry, f, name); }, () => {});
    }
  }
  return {
    tick() {
      const now = nowMs();
      if (now - lookedAt < SIEGE_HERALD_TICK_MS) return;
      lookedAt = now;
      const list = seats();
      if (list !== seen) { seen = list; note(list, now); }
      for (const [key, e] of known) {
        if (!e.line || e.startMs == null) continue;
        const due = heraldDue(e.week, e.startMs, now);
        const id = `${key}:${e.week}`;
        if (due < 0 || (said.get(id) ?? -1) >= due) continue;
        if (say(e.line, heraldMarks(e.week, e.startMs)[due][1]) === false) continue;
        said.set(id, due);
      }
    },
    get known() { return known; },
  };
}
