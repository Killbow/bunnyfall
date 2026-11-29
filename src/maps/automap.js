import { getInt } from '../platform/settings.js';
import { MINUTES_PER_DAY } from '../world/gameDate.js';
import { buildAutomapModel, restoreMatchesLayout, AABB_TOLERANCE } from './automapModel.js';
import { registerCommand } from '../ui/consoleCommands.js';
import { CAPSULE_RADIUS, CAPSULE_HEIGHT, EYE_HEIGHT } from '../player/motor.js';

// Scan rate, ray lengths, march step, and offset match classic's reveal probes.
export const SCAN_INTERVAL_S = 1 / 5;
export const RAYCAST_DISTANCE_DOWN = 3.0;
export const RAYCAST_DISTANCE_VIEW = 30.0;
export const RAYCAST_DISTANCE_ENTRANCE = 100.0;
export const FLOOR_MARCH_STEP = 1.0;
export const PROTECTION_RAYCAST_OFFSET = 0.1;
// Recorded but not applied: the door bucket check in scanWithRaycast stands in for classic's per-ray comparison.
export const HIT_DISTANCE_AGREEMENT = 0.01;

let _dungeons = new Map();
let _live = null;
let _inside = false;
let _liveKey = null;

export const automapDungeonKey = (regionIndex, name) => `${regionIndex}/${name}`;

const newAutomapRecord = () => ({
  revealed: new Set(), visitedThisRun: new Set(), entranceDiscovered: false, lastVisited: 0,
  blockNames: null,
  // Notes and teleporters share the dungeon's LRU prune, so a dungeon pruned away loses them, as in classic.
  notes: new Map(),
  teleporters: new Map(),
  trail: new Set(),
});

export const detachedAutomapRecord = () => newAutomapRecord();

export function enterDungeonAutomap(key, nowMinutes, { fromLoad = false } = {}) {
  let rec = _dungeons.get(key);
  if (!rec) {
    rec = newAutomapRecord();
    _dungeons.set(key, rec);
  }
  _inside = true;
  _liveKey = key;
  // A load leaves the stamp and the prune alone, so it never evicts records the save carried.
  if (!fromLoad) {
    // The run's visited set resets on each fresh entry but survives a load inside the dungeon.
    rec.lastVisited = nowMinutes;
    rec.visitedThisRun = new Set();
    pruneAutomapStore();
  }
  return rec;
}

export function exitDungeonAutomap(nowMinutes = null) {
  const live = _liveKey ? _dungeons.get(_liveKey) : null;
  if (live && Number.isFinite(nowMinutes)) live.lastVisited = nowMinutes;
  const wasInside = _inside;
  _inside = false;
  _liveKey = null;
  _live = null;
  // A setting of 0 clears every map on exit, as vanilla Daggerfall forgets a dungeon when you leave.
  if (wasInside && getInt('Map', 'AutomapNumberOfDungeons', 0, 100) === 0) _dungeons = new Map();
}

export function pruneAutomapStore() {
  // The live dungeon is never evicted, and ties at the cutoff all survive.
  const n = Math.max(1, getInt('Map', 'AutomapNumberOfDungeons', 0, 100));
  if (_dungeons.size <= n) return;
  const stamps = [..._dungeons.values()].map((r) => r.lastVisited).sort((a, b) => b - a);
  const limit = stamps[n - 1];
  for (const [key, rec] of _dungeons) {
    if (rec.lastVisited < limit && key !== _liveKey) _dungeons.delete(key);
  }
}

export const getDungeonAutomap = (key) => _dungeons.get(key) ?? null;

