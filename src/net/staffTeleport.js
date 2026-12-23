// @ts-check
// A staff teleport destination is on demand: the hub authenticates staff and answers only the asker.
import { privateInteriorOf } from './privateInterior.js';
import { boatUid, readSailingCabin } from './boatIdentity.js';
import { instanceOfWord, instanceOf, instanceWord } from './instanceRoom.js';
import { validPartyPose, DUNGEON_TAG_SRC } from './wire.js';
import { GATE_COURTS_MAX } from './gateCourts.js';
import { t } from '../ui/textManager.js';
export const STAFF_TP_RELAY_MIN = 159;
export const STAFF_TP_TIMEOUT_MS = 8000;
export const STAFF_TP_ERRORS = Object.freeze(['offline', 'ambiguous', 'busy', 'private', 'battle', 'unavailable', 'denied']);
export const staffTeleportSupported = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= STAFF_TP_RELAY_MIN;
export const quietTeleportAllowed = (glyphs) => Array.isArray(glyphs) && (glyphs.includes('dev') || glyphs.includes('shadowfang'));
export const STAFF_TP_FALLBACKS = Object.freeze(['missing', 'mismatch']);
const token = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const finite = (v) => Number.isFinite(v) && Math.abs(v) <= 1e9;
const integer = (v, max = 0xffffffff) => Number.isSafeInteger(v) && v >= 0 && v <= max;
const point = (v, length = 3) => Array.isArray(v) && v.length === length && v.every(finite);
const pixel = (v) => v && integer(v.x, 999) && integer(v.y, 499);
const label = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 64 && !/[\x00-\x1f\x7f]/.test(v);
const insOf = (d) => (d.ins != null && instanceOfWord(d.ins) ? { ins: d.ins } : {});

// Keep the relay independent of the game world's layout loader. Missing stamps
// are legacy classic towns; reject unknown or duplicate vendors rather than
// silently dropping a stamp and entering a different building.
function staffLayout(value) {
  if (value == null || value === 'classic') return 'classic';
  if (typeof value !== 'string' || value.length > 128) return null;
  const parts = value.split('+');
  if (parts.length > 2 || parts.some((part) => !/^beautiful-(?:cities|villages)@[0-9]+\.[0-9]+\.[0-9]+$/.test(part))) return null;
  if (new Set(parts.map((part) => part.split('@')[0])).size !== parts.length) return null;
  return parts.sort().join('+');
}

export function validStaffDestination(d) {
  if (!d || !pixel(d.pixel) || !point(d.pos) || !finite(d.yaw) || !finite(d.pitch)) return null;
  const out = { kind: d.kind, pixel: { x: d.pixel.x, y: d.pixel.y }, pos: [...d.pos], yaw: d.yaw, pitch: d.pitch };
  if (d.kind === 'exterior') {
    if (d.boat != null) {
      if (!token(d.boat.owner) || !integer(d.boat.slot, 255) || !point(d.boat.local)) return null;
      if (d.boat.uid != null && !boatUid(d.boat.uid)) return null;
      return { ...out, boat: { owner: d.boat.owner, slot: d.boat.slot, ...(d.boat.uid != null ? { uid: d.boat.uid } : {}), local: [...d.boat.local] } };
    }
    return out;
  }
  if (d.kind === 'interior') {
    if (d.sailingCabin != null) {
      const cabin = readSailingCabin(d.sailingCabin), room = privateInteriorOf(d.privateRoom);
      if (!cabin || room?.boatUid !== cabin.uid || !token(d.cabinOwner)) return null;
      return { ...out, sailingCabin: cabin, privateRoom: d.privateRoom, cabinOwner: d.cabinOwner };
    }
    const layout = staffLayout(d.layout);
    if (layout === null) return null;
    const b = d.door;
    if (!b || !integer(b.blockIndex, 65535) || !integer(b.recordIndex, 65535) || !integer(b.doorIndex, 65535) || !integer(b.buildingKey)) return null;
    const room = d.privateRoom == null ? null : privateInteriorOf(d.privateRoom);
    if (d.privateRoom != null && (!room || room.buildingKey !== b.buildingKey)) return null;
    if (d.ins != null && (room || !instanceOfWord(d.ins))) return null;
    return { ...out, ...(d.layout != null ? { layout } : {}), door: { blockIndex: b.blockIndex, recordIndex: b.recordIndex, doorIndex: b.doorIndex, buildingKey: b.buildingKey }, ...(room ? { privateRoom: d.privateRoom } : {}), ...insOf(d) };
  }
  if (d.kind === 'dungeon') {
    if (!integer(d.mapId)) return null;
    if (d.locationKey != null && !/^dungeon:(0|[1-9]\d{0,9})$/.test(d.locationKey)) return null;
    if (d.ins != null && !instanceOfWord(d.ins)) return null;
    return { ...out, mapId: d.mapId, ...(d.locationKey != null ? { locationKey: d.locationKey } : {}), ...insOf(d), ...(d.whole === true || d.ins != null ? { whole: true } : {}) };
  }
  if (d.kind === 'gate') {
    const g = d.gate;
    if (!g || !integer(g.day) || !integer(g.px, 999) || !integer(g.py, 499) || !point(g.spot, 2) || (g.near != null && g.near !== '' && !label(g.near))) return null;
    if (g.c != null && !integer(g.c, GATE_COURTS_MAX - 1)) return null;
    return { ...out, gate: { day: g.day, px: g.px, py: g.py, spot: [...g.spot], near: g.near ?? '', ...(g.c ? { c: g.c } : {}) } };
  }
  if (d.kind === 'abyss') {
    const a = d.abyss;
    if (!a || !integer(a.PitMapX, 999) || !integer(a.PitMapY, 499)
      || !integer(a.TemplateMapX, 999) || !integer(a.TemplateMapY, 499)
      || !integer(a.TemplateRegionIndex, 61) || !integer(a.TemplateLocationIndex, 65535)
      || !finite(a.ReturnWorldX) || !finite(a.ReturnWorldZ) || !finite(a.ReturnPitDepth)
      || a.ReturnPitDepth < 0 || !label(a.DungeonName)) return null;
    return { ...out, abyss: {
      Active: true, PitMapX: a.PitMapX, PitMapY: a.PitMapY,
      TemplateMapX: a.TemplateMapX, TemplateMapY: a.TemplateMapY,
      TemplateRegionIndex: a.TemplateRegionIndex, TemplateLocationIndex: a.TemplateLocationIndex,
      ReturnWorldX: a.ReturnWorldX, ReturnWorldZ: a.ReturnWorldZ,
      HasReturnPitDepth: a.HasReturnPitDepth === true, ReturnPitDepth: a.ReturnPitDepth,
      DungeonName: a.DungeonName, RecallBinding: null,
    } };
  }
  return null;
}

