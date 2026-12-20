// @ts-check
// BUNNYFALL RP suite, storyteller tools (docs/archive/superpowers/specs/2026-12-01-rp-suite-design.md section 5). Pure, read by
// every end: the wire's `story` arm (net/wire.js), the relay (server/src/social/storyteller.js), the account service
// (server-account/src/storyteller.js, beacons and grants) and the game (src/rp/storyteller/). No DOM, no network, no clock.
// It uses wire.js only inside functions, so either module may load first.
import { sanitizeChat, sanitizeName, visibleText } from './wire.js';
import { nameAllowed } from './nameFilter.js';
import { SONG_FILES } from '../audio/songFiles.js';

// Who holds the tools: the /dm roles (the developer and Dungeon Master glyphs) and anyone staff granted them, whose
// token carries the grant's end as `sy` (unix seconds).
export const STORY_GLYPHS = Object.freeze(['dev', 'dm']);
export const STORY_GRANT_HOURS_MAX = 72;
/** @param {{ glyphs?: unknown, sy?: unknown } | null | undefined} a @param {number} nowS */
export const storyRight = (a, nowS) => (Array.isArray(a?.glyphs) && a.glyphs.some((g) => STORY_GLYPHS.includes(g)))
  || (Number.isSafeInteger(a?.sy) && /** @type {number} */ (a?.sy) > nowS);
export const storyGrantHoursOk = (/** @type {unknown} */ h) => Number.isSafeInteger(h) && /** @type {number} */ (h) >= 0 && /** @type {number} */ (h) <= STORY_GRANT_HOURS_MAX;

export const STORY_NPC_NAME_MAX = 32;
export const STORY_SCENE_MAX = 400;
export const STORY_HANDOUT_TITLE_MAX = 60;
export const STORY_HANDOUT_MAX = 900;
export const STORY_SOUND_ID_MAX = 999;
// A storyteller's own words to the players near them (/narrate): no speaker's name, the Dungeon Master's colour.
export const STORY_NARRATE_MAX = 400;
// How long a pinned scene note and a scene's music stay with a room when nobody clears them.
export const STORY_KEEP_MS = 6 * 3600 * 1000;
// Frames a storyteller may send a second (a burst of four), and frames a client takes a second coming in.
export const STORY_HZ_MAX = 2;
export const STORY_BURST = 4;
export const STORY_IN_HZ_MAX = 8;
export const STORY_KINDS = Object.freeze(['npc', 'scene', 'sound', 'music', 'handout', 'narrate', 'ask']);
export const STORY_REFUSALS = Object.freeze(['not-storyteller', 'no-one', 'many', 'muted', 'room']);

/** One line of text: controls out, whitespace folded, cut at `max`. Empty when nothing is left. */
export function storyText(/** @type {unknown} */ raw, /** @type {number} */ max) {
  let s = visibleText(String(raw ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);
  while (/[\uD800-\uDBFF]$/.test(s) || s.endsWith('‍')) s = s.slice(0, -1);
  return s.trim();
}
/** An NPC's name, through the name filter; null when it fails it (the filter's fallback name is no NPC's). */
export function storyNpcName(/** @type {unknown} */ raw) {
  const s = storyText(raw, STORY_NPC_NAME_MAX);
  return s && nameAllowed(s) ? s : null;
}
const LIMIT = 1e9;
/** A place on the wire: three finite numbers in the world's range, or null. */
export function storyPos(/** @type {unknown} */ p) {
  if (!Array.isArray(p) || p.length !== 3) return null;
  return p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < LIMIT) ? [p[0], p[1], p[2]] : null;
}
export const storySoundOk = (/** @type {unknown} */ i) => Number.isSafeInteger(i) && /** @type {number} */ (i) >= 0 && /** @type {number} */ (i) <= STORY_SOUND_ID_MAX;
export const storySongOk = (/** @type {unknown} */ s) => s === '' || (typeof s === 'string' && s !== 'song_none' && SONG_FILES.includes(s));

/**
 * The wire's arm for a client's `story` frame: the frame as the relay will read it, or null.
 * @param {any} m
 */
export function storyIn(m) {
  const k = m?.k;
  if (!STORY_KINDS.includes(k)) return null;
  if (k === 'ask') return { t: 'story', k };
  if (k === 'npc') {
    const n = storyNpcName(m.n), x = typeof m.x === 'string' ? sanitizeChat(m.x) : '';
    const p = m.p === undefined ? null : storyPos(m.p);
    if (!n || !x || (m.p !== undefined && !p)) return null;
    return { t: 'story', k, n, x, ...(p ? { p } : {}) };
  }
  if (k === 'scene') {
    if (typeof m.x !== 'string') return null;
    return { t: 'story', k, x: storyText(m.x, STORY_SCENE_MAX) };
  }
  if (k === 'sound') {
    const p = m.p === undefined ? null : storyPos(m.p);
    if (!storySoundOk(m.i) || (m.p !== undefined && !p)) return null;
    return { t: 'story', k, i: m.i, ...(p ? { p } : {}) };
  }
  if (k === 'music') return storySongOk(m.s) ? { t: 'story', k, s: m.s } : null;
  if (k === 'narrate') {
    const x = typeof m.x === 'string' ? storyText(m.x, STORY_NARRATE_MAX) : '';
    const p = m.p === undefined ? null : storyPos(m.p);
    if (!x || (m.p !== undefined && !p)) return null;
    return { t: 'story', k, x, ...(p ? { p } : {}) };
  }
  // handout
  const to = typeof m.to === 'string' ? storyText(m.to, 24) : null;
  const h = typeof m.h === 'string' ? storyText(m.h, STORY_HANDOUT_TITLE_MAX) : '';
  const x = typeof m.x === 'string' ? storyText(m.x, STORY_HANDOUT_MAX) : '';
  const f = m.f === undefined ? undefined : storySender(m.f);
  if (to === null || !x || f === null) return null;
  return { t: 'story', k, to, h, x, ...(f !== undefined ? { f } : {}) };
}

