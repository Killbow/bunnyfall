---
slug: "weapon-grip-dodges-and-charged-leaps"
title: "Weapon Grip: Dodges, Charged Leaps, and What They Interrupt"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/player/motor.js"
  - "src/combat/weaponMovement.js"
  - "src/combat/weaponRig.js"
  - "src/scenes/shared.js"
  - "tools/combatAbilities.test.mjs"
routes: []
tables: []
related:
  - "combat-abilities-autoaim-and-leaps"
invariants:
  - "movementGrip (weaponMovement.js) reads the drawn weapon's hands: 2 for a two-handed weapon, 1 for one-handed, 0 for none, claws or sheathed."
  - "With grip 2 on the ground, Jump charges instead of jumping (_captureWeaponJump): the charge grows from 0 to 1 over one second of hold and launches on release at JUMP_SPEED * sqrt(1 + 2 * charge)."
  - "Only a leap launched at WEAPON_LEAP_INTERRUPT_CHARGE (1, a full charge) or more calls movementStarted, which cancels the swing and ability in progress. Pressing Jump and smaller leaps leave the attack running, as a one-handed jump does."
  - "A double-tap dodge calls movementStarted with any weapon grip, and an air dodge out of a charged leap does too."
  - "Starting a swing or an ability release calls attackStarted, which drops a charge, a ready leap and a dodge in progress."
traps:
  - "Do not move the interrupt back to the Jump press: a tap then cancels a two-handed swing's recovery for free, which players used to chain heavy swings."
tags:
  - "leap"
  - "dodge"
  - "two-handed"
---

# Weapon Grip: Dodges, Charged Leaps, and What They Interrupt

The motor asks the scene for the weapon grip each frame (`stats.weaponGrip`, wired in `src/scenes/shared.js`). A two-handed grip turns Jump into a charged leap; any grip makes a double-tap of a direction a dodge.

Movement and attacks cut into each other through `weaponMovement.js`: `movementStarted` tells the weapon rig to end the current swing and ability (`movementRig.interrupt` in `weaponRig.js`), and `attackStarted` tells the motor to drop its charge, ready leap and dodge.

The full-charge rule keeps the high leap as a way out of a committed swing while a hop costs the swing's full recovery.
