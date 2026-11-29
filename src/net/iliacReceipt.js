// @ts-check
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';

export const ILIAC_HOW = Object.freeze(['holdings', 'power', 'draw', 'left']);
export const ILIAC_GAME_ID_RE = /^[0-9a-f]{16}$/;

// Receipt: i1.<base64url claims j, f, r, h, i, e>.<base64url Ed25519 signature>; unsigned has an empty signature.
export const ILIAC_RECEIPT_V = 'i1';
export const ILIAC_RECEIPT_TTL_S = 7 * 24 * 3600;
export const ILIAC_RECEIPT_MAX = 640;
// Fields that other signed shapes carry; none is admitted on a game receipt.
const FOREIGN = Object.freeze(['a', 's', 'q', 'u', 'z', 'w', 'n', 'k', 't', 'g', 'o', 'd', 'b', 'c', 'x', 'y', 'l']);

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function iliacReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of FOREIGN) if (c[k] !== undefined) return false;
  if (typeof c.j !== 'string' || !ILIAC_GAME_ID_RE.test(c.j)) return false;
  if (typeof c.h !== 'string' || !ILIAC_HOW.includes(c.h)) return false;
  if (!Array.isArray(c.f) || c.f.length !== 2 || !c.f.every((s) => typeof s === 'string' && ID_RE.test(s)) || c.f[0] === c.f[1]) return false;
  if (c.r !== 0 && c.r !== 1 && c.r !== 2) return false;
  if ((c.r === 2) !== (c.h === 'draw')) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > ILIAC_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{j: string, f: string[], r: number, h: string}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintIliacReceipt({ j, f, r, h }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintIliacReceipt needs an integer epoch-seconds clock');
  const claims = { j, f: [f?.[0], f?.[1]], r, h, i: nowS, e: nowS + ILIAC_RECEIPT_TTL_S };
  if (!iliacReceiptValid(claims)) throw new TypeError('mintIliacReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${ILIAC_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${ILIAC_RECEIPT_V}.${body}`)));
  return `${ILIAC_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readIliacReceipt(r) {
  if (typeof r !== 'string' || r.length > ILIAC_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== ILIAC_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return iliacReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyIliacReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > ILIAC_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== ILIAC_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!iliacReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
