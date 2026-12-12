---
slug: "combat-weapon-kits"
title: "Combat: Weapon Kits (long blade, axe, blunt, archery, hand-to-hand)"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/kits/kits.js"
  - "src/combat/kits/kitCore.js"
  - "src/combat/kits/kitHooks.js"
  - "src/combat/kits/kitTuning.js"
  - "src/combat/kits/longBlade.js"
  - "src/combat/kits/axe.js"
  - "src/combat/kits/blunt.js"
  - "src/combat/kits/archery.js"
  - "src/combat/kits/handToHand.js"
  - "src/combat/abilities/rig.js"
  - "src/ui/hudKits.js"
routes: []
tables: []
related:
  - "combat-short-blades-opportunist"
  - "combat-abilities-afterimages"
invariants:
  - "Hosts call kits.js at four points: kitStruck (playerWeapon.js resolveHit, before damage applies), kitShot (arrowFlight.js), kitRelease and kitStep (abilities/rig.js). Everything else registers inside kits.js."
  - "Nothing reads an enemy attack animation: holds use ai.staggerUntil and throws ai.knockbackSpeed/knockbackDir, which every enemy motor obeys. Wind-ups are only a bonus way in."
  - "Every resource has two or more ways in, and a blow taken costs part of it, never all."
  - "kitRelease spends the resource before the ability starts; rig.js calls undo when it did not start."
  - "Effects apply to the local player's hits only; holds and throws skip puppet foes."
traps:
  - "kitHooks.js has no imports: meleeRework.js, glance.js, weaponRig.js and hostCombat.js read the kits through it."
  - "Kit damage (Sword Light, bleeds, Aftershock, Headsman) goes through the player door's hurtFoe, outside the opening pool."
  - "entity.fatigue is stored x FATIGUE_MULTIPLIER."
tags:
  - "abilities"
  - "balance"
---

# Combat: Weapon Kits

The identity pass for the non-short-blade families (2026-12-11):

- Long blade, Sword Saint: Edge pips from changing swing direction, kills and per-weapon openers; spent for power and
  a Sword Light. Riposte Guard after an ability; Thousand-Blade Draw on a capstone at full Edge.
- Axe, Reaver: Rend stacks bleed and lift the finisher; Fury heals; Bloodrush on kills cuts cooldowns; Headsman at
  five Rend. War axe guards Hold the Line instead of a shield.
- Blunt, Juggernaut: a Daze bar holds the foe and Shatters armor; Aftershock, Earthshaker chains, Unstoppable.
- Archery, Ranger: Focus pips fire a trick shot per bow; Quarry marks; Tumble hops back after a close shot.
- Hand-to-hand, Monk: Momentum 0-10, Ki, Flow, Iron Body, Rising Dragon.

Every number is in kitTuning.js and is a placeholder for the owner's review.
