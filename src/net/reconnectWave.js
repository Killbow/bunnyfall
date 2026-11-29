// @ts-check
// A relay deploy drops every socket at once; the retry offset is drawn once per wave for all the page's sockets.
// Spreading covers the time the hub takes to admit everyone online (CHAT_HELLO_HZ_MAX).
import { CHAT_HELLO_HZ_MAX } from './wire.js';

export const WAVE_MINTS_PER_S = CHAT_HELLO_HZ_MAX;
// Kept under TOKEN_REUSE_MS in net/accountClient.js so a page's sockets still share one token.
export const WAVE_SPREAD_MAX_MS = 40_000;
export const WAVE_WINDOW_MS = 2_000;
export const WAVE_DROPS = 2;

export function waveSpreadMs(online) {
  const n = Number(online);
  if (!Number.isFinite(n) || n <= 1) return 0;
  return Math.min(WAVE_SPREAD_MAX_MS, Math.round((n / WAVE_MINTS_PER_S) * 1000));
}

export function reconnectWave({ rand = Math.random, online = () => globalThis.navigator?.onLine !== false } = {}) {
  let count = 0;
  const drops = [];
  let wave = null;
  return {
    noteOnline(n) { if (Number.isSafeInteger(n) && n >= 0) count = n; },
    get online() { return count; },
    dropped(t) {
      if (!online()) return t;
      while (drops.length && t - drops[0] > WAVE_WINDOW_MS) drops.shift();
      drops.push(t);
      if (drops.length >= WAVE_DROPS && !(wave && t - wave.at <= WAVE_WINDOW_MS)) wave = { at: drops[0], offset: rand() * waveSpreadMs(count) };
      return t;
    },
    holdUntil(droppedAt, t) {
      if (!wave || droppedAt == null || Math.abs(droppedAt - wave.at) > WAVE_WINDOW_MS) return null;
      const at = wave.at + wave.offset;
      return at > t ? at : null;
    },
  };
}

export const pageWave = reconnectWave();
