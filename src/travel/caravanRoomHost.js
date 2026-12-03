// @ts-check
import { CARAVAN_BUILDING_KEY, CARAVAN_TEXT, wagonRoomText, CARAVAN_ROOM_MODEL_ID, STAR_READER_MODEL_ID, caravanRoomBlock, readCaravanRoom, starReaderRecord } from './caravanRoom.js';
import { t } from '../ui/textManager.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { trs, transformPoint } from '../world/mat4.js';
import { caravanRoomModel, wagonRoomDims, CARAVAN_ENTER, CARAVAN_LANTERN } from '../world/caravanRoomModel.js';
import { royalRoomModel, ROYAL_READER_AT, ROYAL_ENTER, ROYAL_LANTERN, ROYAL_ROOM_RECORDS } from '../world/royalRoomModel.js';
import { starReaderParts, STAR_READER_BOX, STAR_READER_RECORDS } from '../world/starReaderModel.js';
import { registerRoyalDecor } from '../world/royalDecorModels.js';
import { wagonArt, wagonLookArt, isGlassRecord, isGlowRecord, lookRecord, LOOK_RECORDS, LOOK_RECORD_STRIDE, TEX, WAGON_ARCHIVE } from '../world/wagonArt.js';
import { readWagonLook, CARAVAN_INSIDE_LOOKS, CARAVAN_INSIDE_PARTS } from './wagonLooks.js';
import { toColor32 } from '../formats/color32Order.js';
import { dfLook, lookSeed } from '../world/dfLook.js';
import { wearPainted } from '../systems/studioArt/studioArt.js';
import { quatRotate } from '../world/quat.js';
import { WAGON_MODE } from './horseCartLaw.js';

import { CARAVAN_STANDS_NATIVES, CARAVAN_STANDS_TURN, turnGap } from './caravanRoom.js';
import { repositionFeetY, heldInSolid, openGroundNear } from '../player/enterExit.js';
export { CARAVAN_STANDS_NATIVES };

/**
 * A landing inside a static solid moves to the nearest open ground (above the sea when `seaY` is given), or stays
 * at the door spot if none is open.
 * @param {any} collider
 * @param {number[]} p
 * @param {(() => number) | null} [seaY]
 */
export function caravanStepOut(collider, p, seaY = null) {
  const at = [p[0], repositionFeetY(collider.heightAt(p[0], p[2]), p[1]), p[2]];
  return heldInSolid(collider, at) ? openGroundNear(collider, p[0], p[2], { dry: seaY ? (floor) => floor >= seaY() : null }) ?? at : at;
}
const parkedTurnOf = (st) => (Number.isFinite(st.HeadingX) && Number.isFinite(st.HeadingZ) && (st.HeadingX || st.HeadingZ) ? (Math.atan2(st.HeadingX, st.HeadingZ) * 180) / Math.PI : null);
export const parkedCaravanAt = (st) => (st && st.Mode === WAGON_MODE.Deployed && Number.isFinite(st.WorldX) && Number.isFinite(st.WorldZ) ? [st.WorldX, st.WorldZ, parkedTurnOf(st)] : null);
export const caravanStandsAt = (room, at) => !!room && Array.isArray(at) && Math.hypot(room.origin[0] - at[0], room.origin[2] - at[1]) <= CARAVAN_STANDS_NATIVES
  && (!Number.isFinite(at[2]) || turnGap(room.turn, at[2]) <= CARAVAN_STANDS_TURN);

// The room's faces use live records (choice 9) that the paint is uploaded into, so a repaint shows on the next
// frame without rebuilding the merged mesh.
export const CARAVAN_LIVE_CHOICE = 9;
export function caravanRoomRecords() {
  const out = {};
  for (const part of CARAVAN_INSIDE_PARTS) for (const rec of LOOK_RECORDS[part]) out[Object.keys(TEX).find((k) => TEX[k] === rec)] = lookRecord(rec, CARAVAN_LIVE_CHOICE);
  return out;
}

export function caravanRoomPictures(look) {
  const l = readWagonLook(look);
  const built = new Map(wagonArt());
  const out = [];
  for (const part of CARAVAN_INSIDE_PARTS) {
    const i = l[part[0]];
    const painted = i ? new Map(wagonLookArt(part, i, CARAVAN_INSIDE_LOOKS[part][i]).map(([rec, pic]) => [rec % LOOK_RECORD_STRIDE, pic])) : null;
    for (const rec of LOOK_RECORDS[part]) out.push([lookRecord(rec, CARAVAN_LIVE_CHOICE), painted?.get(rec) ?? built.get(rec), painted?.has(rec) ? lookRecord(rec, i) : rec]);
  }
  return out;
}

