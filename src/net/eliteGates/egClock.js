// @ts-check
export const EG_CLOCK_SAMPLES = 5;
export const EG_CLOCK_SPACING_MS = 250;
export const EG_CLOCK_EVERY_MS = 30_000;
export const EG_CLOCK_RTT_MAX_MS = 5000;

export const egClockNew = () => ({ seq: 0, sent: /** @type {Map<number, number>} */ (new Map()), samples: /** @type {number[]} */ ([]), rtts: /** @type {number[]} */ ([]), burst: 0, nextAt: 0 });
/**
 * @param {ReturnType<typeof egClockNew>} C
 * @param {number} wall
 */
export function egClockDue(C, wall) {
  for (const [c, at] of C.sent) if (wall - at > EG_CLOCK_RTT_MAX_MS) C.sent.delete(c);
  if (wall < C.nextAt) return null;
  C.seq = (C.seq + 1) & 0x7fffffff;
  C.sent.set(C.seq, wall);
  C.burst++;
  if (C.burst >= EG_CLOCK_SAMPLES) { C.burst = 0; C.nextAt = wall + EG_CLOCK_EVERY_MS; } else C.nextAt = wall + EG_CLOCK_SPACING_MS;
  return C.seq;
}
/**
 * @param {ReturnType<typeof egClockNew>} C
 * @param {number} c
 * @param {number} now
 * @param {number} wall
 */
export function egClockHeard(C, c, now, wall) {
  const at = C.sent.get(c);
  if (at == null || !Number.isFinite(now)) return false;
  C.sent.delete(c);
  const rtt = wall - at;
  if (!(rtt >= 0) || rtt > EG_CLOCK_RTT_MAX_MS) return false;
  C.samples.push(now - (at + wall) / 2);
  C.rtts.push(rtt);
  if (C.samples.length > EG_CLOCK_SAMPLES) C.samples.shift();
  if (C.rtts.length > EG_CLOCK_SAMPLES) C.rtts.shift();
  return true;
}
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const egClockOffset = (C) => (C.samples.length ? median(C.samples) : null);
export const egClockHalfRtt = (C) => (C.rtts.length ? Math.round(median(C.rtts) / 2) : 0);
