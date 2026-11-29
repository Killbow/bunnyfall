// @ts-check
// Kept out of duelSession.js, which the relay bundles through wire.js: a byte changed there is a relay deploy.

/**
 * @param {{ h?: any[] | null } | null | undefined} live
 * @param {string} me
 * @returns {{ health: number, maxHealth: number } | null}
 */
export function duelVitality(live, me) {
  const mine = live?.h?.find((x) => x[0] === me);
  return mine ? { health: mine[1], maxHealth: mine[2] } : null;
}
