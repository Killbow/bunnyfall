// @ts-check
/**
 * @param {unknown} url
 * @returns {string | null}
 */
const hostOf = (url) => {
  try { const u = new URL(String(url)); return /^wss?:$/.test(u.protocol) ? u.host.toLowerCase() : null; } catch { return null; }
};
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * @param {unknown} asked
 * @param {unknown} saved
 * @param {unknown} fallback
 * @returns {string | null}
 */
export function trustedServerParam(asked, saved, fallback) {
  if (!asked) return null;
  const host = hostOf(asked);
  if (!host) return null;
  if (LOCAL.test(host)) return String(asked);
  if (host === hostOf(saved) || host === hostOf(fallback)) return String(asked);
  return null;
}
