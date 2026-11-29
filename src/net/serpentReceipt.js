// @ts-check
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';
import { bodyMeasureValid } from './bossBody.js';

// A receipt is l1.<base64url claims>.<base64url Ed25519 signature>, with the version inside the signed bytes.
// The relay, the client, and the account service all import this file.
export const SERPENT_RECEIPT_V = 'l1';
export const SERPENT_RECEIPT_TTL_S = 7 * 24 * 3600;
export const SERPENT_RECEIPT_MAX = 512;
export const SERPENT_EARNED = Object.freeze(['dealt', 'stood']);
const BOSS_RE = /^[a-z]{1,16}$/;
export const SERPENT_RECEIPT_LV_MAX = 999;

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * @param {any} c
 */
export function serpentReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (c.n !== undefined || c.k !== undefined || c.t !== undefined || c.o !== undefined || c.w !== undefined || c.y !== undefined || c.r !== undefined) return false;
  if (!Number.isSafeInteger(c.d) || c.d < 0) return false;
  if (typeof c.b !== 'string' || !BOSS_RE.test(c.b)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!SERPENT_EARNED.includes(c.x)) return false;
  if (!Number.isInteger(c.h) || c.h < -1 || c.h > 4) return false;
  if (!Number.isSafeInteger(c.l) || c.l < 1 || c.l > SERPENT_RECEIPT_LV_MAX) return false;
  if (c.m !== undefined && !bodyMeasureValid(c.m)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > SERPENT_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{d: number, b: string, s: string, c: number, x: string, h: number, l: number, m?: number[]}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintSerpentReceipt({ d, b, s, c, x, h, l, m }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintSerpentReceipt needs an integer epoch-seconds clock');
  const claims = { d, b, s, c, x, h, l, ...(m !== undefined ? { m } : {}), i: nowS, e: nowS + SERPENT_RECEIPT_TTL_S };
  if (!serpentReceiptValid(claims)) throw new TypeError('mintSerpentReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${SERPENT_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${SERPENT_RECEIPT_V}.${body}`)));
  return `${SERPENT_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/**
 * @param {unknown} r
 */
export function readSerpentReceipt(r) {
  if (typeof r !== 'string' || r.length > SERPENT_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== SERPENT_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return serpentReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifySerpentReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > SERPENT_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== SERPENT_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!serpentReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
