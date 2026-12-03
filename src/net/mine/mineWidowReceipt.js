// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S RECEIPTS - one per account the relay pays at her kill
// (server/src/world/mineWidow.js), signed as a mine haul's is (src/net/mine/mineReceipt.js) and paid once by the account
// service (server-account/src/mineWidow.js). Wire format: b1.<base64url claims JSON>.<base64url Ed25519 signature>,
// signed over the text "b1.<body>". Claims: v 'b1', m the mine, z its reset, u the account, p how many of her parts it
// landed a blow on (0..5), d the den's depth tier (mineOresAt), rich 0|1, i and e the issue and expiry seconds. The
// receipt asks for no ore and no mech part: the service decides both.
import { _b64url, ID_RE } from '../identityToken.js';

export const WIDOW_RECEIPT_V = 'b1';
export const WIDOW_RECEIPT_TTL_S = 24 * 3600;
export const WIDOW_RECEIPT_MAX = 400;

const enc = new TextEncoder();
const int = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const KEYS = Object.freeze(['v', 'm', 'z', 'u', 'p', 'd', 'rich', 'i', 'e']);

/** Whether `c` is a whole claim set and nothing more. */
export function widowReceiptValid(/** @type {any} */ c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (Object.keys(c).length !== KEYS.length || !KEYS.every((k) => Object.hasOwn(c, k))) return false;
  if (c.v !== WIDOW_RECEIPT_V || !int(c.m, 1, 999999) || !int(c.z, 0, 99999) || !int(c.p, 0, 5) || !int(c.d, 0, 5) || !int(c.rich, 0, 1)) return false;
  if (typeof c.u !== 'string' || !ID_RE.test(c.u)) return false;
  return Number.isSafeInteger(c.i) && Number.isSafeInteger(c.e) && c.e > c.i && c.e - c.i <= WIDOW_RECEIPT_TTL_S;
}

/** One kill pays one account once. */
export const widowReceiptId = (/** @type {any} */ c) => `${c.m}:${c.z}:${c.u}`;

/**
 * @param {{ m: number, z: number, u: string, p: number, d: number, rich: number }} k the kill, for account `u`
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto, nowS: number }} env
 */
export async function mintWidowReceipt(k, privateKey, { subtle, nowS }) {
  const claims = { v: WIDOW_RECEIPT_V, m: k.m, z: k.z, u: k.u, p: k.p, d: k.d, rich: k.rich, i: nowS, e: nowS + WIDOW_RECEIPT_TTL_S };
  if (!widowReceiptValid(claims)) throw new TypeError('mintWidowReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${WIDOW_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${WIDOW_RECEIPT_V}.${body}`)));
  return `${WIDOW_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}
