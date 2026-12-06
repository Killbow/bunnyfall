---
slug: bestiary-boss-rewards
title: "Bestiary kit: boss spoils, reward hooks, and Sir Aldric the Drowned"
domain: combat
kind: subcard
parent: bestiary-hidden-bosses
files:
  - src/bestiary/enemies/sir-aldric-the-drowned.js
  - src/bestiary/bossRewards.js
  - src/bestiary/bossGear.js
  - src/bestiary/hooks/aldricSword.js
  - src/bestiary/hooks/tarnishedSword.js
  - src/items/lawShopRows.js
  - server-account/src/bestiary.js
  - server-account/src/titles.js
  - server-account/migrations/0257_bestiary_titles.sql
routes:
  - /v1/bestiary/claim
tables:
  - players
related:
  - bestiary-boss-receipts
  - bestiary-clues
  - bestiary-boss-show
invariants:
  - "The corpse of a standing boss is empty: its spoils come from the claim answer (bossSpoilItems). `exclusive` gives the loot table, the item and the trophy of its file; `ordinary` the table alone; `none` nothing."
  - "A reward hook (BOSS_REWARD_HOOKS) mints the item and the trophies by key. A Legendary reward is a BOSS_GEAR record registered in lawShopRows.js, so the item law knows it."
  - "The title is a TITLES key: the claim batch adds it once to `players.boss_titles`, only on an exclusive claim, and titlesHeld reads it through bossTitlesFor."
  - "Sir Aldric wakes at his shore site from hour 0 to 2 while the player carries an item keyed `aldric-sword`. A Rattler spawning in the Daggerfall wilds bears it on a 5% roll, never while the player carries one (tarnishedDrop, kept with keepLoot)."
traps:
  - "A move fires one pattern in every phase: his fan, ring, wall and spiral ride hurl, ring, aimed and pyre."
  - "Hazards are arena-wide and the clients other than the owner do not know the phase, so his surges keep one beat in every phase."
tags:
  - bestiary
  - boss
  - rewards
---

His theme and effects are in the card for the boss show (bestiary-boss-show).
