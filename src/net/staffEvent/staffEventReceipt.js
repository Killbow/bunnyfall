// @ts-check
// Receipt wire shape: e1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `e1.<body>`.
// An empty signature part means the relay had no key; readStaffReceipt reads it and a verifier refuses it.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from '../identityToken.js';
import { STAFF_EVENT_ID_RE, STAFF_EVENT_BOARD_MAX, STAFF_RECEIPT_WIRE_MAX, STAFF_EVENT_WORD_KILLS_MAX, STAFF_EVENT_GOLD_MAX } from './staffEventLaw.js';

export const STAFF_RECEIPT_V = 'e1';
export const STAFF_RECEIPT_TTL_S = 7 * 24 * 3600;
export const STAFF_RECEIPT_MAX = STAFF_RECEIPT_WIRE_MAX;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function staffReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of ['n', 'k', 't', 'o', 'd', 'b', 'w', 'y']) if (c[k] !== undefined) return false;
  if (typeof c.v !== 'string' || !STAFF_EVENT_ID_RE.test(c.v)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!Number.isInteger(c.r) || c.r < 0 || c.r > STAFF_EVENT_BOARD_MAX) return false;
  if (c.h !== undefined && (!Number.isSafeInteger(c.h) || c.h < 0 || c.h > STAFF_EVENT_WORD_KILLS_MAX)) return false;
  if (c.g !== undefined && (!Number.isSafeInteger(c.g) || c.g < 0 || c.g > STAFF_EVENT_GOLD_MAX)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > STAFF_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{v: string, s: string, c: number, r: number, h?: number, g?: number}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintStaffReceipt({ v, s, c, r, h = 0, g = 0 }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStaffReceipt needs an integer epoch-seconds clock');
  const claims = { v, s, c, r, h, g, i: nowS, e: nowS + STAFF_RECEIPT_TTL_S };
  if (!staffReceiptValid(claims)) throw new TypeError('mintStaffReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${STAFF_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${STAFF_RECEIPT_V}.${body}`)));
  return `${STAFF_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readStaffReceipt(r) {
  if (typeof r !== 'string' || r.length > STAFF_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== STAFF_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return staffReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyStaffReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > STAFF_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== STAFF_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!staffReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
