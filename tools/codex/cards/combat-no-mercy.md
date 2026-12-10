---
slug: combat-no-mercy
title: "Combat: No Mercy (Suspending Language Pacification)"
domain: combat
kind: subcard
files:
  - src/combat/noMercy.js
  - src/ui/noMercyKey.js
  - src/combat/hostCombat.js
  - src/ui/inputActions.js
  - src/ui/hudStatus.js
  - src/ui/statusTips.js
  - src/ui/enhancedHud.js
  - src/party/retinue.js
routes: []
tables: []
related:
  - enemy-species-combat-and-group-pressure
invariants:
  - "While No Mercy is on, `tryLanguagePacification` rolls nothing: the enemy stays hostile and its first-encounter edge is spent. A monster tongue still tallies 1, as a failed roll does; Etiquette and Streetwise tally nothing."
  - "Active abilities only reach hostile foes (`abilityMayStrike`), so an enemy met under No Mercy takes targeted and area abilities without a plain blow first."
  - "Switching it on does not anger enemies already calmed; a blow still does, as always."
  - "Per character: mod save vendor `bunnyfall-no-mercy` (`{ on }`), off for a new character and for a save without it."
  - "While it is on, the HUD status row leads with a warning tile (`statusTiles({ noMercy: true })`, key `nomercy`, the crossed-blades glyph, its tip in `statusTips.js`); off, the tile is gone."
traps:
  - "The key is the `NoMercy` action (Controls > Combat), Numpad7 by default (`DEFAULT_BINDINGS`); a saved binding replaces it. `installNoMercyKey` is installed beside the Discipline key in `retinue.js`."
tags:
  - combat
  - languages
---

No Mercy is a switch every character has. Each press of its key flips it and says the new state in the notice line;
while it is on, a tile in the HUD status row says so.
It only stops the encounter roll that would calm an enemy; every other use of the language skills is untouched.