export function snapshotAutomap(nowMinutes = null) {
  // Inside a building counts as inside, so a save there keeps the maps and only an outdoor save forgets them.
  if (!automapIsPlayerInside() && getInt('Map', 'AutomapNumberOfDungeons', 0, 100) === 0) {
    _dungeons = new Map();
    return {};
  }
  const live = _liveKey ? _dungeons.get(_liveKey) : null;
  if (live && Number.isFinite(nowMinutes)) {
    live.lastVisited = nowMinutes;
    pruneAutomapStore();
  }
  const out = {};
  for (const [key, rec] of _dungeons) {
    out[key] = {
      revealed: [...rec.revealed],
      visitedThisRun: [...rec.visitedThisRun].filter((k) => rec.revealed.has(k)),
      entranceDiscovered: rec.entranceDiscovered,
      lastVisited: rec.lastVisited,
      ...(rec.blockNames ? { blockNames: [...rec.blockNames] } : {}),
      ...(rec.trail?.size ? { trail: [...rec.trail] } : {}),
      ...(rec.trailAll ? { trailAll: true } : {}),
      ...(rec.drops?.size ? { drops: [...rec.drops.values()].map((d) => [...d]) } : {}),
      notes: [...(rec.notes ?? new Map())].map(([id, n]) => [id, { position: [...n.position], note: n.note ?? '' }]),
      teleporters: [...(rec.teleporters ?? new Map())].map(([k, c]) => [k, {
        entrance: { pos: [...c.entrance.pos], yawDeg: c.entrance.yawDeg },
        exit: { pos: [...c.exit.pos], yawDeg: c.exit.yawDeg },
      }]),
      ...(rec.layouts?.size ? { layouts: [...rec.layouts.values()].map(savedLayout) } : {}),
    };
  }
  return out;
}
function dropsOf(list) {
  const rec = { drops: new Map() };
  for (const d of list) if (Array.isArray(d) && d.length === 6 && d.every(Number.isFinite)) trailDrop(rec, d.slice(0, 3), d.slice(3));
  return rec.drops;
}
// A save with no automap field leaves the session's maps untouched.
export function restoreAutomap(snap) {
  if (!snap) return;
  _dungeons = new Map();
  _inside = false;
  _liveKey = null;
  _live = null;
  for (const [key, rec] of Object.entries(snap)) {
    _dungeons.set(key, {
      revealed: new Set(rec.revealed ?? []),
      visitedThisRun: new Set(rec.visitedThisRun ?? []),
      entranceDiscovered: rec.entranceDiscovered ?? false,
      lastVisited: rec.lastVisited ?? 0,
      blockNames: Array.isArray(rec.blockNames) ? [...rec.blockNames] : null,
      notes: sortedNoteMap(rec.notes),
      teleporters: new Map(Array.isArray(rec.teleporters) ? rec.teleporters : []),
      ...(Array.isArray(rec.trail) ? { trail: new Set(rec.trail) } : {}),
      ...(Array.isArray(rec.drops) ? { drops: dropsOf(rec.drops) } : {}),
      ...(rec.trailAll ? { trailAll: true } : {}),
      ...(Array.isArray(rec.layouts) ? { layouts: new Map(rec.layouts.filter((l) => Array.isArray(l?.blockNames)).map((l) => [layoutSig(l.blockNames), restoredLayout(l)])) } : {}),
    });
  }
}
export function resetAutomapStore() {
  _dungeons = new Map();
  _inside = false;
  _liveKey = null;
  _live = null;
  _interior = null;
}

// A session object: never saved or restored, and its `int:<n>` keys never enter the saved `${bi}:${position}` keys.
let _interior = null;

// The interior record is per visit and never joins the dungeon store or the save.
export function enterInteriorAutomap({ dungeonEntranceDiscovered = false } = {}) {
  const rec = {
    revealed: new Set(),
    visitedThisRun: new Set(),
    entranceDiscovered: false,
    lastVisited: 0,
    blockNames: null,
    notes: new Map(),
    teleporters: new Map(),
  };
  _interior = rec;
  setupInteriorEntranceBeacon(rec);
  // The beacon is lit and then hidden, in that order, so it stays dark unless the dungeon lookup lights it.
  hideAllAutomap(rec);
  if (dungeonEntranceDiscovered) rec.entranceDiscovered = true;
  return rec;
}

export function setupInteriorEntranceBeacon(rec) {
  if (!rec) return false;
  rec.entranceDiscovered = true;
  return true;
}

export function exitInteriorAutomap() { _interior = null; _live = null; }

export const getInteriorAutomap = () => _interior;

export const buildRevealIndex = (entries) => buildAutomapModel(entries);

