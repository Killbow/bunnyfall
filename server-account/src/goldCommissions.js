// @ts-check
// Commissions paid in gold (RP16, vertical slice D; decision D-8: settled by the service, never by a client). Posting
// takes the pay from the poster's realm record into the row's escrow in one batch; filling moves a piece the crafter
// made out of their record to the poster as a market delivery, and pays the crafter (less the market tax) by a post
// letter carrying gold; a withdrawn, declined or expired commission is refunded by a gold letter, once. The Imperial
// Argents commissions in writs.js are a separate table and are unchanged. Routes: routes/goldCommissionRoutes.js.
import { accountKind, mintId, overRate, displayName } from './accounts.js';
import { realmActFirst, prepareRealmRecord, dropIfUnnamed, recordMovedOf, dropObjects, mustChange } from './realm.js';
import { prepareCraftedPiece } from './craftedPiece.js';
import { CHAR_ID_RE } from './service.js';
import { payFromSave } from '../../src/net/realmGoldLaw.js';
import { regionOk } from '../../src/net/nodeLaw.js';
import { HANDLE_RE } from '../../src/net/handleShape.js';
import { saleTax, provenanceOk, WEAR_WHOLE, wearOf } from '../../src/net/marketLaw.js';
import {
  WRIT_S, WRIT_RID_RE, WRIT_ID_RE, WRIT_POSTS_MAX, WRIT_OPS_MAX, WRIT_WINDOW_S, COMMISSIONS_MAX, COMMISSIONS_FOR_MAX,
  commissionPayOk, commissionable, commissionQualityOk, commissionFilledBy,
} from '../../src/net/writLaw.js';
import { recipeById } from '../../src/net/recipeLaw.js';

export const GOLD_COMMISSION_ROUTES = Object.freeze(['/v1/commission/gold/post', '/v1/commission/gold/fill', '/v1/commission/gold/withdraw',
  '/v1/commission/gold/decline', '/v1/commission/gold/mine']);
export const GOLD_COMMISSION_STATUS = Object.freeze({ 'no-writ': 404, 'writ-gone': 409, 'commission-not-yours': 403, 'writ-rate': 429,
  'commissions-max': 409, 'commissions-crafter-max': 409, 'realm-gold': 409, 'prof-need-account': 403 });
const SETTLE_MAX = 20;

const ROW = `SELECT c.*, pp.handle AS poster_handle, cp.handle AS crafter_handle FROM gold_commissions c
  JOIN players pp ON pp.id = c.poster LEFT JOIN players cp ON cp.id = c.crafter`;
const viewOf = (/** @type {any} */ c, /** @type {string} */ me) => ({
  id: c.id, kind: 'commission', currency: 'gold', region: Number(c.region), recipe: c.recipe, quality: c.quality == null ? null : Number(c.quality),
  pay: Number(c.pay), poster: c.poster_handle ?? null, crafter: c.crafter_handle ?? null, at: Number(c.at), expiresAt: Number(c.expires_at),
  state: c.state, mine: c.poster === me, forMe: c.crafter != null && c.crafter === me, returned: Number(c.returned) === 1,
  ...(c.provenance ? { provenance: c.provenance } : {}),
});
const oneOf = async (/** @type {any} */ db, /** @type {string} */ id, /** @type {string} */ me) => {
  const c = await db.prepare(`${ROW} WHERE c.id = ?1`).bind(id).first();
  return c ? viewOf(c, me) : null;
};
function asks(/** @type {any} */ player, /** @type {any} */ b, { needChar = true, needRid = true } = {}) {
  if (accountKind(player) !== 'linked') return 'prof-need-account';
  if (needChar && (typeof b.character !== 'string' || !CHAR_ID_RE.test(b.character))) return 'prof-character';
  if (needRid && (typeof b.rid !== 'string' || !WRIT_RID_RE.test(b.rid))) return 'prof-rid';
  return null;
}
const letter = (/** @type {any} */ db, /** @type {string} */ id, /** @type {string} */ to, /** @type {string} */ batch, /** @type {string} */ subject, /** @type {string} */ body,
  /** @type {string} */ amountSql, /** @type {string} */ where, /** @type {any[]} */ binds, /** @type {number} */ nowS) =>
  db.prepare(`INSERT OR IGNORE INTO server_post (id, to_id, batch, sender, subject, body, item, gold, sent_at)
    SELECT ?1, ${to}, ?2, 'The counting-house', ?3, ?4, NULL, ${amountSql}, ?5 FROM gold_commissions WHERE ${where}`).bind(id, batch, subject, body, nowS, ...binds);

