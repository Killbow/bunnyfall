// @ts-check
import { gateHash } from './gateLaw.js';
import { VEIN_TABLES, regionSignature } from './nodeLaw.js';
import { CLIMATES } from '../formats/mapsTables.js';
import { MARKS_FAUCETS } from './marksLaw.js';
import { watchPixelOk } from './watchReceipt.js';

export const MOTHERLODE_SALT = 0x6d1d;
export const MOTHERLODES_A_DAY = 3;
export const MOTHERLODE_STRIKERS = 20;
export const MOTHERLODE_SILVER = MARKS_FAUCETS.motherlode.amount;
export const MOTHERLODE_TIER = 6;
export const MOTHERLODE_RANK = 25;
export const MOTHERLODE_THIRD_S = 8 * 3600;
export const MOTHERLODE_RISE_SPREAD_S = 6 * 3600;
export const MOTHERLODE_OPEN_S = 2 * 3600;
export const MOTHERLODE_WARN_S = 600;
export const MOTHERLODE_SENSE_WARN_S = 1800;
export const MOTHERLODE_WATCH_S = 600;
// Equals SKEW_S in src/net/identityToken.js, which is not imported so this law stays a leaf.
export const MOTHERLODE_WATCH_AHEAD_S = 30;
export const motherlodeWatchOk = (i, at) => Number.isSafeInteger(i) && i >= at - MOTHERLODE_WATCH_S && i <= at + MOTHERLODE_WATCH_AHEAD_S;
export const MOTHERLODE_ORES = Object.freeze(['ore:adamantium', 'ore:ebony', 'ore:orichalcum']);
export const MOTHERLODE_CLIMATES = Object.freeze(/** @type {number[]} */ ([CLIMATES.Mountain, CLIMATES.MountainWoods, CLIMATES.Desert, CLIMATES.Desert2]));
export const MOTHERLODE_YIELD = Object.freeze([4, 6]);

export const motherlodeKey = (day, k) => `mlode:${day}:${k}`;
export const MOTHERLODE_KEY_RE = /^mlode:(0|[1-9]\d{0,6}):([0-2])$/;
export function parseMotherlodeKey(key) {
  const m = typeof key === 'string' ? MOTHERLODE_KEY_RE.exec(key) : null;
  return m ? { day: Number(m[1]), k: Number(m[2]) } : null;
}
const unit = (day, k, j) => gateHash(MOTHERLODE_SALT, day, k, j) / 4294967296;

export function motherlodeTimes(day, k) {
  const opensAt = day * 86400 + k * MOTHERLODE_THIRD_S + Math.floor((unit(day, k, 1) * MOTHERLODE_RISE_SPREAD_S) / 60) * 60;
  return { opensAt, closesAt: opensAt + MOTHERLODE_OPEN_S };
}
export function motherlodeOre(day, k, region) {
  const sig = region == null ? null : regionSignature(region)?.ore ?? null;
  if (sig && MOTHERLODE_ORES.includes(sig)) return sig;
  return MOTHERLODE_ORES[Math.min(MOTHERLODE_ORES.length - 1, Math.floor(unit(day, k, 2) * MOTHERLODE_ORES.length))];
}
export const motherlodeGround = (climate) => !!VEIN_TABLES[climate];

/**
 * @param {number} day
 * @param {Array<{ x: number, y: number, climate: number, region: number }>} candidates
 */
export function motherlodeSites(day, candidates) {
  // Candidates sort by y then x, so every reader of the same ground picks the same lodes.
  const all = (candidates ?? []).filter((c) => c && watchPixelOk(c.x, c.y) && motherlodeGround(c.climate))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const rich = all.filter((c) => MOTHERLODE_CLIMATES.includes(c.climate));
  const pool = (rich.length >= MOTHERLODES_A_DAY ? rich : all).slice();
  const out = [];
  for (let k = 0; k < MOTHERLODES_A_DAY && pool.length; k++) {
    const i = Math.min(pool.length - 1, Math.floor(unit(day, k, 0) * pool.length));
    const [c] = pool.splice(i, 1);
    out.push({ k, key: motherlodeKey(day, k), x: c.x, y: c.y, climate: c.climate, region: c.region, material: motherlodeOre(day, k, c.region), ...motherlodeTimes(day, k) });
  }
  return out;
}
export const motherlodeOpen = (lode, nowS) => !!lode && nowS >= lode.opensAt && nowS < lode.closesAt;
export const motherlodeYield = (roll, clean) => {
  const base = MOTHERLODE_YIELD[0] + Math.max(0, Math.min(MOTHERLODE_YIELD[1] - MOTHERLODE_YIELD[0], Math.floor(roll)));
  return clean ? Math.floor(base * 1.5) : base;
};
export const motherlodeWarnS = (sense) => (sense ? MOTHERLODE_SENSE_WARN_S : MOTHERLODE_WARN_S);
