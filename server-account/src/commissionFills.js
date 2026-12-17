// @ts-check
// RP17: the open commissions, in Imperial Argents (writs.js) and in gold (goldCommissions.js), that a piece just crafted
// could fill for its maker. The craft's answer carries them so the game can say so at once; filling still goes through
// the work board's own route and its checks.
/** @param {any} db @param {string} me @param {string} recipe @param {number} quality @param {number} nowS */
export async function commissionsFilledBy(db, me, recipe, quality, nowS) {
  if (typeof recipe !== 'string' || !Number.isInteger(quality)) return [];
  const one = (/** @type {string} */ table, /** @type {string} */ currency) => db.prepare(`SELECT c.id, c.region, c.pay, p.handle AS poster, '${currency}' AS currency
    FROM ${table} c JOIN players p ON p.id = c.poster
    WHERE c.crafter = ?1 AND c.recipe = ?2 AND (c.quality IS NULL OR c.quality <= ?3) AND c.state = 'open' AND c.expires_at > ?4
    ORDER BY c.expires_at LIMIT 5`).bind(me, recipe, quality, nowS);
  const [marks, gold] = await db.batch([one('commissions', 'argents'), one('gold_commissions', 'gold')]);
  return [...(marks?.results ?? []), ...(gold?.results ?? [])].map((/** @type {any} */ c) => ({
    id: c.id, region: Number(c.region), pay: Number(c.pay), poster: c.poster ?? null, currency: c.currency,
  }));
}
