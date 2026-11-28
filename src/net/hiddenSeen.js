// @ts-check
import { _b64url, SIG_BYTES, ID_RE } from './identityToken.js';

export const HIDDEN_SEEN_V = 'hidden-seen1';
export const HIDDEN_SEEN_SIG_HEADER = 'x-relay-seen-sig';
export const HIDDEN_SEEN_PATH = '/v1/mod/hidden-seen';
export const HIDDEN_SEEN_MAX_BYTES = 512;
export const HIDDEN_SEEN_AGE_MAX_MS = 10 * 60_000;
export const HIDDEN_SEEN_POST_MS = 8_000;

const ID_HEX_RE = /^[0-9a-f]{16}$/;
const ROOM_RE = /^owned:[A-Za-z0-9_.,:+-]{1,80}$/;

/** @param {any} b */
export function hiddenSeenValid(b) {
  return !!b && typeof b === 'object' && !Array.isArray(b) && b.v === HIDDEN_SEEN_V && typeof b.id === 'string' && ID_HEX_RE.test(b.id)
    && Number.isSafeInteger(b.at) && b.at > 0 && typeof b.s === 'string' && ID_RE.test(b.s) && typeof b.r === 'string' && ROOM_RE.test(b.r)
    && Object.keys(b).length === 5;
}

const enc = new TextEncoder();
// The signature covers HIDDEN_SEEN_V, a newline, and the body bytes, so no other signed shape verifies as a note.
/** @param {Uint8Array} body */
const signedBytes = (body) => {
  const head = enc.encode(`${HIDDEN_SEEN_V}\n`);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
};

/**
 * @param {any} note
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function sealHiddenSeen(note, privateKey, { subtle }) {
  if (!privateKey || !hiddenSeenValid(note)) return null;
  const body = enc.encode(JSON.stringify(note));
  if (body.length > HIDDEN_SEEN_MAX_BYTES) return null;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, signedBytes(body)));
  return { body, sig: _b64url.encode(sig) };
}

/**
 * @param {Uint8Array} body
 * @param {unknown} sig64
 * @param {CryptoKey|null} publicKey
 * @param {{ subtle: SubtleCrypto, nowMs: number }} env
 * @returns {Promise<{ ok: true, note: { v: string, id: string, at: number, s: string, r: string } } | { error: string }>}
 */
export async function openHiddenSeen(body, sig64, publicKey, { subtle, nowMs }) {
  if (!publicKey) return { error: 'seen-closed' };
  if (!(body instanceof Uint8Array) || !body.length || body.length > HIDDEN_SEEN_MAX_BYTES) return { error: 'seen-shape' };
  const sig = typeof sig64 === 'string' ? _b64url.decode(sig64) : null;
  if (!sig || sig.length !== SIG_BYTES) return { error: 'seen-signature' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, signedBytes(body)); } catch { good = false; }
  if (!good) return { error: 'seen-signature' };
  let note;
  try { note = JSON.parse(new TextDecoder().decode(body)); } catch { return { error: 'seen-shape' }; }
  if (!hiddenSeenValid(note)) return { error: 'seen-shape' };
  if (Math.abs(nowMs - note.at) > HIDDEN_SEEN_AGE_MAX_MS) return { error: 'seen-stale' };
  return { ok: true, note };
}