export const AUTOMAP_LAYOUTS_KEPT = 2;
const layoutSig = (names) => (names ?? []).map((n) => n ?? '').join('|');
function keepLayout(rec) {
  if (!Array.isArray(rec.blockNames)) return;
  if (!(rec.revealed?.size || rec.notes?.size || rec.teleporters?.size || rec.trail?.size || rec.entranceDiscovered)) return;
  const kept = rec.layouts ?? (rec.layouts = new Map());
  const sig = layoutSig(rec.blockNames);
  kept.delete(sig);
  kept.set(sig, {
    blockNames: [...rec.blockNames], revealed: rec.revealed, entranceDiscovered: !!rec.entranceDiscovered,
    notes: rec.notes ?? new Map(), teleporters: rec.teleporters ?? new Map(),
    ...(rec.trail ? { trail: rec.trail } : {}), ...(rec.trailAll ? { trailAll: true } : {}), ...(rec.drops ? { drops: rec.drops } : {}),
  });
  while (kept.size > AUTOMAP_LAYOUTS_KEPT) kept.delete(kept.keys().next().value);
}
const savedLayout = (l) => ({
  blockNames: [...l.blockNames], revealed: [...l.revealed], entranceDiscovered: l.entranceDiscovered,
  notes: [...l.notes].map(([id, n]) => [id, { position: [...n.position], note: n.note ?? '' }]),
  teleporters: [...l.teleporters].map(([k, c]) => [k, { entrance: { pos: [...c.entrance.pos], yawDeg: c.entrance.yawDeg }, exit: { pos: [...c.exit.pos], yawDeg: c.exit.yawDeg } }]),
  ...(l.trail?.size ? { trail: [...l.trail] } : {}), ...(l.trailAll ? { trailAll: true } : {}),
  ...(l.drops?.size ? { drops: [...l.drops.values()].map((d) => [...d]) } : {}),
});
const restoredLayout = (l) => ({
  blockNames: [...l.blockNames], revealed: new Set(Array.isArray(l.revealed) ? l.revealed : []), entranceDiscovered: l.entranceDiscovered === true,
  notes: sortedNoteMap(l.notes), teleporters: new Map(Array.isArray(l.teleporters) ? l.teleporters : []),
  ...(Array.isArray(l.trail) ? { trail: new Set(l.trail) } : {}), ...(l.trailAll ? { trailAll: true } : {}),
  ...(Array.isArray(l.drops) ? { drops: dropsOf(l.drops) } : {}),
});

// A layout that no longer matches drops the discovery, notes, and teleporters together.
export function bindAutomapLayout(rec, model) {
  if (!rec || !model) return false;
  _live = { rec, model };
  if (!restoreMatchesLayout(model, rec.blockNames)) {
    const back = rec.layouts?.get(layoutSig(model.blockNames)) ?? null;
    if (back) rec.layouts.delete(layoutSig(model.blockNames));
    keepLayout(rec);
    if (back) {
      Object.assign(rec, back, { visitedThisRun: new Set() });
      for (const k of ['trail', 'trailAll', 'drops']) if (!(k in back)) delete rec[k];
      return true;
    }
    rec.revealed = new Set();
    rec.visitedThisRun = new Set();
    rec.entranceDiscovered = false;
    rec.notes = new Map();
    rec.teleporters = new Map();
    delete rec.trail; delete rec.trailAll; delete rec.drops;
    rec.blockNames = [...model.blockNames];
    return false;
  }
  rec.blockNames = [...model.blockNames];
  return true;
}

