// @ts-check
// The featured note at the top of Notices of the Realm (ui/worldEventsBoard.js): one story beat the realm points
// every player at, such as a new chapter's opening quest. Content registers a note; the board shows the first one that
// is switched on, opens itself once on each device when a new note appears, and runs the note's action. See codex
// card `realm-featured`.

import { CONTENT } from '../mods/contentOff.js';

/**
 * @typedef {{ sentinel?: any, cannon?: any }} BoardWorld what the board has heard from the realm this session
 * @typedef {{
 *   id: string, order?: number, content?: string, isOn?: () => boolean,
 *   heading: () => string, kicker?: () => string, body: () => string[],
 *   line?: (world: BoardWorld) => string|null,
 *   action?: { label: () => string, onPress: () => unknown, isOn?: () => boolean },
 * }} FeaturedNotice
 */

/** @type {FeaturedNotice[]} */
const notes = [];
export const FEATURED_SEEN_KEY = 'campfire.eventsBoard.featuredSeen';

/** Adds a featured note, or replaces the one with the same id. Returns a function that takes it away. */
export function registerFeaturedNotice(/** @type {FeaturedNotice} */ note) {
  if (!note?.id || typeof note.heading !== 'function' || typeof note.body !== 'function') throw new Error('featured note needs id, heading and body');
  const at = notes.findIndex((n) => n.id === note.id);
  if (at >= 0) notes.splice(at, 1, note); else notes.push(note);
  return () => { const i = notes.indexOf(note); if (i >= 0) notes.splice(i, 1); };
}

const switchedOn = (/** @type {FeaturedNotice} */ n) => {
  if (n.content && /** @type {Record<string, unknown>} */ (CONTENT)[n.content] !== true) return false;
  try { return n.isOn ? n.isOn() === true : true; } catch { return false; }
};

/** The note the board features now: the lowest order among those switched on, or null. */
export function featuredNotice() {
  return notes.filter(switchedOn).map((n, i) => /** @type {[FeaturedNotice, number]} */ ([n, i]))
    .sort((a, b) => (a[0].order ?? 0) - (b[0].order ?? 0) || a[1] - b[1])[0]?.[0] ?? null;
}

const local = {
  get(/** @type {string} */ k) { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set(/** @type {string} */ k, /** @type {string} */ v) { try { globalThis.localStorage?.setItem(k, v); } catch { } },
};
/** True when this device has not opened the board on this note yet. */
export const featuredUnseen = (/** @type {FeaturedNotice|null} */ n, store = local) => !!n && store.get(FEATURED_SEEN_KEY) !== n.id;
export const markFeaturedSeen = (/** @type {FeaturedNotice|null} */ n, store = local) => { if (n) store.set(FEATURED_SEEN_KEY, n.id); };

/** The words the board writes for a note, read once per draw. A note that throws is drawn without the part that threw. */
export function featuredWords(/** @type {FeaturedNotice} */ n, /** @type {BoardWorld} */ world = {}) {
  const safe = (/** @type {() => any} */ f, /** @type {any} */ fallback) => { try { return f() ?? fallback; } catch { return fallback; } };
  const body = safe(() => n.body(), []);
  return {
    heading: String(safe(() => n.heading(), '')),
    kicker: n.kicker ? String(safe(() => n.kicker?.(), '')) : '',
    body: (Array.isArray(body) ? body : [body]).map(String).filter(Boolean),
    line: n.line ? (safe(() => n.line?.(world), null) || null) : null,
    action: n.action && safe(() => (n.action?.isOn ? n.action.isOn() : true), false) ? { label: String(safe(() => n.action?.label(), '')), onPress: n.action.onPress } : null,
  };
}

export function _resetFeaturedForTests() { notes.length = 0; }
