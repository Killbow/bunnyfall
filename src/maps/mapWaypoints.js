// @ts-check
import { appStorage } from '../platform/appStorage.js';

export const WAYPOINT_KINDS = Object.freeze(['personal', 'party', 'guild']);
export const WAYPOINT_STORE_KEY = 'dfjs.waypoints';
export const WAYPOINT_SHOW_KEY = 'dfjs.waypoints.show';
export const WAYPOINT_COLORS = Object.freeze([
  Object.freeze({ id: 'red', css: '#e0473a', name: 'Red' }),
  Object.freeze({ id: 'orange', css: '#f08a2c', name: 'Orange' }),
  Object.freeze({ id: 'gold', css: '#f2cf4a', name: 'Gold' }),
  Object.freeze({ id: 'lime', css: '#70ff35', name: 'Bright green' }),
  Object.freeze({ id: 'green', css: '#5cc464', name: 'Green' }),
  Object.freeze({ id: 'teal', css: '#3fc1b4', name: 'Teal' }),
  Object.freeze({ id: 'blue', css: '#4f8ff0', name: 'Blue' }),
  Object.freeze({ id: 'purple', css: '#b072e8', name: 'Purple' }),
  Object.freeze({ id: 'white', css: '#f1ece0', name: 'White' }),
]);
export const WAYPOINT_KIND_COLOR = Object.freeze({ personal: 'red', party: 'green', guild: 'purple' });
export const WAYPOINT_TEXT = Object.freeze({
  title: 'Waypoints',
  personal: 'Personal',
  party: 'Party',
  guild: 'Guild',
  defaultName: (n) => `Waypoint ${n}`,
  follow: 'Follow waypoint…',
  following: 'Following',
  none: 'No waypoints yet. Right-click the map to add one',
  tip: (label, on) => `${on ? 'Hide' : 'Show'} ${label.toLowerCase()} waypoints on the maps`,
  kindWord: { personal: 'Personal waypoint', party: 'Party waypoint', guild: 'Guild waypoint' },
});
export const WAYPOINT_NAME_MAX = 32;
export const WAYPOINT_MAX_PER_KIND = 64;
export const WP_WIRE_PREFIX = '[WP1]';
const MAP_W = 1000, MAP_H = 500;

export const waypointCss = (id) => (WAYPOINT_COLORS.find((c) => c.id === id) ?? WAYPOINT_COLORS[0]).css;
const colorId = (id, kind = 'personal') => (WAYPOINT_COLORS.some((c) => c.id === id) ? id : WAYPOINT_KIND_COLOR[kind] ?? 'red');

export function cleanWaypointName(name, fallback = 'Waypoint') {
  const s = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WAYPOINT_NAME_MAX);
  return s || fallback;
}

const onMap = (mx, my) => Number.isFinite(mx) && Number.isFinite(my) && mx >= 0 && my >= 0 && mx < MAP_W && my < MAP_H;

export const nativeToMapPoint = (x, z) => ({ mx: x / 32768, my: 500 - z / 32768 });
export const mapPointToNative = (mx, my) => ({ x: mx * 32768, z: (500 - my) * 32768 });

const newId = () => {
  const r = Math.random().toString(36).slice(2, 8);
  return `${Date.now().toString(36).slice(-5)}${r}`.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'w';
};

/**
 * @typedef {{ id: string, kind: 'personal'|'party'|'guild', name: string, color: string,
 *   mx: number, my: number, mine: boolean, by: string, src: string|null, at: number,
 *   eventStar?: boolean, grp?: string|null }} Waypoint
 */

let state = null;
let show = null;
const listeners = new Set();
let sender = null;
let groups = { party: undefined, guild: undefined };

function readState() {
  const st = { list: [], follow: [] };
  let raw = null;
  try { raw = appStorage()?.getItem(WAYPOINT_STORE_KEY) ?? null; } catch { raw = null; }
  if (!raw) return st;
  try {
    const v = JSON.parse(raw);
    for (const w of Array.isArray(v?.list) ? v.list : []) {
      const kind = WAYPOINT_KINDS.includes(w?.kind) ? w.kind : null;
      if (!kind || typeof w.id !== 'string' || !onMap(w.mx, w.my)) continue;
      st.list.push({ id: w.id.slice(0, 24), kind, name: cleanWaypointName(w.name), color: colorId(w.color, kind), mx: w.mx, my: w.my,
        mine: w.mine !== false, by: String(w.by ?? '').slice(0, 40), src: typeof w.src === 'string' ? w.src.slice(0, 64) : null, at: Number(w.at) || 0,
        ...(w.eventStar === true ? { eventStar: true } : {}), grp: typeof w.grp === 'string' ? w.grp.slice(0, 64) : null });
    }
    for (const id of Array.isArray(v?.follow) ? v.follow : []) if (st.list.some((w) => w.id === id)) st.follow.push(id);
  } catch { }
  return st;
}
function store() {
  state ??= readState();
  return state;
}
function save(why = 'change') {
  try { appStorage()?.setItem(WAYPOINT_STORE_KEY, JSON.stringify(state)); } catch { }
  for (const fn of [...listeners]) { try { fn(why); } catch { } }
}

