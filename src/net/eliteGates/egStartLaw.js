// @ts-check
// Imports nothing: the account Worker bundles this file without the hall law.
export const EG_WAGER_MAX = 3;
// Equals EG_ORDER_START_MAX in identityToken.js.
export const EG_START_DEEPEST = 999;
// Each decree's fam from EG_DECREES in egLaw.js, indexed by decree id; the two tables must stay equal.
export const EG_WAGER_FAMILY_OF = Object.freeze([
  'blows', 'blows', 'blows', 'blows', 'legion', 'legion', 'legion', 'legion', 'legion', 'ground', 'ground', 'ground', 'ground',
  'covenant', 'covenant', 'lord', 'lord', 'lord', 'lord', 'ground',
]);

/**
 * @param {ReadonlyArray<number>} season
 * @param {number} best
 */
export function egStartsFrom(season, best) {
  const ok = (w) => Number.isSafeInteger(w) && w >= 1 && w <= EG_START_DEEPEST;
  const taken = [...new Set((season ?? []).filter(ok))];
  const deeper = taken.length ? taken : (ok(Math.floor((Number(best) || 0) / 2)) ? [Math.floor(best / 2)] : []);
  return [...deeper.sort((a, b) => b - a), 0];
}
export const egMayStart = (starts, ew) => ew === 0 || (Array.isArray(starts) && Number.isSafeInteger(ew) && ew > 0 && starts.includes(ew));

/** @param {unknown} ids */
export function egWagerOf(ids) {
  if (ids == null) return [];
  if (!Array.isArray(ids) || ids.length > EG_WAGER_MAX) return null;
  const fams = new Set();
  for (const id of ids) {
    const fam = Number.isSafeInteger(id) ? EG_WAGER_FAMILY_OF[id] : undefined;
    if (!fam || fams.has(fam)) return null;
    fams.add(fam);
  }
  return [...ids].sort((a, b) => a - b);
}
export const egWagerTakes = (wg, id) => egWagerOf([...(wg ?? []), id]) != null;
