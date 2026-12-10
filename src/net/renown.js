// @ts-check
import { RENOWN_MAX } from './identityToken.js';

export { RENOWN_MAX };

// Integer arithmetic only: every end must agree on each level boundary, and engines round powers differently.
export function renownXpFor(level) {
  const L = Math.max(1, Math.min(RENOWN_MAX, Math.trunc(Number(level) || 1)));
  const n = L - 1;
  return 10 * Math.floor((n * n * n * (n + 10) + 300 * n) / 30);
}

export const RENOWN_XP_MAX = renownXpFor(RENOWN_MAX);

// XP earned past Renown 50 is kept for Legend ranks 6 to 10 (src/net/legendLaw.js): each costs what Renown 40 to 50
// costs. A track stores at most RENOWN_XP_KEEP; the level still stops at RENOWN_MAX.
export const RENOWN_XP_PER_LEGEND = RENOWN_XP_MAX - renownXpFor(RENOWN_MAX - 10);
export const RENOWN_LEGEND_PAST_MAX = 5;
export const RENOWN_XP_KEEP = RENOWN_XP_MAX + RENOWN_LEGEND_PAST_MAX * RENOWN_XP_PER_LEGEND;

// The XP a track holds past Renown 50.
export const renownXpPastMax = (xp) => (Number.isFinite(xp) ? Math.max(0, Math.min(RENOWN_XP_KEEP, Math.trunc(xp)) - RENOWN_XP_MAX) : 0);

// The part of a credit that moved the track below Renown 50, so what counted only below the cap before XP was kept
// past it (seat influence, Company territory) still counts only that part.
export const renownCreditBelowMax = (before, after) => Math.max(0, Math.min(RENOWN_XP_MAX, Math.trunc(Number(after) || 0)) - Math.min(RENOWN_XP_MAX, Math.max(0, Math.trunc(Number(before) || 0))));

export function renownForXp(xp) {
  const x = Number.isFinite(xp) ? Math.max(0, Math.trunc(xp)) : 0;
  let L = 1;
  while (L < RENOWN_MAX && renownXpFor(L + 1) <= x) L++;
  return L;
}

export function renownProgress(xp) {
  const total = Number.isFinite(xp) ? Math.max(0, Math.min(RENOWN_XP_MAX, Math.trunc(xp))) : 0;
  const level = renownForXp(total);
  if (level >= RENOWN_MAX) return { level, xp: total, into: 0, need: 0, frac: 1 };
  const from = renownXpFor(level);
  const need = renownXpFor(level + 1) - from;
  const into = total - from;
  return { level, xp: total, into, need, frac: need > 0 ? into / need : 0 };
}

export const RENOWN_KILL_XP_PER_LEVEL = 10;
export const RENOWN_KILL_LEVEL_MAX = 30;
export const RENOWN_QUEST_XP_BASE = 100;
export const RENOWN_QUEST_XP_PER_LEVEL = 40;
export const RENOWN_QUEST_LEVEL_MAX = 30;
export const RENOWN_OVER_MAX = 3;
export const RENOWN_PARTY_BONUS_PCT = 10;
export const RENOWN_PARTY_COUNT_MAX = 8;
export const RENOWN_RATE_PCT = 75;

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

// The rate is applied once, floored to a whole XP, so every end agrees.
export const renownRate = (fullXp) => Math.floor((Math.max(0, Math.trunc(Number(fullXp) || 0)) * RENOWN_RATE_PCT) / 100);

export const renownCeiling = (renown) => clampInt(renown ?? 1, 1, RENOWN_MAX) + RENOWN_OVER_MAX;

export const renownKillXp = (foeLevel, renown = null) => renownRate(RENOWN_KILL_XP_PER_LEVEL * Math.min(clampInt(foeLevel, 1, RENOWN_KILL_LEVEL_MAX), renownCeiling(renown)));

export const renownQuestXp = (characterLevel, renown = null) => renownRate(RENOWN_QUEST_XP_BASE + RENOWN_QUEST_XP_PER_LEVEL * Math.min(clampInt(characterLevel, 1, RENOWN_QUEST_LEVEL_MAX), renownCeiling(renown)));

export const RENOWN_RAID_QUESTS = 3;
export const renownRaidXp = (renown = null) => RENOWN_RAID_QUESTS * renownQuestXp(RENOWN_QUEST_LEVEL_MAX, renown);
export const RENOWN_SERPENT_QUESTS = 6;
export const renownSerpentXp = (renown = null) => RENOWN_SERPENT_QUESTS * renownQuestXp(RENOWN_QUEST_LEVEL_MAX, renown);

export function renownPartyXp(xp, present) {
  const n = clampInt(present, 1, RENOWN_PARTY_COUNT_MAX);
  return Math.round((Math.max(0, Math.trunc(Number(xp) || 0)) * (100 + RENOWN_PARTY_BONUS_PCT * (n - 1))) / 100);
}

export const RENOWN_HP_PER_LEVEL = 3;
export const RENOWN_MP_PER_LEVEL = 2;

export function renownBonus(level) {
  const L = clampInt(level, 1, RENOWN_MAX);
  return { hp: RENOWN_HP_PER_LEVEL * (L - 1), mp: RENOWN_MP_PER_LEVEL * (L - 1) };
}

export const RENOWN_XP_REPORT_MAX = 5_000;
export const RENOWN_TRACKS_MAX = 60;
export const RENOWN_NAME_MAX = 32;
export const RENOWN_REPORT_MS = 60_000;
export const RENOWN_COALESCE_MS = 5 * 60_000;
// A report id is drawn once per report and resent on retries, so the service does not credit a repeat twice.
export const RENOWN_RID_RE = /^[0-9a-f]{16}$/;
export const renownRidOf = (rid) => (typeof rid === 'string' && RENOWN_RID_RE.test(rid) ? rid : null);

export function renownText(level) {
  if (!Number.isSafeInteger(level) || level < 1 || level > RENOWN_MAX) return null;
  return String(level);
}

export const groupedXp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function renownProgressText(xp) {
  const p = renownProgress(xp);
  if (p.level >= RENOWN_MAX) return 'the highest there is';
  return `${groupedXp(p.into)} / ${groupedXp(p.need)} XP to Renown ${p.level + 1}`;
}
