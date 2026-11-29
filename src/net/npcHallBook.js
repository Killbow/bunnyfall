// @ts-check
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { GUILD_FACTION_IDS } from '../guilds/guildFactions.js';
import { guildGroupOfFaction } from '../guilds/guilds.js';
import { createGuildForGroup } from '../guilds/guildVariants.js';
import { isRollFaction, hallReportOf } from './npcChapterLaw.js';
import { isBunnyFaction } from './bunnyGuildLaw.js';
import { turnedDayOf } from './dayTurn.js';

export const HALL_REPORTED_KEY = 'chap2.halls';
export const HALL_DONE = 1_000_000;
export const HALL_REPORTED_MAX = 200;
export const HALL_STOPS = Object.freeze(['chapters-closed', 'halls-need-account', 'no-session', 'auth']);
const HALL_DONE_ERRORS = Object.freeze(['hall-struck']);

/** @type {Set<number>} */
const HIDDEN = new Set([GUILD_FACTION_IDS.ThievesGuild, GUILD_FACTION_IDS.DarkBrotherhood]);

/**
 * @param {ReadonlyArray<any>} buildings
 * @param {any} factionDict
 * @returns {number[]}
 */
export function hallFactionsOf(buildings, factionDict) {
  if (!factionDict) return [];
  /** @type {Set<number>} */
  const out = new Set();
  for (const b of buildings ?? []) {
    const id = b?.factionId;
    if (HIDDEN.has(id)) { out.add(id); continue; }
    if (isBunnyFaction(id)) { out.add(id); continue; }
    if (!id || (b?.buildingType !== BUILDING_TYPES.GuildHall && b?.buildingType !== BUILDING_TYPES.Temple)) continue;
    const f = chapterFactionOf(id, factionDict);
    if (f != null) out.add(f);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * @param {unknown} id
 * @param {any} factionDict
 * @returns {number | null}
 */
export function chapterFactionOf(id, factionDict) {
  if (HIDDEN.has(/** @type {number} */ (id))) return /** @type {number} */ (id);
  if (typeof id !== 'number' || !id || !factionDict) return null;
  const f = createGuildForGroup(guildGroupOfFaction(factionDict, id), id, factionDict)?.factionId;
  return isRollFaction(f) && !HIDDEN.has(/** @type {number} */ (f)) ? /** @type {number} */ (f) : null;
}

/** @param {{ door: { witness: (hall: any) => Promise<any> }, storage?: any, nowMs?: () => number, turnMs?: number }} o */
export function createHallBook({ door, storage = null, nowMs = () => Date.now(), turnMs = 0 }) {
  /** @type {Record<string, number> | null} */
  let reported = null;
  let stopped = false;
  const table = () => {
    if (reported) return reported;
    reported = {};
    try {
      const v = JSON.parse(storage?.getItem?.(HALL_REPORTED_KEY) ?? 'null');
      if (v && typeof v === 'object' && !Array.isArray(v)) reported = v;
    } catch { }
    return /** @type {Record<string, number>} */ (reported);
  };
  const write = (/** @type {Record<string, number>} */ t) => {
    reported = Object.fromEntries(Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, HALL_REPORTED_MAX));
    try { storage?.setItem?.(HALL_REPORTED_KEY, JSON.stringify(reported)); } catch { }
  };
  const dayNow = () => turnedDayOf(nowMs(), turnMs);
  return {
    get stopped() { return stopped; },
    /** @param {any} report */
    async witness(report) {
      const h = hallReportOf(report);
      if (!h || stopped) return false;
      const t = table();
      const at = t[String(h.key)];
      if (at === dayNow() || at >= HALL_DONE) return false;
      t[String(h.key)] = dayNow();
      write(t);
      let r = null;
      try { r = await door.witness(h); } catch { }
      if (HALL_STOPS.includes(r?.error) || (r?.ok && r.data?.why === 'young')) stopped = true;
      if ((r?.ok && r.data?.counted === true) || HALL_DONE_ERRORS.includes(r?.error)) { t[String(h.key)] = HALL_DONE + dayNow(); write(t); }
      return true;
    },
  };
}

// Whether the player may run these commands is the service's check, not this function's.
export const HALL_USAGE = 'Usage: /hall audit lists the towns of this region the audit names. /hall strike <map id> strikes a false town.';
export function parseHallCommand(/** @type {unknown} */ text) {
  const m = /^\/hall(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [op, key, ...more] = (m[1] ?? '').trim().split(/\s+/).filter(Boolean);
  const o = String(op ?? '').toLowerCase();
  if (o === 'audit' && key == null) return { op: 'audit' };
  const k = Number(key);
  if (o !== 'strike' || !/^\d+$/.test(key ?? '') || !Number.isSafeInteger(k) || k > 0xffffffff || more.length) return { error: HALL_USAGE };
  return { op: 'strike', key: k };
}

export function hallAuditLines(/** @type {any} */ data, /** @type {(f: number) => string} */ name) {
  const towns = (data?.towns ?? []).filter((/** @type {any} */ t) => t.audit);
  if (!towns.length) return [`No town of this region is on the halls' audit list (${data?.ignored ?? 0} accounts ignored).`];
  return towns.map((/** @type {any} */ t) => `Town ${t.key}: ${t.state}, ${t.witnesses} witnesses - ${(t.factions ?? []).map(name).join(', ') || 'no hall'}`);
}
