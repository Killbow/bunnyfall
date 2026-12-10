---
slug: power-ceiling-overview
title: "Power Ceiling: Rarity Ladder Bounds and Composite Blow and Guard Caps"
domain: combat
kind: overview
parent: null
files:
  - src/characters/powerCeiling.js
  - src/items/lootRarity.js
  - src/characters/entityMods.js
  - src/characters/playerEntity.js
  - src/combat/blowTaken.js
  - src/net/firmament/firmamentLaw.js
  - tools/powerCeiling.mjs
  - selfhost/upstream-ci/workflows/account-deploy.yml
  - src/combat/balance/balanceConfig.js
  - src/combat/core/modifiers.js
  - src/combat/balance/offence.js
  - src/combat/balance/defence.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Power-Ceiling.md"
related:
  - power-ceiling-set-catchup
  - combat-formulas-and-power-ceiling
  - loot-rarity-ladder-overview
  - loot-rarity-affix-lines-and-armor-lean
  - firmament-budget-caps-and-powers
invariants:
  - "`RARITY_ORDER` (`src/items/lootRarity.js`) fixes seven rungs (`common`, `magic`, `rare`, `legendary`, `aetheric`, `artifact`, `gilded`), and `validAffix` rejects rolled affix values above the `legendary` band ceiling in `AFFIX_RANGES`."
  - "`BLOW_TOPS = { sigil: 12, sets: 200, loot: 240, firmament: 50, mastery: 80, martial: 40 }` are per-registry caps (their product `BLOW_TOPS_PRODUCT` 43.18 is no longer reachable); the blow composite bends toward `BLOW_MOST` x2.0 (R3.1). `GUARD_TOPS = { loot: 55, sets: 50, firmament: 15, martial: 30, arcane: 20 }` lets at least `GUARD_LEAST` (`10.71%`) of the damage through. The `martial` caps have no feeder since R6.2b retired the paths (M15); they stay so the composites do not move."
  - "`blowRoom` clamps a registry at its own cap, adds what it allowed into its A6 category (`CEILING_CATEGORY`), and returns the step of `sustainedComposite` over the frame's per-category sums (`src/combat/balance/offence.js`: `1 + hyperbolicAboveKnee(product - 1, 0.60, 0.40)`). Outside a frame a call is measured alone. `guardRoom` still clamps each registry at its own cap; the player damage entry point (`src/combat/core/playerDoor.js`) floors the composite of every guard at 15% (R4.1, `src/combat/balance/defence.js`)."
  - "`BALANCE` (`src/combat/balance/balanceConfig.js`) has `enforce: { offence: true, defence: true }`: the R3 offense numbers (`OFFENCE`, leaf `offence.js`) and the R4 defense numbers (`DEFENCE`, leaf `defence.js`) are read by the code from their leaves (readers sit under modules `balanceConfig.js` imports); the flag records the rule, and nothing reads it to switch behavior."
traps:
  - "Inspect `item.rarity` directly on minted items rather than `rarityOf` so an unrecognized rung cannot masquerade as a lower rung."
  - "Registry keys absent from `BLOW_TOPS` receive zero room; ward pools and health caps (Unyielding) sit outside the guard floor, while Bulwark and evasions (as expected value) count in it (R4.1)."
dfu: []
tags:
  - power-ceiling
  - horizontal-progression
  - rarity
  - blow
  - guard
---

# Power Ceiling: Rarity Ladder Bounds and Composite Blow and Guard Caps

`src/characters/powerCeiling.js` and `src/items/lootRarity.js` bound horizontal progression across item affixes, sigil sets, Firmament stars, and arcane paths (martial paths retired in R6.2b), verified statically by `tools/powerCeiling.mjs`.

- **Rarity Ladder and Affix Bounds (`src/items/lootRarity.js`):** `RARITY_ORDER` fixes seven rungs (`common`, `magic`, `rare`, `legendary`, `aetheric`, `artifact`, and `gilded`), and `validAffix` rejects rolled values exceeding the `legendary` maximum in `AFFIX_RANGES`. Auditors inspect `item.rarity` directly on minted items rather than `rarityOf` so unrecognized rungs cannot masquerade as lower tiers. For affix line weights and folding, see `loot-rarity-affix-lines-and-armor-lean`.
- **Composite Blow and Guard Registries (`src/characters/powerCeiling.js`, `src/characters/entityMods.js`, `src/characters/playerEntity.js`, `src/combat/blowTaken.js`):** `BLOW_TOPS` (`{ sigil: 12, sets: 200, loot: 240, firmament: 50, mastery: 80, martial: 40 }`) are per-registry caps; since R3.1 every contribution passes one composite (categories add within, multiply across) that bends from x1.6 toward `BLOW_MOST` x2.0, and the weapon's roll percent (affix damage, heirloom) is seeded into the gear category first, while `GUARD_TOPS` (`{ loot: 55, sets: 50, firmament: 15, martial: 30, arcane: 20 }`) keeps at least `GUARD_LEAST` (`10.71%`) of damage. `guardRoom` clamps each registry strictly at its own ceiling without borrowing room from siblings (matching `BLOW_TOTAL_CAP = 50` in `src/net/firmament/firmamentLaw.js`; see `firmament-budget-caps-and-powers`). `weaponBlowMods` and `playerDamageMods` open and close composite products; since R4.1 the player damage entry point keeps at least 15% of damage after all guards (`defence-guard-floor-and-glance`).
- **Static Audit and Catch-Up (`tools/powerCeiling.mjs`, `selfhost/upstream-ci/workflows/account-deploy.yml`):** `tools/powerCeiling.mjs` audits `FIELD_ROLES`, `powerNumbers`, `PATH_FIELD_ROLES`, `pathNumbers`, and `skyNumbers`, while `account-deploy.yml` watches `lootRarity.js`, `powerCeiling.js`, and `setReach.js`. See `power-ceiling-set-catchup` and `combat-formulas-and-power-ceiling`.
