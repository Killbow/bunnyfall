// @ts-check
/* global atob, btoa */
// Soulbinder (Enchanting 100): a soul a Soulbinder binds at the item maker gives SOULBINDER_PCT more points. The item
// maker runs in the page, so the account service signs a stamp for the bind (`/v1/prof/soulbind`) and the row keeps it
// as `bind`. Stamp format: `sb1.<base64url claims>.<base64url Ed25519 signature>`, signed with the identity key.
// Claims: u the piece's uid, p the soul (the SoulBound row's param), h the character, i issued seconds.
// The item law (itemLaw.js makerFindings) reads the claims without the signature, because it runs synchronously in
// the page as well as on the server; the realm checkpoint verifies the signature (judge.js soulStampsOf, verdict.js).

export const SOUL_STAMP_V = 'sb1';
export const SOUL_STAMP_MAX = 320;
export const SOULBINDER_PCT = 10;
// The item law version from which a maker row may carry a stamp (enchanting.js MAKER_ROW_LAW lays rows at it).
export const MAKER_ERA_SOULBIND = 19;
const UID_RE = /^[0-9a-f]{16}$/;
const CHAR_RE = /^[A-Za-z0-9_-]{4,64}$/;
const SIG_BYTES = 64;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** @param {Uint8Array} bytes */
function b64urlOf(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** @param {string} s */
function bytesOf(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}

/** A soul's SoulBound cost (negative: it adds points) as a Soulbinder binds it: SOULBINDER_PCT more, rounded down.
 * @param {number} cost */
export const soulbinderCost = (cost) => (Number.isInteger(cost) && cost < 0 ? cost - Math.floor((-cost * SOULBINDER_PCT) / 100) : cost);

/** @param {any} c */
export function soulClaimsValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (Object.keys(c).some((k) => !['u', 'p', 'h', 'i'].includes(k))) return false;
  return typeof c.u === 'string' && UID_RE.test(c.u) && Number.isInteger(c.p) && c.p >= 0 && c.p <= 127
    && typeof c.h === 'string' && CHAR_RE.test(c.h) && Number.isSafeInteger(c.i) && c.i >= 0;
}

/** The stamp's claims, read without checking the signature; null for anything that is not a stamp.
 * @param {unknown} stamp */
export function soulStampClaims(stamp) {
  if (typeof stamp !== 'string' || stamp.length > SOUL_STAMP_MAX) return null;
  const parts = stamp.split('.');
  if (parts.length !== 3 || parts[0] !== SOUL_STAMP_V) return null;
  const raw = bytesOf(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return soulClaimsValid(c) ? c : null;
}

/** Whether a maker row's stamp names this piece and this soul, by its claims alone.
 * @param {any} item @param {any} row */
export function soulStampFits(item, row) {
  const c = soulStampClaims(row?.bind);
  return !!c && Number.isInteger(row?.law) && row.law >= MAKER_ERA_SOULBIND && typeof item?.uid === 'string' && c.u === item.uid && c.p === row.param;
}

/**
 * @param {{ u: string, p: number, h: string }} what
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto, nowS: number }} env
 */
export async function mintSoulStamp({ u, p, h }, privateKey, { subtle, nowS }) {
  const claims = { u, p, h, i: nowS };
  if (!soulClaimsValid(claims)) throw new TypeError('mintSoulStamp refused a claim set it could not read back');
  const body = b64urlOf(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${SOUL_STAMP_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${SOUL_STAMP_V}.${body}`)));
  return `${SOUL_STAMP_V}.${body}.${b64urlOf(sig)}`;
}

/**
 * @param {unknown} stamp
 * @param {CryptoKey} publicKey
 * @param {{ subtle: SubtleCrypto }} env
 * @returns {Promise<boolean>}
 */
export async function verifySoulStamp(stamp, publicKey, { subtle }) {
  if (!soulStampClaims(stamp)) return false;
  const [v, body, sig64] = /** @type {string} */ (stamp).split('.');
  const sig = bytesOf(sig64);
  if (!sig || sig.length !== SIG_BYTES) return false;
  try { return await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(`${v}.${body}`)); } catch { return false; }
}
