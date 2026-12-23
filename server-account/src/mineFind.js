// BUNNYFALL (2026-12-12, mine situations): A FIND, PAID - the account service's half of a cavern situation's share
// (src/net/mine/mineSituations.js). The relay signed a receipt for the account that took it (src/net/mine/
// mineFindReceipt.js); this verifies it with the relay's public half (the gate's key, as a haul's), checks the find
// is the one that mine's reset rolls, keeps it once per account per find (`mine_finds`, migration 0265) and pays: ore
// to the claiming character (the best its mining rank opens at the find's depth tier, as Vaskarra's hoard), Survey
// Seals to the account, and mining XP. The deep's beast also rolls for a mech part, at Vaskarra's chance (2026-12-23).
import { verifyFindReceipt, findReceiptId } from '../../src/net/mine/mineFindReceipt.js';
import { mineSituation, MINE_FIND_KINDS, MINE_FIND_PAY } from '../../src/net/mine/mineSituations.js';
import { mineIsCavern } from '../../src/net/mine/mineResets.js';
import { STORES_MAX, PROF_XP_MAX, rankOfXp } from '../../src/net/professionLaw.js';
import { widowOreOf, WIDOW_MECH_CHANCE } from './mineWidow.js';
import { asks, shut } from './profShared.js';

/**
 * @param {{ db: any, nowS: number, subtle: SubtleCrypto, rand?: (b: Uint32Array) => Uint32Array }} ctx
 * @param {any} player
 * @param {any} env
 * @param {{ receipt?: unknown, character?: unknown }} body
 * @param {CryptoKey|null} publicKey
 */
export async function claimMineFind(ctx, player, env, body, publicKey) {
  const { db, nowS, subtle } = ctx;
  const refused = asks(player, { character: body?.character, rid: null, needRid: false }) ?? shut(player, env);
  if (refused) return refused;
  if (!publicKey) return { error: 'no-gate-key' };
  const v = await verifyFindReceipt(body.receipt, publicKey, { subtle, nowS });
  if (!v.ok) return { error: 'receipt', why: v.why };
  const c = v.claims, character = /** @type {string} */ (body.character), kind = MINE_FIND_KINDS[c.k];
  if (c.u !== player.id) return { error: 'not-yours' };
  // a situation's share only where that mine's reset rolls it; the deep's beast may wake in any cavern
  if (kind === 'beast' ? !mineIsCavern(c.z) : mineSituation(c.m, c.z) !== kind) return { error: 'receipt', why: 'kind' };
  const id = findReceiptId(c);
  if (await db.prepare('SELECT 1 AS x FROM mine_finds WHERE id = ?1').bind(id).first()) return { paid: 0, why: 'claimed' };
  const pay = MINE_FIND_PAY[/** @type {keyof typeof MINE_FIND_PAY} */ (kind)];
  const track = await db.prepare("SELECT xp FROM prof_tracks WHERE player = ?1 AND char_id = ?2 AND profession = 'mining'").bind(player.id, character).first();
  const ore = pay.ore > 0 ? widowOreOf(rankOfXp(Number(track?.xp ?? 0)), c.d, null) : null;
  // the beast's mech part: the service's own roll, as Vaskarra's (ctx.rand fills bytes, never a 0..1 function)
  let mech = 0;
  if (kind === 'beast') {
    const word = new Uint32Array(1);
    (ctx.rand ?? ((/** @type {Uint32Array} */ b) => crypto.getRandomValues(b)))(word);
    mech = word[0] / 4294967296 < WIDOW_MECH_CHANCE ? 1 : 0;
  }
  const nonce = crypto.randomUUID();
  // the row decides (INSERT OR IGNORE); the Stores, the Seals, the XP and a mech part pay only where this request's row took
  const [took] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO mine_finds (id, player, char_id, at, nonce) VALUES (?1, ?2, ?3, ?4, ?5)').bind(id, player.id, character, nowS, nonce),
    db.prepare(`INSERT INTO prof_stores (player, char_id, material, origin, qty)
      SELECT player, char_id, ?4, 'own', ?5 FROM mine_finds WHERE id = ?1 AND player = ?2 AND nonce = ?3 AND ?5 > 0
      ON CONFLICT (player, char_id, material, origin) DO UPDATE SET qty = MIN(?6, prof_stores.qty + excluded.qty)`).bind(id, player.id, nonce, ore ?? 'metal:iron', ore ? pay.ore : 0, STORES_MAX),
    db.prepare(`INSERT INTO prof_tracks (player, char_id, profession, xp, updated_at)
      SELECT player, char_id, 'mining', MIN(?4, ?5), ?6 FROM mine_finds WHERE id = ?1 AND player = ?2 AND nonce = ?3
      ON CONFLICT (player, char_id, profession) DO UPDATE SET xp = MIN(?4, prof_tracks.xp + excluded.xp), updated_at = excluded.updated_at`).bind(id, player.id, nonce, PROF_XP_MAX, pay.xp, nowS),
    db.prepare(`UPDATE players SET society_seals = society_seals + ?4
      WHERE id = ?2 AND EXISTS (SELECT 1 FROM mine_finds WHERE id = ?1 AND player = ?2 AND nonce = ?3)`).bind(id, player.id, nonce, pay.seals),
    db.prepare(`INSERT INTO mine_mech_parts (player, char_id, parts)
      SELECT player, char_id, 1 FROM mine_finds WHERE id = ?1 AND player = ?2 AND nonce = ?3 AND ?4 > 0
      ON CONFLICT (player, char_id) DO UPDATE SET parts = mine_mech_parts.parts + 1`).bind(id, player.id, nonce, mech),
  ]);
  if (!took?.meta?.changes) return { paid: 0, why: 'claimed' };
  return { paid: ore ? pay.ore : 0, ore, seals: pay.seals, xp: pay.xp, kind, mech };
}