const _cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const _norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
};
const _scale = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
const _add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function scanWithRaycast(rayStart, rayDir, rayDistance, offsetSecond, ctx, rec) {
  const { collider, model, isDoorBucket, isMovedBucket } = ctx;
  const offsetThird = _scale(
    _cross(_norm(rayDir), _norm(offsetSecond)),
    Math.hypot(offsetSecond[0], offsetSecond[1], offsetSecond[2]),
  );
  const origins = [rayStart, _add(rayStart, offsetSecond), _add(rayStart, offsetThird)];
  const dists = [];
  let key;
  let haveKey = false;
  for (const o of origins) {
    const hit = collider.raycastHit(o, rayDir, rayDistance);
    ctx.rays++;
    if (!hit || !Number.isFinite(hit.dist) || hit.dist > rayDistance) return null;
    // Action doors are separate collider buckets, and the automap copy has none, so a door hit reveals nothing.
    // Merging door buckets into the dungeon bucket would make a closed door reveal the room behind it.
    if (isDoorBucket && hit.key != null && isDoorBucket(hit.key)) return null;
    if (isMovedBucket && hit.key != null && isMovedBucket(hit.key)) return null;
    const p = [o[0] + rayDir[0] * hit.dist, o[1] + rayDir[1] * hit.dist, o[2] + rayDir[2] * hit.dist];
    // The collider answers a bucket, not a mesh, so the row is the tightest model box that encloses the hit point.
    const row = model.resolveAt(p, AABB_TOLERANCE);
    if (!row) return null;
    // All three rays must resolve the same model row.
    if (!haveKey) { key = row.key; haveKey = true; } else if (row.key !== key) return null;
    dists.push(hit.dist);
  }
  rec.revealed.add(key);
  rec.visitedThisRun.add(key);
  return dists[0];
}

function cameraDownFrom(fwd) {
  let right = _norm(_cross(fwd, [0, 1, 0]));
  if (right[0] === 0 && right[1] === 0 && right[2] === 0) right = [1, 0, 0];
  const up = _norm(_cross(right, fwd));
  return [-up[0], -up[1], -up[2]];
}

export function automapRevealTick(rec, { eye, fwd, collider, model, index, isDoorBucket = null, isMovedBucket = null }) {
  const m = model ?? index;
  if (!rec || !m) return { rays: 0 };
  const ctx = { collider, model: m, isDoorBucket, isMovedBucket, rays: 0 };
  const camDown = cameraDownFrom(fwd);

  scanWithRaycast(eye, [0, -1, 0], RAYCAST_DISTANCE_DOWN, [-PROTECTION_RAYCAST_OFFSET, 0, 0], ctx, rec);

  const offsetView = _scale(_norm(_cross(camDown, fwd)), PROTECTION_RAYCAST_OFFSET);
  const viewDist = scanWithRaycast(eye, fwd, RAYCAST_DISTANCE_VIEW, offsetView, ctx, rec);

  // The floor march runs only when the view scan succeeded.
  if (viewDist != null) {
    // This offset is the zero vector when the camera is level, as in classic, so the three rays coincide.
    const offsetMarch = _scale(_norm(_cross(camDown, [0, -1, 0])), PROTECTION_RAYCAST_OFFSET);
    for (let step = FLOOR_MARCH_STEP; step < viewDist; step += FLOOR_MARCH_STEP) {
      const at = [eye[0] + fwd[0] * step, eye[1] + fwd[1] * step, eye[2] + fwd[2] * step];
      scanWithRaycast(at, [0, -1, 0], RAYCAST_DISTANCE_DOWN, offsetMarch, ctx, rec);
    }
  }
  return { rays: ctx.rays };
}

export const capsuleCentreFromEye = (eye, eyeHeight = EYE_HEIGHT, capsuleHeight = CAPSULE_HEIGHT) =>
  [eye[0], eye[1] - eyeHeight + capsuleHeight / 2, eye[2]];

export function automapEntranceTick(rec, entrancePos, playerCentre, collider) {
  if (!rec || rec.entranceDiscovered || !entrancePos) return;
  const d = [playerCentre[0] - entrancePos[0], playerCentre[1] - entrancePos[1], playerCentre[2] - entrancePos[2]];
  const dist = Math.hypot(d[0], d[1], d[2]);
  if (dist > RAYCAST_DISTANCE_ENTRANCE || dist < 1e-3) return;
  const dir = [d[0] / dist, d[1] / dist, d[2] / dist];
  // The line of sight must reach the capsule's surface, not its center.
  const hit = collider.raycast(entrancePos, dir, dist);
  if (!Number.isFinite(hit) || hit >= dist - CAPSULE_RADIUS) rec.entranceDiscovered = true;
}

