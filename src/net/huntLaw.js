// @ts-check
import { BOUNTY_TIERS, BOUNTY_FULL_PURSE, BOUNTY_LEVEL_MAX, bountyTierIndex, parseBountyId, bountyHash, MINUTES_PER_DAY } from '../guilds/bountyBoard.js';
import { sharedClassicMinutes, ONLINE_MINUTES_PER_MS } from './wire.js';
import { seatWeekOf } from './townSeatLaw.js';
import { PROFESSIONS } from './professionLaw.js';

export const HUNT_RUNGS = Object.freeze([
  Object.freeze({ id: 'unblooded', at: 0 }),
  Object.freeze({ id: 'tracker', at: 5 }),
  Object.freeze({ id: 'hunter', at: 15 }),
  Object.freeze({ id: 'stalker', at: 40 }),
  Object.freeze({ id: 'slayer', at: 100 }),
  Object.freeze({ id: 'huntmaster', at: 250 }),
]);
const clearsOk = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
export const huntRungOf = (clears) => HUNT_RUNGS.reduce((r, x, i) => (clearsOk(clears) >= x.at ? i : r), 0);
export const huntNextRung = (clears) => HUNT_RUNGS[huntRungOf(clears) + 1] ?? null;
export const HUNT_MARK_RUNG = 3;
export const huntMarksOpen = (clears) => huntRungOf(clears) >= HUNT_MARK_RUNG;

export const GAME_DAYS_PER_UTC_DAY = Math.round((86_400_000 * ONLINE_MINUTES_PER_MS) / MINUTES_PER_DAY);
export const HUNT_CLEARS_DAY_MAX = 750;
export const HUNT_CLEAR_LATE_DAYS = GAME_DAYS_PER_UTC_DAY;
export const huntGameDayAt = (nowMs) => Math.floor(sharedClassicMinutes(nowMs) / MINUTES_PER_DAY);
export const huntWeekAt = (nowMs) => seatWeekOf(nowMs);

export const HUNT_MARK_ID_RE = /^m\.(\d{1,5})\.(\d{1,3})\.(\d{1,3})\.(\d{1,2})$/;
const clampLevel = (level) => Math.max(1, Math.min(BOUNTY_LEVEL_MAX, Math.trunc(Number(level) || 1)));
export const huntMarkId = (week, px, py, level) => `m.${week}.${px}.${py}.${clampLevel(level)}`;
export function parseHuntMarkId(id) {
  const m = HUNT_MARK_ID_RE.exec(String(id ?? ''));
  if (!m) return null;
  const [week, px, py, level] = m.slice(1).map(Number);
  if (px >= 1000 || py >= 500 || level < 1) return null;
  return { week, px, py, level };
}

/**
 * @param {unknown} id
 * @param {number} nowMs
 */
export function huntClearOf(id, nowMs) {
  const b = parseBountyId(id);
  if (b) {
    const today = huntGameDayAt(nowMs);
    if (b.day < today - HUNT_CLEAR_LATE_DAYS) return { why: 'late' };
    if (b.day > today + 1) return { why: 'early' };
    return { kind: 'board', id: String(id), key: b.slotKey, level: b.level, tier: bountyTierIndex(b.level) };
  }
  const m = parseHuntMarkId(id);
  if (!m) return { why: 'id' };
  const week = huntWeekAt(nowMs);
  if (m.week < week - 1) return { why: 'late' };
  if (m.week > week) return { why: 'early' };
  return { kind: 'mark', id: String(id), key: `m.${m.week}`, level: m.level, tier: bountyTierIndex(m.level), week: m.week };
}

export const HUNT_LEVEL_AHEAD = 2;
export function huntTierFits(level, seen) {
  if (!Number.isSafeInteger(seen) || seen < 1) return true;
  return level <= seen + HUNT_LEVEL_AHEAD && bountyTierIndex(level) >= bountyTierIndex(seen) - 1;
}

export const HUNT_MARK_NAMES = Object.freeze([
  'Grimtooth', 'Ashmaw', 'Scarneck', 'Bloodhide', 'Gorefang', 'Hollowgut', 'Nightclaw', 'Rotmaw',
  'Stonehide', 'Greymaw', 'Mudjaw', 'Ironback', 'Blackmane', 'Hookclaw', 'Soot', 'Rimefang',
]);
const SALT = Object.freeze({ beast: 0x6d1, name: 0x6d2, site: 0x6d3, traits: 0x6d4 });
export function huntMarkOf(week, level) {
  const tier = bountyTierIndex(level);
  const foes = BOUNTY_TIERS[tier].foes;
  return {
    tier, foe: foes[bountyHash(week, tier, SALT.beast) % foes.length],
    name: HUNT_MARK_NAMES[bountyHash(week, tier, SALT.name) % HUNT_MARK_NAMES.length],
  };
}
export const huntMarkSeed = (week, tier) => bountyHash(week, tier, SALT.traits);
export const huntMarkSite = (week, px, py, sites) => (Array.isArray(sites) && sites.length ? sites[bountyHash(week, px, py, SALT.site) % sites.length] : null);
export const HUNT_MARK_PURSE_X = 3;
export const HUNT_MARK_TOP_PURSE = 2000;   // ten times, with the boards' purses (bountyBoard.js)
export const huntMarkGold = (level) => {
  const tier = bountyTierIndex(level);
  return HUNT_MARK_PURSE_X * (tier < BOUNTY_FULL_PURSE.length ? BOUNTY_FULL_PURSE[tier] : HUNT_MARK_TOP_PURSE);
};

export const HUNT_TITLES = Object.freeze([['bloodhound', 25], ['beastbane', 100], ['grandhuntsman', 300], ['huntlegend', 750]].map((r) => Object.freeze(r)));
export const MASTERY_TITLES = Object.freeze(Object.fromEntries(PROFESSIONS.map((p) => [p.id, `master${p.id}`])));
export const SEA_TITLES = Object.freeze([['serpenthunter', 10], ['deepbane', 40]].map((r) => Object.freeze(r)));
export const MASTERY_MARKS = Object.freeze([...HUNT_TITLES.map(([t]) => t), ...Object.values(MASTERY_TITLES), ...SEA_TITLES.map(([t]) => t)]);

export function masteryMarksOf({ clears = 0, masters = [], serpents = 0 } = {}) {
  const out = [];
  for (const [t, n] of HUNT_TITLES) if (clearsOk(clears) >= n) out.push(t);
  for (const p of PROFESSIONS) if (Array.isArray(masters) && masters.includes(p.id)) out.push(MASTERY_TITLES[p.id]);
  for (const [t, n] of SEA_TITLES) if (clearsOk(serpents) >= n) out.push(t);
  return out;
}
