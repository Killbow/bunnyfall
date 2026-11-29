// @ts-check
// Receipt wire shape: k1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `k1.<body>`.
// An empty signature part means the relay had no key; the account service declines it.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from './identityToken.js';

export const WATCH_RECEIPT_V = 'k1';
export const WATCH_RECEIPT_TTL_S = 2 * 24 * 3600;
export const WATCH_RECEIPT_MAX = 400;
export const WATCH_TICK_MS = 120_000;
export const WATCH_MOVED_MS = 300_000;
/**
 * @param {{ at: number, moved: number }} w
 * @param {number} now
 */
export const watchDue = (w, now) => now - w.moved <= WATCH_MOVED_MS && now - w.at >= WATCH_TICK_MS;
// A Motherlode site must be a pixel a Watch can vouch for (motherlodeSites), or nobody can strike it.
export const watchPixelOk = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y) && x >= 0 && x < 1000 && y >= 0 && y < 500;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function watchReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (c.n !== undefined || c.k !== undefined || c.t !== undefined || c.o !== undefined || c.d !== undefined || c.b !== undefined || c.w !== undefined) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!watchPixelOk(c.x, c.y)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > WATCH_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * @param {{s: string, x: number, y: number, c: number}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintWatchReceipt({ s, x, y, c }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintWatchReceipt needs an integer epoch-seconds clock');
  const claims = { s, x, y, c, i: nowS, e: nowS + WATCH_RECEIPT_TTL_S };
  if (!watchReceiptValid(claims)) throw new TypeError('mintWatchReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${WATCH_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${WATCH_RECEIPT_V}.${body}`)));
  return `${WATCH_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readWatchReceipt(r) {
  if (typeof r !== 'string' || r.length > WATCH_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== WATCH_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return watchReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyWatchReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > WATCH_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== WATCH_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!watchReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
