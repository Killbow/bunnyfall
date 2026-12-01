---
slug: overland-trade-overview
title: "Overland Trade: Land Goods, Linked Regions, the Cargo Lock and Hold-ups"
domain: trade
kind: overview
parent: null
files:
  - src/trade/overland/landGoods.js
  - src/trade/overland/regionGraph.js
  - src/trade/overland/tradeBook.js
  - src/trade/overland/tradeMarket.js
  - src/trade/overland/tradeDesk.js
  - src/trade/overland/tradeHost.js
  - src/trade/overland/cargoLock.js
  - src/trade/overland/roadDanger.js
  - src/trade/overland/holdUpHost.js
  - src/trade/overland/townRumors.js
  - src/ui/tradeWindow.js
  - tools/tradeRegionsReport.mjs
routes: []
tables: []
related:
  - held-map-overview
invariants:
  - "Land goods are 17 items (ids 2200..2216) minted by mintLandGood and stamped tradeFrom (a packed town pixel, region 0..61 except 31); stacks merge only with the same origin."
  - "The Wagonwright at each Wagon Yard doubles as Trade Manager (cities and towns), and in cities also Trade Administrator. The window row is 'Trade goods'."
  - "Regions are graph nodes built from the RAW political map, before the Eltheric wrap. Land borders only; islands trade within themselves. Region 0 is the Alik'r Desert."
  - "Goods leave a wagon only by sale, hold-up or destruction. A loaded wagon is parked by one call at the top of world.js _teleportToPixel (every jump but a load: fast travel, Recall, the Anchor, portals, realms, respawns). It cannot be summoned or stabled, stays physical with Physical Persistence off, and keeps Horse Cart and Cargo on while loaded (createModSwitchHold); buying refuses with the mod off."
  - "A land good never enters the pack: taken from any pile it loads straight into wagonItems while canAccessWagonStorage allows, else 'Bring your wagon closer' (planTake/applyTransfer); planStore refuses one in the pack except into the wagon."
  - "A sale under MIN_HAUL_PX (10 px) from where a crate was bought pays at most its buy price (parts.local). A good among yesterday's rumors is wanted at least as much today."
  - "Buying another wagon moves no crates: wagonItems is one list per character and the wagon's place is HCC's wagonState; the active wagon item only sets kind and capacity."
  - "Hold-ups roll only with the Living World on, from a band within 2 x OUTLAW_REACH_PX. Won means every spawned foe is dead; fled means 150 m from the spot for 30 s. The take is about 30 percent, at least 1; stolen crates sit in the band's camp chest and stay in the book until picked up."
  - "Rumors are heard at the Trade Manager for cities within 60 px, and overheard from townsfolk once per rumor per town."
traps:
  - "A Wild-zone (Cromwark) death does NOT drop trade goods (wildCanLose keeps them in the wagon)."
  - "Use the unwrapped maps.getPoliticIndex for the graph; world.js wraps it with etherPoliticIndex, and ether is region 19 (Betony)."
  - "Whether High Rock and Hammerfell join by land without Cromwark is unchecked: run node tools/tradeRegionsReport.mjs with ARENA2_PATH set on the owner's box."
tags:
  - trade
  - wagon
  - overland
---

# Overland Trade

Buy land goods at a Wagon Yard, haul them by wagon, sell them in a city. Contribution points invested in regions link routes; linked sales pay more (`tradeMarket.js`, `tradeBook.js`, `regionGraph.js`). The desk and window live in `tradeDesk.js`, `tradeHost.js` and `tradeWindow.js`. The cargo lock is `cargoLock.js`; dangerous roads are `roadDanger.js` and `holdUpHost.js`.
