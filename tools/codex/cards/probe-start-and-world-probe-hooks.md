---
slug: probe-start-and-world-probe-hooks
title: "Probe Starts and World Probe Hooks"
domain: tooling
kind: subcard
parent: performance-online-frame-overview
files:
  - src/world/worldProbes.js
  - src/scenes/world.js
  - tools/frameProbe.mjs
  - tools/firstHourProbe.mjs
  - tools/lib/bench.mjs
  - tools/probeStart.test.mjs
  - tools/benchStrike.test.mjs
routes: []
tables: []
related:
  - melee-sight-hit-detection
invariants:
  - "probeStartPixel reads `at=<px>,<py>` or `at=landmark:<id>` only under ?shot; a played page ignores it. probeArrive travels there after boot and sets globalThis.__probeArrived, which frameProbe waits for before measuring."
  - "__probeTravel(x, y) and __defeatFoesNear(r) exist only under ?shot. The second beats hostile foes through exteriorFoes.damageFoe, the pool's own damage and death path."
  - "The bench's foe() stands a real enemy entity on open ground and strike() runs PlayerWeapon.resolveHit through meleeSight; the host's damage is not applied."
traps:
  - "A landmark start waits for the landmark sites, which are sited after boot (up to two minutes)."
  - "The first-hour probe must not type the classic map's keys when no map is open: a destination's letters are game keys."
---

Browser probes need to start where the cost or the bug is, not only in a town (WORLD-10). Starts and shortcuts live in
`worldProbes.js`, the shot-mode helpers, so `world.js` grows by a line. The first-hour probe takes each shortcut only
after it has checked the player's own path (the Overworld ride setting out; the map refused with enemies near) and
names the shortcut in its output. Frame baselines for the wilds, a fort and a landmark are in
`docs/archive/renaissance/TESTING.md`.
