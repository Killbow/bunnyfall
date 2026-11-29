// @ts-check
import { sanitizeName, PIXEL_UNITS, SD_REGION_COUNT, SD_SLOT_MAX, SD_FIGHTERS_MAX } from './wire.js';
import { gateHash, PIXEL_M } from './gateLaw.js';
import { contentOn } from '../mods/contentOff.js';

export { SD_PHASES, SD_REGION_COUNT, SD_SLOT_MAX, SD_FIGHTERS_MAX, validSdRecord } from './wire.js';

export const SD_LIFETIME_MS = 48 * 3600 * 1000;
export const SD_COLLAPSE_MS = 3 * 60 * 1000;
export const SD_COOLDOWN_MS = 2 * 3600 * 1000;
export const SD_FIRST_RISE_MS = 10 * 60 * 1000;
export const SD_FADE_GRACE_MS = 15_000;
export const SD_CENSUS_MIN = 2;
export const SD_TOWNLESS_REGIONS = Object.freeze([2, 3, 4, 6, 7, 8, 10, 12, 13, 14, 15, 24, 25, 27, 28, 29, 30, 31, 61]);
const TOWNLESS = new Set(SD_TOWNLESS_REGIONS);
export const SD_SALT = 0x5d01;
export const SD_FOUND_RADIUS_M = 160;
export const SD_FOUND_NEAR_M = 25;
export const SD_FOUND_RESEND_MS = 15_000;

/** @typedef {import('./wire.js').SdRecord} SdRecord */

/**
 * @param {SdRecord|null|undefined} rec
 * @param {number} now
 */
export function sdPhase(rec, now) {
  if (!rec || !rec.s || rec.ph === 'gone') return 'gone';
  if (rec.fellAt != null) return now < rec.fellAt + SD_COLLAPSE_MS ? 'fell' : 'gone';
  return now < rec.until ? rec.ph : 'gone';
}
export const sdStands = (phase) => phase === 'risen' || phase === 'found' || phase === 'fell';
export const sdMarked = (phase) => phase === 'found' || phase === 'fell';
export const sdAdmits = (rec, now) => sdPhase(rec, now) === 'found';
export const sdHolds = (rec, now) => { const p = sdPhase(rec, now); return p === 'found' || p === 'fell'; };

export const sdFirst = (now) => /** @type {SdRecord} */ ({ s: 0, ph: 'gone', r: -1, at: now, until: now, next: now + SD_FIRST_RISE_MS });

export function sdRise(prev, now, region) {
  if (prev && (sdPhase(prev, now) !== 'gone' || now < prev.next)) return null;
  if (!Number.isSafeInteger(region) || region < -1 || region >= SD_REGION_COUNT) return null;
  const s = (prev?.s ?? 0) + 1;
  if (s > SD_SLOT_MAX) return null;
  return /** @type {SdRecord} */ ({ s, ph: 'risen', r: region, at: now, until: now + SD_LIFETIME_MS, next: now + SD_LIFETIME_MS + SD_COOLDOWN_MS });
}

export function sdFind(rec, now, name) {
  if (!rec || sdPhase(rec, now) !== 'risen') return null;
  return /** @type {SdRecord} */ ({ ...rec, ph: 'found', foundAt: now, fb: sanitizeName(name) });
}

export function sdEnter(rec, now) {
  if (!rec || sdPhase(rec, now) !== 'found' || rec.inAt != null) return null;
  return /** @type {SdRecord} */ ({ ...rec, inAt: now });
}

export function sdFell(rec, now, { top = '', n = 0 } = {}) {
  if (!rec || sdPhase(rec, now) !== 'found') return null;
  const count = Number.isSafeInteger(n) ? Math.max(0, Math.min(SD_FIGHTERS_MAX, n)) : 0;
  return /** @type {SdRecord} */ ({ ...rec, ph: 'fell', fellAt: now, top: sanitizeName(top), n: count, next: now + SD_COLLAPSE_MS + SD_COOLDOWN_MS });
}

export function sdGone(rec, now) {
  if (!rec || !rec.s || rec.ph === 'gone' || sdPhase(rec, now) !== 'gone') return null;
  return /** @type {SdRecord} */ ({ ...rec, ph: 'gone' });
}

export const SD_OFF_RECHECK_MS = 24 * 3600 * 1000;

/**
 * @param {SdRecord|null|undefined} rec
 * @param {number} now
 * @returns {{ act: 'first'|'gone'|'rise'|null, at?: number }}
 */
export function sdDue(rec, now) {
  if (!rec) return contentOn('abyssDungeons') ? { act: 'first' } : { act: null, at: now + SD_OFF_RECHECK_MS };
  const p = sdPhase(rec, now);
  if (p === 'gone' && rec.ph === 'found' && now < rec.until + SD_FADE_GRACE_MS) return { act: null, at: rec.until + SD_FADE_GRACE_MS };
  if (p === 'gone' && rec.ph !== 'gone' && rec.s) return { act: 'gone' };
  if (p === 'gone' && !contentOn('abyssDungeons')) return { act: null, at: now + SD_OFF_RECHECK_MS };
  if (p === 'gone') return now >= rec.next ? { act: 'rise' } : { act: null, at: rec.next };
  return { act: null, at: rec.fellAt != null ? rec.fellAt + SD_COLLAPSE_MS : rec.until };
}

export const sdRoll = (s, k) => gateHash(SD_SALT, s, k);

/**
 * @param {number} s
 * @param {ArrayLike<number>} counts
 * @param {number} [last]
 */
