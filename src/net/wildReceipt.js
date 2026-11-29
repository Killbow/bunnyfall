// @ts-check
// Signed receipts: relay or room mints, clients read, the account service verifies (f1 fall, g1 collect, n1 wreck).
// The version is inside the signed bytes, and each shape refuses every other receipt's fields.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE, REALM_CHARACTER_RE } from './identityToken.js';

export const WILD_RECEIPT_V = 'f1';
export const WILD_RECEIPT_TTL_S = 3600;
export const WILD_FALL_GRACE_S = 30;
// A fall signed with g 1 (the fallen had no socket in the room) is carried at once; otherwise the killer waits.
/** @param {{ g?: number } | null | undefined} claims */
export const wildFallGraceS = (claims) => (claims?.g === 1 ? 0 : WILD_FALL_GRACE_S);
export const WILD_RECEIPT_MAX = 512;
export const WILD_REMAINS_RE = /^[0-9a-f]{12}$/;
// Equals WILD_ITEMS_MAX in wire.js; this file imports only identityToken.js.
export const WILD_WORN_MAX = 16;

const enc = new TextEncoder();
const dec = new TextDecoder();
const WILD_FOREIGN = ['s', 'l', 'sk', 'sw', 'sd', 'a', 'h', 'th', 't', 'o', 'd', 'b', 'x', 'y', 'j', 'q', 'u', 'z', 'n'];
export const WILD_ROOM_RE = /^[a-z]{1,12}:[\x21-\x7e]{1,80}$/;

// The escrow returns to the fallen only once a collect issued at its last moment would be spent (wildReclaim).
export const WILD_COLLECT_V = 'g1';
export const WILD_COLLECT_TTL_S = 300;
const COLLECT_FOREIGN = [...WILD_FOREIGN, 'f', 'w', 'wt', 'm', 'kc', 'g'];