/** Refund letters for closed commissions not yet returned; each once, by a letter id made from the commission's. */
function refundSteps(/** @type {any} */ db, /** @type {string} */ cid, /** @type {number} */ nowS) {
  return [
    letter(db, `gcr${cid}`.slice(0, 40), 'poster', `gcom-return-${cid}`, 'Your commission\'s gold', 'A commission you posted was not filled. Its gold is returned with this letter.',
      'pay', "id = ?6 AND state IN ('withdrawn', 'declined', 'expired') AND returned = 0", [cid], nowS),
    db.prepare(`UPDATE gold_commissions SET returned = 1 WHERE id = ?1 AND returned = 0 AND state IN ('withdrawn', 'declined', 'expired')
      AND EXISTS (SELECT 1 FROM server_post WHERE id = ?2)`).bind(cid, `gcr${cid}`.slice(0, 40)),
  ];
}

/** Expires and declines what is due for this account, then sends any refund still owed. */
async function settle(/** @type {any} */ db, /** @type {string} */ me, /** @type {number} */ nowS) {
  await db.batch([
    db.prepare(`UPDATE gold_commissions SET state = 'expired', closed_at = ?2 WHERE (poster = ?1 OR crafter = ?1) AND state = 'open' AND expires_at <= ?2`).bind(me, nowS),
    db.prepare(`UPDATE gold_commissions SET state = 'declined', closed_at = ?2 WHERE poster = ?1 AND state = 'open' AND crafter IS NULL`).bind(me, nowS),
  ]);
  const { results = [] } = await db.prepare(`SELECT id FROM gold_commissions WHERE poster = ?1 AND returned = 0 AND state IN ('withdrawn', 'declined', 'expired')
    ORDER BY closed_at LIMIT ${SETTLE_MAX}`).bind(me).all();
  for (const r of results) await db.batch(refundSteps(db, r.id, nowS));
}

