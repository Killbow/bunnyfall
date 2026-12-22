// @ts-check
// A roaming hidden boss: its file's `boss.roams` lists wild spots, and each day it stands at one of them. Every boss
// that shares the same spots list takes a different spot that day (its `slot` in one shuffle of the list), so two
// hunters never share a night. Pure and clock-free (the caller passes the time), read by the client and the relay.
// Card: tools/codex/cards/shadow-hunts.md.

export const ROAM_DAY_MS = 24 * 3600 * 1000;
export const ROAM_TURN_MS = 12 * 3600 * 1000;   // the spots change at 12:00 UTC
export const ROAM_SPOTS_MIN = 2;
export const ROAM_SPOTS_MAX = 32;
const WORLD_X = 1000 * 32768, WORLD_Z = 500 * 32768;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const spotOk = (p) => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])
  && p[0] >= 0 && p[0] <= WORLD_X && p[1] >= 0 && p[1] <= WORLD_Z;

/** Whether a `roams` block is well formed. @param {any} r */
export function roamsOk(r) {
  return isObj(r) && Array.isArray(r.spots) && r.spots.length >= ROAM_SPOTS_MIN && r.spots.length <= ROAM_SPOTS_MAX
    && r.spots.every(spotOk) && Number.isInteger(r.slot) && r.slot >= 0 && r.slot < r.spots.length;
}

/** The roaming day a moment falls in. @param {number} nowMs */
export const roamDay = (nowMs) => Math.floor((nowMs - ROAM_TURN_MS) / ROAM_DAY_MS);

/** When the roaming day after this moment's begins, in ms. @param {number} nowMs */
export const roamNextTurn = (nowMs) => (roamDay(nowMs) + 1) * ROAM_DAY_MS + ROAM_TURN_MS;

/** The spots' order on a day: one seeded shuffle, the same for every boss on the same list. @param {number} n @param {number} day */
export function roamOrder(n, day) {
  let s = (Math.imul(day | 0, 0x9e3779b1) ^ Math.imul(n, 0x85ebca6b)) >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** The index of the spot a roaming boss stands at on a day. @param {{ spots: any[], slot: number }} roams @param {number} day */
export const roamSpotIndex = (roams, day) => roamOrder(roams.spots.length, day)[roams.slot];

/** @type {WeakMap<object, { day: number, site: any }[]>} */
const _sites = new WeakMap();

/**
 * A hidden boss's site on a day: a roaming boss's wild site moved to that day's spot (the same object for the same
 * day), any other boss's own site. @param {any} file a kit file @param {number} day
 */
export function bossSiteOnDay(file, day) {
  const b = file?.boss;
  if (!b?.roams || !b.site?.wild) return b?.site ?? null;
  const kept = _sites.get(b) ?? [];
  if (!_sites.has(b)) _sites.set(b, kept);
  const had = kept.find((k) => k.day === day);
  if (had) return had.site;
  const at = b.roams.spots[roamSpotIndex(b.roams, day)];
  const site = Object.freeze({ wild: Object.freeze({ at, r: b.site.wild.r }) });
  kept.push({ day, site });
  if (kept.length > 4) kept.shift();
  return site;
}

/** A hidden boss's site now. @param {any} file @param {number} nowMs */
export const bossSiteNow = (file, nowMs) => bossSiteOnDay(file, roamDay(nowMs));

/** Whether a boss roams. @param {any} file */
export const bossRoams = (file) => !!file?.boss?.roams;
