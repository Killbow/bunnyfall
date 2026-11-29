// @ts-check
export const SEAT_CHANNEL = 'dagger.online.seat';
export const SEAT_NOTICE = 'You went online in another tab, window or device, so this one is now offline. Click "Play online here" to play here instead.';
export const SEAT_MID_TEXT = 'Online in another tab or device. This one is offline.';
export const PLAY_HERE_LABEL = 'Play online here';

const mintNonce = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** @param {{ Channel?: any, name?: string, nonce?: string, onLost?: () => void, now?: () => number }} [o] */
export function createSeatLock({ Channel = globalThis.BroadcastChannel, name = SEAT_CHANNEL, nonce = mintNonce(), onLost = () => {}, now = () => Date.now() } = {}) {
  /** @type {any} */
  let ch = null;
  try { ch = typeof Channel === 'function' ? new Channel(name) : null; } catch { ch = null; }
  let held = false, at = 0, seen = 0;
  const say = () => { try { ch?.postMessage({ t: 'seat', n: nonce, at }); } catch { } };
  if (ch) {
    ch.onmessage = (/** @type {any} */ ev) => {
      const m = ev?.data;
      // The nonce names the page, not the peer: a duplicated tab copies the session storage and peer id of the
      // original.
      if (!m || m.t !== 'seat' || m.n === nonce || !Number.isFinite(m.at)) return;
      if (m.at > seen) seen = m.at;
      if (!held) return;
      if (m.at < at || (m.at === at && String(m.n) < nonce)) { say(); return; }
      held = false;
      try { onLost(); } catch { }
    };
  }
  return {
    claim() {
      held = true;
      at = seen = Math.max(now(), seen + 1);
      say();
    },
    release() { held = false; },
    get held() { return held; },
    close() {
      held = false;
      try { ch?.close?.(); } catch { }
      ch = null;
    },
  };
}
