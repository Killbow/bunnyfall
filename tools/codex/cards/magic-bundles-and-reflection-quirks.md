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
  - src/combat/shieldGate.js
  - src/combat/formulas.js
  - src/saves/save.js
invariants:
  - "applySpell in src/magic/effects.js checks paralysis immunity before absorption, reflection, and resistance, bypassing all three gates for worn CastWhenHeld item bundles when heldItem is absent."
  - "findInc merges duplicate like-kind effects within one cast while isolating worn-item (heldItem), ally (bundleAlly), and duel (bundleDuel) effects from personal buffs."
  - "bestLiveChance and spellAbsorptionChance pick the highest active chance so weak ally buffs never shadow stronger personal wards."
  - "`applySpellToPlayer` (`src/magic/hostMagic.js`) reads the absorption context (`inside`, `day`) from the host `absorbCtx` on every landing, so exterior hosts report day or night live."
  - "A Shield whose pool is used up is ended (`damageSpellShieldPool` / `damageAbilityShieldPool` sets `ended`), keeping spell Shields (`abilityPool` unset) and ability Shields (`abilityPool` set) as separate incumbents; `drainShieldList` tracks `maxBrokenCap` (`max(startingShield * k)`) across all broken spell Shields in a blow and passes it to `shieldGateLeft` (`src/combat/shieldGate.js`)."
  - "`calculateAttackDamage` (`src/combat/formulas.js`) runs `noteTailGuard` and `notePreShieldKeep` after `doItemEnchantmentPayloads(PAYLOAD.Strikes, ...)` with `scalePostStrikesKeep`, so `Strikes` payloads cannot consume melee door notes early and flat `Strikes` bonuses do not over-drain Shields."
  - "Multi-slot spell Shields combine their `0.25^i`-weighted pools in one cast (`shieldPooled`) using max duration; weak recasts never extend stronger Shield, Regenerate, DoT, or Ward incumbents, and stronger replacements take the new cast's duration."
  - "Unified `applyContinuousDot` handles `1,0`, `1,1`, and `1,2` DoTs alongside a parallel `isRegenerate` sibling block for `18,255` using `pushDelayedActive` (delaying tick 1 by one 5-second round), `#slot` keying (normalizing legacy `settingsKey` entries to `#0`), `dupWeight` scaling in `runEffectRound`, and power guards (`meanMagnitude * dupWeight / effDiv`), capping DoT and Regenerate at `60` rounds."
  - "Ramped DoTs track `rampDone`, `totalRunRounds` (`RAMP_RUN_MAX_ROUNDS = 60`), `runRounds`, and `rampRounds`: equal-power recasts preserve `Math.max(inc.rampRounds, rounds)` so short recasts cannot accelerate long ramps, and stronger ramped upgrades preserve `totalRunRounds` while rescaling `rampDone` to `min(totalRunRounds, (oldOut / newPower) * (rampPeakTick(rounds) - 1))`."
  - "`copyEffectEntry` (`src/saves/save.js`) persists `casterIsPlayer: true` for the local player (excluding peers) and `casterIsPlayer: false` plus `casterDamageScale` for non-players; `restorePlayer` calls `setPlayerCasterRef(entity)` so `runEffectRound` and `applyContinuousDot` rehydrate player `caster` or enemy `damageScale` without double-stacking on recast."
  - "`Silence` (`19,255`) recasts run chance and save gates before `renewRounds`; custom spells require `casterLevel >= durationPerLevel` for a scaling step in `rollDuration`."
  - "Hard CC (`0,255` Paralyze and `19,255` Silence) caps rolled rounds at `HARD_CC_MAX_ROUNDS = 24` in `rollDuration`, while Paralyze keeps `MARKED_PARALYZE_ROUNDS = 2` on marked enemies; custom player burst, heal, DoT, Regenerate, and Shield rolls at levels 1 to 3 clamp raw dice rolls at `100 + 100 * casterLevel`."
  - "Self-cast buffs keep running when gear lowers `maxMagicka`; `computeEnchantmentMods` only clamps magicka to the new max."
  - "Every `sinks.hurt` call from `applySpell` carries `cast`: one id per `applySpell` call (all its Damage Health, Disintegrate and Transfer Health writes), and each DoT round (`runEffectRound`) its own, so a damage door can cap a cast's writes together."
  - "Disintegrate refuses (`disintegrateRefuses`, `out.disintegrateRefused`) a marked enemy (`isMarkedFoe`: staff boss, Sifrit, elite, champion, raid leader, or Hunter's Mark, boss traits) and any target above the caster's level."
  - "Paralyze holds a marked enemy at most `MARKED_PARALYZE_ROUNDS = 2` rounds, and unlike classic a recast never renews a live hold; one on its last round renews only through the chance and save gates."
  - "A free cast (a Cast When Used ready, `castByItemSelf`) carries `cast.free`; its self-hit drinks 0 in `tryAbsorption`, so it is not absorbed and refunds no magicka."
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
- **Unified DoTs, ramp merges, and save parity:** `applyContinuousDot` handles `1,0`, `1,1`, and `1,2` uniformly with `pushDelayedActive`, `#slot` keying, `dupWeight`, power guards, `rampDone` rescaling on stronger upgrades, `Math.max(inc.rampRounds, rounds)` on equal-power recasts, `totalRunRounds` (`RAMP_RUN_MAX_ROUNDS = 60`), and `casterIsPlayer` matching across save reloads (`save.js`).
- **Shield stacks and `PAYLOAD.Strikes`:** `drainShieldList` passes `maxBrokenCap` (`max(startingShield * k)`) to `shieldGateLeft`, and `calculateAttackDamage` records `noteTailGuard` / `notePreShieldKeep` after `PAYLOAD.Strikes` with `scalePostStrikesKeep`.
- **Ward selection and absorption:** `bestLiveChance` and `spellAbsorptionChance` pick the highest active `chance`; `tryAbsorption` fails when `magicka >= maxMagicka`, caps self-cast `drink` at `Math.min(cost, paid)`, and clamps partial headroom against `50%` `absorbRefund`; `identifyRefund` caps at magicka spent.
