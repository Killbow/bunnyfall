---
slug: weapon-press-buffer
title: "Weapon Press Buffer (Melee and Bow)"
domain: combat
kind: subcard
parent: ranged-draw-cost-and-release-pricing
files:
  - src/combat/playerWeapon.js
  - src/combat/weaponRig.js
  - tools/inputBuffer.test.mjs
  - tools/lib/bench.mjs
routes: []
tables: []
related:
  - ranged-draw-cost-and-release-pricing
  - martial-swing-pace-and-frame-floor
  - shield-guard-and-parry
invariants:
  - "`weaponRig.attackInput` latches a press edge (`_pressLatched`) until the next `frame()`, which passes it to `PlayerWeapon.gesture` as `pressed`; a click released before the frame still swings."
  - "A melee press the busy machine refuses is kept one deep for `MELEE_PRESS_BUFFER_S` (0.2 s of weapon time) and tried each frame; more presses only renew it. A mode 2 hold repeats but is not buffered."
  - "`startMelee` answers true (started), another truthy value (taken elsewhere, e.g. queued behind an ability; the rig answers 'started' or 'queued') or false (refused, keep the buffer)."
  - "With BowDrawback on, a press the recovering bow refuses draws on the first legal frame while the button stays down; a release drops it."
  - "`cancelHold` (and so `endLoadoutAttack`, the dodge) drops the melee buffer."
traps:
  - "The rig's `startMelee` must never answer true: the rig plays `fpAttack` inside the callback, and a true answer would make the frame play it twice."
dfu: []
tags:
  - combat
  - input
---

# Weapon Press Buffer (Melee and Bow)

Renaissance F1 (FEEL-02) and F2 (FEEL-03). Presses the weapon cannot take yet are kept, not dropped. A melee click
in the last 0.2 s of a swing swings on the first free frame; a click shorter than a frame swings; mashing gives one
swing. A bow press held through the recovery draws as soon as the bow can. `tools/inputBuffer.test.mjs` covers the
gesture paths and a sub-frame click through the real rig on the node bench.
