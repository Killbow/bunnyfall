// @ts-check
// Receipt wire shape: s1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `s1.<body>`.
// An empty signature part means the relay had no key; the account service declines it.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';

export const SIEGE_RECEIPT_V = 's1';
export const SIEGE_RECEIPT_TTL_S = 7 * 24 * 3600;
export const SIEGE_RECEIPT_MAX = 400;
export const SIEGE_RESULTS = Object.freeze(['attack', 'defend', 'tie', 'forfeit', 'absent']);

const enc = new TextEncoder();
const dec = new TextDecoder();
// A siege receipt refuses the claim fields of the other receipt shapes.
const FOREIGN = ['n', 'k', 't', 'o', 'd', 'b', 'w', 'x', 'y', 'c', 'l'];

/** @param {any} c */
export function siegeReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (FOREIGN.some((f) => c[f] !== undefined)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.sk) || c.sk < 0 || c.sk > 0xffffffff || !Number.isSafeInteger(c.sw) || c.sw < 0) return false;
  if (c.sd !== 'attack' && c.sd !== 'defend') return false;
  if (!SIEGE_RESULTS.includes(c.r)) return false;
  if ((c.a !== 0 && c.a !== 1) || (c.h !== 0 && c.h !== 1)) return false;
  if (c.th !== undefined && c.th !== 0 && c.th !== 1) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > SIEGE_RECEIPT_TTL_S) return false;
  return true;
}
// A receipt minted before th existed reads as th 0.
const withThrone = (c) => ({ ...c, th: c.th === 1 ? 1 : 0 });

/**
 * @param {{s: string, sk: number, sw: number, sd: string, r: string, a: number, h: number, th?: number}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintSiegeReceipt({ s, sk, sw, sd, r, a, h, th = 0 }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintSiegeReceipt needs an integer epoch-seconds clock');
  const claims = { s, sk, sw, sd, r, a, h, th, i: nowS, e: nowS + SIEGE_RECEIPT_TTL_S };
  if (!siegeReceiptValid(claims)) throw new TypeError('mintSiegeReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${SIEGE_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${SIEGE_RECEIPT_V}.${body}`)));
  return `${SIEGE_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readSiegeReceipt(r) {
  if (typeof r !== 'string' || r.length > SIEGE_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== SIEGE_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return siegeReceiptValid(c) ? { ...withThrone(c), signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifySiegeReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > SIEGE_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== SIEGE_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!siegeReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims: withThrone(claims) };
}

// Bout receipt: t1.<base64url claims JSON>.<base64url Ed25519 signature>, signed the same way.

export const ROYAL_RECEIPT_V = 't1';
const ROYAL_FOREIGN = ['sd', 'r', 'a', 'h', 'th', 'k', 't', 'o', 'd', 'b', 'w', 'x', 'y', 'c'];

export function royalReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (ROYAL_FOREIGN.some((f) => c[f] !== undefined)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s) || typeof c.l !== 'string' || !ID_RE.test(c.l) || c.s === c.l) return false;
  if (!Number.isSafeInteger(c.sk) || c.sk < 0 || c.sk > 0xffffffff || !Number.isSafeInteger(c.sw) || c.sw < 0) return false;
  if (!Number.isSafeInteger(c.n) || c.n < 1 || c.n > 1e9) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > SIEGE_RECEIPT_TTL_S) return false;
  return true;
}
export async function mintRoyalReceipt({ s, l, sk, sw, n }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintRoyalReceipt needs an integer epoch-seconds clock');
  const claims = { s, l, sk, sw, n, i: nowS, e: nowS + SIEGE_RECEIPT_TTL_S };
  if (!royalReceiptValid(claims)) throw new TypeError('mintRoyalReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${ROYAL_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${ROYAL_RECEIPT_V}.${body}`)));
  return `${ROYAL_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}
export function readRoyalReceipt(r) {
  if (typeof r !== 'string' || r.length > SIEGE_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== ROYAL_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return royalReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}
export async function verifyRoyalReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > SIEGE_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== ROYAL_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!royalReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
