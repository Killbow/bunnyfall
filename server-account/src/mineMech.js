// BUNNYFALL (2026-12-04, mech companion): A CHARACTER'S MECH BUILT AND UPGRADED (docs/archive/superpowers/specs/2026-12-04-
// mech-companion-design.md; the law is src/net/mine/mineMech.js). A character holds one step of eight (`mine_mech`);
// the next is bought with the Stores' own ore and, for the last two, its mech parts, in one batch: the step moved from
// the one before (so a second click is refused), each ore and the parts taken where held, or nothing at all.
import { MINE_MECH, MINE_MECH_TOP, mechOres, mechRefused, mechStep } from '../../src/net/mine/mineMech.js';
import { contentOn } from '../../src/mods/contentOff.js';
import { charOk } from './profShared.js';
import { mustChange } from './realm.js';

const registered = (/** @type {any} */ player) => typeof player?.handle === 'string' && player.handle.length > 0;

/** The step a character's mech is built to (0 when none). */
export async function mineMechOf(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const row = await db.prepare('SELECT step FROM mine_mech WHERE player = ?1 AND char_id = ?2').bind(player, character).first();
  return mechStep(Number(row?.step ?? 0));
}

/** A character's mech parts. */
export async function mineMechParts(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const row = await db.prepare('SELECT parts FROM mine_mech_parts WHERE player = ?1 AND char_id = ?2').bind(player, character).first();
  return Math.max(0, Number(row?.parts ?? 0) || 0);
}

async function ownOres(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character) {
  const { results = [] } = await db.prepare("SELECT material, qty FROM prof_stores WHERE player = ?1 AND char_id = ?2 AND origin = 'own'").bind(player, character).all();
  const out = new Map(results.map((/** @type {any} */ r) => [r.material, Number(r.qty)]));
  return (/** @type {string} */ ore) => out.get(ore) ?? 0;
}

/** The Stores' own ore of each kind the next step asks for, for the desk. */
export async function mineMechOres(/** @type {any} */ db, /** @type {string} */ player, /** @type {string} */ character, /** @type {number} */ held) {
  const own = await ownOres(db, player, character);
  return Object.fromEntries(mechOres(held).map((ore) => [ore, own(ore)]));
}

/**
 * The next step bought: `{ character, step }` (the step being bought).
 * @returns {Promise<{ ok: true, mech: number } | { error: string }>}
 */
export async function mineMechBuy({ db }, /** @type {any} */ player, /** @type {any} */ body = {}, on = contentOn('mechCompanion')) {
  if (!registered(player)) return { error: 'need-account' };
  const { character, step } = body ?? {};
  if (!charOk(character) || !Number.isSafeInteger(step)) return { error: 'bad' };
  if (!on) return { error: 'mech-off' };
  const refused = async () => mechRefused(step, await mineMechOf(db, player.id, character), await ownOres(db, player.id, character), await mineMechParts(db, player.id, character));
  const why = await refused();
  if (why) return { error: why };
  const { cost, parts } = MINE_MECH[step - 1];
  try {
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO mine_mech (player, char_id, step) VALUES (?1, ?2, 0)').bind(player.id, character),
      db.prepare('UPDATE mine_mech SET step = ?3 WHERE player = ?1 AND char_id = ?2 AND step = ?3 - 1').bind(player.id, character, step),
      mustChange(db),
      ...cost.flatMap((c) => [
        db.prepare("UPDATE prof_stores SET qty = qty - ?4 WHERE player = ?1 AND char_id = ?2 AND material = ?3 AND origin = 'own' AND qty >= ?4").bind(player.id, character, c.ore, c.n),
        mustChange(db),
      ]),
      ...(parts > 0 ? [
        db.prepare('UPDATE mine_mech_parts SET parts = parts - ?3 WHERE player = ?1 AND char_id = ?2 AND parts >= ?3').bind(player.id, character, parts),
        mustChange(db),
      ] : []),
    ]);
  } catch {
    // the step moved under us (a second click), or ore or parts were spent meanwhile; else a bad minute
    const now = await mineMechOf(db, player.id, character);
    if (now >= MINE_MECH_TOP) return { error: 'mech-top' };
    return { error: (await refused()) ?? 'busy' };
  }
  return { ok: true, mech: step };
}
