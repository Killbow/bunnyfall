// @ts-check
// Bout receipt: a1.<base64url(claims)>.<base64url(Ed25519 signature)>, empty when unsigned.
// Ladder claims: { a: 'l', j, s, q, u, r, h, z?, i, e }.
// Players' claims: { a: 'p', j, f: [subA, subB], r, h, i, e }.
// The version is inside the signed bytes, so other verifiers refuse this receipt by version.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';
import { ARENA_BOUT_ID_RE, ARENA_TIERS, ARENA_TIER_BOUTS, ARENA_HOW, ARENA_TICKET_RE } from './arenaLaw.js';

export const ARENA_RECEIPT_V = 'a1';
export const ARENA_RECEIPT_TTL_S = 7 * 24 * 3600;
export const ARENA_RECEIPT_MAX = 640;
const FOREIGN = Object.freeze(['n', 'k', 't', 'g', 'o', 'd', 'b', 'c', 'x', 'w', 'y', 'l']);

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function arenaReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of FOREIGN) if (c[k] !== undefined) return false;
  if (typeof c.j !== 'string' || !ARENA_BOUT_ID_RE.test(c.j)) return false;
  if (typeof c.h !== 'string' || !ARENA_HOW.includes(c.h)) return false;
  if (c.a === 'l') {
    if (c.f !== undefined) return false;
    if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
    if (!Number.isInteger(c.q) || c.q < 0 || c.q >= ARENA_TIERS) return false;
    if (!Number.isInteger(c.u) || c.u < 0 || c.u > ARENA_TIER_BOUTS) return false;
    if (c.r !== 0 && c.r !== 1) return false;
    if (c.z !== undefined && (typeof c.z !== 'string' || !ARENA_TICKET_RE.test(c.z))) return false;
  } else if (c.a === 'p') {
    if (c.s !== undefined || c.q !== undefined || c.u !== undefined || c.z !== undefined) return false;
    if (!Array.isArray(c.f) || c.f.length !== 2 || !c.f.every((s) => typeof s === 'string' && ID_RE.test(s)) || c.f[0] === c.f[1]) return false;
    if (c.r !== 0 && c.r !== 1 && c.r !== 2) return false;
  } else return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > ARENA_RECEIPT_TTL_S) return false;
  return true;
}

// Keys are written in a fixed order so one receipt has one byte string.
function claimsOf(what, nowS) {
  const head = what.a === 'l'
    ? { a: 'l', j: what.j, s: what.s, q: what.q, u: what.u, r: what.r, h: what.h, ...(what.z !== undefined ? { z: what.z } : {}) }
    : { a: 'p', j: what.j, f: [what.f?.[0], what.f?.[1]], r: what.r, h: what.h };
  return { ...head, i: nowS, e: nowS + ARENA_RECEIPT_TTL_S };
}

/**
 * @param {any} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintArenaReceipt(what, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintArenaReceipt needs an integer epoch-seconds clock');
  const claims = claimsOf(what ?? {}, nowS);
  if (!arenaReceiptValid(claims)) throw new TypeError('mintArenaReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${ARENA_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${ARENA_RECEIPT_V}.${body}`)));
  return `${ARENA_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readArenaReceipt(r) {
  if (typeof r !== 'string' || r.length > ARENA_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== ARENA_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return arenaReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

// Checks run in order: version, signature, then claims.
/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyArenaReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > ARENA_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== ARENA_RECEIPT_V) return { ok: false, why: 'version' };
  if (!sig64) return { ok: false, why: 'unsigned' };
  const sig = _b64url.decode(sig64);
  if (!sig || sig.length !== SIG_BYTES) return { ok: false, why: 'sig-shape' };
  const raw = _b64url.decode(body);
  if (!raw) return { ok: false, why: 'body-shape' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(`${v}.${body}`)); } catch { return { ok: false, why: 'verify-threw' }; }
  if (!good) return { ok: false, why: 'signature' };
  let claims;
  try { claims = JSON.parse(dec.decode(raw)); } catch { return { ok: false, why: 'json' }; }
  if (!arenaReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
