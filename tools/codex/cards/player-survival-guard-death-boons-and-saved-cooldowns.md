---
slug: player-survival-guard-death-boons-and-saved-cooldowns
title: "One-Shot Guard Cooldown, Death Ends Boons, and Saved Cooldowns"
domain: combat
kind: subcard
parent: balance-arc-overview
files:
  - src/characters/playerEntity.js
  - src/player/deathRespawn.js
  - src/saves/save.js
  - src/saves/savedCooldowns.js
  - src/systems/vampire/disciplines.js
  - src/combat/techniques.js
  - src/items/lootPowers.js
  - src/items/sigilSetPowers.js
  - tools/combatAudit/staProbes.mjs
routes: []
tables: []
related:
  - player-death-kept-and-arrival-holds
  - combat-formulas-and-power-ceiling
  - consumables-and-world-harm
invariants:
  - "`hurtPlayer` leaves a full-health player at 1 HP against a lethal enemy blow only when `oneShotGuardReady(entity)`: once per `ONE_SHOT_GUARD_S` (60 s of play time), recorded on `entity._oneShotAt`. R5.5: damage of kind `blow` (a marked enemy blow, or a champion's thorns) is subject to it; `spell` and `env` damage is not."
  - "`reviveForPlay` on a death or forced revive runs `endDeathBoons`: it ends `DEATH_BOONS` entries (shield, fortifyAttribute, regenerate, elementalResistance, spellAbsorption, spellReflection, spellResistance) unless the entry is worn (`heldItem`), `permanent`, an infection, a duel bundle, or a meal/tavern/festival buff (`bundleIcon === DISH_ICON`)."
  - "`snapshotPlayer` writes `snap.cooldowns = { [book]: { [timer]: secondsLeft } }` only when a timer is running; `restorePlayer` hands it back with `giveSavedCooldowns`. A missing field leaves every timer unchanged."
  - "An owner's `give` may only lengthen a live wait (take the later ready time), so no load can ready a cooldown."
traps:
  - "Timers on `performance.now()` restart on every page load: save seconds left, never a raw stamp (`_oneShotAt` is not in `ENTITY_FIELDS`)."
  - "Owners register with `registerSavedCooldowns(key, { take, give })` from the standalone module `savedCooldowns.js`, never by importing `save.js` (import cycles)."
  - "Saved values are clamped to `SAVED_COOLDOWN_MAX_S` (3600 s), 64 timers per owner, and 64-character keys."
dfu: []
tags:
  - death
  - cooldowns
  - saves
  - combat-audit
---

# One-Shot Guard Cooldown, Death Ends Boons, and Saved Cooldowns

Combat audit fix S3c.1 (STA-04, STA-07, STA-08, MAG-19, ABL-17). The anti-one-shot guard in `hurtPlayer` applies once a minute
instead of after every heal to full. Dying (online respawn, in-place resurrection, Legacy rise, loading a save that
died online) ends spell boons the player had stacked before the fight; worn enchantments recast themselves and meal
buffs stay. Cooldowns that must outlive a reload register a saved-cooldown list in `src/saves/savedCooldowns.js`: the one-shot guard
(`guard.oneShot`), vampire Disciplines (`disciplines.<id>`, capped at `cooldownS`), legendary powers (`lootPowers`: grace, vigil, haste), Aetheric set
powers (`sigilSets`: unbroken, wrath, eventide, ward, shed, gear, hour, reprieve, harvest, veil), and since R5.5 the waits on restoring consumables (`restore.health`, `restore.magicka`). A restored recovery also re-arms its "ready again" line. The `techniques` and `martialPowers` lists went with the martial paths (R6.2b); those entries in an old save are skipped. Probes:
`node tools/combatAudit/staProbes.mjs` rows `STA-oneshot-loop`, `STA-death-boons`, `STA-cooldown-reload`,
`MAG-discipline-reload`, `ABL-technique-reload`, `STA-power-reload` print FIXED.
