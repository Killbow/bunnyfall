// @ts-check
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from '../identityToken.js';

// Format: e1.<base64url(claims JSON)>.<base64url(Ed25519 signature)>, signed over the text before the second dot.
// The mint, the client reader, and the account service verifier all use this file; the kind rides q, never k.
export const EG_RECEIPT_V = 'e1';
export const EG_RECEIPT_TTL_S = 7 * 24 * 3600;
// Equals EG_RECEIPT_WIRE_MAX in net/wire.js; the mint trims EG_RECEIPT_TRIMS lists, oldest first, to fit.
export const EG_RECEIPT_MAX = 640;
export const EG_RECEIPT_KINDS = Object.freeze(['w', 'x', 'v']);
export const EG_END_WHYS = Object.freeze(['fall', 'home', 'tear', 'wipe', 'last', 'empty', 'void', 'gone', 'rehearsal', 'forsake', 'seal']);
export const EG_RECEIPT_TRIMS = Object.freeze(['vs', 'rl']);
export const EG_RECEIPT_LIST_MAX = 32;
export const EG_RECEIPT_RELS_MAX = 64;
export const EG_ANNALS_BITS_MAX = 2 ** 30 - 1;
export const EG_SHARE_WHOLE = 1000;
export const EG_MEASURES = 6;
export const EG_MEASURE_MAX = 999_999;
export const EG_CO_TAG_HEX = 12;
const CO_TAG_RE = new RegExp(`^[0-9a-f]{${EG_CO_TAG_HEX}}$`);
const FNV64_OFFSET = 0xcbf29ce484222325n, FNV64_PRIME = 0x100000001b3n, U64 = (1n << 64n) - 1n;
/**
 * @param {string[]} subs
 * @returns {[number, string]}
 */
export function egCompanyTag(subs) {
  let h = FNV64_OFFSET;
  for (const b of enc.encode([...subs].map(String).sort().join(','))) h = ((h ^ BigInt(b)) * FNV64_PRIME) & U64;
  return [subs.length, h.toString(16).padStart(16, '0').slice(0, EG_CO_TAG_HEX)];
}
// The company tag is an FNV-1a hash of the sorted accounts, so every member of one breach says the same tag.
export const egCompanyValid = (/** @type {any} */ co) => Array.isArray(co) && co.length === 2 && int(co[0], 1, 8) && typeof co[1] === 'string' && CO_TAG_RE.test(co[1]);
export const egMeasuresValid = (/** @type {any} */ m) => Array.isArray(m) && m.length === EG_MEASURES && m.every((n) => int(n, 0, EG_MEASURE_MAX));
const enc = new TextEncoder();
const dec = new TextDecoder();
const BREACH_RE = /^[0-9a-f]{16}$/;
const ZID_RE = /^[a-z0-9]{16,32}$/;
const int = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const SIG64_LEN = Math.ceil((SIG_BYTES * 4) / 3);
const signedLen = (n) => EG_RECEIPT_V.length + 1 + n + 1 + SIG64_LEN;

/** @param {any} c */
export function egReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (c.n0 !== undefined || c.k !== undefined || c.o !== undefined || c.d !== undefined || c.x !== undefined || c.r !== undefined || c.y !== undefined) return false;
  if (!EG_RECEIPT_KINDS.includes(c.q)) return false;
  if (typeof c.b !== 'string' || !BREACH_RE.test(c.b)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (typeof c.z !== 'string' || !ZID_RE.test(c.z)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e) || c.e <= c.i || c.e - c.i > EG_RECEIPT_TTL_S) return false;
  if (c.q === 'v') return Object.keys(c).every((f) => ['q', 'b', 's', 'z', 'i', 'e'].includes(f));
  if (!int(c.c, 0, 0xffffffff) || !int(c.h, 0, 99_999) || !int(c.t, 0, 7 * 24 * 3600) || !int(c.n, 0, 8) || !int(c.ew, 0, 999) || !int(c.l, 1, 999)) return false;
  if (c.rh !== undefined && c.rh !== 1) return false;
  if (c.lk !== undefined && (typeof c.lk !== 'string' || !/^[a-z]{1,16}$/.test(c.lk))) return false;
  if (c.ft !== undefined && !int(c.ft, 0, 7)) return false;
  if (c.an !== undefined && (c.q !== 'x' || !int(c.an, 0, EG_ANNALS_BITS_MAX))) return false;
  if (c.co !== undefined && !egCompanyValid(c.co)) return false;
  if (c.td !== undefined && (c.q !== 'x' || !int(c.td, 0, 7 * 24 * 3600))) return false;
  if (c.sh !== undefined && (c.q !== 'w' || !int(c.sh, 0, EG_SHARE_WHOLE))) return false;
  if (c.m !== undefined && (c.q !== 'w' || !egMeasuresValid(c.m))) return false;
  if (c.nr !== undefined && (c.q !== 'x' || c.nr !== 1)) return false;
  if (c.fl !== undefined && !int(c.fl, 0, 2)) return false;
  if (c.lb !== undefined && (c.q !== 'w' || c.lb !== 1)) return false;
  if (c.vs !== undefined && (c.q !== 'w' || !Array.isArray(c.vs) || c.vs.length > EG_RECEIPT_LIST_MAX || !c.vs.every((p) => Array.isArray(p) && p.length === 2 && int(p[0], 0, 99) && int(p[1], 1, 3)))) return false;
  if (c.rl !== undefined && (c.q !== 'x' || !Array.isArray(c.rl) || c.rl.length > EG_RECEIPT_RELS_MAX || !c.rl.every((w) => int(w, 1, 19_999)))) return false;
  if (c.wg !== undefined && (!Array.isArray(c.wg) || c.wg.length > 3 || !c.wg.every((d) => int(d, 0, 31)))) return false;
  if ((c.lk !== undefined || c.ft !== undefined) && c.q !== 'w') return false;
  if (c.q === 'w') return int(c.w, 1, 19_999) && c.why === undefined;
  return EG_END_WHYS.includes(c.why) && c.w === undefined;
}

/**
 * @param {Record<string, any>} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintEgReceipt(what, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintEgReceipt needs an integer epoch-seconds clock');
  const claims = { ...what, i: nowS, e: nowS + EG_RECEIPT_TTL_S };
  if (!egReceiptValid(claims)) throw new TypeError('mintEgReceipt refused a claim set it could not verify');
  let body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  for (const k of EG_RECEIPT_TRIMS) {
    while (signedLen(body.length) > EG_RECEIPT_MAX && Array.isArray(claims[k]) && claims[k].length) {
      claims[k] = claims[k].slice(1);
      body = _b64url.encode(enc.encode(JSON.stringify(claims)));
    }
  }
  if (signedLen(body.length) > EG_RECEIPT_MAX) throw new TypeError('mintEgReceipt could not keep a receipt inside its bound');
  if (!privateKey) return `${EG_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${EG_RECEIPT_V}.${body}`)));
  return `${EG_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** @param {unknown} r */
export function readEgReceipt(r) {
  if (typeof r !== 'string' || r.length > EG_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== EG_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return egReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyEgReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > EG_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== EG_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!egReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
