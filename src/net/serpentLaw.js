// @ts-check
import { sharedClassicMinutes, wallMsForClassicMinutes } from './wire.js';
import { gateHash, PIXEL_M, EVENT_OFF_DAYS } from './gateLaw.js';
import { contentOn } from '../mods/contentOff.js';

// Equal to MINUTES_PER_DAY in src/world/gameDate.js and GATE_DAY_MINUTES in gateLaw.js.
export const SERPENT_DAY_MINUTES = 1440;
export const SERPENT_OMEN_MINUTE = 2 * 60;
export const SERPENT_RISE_MINUTE = 5 * 60;
export const SERPENT_SEAL_MINUTE = 8 * 60;
export const SERPENT_SOUND_MINUTE = 10 * 60;
export const SERPENT_EVERY_DAYS = 2;
export const SERPENT_DAY_PHASE = 1;
export const SERPENT_SURFACE_MS = 12_000;
export const SERPENT_DIVE_MS = 15_000;
// Every client rolls a serpent's lane and spot with this salt, so changing it moves every serpent in the Bay.
export const SERPENT_SALT = 0x5e7a;

// The same day as gameDayAt in gateLaw.js.
export const serpentDayAt = (nowMs) => Math.floor(sharedClassicMinutes(nowMs) / SERPENT_DAY_MINUTES);
export const isSerpentDay = (day) => contentOn('seaSerpent') && Number.isSafeInteger(day) && day >= 0 && day % SERPENT_EVERY_DAYS === SERPENT_DAY_PHASE;

/**
 * @param {number} day
 */
export function serpentTimes(day) {
  let t = _timesOf.get(day);
  if (t) return t;
  const base = day * SERPENT_DAY_MINUTES;
  const at = (minute) => Math.round(wallMsForClassicMinutes(base + minute));
  t = Object.freeze({ day, omenAt: at(SERPENT_OMEN_MINUTE), riseAt: at(SERPENT_RISE_MINUTE), sealAt: at(SERPENT_SEAL_MINUTE), soundAt: at(SERPENT_SOUND_MINUTE) });
  if (_timesOf.size >= 8) _timesOf.delete(_timesOf.keys().next().value);
  _timesOf.set(day, t);
  return t;
}
const _timesOf = new Map();
/** @type {ReturnType<typeof serpentTimes>|null} */
let OFF_SERPENT_TIMES = null;

/**
 * @param {number} nowMs
 */
export function serpentAt(nowMs) {
  let day = serpentDayAt(nowMs);
  // Switched off, no serpent day ever comes: one far day, so the search never runs forever.
  if (!contentOn('seaSerpent')) return (OFF_SERPENT_TIMES ??= serpentTimes(EVENT_OFF_DAYS));
  if (isSerpentDay(day) && nowMs < serpentTimes(day).soundAt + SERPENT_DIVE_MS) return serpentTimes(day);
  day++;
  while (!isSerpentDay(day)) day++;
  return serpentTimes(day);
}

export const SERPENT_PHASES = Object.freeze(['quiet', 'omen', 'rising', 'hunt', 'late', 'slain', 'sounding', 'gone']);

/**
 * @param {{omenAt:number, riseAt:number, sealAt:number, soundAt:number}|null} t
 * @param {number} nowMs
 * @param {number|null} [fellAt]
 */
export function serpentPhase(t, nowMs, fellAt = null) {
  if (!t || !Number.isFinite(nowMs)) return 'quiet';
  const slain = Number.isFinite(fellAt) && /** @type {number} */ (fellAt) >= t.riseAt && /** @type {number} */ (fellAt) < t.soundAt;
  const end = slain ? /** @type {number} */ (fellAt) : t.soundAt;
  if (nowMs >= end + SERPENT_DIVE_MS) return 'gone';
  if (nowMs >= end) return slain ? 'slain' : 'sounding';
  if (nowMs >= t.sealAt) return 'late';
  if (nowMs >= t.riseAt + SERPENT_SURFACE_MS) return 'hunt';
  if (nowMs >= t.riseAt) return 'rising';
  if (nowMs >= t.omenAt) return 'omen';
  return 'quiet';
}

export const serpentSwims = (phase) => phase === 'rising' || phase === 'hunt' || phase === 'late' || phase === 'slain' || phase === 'sounding';
export const serpentMarked = (phase) => phase !== 'quiet' && phase !== 'gone';
export const serpentAdmits = (day, nowMs) => { const t = serpentTimes(day); return isSerpentDay(day) && nowMs >= t.riseAt && nowMs < t.soundAt; };
export const serpentHolds = (day, nowMs) => { const t = serpentTimes(day); return isSerpentDay(day) && nowMs >= t.riseAt && nowMs < t.soundAt + SERPENT_DIVE_MS; };

