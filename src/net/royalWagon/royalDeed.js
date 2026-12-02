// @ts-check
// ROYAL CARAVAN (phase D): the relay's sealed question to the account service, "does account `s` own a Royal
// Caravan?", sealed and opened the way the hidden-seen note is (net/hiddenSeen.js), and the pure answer read off
// that account's parsed saves. The relay part is server/src/world/royalDeed.js, the service's
// server-account/src/royalDeed.js.
import { _b64url, SIG_BYTES, ID_RE } from '../identityToken.js';

export const ROYAL_DEED_V = 'royal-deed1';
export const ROYAL_DEED_PATH = '/v1/mod/royal-deed';
export const ROYAL_DEED_SIG_HEADER = 'x-relay-deed-sig';
export const ROYAL_DEED_MAX_BYTES = 256;
export const ROYAL_DEED_AGE_MAX_MS = 10 * 60_000;
export const ROYAL_DEED_POST_MS = 8_000;
// The wire's kind code of a royal wagon (travel/wagonKinds.js wagonKindCode('royal')) and a parked record's kind
// (travel/horseCartWire.js HCC_WIRE_KIND.Deployed); kept here so the relay bundle imports no travel module.
// tools/royalRelay.test.mjs pins both.
export const ROYAL_WK = 3;
export const PARK_DEPLOYED = 2;
// items/itemTemplates.js TRANSPORT_SMALL_CART, the template of every wagon item (pinned by the same test).
export const WAGON_TEMPLATE = 93;

const ID_HEX_RE = /^[0-9a-f]{16}$/;

/** @param {any} b */
export function royalDeedValid(b) {
  return !!b && typeof b === 'object' && !Array.isArray(b) && b.v === ROYAL_DEED_V && typeof b.id === 'string' && ID_HEX_RE.test(b.id)
    && Number.isSafeInteger(b.at) && b.at > 0 && typeof b.s === 'string' && ID_RE.test(b.s) && Object.keys(b).length === 4;
}

const enc = new TextEncoder();
// The signature covers ROYAL_DEED_V, a newline, and the body bytes, so no other signed shape verifies as a deed.
/** @param {Uint8Array} body */
const signedBytes = (body) => {
  const head = enc.encode(`${ROYAL_DEED_V}\n`);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
};

/**
 * @param {any} note
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 * @returns {Promise<{ body: Uint8Array, sig: string } | null>}
 */
export async function sealRoyalDeed(note, privateKey, { subtle }) {
  if (!privateKey || !royalDeedValid(note)) return null;
  const body = enc.encode(JSON.stringify(note));
  if (body.length > ROYAL_DEED_MAX_BYTES) return null;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, signedBytes(body)));
  return { body, sig: _b64url.encode(sig) };
}

/**
 * The note, or null when it is unsigned, altered, malformed or older than ROYAL_DEED_AGE_MAX_MS.
 * @param {unknown} body
 * @param {unknown} sig64
 * @param {CryptoKey|null} publicKey
 * @param {{ subtle: SubtleCrypto, now: number }} env
 * @returns {Promise<{ v: string, id: string, at: number, s: string } | null>}
 */
export async function openRoyalDeed(body, sig64, publicKey, { subtle, now }) {
  if (!publicKey || !(body instanceof Uint8Array) || !body.length || body.length > ROYAL_DEED_MAX_BYTES) return null;
  const sig = typeof sig64 === 'string' ? _b64url.decode(sig64) : null;
  if (!sig || sig.length !== SIG_BYTES) return null;
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, signedBytes(body)); } catch { good = false; }
  if (!good) return null;
  let note;
  try { note = JSON.parse(new TextDecoder().decode(body)); } catch { return null; }
  if (!royalDeedValid(note) || Math.abs(now - note.at) > ROYAL_DEED_AGE_MAX_MS) return null;
  return note;
}

/** True when any parsed save holds a royal wagon item. Pure. @param {unknown} objs */
export function savesHoldRoyal(objs) {
  for (const save of Array.isArray(objs) ? objs : []) {
    const items = save && typeof save === 'object' && Array.isArray(/** @type {any} */ (save).items) ? /** @type {any} */ (save).items : [];
    for (const it of items) if (it && typeof it === 'object' && it.templateIndex === WAGON_TEMPLATE && it.wagonKind === 'royal') return true;
  }
  return false;
}
