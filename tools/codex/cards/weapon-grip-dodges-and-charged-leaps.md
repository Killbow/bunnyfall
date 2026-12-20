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
  - "src/characters/weaponStates.js"
  - "src/combat/playerWeapon.js"
  - "tools/combatAbilities.test.mjs"
  - "tools/swingRecovery.test.mjs"
  - "tools/dodgeSetting.test.mjs"
routes: []
tables: []
related:
  - "combat-abilities-autoaim-and-leaps"
invariants:
  - "movementGrip (weaponMovement.js) reads the drawn weapon's hands: 2 for a two-handed weapon, 1 for one-handed, 0 for none, claws or sheathed."
  - "With grip 2 on the ground, Jump charges instead of jumping (_captureWeaponJump): the charge grows from 0 to 1 over one second of hold and launches on release at JUMP_SPEED * sqrt(1 + 2 * charge)."
  - "Only a leap launched at WEAPON_LEAP_INTERRUPT_CHARGE (1, a full charge) or more calls movementStarted, which cancels the swing and ability in progress. Pressing Jump and smaller leaps leave the attack running, as a one-handed jump does."
  - "A double-tap dodge calls movementStarted with any weapon grip, and an air dodge out of a charged leap does too."
  - "Dodges need stats.dodgeTap() not false (pref dodgeTap, default on, Controls > Moving) and stats.dodgeReady() not false (the cooldown, combat/dodgeWindow.js), and call stats.dodged(distance) once each, which opens the invulnerability window and plays a quiet low swing (motorStats in shared.js)."
  - "Starting a swing or an ability release calls attackStarted, which drops a charge, a ready leap and a dodge in progress."
  - "An interrupt (dodge, full leap, loadout swap) ends the swing through endLoadoutAttack, which keeps owedRecoverySeconds (weaponStates.js) as cooldownUntil: once the blow or arrow has landed, the rest of the swing (and a bow's recovery) still has to pass before the next attack. Before the blow lands, the swing is given up and nothing is owed."
traps:
  - "Do not move the interrupt back to the Jump press: a tap then cancels a two-handed swing's recovery for free, which players used to chain heavy swings."
  - "Do not reset cooldownUntil in endLoadoutAttack: until 2026-12-14 a dodge after the hit cut a Speed 50 longsword cycle from 1.0 s to 0.4 s and a long bow's from 1.47 s to 0.13 s."
tags:
  - "leap"
  - "dodge"
  - "two-handed"
---

# Weapon Grip: Dodges, Charged Leaps, and What They Interrupt

The motor asks the scene for the weapon grip each frame (`stats.weaponGrip`, wired in `src/scenes/shared.js`). A two-handed grip turns Jump into a charged leap; any grip makes a double-tap of a direction a dodge.

Movement and attacks cut into each other through `weaponMovement.js`: `movementStarted` tells the weapon rig to end the current swing and ability (`movementRig.interrupt` in `weaponRig.js`), and `attackStarted` tells the motor to drop its charge, ready leap and dodge.

The full-charge rule keeps the high leap as a way out of a committed swing while a hop costs the swing's full recovery. A dodge always moves the player, but after a landed blow it cannot bring the next attack forward.
