// @ts-check
import { stacksWith } from '../items/inventory.js';
import { LOOT_LIST_MAX } from '../items/loot.js';
import { t } from './textManager.js';

export const CONTAINER_LIST_CAP = LOOT_LIST_MAX;
export const containerFull = () => t('inventory.store.containerFull', 'This container is full.');

const STOP = new Set(['cannotCarry', 'wagonFull', 'packFull', 'packGone']);

export function listAtCap(dest, item, cap) {
  if (cap == null || dest.length < cap) return false;
  return !dest.some((held) => held !== item && stacksWith(held, item));
}

/**
 * @param {any} item
 * @param {{ ok?: boolean, amount?: number, map?: boolean, claimsChoice?: boolean, refusal?: { reason?: string } }} plan
 * @returns {'move' | 'partial' | 'stop' | 'skip'}
 */
export function bulkVerdict(item, plan) {
  if (!plan || plan.map || plan.claimsChoice) return 'skip';
  if (!plan.ok) return STOP.has(plan.refusal?.reason) ? 'stop' : 'skip';
  const stack = item?.stackCount ?? 1;
  return (plan.amount ?? stack) < stack ? 'partial' : 'move';
}

/**
 * @param {any[]} items
 * @param {(item: any) => { verdict: string, refusal?: { text?: string }, plan?: any }} decide
 * @param {(item: any, decided: { plan?: any }) => void} commit
 */
export function runBulk(items, decide, commit) {
  let moved = 0;
  let stopText = null;
  let skipText = null;
  for (const item of items) {
    const d = decide(item);
    if (d.verdict === 'skip') { skipText ??= d.refusal?.text ?? null; continue; }
    if (d.verdict === 'stop') { stopText = d.refusal?.text ?? stopText; break; }
    commit(item, d);
    moved += 1;
    if (d.verdict === 'partial') break;
  }
  return { moved, notice: stopText ?? (moved ? null : skipText) };
}
