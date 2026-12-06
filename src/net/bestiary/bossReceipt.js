// @ts-check
// A hidden boss's kill receipt: z1.<base64url claims JSON>.<base64url Ed25519 signature>, signed over `z1.<body>` with
// the relay's receipt key, as Engine Fall's n1 (net/engineFall/engineReceipt.js). An empty signature means the relay
// had no key; the account service declines it until it has one. Claims, and no other field:
//   b: the boss's slug, c: the credited character (a realm character id, or `a:<account>`), s: the account,
//   k: the kill (the relay's wake time, ms), n: the names the plaque would carry (every credited character's), exp.
// Card: tools/codex/cards/bestiary-boss-receipts.md.
import { _b64url, SIG_BYTES, ID_RE, REALM_CHARACTER_RE } from '../identityToken.js';

export const BOSS_RECEIPT_V = 'z1';   // not the plan's b1: the cavern boss's receipt (net/mine/mineWidowReceipt.js) has it, under the same key
export const BOSS_RECEIPT_TTL_S = 7 * 24 * 3600;
export const BOSS_RECEIPT_MAX = 1024;
export const BOSS_RECEIPT_NAMES_MAX = 8;
export const BOSS_RECEIPT_NAME_MAX = 32;
export const BOSS_RECEIPT_FIELDS = Object.freeze(['b', 'c', 's', 'k', 'n', 'exp']);
const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;
/** A credited character: a realm character, or an account without one (`a:<account>`). @param {unknown} c */
export const bossCharOk = (c) => typeof c === 'string' && (REALM_CHARACTER_RE.test(c) || (c.startsWith('a:') && ID_RE.test(c.slice(2))));

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {any} c */
export function bossReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const f of Object.keys(c)) if (!BOSS_RECEIPT_FIELDS.includes(f)) return false;
  if (typeof c.b !== 'string' || !SLUG_RE.test(c.b)) return false;
  if (!bossCharOk(c.c)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!Number.isSafeInteger(c.k) || c.k <= 0) return false;
  if (!Array.isArray(c.n) || !c.n.length || c.n.length > BOSS_RECEIPT_NAMES_MAX
    || !c.n.every((n) => typeof n === 'string' && n.length > 0 && n.length <= BOSS_RECEIPT_NAME_MAX)) return false;
  return Number.isSafeInteger(c.exp);
}

/**
 * @param {{ b: string, c: string, s: string, k: number, n: string[], exp: number }} claims
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle?: SubtleCrypto, nowS?: number }} [env]
 * @returns {Promise<string>}
 */
export async function mintBossReceipt(claims, privateKey, { subtle = globalThis.crypto.subtle, nowS = Math.floor(Date.now() / 1000) } = {}) {
  if (!bossReceiptValid(claims)) throw new TypeError('mintBossReceipt refused a claim set it could not verify');
  if (claims.exp <= nowS || claims.exp - nowS > BOSS_RECEIPT_TTL_S) throw new TypeError('mintBossReceipt refused an expiry outside its window');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  const text = privateKey
    ? `${BOSS_RECEIPT_V}.${body}.${_b64url.encode(new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${BOSS_RECEIPT_V}.${body}`))))}`
    : `${BOSS_RECEIPT_V}.${body}.`;
  if (text.length > BOSS_RECEIPT_MAX) throw new TypeError('mintBossReceipt refused a receipt over its cap');
  return text;
}

/** The claims of a receipt without checking its signature (the client's own queue), or null. @param {unknown} r */
export function readBossReceipt(r) {
  if (typeof r !== 'string' || r.length > BOSS_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== BOSS_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return bossReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * @param {unknown} r
 * @param {CryptoKey} publicKey
 * @param {{ subtle: SubtleCrypto, nowS: number }} env
 * @returns {Promise<{ ok: true, claims: any } | { ok: false, why: string }>}
 */
export async function verifyBossReceipt(r, publicKey, { subtle, nowS }) {
  if (typeof r !== 'string' || r.length > BOSS_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== BOSS_RECEIPT_V) return { ok: false, why: 'version' };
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
  if (!bossReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.exp) return { ok: false, why: 'expired' };
  if (claims.exp - nowS > BOSS_RECEIPT_TTL_S + 30) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