export function validStaffTeleportIn(m) {
  if (m?.k === 'ask' && token(m.nonce)) {
    const nt = m.nt === 1 ? { nt: 1 } : {};
    if (token(m.id) && m.name == null) return { k: 'ask', nonce: m.nonce, id: m.id, ...nt, ...(m.cap === 1 ? { cap: 1 } : {}) };
    if (label(m.name) && m.id == null) return { k: 'ask', nonce: m.nonce, name: m.name.trim(), ...nt };
  }
  if (m?.k === 'answer' && token(m.ticket)) {
    if (STAFF_TP_ERRORS.includes(m.error)) return { k: 'answer', ticket: m.ticket, error: m.error };
    const dest = validStaffDestination(m.dest);
    if (dest) return { k: 'answer', ticket: m.ticket, dest };
  }
  return null;
}

export function validStaffTeleportOut(m) {
  if (m?.k === 'capture' && token(m.ticket)) return { k: 'capture', ticket: m.ticket };
  if (m?.k !== 'result' || !token(m.nonce)) return null;
  if (STAFF_TP_ERRORS.includes(m.error)) return { k: 'result', nonce: m.nonce, error: m.error };
  if (!token(m.id) || !label(m.name)) return null;
  const who = { k: 'result', nonce: m.nonce, id: m.id, name: m.name, ...(token(m.acct) ? { acct: m.acct } : {}) };
  if (m.via === 'note') {
    const note = validPartyPose(m.note);
    return note ? { ...who, via: 'note', note, ag: Number.isSafeInteger(m.ag) && m.ag >= 0 ? m.ag : 0 } : null;
  }
  const dest = validStaffDestination(m.dest);
  return dest ? { ...who, dest, ...(STAFF_TP_FALLBACKS.includes(m.fb) ? { fb: m.fb } : {}) } : null;
}

/** @param {any} p */
export function notePlace(p) {
  if (!p || !pixel({ x: p.px, y: p.py })) return null;
  const at = { pixel: { x: p.px, y: p.py }, yaw: 0, pitch: 0 };
  if (p.in === 0) {
    if ([p.wx, p.wy, p.wz].every(finite)) return validStaffDestination({ kind: 'exterior', ...at, pos: [p.wx, p.wy, p.wz] });
    return { kind: 'exterior', ...at, pos: null };
  }
  const rk = typeof p.rk === 'string' ? p.rk : '';
  const inst = instanceOf(rk);
  const word = inst ? instanceWord(inst) : null;
  if (p.in === 1) {
    const m = new RegExp(`^dungeon:m([1-9]\\d{0,9})(${DUNGEON_TAG_SRC})?`).exec(rk);
    if (!m || !integer(+m[1])) return null;
    return { kind: 'dungeon', ...at, mapId: +m[1], ...(word ? { ins: word } : {}), whole: !!word || !m[2], pos: null };
  }
  const bk = p.bk;
  const home = privateInteriorOf(rk);
  if (!integer(bk) || !bk || !(/^interior:m[1-9]/.test(rk) || home?.buildingKey === bk)) return null;
  // The record is the building key low byte and the door is its first, as the host's interior restore finds it.
  return { kind: 'interior', ...at, door: { blockIndex: 0, recordIndex: bk & 0xff, doorIndex: 0, buildingKey: bk >>> 0 }, ...(home ? { privateRoom: rk } : {}), ...(word ? { ins: word } : {}), pos: null };
}

