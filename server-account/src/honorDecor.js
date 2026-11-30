import { honorRewardForPiece } from '../../src/homes/honorShopLaw.js';
import { verifyHonorProof } from '../../src/net/honorShopProof.js';

export async function honorDecorAllowed(ctx, player, piece, proofs, { existing = false, yard = false } = {}) {
  const reward = honorRewardForPiece(piece);
  if (!reward) return true;
  if (yard || piece.item || piece.station || piece.storage || piece.paid !== 0) return false;
  if (existing) return true;
  return verifyHonorProof(await ctx.honorKey?.(), player.id, reward.id, proofs?.[reward.id]);
}
