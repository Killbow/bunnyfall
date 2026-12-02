// @ts-check
// BOSS-BEAM: where the HUD compass points for a staff event's boss. The pillar is seen from EVENT_PILLAR_PX (4) map
// pixels away; the boss's mark reaches as far.
export const EVENT_BOSS_MARK_M = 4 * 819.2;
// Within this many metres of the pillar the boss is "at the pillar".
const AT_PILLAR_M = 10;

/** BOSS-WHERE: "120 m east, 40 m south of the pillar". @param {[number, number]} at east, north metres from the pillar */
export function bossWhereWords(at) {
  const [e, n] = at;
  if (Math.hypot(e, n) < AT_PILLAR_M) return 'at the pillar';
  const parts = [];
  if (Math.abs(e) >= AT_PILLAR_M) parts.push(`${Math.round(Math.abs(e))} m ${e > 0 ? 'east' : 'west'}`);
  if (Math.abs(n) >= AT_PILLAR_M) parts.push(`${Math.round(Math.abs(n))} m ${n > 0 ? 'north' : 'south'}`);
  return `${parts.join(', ')} of the pillar`;
}

/**
 * @param {number[][]} bosses feet of the standing staff bosses, scene metres
 * @param {number[]|null} feet the player's feet
 * @returns {[number, number] | null} the nearest boss's [x, z], or null
 */
export function eventBossMark(bosses, feet) {
  if (!Array.isArray(feet)) return null;
  let best = null, bestD = EVENT_BOSS_MARK_M;
  for (const b of bosses ?? []) {
    if (!Array.isArray(b)) continue;
    const d = Math.hypot(b[0] - feet[0], b[2] - feet[2]);
    if (d <= bestD) { best = b; bestD = d; }
  }
  return best ? [best[0], best[2]] : null;
}