/** Posts a commission for a named crafter, its gold taken from the poster's purse now. */
export async function postGoldCommission(ctx, player, b = {}) {
  const { db, bucket, nowS, rand } = ctx;
  const why = asks(player, b);
  if (why) return { error: why };
  const me = player.id;
  const prior = await db.prepare('SELECT id FROM gold_commissions WHERE poster = ?1 AND rid = ?2').bind(me, b.rid).first();
  if (prior) return { ok: true, repeat: true, commission: await oneOf(db, prior.id, me) };
  const side = await realmActFirst(db, me, b.character, b.realm ?? null);
  if (side.error) return side;
  if (!side.at) return { error: 'realm-needed' };
  if (!regionOk(b.region)) return { error: 'bad-region' };
  if (!commissionable(b.recipe)) return { error: 'commission-recipe' };
  const quality = b.quality ?? null;
  if (!commissionQualityOk(b.recipe, quality)) return { error: 'bad-quality' };
  if (!commissionPayOk(b.pay)) return { error: 'bad-pay' };
  const name = typeof b.crafter === 'string' ? b.crafter.trim() : '';
  const crafter = HANDLE_RE.test(name) ? await db.prepare('SELECT id FROM players WHERE handle_lc = ?1').bind(name.toLowerCase()).first() : null;
  if (!crafter) return { error: 'commission-crafter' };
  if (crafter.id === me) return { error: 'commission-self' };
  if (await overRate(ctx, `writ-post:${me}`, WRIT_POSTS_MAX, WRIT_WINDOW_S)) return { error: 'writ-rate' };
  await settle(db, me, nowS);
  const prep = await prepareRealmRecord(ctx, me, side.at, (save) => (payFromSave(save, b.pay, b.region) ? null : 'realm-gold'), { outbound: true });
  if ('error' in prep) return prep;
  const id = mintId(rand), nonce = mintId(rand);
  try {
    await db.batch([
      db.prepare(`INSERT INTO gold_commissions (id, poster, poster_char, crafter, region, recipe, quality, pay, at, expires_at, rid, n)
        SELECT ?3, ?1, ?2, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
        WHERE (SELECT COUNT(*) FROM gold_commissions WHERE poster = ?1 AND state = 'open' AND expires_at > ?9) < ?13
          AND (SELECT COUNT(*) FROM gold_commissions WHERE crafter = ?4 AND state = 'open' AND expires_at > ?9) < ?14`)
        .bind(me, b.character, id, crafter.id, b.region, b.recipe, quality, b.pay, nowS, nowS + WRIT_S, b.rid, nonce, COMMISSIONS_MAX, COMMISSIONS_FOR_MAX),
      mustChange(db),
      ...prep.steps,
    ]);
  } catch {
    await dropIfUnnamed(db, bucket, me, side.at.id, prep.key);
    const landed = await db.prepare('SELECT id FROM gold_commissions WHERE poster = ?1 AND rid = ?2').bind(me, b.rid).first();
    if (landed) return { ok: true, repeat: true, commission: await oneOf(db, landed.id, me) };
    const moved = await recordMovedOf(db, me, side.at);
    if (moved) return moved;
    const mine = await db.prepare("SELECT COUNT(*) AS n FROM gold_commissions WHERE poster = ?1 AND state = 'open' AND expires_at > ?2").bind(me, nowS).first();
    return { error: Number(mine?.n ?? 0) >= COMMISSIONS_MAX ? 'commissions-max' : 'commissions-crafter-max' };
  }
  await dropObjects(bucket, [prep.prev]);
  return { ok: true, commission: await oneOf(db, id, me), realm: { seq: prep.seq } };
}

