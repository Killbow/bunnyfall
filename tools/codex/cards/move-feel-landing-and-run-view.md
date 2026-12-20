---
slug: move-feel-landing-and-run-view
title: "Movement Feel: Landing Dip, Running View, Gradual Start"
domain: characters
kind: subcard
parent: controls-keybinding-registry-overview
files:
  - src/player/moveFeel.js
  - src/player/climbFeel.js
  - src/player/moveAxes.js
  - src/platform/settings.js
  - tools/moveFeel.test.mjs
routes: []
tables: []
related:
  - controls-keybinding-registry-overview
invariants:
  - "MoveFeel.update runs in createClimbFeelHost.frame after the motor; its fx (eye drop, pitch, fov) is added in view(), pitch() and fovRad(), first person only."
  - "A landing after at least LAND_MIN_AIR_S of air (climbing, swimming and levitating do not count) dips the eye by landingDip(air, fell), capped at LAND_MAX_M, on an exact critically damped spring whose lowest point equals the dip."
  - "Running above RUN_MIN_SPEED widens the view by RUN_FOV_DEG, eased over RUN_FOV_TAU."
  - "Both follow HeadBobbing and are off with reduced motion (moveFeelEnabled)."
  - "Controls/MovementAcceleration (DFU Gradual Start And Stop, moveAxes.js) is True in PORT_DEFAULTS; a player's own stored False still wins."
traps:
  - "DFU's HeadBobber never runs its landing bounce (Update returns while not grounded); the dip is Bunnyfall's own."
---

The numbers live in `MOVE_FEEL` (`moveFeel.js`) and are documented in `docs/notes/characters.md`. They are tuning, not
classic rules, and were set without a play session at real frame rate.
