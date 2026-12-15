---
slug: enemy-spell-wind-ups
title: "Enemy Spell Wind-ups"
domain: ai
kind: subcard
parent: feud-telegraphs-and-revenants
files:
  - src/ai/castTell.js
  - src/characters/enemyCasting.js
  - src/ai/tactics.js
  - src/bestiary/moves.js
  - src/ai/puppetBlows.js
  - src/render/foeTelegraph.js
  - tools/castTell.test.mjs
routes: []
tables: []
related:
  - enemy-telegraphs-poise-and-punish
  - arena-enemy-telegraph-blows
  - bestiary-moves-and-combos
invariants:
  - "With the tactics brain on, `EnemyCaster.update` holds a cast decision and starts a `cast` wind-up (a lane to the target); it returns the decision only on the frame the wind-up lands (`blow.castAt`)."
  - "A wind-up broken by a stagger, knockback, lost target or the brain switching off drops the held spell: nothing is cast and no magicka is spent."
  - "A touch spell winds up for `MOVES.cast.touch` and whiffs if its target is beyond `MELEE_DISTANCE` when it lands."
  - "A spell on the caster alone (rangeType 0), a puppet, and classic AI cast at once, as before."
  - "`cast` is `MOVE_WIRE[2]`; peers that do not know it draw the aimed lane, and peers hold no swing and judge no verdict for it."
traps:
  - "The hosts still call `caster.update` and `castEnemySpell` unchanged; the hold lives in the caster, not the host."
  - "`pickRangedSpell` and `pickTouchSpell` never pick rangeType 3, so there is no circle shape for blasts round the caster."
dfu: []
tags:
  - telegraph
  - spells
  - enemies
---

# Enemy Spell Wind-ups

An enemy caster used to release its spell on the frame it decided to. With the tactics brain on (the `enhancedAI`
preference, or a kit that always fights with tactics), `src/ai/castTell.js` turns the decision into a short wind-up
drawn on the ground as a lane from the caster to its target, the same way heavy blows are shown.

The caster stands still while the lane tracks its target. When the wind-up lands, `castTurn` in `src/ai/tactics.js`
sets `castAt` on the blow and the caster hands the held decision to the host, which casts it through
`castEnemySpell` exactly as before. Missiles wind up for 0.8 s and touch spells for 0.5 s, scaled by
`windupSeconds` (young foes slower, elites quicker).

Hitting a caster hard enough to stagger it, knocking it back, or leaving its sight during the wind-up cancels the
spell. That gives a player a reason to close in on a caster or interrupt it, and a clear moment to dodge.
