---
slug: druids
title: "Druids: The Borrowed Skins, Animal Forms, Druid Spells, Groves"
domain: systems
kind: overview
parent: null
files:
  - src/systems/druid/druidIds.js
  - src/systems/druid/druidSpells.js
  - src/systems/druid/druidBook.js
  - src/systems/druid/druidForms.js
  - src/systems/druid/druidZones.js
  - src/systems/druid/druidFlower.js
  - src/systems/druid/druidRuntime.js
  - src/systems/druid/druidWorld.js
  - src/systems/druid/druidGroves.js
  - src/systems/druid/druidGroveHost.js
  - src/systems/druid/druidArt.js
  - src/items/bookRead.js
routes: []
tables: []
replacesBible: []
related:
  - gadgets
invariants:
  - "Druid spells are made-spell records pinned to indexes -46301..-46309 (druidIndexOf); a spell counts as druid only by that index, and a shape is worn while a live active effect carries its bundleSpellIndex."
  - "Port book 430 is The Borrowed Skins; it joins random book draws through RANDOM_BOOK_IDS in books.js, not BOOK_IDS, which also feeds prices and shelves."
  - "Peers see the worn shape as pose field `dk` (1..5), checked by validDruidPose in wire.js; the relay must be updated with the client."
traps:
  - "Each spell has one cheap classic slot that sets its cost and length; the bear pool and regeneration, Entangle's root and long slow, Barkskin's damage cut and thorns are code (druidRuntime.js). Full classic slots cost 400-900 magicka."
  - "All numbers in druidIds.js are placeholders and unplaytested; flag changes for owner review."
tags:
  - druids
  - magic
  - books
---

Reading The Borrowed Skins (`bookDoor.js` calls `tellBookRead`) teaches all nine spells. Forms last 3 rounds plus 1
per level (20 s at level 1, 5 s more per level); the Social Interact key (F) ends a shape. `druidForms.js` folds stat
and skill mods, shrinks the rat and spider (`bodyScale`), lets the spider cling to ceilings, gives a bat that ends in
the air a slowfall round and ends the fish shape out of water. Rats spare a player in rat shape who has not struck
them (`registerLocalPlayerSpare`). Spore Bloom lays a mushroom patch that hurts foes each second (`druidZones.js`).
Commune grows a flower that follows the player, names the nearest creature, counts undead and animals, points to the
nearest grove outdoors and teaches one stock spell a game day; casting fire near her sends her away.

Groves (`druidGroves.js`) are a pure function of 2x2-pixel world cells; the host drops sites in towns, water or on
slopes. The Grove Keeper gives the book once per character (`DruidGroves` save data). Stones, the mushroom ring,
the flower, the spore puff and the Keeper are generated art in `public/art/bunnyfall-druid/`, loaded by `druidArt.js`
as stand-in archive 38371; trees, stump and small flowers stay classic.
