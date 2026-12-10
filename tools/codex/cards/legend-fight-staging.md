---
slug: legend-fight-staging
title: "Legend Fights: the Shared Show, Score, Warnings and Effects"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/systems/legend/legendShow.js
  - src/ui/legend/legendShowView.js
  - src/audio/legendScore.js
  - src/audio/legendBand.js
  - src/systems/legend/legendZones.js
  - src/systems/legend/legendFx.js
  - src/systems/legend/odileShow.js
  - src/systems/legend/orreryShow.js
  - src/systems/legend/legendStages.js
  - src/render/spriteFxPass.js
  - src/scenes/frame/inputFrame.js
  - tools/legendShow.test.mjs
routes: []
tables: []
related:
  - legend-james-chase
  - legend-odile-stage
  - legend-corvin-orrery
  - sifrit-arena-rift-and-court
invariants:
  - "Every chapter fight makes one `createLegendShow` when its level stands; `open()` starts on the first frame drawn, and a host holds its first move while `opening(t)` is true."
  - "The bar is the game's boss bar (`drawGateBossBar`) with exactly two phase ticks; the cards are `drawGateTitleCard`; both are dropped by `close()` in the level's teardown."
  - "Generated songs (`LEGEND_SONGS`, built with egScore's `makeScoreSong`) play through `legendScoreFrame`, first in the music chain in `inputFrame.js`; `setLegendScore(null)` hands the music back."
  - "Area warnings are drawn with the foes' ground telegraph (`setLiveBlow` + `zoneBlow`) and judged with `inZone` on the tactics clock; Odile's beat ring is laid out again every frame from the song's clock instead, so it cannot drift from the music."
  - "A look's optional `lamp` multiplies the dungeon's point-light colours (`legendStages.lamps`, applied in the worldModes dungeon arm)."
traps:
  - "Songs are composed in code and were never listened to; every new damage, push, timing and rate is unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - audio
  - fx
---

# Legend Fight Staging

The Legend bosses are the capstones of the game, so each one shares a staging layer: a letterbox and title card on
entry, the boss bar with a callout for the current task, a generated score that changes with the fight's phase, a
victory card and sting, ground warnings for area attacks, and pixel effects from the MIT Sifrit and Engine Fall
sheets recoloured per boss through the sprite pass's `tint`.

James has a cold ghost-light, a halo of letters, flung letters and a last-stand storm in the stable, and fades once the last letter is taken. Odile has a
WebAudio band on the bard synth's clock, a beat ring, lamps and ambient light per verse, red rushers with a warning
over the nearest, and a crowd that crumbles at the end. The orrery has glowing joins, a set piece per broken ring,
shard warnings, a cold flash per mark and Corvin's trail of light as he looks up.
