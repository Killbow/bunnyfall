---
slug: bestiary-clues
title: "Bestiary kit: clues, plaques, and hidden sites off the maps"
domain: combat
kind: subcard
parent: bestiary-hidden-bosses
files:
  - src/bestiary/clues.js
  - src/bestiary/clueBooks.js
  - src/bestiary/plaque.js
  - src/bestiary/kitTargets.js
  - src/bestiary/bossFound.js
  - src/items/portBooks.js
  - src/systems/quest/questSessionWorld.js
routes:
  - /v1/bestiary/plaques
tables: []
related:
  - bestiary-hidden-bosses
  - bestiary-boss-receipts
invariants:
  - "A `rumour` or `npc` clue names a region (REGION_NAMES): bossRumor, a link of the rumor chain, tells it only there, on a CLUE_RUMOUR_CHANCE roll, and the session counts it among its rumor answers."
  - "A `book` clue's ref names a CLUE_BOOKS entry, merged into PORT_BOOKS: the low byte of its id matches no classic book and no PORT_BOOKS entry."
  - "A `landmark` clue carries `at`, a native spot: its carving (TEXTURE.206 record 21) reads its text and marks the boss found. Each wild site has a plaque (record 20) at `site.wild.plaque`, else 3 m past the north edge of the arena, reading the names of the first killers."
  - "A boss is found when the player's character is inside its arena, wakes it, or reads its carving; the set lives in the discovery store (kind boss; the old `BestiaryFound` record folds in and is still written). Only the wild site of a found, switched-on boss joins the landmark marks of the maps (withBossMarks, merged by point); a dungeon site never does."
  - "`registry.bossOn` is the combined switch for a hidden boss and `bestiary.bosses`: the sites, clues and stones of the client and the `off` of the relay all read it."
traps:
  - "The stones are targeted through kitTargets (`kit:` keys): one line each in the exterior target list, the click handler, and the hover label code, so no host file grows per stone."
  - "The maps redraw on a new marks array: withBossMarks returns the same one until the landmarks or the found set change."
tags:
  - bestiary
  - boss
  - clues
  - maps
---

Book clues stay on the shelves while their boss is switched on (clueBooks.js `clueBookEntries`).
