// @ts-check
// The client sends a beat with no duration; the account service credits the gap since the last beat by its clock.
// The account Worker bundles this file, so it stays free of client imports.

export const PLAY_BEAT_S = 300;

export const PLAY_GRACE_S = 2 * PLAY_BEAT_S;

/** @param {{ beat: () => unknown, visible?: () => boolean, setInterval?: (fn: () => void, ms: number) => unknown, clearInterval?: (id: unknown) => void }} io */
export function startPlayClock({ beat, visible = () => true, setInterval = globalThis.setInterval, clearInterval = globalThis.clearInterval }) {
  const knock = () => {
    if (!visible()) return;
    try { Promise.resolve(beat()).catch(() => {}); } catch { }
  };
  knock();
  const id = setInterval(knock, PLAY_BEAT_S * 1000);
  return () => clearInterval(id);
}
