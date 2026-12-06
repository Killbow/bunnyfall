// @ts-check
// BUNNYFALL (2026-12-06, the bestiary kit's hidden bosses): a boss's word - from the room I stand in alone (a dungeon's
// or a cell's), projected by the wire's own law. What it means is the boss host's (bestiary/bossHost.js), hooked as
// `onBoss` by bestiary/bossWiring.js. Card: tools/codex/cards/bestiary-boss-receipts.md.
import { validBossOut } from '../wire.js';

export function bossFrame(m, room) {
  const r = room === this.room ? validBossOut(m) : null;
  if (r) this._deliver('boss', () => this.onBoss?.(r, room));
}
