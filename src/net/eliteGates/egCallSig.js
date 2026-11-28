// @ts-check
import { _b64url, SIG_BYTES } from '../identityToken.js';
import { EG_CALL_SG_RE } from '../wire.js';

// The signature covers the bytes below, led by the version, so no relay receipt verifies as a call or the reverse.
export const EG_CALL_SIG_V = 'ec1';
const enc = new TextEncoder();

/** @param {{ b: string, os: string, o: string, op: number, ew?: number, site: { px: number, py: number, x: number, y: number, z: number, yaw: number } }} c */
export function egCallBytes(c) {
  const s = c.site;
  return `${EG_CALL_SIG_V}|${c.b}|${c.os}|${c.o}|${c.op}|${c.ew ?? 0}|${s.px}|${s.py}|${s.x}|${s.y}|${s.z}|${s.yaw}`;
}

/**
 * @param {Parameters<typeof egCallBytes>[0]} c
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function signEgCall(c, privateKey, { subtle }) {
  if (!privateKey) return '';
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(egCallBytes(c))));
  return _b64url.encode(sig);
}

/**
 * @param {Parameters<typeof egCallBytes>[0] & { sg?: string }} c
 * @param {CryptoKey|null} publicKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function verifyEgCall(c, publicKey, { subtle }) {
  if (!publicKey || !c || typeof c.sg !== 'string' || !EG_CALL_SG_RE.test(c.sg) || !c.site) return false;
  const sig = _b64url.decode(c.sg);
  if (!sig || sig.length !== SIG_BYTES) return false;
  try { return await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(egCallBytes(c))); } catch { return false; }
}
