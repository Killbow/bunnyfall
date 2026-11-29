// @ts-check
// The first relay version heard is only a baseline; a later, different one is news.
// Versions are remembered in a set, so several sockets welcoming one version and a flip-flop never notify twice.
import { relayVersionOf } from './wire.js';
import { t } from '../ui/textManager.js';

export const RELAY_RESTART_TEXT = 'The server was updated and restarted. Players nearby and chat will come back on their own in a moment.';
export const relayRestartText = () => t('net.update.relayRestart', RELAY_RESTART_TEXT);
export const BUILD_UPDATE_TEXT = 'A new version of the game has been released. Save your game, then reload the page to pick it up.';
export const DESKTOP_UPDATE_TEXT = 'A new version of the game is out. Save your game, then use Restart to Update or Download in the File menu when it appears.';
export const buildUpdateText = (shell = globalThis.daggerShell) => (shell
  ? t('net.update.buildDesktop', DESKTOP_UPDATE_TEXT) : t('net.update.build', BUILD_UPDATE_TEXT));

export const RELAY_SEEN_MAX = 32;
export const RELAY_NOTICE_MIN_MS = 30_000;

export const BUILD_POLL_MS = 10 * 60 * 1000;

export const BUILD_FETCH_TIMEOUT_MS = 15_000;

/** @type {Set<string>} */
const _relaySeen = new Set();
/** @type {number} */
let _relayToldAt = -Infinity;
/** @type {Set<string>} */
const _buildTold = new Set();

/**
 * @param {unknown} v
 * @param {number} [now]
 * @returns {'unknown'|'first'|'same'|'flood'|'changed'}
 */
export function relayVersionSeen(v, now = Date.now()) {
  const s = relayVersionOf(typeof v === 'string' ? v.trim() : v);
  if (!s) return 'unknown';
  if (_relaySeen.has(s)) return 'same';
  if (_relaySeen.size === 0) { _relaySeen.add(s); return 'first'; }
  // Bounded, and it fails towards silence: an emptied set re-baselines.
  if (_relaySeen.size >= RELAY_SEEN_MAX) _relaySeen.clear();
  _relaySeen.add(s);
  if (now - _relayToldAt < RELAY_NOTICE_MIN_MS) return 'flood';
  _relayToldAt = now;
  return 'changed';
}

/**
 * @param {unknown} html
 * @returns {string|null}
 */
export function buildTagOf(html) {
  const tag = String(html ?? '').match(/<meta[^>]*\sname="build-tag"[^>]*>/i)?.[0];
  return tag?.match(/\scontent="([^"]*)"/i)?.[1] || null;
}

/**
 * @param {unknown} liveTag
 * @param {unknown} mine
 * @returns {'unknown'|'current'|'told'|'changed'}
 */
export function buildUpdateSeen(liveTag, mine) {
  const live = String(liveTag ?? '').trim();
  const own = String(mine ?? '').trim();
  if (!live || !own) return 'unknown';
  if (live === own) return 'current';
  if (_buildTold.has(live)) return 'told';
  _buildTold.add(live);
  return 'changed';
}

// The request bypasses the cache: the page itself came from the cache, so a cached answer would match it.
/**
 * @param {string} url
 * @param {((url: string, init?: any) => Promise<any>)|null} [fetchImpl]
 * @returns {Promise<string|null>}
 */
export async function fetchLiveBuildTag(url, fetchImpl = null, timeoutMs = BUILD_FETCH_TIMEOUT_MS) {
  const f = fetchImpl ?? (typeof globalThis !== 'undefined' ? globalThis.fetch : null);
  if (typeof f !== 'function' || !url) return null;
  try {
    const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs) : undefined;
    const res = await f(url, { cache: 'no-store', signal });
    if (!res?.ok) return null;
    return buildTagOf(await res.text());
  } catch { return null; }
}

/**
 * @param {string} url
 * @param {any} [shell]
 * @returns {Promise<string|null>}
 */
export async function liveBuildTag(url, shell = globalThis.daggerShell) {
  if (typeof shell?.sitePage !== 'function') return fetchLiveBuildTag(url);
  try { return buildTagOf(await shell.sitePage()); } catch { return null; }
}

export function resetUpdateNotice() {
  _relaySeen.clear();
  _buildTold.clear();
  _relayToldAt = -Infinity;
}
