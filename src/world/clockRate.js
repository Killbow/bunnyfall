// How fast the classic clock runs: 12 classic minutes a real minute, offline and online (net/wire.js
// ONLINE_MINUTES_PER_MS says the same per millisecond). A magic round is one classic minute, so it lasts
// ROUND_SECONDS real seconds while the clock runs at its walking pace.
export const CLASSIC_MINUTES_PER_SECOND = 12 / 60;
export const ROUND_SECONDS = 1 / CLASSIC_MINUTES_PER_SECOND;

/** Real time for `rounds` magic rounds, short: "45s", "3m", "2h". */
export function roundsShort(rounds) {
  const s = Math.max(0, Math.round(rounds * ROUND_SECONDS));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  return `${Math.round(s / 3600)}h`;
}
