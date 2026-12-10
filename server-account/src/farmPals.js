// @ts-check
// Critter friends at a Company farm (src/world/critters/palLaw.js): a member trades a heap of one crop from the
// Company Stores for a critter's treat, or brings a basket of it to their companion. The service takes the crop in
// one guarded batch; the treat or the experience is the character's own and is kept in the save (world/critters/
// pals.js). Route /v1/farms/pal.
import { guildActorOf } from './guilds.js';
import { mustChange } from './realm.js';
import { contentOn } from '../../src/mods/contentOff.js';
import { PAL_TREATS, PAL_BASKET, isPalKind } from '../../src/world/critters/palLaw.js';

export const FARM_PAL_OPS = Object.freeze(['treat', 'basket']);

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} body */
export async function farmPal({ db, nowS }, player, { character, mapId, kind, op } = {}) {
  if (!contentOn('critterPals')) return { error: 'pal-off' };
  if (!Number.isSafeInteger(mapId) || mapId < 0 || mapId > 0xffffffff || !isPalKind(kind) || !FARM_PAL_OPS.includes(op)) return { error: 'farm-bad' };
  const actor = await guildActorOf(db, player, character);
  if ('error' in actor) return actor;
  const farm = await db.prepare('SELECT guild_id FROM company_farms WHERE map_id = ?').bind(mapId).first();
  if (!farm || farm.guild_id !== actor.me.guild_id) return { error: 'farm-not-ours' };
  const t = PAL_TREATS[/** @type {keyof typeof PAL_TREATS} */ (kind)];
  const units = op === 'treat' ? t.units : PAL_BASKET.units;
  const have = await db.prepare("SELECT qty FROM guild_prof_stores WHERE guild_id = ? AND material = ? AND dep_player = '' AND dep_char = ''").bind(actor.me.guild_id, t.material).first();
  if (Number(have?.qty ?? 0) < units) return { error: 'farm-pal-nostock', material: t.material, units, have: Number(have?.qty ?? 0) };
  // The guard fails the batch when another take emptied the heap between the read and the write.
  try { await db.batch([
    db.prepare(`UPDATE guild_prof_stores SET qty = qty - ?2, moved_by = ?3, moved_at = ?4 WHERE guild_id = ?1 AND material = ?5 AND dep_player = '' AND dep_char = '' AND qty >= ?2`)
      .bind(actor.me.guild_id, units, op === 'treat' ? 'Critter treat' : 'Critter basket', nowS, t.material),
    mustChange(db),
  ]); } catch { return { error: 'farm-pal-nostock' }; }
  return { ok: true, op, kind, material: t.material, units, ...(op === 'basket' ? { xp: PAL_BASKET.xp } : {}) };
}
