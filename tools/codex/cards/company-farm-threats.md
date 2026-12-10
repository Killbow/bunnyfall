---
slug: company-farm-threats
title: "Company Farm Blight and Prowler Threat Rules"
domain: account
kind: subcard
parent: homes-camps-guilds-and-territories
files:
  - src/net/farm/threatLaw.js
  - src/net/farmGardenLaw.js
  - src/scenes/farmingMode.js
routes: []
tables: []
related:
  - company-farm-upgrades
  - company-farm-market-day
invariants:
  - "The threat simulation advances from the garden's cursor (`garden.threat.at`) in fixed steps, with dice hashed from the farm, bed, and step (`hash01` over `mapId`, bed id, and step), so any side that settles a garden gets the same result."
traps:
  - "Changing a `hash01` input order or a blight constant changes the outcome of gardens already in progress on every side that settles them."
dfu: []
tags:
  - farm
  - blight
  - threat
---

# Company Farm Blight and Prowler Threat Rules

`src/net/farm/threatLaw.js` decides which beds catch blight and when a prowler comes at night. `settleBlight` walks each missed step from the garden's saved cursor up to `BLIGHT_STEPS_MAX` steps, spreads blight among beds of the same crop, and lowers the chance for rotated crops (`blightChance`). Prowler visits roll once per day (`PROWL_CHANCE`) and start inside the night window. The client reads it through `src/net/farmGardenLaw.js` and `src/scenes/farmingMode.js`.
