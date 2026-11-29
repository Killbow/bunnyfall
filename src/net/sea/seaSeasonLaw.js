// @ts-check
import { arenaSeasonOf, ARENA_SEASON_EPOCH_S, ARENA_SEASON_S } from '../arenaLaw.js';
import { wallMsForClassicMinutes, ONLINE_MINUTES_PER_MS } from '../wire.js';

// Copies, since the Worker bundles no ledger: the vendor equals CAPTAIN_SAVE_VENDOR (captainLedger.js),
// the legend count and rise days equal LEGENDS and LEGEND_RISE_DAYS (etherShips.js), the depth ETHER_BOX.x0.
export const SEA_SEASON_VENDOR = 'Captain';
export const SEA_DEEPEST_MAX = 1365;
export const SEA_LEGENDS = 6;
export const SEA_LEGEND_RISE_DAYS = 30;
export const SEA_LEGEND_RISE_S = Math.round(SEA_LEGEND_RISE_DAYS * 1440 / ONLINE_MINUTES_PER_MS / 1000);
export const SEA_SEASON_ROWS = 10;
export const SEA_SEASON_LAST_ROWS = 3;

export const seaSeasonOfDay = (/** @type {number} */ day) => arenaSeasonOf(Math.floor(wallMsForClassicMinutes(Math.floor(Number(day) || 0) * 1440) / 1000));
export const seaSeasonStartS = (/** @type {number} */ season) => ARENA_SEASON_EPOCH_S + (Math.max(1, Math.floor(season)) - 1) * ARENA_SEASON_S;
export const seaLegendsPossible = (/** @type {number} */ nowS) => SEA_LEGENDS * (Math.floor(Math.max(0, nowS - seaSeasonStartS(arenaSeasonOf(nowS))) / SEA_LEGEND_RISE_S) + 1);

export const SEA_WORLD_DAY_S = Math.round(1440 / ONLINE_MINUTES_PER_MS / 1000);

/**
 * @param {any} save
 * @param {number} nowS
 */
export function seaSeasonFigures(save, nowS) {
  const s = save?.modData?.[SEA_SEASON_VENDOR]?.ether?.season;
  if (!s || typeof s !== 'object') return null;
  const { n, deepest, legends } = s;
  const cur = arenaSeasonOf(nowS), turnS = seaSeasonStartS(cur);
  const before = n === cur - 1 && nowS - turnS < SEA_WORLD_DAY_S;
  if (!Number.isSafeInteger(n) || (n !== cur && !before)) return null;
  if (!Number.isSafeInteger(deepest) || deepest < 0 || deepest > SEA_DEEPEST_MAX) return null;
  if (!Number.isSafeInteger(legends) || legends < 0 || legends > seaLegendsPossible(before ? turnS - 1 : nowS)) return null;
  return { n, deepest, legends };
}

/**
 * @param {any} v
 */
export function readSeaSeasonBoard(v) {
  if (!v || typeof v !== 'object' || !Number.isSafeInteger(v.season) || v.season < 1) return null;
  const whole = (/** @type {any} */ n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const rows = (/** @type {any} */ list, max) => (Array.isArray(list) ? list : []).slice(0, max)
    .filter((r) => r && typeof r.name === 'string' && r.name.length > 0 && r.name.length <= 64)
    .map((r) => ({ name: r.name, n: whole(r.n) }));
  const mine = (/** @type {any} */ m) => (m && Number.isSafeInteger(m.rank) && m.rank >= 1 ? { rank: m.rank, n: whole(m.n) } : null);
  return {
    season: v.season, ends: whole(v.ends),
    deep: rows(v.deep, SEA_SEASON_ROWS), legends: rows(v.legends, SEA_SEASON_ROWS),
    mine: { deep: mine(v.mine?.deep), legends: mine(v.mine?.legends) },
    last: { deep: rows(v.last?.deep, SEA_SEASON_LAST_ROWS), legends: rows(v.last?.legends, SEA_SEASON_LAST_ROWS) },
  };
}
