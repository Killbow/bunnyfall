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
  - src/characters/martialPowers.js
  - tools/combatAudit/staProbes.mjs
routes: []
tables: []
related:
  - player-death-kept-and-arrival-holds
  - combat-formulas-and-power-ceiling
invariants:
  - "`hurtPlayer` leaves a full-health player at 1 HP against a lethal foe blow only when `oneShotGuardReady(entity)`: once per `ONE_SHOT_GUARD_S` (60 s of play time), stamped on `entity._oneShotAt`."
  - "`reviveForPlay` on a death or forced revive runs `endDeathBoons`: it ends `DEATH_BOONS` entries (shield, fortifyAttribute, regenerate, elementalResistance, spellAbsorption, spellReflection, spellResistance) unless the entry is worn (`heldItem`), `permanent`, an infection, a duel bundle, or a meal/tavern/festival buff (`bundleIcon === DISH_ICON`)."
  - "`snapshotPlayer` writes `snap.cooldowns = { [book]: { [timer]: secondsLeft } }` only when a timer is running; `restorePlayer` hands it back with `giveSavedCooldowns`. A missing field loads every timer as it stands."
  - "A book's `give` may only lengthen a live wait (take the later ready time), so no load can ready a cooldown."
traps:
  - "Timers on `performance.now()` restart with the page: save seconds left, never a raw stamp (`_oneShotAt` is not in `ENTITY_FIELDS`)."
  - "Owners register with `registerSavedCooldowns(key, { take, give })` from the leaf `savedCooldowns.js`, never by importing `save.js` (import cycles)."
  - "Saved values are clamped to `SAVED_COOLDOWN_MAX_S` (3600 s), 64 timers per book, 64-character keys."
dfu: []
tags:
  - death
  - cooldowns
  - saves
  - combat-audit
---

# One-Shot Guard Cooldown, Death Ends Boons, and Saved Cooldowns

Combat audit fix S3c.1 (STA-04, STA-07, STA-08, MAG-19, ABL-17). The anti-one-shot guard in `hurtPlayer` holds once a minute
instead of after every heal to full. Dying (online respawn, in-place resurrection, Legacy rise, loading a save that
died online) ends spell boons the fighter had stacked before the fight; worn enchantments recast themselves and meals
stay. Cooldowns that must outlive a reload register a book in `src/saves/savedCooldowns.js`; the one-shot guard is
the first (`guard.oneShot`), vampire Disciplines the second (`disciplines.<id>`, capped at the Discipline's own
`cooldownS`), and weapon techniques (`techniques.<slot>`; a load no longer zeroes them). Item, set and martial power
timers join in a follow-up PR. Probes: `node tools/combatAudit/staProbes.mjs` rows `STA-oneshot-loop`,
`STA-death-boons`, `STA-cooldown-reload`, `MAG-discipline-reload`, `ABL-technique-reload` print FIXED.
stay. Cooldowns that must outlive a reload register a book in `src/saves/savedCooldowns.js`: the one-shot guard
(`guard.oneShot`), vampire Disciplines (`disciplines.<id>`, capped at `cooldownS`), legendary powers (`lootPowers`:
grace, vigil, haste), Aetheric set powers (`sigilSets`: unbroken, wrath, eventide, ward, shed, gear, hour, reprieve,
harvest, veil) and Stand Firm (`martialPowers.standFirm`). A restored recovery also re-arms its "ready again" line.
Probes: `node tools/combatAudit/staProbes.mjs` rows `STA-oneshot-loop`,
`STA-death-boons`, `STA-cooldown-reload`, `MAG-discipline-reload`, `STA-power-reload` print FIXED.
