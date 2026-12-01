---
slug: consumables-and-world-harm
title: "Consumables and World Harm (R5.5)"
domain: combat
kind: subcard
parent: combat-formulas-and-power-ceiling
files:
  - src/combat/core/playerDoor.js
  - src/combat/balance/defence.js
  - src/combat/balance/consumables.js
  - src/items/restoreCooldown.js
  - src/items/useItem.js
  - src/items/ayleidStones.js
  - src/net/provision/provisionLaw.js
  - src/items/itemFields.js
  - src/combat/core/foeTaken.js
  - src/characters/champions.js
  - src/characters/firmamentPowers.js
  - src/afflictions/poisons.js
  - src/characters/passiveSpecials.js
  - src/systems/survival/needs.js
  - src/scenes/shared.js
  - tools/combatAudit/gapPeripheral.mjs
routes: []
tables: []
replacesBible: []
related:
  - defence-guard-floor-and-glance
  - player-survival-guard-death-boons-and-saved-cooldowns
  - damage-packet-and-foe-door
  - potion-maker-mixing-and-recipe-keys
invariants:
  - "Every `hurtPlayer` has a kind (`DEFENCE.KINDS`): `blow` (a marked foe blow, or a champion's thorns), `spell` (default) or `env`. Falls, traps, poison ticks, survival bites, sun and holy ground wrap their sink in `withPlayerDamageKind('env', fn)`; registrants read `playerDamageKind()`."
  - "`env` meets the guard registries and the guard floor but no hit cap (Unyielding says \"no single hit\") and no one-shot guard; death saves still answer it. Firmament books it in its own ledger with `spellTaken` (\"spells and other harm\")."
  - "A restoring draught waits `CONSUMABLES.RESTORE_WAIT_S` (10 s) per kind, health or magicka (Healing, Heal True, Purification, Restore Power, a brew's traits, a Welkynd Stone). A refused bottle is kept; the wait is saved (`restore` book)."
  - "`ITEM_FIELDS.prov` checks `provMarkOk`: bounds `PROV_MARK` read off `provPlan` (brew potency -35..+115%). `provPotency` clamps a brew when drunk."
  - "A thorned champion's rebound is a seventh of the health the blow took, told by the foe door (`foeTaken.js`) after the write."
traps:
  - "Drowning and rest in water stay `bypassShield` writes; do not route them through the guards."
dfu: []
tags:
  - combat
  - potions
  - survival
  - r5
---

# Consumables and World Harm

Fix plan R5.5 (13 C11) closes GAP-04, GAP-05 and GAP-06. `node tools/combatAudit/gapPeripheral.mjs` rows `GAP-04-*`, `GAP-05-*`, `GAP-06-*` print FIXED.
