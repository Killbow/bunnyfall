// @ts-check
// Bard tips (decision D-9; the law is src/net/tipLaw.js). The tip leaves the tipper's realm record and lands in a post
// letter to the bard in one batch, keyed by the tipper's request id, so a lost answer asked again never pays twice.
// The bard claims the letter into their own character (post.js), so their record is never changed under them.
import { realmActFirst, prepareRealmRecord, dropIfUnnamed, recordMovedOf, dropObjects } from './realm.js';
import { mintId, displayName } from './accounts.js';
import { payFromSave } from '../../src/net/realmGoldLaw.js';
import { regionOk } from '../../src/net/nodeLaw.js';
import { tipAmountOk, TIP_DAY_MAX, TIP_RID_RE } from '../../src/net/tipLaw.js';
import { servesAt } from './venues.js';
import { maskText } from '../../src/net/nameFilter.js';

export const TIP_ROUTES = Object.freeze(['/v1/tavern/tip']);
const DAY_S = 86400;

const priorOf = (/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ rid) =>
  db.prepare('SELECT gold FROM tavern_tips WHERE player = ?1 AND rid = ?2').bind(player, rid).first();

async function venueNamed(/** @type {any} */ db, /** @type {any} */ venue, /** @type {string} */ to) {
  if (!(await servesAt(db, venue, to))) return null;
  const row = await db.prepare('SELECT name FROM venues WHERE map_id = ?1 AND building_key = ?2').bind(venue.mapId, venue.buildingKey).first();
  return row ? maskText(String(row.name)) : null;
}

/** @param {any} ctx @param {any} player @param {any} body */
export async function tipBard(ctx, player, { character, realm = null, to, gold, rid, region = null, venue = null } = {}) {
  const { db, bucket, nowS, rand } = ctx;
  const side = await realmActFirst(db, player.id, character, realm);
  if (side.error) return side;
  if (!side.at) return { error: 'tip-realm' };
  if (typeof rid !== 'string' || !TIP_RID_RE.test(rid)) return { error: 'body' };
  const prior = await priorOf(db, player.id, rid);
  if (prior) return { ok: true, repeat: true, gold: Number(prior.gold) };
  if (!tipAmountOk(gold)) return { error: 'tip-amount' };
  if (typeof to !== 'string' || !to || to === player.id) return { error: 'tip-to' };
  const bard = await db.prepare('SELECT id, handle FROM players WHERE id = ?1').bind(to).first();
  if (!bard?.handle) return { error: 'tip-to' };
  // A tip for service at a venue (RP15) names it, so the letter says where; only its owner or staff take one.
  const at = venue == null ? null : await venueNamed(db, venue, to);
  if (venue != null && !at) return { error: 'tip-to' };
  const sent = await db.prepare('SELECT COUNT(*) AS n FROM tavern_tips WHERE player = ?1 AND at > ?2').bind(player.id, nowS - DAY_S).first();
  if ((sent?.n ?? 0) >= TIP_DAY_MAX) return { error: 'tip-rate' };
  const reg = regionOk(region) ? region : null;
  const prep = await prepareRealmRecord(ctx, player.id, side.at, (save) => (payFromSave(save, gold, reg) ? null : 'realm-gold'), { outbound: true });
  if ('error' in prep) return prep;
  const postId = mintId(rand);
  const name = displayName(player).slice(0, 40) || 'A listener';
  try {
    await db.batch([
      ...prep.steps,
      db.prepare('INSERT INTO tavern_tips (player, rid, char_id, to_id, gold, post_id, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
        .bind(player.id, rid, side.at.id, to, gold, postId, nowS),
      db.prepare('INSERT INTO server_post (id, to_id, batch, sender, subject, body, item, gold, sent_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL, ?7, ?8)')
        .bind(postId, to, `tip-${rid}`, name, at ? 'A tip for your service' : 'A tip for your playing',
          `${name} tipped you ${gold} gold for your ${at ? `service at ${at}` : 'playing'}. Claim it with a character to put it in their purse.`, gold, nowS),
    ]);
  } catch {
    await dropIfUnnamed(db, bucket, player.id, side.at.id, prep.key);
    const landed = await priorOf(db, player.id, rid);
    if (landed) return { ok: true, repeat: true, gold: Number(landed.gold) };
    const moved = await recordMovedOf(db, player.id, side.at);
    if (moved) return moved;
    return { error: 'tip-failed' };
  }
  await dropObjects(bucket, [prep.prev]);
  return { ok: true, gold, realm: { seq: prep.seq } };
}
