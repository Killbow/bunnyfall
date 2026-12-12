---
slug: travel-options-journey-stamina-and-road-camp
title: "Journey Stamina, the Worn-Out Stop, and Road Camps"
domain: world
kind: subcard
parent: travel-options-journey-overview
files:
  - src/travel/journeyStamina.js
  - src/travel/roadCamp.js
  - src/world/worldTick.js
  - src/travel/travelViewWorld.js
  - src/travel/travelOptions.js
  - src/mods/rrInstall.js
  - src/scenes/frame/hudFrame.js
  - src/travel/travelMapWorld.js
  - src/ui/travelControlUI.js
  - src/systems/survival/camps.js
  - src/scenes/world.js
routes: []
tables: []
replacesBible: []
related:
  - travel-options-journey-overview
  - travel-options-pace-dials-and-rate-ceilings
  - rest-arc-campfires-charges-and-dungeon-fires
invariants:
  - "While `journeyNow()` answers (a journey walks the player outdoors, registered by `setJourneyReader` in `travelViewWorld.js`), a Default or Running minute in `tickPlayerMinutes` costs `journeyDrain` instead: `min(maxFatigue / (JOURNEY_DAY_HOURS * 60), WALK_MINUTE_COST)` a minute, times the fatigue multiplier. `JOURNEY_DAY_HOURS = { road: 16, open: 12 }`."
  - "Roleplay Realism's encumbrance round charges nothing on a journey; its overload (`encOver`, at most 0.9) multiplies the journey cost by `1 + encOver` through `setJourneyLoadReader`."
  - "The journey panel's Camp button (both looks) stops the journey and calls `offerRoadCamp({ worn: false })`, which pitches at once without a question."
  - "Swimming, climbing, jumping, resting and standing keep their normal cost. One tick charges at most `JOURNEY_MINUTES_MAX = 10` minutes; the fraction carries in `entity._journeyCarry`."
  - "Every journey, reckless too, stops below the cautious fatigue minimum. The stop calls `deps.offerCamp` (`camps.offerRoadCamp`); when that returns false the classic `MsgLowFatigue` box shows."
  - "`offerRoadCamp` asks only where camps are usable. `campGearOf` picks a charged Campfire, then a tent, an Ember Jar, then a Bedroll. Yes places it and opens the rest at it."
  - "A night spent at one's own fire or tent outside towns, buildings and dungeons sets `entity._roadRestedUntil = now + ROAD_RESTED_HOURS * 60` (16 h); a road-rested journey minute costs `ROAD_RESTED_SHARE = 0.75`."
traps:
  - "`_roadRestedUntil` and `_journeyCarry` are not saved on purpose; a reload loses at most one day's discount."
  - "A Bedroll night gives no road-rested bonus: `spendNightNear` returns before `roadNight` on that path."
dfu: []
tags:
  - travel-options
  - fatigue
  - camp
  - journey
---

# Journey Stamina, the Worn-Out Stop, and Road Camps

At travel rates up to x100, the classic per-minute walking cost emptied the fatigue bar in seconds of real time, and a toggled run cost eight times as much, so journeys stopped constantly. `src/travel/journeyStamina.js` makes a journey cost a travel day's share of the bar per minute, so a full bar lasts at least 16 hours on a road (12 off it) whatever the stride. A character whose plain walk lasts longer keeps the walk's cost, and a heavy load shortens the day instead of draining on top of it.

When the bar runs low, every journey stops and offers to make camp on the spot (`camps.offerRoadCamp`, gear chosen by `src/travel/roadCamp.js`). A night slept at one's own camp in the open leaves the character road-rested for the next 16 hours of travel.
