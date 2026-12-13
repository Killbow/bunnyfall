---
slug: caverns-surveyor-escort
title: "Caverns: The Trapped Surveyor"
domain: economy
kind: subcard
parent: caverns-mine-situations
files:
  - src/net/mine/mineSituations.js
  - src/net/mine/mineBrain.js
  - src/systems/mine/mineSurveyor.js
  - src/systems/mine/mineSituationStand.js
  - tools/mineSurveyor.test.mjs
related:
  - caverns-mine-situations
invariants:
  - "A situation kind (`surveyor`, weight 2): trapped in the last side chamber of the Deep (else its last hall), never the den. Pays the `surveyor` find at tier 3."
  - "The `sit` word (world305 for lead/home/lost): `fix` puts a plank in the cave-in, MINE_SIT.fixes of them, each raising MINE_SURVEYOR.digAlarm; the last sends `sit:free`. `lead` needs an account and takes the lead, or renews it; another account may take it only after staleS without renewal. `home` and `lost` come from the leader only and end it. `take` needs home."
  - "The page of the leader walks them on the trail of its player (createSurveyorTrail): they keep `gap` behind, and a step over `jump` (a rope, a fall) is taken at once. A hostile creature within hurtR takes hurtPerS of 100 health; at 0 the page sends `lost`. Within homeM of the mouth it sends `home`. On home every page with an account asks its share."
  - "Other pages show them at the cave-in unless another account holds a fresh lead. Health is kept only on the page of the leader."
tags:
  - caverns
  - mining
---

An escort job in the deep: dig them out, which is loud, then keep the creatures off them all the way back up.