export function wildReceiptValid(/** @type {any} */ c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (WILD_FOREIGN.some((f) => c[f] !== undefined)) return false;
  if (typeof c.f !== 'string' || !ID_RE.test(c.f) || typeof c.k !== 'string' || !ID_RE.test(c.k) || c.f === c.k) return false;
  if (typeof c.c !== 'string' || (c.c !== '' && !REALM_CHARACTER_RE.test(c.c))) return false;
  if (typeof c.r !== 'string' || !WILD_REMAINS_RE.test(c.r)) return false;
  if (!Number.isInteger(c.w) || c.w < -1 || c.w >= WILD_WORN_MAX) return false;
  if (c.wt !== undefined && !(Array.isArray(c.wt) && c.wt.length === 2 && c.wt.every((n) => Number.isSafeInteger(n) && n >= 0 && n < 65536))) return false;
  if (c.m !== undefined && !(typeof c.m === 'string' && WILD_ROOM_RE.test(c.m))) return false;
  if (c.kc !== undefined && !(typeof c.kc === 'string' && REALM_CHARACTER_RE.test(c.kc))) return false;
  if (c.g !== undefined && c.g !== 1) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > WILD_RECEIPT_TTL_S) return false;
  return true;
}
export async function mintWildReceipt(/** @type {{ f: string, c: string, k: string, r: string, w: number, wt?: number[]|null, m?: string, kc?: string, g?: number }} */ { f, c, k, r, w, wt = null, m = '', kc = '', g = 0 }, /** @type {CryptoKey|null} */ privateKey, /** @type {{ subtle: SubtleCrypto, nowS: number }} */ { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintWildReceipt needs an integer epoch-seconds clock');
  const fallenGone = g === 1 ? { g: 1 } : {};
  const claims = { f, c, k, r, w, ...(w >= 0 && wt ? { wt } : {}), ...(m ? { m } : {}), ...(kc ? { kc } : {}), ...fallenGone, i: nowS, e: nowS + WILD_RECEIPT_TTL_S };
  if (!wildReceiptValid(claims)) throw new TypeError('mintWildReceipt refused a claim set it could not verify');
  return mintAs(WILD_RECEIPT_V, claims, privateKey, subtle);
}
export const readWildReceipt = (/** @type {unknown} */ r) => readAs(WILD_RECEIPT_V, wildReceiptValid, r);
async function verifyAs(/** @type {string} */ V, /** @type {(c: any) => boolean} */ valid, /** @type {unknown} */ r, /** @type {CryptoKey} */ publicKey, /** @type {{ subtle: SubtleCrypto, nowS: number, skewS?: number }} */ { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > WILD_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== V) return { ok: false, why: 'version' };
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
  if (!valid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
async function mintAs(/** @type {string} */ V, /** @type {any} */ claims, /** @type {CryptoKey|null} */ privateKey, /** @type {SubtleCrypto} */ subtle) {
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${V}.${body}`)));
  return `${V}.${body}.${_b64url.encode(sig)}`;
}
function readAs(/** @type {string} */ V, /** @type {(c: any) => boolean} */ valid, /** @type {unknown} */ r) {
  if (typeof r !== 'string' || r.length > WILD_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return valid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

export const verifyWildReceipt = (/** @type {unknown} */ r, /** @type {CryptoKey} */ publicKey, /** @type {{ subtle: SubtleCrypto, nowS: number, skewS?: number }} */ o) => verifyAs(WILD_RECEIPT_V, wildReceiptValid, r, publicKey, o);

export function wildCollectValid(/** @type {any} */ c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (COLLECT_FOREIGN.some((f) => c[f] !== undefined)) return false;
  if (typeof c.r !== 'string' || !WILD_REMAINS_RE.test(c.r) || typeof c.k !== 'string' || !ID_RE.test(c.k)) return false;
  if (typeof c.c !== 'string' || !REALM_CHARACTER_RE.test(c.c)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e) || c.e <= c.i || c.e - c.i > WILD_COLLECT_TTL_S) return false;
  return true;
}
export async function mintWildCollect(/** @type {{ r: string, k: string, c: string }} */ { r, k, c }, /** @type {CryptoKey|null} */ privateKey, /** @type {{ subtle: SubtleCrypto, nowS: number }} */ { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintWildCollect needs an integer epoch-seconds clock');
  const claims = { r, k, c, i: nowS, e: nowS + WILD_COLLECT_TTL_S };
  if (!wildCollectValid(claims)) throw new TypeError('mintWildCollect refused a claim set it could not verify');
  return mintAs(WILD_COLLECT_V, claims, privateKey, subtle);
}
export const readWildCollect = (/** @type {unknown} */ r) => readAs(WILD_COLLECT_V, wildCollectValid, r);
export const verifyWildCollect = (/** @type {unknown} */ r, /** @type {CryptoKey} */ publicKey, /** @type {{ subtle: SubtleCrypto, nowS: number, skewS?: number }} */ o) => verifyAs(WILD_COLLECT_V, wildCollectValid, r, publicKey, o);

export const SEA_WRECK_V = 'n1';
export const SEA_WRECK_TTL_S = 3600;
export const SEA_WRECK_GRACE_S = 300;
export const SEA_BOAT_UID_MAX = 0x7fffffff;
const WRECK_FOREIGN = [...WILD_FOREIGN.filter((f) => f !== 'u' && f !== 'b'), 'w', 'wt'];

export function seaWreckValid(/** @type {any} */ c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (WRECK_FOREIGN.some((f) => c[f] !== undefined)) return false;
  if (typeof c.f !== 'string' || typeof c.k !== 'string' || !ID_RE.test(c.f) || !ID_RE.test(c.k) || c.k === c.f) return false;
  if (typeof c.c !== 'string' || !REALM_CHARACTER_RE.test(c.c) || typeof c.kc !== 'string' || !REALM_CHARACTER_RE.test(c.kc)) return false;
  if (typeof c.r !== 'string' || !WILD_REMAINS_RE.test(c.r)) return false;
  if (!Number.isSafeInteger(c.u) || c.u < 1 || c.u > SEA_BOAT_UID_MAX) return false;
  if (c.b !== 0 && c.b !== 1) return false;
  if (typeof c.m !== 'string' || !WILD_ROOM_RE.test(c.m)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > SEA_WRECK_TTL_S) return false;
  return true;
}
export async function mintSeaWreck(/** @type {{ f: string, c: string, k: string, kc: string, r: string, u: number, b: number, m: string }} */ { f, c, k, kc, r, u, b, m }, /** @type {CryptoKey|null} */ privateKey, /** @type {{ subtle: SubtleCrypto, nowS: number }} */ { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintSeaWreck needs an integer epoch-seconds clock');
  const claims = { f, c, k, kc, r, u, b, m, i: nowS, e: nowS + SEA_WRECK_TTL_S };
  if (!seaWreckValid(claims)) throw new TypeError('mintSeaWreck refused a claim set it could not verify');
  return mintAs(SEA_WRECK_V, claims, privateKey, subtle);
}
export const readSeaWreck = (/** @type {unknown} */ r) => readAs(SEA_WRECK_V, seaWreckValid, r);
export const verifySeaWreck = (/** @type {unknown} */ r, /** @type {CryptoKey} */ publicKey, /** @type {{ subtle: SubtleCrypto, nowS: number, skewS?: number }} */ o) => verifyAs(SEA_WRECK_V, seaWreckValid, r, publicKey, o);
