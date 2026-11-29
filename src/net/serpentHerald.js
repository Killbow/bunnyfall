// @ts-check
import { serpentDayAt, isSerpentDay, serpentAt, serpentTimes, serpentBossOf, sameSerpentSite, SERPENT_EVERY_DAYS, SERPENT_DIVE_MS } from './serpentLaw.js';
import { agreedGateSite, HERALD_FELL_KEEP_MS, GATE_SITE_SKEW_MS } from './gateHerald.js';
import { heraldCard, heraldName, heraldStamp, heraldWhen, heraldWho, heraldRole } from './herald/heraldCard.js';
import { SERPENT_TOP_MAX } from './wire.js';

export const serpentHeraldRole = (own, gate) => heraldRole(own) ?? heraldRole(gate);

/**
 * @param {{day: number, place?: string|null, role?: string|null}} o
 */
export function serpentOmenPost({ day, place = null, role = null }) {
  const t = serpentTimes(day), boss = serpentBossOf(day);
  const off = place ? heraldName(place) : '';
  return heraldCard({
    family: 'serpent', moment: 'Bells', role,
    title: `A great serpent is sighted ${off ? `off ${off}` : 'on the packet lanes'}`,
    ping: `${boss.name} rises ${heraldStamp(t.riseAt, 'R')}.`,
    text: `Bells ring in the harbors. ${boss.name}, ${boss.nick}, hunts until it dives, and every ship may join until then. One ship alone cannot bring it down: sail out together.`,
    fields: [['Rises', heraldWhen(t.riseAt)], ['Dives', heraldStamp(t.soundAt, 't')], ['Where', off ? `Off ${off}` : 'Ringed on your map']],
  });
}

/**
 * @param {{day: number, place?: string|null, top?: ReadonlyArray<string>, n?: number}} o
 */
export function serpentFellPost({ day, place = null, top = [], n = 0 }) {
  const boss = serpentBossOf(day);
  const off = place ? heraldName(place) : '';
  return heraldCard({
    family: 'serpent', moment: 'Slain',
    title: `${boss.name} is slain`,
    text: 'Its hoard goes to the ships that fought it.',
    fields: [['Where', off ? `Off ${off}` : null], ['Slain by', heraldWho((Array.isArray(top) ? top : []).slice(0, SERPENT_TOP_MAX), n)]],
  });
}

/**
 * @param {number} nowMs
 * @param {number} [postedDay]
 */
export function serpentHeraldOmenDue(nowMs, postedDay = -1) {
  const today = serpentDayAt(nowMs);
  const posted = Number.isSafeInteger(postedDay) && postedDay <= today ? postedDay : -1;
  for (let d = Math.max(0, today); d <= today + SERPENT_EVERY_DAYS; d++) {
    if (!isSerpentDay(d) || d <= posted) continue;
    const t = serpentTimes(d);
    if (t.riseAt <= nowMs) continue;
    return { day: d, at: Math.max(nowMs, t.omenAt) };
  }
  return null;
}

export const serpentHeraldFellLive = (day, nowMs) => isSerpentDay(day) && nowMs < serpentTimes(day).soundAt + SERPENT_DIVE_MS + HERALD_FELL_KEEP_MS;

export const serpentSiteDayOk = (day, nowMs) => Number.isSafeInteger(day) && (day === serpentAt(nowMs).day || day === serpentAt(nowMs + GATE_SITE_SKEW_MS).day);

export function agreedSerpentSite(rec, day) {
  const a = agreedGateSite(rec, day);
  return a ? { sx: a.px, sz: a.py, place: a.pl } : null;
}

/**
 * @param {{d: number, list: any[]}|null} fells
 * @param {any} rec
 * @param {number} postedDay
 * @param {number} nowMs
 */
export function serpentHeraldKill(fells, rec, postedDay, nowMs) {
  if (!fells || !Number.isSafeInteger(fells.d) || fells.d <= postedDay || !serpentHeraldFellLive(fells.d, nowMs)) return null;
  const site = agreedSerpentSite(rec, fells.d);
  const f = site ? (Array.isArray(fells.list) ? fells.list : []).find((g) => sameSerpentSite(g, site)) : null;
  return f ? { day: fells.d, place: site.place, top: f.top, n: f.n } : { wait: true };
}
