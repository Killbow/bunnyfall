---
slug: critter-friends
title: "Critter Friends: Wild Critters as Gathering Companions"
domain: world
kind: subcard
parent: wild-critters
files:
  - src/world/critters/palLaw.js
  - src/world/critters/pals.js
  - src/world/critters/palHost.js
  - src/world/critters/palFarm.js
  - src/world/critters/critterHost.js
  - src/guilds/farmDoor.js
  - src/professions/gatherHost.js
  - src/net/profBook.js
  - server-account/src/farmPals.js
  - server-account/src/profHarvest.js
  - src/ui/companionRoster.js
  - tools/critterPals.test.mjs
routes:
  - /v1/farms/pal
tables: []
replacesBible: []
related:
  - wild-critters
  - company-farm-market-day
invariants:
  - "A wild critter becomes a friend only when the player carries her treat (palRecruit); a plain feeding only makes her follow for a while."
  - "A treat or a basket is paid for by /v1/farms/pal: the crop leaves the Company Stores of the member's own farm in one guarded batch (mustChange), or nothing does. The treat and the experience are kept in the character's save (`bunnyfall-critter-pals`)."
  - "One friend is out at a time. She never fights, takes no companion slot and is not a target for foes."
  - "The harvest's yield bonus is drawn only when `palHelps(pal, profession, kind)` is true, after the territory die, so a harvest without one draws exactly what it always drew. The level is client-claimed and clamped (palYieldPct)."
  - "Peers learn who walks with a player from the look's `pa` (validLook keeps only a known kind); the look's body key ignores it."
traps:
  - "Every number in palLaw.js (treat costs, basket, food experience, level table, yield percent) is a draft for the owner's balance review."
  - "The companion is drawn only on the outdoor pass; indoors and in dungeons she waits, though her bonus still counts there."
  - "Wooly has no trade: company only."
dfu: []
tags:
  - critters
  - companions
  - gathering
  - farms
---
# Critter Friends

The seven wild critters (`wild-critters`) can be won over as companions (switch `critterPals` in `contentOff.js`).

## Getting one

At the door of one of the player's own Company farms, the row **Critter treats** (`palFarm.js`, through `farmDoor.js`)
trades a heap of one crop from the Company Stores for a kind's treat (`PAL_TREATS`). Offered to a wild critter of that
kind (`critterHost.js`), the treat wins her over: she leaves her spot for the day and walks beside the player.

## Levels

A friend levels 1 to `PAL_LEVEL_MAX` on experience: one fresh food from the pack, fed by pointing at her
(`PAL_FOOD_XP`, a favourite `PAL_FAVOURITE_XP`), or a basket of her crop at the farm (`PAL_BASKET`). Talk mode pats her.

## Help

Each kind helps one gathering trade (`PAL_HELP`): Mosscap herbs, Dumpling foraging baskets, Puddle fishing, Tritail
hunting, Fledge logging, Puddling mining. The harvest body carries `pal` and `palLv`; the account service scales the
yield by `palYieldPct(level)` with `scaleQty`, as the territory bonus is.

## Showing

`palHost.js` walks the companion out (`palStep`: trails at `PAL_TRAIL_METRES`, runs to catch up, snaps past
`PAL_SNAP_METRES`) and every peer's named by their look's `pa`, with the critters' own strips. The Companions page lists
friends, their level and treats carried, and sends one out or home.
