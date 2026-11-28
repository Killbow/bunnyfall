// @ts-check
// The region link says hello only on a hidden token; a token that is not hidden is never sent.
import { OnlineSession, peerId, peerSecret, tokenHidden, tokenVanished } from './online.js';
import { chatRegionRoom, CHAT_REGION_COUNT, TRAV_STALE_MS, TRAV_WELCOME_MAX, TRAV_MODES } from './wire.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { hiddenSeat } from './staffHook.js';

export const STAFF_MAP_SEND_MS = 1000;

export { tokenHidden };

/**
 * @param {any} minter
 * @param {(hidden: boolean) => void} heard
 */
export function hiddenOnly(minter, heard) {
  let why = /** @type {string|null} */ (null);
  const mint = async (/** @type {string|null} */ room) => {
    const tok = await minter(room);
    if (tokenHidden(tok)) { why = null; heard(true); return tok; }
    why = tok ? 'auth' : minter.lastWhy ?? 'refused';
    heard(!tok);
    return null;
  };
  return Object.defineProperties(mint, Object.getOwnPropertyDescriptors({
    get lastWhy() { return why; },
    coolMs: () => minter.coolMs?.() ?? 0,
    holds: (/** @type {string|null} */ room) => !!minter.holds?.(room),
    opened: (/** @type {string|null} */ room, /** @type {string} */ tok) => minter.opened?.(room, tok),
    unopened: (/** @type {string|null} */ room, /** @type {string} */ tok) => minter.unopened?.(room, tok),
  }));
}

const NOTED = Symbol('staff-noted');

/**
 * @param {any} minter
 * @param {(hidden: boolean, vanished?: boolean) => void} heard
 */
export function noteHidden(minter, heard) {
  if (minter?.[NOTED]) return minter;
  const mint = async (/** @type {string|null} */ room) => { const tok = await minter(room); if (tok) heard(tokenHidden(tok), tokenVanished(tok)); return tok; };
  return Object.defineProperties(mint, Object.getOwnPropertyDescriptors({
    [NOTED]: true,
    get lastWhy() { return minter.lastWhy ?? null; },
    coolMs: () => minter.coolMs?.() ?? 0,
    holds: (/** @type {string|null} */ room) => !!minter.holds?.(room),
    opened: (/** @type {string|null} */ room, /** @type {string} */ tok) => minter.opened?.(room, tok),
    unopened: (/** @type {string|null} */ room, /** @type {string} */ tok) => minter.unopened?.(room, tok),
    ahead: (/** @type {string|null} */ room, /** @type {number} */ withinMs) => !!minter.ahead?.(room, withinMs),
    forget: () => minter.forget?.(),
  }));
}

/** @param {unknown} r */
export const regionOf = (r) => (Number.isInteger(r) && /** @type {number} */ (r) >= 0 && /** @type {number} */ (r) < CHAT_REGION_COUNT ? /** @type {number} */ (r) : null);

/** @param {{ main: () => any, post: (m: object) => void, Session?: any, WS?: any, now?: () => number }} deps */
export function createStaffMap({ main, post, Session = OnlineSession, WS = globalThis.WebSocket, now = () => Date.now() }) {
  let region = /** @type {number|null} */ (null), link = /** @type {any} */ (null), shown = false;
  const book = new Map();
  let dirty = false, sentAt = -Infinity;
  const close = () => { link?.leave(); link = null; book.clear(); shown = false; dirty = true; };
  /** @param {any} f @param {number} ageS */
  const keep = (f, ageS = 0) => { if (f?.p) book.set(f.id, { f, at: now() - ageS * 1000 }); else if (f?.id) book.delete(f.id); dirty = true; };
  const open = (/** @type {number} */ r) => {
    const m = main();
    if (!m?.url || typeof m.mintToken !== 'function') return;
    link = new Session({ url: m.url, name: 'Spectator', id: peerId(null), secret: peerSecret(null), presence: false, wire2: true,
      mintToken: hiddenOnly(m.mintToken, (/** @type {boolean} */ h) => { if (shown === h) { shown = !h; dirty = true; } }),
      WebSocketImpl: hiddenSeat(WS) });
    link.onTravellerRoom = (/** @type {any[]} */ list) => { book.clear(); for (const f of list.slice(0, TRAV_WELCOME_MAX)) keep(f, f.ag ?? 0); dirty = true; };
    link.onTraveller = (/** @type {any} */ f) => keep(f);
    link.onTravellerLeft = (/** @type {string} */ id) => { book.delete(id); dirty = true; };
    link.join(/** @type {string} */ (chatRegionRoom(r)));
  };
  const answer = () => {
    const t = now();
    const list = [];
    for (const [id, { f, at }] of book) {
      const age = t - at;
      if (age > TRAV_STALE_MS) { book.delete(id); continue; }
      const p = f.p;
      list.push({ id, sub: f.sub ?? null, name: f.name, px: p.px + p.fx / 256, py: p.py + p.fy / 256, way: TRAV_MODES[p.m] ?? 'foot', road: p.tv === 1, ageS: Math.floor(age / 1000) });
    }
    return { dfoStaff: 'map', region, name: region == null ? null : REGION_NAMES[region] ?? null, state: region == null ? 'off' : shown ? 'hide' : link?.status ?? 'off', list };
  };
  return {
    /** @param {unknown} r */
    pick(r) {
      const want = regionOf(r);
      if (want === region && (want === null || link)) { dirty = true; return; }
      close();
      region = want;
      if (want !== null) open(want);
    },
    regions: () => REGION_NAMES.slice(0, CHAT_REGION_COUNT),
    relink() { const r = region; close(); if (r !== null) open(r); },
    tick() {
      link?.tick();
      const t = now();
      if (region === null || (!dirty && t - sentAt < 10_000) || t - sentAt < STAFF_MAP_SEND_MS) return;
      dirty = false; sentAt = t;
      post(answer());
    },
    answer,
  };
}