export const DEFAULT_SLICING_BIAS_Y = 0.2;
export const slicingPositionY = (playerY, eyeHeight, biasY) => playerY + eyeHeight + biasY;

export const NOTE_SPAWN_NORMAL_OFFSET = 0.7;
export const NOTE_MIN_DISTANCE = 1.0;
export const NOTE_MAX_CHARACTERS = 50;
export const NOTE_WIDTH_OVERRIDE = 306;

export const USER_NOTE_MARKER_PREFIX = 'UserNoteMarker_';
export function userNoteIdFromName(name) {
  if (typeof name !== 'string' || !name.startsWith(USER_NOTE_MARKER_PREFIX)) return null;
  const id = Number(name.slice(USER_NOTE_MARKER_PREFIX.length));
  return Number.isInteger(id) ? id : null;
}

// Notes are rebuilt in ascending key order, never trusted from the save: sortedListAddNext reads keys by position.
function sortedNoteMap(rows) {
  const out = new Map();
  if (!Array.isArray(rows)) return out;
  const pairs = rows
    .map(([id, n]) => [Number(id), { position: [...(n?.position ?? [0, 0, 0])], note: n?.note ?? '' }])
    .filter(([id]) => Number.isFinite(id))
    .sort((a, b) => a[0] - b[0]);
  for (const [id, n] of pairs) out.set(id, n);
  return out;
}

// Ids come from the first gap in ascending key order, as classic's AddNext does, so freed ids are reused.
export function sortedListAddNext(map, value) {
  const keys = [...map.keys()].sort((a, b) => a - b);
  const count = keys.length;
  let key = 0;
  let counter = 0;
  for (;;) {
    if (count === 0) break;
    const next = keys[counter++];
    if (key !== next) break;
    key = next + 1;
    if (count === 1 || counter === count) break;
    if (key !== keys[counter]) break;
  }
  map.set(key, value);
  const sorted = sortedNoteMap([...map]);
  map.clear();
  for (const [k, v] of sorted) map.set(k, v);
  return key;
}

export function tryAddOrEditUserNote(rec, hit, { editOnCreation = true } = {}) {
  if (!rec || !hit) return { action: 'none', id: null, edit: false };
  const existingId = userNoteIdFromName(hit.name);
  if (existingId != null) return { action: 'edit', id: existingId, edit: true };
  const n = hit.normal ?? [0, 1, 0];
  const p = hit.point ?? [0, 0, 0];
  const at = [
    p[0] + n[0] * NOTE_SPAWN_NORMAL_OFFSET,
    p[1] + n[1] * NOTE_SPAWN_NORMAL_OFFSET,
    p[2] + n[2] * NOTE_SPAWN_NORMAL_OFFSET,
  ];
  for (const marker of rec.notes.values()) {
    const q = marker.position;
    if (Math.hypot(at[0] - q[0], at[1] - q[1], at[2] - q[2]) < NOTE_MIN_DISTANCE) {
      return { action: 'none', id: null, edit: false };
    }
  }
  const id = sortedListAddNext(rec.notes, { position: at, note: '' });
  return { action: 'add', id, edit: !!editOnCreation };
}

export function tryRemoveUserNote(rec, hit) {
  if (!rec || !hit) return false;
  const id = userNoteIdFromName(hit.name);
  if (id == null) return false;
  rec.notes.delete(id);
  return true;
}

export function setUserNote(rec, id, text) {
  const marker = rec?.notes?.get(id);
  if (!marker) return false;
  marker.note = String(text ?? '').slice(0, NOTE_MAX_CHARACTERS);
  return true;
}

export const TELEPORTER_ENTRANCE_OFFSET = Object.freeze([0, 1.0, 0]);
export const TELEPORTER_EXIT_OFFSET = Object.freeze([0, 0.2, 0]);

const addOffset = (p, o) => [p[0] + o[0], p[1] + o[1], p[2] + o[2]];

// Rounds half away from zero and keeps the sign of negative zero, unlike toFixed on negative ties.
export function formatF1(v) {
  if (!Number.isFinite(v)) return 'NaN';
  const mag = Math.round(Math.abs(v) * 10) / 10;
  return (v < 0 ? '-' : '') + mag.toFixed(1);
}

