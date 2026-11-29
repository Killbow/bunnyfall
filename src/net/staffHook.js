// @ts-check
import { OnlineSession, peerId, peerSecret } from './online.js';
import { SOCIAL_ROOM, cellRoomOfWire, isCellRoom, isChatRoom, isSocialRoom } from './wire.js';
import { ID_RE, TOKEN_MAX_CHARS } from './identityToken.js';
import { noteRoom } from './staffFollow.js';
import { notePlace } from './staffTeleport.js';
import { staffPlaces, staffHere } from './staffPlaces.js';

// The panel reads this version and refuses a build it does not know; an existing message keeps its meaning.
export const STAFF_HOOK_VERSION = 1;
export const TAGS_MAX = 200;
export const TAG_WHY_MAX = 80;
export const TAG_LEVELS = Object.freeze(['high', 'medium', 'low']);
export const NAMEPLATE_DISTS = Object.freeze([50, 100, 200, 350]);
export const NAMEPLATE_DIST = 100;
export const STAFF_TOKEN_WAIT_MS = 5000;
export const STAFF_RELINK_GAP_MS = 3000;
const SPECTATOR = 'Spectator';
const ROOM_HINT_MAX = 128;

/** @param {any} WS */
export const hiddenSeat = (WS) => WS && class extends WS {
  /** @param {string} url @param {any[]} more */
  constructor(url, ...more) { super(`${url}${url.includes('?') ? '&' : '?'}hd=1`, ...more); }
};

// Each follow link mints its own id and secret, or the relay replaces the game's own links.
const ownId = () => ({ id: peerId(null), secret: peerSecret(null) });

/** @param {{ main: () => any, askToken: (sub: string, room: string) => Promise<string|null>, Session?: any, WS?: any }} deps */
export function createStaffHook({ main, askToken, Session = OnlineSession, WS = globalThis.WebSocket }) {
  /** @type {string|null} */ let target = null;
  let on = false, note = /** @type {any} */ (null), room = /** @type {string|null} */ (null), ly = 0, seen = /** @type {any} */ (null);
  /** @type {string|null} */
  let seenIn = null;
  let hub = /** @type {any} */ (null), eye = /** @type {any} */ (null);
  /** @type {string|null} */
  let pid = null;
  const close = () => { hub?.leave(); eye?.leave(); hub = null; eye = null; on = false; note = null; room = null; ly = 0; seen = null; pid = null; };
  const mint = (/** @type {string} */ sub) => (/** @type {string} */ r) => (sub === target ? askToken(sub, r) : Promise.resolve(null));
  /** @param {any} f */
  function heard(f) {
    if (!f || f.sub !== target) return;
    if (f.k === 'on') on = true;
    // The hub word on their room wins over a pose seen before it, unless it names the room that pose was seen in.
    else if (f.k === 'note') { note = f.p; const r = noteRoom(f.p); if (r) { room = r.room; ly = r.ly; if (r.room !== seenIn || eye?.welcomed) seen = null; } }
    else if (f.k === 'in') { room = f.room; ly = f.ly ?? 0; pid = f.id ?? pid; if (f.room !== seenIn) seen = null; }
    else if (f.k === 'gone') { room = null; seen = null; pid = null; }
  }
  function peer() {
    if (!eye) return null;
    for (const p of eye.peers?.values?.() ?? []) if (p && (p.sub === target || (pid && p.id === pid))) return p.shown ?? p.pose ?? null;
    return null;
  }
  return {
    version: STAFF_HOOK_VERSION,
    /**
     * @param {unknown} sub
     * @param {{ room?: unknown, id?: unknown, ly?: unknown } | null} [hint]
     */
    follow(sub, hint = null) {
      if (typeof sub !== 'string' || !ID_RE.test(sub)) return false;
      if (sub !== target) {
        close(); target = sub;
        const r = hint?.room;
        if (typeof r === 'string' && r.length > 0 && r.length <= ROOM_HINT_MAX && !isSocialRoom(r) && !isChatRoom(r)) {
          room = r; ly = Number.isInteger(hint?.ly) && /** @type {number} */ (hint?.ly) > 0 ? /** @type {number} */ (hint?.ly) : 0;
          pid = typeof hint?.id === 'string' && hint.id.length <= ROOM_HINT_MAX ? hint.id : null;
        }
      }
      return true;
    },
    where: () => room,
    unlock() { close(); target = null; },
    locked: () => !!target && on,
    target: () => target,
    room: () => room,
    view: () => (target && on ? peer() : null),
    place: () => (target && on && note ? notePlace({ ...note, ...(room ? { rk: room } : {}) }) : null),
    heard,
    peers: () => eye?.drawable?.() ?? [],
    others: () => (eye?.drawable?.() ?? []).filter((/** @type {any} */ p) => !(p?.sub === target || (pid && p?.id === pid))),
    tick() {
      const m = main?.();
      if (!target || !m?.url) { if (hub || eye) close(); return; }
      if (!hub) {
        const h = hub = new Session({ url: m.url, name: SPECTATOR, ...ownId(), presence: false, mintToken: mint(target), WebSocketImpl: WS });
        h.onFollow = heard;
        h.onLease = (/** @type {string} */ l) => { h.sendLease(l); eye?.sendLease(l); };
      }
      // Keep the hub link in the social room, or the bus hops it to its own shard every frame.
      if (!isSocialRoom(hub.room)) hub.join(SOCIAL_ROOM, null);
      hub.tick();
      if (!on) return;
      const v = peer();
      // A pose leads only in the frame of the hub's room, and only while they are in the room it was seen in.
      if (v && (eye.room === room || (isCellRoom(eye.room) && isCellRoom(room)))) { seen = { ...v }; seenIn = eye.room; }
      else if (!v && eye?.room === seenIn) seen = null;
      const want = seen && room && isCellRoom(room) ? cellRoomOfWire(seen.x, seen.z) ?? room : room;
      if (!want) return;
      if (!eye) { eye = new Session({ url: m.url, name: SPECTATOR, ...ownId(), presence: true, mintToken: mint(target), WebSocketImpl: hiddenSeat(WS) }); eye.leaseFrom(hub); }
      const at = seen ?? (Number.isFinite(note?.wx) ? { x: note.wx, y: note.wy, z: note.wz, yaw: 0, pitch: 0, mv: 0 } : null);
      if (eye.room !== want) { eye.layerHint = ly; eye.join(want, at); } else if (at) eye.sendPose(at);
      eye.tick();
    },
  };
}

