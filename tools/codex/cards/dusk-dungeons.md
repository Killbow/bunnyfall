---
slug: dusk-dungeons
title: Dusk Dungeons and Duskglass
domain: combat
kind: subcard
files:
  - src/net/dusk/duskLaw.js
  - server-account/src/dusk.js
  - src/world/dusk/duskLocation.js
  - src/world/dusk/duskDungeon.js
  - src/systems/dusk/duskHost.js
  - src/systems/dusk/duskWiring.js
  - src/systems/dusk/duskWords.js
  - src/ui/dusk/duskBurn.js
  - src/items/duskAmulet.js
  - src/items/duskAmuletRow.js
  - src/items/duskglassGear.js
routes:
  - /v1/dusk/state
  - /v1/dusk/burn
  - /v1/dusk/enter
tables:
  - dusk_runs
related:
  - duty-finder
invariants:
  - "A run copies the dungeon the amulet was burned in, as built, with map id spawnedMapId(DUSK_SALT 41, run % 1000, floor(run / 1000)), so its relay room holds that party alone. dungeonSizeFor returns 'full' for it."
  - "The service counts DUSK_BURNS_DAY burns per character and UTC day in the INSERT itself; only listed members may enter or mine the run."
  - "Duskglass veins (svein:<run>:<slot>) are mined once per member, need mining rank 90 and skip the vein day check; the service admits them DUSK_HARVEST_GRACE_S past the run's life."
  - "Plain dusk foes take x3 health and x2 damage; elites take the elite scaling alone, so every foe stays under foeBounds' dungeon bound."
  - "Duskglass gear is material 9 (Daedric) with a recipe ending ':duskglass'. The step (weapon +1 modifier, plate +2, shield +1) is read from item.recipe, never from the material."
  - "The amulet burns in a MAPS.BSA dungeon (locationIndex >= 0) or a roadside dungeon (spawned under WORLD_SALT); duskBurnRefusal refuses every other made place, and a dungeon built small (dungeonSizeClass, the size its label shows). The host keeps the open run from /v1/dusk/state and mapMarks() rings its site on the maps (beside the bounty rings) until at + DUSK_RUN_LIFE_S; duskSitePixel looks the mapId up first, then decodes a roadside id. Duskglass veins stand by interior, dry foe markers only (duskVeinMarkers; border-block rooms are mostly sealed) and are marked at DEEP_DELVER_M. The service caps burns per account (burner), not per character. The copy drops the source's elite, daily Elite Dungeon and wild hall marks."
  - "A member who walks into the run's source dungeon while it is open (the burner too) is asked back in once per visit; entering never counts a burn."
  - "Dusk Cores are paid on each client, once per foe, to a player who saw it standing and is within DUSK_LOOT_REACH_M."
traps:
  - "The dungeon session level is keyed 'dusk:<run>' (characters/dungeonLevel.js); the copy shares its source's locationId."
  - "Starfall Glass (items/starglass.js) and the naval 'starglass' good are different things."
tags:
  - dungeon
  - party
  - crafting
---

Any Mages Guild sells a Dusk Amulet for 50 Dusk Tokens (A row in the guild window). Using it from the pack inside an online dungeon plays the burn and opens the run; party members inside the same dungeon are asked to follow. The numbers, approved by the owner, are in docs/notes/dusk-dungeons.md.
