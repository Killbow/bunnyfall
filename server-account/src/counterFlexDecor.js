// @ts-check
// Merchant's Counter, Phase B: the decorator's check of flex pieces (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md),
// beside honorDecorAllowed. A flex piece is known by its model id (src/net/counterShopLaw.js counterFlexForPiece): it
// needs the account's unlock (counter_unlocks), the shop sign needs the Shop sign upgrade on the house it goes in. Like
// Honor Shop pieces they are pure decoration, placed free, never in a yard; a piece already placed is kept.
import { counterFlexForPiece } from '../../src/net/counterShopLaw.js';
import { counterRuns } from '../../src/net/counterLaw.js';
import { counterShopOf } from './counterShift.js';

/** Whether this piece may be written, as far as the counter's flex pieces go; any other piece passes.
 * @param {{ db: any, runs?: () => boolean }} ctx
 * @param {{ id: string }} player
 * @param {any} piece
 * @param {{ existing?: boolean, yard?: boolean, house?: { map: number, building: number } | null }} [where]
 * @returns {Promise<boolean>} */
export async function counterFlexDecorAllowed(ctx, player, piece, { existing = false, yard = false, house = null } = {}) {
  const flex = counterFlexForPiece(piece);
  if (!flex) return true;
  if (yard || piece.item || piece.station || piece.storage || piece.paid !== 0) return false;
  if (existing) return true;
  if (!(ctx.runs ?? counterRuns)()) return false;
  if (flex.id === 'sign') return !!house && (await counterShopOf(ctx.db, house.map, house.building)).upgrades.includes('sign');
  return !!(await ctx.db.prepare('SELECT 1 AS y FROM counter_unlocks WHERE player = ? AND piece = ?').bind(player.id, flex.id).first());
}
