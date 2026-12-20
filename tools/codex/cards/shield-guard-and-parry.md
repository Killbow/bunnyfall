---
slug: shield-guard-and-parry
title: "Shield Guard and Timed Parry"
domain: combat
kind: subcard
parent: feud-telegraphs-and-revenants
files:
  - src/ui/enhancedStyle.js
  - src/ui/enhancedHud.js
  - src/combat/shieldGuard.js
  - src/combat/balance/defence.js
  - src/combat/weaponRig.js
  - src/ui/inputActions.js
  - src/ui/hudCrosshair.js
  - src/combat/meleeRework.js
  - src/combat/parryRelay.js
  - tools/puppetParry.test.mjs
  - tools/shieldGuard.test.mjs
  - tools/guardDuel.test.mjs
  - tools/tellDuel.mjs
  - tools/lib/bench.mjs
routes: []
tables: []
related:
  - enemy-telegraphs-poise-and-punish
  - enemy-spell-wind-ups
  - shield-widget-poses-block-and-rig-wiring
invariants:
  - "The parry window shows by shape as well as colour: the guard bars close in and become brackets on both reticles (`guardBarQuads` in `src/ui/hudCrosshair.js`, `.hud-reticle.parry` in `src/ui/enhancedStyle.js`; tools/parryCue.test.mjs)."
  - "The guard is up only while `Guard` is held with something to guard with (`guardKeepOf` not null), the weapon drawn and idle, no cast, not climbing or paralyzed, not broken, and fatigue of at least `blockFatigue`."
  - "With no shield (phase 2), the right-hand weapon guards at `weaponKeep` by `weaponGuardKind`: twoHanded, oneHanded, or unarmed for bare hands or a broken weapon; a bow or crossbow gives null, no guard. Parry, poise and fatigue work as with a shield."
  - "Its keep is the guard registrant `shield-guard` (blow-taken door, guard true): foe melee blows and arrows only, never spells; it passes the R4.1 guard floor."
  - "A raise after at least `rearmS` down opens a `parryS` window; a non-iron foe blow struck inside it is parried: the door's `shield-parry` evasion takes it whole, the attacker is held `holdS` and its wind-up broken."
  - "A guarded blow costs `blockFatigue` and poise (damage share of max health x `poisePerHealth`, x the telegraph multiplier, x `ironPoise` for iron); at zero the guard breaks for `brokenS`."
  - "The defender's client decides its own guard and parry. A parried puppet foe is asked of its owner (parryRelay.js, a hit record `hd: 1, wn`), who holds it only when its own copy of that blow landed within 1.5 s, at that peer, not iron, once, within 8 m."
  - "A hold (`ai.staggerUntil`) streams as `ws: 1` in blowWire, so peers see parries and kit holds."
traps:
  - "The door evades only a marked foe blow (`setFoeBlowProbe`, set by sigilSetPowers.js); a direct `hurtPlayer` without the mark is not parried."
  - "The `Guard` default is `Mouse3`: every letter key is taken and Ctrl with W, S or D belongs to the browser."
dfu: []
tags:
  - combat
  - shield
  - defence
---

# Shield Guard and Timed Parry

Decision D-3 (b). Holding `Guard` (the mouse's back button by default) raises the shield in the left hand. While it
is up, a foe's melee blow or arrow keeps only part of its damage: Buckler 0.55, Round 0.45, Kite 0.35, Tower 0.25
(`DEFENCE.SHIELD_GUARD`). Holding costs fatigue, and every guarded blow costs fatigue and guard poise; heavy
telegraphed blows cost more, red hatched ones twice as much. At zero poise the guard breaks for 1.5 s.

Raising the guard just before a blow lands parries it: for 0.2 s after a raise (if the guard had been down at least
0.5 s), a blow does no harm and its attacker is held for a second. Iron blows cannot be parried.

Two bars beside the crosshair (both HUDs; the enhanced one as the reticle's `guard` and `parry` classes) show the guard, bright while the parry window is open. `tools/tellDuel.mjs
--guard` measures both against real telegraphing foes; the design note is
`docs/archive/renaissance/work/F3-active-defence.md`.