const _painted = new WeakMap();
// Each record is evicted before upload, because the renderer keeps the first picture uploaded under a key.
export function paintCaravanRoom(renderer, look) {
  if (!renderer?.uploadTexture) return;
  const sig = JSON.stringify(readWagonLook(look));
  const live = Object.values(caravanRoomRecords());
  if (_painted.get(renderer) === sig && live.every((r) => renderer.heldTexture?.(WAGON_ARCHIVE, r, isGlassRecord(r) ? {} : { opaque: true }))) return;
  _painted.set(renderer, sig);
  for (const [rec, pic, from] of caravanRoomPictures(look)) {
    const key = `${WAGON_ARCHIVE}_${rec}`;
    wearPainted(WAGON_ARCHIVE, from, () => toColor32(dfLook(pic, lookSeed(WAGON_ARCHIVE, rec % LOOK_RECORD_STRIDE))), (c32) => {
      renderer.evictTexture?.(key); renderer.evictTexture?.(`${key}#opaque`);
      renderer.uploadTexture(WAGON_ARCHIVE, rec, c32, isGlassRecord(rec) ? { cutout: true } : { opaque: true });
    // The slot key lets a newer paint win over a picture from an older paint that is still loading.
    }, { slot: key });
  }
}

export const caravanTurnOf = (rotation) => { const f = quatRotate(rotation, [0, 0, 1]); return (Math.atan2(f[0], f[2]) * 180) / Math.PI; };

// ROYAL CARAVAN: the royal room's and the Star Reader's pictures are the wagons' own, put on the renderer here when no
// wagon has yet. The dome's star glass is opaque and lights itself (wagonArt.js isGlowRecord).
function paintRoyalRoom(renderer) {
  if (!renderer?.uploadTexture) return;
  const art = new Map(wagonArt());
  for (const rec of new Set([...ROYAL_ROOM_RECORDS, ...STAR_READER_RECORDS])) {
    // The room's windows are cutout glass (wagonArt.js isGlassRecord), so the view out shows through them.
    const opts = isGlassRecord(rec) ? { cutout: true } : { opaque: true };
    if (renderer.heldTexture?.(WAGON_ARCHIVE, rec, isGlassRecord(rec) ? {} : opts)) continue;
    wearPainted(WAGON_ARCHIVE, rec, () => toColor32(dfLook(art.get(rec), lookSeed(WAGON_ARCHIVE, rec))), (c32) => {
      renderer.uploadTexture(WAGON_ARCHIVE, rec, c32, opts);
      if (isGlowRecord(rec)) renderer.uploadEmissionTexture?.(WAGON_ARCHIVE, rec, c32, { white: true });
    });
  }
}

const roomMatrix = (room, origin) => trs(...origin, 0, room.turn, 0);
const finite3 = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

/** ROYAL CARAVAN: the room's frame in the scene, for the room `room` (a descriptor), or null. */
export function royalRoomMatrix(room, fromNative) {
  const origin = room && typeof fromNative === 'function' ? fromNative(room.origin) : null;
  return finite3(origin) ? roomMatrix(room, origin) : null;
}

/** ROYAL WAGON: the Star Reader's box in the world, for the room `room` (a descriptor), or null. */
export function starReaderBox(room, fromNative) {
  const m = royalRoomMatrix(room, fromNative);
  if (!m) return null;
  const { min: a, max: b } = STAR_READER_BOX, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) {
    const p = transformPoint(m, ROYAL_READER_AT[0] + x, ROYAL_READER_AT[1] + y, ROYAL_READER_AT[2] + z);
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  }
  return { min, max };
}

export function caravanRoomEntry(saved, fromNative, { look = null, renderer = null } = {}) {
  const room = readCaravanRoom(saved);
  if (!room || typeof fromNative !== 'function') return null;
  const origin = fromNative(room.origin);
  if (!finite3(origin)) return null;
  const royal = room.kind === 'royal';
  // The Star Reader's pedestal stands in the royal block, so it collides and shows on the automap; its rings, core, the
  // dome's glass and ribs are drawn per frame (royalRoomDraw.js).
  const dfBlock = royal ? caravanRoomBlock(ROYAL_ENTER, ROYAL_LANTERN, [starReaderRecord(ROYAL_READER_AT)]) : caravanRoomBlock(CARAVAN_ENTER, CARAVAN_LANTERN);
  // The royal pieces are registered here too, so a guest draws the owner's pieces before any decorator scan.
  if (royal) { registerRoyalDecor(); paintRoyalRoom(renderer); } else paintCaravanRoom(renderer, look);
  const door = { matrix: roomMatrix(room, origin), blockIndex: dfBlock.index, recordIndex: 0, doorIndex: 0, centre: { x: 0, y: 0, z: 0 } };
  const roomModels = new Map([[CARAVAN_ROOM_MODEL_ID, royal ? royalRoomModel() : caravanRoomModel({ records: caravanRoomRecords(), dims: wagonRoomDims(room.kind) })]]);
  if (royal) roomModels.set(STAR_READER_MODEL_ID, starReaderParts().base);
  // `sailingCabin` is the interior host's single private-room slot, shared by ship cabins and caravan rooms.
  const hit = { dfBlock, recordIndex: 0, door, climateBase: 2, season: 0, sailingCabin: room, roomModels };
  const building = { buildingType: BUILDING_TYPES.Ship, buildingKey: CARAVAN_BUILDING_KEY, regionIndex: -1, name: royal ? t('royal.room.name', 'Royal Caravan') : 'Caravan', factionId: 0, quality: 0, insideOpenShop: false };
  return { hit, entries: [hit], building, room };
}

