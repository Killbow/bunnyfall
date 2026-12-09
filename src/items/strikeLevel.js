// The level a Cast When Strikes spell is cast at: the lower of the item's spell level and the wielder's effective level
// (mentor mode included), clamped to 1..30. An item minted before spell levels existed reads as level 30, so it casts
// as it did before for any wielder up to level 30. An Attuned item has no cap of its own and casts at the wielder's level.
import { ENCHANTMENT_TYPES as T } from '../formats/magicDef.js';
import { effectiveLevel } from '../characters/mentorMode.js';

// At most CAST_LEVEL_MAX in net/wire.js: every door refuses a cast level above that.
export const STRIKE_LEVEL_MAX = 30;
// Chance per thousand that a rare weapon carrying a strike spell rolls Attuned (estimated, see the 2026-12-09 analysis).
export const ATTUNED_PER_MILLE = 150;

const clampLevel = (n) => Math.min(STRIKE_LEVEL_MAX, Math.max(1, Math.trunc(Number(n) || 1)));

export const hasStrikeSpell = (item) => Array.isArray(item?.enchantments)
  && item.enchantments.some((e) => e?.type === T.CastWhenStrikes);

// The item's own cap, or null when it has none (Attuned).
export function itemSpellLevel(item) {
  if (item?.attuned === true) return null;
  return Number.isInteger(item?.spellLevel) ? clampLevel(item.spellLevel) : STRIKE_LEVEL_MAX;
}

export function strikeCastLevel(item, wielder) {
  const own = clampLevel(effectiveLevel(wielder));
  const cap = itemSpellLevel(item);
  return cap == null ? own : Math.min(cap, own);
}

// Sets the spell level on a fresh piece that carries a strike spell and has none yet. Returns whether it set one.
export function stampSpellLevel(item, level) {
  if (!hasStrikeSpell(item) || Number.isInteger(item.spellLevel) || !Number.isFinite(level)) return false;
  item.spellLevel = clampLevel(level);
  return true;
}

// The pass draws once for each rare weapon that carries a strike spell, and nothing for any other piece.
export function attunedPass(items, rolls = Math.random) {
  let n = 0;
  for (const it of items ?? []) {
    if (!it || it.rarity !== 'rare' || it.group !== 'Weapons' || it.attuned === true || !hasStrikeSpell(it)) continue;
    if (rolls() * 1000 < ATTUNED_PER_MILLE) { it.attuned = true; n++; }
  }
  return n;
}

// The words a tooltip adds after the strike spells: the item's level, or the wielder's for an Attuned piece.
export function strikeLevelNote(item) {
  if (item?.attuned === true) return ' (your level)';
  return Number.isInteger(item?.spellLevel) ? ` (level ${clampLevel(item.spellLevel)})` : '';
}
export const ATTUNED_LINE = 'Attuned: strike spells grow with you';
