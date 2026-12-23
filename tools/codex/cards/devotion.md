---
slug: devotion
title: "Devotion (patron gods, daily prayer, temple work)"
domain: systems
kind: subcard
parent: realm-featured
files:
  - src/net/devotionLaw.js
  - src/systems/devotion/devotionState.js
  - src/systems/devotion/devotionWiring.js
  - src/systems/devotion/devotionWords.js
  - src/systems/devotion/templeGames.js
  - src/ui/devotionWindow.js
  - src/net/hallWorkLaw.js
  - src/systems/devotion/hallWorkWords.js
  - src/trade/shopRows.js
  - src/ui/templeWorkWindow.js
  - src/ui/covenWindow.js
  - src/ui/guildServiceWindow.js
  - src/systems/devotion/devotionArt.js
routes: []
tables: []
related:
  - realm-featured
  - daily-road
invariants:
  - "Per character, client only: mod save data `bunnyfall-devotion`, cleaned by `cleanDevotion` on restore. No server route, no gold."
  - "A blessing holds while `prayedGod === patron` and `prayedDay` is today's UTC day (`dayOf`). It is the entity fold `devotion`, applied only to the entity bound with `bindDevotion`."
  - "Divines are prayed to at their temple (guild window `prayer` hook, key P); Princes at a Witches' Coven (coven window `prayer` hook) or a placed household shrine (model of `MORE_DECOR_PIECES` 'shrine')."
  - "The patron changes at most once every `SWITCH_DAYS` real days; devotion to every god is kept."
  - "Temple work counts only at the patron's altar and only for the first `WORK_COUNTED_A_DAY` games a day that scored 50 or more."
  - "Guild and shop work (hallWorkLaw.js) pays skill uses only, 3 counted games a day per kind of place, saved as `bunnyfall-hall-work`."
traps:
  - "The switch `devotion` in contentOff turns off the rows, the shrine and the fold together."
  - "Numbers were approved by the owner on 2026-12-23 (docs/notes/devotion.md); change them only with the owner."
tags:
  - systems
  - temples
  - blessings
---

# Devotion

A character picks a patron god by praying to it. A prayer blesses the character until midnight UTC with an attribute and a skill bonus. Divines grow stronger with devotion (tiers at 30 and 100), earned by praying and by temple work: the candle vigil and the litany (`templeGames.js`). Daedric Princes give a larger flat gift with a price on another attribute. Numbers and the god table are in `docs/notes/devotion.md`.