/**
 * @param {any} m
 * @returns {{ dist: number, esp: boolean, lines: boolean, flags: Map<string, { level: string|null, why: string, watch: boolean }> }|null}
 */
export function validTags(m) {
  if (!Array.isArray(m?.list)) return null;
  /** @type {Map<string, { level: string|null, why: string, watch: boolean }>} */
  const flags = new Map();
  const rank = (/** @type {string|null} */ l) => (l ? TAG_LEVELS.indexOf(l) : TAG_LEVELS.length);
  for (const r of m.list.slice(0, TAGS_MAX)) {
    if (typeof r?.sub !== 'string' || !ID_RE.test(r.sub)) continue;
    const level = TAG_LEVELS.includes(r.level) ? r.level : null;
    const watch = r.watch === true;
    if (!level && !watch) continue;
    const why = level && typeof r.why === 'string' && r.why.length <= TAG_WHY_MAX ? r.why : '';
    const had = flags.get(r.sub);
    if (!had) { flags.set(r.sub, { level, why, watch }); continue; }
    if (rank(level) < rank(had.level)) { had.level = level; had.why = why; }
    had.watch = had.watch || watch;
  }
  return { dist: NAMEPLATE_DISTS.includes(m.dist) ? m.dist : NAMEPLATE_DIST, esp: m.esp !== false, lines: m.lines !== false, flags };
}

/**
 * @param {any} win
 * @param {() => any} hookOf
 * @param {{ setTimer?: typeof setTimeout, clearTimer?: typeof clearTimeout, relink?: (() => void) | null, now?: () => number, mapOf?: () => any, placesOf?: () => any }} [t]
 */
