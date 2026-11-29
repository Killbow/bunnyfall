// @ts-check
import { _b64url, ID_RE } from './identityToken.js';
import { isSocialRoom, LEASE_WIRE_MAX } from './wire.js';

export const LEASE_MS = 120_000;
export const LEASE_LIFE_S = 300;
export const LEASE_FRAME_MIN_MS = 5_000;
// A lease is timed from its arrival on the game's own clock, because a player clock differs from the relay's.
export const LEASE_HELD_MS = (LEASE_LIFE_S - 15) * 1000;
export const LEASE_HAND_MIN_MS = LEASE_FRAME_MIN_MS + 1000;
export const LEASE_INFO = 'dfo-room-lease:v1';
export const LEASE_OLD_REASON = 'old lease';
// The first relay version that knows the lease frame; an older relay closes a socket on an unknown frame type.
export const LEASE_RELAY_MIN = 242;
export const relaySupportsLease = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= LEASE_RELAY_MIN;
export const leaseRoom = (key) => typeof key === 'string' && !isSocialRoom(key);

const enc = new TextEncoder();
const dec = new TextDecoder();
const until = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

/**
 * @param {unknown} secret
 * @param {{subtle: SubtleCrypto}} env
 */
export async function leaseKeyOf(secret, { subtle }) {
  if (typeof secret !== 'string' || !secret) return null;
  try {
    const base = await subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
    return await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(LEASE_INFO) }, base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign', 'verify']);
  } catch { return null; }
}

/**
 * @param {{ s: string, mu?: number, fz?: number, at: number, p?: number }} what
 * @param {CryptoKey} key
 * @param {{subtle: SubtleCrypto}} env
 */
export async function mintLease({ s, mu = 0, fz = 0, at, p = 0 }, key, { subtle }) {
  if (typeof s !== 'string' || !ID_RE.test(s) || until(mu) == null || until(fz) == null || !(until(at) > 0) || (p !== 0 && p !== 1)) return null;
  const body = _b64url.encode(enc.encode(JSON.stringify({ s, m: mu, f: fz, a: at, u: at + LEASE_LIFE_S, ...(p ? { p } : {}) })));
  const mac = new Uint8Array(await subtle.sign('HMAC', key, enc.encode(body)));
  const l = `${body}.${_b64url.encode(mac)}`;
  return l.length <= LEASE_WIRE_MAX ? l : null;
}

/**
 * @param {unknown} l
 * @param {CryptoKey} key
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 */
export async function readLease(l, key, { subtle, nowS }) {
  if (typeof l !== 'string' || l.length > LEASE_WIRE_MAX) return null;
  const dot = l.indexOf('.');
  if (dot < 1 || dot !== l.lastIndexOf('.')) return null;
  const body = l.slice(0, dot), mac = _b64url.decode(l.slice(dot + 1));
  if (!mac) return null;
  let ok = false;
  try { ok = await subtle.verify('HMAC', key, mac, enc.encode(body)); } catch { return null; }
  if (!ok) return null;
  let c;
  try { c = JSON.parse(dec.decode(_b64url.decode(body) ?? new Uint8Array(0))); } catch { return null; }
  if (!c || typeof c.s !== 'string' || !ID_RE.test(c.s) || until(c.m) == null || until(c.f) == null || !(until(c.a) > 0) || c.u !== c.a + LEASE_LIFE_S || (c.p !== undefined && c.p !== 1)) return null;
  if (c.u <= nowS || c.a > nowS + 30) return null;
  return { s: c.s, mu: c.m, fz: c.f, at: c.a, u: c.u, ...(c.p ? { p: 1 } : {}) };
}
