// BUNNYFALL (2026-11-26, caverns): A DRILL'S HAUL, PAID - the account service's half of the drill (the spec's sections 5
// and 7). The relay signed what a drill's setter took from its hopper (src/net/mine/mineReceipt.js); this verifies the
// signature with the relay's public half (the gate's key, as the arena's receipts), checks the haul is the caller's,
// keeps it once (`mine_hauls`, migration 0221: one row a receipt, whoever carries it twice), and pays the ore into the
// character's Stores as its own. No cap on the day (2026-11-27, the owner: "remove the cap"; as the life skills' CAP-OFF).
import { verifyMineReceipt, mineReceiptId, mineReceiptOldId } from '../../src/net/mine/mineReceipt.js';
import { asks, shut } from './profShared.js';
import { STORES_MAX, PROF_XP_MAX } from '../../src/net/professionLaw.js';
import { drillHaulPaid } from '../../src/net/mine/mineHaulLaw.js';
import { firmStatsOf } from './firmament.js';
import { mineTraitKOf, mineTraitQty } from '../../src/net/mine/mineTraits.js';

/**
 * @param {{ db: any, nowS: number, subtle: SubtleCrypto }} ctx
 * @param {any} player
 * @param {any} env
 * @param {{ receipt?: unknown, character?: unknown }} body
 * @param {CryptoKey|null} publicKey
 */
export async function claimMineHaul(ctx, player, env, body, publicKey) {
  const { db, nowS, subtle } = ctx;
  const refused = asks(player, { character: body?.character, rid: null, needRid: false }) ?? shut(player, env);
  if (refused) return refused;
  if (!publicKey) return { error: 'no-gate-key' };
  const v = await verifyMineReceipt(body.receipt, publicKey, { subtle, nowS });
  if (!v.ok) return { error: 'receipt', why: v.why };
  const c = v.claims;
  if (c.u !== player.id) return { error: 'not-yours' };
  const day = Math.floor(nowS / 86400);
  // a haul banked before the taker joined the row's id is still this player's, and still banked
  if (await db.prepare('SELECT 1 AS x FROM mine_hauls WHERE id = ?1 AND player = ?2').bind(mineReceiptOldId(c), player.id).first()) return { paid: 0, why: 'claimed' };
  const n = c.n;
  if (!(n > 0)) return { paid: 0, why: 'claimed' };
  // the character's Firmament mining yield and XP apply as at a node
  const roll = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  const paid = drillHaulPaid(n, c.o, await firmStatsOf(db, player, env, body.character), roll), { xp } = paid;
  // BUNNYFALL (2026-12-12, mine traits): the mine's traits at the receipt's reset scale the ore, never the XP
  const yieldK = mineTraitKOf(c.m, c.z).yield;
  const qty = yieldK === 1 ? paid.qty : mineTraitQty(paid.qty, yieldK, crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296);
  const id = mineReceiptId(c), nonce = crypto.randomUUID();   // this request's own: the Stores' write pays only the row it made
  // the row and the Stores in one batch: the row's INSERT OR IGNORE decides, the Stores' write pays only where it took
  const [took] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO mine_hauls (id, player, char_id, ore, n, day, at, nonce) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)').bind(id, player.id, body.character, c.o, n, day, nowS, nonce),
    db.prepare(`INSERT INTO prof_stores (player, char_id, material, origin, qty)
      SELECT player, char_id, ore, 'own', ?5 FROM mine_hauls WHERE id = ?1 AND player = ?2 AND nonce = ?3
      ON CONFLICT (player, char_id, material, origin) DO UPDATE SET qty = MIN(?4, prof_stores.qty + excluded.qty)`).bind(id, player.id, nonce, STORES_MAX, qty),
    // a drill's mining XP, where this request's row took (the same nonce guard as the Stores)
    db.prepare(`INSERT INTO prof_tracks (player, char_id, profession, xp, updated_at)
      SELECT player, char_id, 'mining', MIN(?4, ?5), ?6 FROM mine_hauls WHERE id = ?1 AND player = ?2 AND nonce = ?3 AND ?5 > 0
      ON CONFLICT (player, char_id, profession) DO UPDATE SET xp = MIN(?4, prof_tracks.xp + excluded.xp), updated_at = excluded.updated_at`).bind(id, player.id, nonce, PROF_XP_MAX, xp, nowS),
  ]);
  if (!took?.meta?.changes) return { paid: 0, why: 'claimed' };
  return { paid: qty, ore: c.o, xp };
}
