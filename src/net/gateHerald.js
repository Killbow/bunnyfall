// @ts-check
import { gameDayAt, isGateDay, gateAt, gateTimes, gateBossOf, gateModsOf, gatePortentsOf, portentsLine, GATE_EVERY_DAYS, GATE_COLLAPSE_MS } from './gateLaw.js';
import { GATE_TOP_MAX } from './wire.js';
import { readGateMods } from './gateMods.js';
import { RITE_OMEN_LINE } from './gateRite.js';
import { heraldCard, heraldStamp, heraldWhen, heraldWho, heraldList } from './herald/heraldCard.js';

export { heraldWebhook, heraldRole, heraldName, heraldStamp, heraldList } from './herald/heraldCard.js';

export const HERALD_RETRY_MS = 30_000;
export const HERALD_TIMEOUT_MS = 8_000;
export const HERALD_FELL_KEEP_MS = 15 * 60_000;
export const GATE_SITE_AGREE = 2;
export const GATE_SITE_CANDIDATES_MAX = 8;
export const GATE_SITE_VOTES_MAX = 16;
export const GATE_SITE_SKEW_MS = 60_000;

/** @param {{day: number, place?: string|null, role?: string|null}} o */
export function omenPost({ day, place = null, role = null }) {
  const t = gateTimes(day), boss = gateBossOf(day), { aspect, trials } = readGateMods(gateModsOf(day));
  const marks = `${boss.name} comes **${aspect.epithet}** tonight${trials.length ? `, ${heraldList(trials.map((x) => x.name))}` : ''}.`;
  const pt = portentsLine(gatePortentsOf(day));
  return heraldCard({
    family: 'gate', moment: 'Omen', role,
    title: `The sky burns ${place ? `near ${place}` : 'over the wilds'}`,
    ping: `Dagon's Breach opens ${heraldStamp(t.openAt, 'R')}.`,
    text: `${RITE_OMEN_LINE} ${marks}${pt ? ` ${pt}` : ''}`,
    fields: [['Opens', heraldWhen(t.openAt)], ['Seals', heraldStamp(t.sealAt, 't')], ['Where', place ? `Near ${place}` : 'Marked on your map']],
  });
}

/** @param {{day: number, place?: string|null, top?: ReadonlyArray<string>, n?: number, w?: number, cs?: number}} o */
export function fellPost({ day, place = null, top = [], n = 0, w = 0, cs = 0 }) {
  const boss = gateBossOf(day);
  return heraldCard({
    family: 'gate', moment: 'Slain',
    title: cs > 1 ? `${boss.name} has fallen in ${w} of ${cs} courts` : `${boss.name} has fallen`,
    text: 'The breach collapses.',
    fields: [['Where', place ? `Near ${place}` : 'In the wilds'], ['Struck down by', heraldWho((Array.isArray(top) ? top : []).slice(0, GATE_TOP_MAX), n)]],
  });
}

/** @param {{day?: number, place?: string|null, by?: ReadonlyArray<string>, n?: number}} o */
export function ritePost({ place = null, by = [], n = 0 }) {
  return heraldCard({
    family: 'gate', moment: 'Rite broken',
    title: 'The faithful\'s rite is broken',
    fields: [['Where', place ? `Near ${place}` : 'In the wilds'], ['Broken by', heraldWho((Array.isArray(by) ? by : []).slice(0, GATE_TOP_MAX), n)]],
  });
}

/**
 * @param {number} nowMs
 * @param {number} [postedDay]
 */
export function heraldOmenDue(nowMs, postedDay = -1) {
  const today = gameDayAt(nowMs);
  const posted = Number.isSafeInteger(postedDay) && postedDay <= today ? postedDay : -1;
  for (let d = Math.max(0, today); d <= today + GATE_EVERY_DAYS; d++) {
    if (!isGateDay(d) || d <= posted) continue;
    const t = gateTimes(d);
    if (t.openAt <= nowMs) continue;
    return { day: d, at: Math.max(nowMs, t.omenAt) };
  }
  return null;
}

export const heraldFellLive = (day, nowMs) => isGateDay(day) && nowMs < gateTimes(day).wrathAt + GATE_COLLAPSE_MS + HERALD_FELL_KEEP_MS;

export const gateSiteDayOk = (day, nowMs) => Number.isSafeInteger(day) && (day === gateAt(nowMs).day || day === gateAt(nowMs + GATE_SITE_SKEW_MS).day);

/**
 * @param {any} rec
 * @param {number} day
 * @param {string} sub
 * @param {number} px
 * @param {number} py
 * @param {string} pl
 */
export function foldGateSite(rec, day, sub, px, py, pl) {
  const cur = rec && typeof rec === 'object' && Number.isSafeInteger(rec.d) && Array.isArray(rec.c) ? rec : null;
  if (cur && cur.d > day) return rec;
  const c = cur && cur.d === day ? cur.c.slice() : [];
  if (c.some((e) => e[3].includes(sub))) return rec;
  const i = c.findIndex((e) => e[0] === px && e[1] === py && e[2] === pl);
  if (i >= 0) {
    if (c[i][3].length >= GATE_SITE_VOTES_MAX) return rec;
    c[i] = [px, py, pl, [...c[i][3], sub]];
  } else {
    if (c.length >= GATE_SITE_CANDIDATES_MAX) return rec;
    c.push([px, py, pl, [sub]]);
  }
  return { d: day, c };
}

export function agreedGateSite(rec, day) {
  if (!rec || typeof rec !== 'object' || rec.d !== day || !Array.isArray(rec.c)) return null;
  let best = null;
  for (const e of rec.c) if (e[3].length >= GATE_SITE_AGREE && (!best || e[3].length > best[3].length)) best = e;
  return best ? { px: best[0], py: best[1], pl: best[2] } : null;
}
