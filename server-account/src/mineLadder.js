// BUNNYFALL (2026-12-04, kit ladder): THE MINING SOCIETY'S UPGRADES SOLD (docs/archive/superpowers/specs/2026-12-04-kit-ladder-
// design.md; the law is src/net/mine/mineLadder.js). A character holds one rung of four (`mine_ladder`); the next is
// bought with the Stores' own ore in one batch: the rung moved from the one before (so a second click is refused) and
// each ore taken where the Stores hold it, or nothing at all. The rung reaches the relay on the identity token (`mk`).
import { MINE_LADDER, MINE_LADDER_TOP, ladderRefused, ladderRung } from '../../src/net/mine/mineLadder.js';
import { contentOn } from '../../src/mods/contentOff.js';
import { charOk } from './profShared.js';
import { mustChange } from './realm.js';

const registered = (/** @type {any} */ player) => typeof player?.handle === 'string' && player.handle.length > 0;

/** The rung a character holds (0 when none). */
export async function mineLadderOf(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const row = await db.prepare('SELECT rung FROM mine_ladder WHERE player = ?1 AND char_id = ?2').bind(player, character).first();
  return ladderRung(Number(row?.rung ?? 0));
}

/** The Stores' own ore of a character, by ore. */
async function ownOres(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const { results = [] } = await db.prepare("SELECT material, qty FROM prof_stores WHERE player = ?1 AND char_id = ?2 AND origin = 'own'").bind(player, character).all();
  const out = new Map(results.map((/** @type {any} */ r) => [r.material, Number(r.qty)]));
  return (/** @type {string} */ ore) => out.get(ore) ?? 0;
}

const LADDER_ORES = [...new Set(MINE_LADDER.flatMap((r) => r.cost.map((c) => c.ore)))];
/** The Stores' own ore of every kind the ladder asks for, for the desk to show which rung it can pay for. */
export async function mineLadderOres(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const own = await ownOres(db, player, character);
  return Object.fromEntries(LADDER_ORES.map((ore) => [ore, own(ore)]));
}

/**
 * The next rung bought: `{ character, rung }` (the rung being bought).
 * @returns {Promise<{ ok: true, ladder: number } | { error: string }>}
 */
export async function mineLadderBuy({ db }, /** @type {any} */ player, /** @type {any} */ body = {}) {
  if (!registered(player)) return { error: 'need-account' };
  const { character, rung } = body ?? {};
  if (!charOk(character) || !Number.isSafeInteger(rung)) return { error: 'bad' };
  if (!contentOn('kitLadder')) return { error: 'ladder-off' };
  const held = await mineLadderOf(db, player.id, character);
  const why = ladderRefused(rung, held, await ownOres(db, player.id, character));
  if (why) return { error: why };
  const cost = MINE_LADDER[rung - 1].cost;
  try {
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO mine_ladder (player, char_id, rung) VALUES (?1, ?2, 0)').bind(player.id, character),
      db.prepare('UPDATE mine_ladder SET rung = ?3 WHERE player = ?1 AND char_id = ?2 AND rung = ?3 - 1').bind(player.id, character, rung),
      mustChange(db),
      ...cost.flatMap((c) => [
        db.prepare("UPDATE prof_stores SET qty = qty - ?4 WHERE player = ?1 AND char_id = ?2 AND material = ?3 AND origin = 'own' AND qty >= ?4").bind(player.id, character, c.ore, c.n),
        mustChange(db),
      ]),
    ]);
  } catch {
    // the rung moved under us (a second click), or an ore was spent meanwhile
    const now = await mineLadderOf(db, player.id, character);
    return { error: now !== held ? (now >= MINE_LADDER_TOP ? 'ladder-top' : 'ladder-order') : 'ore-short' };
  }
  return { ok: true, ladder: rung };
}

/**
 * The rung for a character's identity token: `{ mk }` when it holds one (and the token names a realm character, `rc`
 * 1, with the switch on), else nothing.
 * @param {any} db @param {string} player @param {unknown} character @param {0|1|number} rc
 */
export async function mineLadderClaim(db, player, character, rc, on = contentOn('kitLadder')) {
  if (rc !== 1 || !on || !charOk(character)) return {};
  const mk = await mineLadderOf(db, player, /** @type {string} */ (character));
  return mk > 0 ? { mk } : {};
}
