// @ts-check
// The staff panel's words for an event's boss: where it stands, who stands it, and what as.
import { staffEnemyName } from '../net/staffEvent/staffEnemyRoster.js';

// Within this many metres of the pillar the boss is "at the pillar".
const AT_PILLAR_M = 10;

/** @param {[number, number]} at east, north metres from the pillar */
function whereWords(at) {
  const [e, n] = at;
  if (Math.hypot(e, n) < AT_PILLAR_M) return 'at the pillar';
  const parts = [];
  if (Math.abs(e) >= AT_PILLAR_M) parts.push(`${Math.round(Math.abs(e))} m ${e > 0 ? 'east' : 'west'}`);
  if (Math.abs(n) >= AT_PILLAR_M) parts.push(`${Math.round(Math.abs(n))} m ${n > 0 ? 'north' : 'south'}`);
  return `${parts.join(', ')} of the pillar`;
}

/**
 * @param {{ boss: string, bossAt: [number, number] | null, runner: string | null, swapped: boolean, ev: { b: number, mt?: number[] } }} e
 */
export function staffBossWords(e) {
  if (e.boss === 'fallen') return 'boss fallen';
  if (e.boss === 'due') return `boss due · waiting for ${e.runner ?? 'a player'} to stand it`;
  if (e.boss !== 'up') return 'boss not yet called';
  const out = ['boss up'];
  if (e.bossAt) out.push(whereWords(e.bossAt));
  if (e.runner) out.push(`run by ${e.runner}`);
  if (e.swapped && e.ev.mt?.length) out.push(`stood as ${staffEnemyName(e.ev.mt[0])}`);
  return out.join(' · ');
}
