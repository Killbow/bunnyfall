// @ts-check
// A Dusk Dungeon's foes and loot (net/dusk/duskLaw.js holds the numbers). The dungeon host asks these where it asks an
// Abyss Dungeon's (world/sdDungeon.js): plain foes x3 health, x2 damage; elites keep the elite scaling alone, which
// keeps every foe under the relay's dungeon bound (net/foeBounds.js).
import { DUSK_HEALTH_SCALE, DUSK_DAMAGE_SCALE, DUSK_LOOT_DROP_MULT, DUSK_LOOT_QUALITY_MULT } from '../../net/dusk/duskLaw.js';

export const DUSK_LOOT_OPTS = Object.freeze({ lootDropMult: DUSK_LOOT_DROP_MULT, lootQualityMult: DUSK_LOOT_QUALITY_MULT });

/** The records of a run's foes: the copies are plain foes, marked as the run's. @param {any[]} list */
export function markDuskFoes(list) {
  for (const e of list) { e.elite = false; e.duskTier = true; }
  return list;
}

/** A plain foe of a run. @param {any} entity */
export function scaleDuskFoe(entity) {
  if (!entity) return entity;
  entity.maxHealth = Math.max(1, Math.round((entity.maxHealth || 1) * DUSK_HEALTH_SCALE));
  entity.health = entity.maxHealth;
  entity.healthMult = (entity.healthMult ?? 1) * DUSK_HEALTH_SCALE;
  entity.damageScale = (entity.damageScale ?? 1) * DUSK_DAMAGE_SCALE;
  return entity;
}
