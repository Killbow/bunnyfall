// @ts-check
import { INSTANCE_OWNER_HEX } from '../instanceRoom.js';
import { contentOn } from '../../mods/contentOff.js';

export const KT_EVERY_MS = 10 * 3600 * 1000;
export const KT_EPOCH_MS = Date.UTC(2026, 9, 25);
export const KT_SIGHT_MS = 1 * 3600 * 1000;
export const KT_STATION_MS = 7 * 3600 * 1000;
export const KT_LAST_MS = 45 * 60 * 1000;
// Equals PARTY_MAX in src/net/wire.js.
export const KT_CREW_MAX = 8;
export const KT_WATCH_WAVES = 5;
export const KT_VOYAGE_HEX = 8;
export const KT_OWNER_HEX = INSTANCE_OWNER_HEX;

export const KT_PHASES = Object.freeze(['away', 'sighted', 'docked', 'departing']);

/** @param {number} n */
export function ketchVoyageOf(n) {
  const k = Math.max(0, Math.floor(Number(n) || 0)), at = KT_EPOCH_MS + k * KT_EVERY_MS;
  return { n: k, sightAt: at - KT_SIGHT_MS, at, departAt: at + KT_STATION_MS, endAt: at + KT_STATION_MS + KT_LAST_MS };
}

export const KT_NEVER_N = 10_000_000;
/** @type {ReturnType<typeof ketchVoyageOf> & { phase: 'away' } | null} */
let OFF_KETCH_VOYAGE = null;

export function ketchVoyageAt(now) {
  if (!contentOn('skyKetch')) return (OFF_KETCH_VOYAGE ??= Object.freeze({ ...ketchVoyageOf(KT_NEVER_N), phase: /** @type {'away'} */ ('away') }));
  const t = Number(now);
  if (!Number.isFinite(t)) return { ...ketchVoyageOf(0), phase: 'away' };
  const n = Math.floor((t - (KT_EPOCH_MS - KT_SIGHT_MS)) / KT_EVERY_MS);
  if (n < 0) return { ...ketchVoyageOf(0), phase: 'away' };
  const v = ketchVoyageOf(n);
  if (t >= v.endAt) return { ...ketchVoyageOf(n + 1), phase: 'away' };
  const phase = t < v.at ? 'sighted' : t < v.departAt ? 'docked' : 'departing';
  return { ...v, phase };
}
export const ketchBoards = (n, now) => { const v = ketchVoyageOf(n); return now >= v.at && now < v.departAt; };
export const ketchHolds = (n, now) => { const v = ketchVoyageOf(n); return now >= v.at && now < v.endAt; };

const ROOM_RE = new RegExp(`^kt:([0-9a-f]{${KT_VOYAGE_HEX}})\\.([0-9a-f]{${KT_OWNER_HEX}})$`);
const OWNER_RE = new RegExp(`^[0-9a-f]{${KT_OWNER_HEX}}$`);
export function ketchRoomKey(n, owner) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff || typeof owner !== 'string' || !OWNER_RE.test(owner)) return null;
  return `kt:${n.toString(16).padStart(KT_VOYAGE_HEX, '0')}.${owner}`;
}
export function ketchRoomOf(key) {
  const m = typeof key === 'string' ? ROOM_RE.exec(key) : null;
  return m ? { n: parseInt(m[1], 16), owner: m[2] } : null;
}
export const isKetchRoom = (key) => ketchRoomOf(key) != null;
export const ketchRoomHolds = (key, now) => { const r = ketchRoomOf(key); return !!r && ketchHolds(r.n, now); };

/**
 * @param {string} key
 * @param {string} sub
 * @param {string|null} right
 * @param {ReadonlyArray<string>} crew
 * @param {number} now
 * @returns {null | 'closed' | 'gone' | 'crew' | 'full'}
 */
export function ketchAdmits(key, sub, right, crew, now) {
  const r = ketchRoomOf(key);
  if (!r || typeof sub !== 'string' || !sub) return 'crew';
  if (!ketchHolds(r.n, now)) return 'gone';
  if (crew.includes(sub)) return null;
  if (!right) return 'crew';
  if (!ketchBoards(r.n, now)) return 'closed';
  if (crew.length >= KT_CREW_MAX) return 'full';
  return null;
}

export const KT_STAGES = Object.freeze(['watch', 'gallery', 'engine', 'sailwalk', 'bridge', 'vault']);
export const KT_STAGE = Object.freeze({ watch: 0, gallery: 1, engine: 2, sailwalk: 3, bridge: 4, vault: 5 });
// ketchRefusal in src/systems/ketch/ketchWords.js matches this exact English text, so change both together.
export const KT_TEXT = Object.freeze({
  refuse: Object.freeze({
    closed: 'The anchor-lift is drawn up. The Ketch takes no crew while she weighs anchor.',
    gone: 'The Ketch is gone.',
    crew: 'The anchor-lift answers only to its captain\'s crew.',
    full: 'The anchor-lift will not rise for nine.',
  }),
});
