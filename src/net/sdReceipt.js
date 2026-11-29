// @ts-check
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';
import { bodyMeasureValid } from './bossBody.js';

// A receipt is h1.<base64url claims>.<base64url Ed25519 signature>, with the version inside the signed bytes.
// An unsigned receipt ends with a bare dot. The relay, the client, and the account service all import this file.
export const SD_RECEIPT_V = 'h1';
export const SD_RECEIPT_TTL_S = 7 * 24 * 3600;
export const SD_RECEIPT_MAX = 512;
export const SD_EARNED = Object.freeze(['dealt', 'stood']);
export const SD_RECEIPT_BOSS = 'remnant';
// Equal to SD_SLOT_MAX in wire.js.
export const SD_RECEIPT_SLOT_MAX = 999_999_999;
export const SD_RECEIPT_LV_MAX = 999;

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * @param {any} c
 */
export function sdReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (c.n !== undefined || c.k !== undefined || c.t !== undefined || c.o !== undefined || c.w !== undefined || c.y !== undefined || c.r !== undefined || c.h !== undefined) return false;
  if (!Number.isSafeInteger(c.d) || c.d < 1 || c.d > SD_RECEIPT_SLOT_MAX) return false;
  if (c.b !== SD_RECEIPT_BOSS) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!SD_EARNED.includes(c.x)) return false;
  if (!Number.isSafeInteger(c.l) || c.l < 1 || c.l > SD_RECEIPT_LV_MAX) return false;
  if (c.m !== undefined && !bodyMeasureValid(c.m)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > SD_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{d: number, s: string, c: number, x: string, l: number, m?: number[]}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintSdReceipt({ d, s, c, x, l, m }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintSdReceipt needs an integer epoch-seconds clock');
  const claims = { d, b: SD_RECEIPT_BOSS, s, c, x, l, ...(m !== undefined ? { m } : {}), i: nowS, e: nowS + SD_RECEIPT_TTL_S };
  if (!sdReceiptValid(claims)) throw new TypeError('mintSdReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${SD_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${SD_RECEIPT_V}.${body}`)));
  return `${SD_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/**
 * @param {unknown} r
 */
export function readSdReceipt(r) {
  if (typeof r !== 'string' || r.length > SD_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== SD_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return sdReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifySdReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > SD_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== SD_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!sdReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
