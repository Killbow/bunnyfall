// @ts-check
// BUNNYFALL: the House of Spiders' web (src/net/callingLaw.js, the Open Web), read by the Company view (guilds.js) and
// the calling routes (callings.js). Kept apart so neither imports the other.
import { seatWeekOf } from '../../src/net/townSeatLaw.js';
import { WEB_WEEKS, WEB_THREAD_XP, WEB_THREADS_SHOWN } from '../../src/net/callingLaw.js';

/** The House of Spiders' threads: the regions where members earned Renown XP in the last WEB_WEEKS seat weeks. */
export async function webOf(db, guildId, nowS) {
  const week = seatWeekOf(nowS * 1000);
  const r = await db.prepare(`SELECT region, SUM(xp) AS xp FROM company_territory WHERE guild_id = ?1 AND week > ?2 AND week <= ?3
    GROUP BY region HAVING SUM(xp) >= ?4 ORDER BY SUM(xp) DESC LIMIT ?5`).bind(guildId, week - WEB_WEEKS, week, WEB_THREAD_XP, WEB_THREADS_SHOWN).all();
  return (r?.results ?? []).map((x) => ({ region: Number(x.region), xp: Number(x.xp) }));
}

