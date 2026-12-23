// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S HOARD, PAID - the account service's half of her kill
// (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md, item 10 and "The mech part"). The relay signed a receipt for
// each account it paid (src/net/mine/mineWidowReceipt.js); this verifies it with the relay's public half (the gate's
// key, as a drill's haul), keeps it once per account per kill (`mine_widow_kills`, migration 0253) and pays the claiming
// character: ore from her parts, the best its mining rank opens in the den's depth table (doubled in a rich mine, whose
// own rich ore a master gets), mining XP, and on the service's own roll a mech part (`mine_mech_parts`).
import { verifyWidowReceipt, widowReceiptId } from '../../src/net/mine/mineWidowReceipt.js';
import { mineOresAt, mineRichOre } from '../../src/net/mine/mineDepthOres.js';
import { STORES_MAX, PROF_XP_MAX, rankOfXp, tierOpen, materialOf } from '../../src/net/professionLaw.js';
import { asks, shut } from './profShared.js';

export const WIDOW_ORE_BASE = 6;
export const WIDOW_ORE_PER_PART = 3;
export const WIDOW_XP_BASE = 150;
export const WIDOW_XP_PER_PART = 75;
// raised from 0.08 (2026-12-23): about one part in seven kills instead of one in twelve
export const WIDOW_MECH_CHANCE = 0.15;

/**
 * Her ore for a miner of `rank`: the highest-tier ore of the den's depth table (and a rich mine's own ore) the rank
 * opens; the first listed among equals.
 * @param {number} rank @param {number} d the den's depth tier @param {string|null} richOre
 */
export function widowOreOf(rank, d, richOre) {
  let best = 'metal:iron', top = 0;
  for (const ore of [...mineOresAt(d), ...(richOre ? [richOre] : [])]) {
    const tier = Number(materialOf(ore)?.tier ?? 0);
    if (tier > top && tierOpen(rank, tier)) { best = ore; top = tier; }
  }
  return best;
}

/**
 * @param {{ db: any, nowS: number, subtle: SubtleCrypto, rand?: (b: Uint32Array) => Uint32Array }} ctx
 * @param {any} player
 * @param {any} env
 * @param {{ receipt?: unknown, character?: unknown }} body
 * @param {CryptoKey|null} publicKey
 */
export async function claimMineWidow(ctx, player, env, body, publicKey) {
  const { db, nowS, subtle } = ctx;
  const refused = asks(player, { character: body?.character, rid: null, needRid: false }) ?? shut(player, env);
  if (refused) return refused;
  if (!publicKey) return { error: 'no-gate-key' };
  const v = await verifyWidowReceipt(body.receipt, publicKey, { subtle, nowS });
  if (!v.ok) return { error: 'receipt', why: v.why };
  const c = v.claims, character = /** @type {string} */ (body.character);
  if (c.u !== player.id) return { error: 'not-yours' };
  const id = widowReceiptId(c);
  if (await db.prepare('SELECT 1 AS x FROM mine_widow_kills WHERE id = ?1').bind(id).first()) return { paid: 0, why: 'claimed' };
  const track = await db.prepare("SELECT xp FROM prof_tracks WHERE player = ?1 AND char_id = ?2 AND profession = 'mining'").bind(player.id, character).first();
  const ore = widowOreOf(rankOfXp(Number(track?.xp ?? 0)), c.d, c.rich ? mineRichOre(c.m, c.z) : null);
  const qty = (WIDOW_ORE_BASE + WIDOW_ORE_PER_PART * c.p) * (c.rich ? 2 : 1), xp = WIDOW_XP_BASE + WIDOW_XP_PER_PART * c.p;
  // ctx.rand is the service's byte-filler (index.js: (b) => crypto.getRandomValues(b)), never a 0..1 function
  const word = new Uint32Array(1);
  (ctx.rand ?? ((/** @type {Uint32Array} */ b) => crypto.getRandomValues(b)))(word);
  const roll = word[0] / 4294967296;
  const mech = roll < WIDOW_MECH_CHANCE ? 1 : 0;
  const nonce = crypto.randomUUID();
  // the row decides (INSERT OR IGNORE); the Stores, the XP and the mech part pay only where this request's row took
  const [took] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO mine_widow_kills (id, player, char_id, at, nonce) VALUES (?1, ?2, ?3, ?4, ?5)').bind(id, player.id, character, nowS, nonce),
    db.prepare(`INSERT INTO prof_stores (player, char_id, material, origin, qty)
      SELECT player, char_id, ?4, 'own', ?5 FROM mine_widow_kills WHERE id = ?1 AND player = ?2 AND nonce = ?3
      ON CONFLICT (player, char_id, material, origin) DO UPDATE SET qty = MIN(?6, prof_stores.qty + excluded.qty)`).bind(id, player.id, nonce, ore, qty, STORES_MAX),
    db.prepare(`INSERT INTO prof_tracks (player, char_id, profession, xp, updated_at)
      SELECT player, char_id, 'mining', MIN(?4, ?5), ?6 FROM mine_widow_kills WHERE id = ?1 AND player = ?2 AND nonce = ?3
      ON CONFLICT (player, char_id, profession) DO UPDATE SET xp = MIN(?4, prof_tracks.xp + excluded.xp), updated_at = excluded.updated_at`).bind(id, player.id, nonce, PROF_XP_MAX, xp, nowS),
    db.prepare(`INSERT INTO mine_mech_parts (player, char_id, parts)
      SELECT player, char_id, 1 FROM mine_widow_kills WHERE id = ?1 AND player = ?2 AND nonce = ?3 AND ?4 > 0
      ON CONFLICT (player, char_id) DO UPDATE SET parts = mine_mech_parts.parts + 1`).bind(id, player.id, nonce, mech),
  ]);
  if (!took?.meta?.changes) return { paid: 0, why: 'claimed' };
  return { paid: qty, ore, xp, mech };
}
