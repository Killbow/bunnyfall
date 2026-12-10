---
slug: merchant-counter-stall
title: "Merchant's Counter Phase C: the Market Stall, Rented at the Wagon Yard and Set Down in the Street"
domain: economy
kind: subcard
parent: merchant-counter-overview
files:
  - src/net/counterStallLaw.js
  - server-account/migrations/0252_counter_stalls.sql
  - server-account/src/counterStall.js
  - server-account/src/vendorStands.js
  - server-account/src/counterShift.js
  - src/trade/counter/counterStall.js
  - src/trade/counter/counterStallWorld.js
  - src/trade/counter/counterStallArt.js
  - src/trade/counter/counterStallShop.js
  - src/trade/counter/counterStreet.js
  - src/trade/counter/stallPlace.js
  - src/ui/counterStallWindow.js
routes:
  - /v1/counter/stall
tables:
  - counter_stalls
  - counter_spends
related:
  - merchant-counter-overview
  - merchant-counter-shop
invariants:
  - "While the stall placement preview accepts input in the street, Enter and numpad Enter confirm placement before docked chat can open."
  - "Renting a stall at any town's Wagon Yard holds it for 600 s and costs nothing. Setting it down outdoors costs the band fee (`STALL_FEES`, 300 to 2,000) and keeps it set up for 3 hours (`STALL_RENT_S`); renewing adds 3 hours, up to 6 hours ahead. One stall per account (unique partial index); the id is `cstall-` + 16 hex."
  - "The spot must be within 6 m of the checkpointed position and 8 m from any placed stall; place, renew, reprice, and stock checkpoint first. Only the character who set it down tends it. Up to 12 listings, counted in the trader limit."
  - "`vendorAt` (`vendorStands.js`) returns which trader this is and whether the stall is placed. Stall patron sales carry `building_key = 0` and stay off the region's Traders board; the cron includes stall-only towns."
  - "A stall shift uses the best home shop's cap and experience (with no house: level 1 and a 50,000 cap), serves 6 customers (8 on market day), and has no clientele or sign effects."
traps:
  - "Taking an item back (`/v1/market/cancel`) and packing up both work from anywhere, and both only send goods to a bank claim. Pack also returns a held, unplaced stall."
  - "A stall that packs up or runs out closes its live shift."
  - "When it is off (`counterRuns()`), every operation except `near` and `read` returns `counter-off`."
dfu: []
tags:
  - counter
  - stall
  - economy
---

Rent a stall at the Wagon Yard, set it down in a town street for three hours, and let players and townsfolk buy from it or haggle behind it.
