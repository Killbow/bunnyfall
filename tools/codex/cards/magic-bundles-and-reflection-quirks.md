---
slug: magic-bundles-and-reflection-quirks
title: Magic Bundles and Reflection Quirks
domain: magic
kind: overview
files:
  - src/magic/effects.js
  - src/magic/absorption.js
  - src/magic/identifyRefund.js
  - src/magic/enchantments.js
  - src/magic/hostMagic.js
  - src/characters/playerEntity.js
invariants:
  - "applySpell in src/magic/effects.js checks paralysis immunity before absorption, reflection, and resistance, bypassing all three gates for worn CastWhenHeld item bundles when heldItem is absent."
  - "findInc merges duplicate like-kind effects within one cast while isolating worn-item (heldItem), ally (bundleAlly), and duel (bundleDuel) effects from personal buffs."
  - "bestLiveChance and spellAbsorptionChance pick the highest active chance so weak ally buffs never shadow stronger personal wards."
  - "`applySpellToPlayer` (`src/magic/hostMagic.js`) reads the absorption context (`inside`, `day`) from the host `absorbCtx` on every landing, so exterior hosts report day or night live."
  - "A Shield whose pool is used up is ended (`damageSpellShieldPool` / `damageAbilityShieldPool` sets `ended`), keeping spell Shields (`abilityPool` unset) and ability Shields (`abilityPool` set) as separate incumbents so Option B Force-Field Shell absorption order stays intact."
  - "Multi-slot spell Shields combine their `0.25^i`-weighted pools in one cast (`shieldPooled`) using max duration; weak recasts never extend stronger Shield, Regenerate, DoT, or Ward incumbents, and stronger replacements take the new cast's duration."
  - "`Continuous Damage` and `Regenerate` delay their first tick by one 5-second round (`pushDelayedActive`), keeping instant burst on direct spells and `Heal Health`, while `Regenerate` caps at `REGEN_MAX_ROUNDS = 60`."
  - "`Silence` (`19,255`) recasts run chance and save gates before `renewRounds`; custom spells require `casterLevel >= durationPerLevel` for a scaling step in `rollDuration`."
  - "Hard CC (`0,255` Paralyze and `19,255` Silence) caps rolled rounds at `HARD_CC_MAX_ROUNDS = 24` in `rollDuration`, while Paralyze keeps `MARKED_PARALYZE_ROUNDS = 2` on marked enemies; custom player burst, heal, DoT, Regenerate, and Shield rolls at levels 1 to 3 clamp raw dice rolls at `100 + 100 * casterLevel`."
  - "Self-cast combat buffs (`shield`, `regenerate`, `fortifyAttribute`, `elementalResistance`, `spellAbsorption`, `spellReflection`, `spellResistance`) record `castPaidSp` so `computeEnchantmentMods` can expire buffs above `maxMagicka` on gear swaps."
  - "Every `sinks.hurt` call from `applySpell` carries `cast`: one id per `applySpell` call (all its Damage Health, Disintegrate and Transfer Health writes), and each DoT round (`runEffectRound`) its own, so a damage door can cap a cast's writes together."
  - "Disintegrate refuses (`disintegrateRefuses`, `out.disintegrateRefused`) a marked enemy (`isMarkedFoe`: staff boss, Sifrit, elite, champion, raid leader or Hunter's Mark, boss traits) and any target above the caster's level."
  - "Paralyze holds a marked enemy at most `MARKED_PARALYZE_ROUNDS = 2` rounds, and unlike classic a recast never renews a live hold; one on its last round renews only through the chance and save gates."
  - "A free cast (a Cast When Used ready, `castByItemSelf`) carries `cast.free`; its self-hit drinks 0 in `tryAbsorption`, so it is not absorbed and refunds no magicka."
  - "Continuous Damage and Regenerate key incumbents by slot index (`continuousDamage#slot` and `regenerate#slot`) and apply `dupWeight` in `runEffectRound`, preventing 1-point tweaks from bypassing `duplicateWeights`; a stronger DoT or Regenerate slot replaces the weaker incumbent."
  - "Transfer Health scales as Damage Health does (`casterDamageScaled`), and the caster heals at most the health the target had left."
traps:
  - "reflectedCount lives on the bundle and increments inside the per-effect loop: reflecting effect 1 rebounds the whole bundle once, while effects 2..n still resolve on the target."
  - "`tryAbsorption` requires `available > 0` (`magicka < maxMagicka`), caps self-cast drink at `Math.min(cost, paid)`, and clamps absorbed drink when `absorbRefund` exceeds missing magicka headroom."
  - "Dispel Magic hands the host only a chance (`dispelMagic`) and refunds nothing, unlike Identify, so canceling its picker still spends the cast, as in classic."
dfu:
  - Assets/Scripts/Game/MagicAndEffects/EntityEffectManager.cs
  - Assets/Scripts/Game/MagicAndEffects/Effects/Thaumaturgy/Identify.cs
tags:
  - magic
  - reflection
  - absorption
  - wards
  - dfu-parity
---

# Magic Bundles and Reflection Quirks

`applySpell` in `src/magic/effects.js` runs spell bundles through paralysis immunity, absorption, reflection, and resistance (`!heldItem` excludes worn `CastWhenHeld` bundles from `src/magic/enchantments.js` across all three gates).

- **`TryReflection` multi-effect quirk:** Matching `EntityEffectManager.cs`, `reflectedCount` lives on the bundle and increments inside the per-effect loop. Reflecting effect 1 rebounds the whole bundle to the caster once (preventing volleys), while effects `2..n` see `reflectedCount > 0` and still resolve on the target.
- **Resisted feedback:** When a Spell Resistance roll stops an effect, `applySpell` sets `out.resisted`, and `applySpellToFoe` (`src/magic/hostMagic.js`) shows "Spell was resisted." over the enemy. DFU says it only to a resisting player, so without it the Spell Shield a Daedroth casts on itself drops casts silently.
- **Incumbent merging and refresh:** `findInc` merges duplicate like-kind effects within one cast (`!prior.has(a)`), isolating worn-item (`heldItem`), ally (`bundleAlly`), and duel (`bundleDuel`) effects from personal buffs, while multi-slot `Regenerate` keys duplicate slots by `#slot` and scales ticks by `dupWeight`. `renewRounds` refreshes duration (`fresh > inc.roundsRemaining`) rather than stacking rounds.
- **Ward selection (`bestLiveChance`):** Because ally, item, and path-power wards coexist beside personal casts, `bestLiveChance` and `spellAbsorptionChance` pick the highest active `chance` so weak ally buffs never shadow stronger personal wards.
- **Absorption headroom and Identify caps:** `tryAbsorption` (`src/magic/absorption.js`) fails only when `magicka >= maxMagicka`, caps self-cast `drink` at `Math.min(cost, paid)`, and clamps partial headroom against the `50%` `absorbRefund` (`SPELL_ABSORPTION_CHANCE_CAP = 50`). `identifyRefund` (`src/magic/identifyRefund.js`) prices Identify via `calculateCastCost` (`IDENTIFY_REFUND_FLOOR = 5`), capped at magicka spent.
