// @ts-check
// The staff panel's words for an event's boss: where it stands, who stands it, and what as.
import { staffEnemyName } from '../net/staffEvent/staffEnemyRoster.js';
import { bossWhereWords as whereWords } from '../worldEvents/eventBossMark.js';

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
