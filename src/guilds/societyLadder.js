// @ts-check
// BUNNYFALL (2026-12-04, kit ladder): THE DESK'S UPGRADES TAB, as rows (src/guilds/societyDesk.js draws them). The law is
// src/net/mine/mineLadder.js: four rungs, bought once each and in order with the Stores' own ore.
import { MINE_LADDER, MINE_LADDER_FX } from '../net/mine/mineLadder.js';
import { drillHopperTop } from '../net/mine/mineDrill.js';
import { t } from '../ui/textManager.js';

const oreName = (/** @type {string} */ ore) => { const id = String(ore).split(':')[1] ?? ore; return t('society.ore', '{name} Ore', { name: `${id[0].toUpperCase()}${id.slice(1)}` }); };

export const MINE_LADDER_TEXT = Object.freeze({
  braces: () => t('society.ladder.braces', 'Iron braces'),
  bracesFx: () => t('society.ladder.bracesFx', 'Each plank you set shores half as much again.'),
  lamps: () => t('society.ladder.lamps', 'Bright lamps'),
  lampsFx: () => t('society.ladder.lampsFx', 'Mine lamps light {m} m around them for you, not {from} m.', { m: MINE_LADDER_FX.lampBrightM, from: MINE_LADDER_FX.lampM }),
  rockbreaker: () => t('society.ladder.rockbreaker', 'Rockbreaker'),
  rockbreakerFx: () => t('society.ladder.rockbreakerFx', 'Your blows on cavern rock walls do half as much again.'),
  hopper: () => t('society.ladder.hopper', 'Deep hopper'),
  hopperFx: () => t('society.ladder.hopperFx', 'Your drill gives one more ore each run and holds {n}, not {from}.', { n: drillHopperTop(true), from: drillHopperTop(false) }),
});

const REFILLS = new Set(['/v1/society/turnin', '/v1/society/sell-ore', '/v1/society/ladder', '/v1/society/mech']);
/**
 * What the desk does after a write that took: the Stores refreshed when ore moved, and after a rung bought the held
 * identity token forgotten, so the next mine's token carries the new rung (a token is reused for a minute); after a
 * mech step, the mech told its step.
 * @param {string} path @param {{ stores?: (() => void) | null, rung?: (() => void) | null, mechBought?: ((step: number) => void) | null }} deps
 * @param {any} [data] the answer
 */
export function ladderBoughtAfter(path, deps, data = null) {
  if (REFILLS.has(path)) deps.stores?.();
  if (path === '/v1/society/ladder') deps.rung?.();
  if (path === '/v1/society/mech' && Number.isInteger(data?.mech)) deps.mechBought?.(data.mech);
}

/**
 * The four rungs as the desk shows them to a character holding `held`, with its Stores' own ore.
 * @param {number} held @param {(ore: string) => number} stores
 * @returns {Array<{ rung: number, id: string, name: string, effect: string, cost: string, state: 'held'|'next'|'locked', buyable: boolean }>}
 */
export function ladderRows(held, stores) {
  return MINE_LADDER.map((r) => {
    const state = r.rung <= held ? 'held' : r.rung === held + 1 ? 'next' : 'locked';
    return {
      rung: r.rung, id: r.id,
      name: MINE_LADDER_TEXT[r.id](), effect: MINE_LADDER_TEXT[/** @type {'bracesFx'} */ (`${r.id}Fx`)](),
      cost: r.cost.map((c) => t('society.ladder.cost', '{n} {ore}', { n: c.n, ore: oreName(c.ore) })).join(', '),
      state, buyable: state === 'next' && r.cost.every((c) => (stores(c.ore) | 0) >= c.n),
    };
  });
}
