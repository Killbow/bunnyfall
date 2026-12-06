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
  - "While the placement ghost accepts input in the street, Enter and numpad Enter confirm placement before docked chat can open."
  - "Rent a stall at any town's Wagon Yard: a 600 s hold, nothing paid. Setting it down outdoors pays the band fee (`STALL_FEES`, 300 to 2,000) and stands it 3 hours (`STALL_RENT_S`); renewing adds 3 hours, at most 6 ahead. One stall per account (unique partial index); the id is `cstall-` + 16 hex."
  - "The spot must be within 6 m of the checkpointed position and 8 m from any standing stall; place, renew, reprice and stock checkpoint first. Only the character who set it down tends it. Up to 12 listings, counted in the trader limit."
  - "`vendorAt` (`vendorStands.js`) answers which trader this is and whether it stands. Stall patron sales carry `building_key = 0` and stay off the region's Traders board; the cron includes stall-only towns."
  - "A stall shift uses the best home shop's cap and experience (no house: level 1, 50,000 cap), 6 customers (8 on market day), no clientele or sign effects."
traps:
  - "Taking an item back (`/v1/market/cancel`) and packing up work from anywhere; both only send goods to a bank claim. Pack also hands back a held, unplaced stall."
  - "A stall that packs up or runs out closes its live shift."
  - "Off (`counterRuns()`), every op except `near` and `read` answers `counter-off`."
dfu: []
tags:
  - counter
  - stall
  - economy
---

Rent a stall at the Wagon Yard, set it down in a town street for three hours, and let players and townsfolk buy from it or haggle behind it.