export function staffHookDoor(win, hookOf, { setTimer = setTimeout, clearTimer = clearTimeout, relink = null, now = () => Date.now(), mapOf = () => null, placesOf = () => null } = {}) {
  /** @type {Map<string, (tok: string|null) => void>} */
  const waiting = new Map();
  let seen = false;
  let relinkAt = -Infinity, relinkWait = /** @type {any} */ (null);
  const relinkNow = () => { relinkWait = null; relinkAt = now(); relink?.(); };
  let tags = /** @type {ReturnType<typeof validTags>} */ (null);
  const origin = win?.location?.origin;
  const post = (/** @type {object} */ m) => win.postMessage(m, origin);
  win?.addEventListener?.('message', (/** @type {any} */ e) => {
    const m = e?.data;
    if (e?.source !== win || e?.origin !== origin || !m || typeof m.dfoStaff !== 'string') return;
    const hook = hookOf();
    if (m.dfoStaff === 'hook?') { seen = true; post({ dfoStaff: 'hook', v: STAFF_HOOK_VERSION }); }
    else if (m.dfoStaff === 'follow') { seen = true; hook?.follow(m.sub); }
    else if (m.dfoStaff === 'unlock') hook?.unlock();
    else if (m.dfoStaff === 'relink' && relink && !relinkWait) { const wait = relinkAt + STAFF_RELINK_GAP_MS - now(); if (wait > 0) relinkWait = setTimer(relinkNow, wait); else relinkNow(); }
    else if (m.dfoStaff === 'token' && 'tok' in m) waiting.get(`${m.sub}|${m.room}`)?.(typeof m.tok === 'string' && m.tok.length <= TOKEN_MAX_CHARS ? m.tok : null);
    else if (m.dfoStaff === 'tags') tags = validTags(m) ?? tags;
    else if (m.dfoStaff === 'map?') { seen = true; mapOf()?.pick(m.region); }
    else if (m.dfoStaff === 'regions?') post({ dfoStaff: 'regions', names: mapOf()?.regions() ?? [] });
    else if (m.dfoStaff === 'places?') post(staffPlaces(placesOf()?.maps, m.region));
    else if (m.dfoStaff === 'here?') post(staffHere(placesOf()?.maps, placesOf()?.pixel ?? null));
  });
  /** @param {string} sub @param {string} room @returns {Promise<string|null>} */
  const askToken = (sub, room) => new Promise((resolve) => {
    const k = `${sub}|${room}`;
    waiting.get(k)?.(null);
    const done = (/** @type {string|null} */ tok) => { if (waiting.get(k) === done) waiting.delete(k); clearTimer(timer); resolve(tok); };
    const timer = setTimer(() => done(null), STAFF_TOKEN_WAIT_MS);
    waiting.set(k, done);
    post({ dfoStaff: 'token', sub, room });
  });
  return { askToken, panel: () => seen, tags: () => tags, askTags: () => post({ dfoStaff: 'tags?' }), post };
}

/**
 * @param {any} [win]
 * @param {{ setTimer?: typeof setTimeout, clearTimer?: typeof clearTimeout }} [t]
 * @returns {Promise<boolean>}
 */
export function staffShowMe(win = globalThis.window, t = {}) { return staffHide(false, win, t); }

/**
 * @param {boolean} on
 * @param {any} [win]
 * @param {{ setTimer?: typeof setTimeout, clearTimer?: typeof clearTimeout }} [t]
 * @returns {Promise<boolean>}
 */
export function staffHide(on, win = globalThis.window, { setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const origin = win?.location?.origin;
  if (typeof origin !== 'string' || !origin || origin === 'null' || typeof win.postMessage !== 'function') return Promise.resolve(false);
  const want = on === true;
  return new Promise((resolve) => {
    const heard = (/** @type {any} */ e) => {
      const m = e?.data;
      if (e?.source === win && e?.origin === origin && m?.dfoStaff === 'hide' && m.on === want && 'ok' in m) done(m.ok === true);
    };
    const done = (/** @type {boolean} */ ok) => { clearTimer(timer); win.removeEventListener?.('message', heard); resolve(ok); };
    const timer = setTimer(() => done(false), STAFF_TOKEN_WAIT_MS);
    win.addEventListener?.('message', heard);
    win.postMessage({ dfoStaff: 'hide', on: want }, origin);
  });
}
