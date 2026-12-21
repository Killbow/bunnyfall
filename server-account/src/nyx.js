// @ts-check
import { NYX_EXCHANGE_DAY_MAX, nyxExchangeDay, nyxExchangeRoom } from '../../src/net/nyxExchangeLaw.js';

export const NYX_FOUND_MAX = 5;

export async function nyxFound({ db, nowS }, player, body) {
  const n = Math.trunc(Number(body?.n));
  if (!player?.id || !(n >= 1 && n <= NYX_FOUND_MAX)) return { error: 'bad-nyx' };
  const row = await db.prepare('UPDATE players SET nyx_found = nyx_found + ?2, last_seen = ?3 WHERE id = ?1 RETURNING nyx_found, nyx_spent')
    .bind(player.id, n, nowS).first();
  return row ? { ok: true, found: row.nyx_found, spent: row.nyx_spent } : { error: 'bad-nyx' };
}

export async function nyxTotal({ db }, player) {
  const all = await db.prepare('SELECT COALESCE(SUM(nyx_found), 0) AS total, COALESCE(SUM(nyx_spent), 0) AS spent, COUNT(CASE WHEN nyx_found > 0 THEN 1 END) AS players FROM players').first();
  const mine = player?.id ? await db.prepare('SELECT nyx_found, nyx_spent FROM players WHERE id = ?').bind(player.id).first() : null;
  const shots = await db.prepare('SELECT nyx_bonus FROM cannon WHERE id = 1').first().catch(() => null);
  return { ok: true, total: (Number(all?.total) || 0) + (Number(shots?.nyx_bonus) || 0), spent: Number(all?.spent) || 0, players: Number(all?.players) || 0, mine: { found: Number(mine?.nyx_found) || 0, spent: Number(mine?.nyx_spent) || 0 } };
}

/**
 * Nyx's shard trade: the player spends `n` Dusk Tokens today (UTC), at most NYX_EXCHANGE_DAY_MAX, for Welkynd Shards.
 * The client spends the tokens and gives the shards only when this answers `given`. `n` 0 reads the day's count. The
 * day's row and the ledger (`nyx_spent`) move in one batch, the ledger only by this trade's own nonce, so a race or a
 * replay counts nothing twice.
 * @param {{ db: any, nowS: number }} ctx
 */
export async function nyxExchange({ db, nowS }, player, body) {
  const n = Math.trunc(Number(body?.n ?? 0));
  if (!player?.id || !(n >= 0 && n <= NYX_EXCHANGE_DAY_MAX)) return { error: 'bad-nyx' };
  const day = nyxExchangeDay(nowS);
  const read = async () => Number((await db.prepare('SELECT tokens FROM nyx_shard_day WHERE account = ? AND day = ?').bind(player.id, day).first())?.tokens) || 0;
  const before = await read();
  const want = nyxExchangeRoom(n, before);
  if (!n || !want) return { ok: true, given: 0, taken: before, max: NYX_EXCHANGE_DAY_MAX };
  const nonce = `nx-${crypto.randomUUID()}`;
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO nyx_shard_day (account, day, tokens, nonce) VALUES (?1, ?2, 0, \'\')').bind(player.id, day),
    db.prepare('UPDATE nyx_shard_day SET tokens = tokens + ?3, nonce = ?4 WHERE account = ?1 AND day = ?2 AND tokens + ?3 <= ?5').bind(player.id, day, want, nonce, NYX_EXCHANGE_DAY_MAX),
    db.prepare('UPDATE players SET nyx_spent = nyx_spent + ?2, last_seen = ?3 WHERE id = ?1 AND EXISTS (SELECT 1 FROM nyx_shard_day WHERE account = ?1 AND day = ?4 AND nonce = ?5)').bind(player.id, want, nowS, day, nonce),
  ]);
  const row = await db.prepare('SELECT tokens, nonce FROM nyx_shard_day WHERE account = ? AND day = ?').bind(player.id, day).first();
  const given = row?.nonce === nonce ? want : 0;
  return { ok: true, given, taken: Number(row?.tokens) || 0, max: NYX_EXCHANGE_DAY_MAX };
}