export function markEventWaypoint(point, previouslyAdded) {
  if (!previouslyAdded) return addWaypoint({ ...point, eventStar: true });
  const existing = store().list.find(w => w.mine && w.kind === 'personal' && w.mx === point.mx && w.my === point.my && w.name === point.name);
  if (existing && !existing.eventStar) { existing.eventStar = true; save(); }
  return null;
}

export function listWaypoints() { return store().list; }
export const waypointById = (id) => store().list.find((w) => w.id === id) ?? null;
export function followedWaypointIds() { return store().follow; }
export const isWaypointFollowed = (id) => store().follow.includes(id);

export function onWaypoints(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function readShow() {
  const s = { personal: true, party: true, guild: true };
  let raw = null;
  try { raw = appStorage()?.getItem(WAYPOINT_SHOW_KEY) ?? null; } catch { raw = null; }
  if (raw) {
    try { const v = JSON.parse(raw); for (const k of WAYPOINT_KINDS) if (typeof v?.[k] === 'boolean') s[k] = v[k]; } catch { }
  }
  return s;
}
export function waypointKindsShown() {
  show ??= readShow();
  return show;
}
export function toggleWaypointKind(kind) {
  if (!WAYPOINT_KINDS.includes(kind)) return false;
  const cur = waypointKindsShown();
  show = { ...cur, [kind]: !cur[kind] };
  try { appStorage()?.setItem(WAYPOINT_SHOW_KEY, JSON.stringify(show)); } catch { }
  for (const fn of [...listeners]) { try { fn('show'); } catch { } }
  return show[kind];
}
export function shownWaypoints() {
  const s = waypointKindsShown(), st = store();
  return st.list.filter((w) => s[w.kind] !== false || st.follow.includes(w.id));
}

export function nextWaypointName() {
  const used = new Set(store().list.map((w) => w.name));
  for (let n = 1; n < 1000; n++) { const s = WAYPOINT_TEXT.defaultName(n); if (!used.has(s)) return s; }
  return 'Waypoint';
}

/**
 * @param {{ kind?: string, mx: number, my: number, name?: string, color?: string, by?: string, eventStar?: boolean }} w
 * @returns {{ waypoint: Waypoint, shared: boolean|null } | null}
 */
export function addWaypoint({ kind = 'personal', mx, my, name, color, by = '', eventStar = false }) {
  if (!onMap(mx, my)) return null;
  const k = WAYPOINT_KINDS.includes(kind) ? /** @type {Waypoint['kind']} */ (kind) : 'personal';
  const st = store();
  const own = st.list.filter((w) => w.kind === k && w.mine);
  if (own.length >= WAYPOINT_MAX_PER_KIND) removeWaypoint(own[0].id, { quiet: true });
  /** @type {Waypoint} */
  const wp = { id: newId(), kind: k, name: cleanWaypointName(name, nextWaypointName()), color: colorId(color, k), mx, my, ...(eventStar ? { eventStar: true } : {}), mine: true, by: String(by).slice(0, 40), src: null, at: Date.now(), grp: groupOf(k) };
  st.list.push(wp);
  save('add');
  const shared = k === 'personal' ? null : shareWaypoint(wp.id);
  return { waypoint: wp, shared };
}

export function renameWaypoint(id, name) {
  const w = waypointById(id);
  if (!w) return false;
  const n = cleanWaypointName(name, w.name);
  if (n === w.name) return true;
  w.name = n;
  save('rename');
  if (w.mine && w.kind !== 'personal') say(w.kind, ['ren', w.id, n]);
  return true;
}

export function recolorWaypoint(id, color) {
  const w = waypointById(id);
  if (!w) return false;
  const c = colorId(color, w.kind);
  if (c === w.color) return true;
  w.color = c;
  save('color');
  if (w.mine && w.kind !== 'personal') say(w.kind, ['col', w.id, c]);
  return true;
}

export function removeWaypoint(id, { quiet = false } = {}) {
  const st = store();
  const i = st.list.findIndex((w) => w.id === id);
  if (i < 0) return false;
  const [w] = st.list.splice(i, 1);
  st.follow = st.follow.filter((f) => f !== id);
  save('remove');
  if (!quiet && w.mine && w.kind !== 'personal') say(w.kind, ['del', w.id]);
  return true;
}

export function setWaypointFollowed(id, on) {
  const st = store();
  if (!st.list.some((w) => w.id === id)) return false;
  const has = st.follow.includes(id);
  if (on && !has) st.follow = [...st.follow, id];
  else if (!on && has) st.follow = st.follow.filter((f) => f !== id);
  else return true;
  save('follow');
  return true;
}

export function setWaypointSender(fn) { sender = typeof fn === 'function' ? fn : null; }
export const waypointSharingLive = () => !!sender;

const num = (v) => (Math.round(v * 1000) / 1000).toString();
export function encodeWaypointLine(words) { return `${WP_WIRE_PREFIX} ${words.join(' ')}`; }
function say(kind, words) {
  if (!sender || (kind !== 'party' && kind !== 'guild')) return false;
  try { return !!sender(kind, encodeWaypointLine(words)); } catch { return false; }
}

export function shareWaypoint(id) {
  const w = waypointById(id);
  if (!w || !w.mine || w.kind === 'personal') return false;
  return say(w.kind, ['add', w.id, num(w.mx), num(w.my), w.color, w.name]);
}

/**
 * @param {string} text
 * @returns {{ op: 'add', id: string, mx: number, my: number, color: string, name: string }
 *   | { op: 'ren', id: string, name: string } | { op: 'col', id: string, color: string }
 *   | { op: 'del', id: string } | null}
 */
export function decodeWaypointLine(text) {
  const s = String(text ?? '');
  if (!s.startsWith(`${WP_WIRE_PREFIX} `)) return null;
  const w = s.slice(WP_WIRE_PREFIX.length + 1).split(' ');
  const op = w[0], id = w[1];
  if (!id || !/^[a-z0-9]{1,24}$/.test(id)) return null;
  if (op === 'add') {
    const mx = Number(w[2]), my = Number(w[3]);
    if (!onMap(mx, my)) return null;
    return { op, id, mx, my, color: colorId(w[4]), name: cleanWaypointName(w.slice(5).join(' ')) };
  }
  if (op === 'ren') return { op, id, name: cleanWaypointName(w.slice(2).join(' ')) };
  if (op === 'col') return { op, id, color: colorId(w[2]) };
  if (op === 'del') return { op, id };
  return null;
}

// A chat line with the wire prefix is a waypoint's and never shows in the chat log.
export const isWaypointLine = (text) => typeof text === 'string' && text.startsWith(`${WP_WIRE_PREFIX} `);

/** @param {{ ch?: string, text?: string, id?: string, name?: string, mine?: boolean }} line */
export function receiveWaypointLine(line) {
  if (!line || !isWaypointLine(line.text)) return false;
  // The relay echoes my own line back and I applied it when I made it, so it is taken without effect.
  if (line.mine) return true;
  const kind = line.ch === 'party' || line.ch === 'guild' ? line.ch : null;
  const d = decodeWaypointLine(line.text);
  if (!kind || !d) return true;
  const src = String(line.id ?? '').slice(0, 64) || null;
  const st = store();
  const key = (w) => w.kind === kind && !w.mine && w.id === d.id;
  const have = st.list.find(key);
  if (d.op === 'add') {
    if (have) {
      // Only the sender that made a shared waypoint can move it.
      if (have.src && src && have.src !== src) return true;
      have.mx = d.mx; have.my = d.my; have.color = d.color; have.name = d.name; have.by = String(line.name ?? have.by).slice(0, 40);
    } else {
      const theirs = st.list.filter((w) => w.kind === kind && !w.mine);
      if (theirs.length >= WAYPOINT_MAX_PER_KIND * 2) st.list.splice(st.list.indexOf(theirs[0]), 1);
      st.list.push({ id: d.id, kind, name: d.name, color: d.color, mx: d.mx, my: d.my, mine: false, by: String(line.name ?? '').slice(0, 40), src, at: Date.now(), grp: groupOf(kind) });
    }
    save('wire');
    return true;
  }
  if (!have || (have.src && src && have.src !== src)) return true;
  if (d.op === 'ren') have.name = d.name;
  else if (d.op === 'col') have.color = d.color;
  else if (d.op === 'del') { st.list.splice(st.list.indexOf(have), 1); st.follow = st.follow.filter((f) => f !== have.id); }
  save('wire');
  return true;
}

const groupOf = (kind) => (kind === 'party' || kind === 'guild' ? (groups[kind] ?? null) : null);

// Call only while the hub is open, so a dropped connection never reads as leaving a group.
/** @param {{ party?: string|null, guild?: string|null }} now */
export function syncWaypointGroups(now) {
  const st = store();
  let gone = 0, moved = false;
  for (const kind of /** @type {const} */ (['party', 'guild'])) {
    if (!(kind in now)) continue;
    const g = now[kind] == null ? null : String(now[kind]).slice(0, 64);
    if (groups[kind] === g) continue;
    groups[kind] = g;
    for (let i = st.list.length - 1; i >= 0; i--) {
      const w = st.list[i];
      if (w.kind !== kind) continue;
      // A waypoint saved with no group takes the first group seen; a waypoint of any other group goes.
      if (w.grp == null && g != null) { w.grp = g; moved = true; continue; }
      if (w.grp !== g) { st.list.splice(i, 1); st.follow = st.follow.filter((f) => f !== w.id); gone++; }
    }
  }
  if (gone || moved) save('groups');
  return gone;
}

export function _resetWaypoints() { state = null; show = null; sender = null; groups = { party: undefined, guild: undefined }; listeners.clear(); }
