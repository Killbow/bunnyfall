// @ts-check
import { isWorldRoom, isCellRoom, validPartyPose } from './wire.js';
import { ID_RE } from './identityToken.js';
import { privateInteriorOf } from './privateInterior.js';

// An older relay would show a spectator, so the game checks the relay version before following.
export const FOLLOW_RELAY_MIN = 247;
export const followSupported = (/** @type {unknown} */ v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= FOLLOW_RELAY_MIN;

// Two seconds while moving: other players' maps draw this note too (net/whereBook.js).
export const WHERE_NOTE_MOVING_MS = 2_000;
export const WHERE_NOTE_STILL_MS = 60_000;
export const NOTE_STALE_MS = 2 * WHERE_NOTE_STILL_MS + 30_000;

/**
 * @param {number} now
 * @param {number} lastAt
 * @param {boolean} changed
 */
export const whereNoteDue = (now, lastAt, changed) => now - lastAt >= (changed ? WHERE_NOTE_MOVING_MS : WHERE_NOTE_STILL_MS);

/**
 * @param {any} p
 * @returns {{ room: string, ly: number } | null}
 */
export function noteRoom(p) {
  if (!p || !(isWorldRoom(p.rk) || isCellRoom(p.rk) || privateInteriorOf(p.rk))) return null;
  return { room: p.rk, ly: Number.isInteger(p.ly) && p.ly > 0 ? p.ly : 0 };
}
/** @param {any} p */
export const noteWhere = (p) => `${p?.in ?? 0}|${p?.rk ?? `${p?.px},${p?.py}`}|${p?.ly ?? 0}|${p?.ins ?? ''}|${p?.in === 2 ? p?.bk ?? '' : ''}`;

export const FOLLOW_KINDS = Object.freeze(['on', 'note', 'in', 'out', 'gone']);
export const FOLLOW_INTERNAL_SAY = '/internal/follow/say';
export const FOLLOWERS_MAX = 16;
export const FOLLOWED_MAX = 256;

/** @param {any} b */
export function validFollowSay(b) {
  if (!b || typeof b !== 'object' || typeof b.sub !== 'string' || !ID_RE.test(b.sub)) return null;
  if (b.k !== 'in' && b.k !== 'out') return null;
  if (typeof b.room !== 'string' || b.room.length > 128 || !/^[\w:.,#@+-]+$/.test(b.room)) return null;
  return { sub: b.sub, k: b.k, room: b.room, ...(Number.isInteger(b.ly) && b.ly > 0 && b.ly < 64 ? { ly: b.ly } : {}), ...(typeof b.id === 'string' && ID_RE.test(b.id) ? { id: b.id } : {}) };
}

/** @param {any} m */
export function validFollowOut(m) {
  if (!m || m.t !== 'fol' || !FOLLOW_KINDS.includes(m.k) || typeof m.sub !== 'string' || !ID_RE.test(m.sub)) return null;
  if (m.k === 'on' || m.k === 'gone') return { k: m.k, sub: m.sub };
  if (m.k === 'note') {
    const p = validPartyPose(m.p);
    return p ? { k: 'note', sub: m.sub, p, ag: Number.isSafeInteger(m.ag) && m.ag >= 0 ? m.ag : 0 } : null;
  }
  const said = validFollowSay(m);
  return said && (isWorldRoom(said.room) || isCellRoom(said.room) || privateInteriorOf(said.room)) ? said : null;
}