// The way out of a parked wagon's room: its door's step and the facing out of the door (`door.yaw`, degrees from
// the wagon's forward, 180 its rear), both turned with the wagon's `rotation`. Null with no door.
export function wagonDoorAt(door, kind, position, rotation) {
  if (!door) return null;
  const off = quatRotate(rotation, door.step), r = ((door.yaw ?? 180) * Math.PI) / 180, snap = (v) => Math.round(v * 1e12) / 1e12;
  const out = quatRotate(rotation, [snap(Math.sin(r)), 0, snap(Math.cos(r))]);
  return { kind, position: [...position], rotation: [...rotation], step: [position[0] + off[0], position[1] + off[1], position[2] + off[2]], yaw: Math.atan2(out[0], out[2]) };
}

// `at.kind` is the parked wagon's kind (horseCartPool.js caravanDoorAt); a door without one is a caravan's.
export const caravanDescriptorAt = (at, toNative) => readCaravanRoom({ v: 2, kind: at.kind ?? 'caravan', origin: toNative(at.position), turn: caravanTurnOf(at.rotation), step: toNative(at.step), yaw: at.yaw });

export function createCaravanAccess(deps) {
  let entering = false;
  // ROYAL RIDE: a guest's way out of a royal on the road or parked elsewhere (travel/royalRide.js door), set by its owner.
  let rideDoor = /** @type {(() => (boolean | null)) | null} */ (null);
  async function go(at, visit) {
    const room = caravanDescriptorAt(at, deps.toNative);
    if (!room) return false;
    entering = true;
    try {
      const entered = !!(await (visit ? deps.enterInterior(room, visit) : deps.enterInterior(room)));
      if (!entered) deps.say(wagonRoomText(room).unavailable);
      return entered;
    } catch (e) { deps.log?.(e); deps.say(wagonRoomText(room).unavailable); return false; } finally { entering = false; }
  }
  return {
    fromNative: deps.fromNative,
    look: () => deps.look?.() ?? null,
    paint: (part, i) => deps.paint?.(part, i) ?? null,
    canRestore: (saved, at = deps.parkedAt?.()) => { const room = readCaravanRoom(saved); return deps.available() && !!room && !!deps.ownsCaravan?.() && (at === undefined || caravanStandsAt(room, at)); },
    async enter() {
      if (entering || deps.mode() !== 'exterior' || deps.busy()) return false;
      const at = deps.parked();
      if (!at || !deps.available()) { deps.say(at ? wagonRoomText({ kind: at.kind }).unavailable : CARAVAN_TEXT.notHere); return false; }
      return go(at, null);
    },
    async visit(ticket, room) {
      if (entering || deps.mode() !== 'exterior' || deps.busy() || !ticket || typeof room !== 'string' || !room || typeof ticket.owner !== 'string' || !ticket.owner) return false;
      if (!deps.available()) { deps.say(wagonRoomText({ kind: ticket.kind }).unavailable); return false; }
      return go(ticket, { privateRoom: room, cabinOwner: ticket.owner, look: ticket.look ?? null, k: ticket.k, at: Array.isArray(ticket.at) ? [...ticket.at] : null, cell: typeof ticket.cell === 'string' ? ticket.cell : null, kind: typeof ticket.kind === 'string' ? ticket.kind : null });
    },
    /** ROYAL RIDE: null for the door as always, else whether the ride took the guest's use of it. */
    rideDoor: () => rideDoor?.() ?? null,
    /** @param {(() => (boolean | null)) | null} fn */
    setRideDoor(fn) { rideDoor = fn; },
    returnToWagon(saved) {
      const room = readCaravanRoom(saved);
      if (!room) return null;
      const at = deps.fromNative(room.step);
      return { position: deps.ground ? deps.ground(at) : at, yaw: room.yaw };
    },
  };
}

const _roomGpus = new WeakMap();
// The interior build calls `getGpuMesh` before it reads `cpuModels`, so the room model is put into `cpuModels`
// there.
export function serveRoomModels(hold, roomModels, renderer, cpuModels) {
  if (!hold || !roomModels?.size) return hold;
  let cache = _roomGpus.get(renderer);
  if (!cache) _roomGpus.set(renderer, (cache = new Map()));
  const gpuOf = (id) => {
    const cpu = roomModels.get(id);
    const sig = `${id}|${cpu.subMeshes.map((sm) => sm.textureRecord).join(',')}`;
    if (!cache.has(sig)) {
      cache.set(sig, renderer?.createMesh ? renderer.createMesh(cpu) : null);
      if (cache.size > 4) { const [k, old] = cache.entries().next().value; cache.delete(k); if (old) renderer.destroyMesh?.(old); }
    }
    return cache.get(sig);
  };
  const base = hold.getGpuMesh;
  hold.getGpuMesh = (id, ...rest) => {
    if (!roomModels.has(id)) return base(id, ...rest);
    cpuModels?.set?.(id, roomModels.get(id));
    return Promise.resolve(gpuOf(id));
  };
  return hold;
}
