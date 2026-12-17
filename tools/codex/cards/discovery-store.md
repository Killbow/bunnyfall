---
slug: discovery-store
title: "The Discovery Store: Found Places in One Record"
domain: world
kind: overview
parent: null
files:
  - src/world/discovery/discoveryStore.js
  - src/world/discovery/mapFinds.js
  - src/world/landmarks/landmarkMarks.js
  - src/bestiary/bossFound.js
  - src/poi/poiHost.js
  - src/poi/poiLaw.js
  - src/travel/travelViewWorld.js
  - src/travel/travelViewMarks.js
  - tools/discoveryStore.test.mjs
routes: []
tables: []
related:
  - bestiary-clues
  - poi-document-and-mesh-law
invariants:
  - "Every found landmark, boss and POI is one record kind:id -> day in the mod save record Discovery."
  - "Discovery registers before Landmarks and BestiaryFound (they import it), so a restore resets the store first and the old records fold in after; nothing already found is dropped."
  - "A save still writes Landmarks { id: day } and BestiaryFound [slug] from the store, so an older client reads its marks."
  - "found(kind, id) also answers classic locations and hideouts through registered readers; those stay in the core save and LivingWorld."
  - "The maps (travel, held, 3D) and the Land View read one feed (withBossMarks over the landmark marks); a boss within MERGE_PX of a landmark is one mark with both names."
  - "A POI with marker.show 'found' is on the maps only after the finder (the landmarks' finder with POI sites) sees the player within POI_FIND_RADIUS plus REACH_PAD; drafts always show."
traps:
  - "An older client's poiFeed refuses a POI whose marker.show is 'found' (the law said boolean), so it does not stand there at all until that client updates."
  - "An older client saving over a newer save drops the Discovery record; its POI finds are lost, the landmarks and bosses come back through the old records."
tags:
  - world
  - saves
  - maps
---

# The Discovery Store

W5 (WORLD-05). `discoveryStore.js` keeps `found`, `markFound`, `listFound`, `foldFound` and `discoveryVersion`. Landmarks (`markLandmark`, `isMarked`) and bosses (`markBossFound`, `bossFound`) are thin shims over it.

- **Maps:** `withBossMarks` (bestiary/bossFound.js) merges the found bosses into the landmark marks with `mergeFinds`; `scenes/world.js` passes that one feed (`mapFinds`) to the maps and the Land View.
- **POIs:** `poiHost.marks()` shows `show: true`, and `show: 'found'` once found; `poiHost.findSites()` lists the ones still to find.
- **Checks:** `tools/discoveryStore.test.mjs`.