/**
 * The name a storyteller signs a handout with in place of their own: '' for no sender at all, the name when the name
 * filter passes it, null when refused.
 * @param {unknown} raw
 */
export function storySender(raw) {
  if (typeof raw !== 'string') return null;
  const s = storyText(raw, STORY_NPC_NAME_MAX);
  if (!s) return '';
  return storyNpcName(s);
}

/**
 * The game's read of a relay's `story` frame: the word, or null for anything an honest relay never sends.
 * @param {any} m
 */
export function storyOut(m) {
  const k = m?.k;
  // An empty `by` stays empty (a handout sent with no sender): the name filter would read it as a stranger's name.
  const by = typeof m?.by === 'string' && m.by.trim() ? sanitizeName(m.by) : '';
  const at = Number.isFinite(m?.at) ? m.at : 0;
  if (k === 'npc') {
    const n = storyNpcName(m.n), x = typeof m.x === 'string' ? sanitizeChat(m.x) : '', p = m.p === undefined ? null : storyPos(m.p);
    return n && x && (m.p === undefined || p) ? { k, n, x, p, by, at } : null;
  }
  if (k === 'scene') return typeof m.x === 'string' ? { k, x: storyText(m.x, STORY_SCENE_MAX), by, at } : null;
  if (k === 'sound') { const p = m.p === undefined ? null : storyPos(m.p); return storySoundOk(m.i) && (m.p === undefined || p) ? { k, i: m.i, p } : null; }
  if (k === 'music') return storySongOk(m.s) ? { k, s: m.s, by } : null;
  if (k === 'narrate') {
    const x = typeof m.x === 'string' ? storyText(m.x, STORY_NARRATE_MAX) : '', p = m.p === undefined ? null : storyPos(m.p);
    return x && (m.p === undefined || p) ? { k, x, p, by, at } : null;
  }
  if (k === 'handout') {
    const x = typeof m.x === 'string' ? storyText(m.x, STORY_HANDOUT_MAX) : '';
    return x ? { k, h: typeof m.h === 'string' ? storyText(m.h, STORY_HANDOUT_TITLE_MAX) : '', x, by, at } : null;
  }
  if (k === 'here') {
    const sc = m.sc && typeof m.sc.x === 'string' ? { x: storyText(m.sc.x, STORY_SCENE_MAX), by: typeof m.sc.by === 'string' ? sanitizeName(m.sc.by) : '', at: Number.isFinite(m.sc.at) ? m.sc.at : 0 } : null;
    return { k, sc: sc?.x ? sc : null, s: storySongOk(m.s) ? m.s : '' };
  }
  if (k === 'sent') return Number.isSafeInteger(m.n) && m.n >= 0 && m.n <= 255 ? { k, n: m.n } : null;
  if (k === 'no') return STORY_REFUSALS.includes(m.w) ? { k, w: m.w } : null;
  return null;
}

// Songs by the words a storyteller types: "tavern", "song_tavern", "TAVERN.HMI" and "Tavern" are one song.
/** @param {unknown} raw @returns {string|null} */
export function songOf(raw) {
  const s = String(raw ?? '').trim().toLowerCase().replace(/\.hmi$/, '').replace(/^song_/, '').replace(/\s+/g, '_');
  if (!s) return null;
  const name = `song_${s}`;
  return storySongOk(name) && name !== 'song_none' ? name : null;
}
export const songWords = () => SONG_FILES.filter((s) => s !== 'song_none').map((s) => s.slice('song_'.length));

// Scene beacons: an open scene marked on the held map for everyone. Any player may open one; a storyteller may pin it
// up to BEACON_PIN_HOURS_MAX.
export const BEACON_TEXT_MAX = 140;
export const BEACON_PLACE_MAX = 60;
export const BEACON_HOURS = 4;
export const BEACON_PIN_HOURS_MAX = 24;
export const BEACON_ACTIVE_MAX = 40;
export const BEACON_MAP_W = 1000;
export const BEACON_MAP_H = 500;
export const beaconPixelOk = (/** @type {unknown} */ px, /** @type {unknown} */ py) => Number.isSafeInteger(px) && Number.isSafeInteger(py)
  && /** @type {number} */ (px) >= 0 && /** @type {number} */ (px) < BEACON_MAP_W && /** @type {number} */ (py) >= 0 && /** @type {number} */ (py) < BEACON_MAP_H;
/** Hours a beacon stands: the default for anyone, up to the pin's bound for a storyteller; null when refused. */
export function beaconHours(/** @type {unknown} */ asked, /** @type {boolean} */ teller) {
  if (asked === undefined || asked === null) return BEACON_HOURS;
  if (!Number.isSafeInteger(asked) || /** @type {number} */ (asked) < 1) return null;
  const h = /** @type {number} */ (asked);
  if (h <= BEACON_HOURS) return h;
  return teller && h <= BEACON_PIN_HOURS_MAX ? h : null;
}
export const beaconStanding = (/** @type {{ endsAt: number }} */ b, /** @type {number} */ nowS) => Number(b?.endsAt) > nowS;
export const beaconMinutesLeft = (/** @type {{ endsAt: number }} */ b, /** @type {number} */ nowS) => Math.max(0, Math.ceil((Number(b?.endsAt) - nowS) / 60));