export function serpentCountdown(t, nowMs, phase = serpentPhase(t, nowMs)) {
  if (!t) return null;
  if (phase === 'omen') return { to: 'rise', ms: Math.max(0, t.riseAt - nowMs) };
  if (phase === 'rising' || phase === 'hunt' || phase === 'late') return { to: 'sound', ms: Math.max(0, t.soundAt - nowMs) };
  return null;
}
export function serpentClock(ms) {
  const s = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}
export const serpentCountdownWords = (cd) => (cd ? `${cd.to === 'rise' ? 'rises' : 'dives'} in ${serpentClock(cd.ms)}` : null);

export const serpentRoll = (day, k) => gateHash(SERPENT_SALT, day, k);
const unit = (day, k) => serpentRoll(day, k) / 4294967296;
export const SERPENT_LANE_TRIES = 24;
export const serpentLaneOf = (day, i, n) => (n > 0 ? serpentRoll(day, 100 + i) % n : -1);
export const SERPENT_ALONG = Object.freeze([0.3, 0.7]);
export const serpentAlongOf = (day, i) => SERPENT_ALONG[0] + unit(day, 200 + i) * (SERPENT_ALONG[1] - SERPENT_ALONG[0]);
export const serpentRiseYaw = (day) => unit(day, 7) * 2 * Math.PI;

// Equal to PIXEL_UNITS in wire.js (32768) over PIXEL_M in gateLaw.js (819.2).
export const SERPENT_NATIVE_PER_M = 40;
export const serpentSiteKey = (sx, sz) => `${Math.round(sx)},${Math.round(sz)}`;
export const sameSerpentSite = (a, b) => !!a && !!b && Number.isFinite(a.sx) && Number.isFinite(a.sz) && Number.isFinite(b.sx) && Number.isFinite(b.sz)
  && serpentSiteKey(a.sx, a.sz) === serpentSiteKey(b.sx, b.sz);

export const SERPENT_RING_PIXELS = 3;
export const SERPENT_RING_SHIFT_PIXELS = 1.2;
/**
 * @param {number} day
 * @param {number} sx
 * @param {number} sz
 */
export function serpentRing(day, sx, sz) {
  const gx = sx / (PIXEL_M * SERPENT_NATIVE_PER_M), gy = 500 - sz / (PIXEL_M * SERPENT_NATIVE_PER_M);
  const a = unit(day, 8) * 2 * Math.PI, r = Math.sqrt(unit(day, 9)) * SERPENT_RING_SHIFT_PIXELS;
  return { cx: gx + Math.cos(a) * r, cy: gy + Math.sin(a) * r, r: SERPENT_RING_PIXELS, gx, gy };
}

export const SERPENT_BOSSES = Object.freeze([
  Object.freeze({ id: 'sethrakul', name: 'Sethrakul', title: 'the Shed-Skin of Satakal', nick: 'the Old Coil' }),
]);
/** @param {number} day */
export const serpentBossOf = (day) => SERPENT_BOSSES[serpentRoll(day, 5) % SERPENT_BOSSES.length];
export const serpentBossById = (id) => SERPENT_BOSSES.find((b) => b.id === id) ?? SERPENT_BOSSES[0];

export const sightingLine = ({ near, at, boss }) => `Bells ring in the harbors: a great serpent is sighted off ${near}. ${boss} rises at ${at} your time.`;
export const risingLine = ({ near, boss, left }) => `${boss} rises off ${near}. It dives in ${left}. Sail out and join the fight.`;
export const sealLine = ({ near, boss, at }) => `A storm breaks over ${boss}'s waters off ${near}, but every ship may still join the fight. It dives at ${at} your time.`;
export const soundLine = ({ near, boss }) => `${boss} dives off ${near} and is gone into the deep.`;
export function slainLine({ near, boss, top }) {
  const names = (Array.isArray(top) ? top : []).filter((n) => typeof n === 'string' && n);
  const by = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
  return `${boss} is slain${near ? ` off ${near}` : ''}${by ? ` by ${by}` : ''}. Its hoard goes to the ships that fought it.`;
}

export const SERPENT_BRAIN_V = 3;
// The relay refuses an `in` below this version with words that say reload, so an old tab is not judged.
export const SERPENT_BRAIN_MIN = 3;
