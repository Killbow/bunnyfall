import { honorAvailable, honorRewardOf } from '../../../src/homes/honorShopLaw.js';
import { mintHonorProof } from '../../../src/net/honorShopProof.js';

export async function buyHonorReward(room, account, id) {
  const reward = honorRewardOf(id);
  if (!reward) return 'unknown Honor reward';
  const key = await room._receiptKeyOf();
  if (!key) return 'the Honor Shop is unavailable';
  const proof = await mintHonorProof(key, account, id);
  const rec = room._recs.get(account);
  if (!rec) return 'no account';
  const unlocks = rec.honorUnlocks ?? {};
  if (!unlocks[id]) {
    if (honorAvailable(rec.honor ?? 0, unlocks) < reward.cost) return 'you need more Honor';
    await room._putAcct(account, { ...rec, honorUnlocks: { ...unlocks, [id]: proof } });
  }
  const latest = room._recs.get(account);
  room._sayTo(account, JSON.stringify({ t: 'social', k: 'honor-shop', honor: latest.honor ?? 0, unlocks: latest.honorUnlocks ?? {} }));
  return null;
}
