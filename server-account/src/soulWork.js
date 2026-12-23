// @ts-check
// Soulbinder (Enchanting 100): the item maker runs in the page, so a Soulbinder's bind of a soul asks here for a signed
// stamp naming the piece's uid and the soul (src/net/soulStamp.js). The row keeps the stamp, the item law counts the
// soul SOULBINDER_PCT higher for it, and the realm checkpoint verifies the signature (verdict.js). Nothing is stored.
import { signingKey } from './signing.js';
import { asks, shut, trackRow } from './profShared.js';
import { specsAt, SOULBINDER } from '../../src/net/professionLaw.js';
import { mintSoulStamp } from '../../src/net/soulStamp.js';
import { ITEM_UID_RE } from '../../src/items/itemLaw.js';
import { enchantmentSettings } from '../../src/magic/enchantmentCatalogue.js';

export async function soulbindStamp(ctx, player, env, { character, uid, soul } = {}) {
  const { db, nowS, subtle } = ctx;
  const refused = asks(player, { character, rid: null, needRid: false });
  if (refused) return refused;
  if (typeof uid !== 'string' || !ITEM_UID_RE.test(uid)) return { error: 'bad-piece' };
  if (!Number.isInteger(soul) || !(enchantmentSettings('SoulBound', soul)?.enchantCost < 0)) return { error: 'prof-soul' };
  const closed = shut(player, env);
  if (closed) return closed;
  const row = await trackRow(db, player.id, character, 'enchanting');
  if (specsAt(row, nowS)[100] !== SOULBINDER) return { error: 'prof-soulbinder' };
  const stamp = await mintSoulStamp({ u: uid, p: soul, h: character }, await signingKey(env, subtle), { subtle, nowS });
  return { ok: true, stamp };
}
