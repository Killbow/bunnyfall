// @ts-check
import { digest } from './privateInterior.js';

// Instance room name: <public room>.i<16 hex owner>.<8 hex epoch>; the relay checks the owner against the token.
export const INSTANCE_OWNER_HEX = 16;
export const INSTANCE_EPOCH_HEX = 8;
export const INSTANCE_TAG_SOURCE = '\\.i[0-9a-f]{16}\\.[0-9a-f]{8}';
export const INSTANCE_RELAY_MIN = 208;
export const relaySupportsInstances = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= INSTANCE_RELAY_MIN; };

export const INSTANCE_INTERNAL_KIN = '/internal/instance/kin';
export const INSTANCE_KIN_KEEP_MS = 15_000;
export const INSTANCE_DOOR_WORD = 'private instance';

const PUBLIC_ROOM = /^(?:dungeon:m[1-9]\d{0,9}|interior:m[1-9]\d{0,9}\.[1-9]\d{0,7})$/;
const INSTANCE_ROOM = new RegExp(`^(dungeon:m[1-9]\\d{0,9}|interior:m[1-9]\\d{0,9}\\.[1-9]\\d{0,7})\\.i([0-9a-f]{${INSTANCE_OWNER_HEX}})\\.([0-9a-f]{${INSTANCE_EPOCH_HEX}})$`);
const OWNER_RE = new RegExp(`^[0-9a-f]{${INSTANCE_OWNER_HEX}}$`);
const EPOCH_RE = new RegExp(`^[0-9a-f]{${INSTANCE_EPOCH_HEX}}$`);
const identity = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(v);

export const isInstanceEpoch = (v) => typeof v === 'string' && EPOCH_RE.test(v);

export async function instanceOwnerOf(account) {
  return identity(account) ? digest(`instance:account:${account}`, INSTANCE_OWNER_HEX / 2) : null;
}
export async function holdEpochOf(character) {
  return identity(character) ? digest(`instance:epoch:${character}:hold`, INSTANCE_EPOCH_HEX / 2) : null;
}

export function instanceRoomOf(publicKey, instance) {
  if (typeof publicKey !== 'string' || !PUBLIC_ROOM.test(publicKey)) return null;
  const owner = instance?.owner, epoch = instance?.epoch;
  if (typeof owner !== 'string' || !OWNER_RE.test(owner) || !isInstanceEpoch(epoch)) return null;
  return `${publicKey}.i${owner}.${epoch}`;
}
export function instanceOf(key) {
  const m = typeof key === 'string' ? INSTANCE_ROOM.exec(key) : null;
  return m ? { base: m[1], owner: m[2], epoch: m[3] } : null;
}
export const isInstanceRoom = (key) => instanceOf(key) != null;
export function instanceWord(instance) {
  const owner = instance?.owner, epoch = instance?.epoch;
  return typeof owner === 'string' && OWNER_RE.test(owner) && isInstanceEpoch(epoch) ? `${owner}.${epoch}` : null;
}
export function instanceOfWord(word) {
  const m = typeof word === 'string' ? /^([0-9a-f]{16})\.([0-9a-f]{8})$/.exec(word) : null;
  return m ? { owner: m[1], epoch: m[2] } : null;
}

export async function instanceAdmission(key, subject, { staff = false, kin = null } = {}) {
  const r = instanceOf(key);
  if (!r || !identity(subject)) return null;
  if (staff) return 'staff';
  if (r.owner === await instanceOwnerOf(subject)) return 'owner';
  return typeof kin === 'function' && await kin(subject, r.owner) ? 'party' : null;
}
export const instanceAdmits = async (key, subject, opts = {}) => (await instanceAdmission(key, subject, opts)) != null;

export async function partyHoldsOwner(members, subject, owner) {
  if (!Array.isArray(members) || !members.includes(subject) || typeof owner !== 'string' || !OWNER_RE.test(owner)) return false;
  for (const m of members) {
    if (m === subject || !identity(m)) continue;
    if (await instanceOwnerOf(m) === owner) return true;
  }
  return false;
}
