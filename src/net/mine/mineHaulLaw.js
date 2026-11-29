// @ts-check
import { minedMaterial, HARVEST_XP_PER_TIER } from '../professionLaw.js';
import { yieldPct, xpPct, scaleQty, scaleXp } from '../firmament/firmamentLaw.js';

export const MINE_XP_SHARE = 0.5;
const ORE_PER_NODE = 3;

/**
 * @param {number} n
 * @param {string} ore
 * @param {Record<string, number>} stats
 * @param {number} roll
 */
export function drillHaulPaid(n, ore, stats, roll) {
  const qty = scaleQty(n, yieldPct(stats, 'mining'), roll);
  const tier = minedMaterial(ore)?.tier ?? 0;
  const base = Math.floor((n * MINE_XP_SHARE * HARVEST_XP_PER_TIER * tier) / ORE_PER_NODE);
  return { qty, xp: tier > 0 ? scaleXp(base, xpPct(stats, 'mining')) : 0 };
}
