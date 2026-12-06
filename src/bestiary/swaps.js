// @ts-check
// Seeded slot swaps: the only way a kit enemy enters the world. The classic tables and the Enemy Expansion selector
// pick a species as they always did; then each enabled kit file, in registry order, may take the slot over from a
// species it names, where and when its swap allows, on its own die. The first swap that hits wins.
// Card: tools/codex/cards/bestiary-swaps.md.
import { slugSalt } from './bestiaryLaw.js';
import { registry } from './registry.js';

/** @typedef {{ playerLevel: number, dungeonType?: number, region?: number, climate?: number, wild?: boolean,
 *   night?: boolean }} SwapCtx */

/** Whether a swap may happen here and now (before its die). @param {any} s @param {SwapCtx} ctx */
export function swapHolds(s, ctx) {
  const pl = s.places;
  const dungeon = Number.isInteger(ctx.dungeonType)
    && (pl.dungeon === 'any' || (Array.isArray(pl.dungeon) && pl.dungeon.includes(ctx.dungeonType)));
  const wild = ctx.wild === true && pl.wild === true;
  if (!dungeon && !wild) return false;
  if (pl.region && !pl.region.includes(/** @type {number} */ (ctx.region))) return false;
  if (pl.climate && !pl.climate.includes(/** @type {number} */ (ctx.climate))) return false;
  if (s.night != null && !!ctx.night !== s.night) return false;
  const lv = ctx.playerLevel ?? 1;
  return lv >= s.level[0] && lv <= s.level[1];
}

/**
 * The species that stands in a slot: a kit enemy's id when one of its swaps takes the slot, else `mobileType`.
 * A die is drawn only for a swap that holds, so a place with no kit swap rolls nothing new.
 * @param {number} mobileType
 * @param {SwapCtx} ctx
 * @param {(salt: number) => () => number} dieFor a die in [0, 1) for a file's salt (the marker's seed ^ salt)
 * @param {readonly any[]} [files]
 */
export function kitSwap(mobileType, ctx, dieFor, files = registry.all()) {
  for (const f of files) {
    if (!registry.on(f)) continue;
    for (const s of f.appears) {
      if (!s.from.includes(mobileType) || !swapHolds(s, ctx)) continue;
      if (dieFor(s.salt ?? slugSalt(f.slug))() < s.chance) return f.id;
    }
  }
  return mobileType;
}

/** The kit enemies that may stand in a wild slot of this climate, given its classic species (net/grantHost.js
 *  grantSpeciesOf). @param {Set<number>} species @param {number} climate @param {readonly any[]} [files] */
export function kitSpeciesFor(species, climate, files = registry.all()) {
  const out = [];
  for (const f of files) {
    if (!registry.on(f)) continue;
    if (f.appears.some((s) => s.places.wild === true && (!s.places.climate || s.places.climate.includes(climate)) && s.from.some((id) => species.has(id)))) out.push(f.id);
  }
  return out;
}
