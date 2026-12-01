// @ts-check
// R3 second half (fix plan R3.5-R3.7, 13 C2/C3, owner decisions D5/D6): THE SPELL NUMBERS - what a cast costs, how
// repeated effects count, how much magicka comes back, how far pierce reaches. balanceConfig.js shows them in BALANCE
// as SPELLS; they live in this leaf because spellcost.js, effects.js and spellPower.js read them and sit under modules
// balanceConfig.js imports (an import there would be a cycle), as ./offence.js does for the offence side.

export const SPELL_ECONOMY = Object.freeze({
  // R3.5: the least a cast costs, applied after the cost modifiers (it was applied before them, so cuts reached 1 sp).
  CAST_COST_FLOOR: 5,
  // R3.5 (MAG-11): every cost cut together takes at most this percent off a cast (loot 50 x Firmament 25 x Mora x
  // Wardwright multiplied to -74.5% before).
  COST_CUT_MOST: 50,
  // R3.5 (D5, MAG-01/02): a custom spell's per-level part is priced at the caster's current level, recomputed every
  // cast: `B * plus * floor(level / per) / LEVEL_PRICE_REF` gold, never under the classic `B * plus / per` (now unrounded).
  // At and past this level a per-level point costs the same gold for every point it gives, at any level.
  LEVEL_PRICE_REF: 15,
  // R3.5 (MAG-04, MAG-07): effects that land every magic round (Continuous Damage Health / Fatigue / Spell Points,
  // Regenerate) are priced by their total output: the magnitude's gold times the rounds the caster's level gives.
  PER_ROUND_KEYS: Object.freeze(['1,0', '1,1', '1,2', '18,255']),
  // R3.5 (D6): the i-th repeat of an effect (same type and subtype) in one spell counts 0.5^i, in its magnitude and
  // chance when it lands and in its price (three copies: 1 + 0.5 + 0.25 = 1.75x one).
  DUPLICATE_WEIGHT: 0.5,
  // R3.6 (13 C3, A7): magicka handed back by hits and casts (Soul Lance, Unravel, Beguile, the Panoply, Conduit) passes
  // one budget per caster: it refills `perSecondPct` of max magicka a second and holds at most `burstPct` (15% a minute
  // and a 5% start; with Firmament's 1% a round, a caster's income stays under 25% of what it spends in 60 s).
  REFUND: Object.freeze({ perSecondPct: 0.25, burstPct: 5 }),
  // R3.6 (MAG-08): Soul Lance hands back a share of the damage, never more than this share of what the cast cost.
  SOUL_LANCE_PAID_MOST: 0.25,
  // R3.6 (MAG-12): every kill restore together (loot Wellspring and Soul Siphon, Firmament, Death's Due, Soul Well,
  // the Wyrd harvest) gives at most this percent of max magicka for one kill.
  KILL_RESTORE_MOST: 15,
  // R3.7 (MAG-16): spell pierce from every source together (loot Magnus's Gaze 15, Firmament 10, the paths' Sunder and
  // Psychic Lance) lowers a target's saving throw by at most this many points (it reached 55, saving 5, before).
  PIERCE_MOST: 25,
  // F2 (owner decisions M16, M20, then 8%): offline only (single player, no Firmament, refunds or kill-restore stacking), the
  // local player regains this percent of max magicka every magic round (5 s). Online stays at the Firmament's 1%. The
  // R3.6 25% income budget is relaxed offline: an offline pure caster must finish a staff boss or Sifrit in 120-240 s.
  OFFLINE_REGEN_PCT: 8,
});

/** R3.5 (D6): the weight of each of a spell's effects (1 for the first of its kind, then 0.5, 0.25 ...). */
export function duplicateWeights(effects) {
  const seen = new Map();
  return (effects ?? []).map((e) => {
    if (!e || !(e.type > -1)) return 1;
    const key = `${e.type},${e.subType & 0xff}`;
    const i = seen.get(key) ?? 0;
    seen.set(key, i + 1);
    return SPELL_ECONOMY.DUPLICATE_WEIGHT ** i;
  });
}
