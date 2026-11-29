// @ts-check
import { _b64url, SIG_BYTES } from '../identityToken.js';
import { channelOf, isRegionBus } from '../hubShards.js';

// The signed bytes are STAMP_V, a newline, then JSON.stringify([tab, sub, name, at, text]) of the relayed line.
// No token, order, or receipt starts with these bytes, so a signature cannot be lifted between them.
export const STAMP_V = 'chat-stamp1';
export const STAMP_RE = /^[A-Za-z0-9_-]{86}$/;
export const STAMP_TABS = Object.freeze(['world', 'region', 'lang', 'trade', 'lfg', 'party', 'guild', 'local', 'whisper']);
export const PUBLIC_TABS = Object.freeze(['world', 'region', 'lang', 'trade', 'lfg']);

/**
 * @param {string} key
 * @param {unknown} [ch]
 */
export function stampTabOf(key, ch) {
  if (ch === 'party' || ch === 'guild' || ch === 'whisper') return ch;
  const k = channelOf(String(key ?? ''));
  if (k === 'chat:world') return 'world';
  if (isRegionBus(k)) return 'region';
  if (k.startsWith('chat:lang.')) return 'lang';
  if (k === 'chat:trade') return 'trade';
  if (k === 'chat:lfg') return 'lfg';
  return 'local';
}

const enc = new TextEncoder();

/**
 * @param {{tab: string, sub: string, name: string, at: number, text: string}} line
 */
export const stampBytes = ({ tab, sub, name, at, text }) => enc.encode(`${STAMP_V}\n${JSON.stringify([tab, sub, name, at, text])}`);

export function stampableLine(l) {
  return !!l && typeof l === 'object' && STAMP_TABS.includes(l.tab) && typeof l.sub === 'string' && l.sub.length > 0 && l.sub.length <= 64
    && typeof l.name === 'string' && l.name.length <= 64 && Number.isSafeInteger(l.at) && l.at > 0 && typeof l.text === 'string' && l.text.length <= 512;
}

/**
 * @param {{tab: string, sub: string, name: string, at: number, text: string}} line
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto}} env
 */
export async function mintStamp(line, privateKey, { subtle }) {
  if (!privateKey || !stampableLine(line)) return '';
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, stampBytes(line)));
  return _b64url.encode(sig);
}

/**
 * @param {{tab: string, sub: string, name: string, at: number, text: string}} line
 * @param {unknown} sg
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto}} env
 */
export async function verifyStamp(line, sg, publicKey, { subtle }) {
  if (!publicKey || typeof sg !== 'string' || !STAMP_RE.test(sg) || !stampableLine(line)) return false;
  const sig = _b64url.decode(sg);
  if (!sig || sig.length !== SIG_BYTES) return false;
  try { return await subtle.verify({ name: 'Ed25519' }, publicKey, sig, stampBytes(line)); } catch { return false; }
}