export const vector3String = (v) => `(${formatF1(v[0])}, ${formatF1(v[1])}, ${formatF1(v[2])})`;
export const quaternionString = (q) => `(${formatF1(q[0])}, ${formatF1(q[1])}, ${formatF1(q[2])}, ${formatF1(q[3])})`;

export function yawQuaternion(yawDeg) {
  const h = (yawDeg ?? 0) * Math.PI / 360;
  return [0, Math.sin(h), 0, Math.cos(h)];
}

// The key mixes the entrance position with the exit rotation, and it is the save key, so it must not drift.
export function teleporterDictKey(entrance, exit) {
  return `position: ${vector3String(entrance.pos)}, rotation: ${quaternionString(yawQuaternion(exit.yawDeg))}`;
}

// Both offsets are applied before the key is formed.
export function teleporterConnection(entrance, exit) {
  if (!entrance?.pos || !exit?.pos) return null;
  const conn = {
    entrance: { pos: addOffset(entrance.pos, TELEPORTER_ENTRANCE_OFFSET), yawDeg: entrance.yawDeg ?? 0 },
    exit: { pos: addOffset(exit.pos, TELEPORTER_EXIT_OFFSET), yawDeg: exit.yawDeg ?? 0 },
  };
  return { key: teleporterDictKey(conn.entrance, conn.exit), conn };
}

// A key already recorded is not added again.
export function recordTeleporterConnection(rec, entrance, exit) {
  if (!rec || !entrance || !exit) return null;
  const { key, conn } = teleporterConnection(entrance, exit) ?? {};
  if (!conn) return null;
  if (rec.teleporters.has(key)) return { key, added: false };
  rec.teleporters.set(key, conn);
  return { key, added: true };
}

export function revealAllAutomap(rec, model) {
  if (!rec || !model) return false;
  for (const row of model.rows ?? []) {
    rec.revealed.add(row.key);
    rec.visitedThisRun.add(row.key);
  }
  rec.entranceDiscovered = true;
  rec.trailAll = true;
  return true;
}

// Clears the reveal, entrance, and trail but leaves visitedThisRun, as classic leaves its grayscale keyword.
export function hideAllAutomap(rec) {
  if (!rec) return false;
  rec.revealed = new Set();
  rec.entranceDiscovered = false;
  rec.trail = new Set(); delete rec.trailAll; delete rec.drops;
  return true;
}

