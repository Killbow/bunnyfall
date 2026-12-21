---
slug: caverns-mine-track-and-timber
title: "Caverns: Cart Track, Timber Frames and Parked Carts"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/world/mine/mineTrack.js
  - src/systems/mine/mineTrackStand.js
  - src/systems/mine/mineHost.js
  - tools/mineTrackBake.mjs
  - tools/pngIO.mjs
  - src/ui/credits.js
related:
  - caverns-mines-overview
invariants:
  - "Laid from the cavern plan alone (`mineTrackPlan(layout)`): every visitor sees the same track and nothing goes on the wire. A dome mine lays none."
  - "Rails run only on main-line tunnels: tunnels whose every point is in `layout.rails`. Each end of the line gets a bumper and one parked cart."
  - "Timber frames stand every `MINE_TRACK.frameEvery` tunnel points, never within `frameSkip` points of a tunnel's ends or `frameClearR` radii of a rock wall; posts stand `frameOut` of the radius out, under the capsule roof (floor + r/2 + sqrt(r^2 - w^2)) less `frameRoom`."
  - "No collider, like the drill rigs and lamps. The whole plan is merged into one model (`mergeMineTrack`), one draw per mine."
  - "Its two pictures use MINE_ART_ARCHIVE records `MINE_TRACK_RECORDS` (370, 371); tools/mineArtRecords.test.mjs keeps them apart from the other mine records."
tags:
  - mines
  - caverns
  - props
---

# Caverns: Cart Track, Timber Frames and Parked Carts

The cavern plan has always carried `rails`, a point line from the mouth down the main tunnels; nothing drew it before. `src/world/mine/mineTrack.js` turns it into dressing:

- **Pieces:** Loafbrr's "Mines and Caves Set" (CC0). `tools/mineTrackBake.mjs <MineAndCavesSet folder>` gives the set's materials their diffuse PNGs (the glTF has none), drops the `-colonly` collision copies, and bakes `Rail_B`, `Rail_End`, `Post_A`, `Beam_A` and two cart groups through the World Builder's glTF law into `public/art/bunnyfall-mine/mine-track.{json,bin}`. The set's pictures are atlases, shrunk to 128 texels rather than 64. `pngIO.readPng` reads 16-bit RGB(A) for them.
- **Plan:** `mineTrackPlan` places one rail between each pair of main-line points (scaled to the gap, pitched with the slope), a bumper and cart at both ends, and post-post-beam frames square to each tunnel's run.
- **Stand:** `standMineTrack` (called from `mineHost.standRest`) loads the pieces once a page, merges the plan into one mesh and pushes one dynamic draw, dropped with the mine's teardown or if another mine stood meanwhile.
- Not playtested on real hardware.
