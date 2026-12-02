// @ts-check
// Receipt wire shape: n1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `n1.<body>`.
// An empty signature means the relay had no key; the account service declines it until it has one.
// Claims are { n: fall, px, py: the pixel, s: account, w: waves held, b: 1 if the boss fell, exp: epoch seconds }.
import { _b64url, SIG_BYTES, ID_RE } from '../identityToken.js';
import { EF_WAVES } from './engineFallLaw.js';

export const ENGINE_RECEIPT_V = 'n1';
export const ENGINE_RECEIPT_TTL_S = 7 * 24 * 3600;
export const ENGINE_RECEIPT_MAX = 512;
/** An engine receipt's claims, and no other field. */
export const ENGINE_RECEIPT_FIELDS = Object.freeze(['n', 'px', 'py', 's', 'w', 'b', 'exp']);

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function engineReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const f of Object.keys(c)) if (!ENGINE_RECEIPT_FIELDS.includes(f)) return false;
  if (!Number.isSafeInteger(c.n) || c.n < 0) return false;
  if (!Number.isSafeInteger(c.px) || c.px < 0 || c.px > 999 || !Number.isSafeInteger(c.py) || c.py < 0 || c.py > 499) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.w) || c.w < 0 || c.w > EF_WAVES) return false;
  if (c.b !== 0 && c.b !== 1) return false;
  if (c.w === 0 && c.b === 0) return false;
  return Number.isSafeInteger(c.exp);
}

/**
 * @param {{n: number, px: number, py: number, s: string, w: number, b: number, exp: number}} claims
 * @param {CryptoKey|null} privateKey
 * @param {{subtle?: SubtleCrypto, nowS?: number}} [env]
 * @returns {Promise<string>}
 */
export async function mintEngineReceipt(claims, privateKey, { subtle = globalThis.crypto.subtle, nowS = Math.floor(Date.now() / 1000) } = {}) {
  if (!engineReceiptValid(claims)) throw new TypeError('mintEngineReceipt refused a claim set it could not verify');
  if (claims.exp <= nowS || claims.exp - nowS > ENGINE_RECEIPT_TTL_S) throw new TypeError('mintEngineReceipt refused an expiry outside its window');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  const text = privateKey
    ? `${ENGINE_RECEIPT_V}.${body}.${_b64url.encode(new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${ENGINE_RECEIPT_V}.${body}`))))}`
    : `${ENGINE_RECEIPT_V}.${body}.`;
  if (text.length > ENGINE_RECEIPT_MAX) throw new TypeError('mintEngineReceipt refused a receipt over its cap');
  return text;
}

/** @param {unknown} r */
export function readEngineReceipt(r) {
  if (typeof r !== 'string' || r.length > ENGINE_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== ENGINE_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return engineReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyEngineReceipt(r, publicKey, { subtle, nowS }) {
  if (typeof r !== 'string' || r.length > ENGINE_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== ENGINE_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!engineReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.exp) return { ok: false, why: 'expired' };
  if (claims.exp - nowS > ENGINE_RECEIPT_TTL_S + 30) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