export function pickSdRegion(s, counts, last = -1) {
  const qual = [];
  for (let r = 0; r < SD_REGION_COUNT; r++) if (Number(counts?.[r] ?? 0) >= SD_CENSUS_MIN && !TOWNLESS.has(r)) qual.push(r);
  const pool = qual.length > 1 ? qual.filter((r) => r !== last) : qual;
  if (!pool.length) return -1;
  const top = Math.max(...pool.map((r) => Number(counts[r])));
  const best = pool.filter((r) => Number(counts[r]) === top);
  return best[sdRoll(s, 1) % best.length];
}

const UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
/**
 * @param {{ px:number, py:number }} claim
 * @param {{ x:number, z:number }} pose
 */
export function sdNearSite(claim, pose) {
  if (!Number.isSafeInteger(claim?.px) || !Number.isSafeInteger(claim?.py) || !Number.isFinite(pose?.x) || !Number.isFinite(pose?.z)) return false;
  // The map frame runs x east from the west edge and z north from the south edge, so row py sits at 500 - py.
  const cx = (claim.px + 0.5) * PIXEL_UNITS, cz = (500 - claim.py - 0.5) * PIXEL_UNITS;
  return Math.hypot(pose.x - cx, pose.z - cz) <= SD_FOUND_RADIUS_M * UNITS_PER_M;
}
/**
 * @param {SdRecord|null|undefined} rec
 * @param {number} now
 * @param {{ s:number, px:number, py:number }} claim
 * @param {{ x:number, z:number }} pose
 */
export function sdFindBelieved(rec, now, claim, pose) {
  if (!rec || sdPhase(rec, now) !== 'risen' || claim?.s !== rec.s) return false;
  return sdNearSite(claim, pose);
}

export const SD_NAMES = Object.freeze([
  'The Brass Hollow', 'The Stopped Bell', 'The Unwound Halls', 'The Clockless Deep', 'The Hour\'s Wound',
  'The Splintered Keep', 'The Last Bell of {city}', 'The Hollow Under {city}',
]);
export function sdNameOf(s, city = '') {
  const name = SD_NAMES[sdRoll(s, 2) % SD_NAMES.length];
  if (!name.includes('{city}')) return name;
  // The replacer is a function so a city name holding a dollar sequence stays literal.
  return city ? name.replace('{city}', () => city) : SD_NAMES[0];
}

// No zero and no padding: the wire admits exactly the keys the hub mints.
const SD_ROOM = /^sd:[1-9]\d{0,8}$/;
/** @param {number} s */
export const sdRoomKey = (s) => `sd:${s}`;
export const isSdRoom = (key) => SD_ROOM.test(String(key ?? ''));
export const sdSlotOfRoom = (key) => (isSdRoom(key) ? Number(String(key).slice(3)) : null);

export const sdWhere = (near, region = '') => (near ? `near ${near}` : region ? `in the ${region} region` : 'near the Iliac Bay');
export const sdFoundLine = ({ who, near, region }) => `${who} has found an Abyss Dungeon ${sdWhere(near, region)}!`;
export const sdNameIn = (name) => String(name ?? '').replace(/^The /, 'the ');
export const sdFellLine = ({ top, n, name }) => (n > 1 ? `${top} and ${n - 1} ${n === 2 ? 'other' : 'others'} broke the Hour in ${sdNameIn(name)}. It collapses.` : `${top} broke the Hour in ${sdNameIn(name)}. It collapses.`);
export const sdFadeLine = ({ name }) => `The Hour closes over ${sdNameIn(name)}, unbroken.`;
export const SD_CAST_OUT_LINE = 'The Hour closes, and the Abyss Dungeon folds in on itself behind you.';
export const SD_NO_RIFT = 'The Rift will not take you yet.';
export const SD_NO_CLOSED = 'The Hour has closed.';
export const SD_NO_FULL = 'The Hour is full.';
export const SD_NO_FALLEN = 'The Hour will not take you back.';
export const SD_REZ_MS = 70_000;
export const SD_REZ_REACH_M = 10;
/**
 * @param {{ dead: string[], down?: Array<[string, number, number?, number?]>, raised?: [string, number][] }} realm
 * @param {string} sub
 * @param {number} now
 * @returns {'fallen'|'rise'|'down'|null}
 */
export function sdDownWord(realm, sub, now) {
  if (realm.dead.includes(sub)) return 'fallen';
  const d = (realm.down ?? []).find(([x]) => x === sub);
  if (!d) return null;
  if (now - d[1] > SD_REZ_MS) return 'fallen';
  return (realm.raised ?? []).some(([x, at]) => x === sub && at >= d[1]) ? 'rise' : 'down';
}
/**
 * @param {{ in: string[], dead: string[], down?: Array<[string, number, number?, number?]> }} realm
 * @param {string} caster
 * @param {string} to
 * @param {number} now
 * @param {number[]|null} [at]
 */
export function sdMayRaise(realm, caster, to, now, at = null) {
  if (!caster || !to || caster === to || !realm.in.includes(caster) || realm.dead.includes(caster) || (realm.down ?? []).some(([x]) => x === caster)) return false;
  const d = (realm.down ?? []).find(([x]) => x === to);
  if (!d || now - d[1] > SD_REZ_MS) return false;
  return !(Array.isArray(at) && Number.isFinite(d[2]) && Number.isFinite(d[3]) && Math.hypot(at[0] - d[2], at[2] - d[3]) > SD_REZ_REACH_M);
}
