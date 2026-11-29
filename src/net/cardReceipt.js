// @ts-check
// Cash-out receipt: c1.<base64url({ s, j, r, w, i, e })>.<base64url(64-byte Ed25519 signature)>.
// s account, j stake id, r gold left with, w why (stood, broke, refused, void, joined), i issued, e expires.
// The version is inside the signed bytes, so other verifiers refuse it. An unsigned receipt has an empty
// signature.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE, STAKE_ID_RE, STAKE_GOLD_MAX } from './identityToken.js';
import { HOLDEM_SEATS_MAX } from './cardLaw.js';

export const CARD_RECEIPT_V = 'c1';
export const CARD_RECEIPT_TTL_S = 30 * 24 * 3600;
export const CARD_RECEIPT_MAX = 400;
export const CARD_RECEIPT_WHY = Object.freeze(['stood', 'broke', 'refused', 'void', 'joined']);
export const CARD_CASHOUT_MAX = STAKE_GOLD_MAX * HOLDEM_SEATS_MAX;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function cardReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const f of ['n', 'k', 't', 'o', 'd', 'b', 'x', 'y', 'c', 'q', 'a']) if (c[f] !== undefined) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (typeof c.j !== 'string' || !STAKE_ID_RE.test(c.j)) return false;
  if (!Number.isSafeInteger(c.r) || c.r < 0 || c.r > CARD_CASHOUT_MAX) return false;
  if (!CARD_RECEIPT_WHY.includes(c.w)) return false;
  if ((c.w === 'broke' || c.w === 'joined') && c.r !== 0) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > CARD_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{s: string, j: string, r: number, w: string}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintCardReceipt({ s, j, r, w }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintCardReceipt needs an integer epoch-seconds clock');
  const claims = { s, j, r, w, i: nowS, e: nowS + CARD_RECEIPT_TTL_S };
  if (!cardReceiptValid(claims)) throw new TypeError('mintCardReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${CARD_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${CARD_RECEIPT_V}.${body}`)));
  return `${CARD_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readCardReceipt(r) {
  if (typeof r !== 'string' || r.length > CARD_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== CARD_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return cardReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

// Checks run in order: version, signature, then claims.
/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number, anyAge?: boolean}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyCardReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S, anyAge = false }) {
  if (typeof r !== 'string' || r.length > CARD_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== CARD_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!cardReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (!anyAge && nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