/** @param {{ name: string, via?: string, fb?: string }} who */
export function staffTpLine(who) {
  const name = { name: who.name };
  if (who.via === 'note') return t('net.staffTp.viaNote', 'Teleported to {name}\'s reported location. Their client was not notified, though the player can still see you arrive.', name);
  if (who.fb === 'missing') return t('net.staffTp.noteMissing', 'Teleported to {name}\'s exact position. Their reported location was missing, so their client was queried directly (the player can see this).', name);
  if (who.fb) return t('net.staffTp.noteMismatch', 'Teleported to {name}\'s exact position. Their reported location did not match, so their client was queried directly (the player can see this).', name);
  return t('net.staffTp.exact', "Teleported to {name}'s exact position (the player can see this).", name);
}

export function staffDestinationKey(d) {
  // A map pixel is part of an interior's identity; door keys repeat in towns.
  const site = `${d.kind}:${d.pixel.x},${d.pixel.y}`;
  if (d.kind === 'interior') return `${site}:${JSON.stringify(d.sailingCabin ? [d.sailingCabin.uid, d.sailingCabin.hull, d.sailingCabin.origin, d.cabinOwner] : [d.door, staffLayout(d.layout)])}:${d.privateRoom ?? ''}:${d.ins ?? ''}`;
  if (d.kind === 'dungeon') return `${site}:${d.mapId}:${d.locationKey ?? ''}:${d.ins ?? ''}:${d.whole ? 'w' : ''}`;
  if (d.kind === 'gate') return `gate:${d.gate.day}.${d.gate.c ?? 0}`;
  if (d.kind === 'abyss') return `${site}:${d.abyss.PitMapX},${d.abyss.PitMapY}:${d.abyss.TemplateRegionIndex},${d.abyss.TemplateLocationIndex}`;
  return site;
}

export async function followStaffPlayer(name, { ask, prepare, place, allowed = () => true }) {
  let answer = await ask({ name });
  const id = answer.id;
  let cap = false;
  const destOf = (a) => a.dest ?? notePlace(a.note);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!allowed()) throw new Error('Teleport cancelled: your player is no longer ready.');
    const dest = destOf(answer);
    if (!dest) {
      cap = true;
      answer = await ask({ id, cap: 1 });
      if (answer.id !== id) throw new Error('The target player changed.');
      continue;
    }
    await prepare(dest);
    const fresh = await ask(cap ? { id, cap: 1 } : { id });
    if (!allowed()) throw new Error('Teleport cancelled: your player is no longer ready.');
    if (fresh.id !== id) throw new Error('The target player changed.');
    const now = destOf(fresh);
    if (now && staffDestinationKey(dest) === staffDestinationKey(now)) {
      if (now.pos) await place(now);
      return fresh;
    }
    answer = fresh;
  }
  throw new Error('The player kept changing locations. Try /tp again.');
}

export const STAFF_TP_ERROR_TEXT = Object.freeze({
  offline: 'That player is not online.', ambiguous: 'More than one player matches. Use their full name.',
  busy: 'A player is changing locations or the server is busy. Try again.',
  private: 'That private room is not ready. Both players and the server need the latest update.',
  battle: 'That player is in a battle instance. Use its authorized entry.',
  unavailable: 'The target location is unavailable or their client needs updating.',
  denied: 'The server did not authorize this staff teleport.',
});

export function createStaffTeleportClient({ send, capture, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let pending = null, serial = 0;
  function cancel() {
    if (!pending) return;
    const p = pending; pending = null; clearTimer(p.timer);
    p.reject(new Error('Teleport cancelled: the connection changed.'));
  }
  return {
    cancel,
    ask(target) {
      if (pending) return Promise.reject(new Error('A player lookup is already in progress.'));
      const nonce = `tp-${++serial}`;
      return new Promise((resolve, reject) => {
        const timer = setTimer(() => { if (pending?.nonce === nonce) { pending = null; reject(new Error('The player did not answer. They may be offline or need a client update.')); } }, STAFF_TP_TIMEOUT_MS);
        pending = { nonce, resolve, reject, timer };
        if (!send({ k: 'ask', nonce, ...target })) {
          pending = null; clearTimer(timer); reject(new Error('Exact player teleport requires an updated, connected server.'));
        }
      });
    },
    receive(raw) {
      const m = validStaffTeleportOut(raw);
      if (!m) return;
      if (m.k === 'capture') {
        let result;
        try { result = capture(); } catch { result = { error: 'unavailable' }; }
        send({ k: 'answer', ticket: m.ticket, ...result });
      } else if (pending?.nonce === m.nonce) {
        const p = pending; pending = null; clearTimer(p.timer);
        if ('error' in m) p.reject(new Error(STAFF_TP_ERROR_TEXT[m.error])); else p.resolve(m);
      }
    },
  };
}