/** The named crafter hands over a whole piece they made; it reaches the poster as a delivery, and the pay as a letter. */
export async function fillGoldCommission(ctx, player, b = {}) {
  const { db, bucket, nowS, rand } = ctx;
  const why = asks(player, b);
  if (why) return { error: why };
  const me = player.id;
  const priorOf = () => db.prepare('SELECT id FROM gold_commissions WHERE crafter = ?1 AND fill_rid = ?2').bind(me, b.rid).first();
  const prior = await priorOf();
  if (prior) return { ok: true, repeat: true, commission: await oneOf(db, prior.id, me) };
  const side = await realmActFirst(db, me, b.character, b.realm ?? null);
  if (side.error) return side;
  if (!side.at) return { error: 'realm-needed' };
  if (typeof b.commission !== 'string' || !WRIT_ID_RE.test(b.commission)) return { error: 'no-writ' };
  if (!provenanceOk(b.provenance)) return { error: 'bad-provenance' };
  if (await overRate(ctx, `writ:${me}`, WRIT_OPS_MAX, WRIT_WINDOW_S)) return { error: 'writ-rate' };
  const c = await db.prepare('SELECT * FROM gold_commissions WHERE id = ?1').bind(b.commission).first();
  if (!c) return { error: 'no-writ' };
  if (c.crafter !== me) return { error: 'commission-not-yours' };
  if (c.state !== 'open' || Number(c.expires_at) <= nowS) return { error: 'writ-gone' };
  if (Number(c.region) !== b.region) return { error: 'commission-elsewhere' };
  const p = await db.prepare('SELECT recipe, quality, owner, listed FROM products WHERE provenance = ?1').bind(b.provenance).first();
  if (!p || p.owner !== me) return { error: 'market-not-yours' };
  if (!(await db.prepare('SELECT 1 AS y FROM prof_crafts WHERE player = ?1 AND (provenance = ?2 OR provenance2 = ?2)').bind(me, b.provenance).first())) return { error: 'commission-not-made' };
  if (!commissionFilledBy({ recipe: c.recipe, quality: c.quality == null ? null : Number(c.quality) }, { recipe: p.recipe, quality: Number(p.quality) })) return { error: 'commission-piece' };
  const prep = await prepareCraftedPiece(ctx, me, side.at, b.provenance, false, (moved) => (wearOf(moved) === WEAR_WHOLE ? null : 'commission-worn'));
  if (prep.error) return prep;
  const tax = saleTax(Number(c.pay)), nonce = mintId(rand), postId = mintId(rand);
  const what = recipeById(c.recipe)?.name ?? 'piece';
  const posterName = (await db.prepare('SELECT handle, guest_name FROM players WHERE id = ?1').bind(c.poster).first()) ?? {};
  try {
    await db.batch([
      db.prepare(`UPDATE gold_commissions SET state = 'filled', closed_at = ?3, provenance = ?4, filled_char = ?5, tax = ?6, fill_rid = ?7, fn = ?8
        WHERE id = ?1 AND crafter = ?2 AND state = 'open' AND expires_at > ?3
          AND EXISTS (SELECT 1 FROM products p WHERE p.provenance = ?4 AND p.owner = ?2 AND p.listed = 0)
          AND EXISTS (SELECT 1 FROM prof_crafts WHERE player = ?2 AND (provenance = ?4 OR provenance2 = ?4))
          AND NOT EXISTS (SELECT 1 FROM market_listings WHERE provenance = ?4 AND state = 'open')
          AND NOT EXISTS (SELECT 1 FROM market_auctions WHERE provenance = ?4 AND state = 'open')
          AND NOT EXISTS (SELECT 1 FROM market_deliveries WHERE provenance = ?4 AND collected = 0)
          AND NOT EXISTS (SELECT 1 FROM home_decor WHERE json_extract(item, '$.pv') = ?4)`)
        .bind(c.id, me, nowS, b.provenance, b.character, tax, b.rid, nonce),
      mustChange(db),
      ...prep.steps,
      db.prepare(`UPDATE products SET credited = 0, owner = (SELECT poster FROM gold_commissions WHERE id = ?1 AND fn = ?2), listed = 0, bought_with = 'gold', handed_to = NULL
        WHERE provenance = (SELECT provenance FROM gold_commissions WHERE id = ?1 AND fn = ?2)`).bind(c.id, nonce),
      db.prepare(`INSERT INTO market_deliveries (id, player, char_id, provenance, wear, why, from_region, arrives_at, at)
        SELECT id, poster, poster_char, provenance, ?3, 'bought', region, ?4, ?4 FROM gold_commissions WHERE id = ?1 AND fn = ?2`).bind(c.id, nonce, WEAR_WHOLE, nowS),
      letter(db, postId, 'crafter', `gcom-pay-${c.id}`, 'Payment for a commission', `${displayName(posterName) || 'Your patron'} paid for the ${what} you made. Claim the gold with a character.`,
        'pay - tax', 'id = ?6 AND fn = ?7 AND pay - tax > 0', [c.id, nonce], nowS),
    ]);
  } catch {
    await dropIfUnnamed(db, bucket, me, side.at.id, prep.key);
    const landed = await priorOf();
    if (landed) return { ok: true, repeat: true, commission: await oneOf(db, landed.id, me) };
    const moved = await recordMovedOf(db, me, side.at);
    if (moved) return moved;
    return { error: 'writ-gone' };
  }
  await dropObjects(bucket, [prep.prev]);
  return { ok: true, commission: await oneOf(db, c.id, me), paid: Number(c.pay) - tax, realm: { seq: prep.seq } };
}