export const TRAIL_CELL = 1;
export const TRAIL_FILL_M = 3;
export const TRAIL_FALL_M = 1;
export const TRAIL_LAND_FILL_M = 2 * TRAIL_FILL_M;
const _trailLast = new WeakMap();
const _trailFall = new WeakMap();
export const TRAIL_DROPS_MAX = 256;
function trailDrop(rec, from, to) {
  if (!rec.drops) rec.drops = new Map();
  const key = `${Math.floor(from[0] / TRAIL_CELL)},${Math.round(from[1] * 2) / 2},${Math.floor(from[2] / TRAIL_CELL)}>${Math.floor(to[0] / TRAIL_CELL)},${Math.round(to[1] * 2) / 2},${Math.floor(to[2] / TRAIL_CELL)}`;
  if (rec.drops.has(key)) return;
  rec.drops.set(key, [from[0], from[1], from[2], to[0], to[1], to[2]]);
  if (rec.drops.size > TRAIL_DROPS_MAX) rec.drops.delete(rec.drops.keys().next().value);
}
export function automapWaySteps(rec) {
  const out = [];
  for (const t of rec?.teleporters?.values?.() ?? []) out.push(t);
  for (const d of rec?.drops?.values?.() ?? []) out.push({ entrance: { pos: [d[0], d[1], d[2]] }, exit: { pos: [d[3], d[4], d[5]] } });
  return out;
}
function trailMark(rec, x, y, z) {
  const key = `${Math.floor(x / TRAIL_CELL)},${Math.round(y * 2) / 2},${Math.floor(z / TRAIL_CELL)}`;
  if (rec.trail.has(key)) return false;
  rec.trail.add(key);
  return true;
}
export function automapTrailTick(rec, eye, eyeHeight = EYE_HEIGHT, fallFrom = null) {
  if (!rec || !eye) return false;
  if (!rec.trail) rec.trail = new Set();
  const feet = [eye[0], eye[1] - eyeHeight, eye[2]];
  if (Number.isFinite(fallFrom)) {
    const was = _trailFall.get(rec);
    _trailFall.set(rec, was == null ? fallFrom : Math.max(was, fallFrom));
    return false;
  }
  const last = _trailLast.get(rec);
  _trailLast.set(rec, feet);
  const fell = _trailFall.get(rec);
  _trailFall.delete(rec);
  let added = false;
  const d = last ? Math.hypot(feet[0] - last[0], feet[1] - last[1], feet[2] - last[2]) : 0;
  const drop = fell != null && fell - feet[1] > TRAIL_FALL_M;
  if (drop && last) trailDrop(rec, last, feet);
  const reach = fell == null ? TRAIL_FILL_M : drop ? 0 : TRAIL_LAND_FILL_M;
  if (d > TRAIL_CELL && d <= reach) {
    const steps = Math.ceil(d / (TRAIL_CELL / 2));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (trailMark(rec, last[0] + (feet[0] - last[0]) * t, last[1] + (feet[1] - last[1]) * t, last[2] + (feet[2] - last[2]) * t)) added = true;
    }
  }
  return trailMark(rec, feet[0], feet[1], feet[2]) || added;
}
export function automapTrailPoints(rec) {
  const out = [];
  for (const k of rec?.trail ?? []) {
    const [x, y, z] = k.split(',').map(Number);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) out.push([(x + 0.5) * TRAIL_CELL, y, (z + 0.5) * TRAIL_CELL]);
  }
  return out;
}

let _debugTeleportMode = false;
export const automapDebugTeleportMode = () => _debugTeleportMode;
export function toggleAutomapDebugTeleportMode() {
  _debugTeleportMode = !_debugTeleportMode;
  return _debugTeleportMode;
}

export const automapIsPlayerInside = () => _inside || _interior != null;

export const automapInstance = () => _live;

export function registerAutomapConsoleCommands() {
  try {
    registerCommand('map_revealall',
      'Reveals entire map (including disconnected dungeon segments) on automap',
      'map_revealall',
      () => {
        if (!automapIsPlayerInside()) return 'this command only has an effect when inside a dungeon';
        const automap = automapInstance();
        if (automap == null) return 'Automap instance not found';
        revealAllAutomap(automap.rec, automap.model);
        return 'dungeon has been completely revealed on the automap';
      });
    registerCommand('map_hideall', 'Hides entire map', 'map_hideall',
      () => {
        if (!automapIsPlayerInside()) return 'this command only has an effect when inside a dungeon';
        const automap = automapInstance();
        if (automap == null) return 'Automap instance not found';
        hideAllAutomap(automap.rec);
        return 'hide complete on automap';
      });
    registerCommand('map_teleportmode',
      'toggles (enables or disables) debug teleport mode (Control+Shift+Left Mouse Click on a dungeon segment will teleport player to it)',
      'map_teleportmode',
      () => {
        const automap = automapInstance();
        if (automap == null) return 'Automap instance not found';
        return toggleAutomapDebugTeleportMode()
          ? 'debug teleport mode has been enabled'
          : 'debug teleport mode has been disabled';
      });
  } catch (ex) {
    console.error(`Error Registering Automap Console commands: ${ex?.message ?? ex}`);
  }
}

export const liveDungeonAutomapKey = () => (_inside ? _liveKey : null);

export function mergePartyAutomap(key, rows) {
  if (!_inside || key == null || key !== _liveKey || !Array.isArray(rows)) return 0;
  const rec = _dungeons.get(key);
  if (!rec) return 0;
  const byKey = _live && _live.rec === rec ? _live.model?.byKey ?? null : null;
  let added = 0;
  for (const k of rows) {
    if (typeof k !== 'string' || rec.revealed.has(k)) continue;
    if (byKey && !byKey.has(k)) continue;
    rec.revealed.add(k);
    added++;
  }
  return added;
}
