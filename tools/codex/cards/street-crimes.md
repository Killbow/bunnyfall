---
slug: street-crimes
title: "Street crimes (mugging, protection money, moon sugar)"
domain: gameplay
kind: subcard
parent: theft-law-indoor-watch-and-door-tokens-overview
files:
  - src/justice/street/streetLaw.js
  - src/justice/street/streetCrimeHost.js
  - src/justice/street/streetCrimeWiring.js
  - src/justice/street/streetWords.js
  - src/items/moonSugar.js
  - src/items/moonSugarRow.js
  - src/items/moonSugarArt.js
  - public/art/bunnyfall-street/moon-sugar.png
  - tools/streetCrime.test.mjs
related:
  - theft-glint-challenge
  - world-arc-towns-talk-and-crime
invariants:
  - "Steal mode with a weapon out turns a click on a townsperson into a mugging and a click on a shopkeeper or innkeeper into a protection-money shakedown. Sheathed, the click stays a pickpocket (townTalk.js) or the shop's normal door."
  - "townTalk.js asks `streetCrime.lean` after vampire feeding and before the pickpocket; worldModes.js `streetCrimeTarget` asks `atStaticNpc` for plain people in buildings only (no quest, clerk, arena, warden, marshal, mystic, lamp or witch)."
  - "Crimes use classic numbers so the court already prices them: mugging is Assault, protection money is Criminal Conspiracy, moon sugar is Smuggling."
  - "Rackets are keyed `mapId:buildingKey`, at most 6, saved under the `StreetCrime` mod vendor with the day of each tavern's spiked keg. Days are the character's own days (ownMinutes / 1440)."
  - "Moon Sugar is template 734 (UselessItems2, stackable). Its row is in itemLaw's LAW_ONLY so the account service accepts it. Its picture is the stand-in pseudo-archive 38371 (generated art, public/art/bunnyfall-street/)."
  - "A job that works pays `questPay` (the classic no-guild quest gold roll) for the first `STREET.pay.perDay` (3) jobs of a UTC day, counted in the saved book (`big`), then the small purse, dues or price."
  - "Giddiness (bought sugar, spiked kegs) and one-try marks are not saved."
traps:
  - "The save vendor registers when streetCrimeWiring.js loads, not in bootWorld, so a save restored before the host exists is kept and handed over."
  - "Numbers are first drafts for owner review (docs/notes/street-crimes.md)."
tags:
  - gameplay
  - crime
---

# Street crimes

Three crimes beyond stealing and pickpocketing, all on the Steal interaction mode. Mugging: threaten a townsperson with
a weapon out for their purse. Protection money: lean on a shopkeeper or innkeeper, then collect from them once a day in
person. Moon sugar: found on marks and paid by alchemists; used from the pack it is palmed and sold with the next
Steal click, or stirred into a tavern keg so the giggling patrons' purses can be lifted for two game hours.
Each job that works pays a quest's worth, three times a UTC day. `STREET` in streetLaw.js holds every number. Switch: `CONTENT.streetCrimes`.
