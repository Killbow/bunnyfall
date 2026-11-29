// @ts-check
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';
import { bodyMeasureValid } from './bossBody.js';

// Wire form: r1.<base64url claims>.<base64url Ed25519 signature>, signed over "r1.<body>".
// An unsigned receipt has an empty signature, and verifyReceipt never honors it.
export const RECEIPT_V = 'r1';
export const RECEIPT_TTL_S = 7 * 24 * 3600;
export const RECEIPT_EARNED = Object.freeze(['dealt', 'stood', 'rite']);
export const RECEIPT_MAX = 512;
const BOSS_ID_RE = /^[a-z]{1,16}$/;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function receiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (c.n !== undefined || c.k !== undefined || c.o !== undefined) return false;
  if (!Number.isSafeInteger(c.d) || c.d < 0) return false;
  if (typeof c.b !== 'string' || !BOSS_ID_RE.test(c.b)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!RECEIPT_EARNED.includes(c.x)) return false;
  if (c.l !== undefined && !(Number.isSafeInteger(c.l) && c.l >= 1 && c.l <= RECEIPT_LV_MAX)) return false;
  if (c.r !== undefined && (c.r !== 1 || c.x === 'rite')) return false;
  if (c.m !== undefined && !bodyMeasureValid(c.m)) return false;
  if (c.p !== undefined && !(Number.isInteger(c.p) && c.p >= 1 && c.p <= RECEIPT_PORTENTS_MAX && c.x !== 'rite')) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > RECEIPT_TTL_S) return false;
  return true;
}

export const RECEIPT_LV_MAX = 999;
export const RECEIPT_PORTENTS_MAX = 7;
/**
 * @param {{d: number, b: string, s: string, c: number, x: string, l?: number, r?: number, m?: number[], p?: number}} what
 * @param {number} nowS
 */
const claimsOf = ({ d, b, s, c, x, l, r, m, p }, nowS) => ({ d, b, s, c, x, ...(l !== undefined ? { l } : {}), ...(r === 1 ? { r } : {}), ...(m !== undefined ? { m } : {}), ...(p > 0 ? { p } : {}), i: nowS, e: nowS + RECEIPT_TTL_S });

/**
 * @param {{d: number, b: string, s: string, c: number, x: string, l?: number, r?: number, m?: number[], p?: number}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintReceipt(what, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintReceipt needs an integer epoch-seconds clock');
  const claims = claimsOf(what, nowS);
  if (!receiptValid(claims)) throw new TypeError('mintReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${RECEIPT_V}.${body}`)));
  return `${RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

function partsOf(r) {
  if (typeof r !== 'string' || r.length > RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== RECEIPT_V) return null;
  return parts;
}

/** @param {unknown} r */
export function readReceipt(r) {
  const parts = partsOf(r);
  if (!parts) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return receiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!receiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}

/**
 * @param {unknown} b64
 * @param {{subtle: SubtleCrypto}} env
 */
export async function importReceiptKey(b64, { subtle }) {
  if (typeof b64 !== 'string' || !b64) return null;
  const bytes = _b64url.decode(b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
  if (!bytes) return null;
  try { return await subtle.importKey('pkcs8', bytes, { name: 'Ed25519' }, false, ['sign']); } catch { return null; }
}
