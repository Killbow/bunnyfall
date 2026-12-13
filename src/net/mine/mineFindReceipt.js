// @ts-check
// BUNNYFALL (2026-12-12, mine situations): A FIND'S RECEIPT - one per account the relay pays when it takes a share of a
// situation (src/net/mine/mineSituations.js: the Society drill's run, a geode, the survey), signed as Vaskarra's is
// (mineWidowReceipt.js) and paid once by the account service (server-account/src/mineFind.js). Wire format:
// f1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over "f1.<body>". Claims: v 'f1', m the mine, z its
// reset, u the account, k the find's kind (MINE_FIND_KINDS index), d the depth tier it pays at, i and e the issue and
// expiry seconds. The receipt names no ore: the service decides it by the claiming character's rank.
import { _b64url, ID_RE, SIG_BYTES, SKEW_S } from '../identityToken.js';
import { MINE_FIND_KINDS } from './mineSituations.js';

export const FIND_RECEIPT_V = 'f1';
export const FIND_RECEIPT_TTL_S = 24 * 3600;
export const FIND_RECEIPT_MAX = 400;

const enc = new TextEncoder();
const dec = new TextDecoder();
const int = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const KEYS = Object.freeze(['v', 'm', 'z', 'u', 'k', 'd', 'i', 'e']);

/** Whether `c` is a whole claim set and nothing more. */
export function findReceiptValid(/** @type {any} */ c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (Object.keys(c).length !== KEYS.length || !KEYS.every((k) => Object.hasOwn(c, k))) return false;
  if (c.v !== FIND_RECEIPT_V || !int(c.m, 1, 999999) || !int(c.z, 0, 99999) || !int(c.k, 0, MINE_FIND_KINDS.length - 1) || !int(c.d, 0, 5)) return false;
  if (typeof c.u !== 'string' || !ID_RE.test(c.u)) return false;
  return Number.isSafeInteger(c.i) && Number.isSafeInteger(c.e) && c.e > c.i && c.e - c.i <= FIND_RECEIPT_TTL_S;
}

/** One find pays one account once a reset. */
export const findReceiptId = (/** @type {any} */ c) => `${c.m}:${c.z}:${c.u}:${c.k}`;

/**
 * @param {{ m: number, z: number, u: string, k: number, d: number }} k the find, for account `u`
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto, nowS: number }} env
 */
export async function mintFindReceipt(k, privateKey, { subtle, nowS }) {
  const claims = { v: FIND_RECEIPT_V, m: k.m, z: k.z, u: k.u, k: k.k, d: k.d, i: nowS, e: nowS + FIND_RECEIPT_TTL_S };
  if (!findReceiptValid(claims)) throw new TypeError('mintFindReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${FIND_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${FIND_RECEIPT_V}.${body}`)));
  return `${FIND_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** The claims of a receipt, unverified (for a page to show), or null. */
export function readFindReceipt(/** @type {unknown} */ r) {
  if (typeof r !== 'string' || r.length > FIND_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== FIND_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return findReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{ subtle: SubtleCrypto, nowS: number, skewS?: number }} env
 * @returns {Promise<{ ok: true, claims: any } | { ok: false, why: string }>}
 */
export async function verifyFindReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > FIND_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== FIND_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!findReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
