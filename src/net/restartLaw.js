// @ts-check
export const RESTART_MIN_S = 30;
export const RESTART_MAX_S = 60 * 60;

export const RESTART_REMINDERS_S = Object.freeze([30 * 60, 15 * 60, 10 * 60, 5 * 60, 60, 30, 10]);

export const RESTART_KEY = 'restart:at';

export const RESTART_SUBJECT = 'server';

/**
 * @param {unknown} arg
 * @returns {{ seconds: number } | { cancel: true } | { error: string }}
 */
export function parseRestartArg(arg) {
  const s = String(arg ?? '').trim().toLowerCase();
  if (s === 'cancel' || s === 'off') return { cancel: true };
  const m = /^-?(\d+)\s*(s|sec|secs|m|min|mins|h|hr|hour)$/.exec(s);
  if (!m) return { error: 'usage' };
  const n = Number(m[1]);
  const unit = m[2].startsWith('h') ? 3600 : m[2].startsWith('m') ? 60 : 1;
  const seconds = n * unit;
  if (seconds < RESTART_MIN_S || seconds > RESTART_MAX_S) return { error: 'range' };
  return { seconds };
}

/**
 * @param {any} m
 * @returns {number | null}
 */
export function restartFrameIn(m) {
  if (!m || m.t !== 'restart') return null;
  const ms = m.in;
  if (!Number.isSafeInteger(ms) || ms < 0 || ms > (RESTART_MAX_S + 60) * 1000) return null;
  return ms;
}
