// @ts-check
// Receipt wire shape: j1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `j1.<body>`.
// An empty signature means the relay had no key; the client still rolls spoils and the service declines it.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from '../identityToken.js';
import { starOk, STAR_LEVEL_MAX } from './starfallLaw.js';

export const STAR_RECEIPT_V = 'j1';
export const STAR_RECEIPT_TTL_S = 7 * 24 * 3600;
export const STAR_RECEIPT_MAX = 400;
/** A star receipt's claims, and no other field. */
export const STAR_RECEIPT_FIELDS = Object.freeze(['sf', 's', 'c', 'l', 'i', 'e']);

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function starReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const f of Object.keys(c)) if (!STAR_RECEIPT_FIELDS.includes(f)) return false;
  if (!Array.isArray(c.sf) || c.sf.length !== 2 || !starOk(c.sf[0], c.sf[1])) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!Number.isSafeInteger(c.l) || c.l < 1 || c.l > STAR_LEVEL_MAX) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > STAR_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{n: number, k: number, s: string, c: number, l: number}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintStarReceipt({ n, k, s, c, l }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStarReceipt needs an integer epoch-seconds clock');
  const claims = { sf: [n, k], s, c, l, i: nowS, e: nowS + STAR_RECEIPT_TTL_S };
  if (!starReceiptValid(claims)) throw new TypeError('mintStarReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${STAR_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${STAR_RECEIPT_V}.${body}`)));
  return `${STAR_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readStarReceipt(r) {
  if (typeof r !== 'string' || r.length > STAR_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== STAR_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return starReceiptValid(c) ? { ...c, night: c.sf[0], star: c.sf[1], signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyStarReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > STAR_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== STAR_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!starReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