async function close(/** @type {any} */ ctx, /** @type {any} */ player, /** @type {any} */ b, /** @type {'withdrawn'|'declined'} */ how) {
  const { db, nowS } = ctx;
  const why = asks(player, b, { needChar: false, needRid: false });
  if (why) return { error: why };
  if (typeof b.commission !== 'string' || !WRIT_ID_RE.test(b.commission)) return { error: 'no-writ' };
  const me = player.id, col = how === 'withdrawn' ? 'poster' : 'crafter';
  const c = await db.prepare('SELECT * FROM gold_commissions WHERE id = ?1').bind(b.commission).first();
  if (!c || c[col] !== me) return { error: 'no-writ' };
  if (c.state !== how && c.state !== 'open') return { error: 'writ-gone' };
  if (await overRate(ctx, `writ:${me}`, WRIT_OPS_MAX, WRIT_WINDOW_S)) return { error: 'writ-rate' };
  await db.batch([
    db.prepare(`UPDATE gold_commissions SET state = ?3, closed_at = ?4 WHERE id = ?1 AND ${col} = ?2 AND state = 'open'`).bind(c.id, me, how, nowS),
    ...refundSteps(db, c.id, nowS),
  ]);
  const now = await oneOf(db, c.id, me);
  return now?.state === how ? { ok: true, commission: now } : { error: 'writ-gone' };
}
export const withdrawGoldCommission = (/** @type {any} */ ctx, /** @type {any} */ player, b = {}) => close(ctx, player, b, 'withdrawn');
export const declineGoldCommission = (/** @type {any} */ ctx, /** @type {any} */ player, b = {}) => close(ctx, player, b, 'declined');

/** The commissions this account posted and those named for it, after settling what is due. */
export async function myGoldCommissions({ db, nowS }, player) {
  if (accountKind(player) !== 'linked') return { error: 'prof-need-account' };
  await settle(db, player.id, nowS);
  const { results = [] } = await db.prepare(`${ROW} WHERE (c.poster = ?1 OR c.crafter = ?1) AND (c.state = 'open' OR c.closed_at > ?2) ORDER BY c.at DESC LIMIT 50`)
    .bind(player.id, nowS - WRIT_S).all();
  return { ok: true, commissions: results.map((/** @type {any} */ c) => viewOf(c, player.id)) };
}

/** For the work board (writs.js writBoard): the region's gold commissions for named crafters, and the asker's own, with
 * the pieces the asker could fill theirs with. @param {any} db @param {string} me @param {number} region @param {number} nowS */
export async function goldBoardOf(db, me, region, nowS) {
  await settle(db, me, nowS);
  const { results: asked = [] } = await db.prepare(`${ROW} WHERE c.region = ?1 AND c.state = 'open' AND c.expires_at > ?2 AND c.crafter IS NOT NULL
    ORDER BY c.expires_at LIMIT 50`).bind(region, nowS).all();
  const { results: mine = [] } = await db.prepare(`${ROW} WHERE (c.poster = ?1 OR c.crafter = ?1) AND (c.state = 'open' OR c.closed_at > ?2)
    ORDER BY c.at DESC LIMIT 50`).bind(me, nowS - WRIT_S).all();
  const { results: fits = [] } = await db.prepare(`SELECT c.id AS commission, p.provenance, p.quality FROM gold_commissions c
      JOIN products p ON p.owner = ?1 AND p.listed = 0 AND p.recipe = c.recipe AND (c.quality IS NULL OR p.quality >= c.quality)
    WHERE c.crafter = ?1 AND c.region = ?2 AND c.state = 'open' AND c.expires_at > ?3
      AND EXISTS (SELECT 1 FROM prof_crafts WHERE player = ?1 AND (provenance = p.provenance OR provenance2 = p.provenance))
      AND NOT EXISTS (SELECT 1 FROM market_listings WHERE provenance = p.provenance AND state = 'open')
      AND NOT EXISTS (SELECT 1 FROM market_auctions WHERE provenance = p.provenance AND state = 'open')
      AND NOT EXISTS (SELECT 1 FROM market_deliveries WHERE provenance = p.provenance AND collected = 0)
      AND NOT EXISTS (SELECT 1 FROM home_decor WHERE json_extract(item, '$.pv') = p.provenance)
    ORDER BY p.quality, p.provenance LIMIT 200`).bind(me, region, nowS).all();
  const eligible = new Map();
  for (const r of fits) eligible.set(r.commission, [...(eligible.get(r.commission) ?? []), { provenance: r.provenance, quality: Number(r.quality) }]);
  const view = (/** @type {any} */ c) => ({ ...viewOf(c, me), ...(c.crafter === me && Number(c.region) === region && c.state === 'open' ? { eligible: eligible.get(c.id) ?? [] } : {}) });
  return { asked: asked.map(view), mine: mine.map(view) };
}
