---
slug: merchant-counter-shop
title: "Merchant's Counter Phase B: Shop Level, League Clerk, Upgrades and Flex Pieces"
domain: economy
kind: subcard
parent: merchant-counter-overview
files:
  - src/net/counterShopLaw.js
  - server-account/src/counterShift.js
  - server-account/src/counterShelf.js
  - server-account/migrations/0251_counter_shop.sql
routes:
  - /v1/counter/shift
tables:
  - counter_shops
related:
  - merchant-counter-overview
  - merchant-counter-clerk
invariants:
  - "A house's shop earns experience per sale (`counterSaleXp`: 1 per 100 gold, half again at or above worth); `COUNTER_LEVEL_XP` (`0, 1750, 5250, 8750, 14000`) gives levels 1 to 5, and `COUNTER_XP_DAY` (`250`) is the most a house earns per UTC day."
  - "A shift's end with a live streak adds `floor(streakGold / 1000)` experience (`counterStreakXp`) and `min(5, N)` League reputation for N sales (`counterStreakRep`), never gold."
  - "The day cap is per shop: `counterDayCap(level)` is `50,000` plus `12,500` a level above 1. The account's day total (`counter_today`) is shared by its houses and checked against the selling shop's cap."
  - "Customers per shift follow the upgrades fixed when the shift opens (`counterCustomersFor`: 6, 8 or 10), not any bought later."
  - "Level, experience and upgrades are keyed by the house: kept on a sale or transfer, deleted with the house."
traps:
  - "One shift an account at a time, and `COUNTER_REOPEN_S` (`600`) s after a close before reopening (`players.counter_closed_at`)."
  - "A house's shop moves with it on an arena home move."
  - "Gilded Ledger and Golden Scales are Dagon's Fire (kind 17) under `coinTint`."
dfu: []
tags:
  - counter
  - upgrades
  - economy
---

Phase B of the counter: a shop that levels from good sales under a per-shop daily cap, with the exact values in `src/net/counterShopLaw.js`. The League clerk is in `merchant-counter-clerk`.
