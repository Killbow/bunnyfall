import { QUEST_OWN_SECOND_KEYS, QUEST_WORLD_SECOND_KEYS, shiftQuestStamps, markOwnClock } from '../systems/quest/questStamps.js';
import { LEGACY_VENDOR } from '../systems/legacy/family.js';
import { skyOfEventLaw, eventOfSkyLaw } from '../weather/skyCalendar.js';
import { markRealmCopy } from './realmCopyMark.js';

// A copy between the lanes rebases the world stamps between classicMinutes, the character clock,
// and worldMinutes, the shared clock.
export const SAVE_CLOCK_MAX = 2 ** 31;
// A save clock is classic minutes below 2^31; anything else reads as null.
export const saneSaveClock = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < SAVE_CLOCK_MAX ? v : null);

export { QUEST_OWN_SECOND_KEYS, QUEST_WORLD_SECOND_KEYS };

const STOCK_DAYS_PER_YEAR = 360;
const stockDayIndex = (d) => Math.floor(d / 1000) * STOCK_DAYS_PER_YEAR + (d % 1000) - 1;
const stockDateOf = (i) => Math.floor(i / STOCK_DAYS_PER_YEAR) * 1000 + (i % STOCK_DAYS_PER_YEAR) + 1;
const shiftStockDate = (d, days) => (Number.isFinite(d) && d > 1 ? stockDateOf(stockDayIndex(Math.floor(d)) + days) : d);

function rebaseWorldStamps(copy, delta, days, { questOwn = false } = {}) {
  if (!delta) return copy;
  if (copy.quest) shiftQuestStamps(copy.quest, delta * 60, { own: questOwn, world: true });
  for (const r of copy.talk?.listRumorMill ?? []) if (r && Number.isFinite(r.timeLimit) && r.timeLimit > 0) r.timeLimit += delta;
  if (Array.isArray(copy.spawns)) {
    copy.spawns = copy.spawns.map((row) => (Array.isArray(row) ? row.map((v, i) => (i > 0 && Number.isFinite(v) ? v + delta : v)) : row));
  }
  for (const c of copy.world?.camps ?? []) {
    if (c && Number.isFinite(c.litUntil)) c.litUntil += delta;
    if (c && Number.isFinite(c.placedAt)) c.placedAt += delta;
  }
  const ledger = copy.modData?.[BOUNTY_RECORD_VENDOR];
  for (const h of Array.isArray(ledger?.held) ? ledger.held : []) if (h && Number.isFinite(h.takenAt)) h.takenAt = Math.max(0, h.takenAt + delta);
  const paidAt = ledger?.paidAt && typeof ledger.paidAt === 'object' ? ledger.paidAt : {};
  for (const k of Object.keys(paidAt)) if (Number.isSafeInteger(paidAt[k])) paidAt[k] = Math.max(0, paidAt[k] + delta);
  if (days) {
    const cap = copy.modData?.[CAPTAIN_RECORD_VENDOR];
    for (const map of [cap?.ether?.legends, cap?.ether?.harvested]) {
      if (map && typeof map === 'object') for (const k of Object.keys(map)) if (Number.isFinite(map[k])) map[k] += days;
    }
    if (cap?.dealt && typeof cap.dealt === 'object' && Number.isFinite(cap.dealt.day)) cap.dealt.day += days;
    for (const scene of copy.sceneCache?.scenes ?? []) {
      for (const c of scene?.lootContainers ?? []) {
        if (!c || typeof c !== 'object') continue;
        c.stockedDate = shiftStockDate(c.stockedDate, days);
        c.openedOn = shiftStockDate(c.openedOn, days);
      }
    }
  }
  return copy;
}
const daysBetween = (to, from) => Math.floor(Math.floor(to) / 1440) - Math.floor(Math.floor(from) / 1440);

function moveBanishments(copy, toEnd) {
  for (const r of Array.isArray(copy.regionConditions) ? copy.regionConditions : []) {
    if (r && typeof r === 'object' && Number.isFinite(r.b)) r.b = toEnd(r.b);
  }
}

// Equals RAIDING_PARTIES_VENDOR in worldEvents/raidingParties.js, which this module does not import.
export const RAID_RECORD_VENDOR = 'world-events-raiding-parties';

// A copy is a new character of no house, so the line's record goes, or its people would play as the original's.
function dropLineage(copy) {
  if (copy.modData && typeof copy.modData === 'object') delete copy.modData[LEGACY_VENDOR];
}
// Equals BOUNTY_VENDOR in guilds/bountyBoard.js, which this module does not import.
export const BOUNTY_RECORD_VENDOR = 'bountyBoard';
// Equals CAPTAIN_SAVE_VENDOR in systems/naval/captainLedger.js, which this module does not import.
export const CAPTAIN_RECORD_VENDOR = 'Captain';
// The sea season figures belong to the realm alone, so neither door carries them.
function dropSeason(copy) {
  const e = copy.modData?.[CAPTAIN_RECORD_VENDOR]?.ether;
  if (e && typeof e === 'object') e.season = null;
}

export function offlineCopyOf(snap) {
  const copy = JSON.parse(JSON.stringify(snap ?? null));
  if (!copy || typeof copy !== 'object') return copy;
  dropLineage(copy);
  dropSeason(copy);
  const own = saneSaveClock(copy.classicMinutes), world = saneSaveClock(copy.worldMinutes);
  // Offline has one clock, so worldMinutes goes; a snap without it is returned as a plain copy.
  delete copy.worldMinutes;
  delete copy.joinFresh;
  delete copy.realmHeld;
  markRealmCopy(copy);
  if (own === null || world === null) return copy;
  if (copy.modData && typeof copy.modData === 'object') delete copy.modData[RAID_RECORD_VENDOR];
  rebaseWorldStamps(copy, Math.floor(own) - Math.floor(world), daysBetween(own, world), { questOwn: 'legacy' });
  moveBanishments(copy, (b) => Math.floor(own) + (skyOfEventLaw(b) - skyOfEventLaw(Math.floor(world))));
  if (copy.quest) markOwnClock(copy.quest, Math.floor(own) * 60);
  return copy;
}

export function onlineCopyOf(snap, worldNow) {
  const copy = JSON.parse(JSON.stringify(snap ?? null));
  if (!copy || typeof copy !== 'object') return copy;
  dropLineage(copy);
  dropSeason(copy);
  if (!Number.isFinite(worldNow)) return copy;
  const own = saneSaveClock(copy.classicMinutes);
  copy.worldMinutes = Math.floor(worldNow);
  // The save says it left the world at this minute and joins fresh, so the first load pays no absence.
  copy.joinFresh = true;
  if (own === null) return copy;
  rebaseWorldStamps(copy, Math.floor(worldNow) - Math.floor(own), daysBetween(worldNow, own));
  moveBanishments(copy, (b) => eventOfSkyLaw(skyOfEventLaw(Math.floor(worldNow)) + (b - Math.floor(own))));
  if (copy.quest) markOwnClock(copy.quest, Math.floor(own) * 60);
  return copy;
}
