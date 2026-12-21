---
slug: fight-verbs-heavy-swings-dodge-window-and-fight-state
title: "Fight Verbs: Chosen Cuts, Heavy Swings, Dodge Window, Fight State"
domain: combat
kind: subcard
parent: feud-telegraphs-and-revenants
files:
  - src/combat/swingIntent.js
  - src/combat/heavySwing.js
  - src/combat/basicPose.js
  - src/combat/dodgeWindow.js
  - src/combat/combatState.js
  - src/audio/combatScore.js
  - src/combat/playerWeapon.js
  - src/combat/weaponRig.js
  - src/combat/balance/defence.js
  - src/scenes/frame/inputFrame.js
  - src/player/moveFeel.js
  - src/ui/enhancedHud.js
  - tools/fightVerbs.test.mjs
  - tools/benchDodgeCooldown.test.mjs
routes: []
tables: []
related:
  - shield-guard-and-parry
  - weapon-grip-dodges-and-charged-leaps
  - weapon-press-buffer
invariants:
  - "In the click swing modes (WeaponSwingMode 1 and 2) a press cuts by the movement keys held (`intentStrike`): forward StrikeDown, back StrikeUp, a side key that side, forward plus a side the diagonal. With no key the side cuts alternate and the swing is not chosen, so it takes neutral mods. Gesture mode is unchanged."
  - "`_meleeEvent` sets `swingChosen` whenever the rig takes the press ('started' or 'queued'), not only on `true`."
  - "Charging needs pref `heavySwings` on (default) and `WeaponSwingMode` 1 (Click): holding after a swing fills `charge.held` only while the machine is Idle; a release at `HEAVY.minS` or more swings `heavyStrike` with `heavy` = `chargeLevel`. Mode 2 (Click or Hold, the Bunnyfall default) always repeats while held, pref on or off."
  - "`heavy` is set in `_swing` before `machineAttack`, so `swingTempo` returns `HEAVY.tempo` from the first frame; it clears on 'done' and in `endLoadoutAttack`. In `resolveHit` the term `strike.heavy` scales a plain landed blow by `heavyMult` and holds a non-`bossLike` foe `heavyHoldS`."
  - "A dodge waits `DEFENCE.DODGE.cooldownS` from its start, costs nothing, and evades marked foe blows for `iframeSPerM` x distance seconds, at most `iframeMaxS` (registered evasion `dodge-window`)."
  - "`combatEngaged` is true for `calmS` after a blow landed or taken, a parry or a dodged blow; after a kill it ends `calmAfterKillS` later once no live hostile foe is within `nearM`. Pref `combatMusic` off turns it off."
  - "While engaged, `combatScoreFrame` holds the music chain (after the boss scores, before the place's director), the calm HUD stays up and the view narrows `FIGHT_FOV_DEG`."
  - "`basicPose` poses the weapon only when no technique blow does: plain swings at `PLAIN_SWING_SHARE` of the strike shape, heavy swings in full, and a draw-back while charging; strength is the Technique camera motion setting."
traps:
  - "`endLoadoutAttack` calls `cancelHold`, which clears `_clickHeld`: a held button after a dodge reads as a new press."
  - "Numbers in `HEAVY` and `DEFENCE.DODGE` are placeholders for the owner's tuning."
dfu: []
tags:
  - combat
  - feel
  - music
---

# Fight Verbs

Phase 2 of the modernization audit (2026-12-20). The click swing modes now let the player choose the cut with the
movement keys, so Long Blade's Edge, which builds from changing direction, rewards a choice. Holding the attack
button after a swing charges a heavy blow that swings slower, hits harder and staggers ordinary foes.

The dodge has a cooldown instead of a cost, and its invulnerability grows with how far it carries (owner, 2026-12-20).
A fight has its own generated music, keeps the HUD from resting and narrows the view a little; boss scores still win.
