---
slug: merchant-counter-shop
title: "Merchant's Counter Phase B: Shop Level, League Clerk, Upgrades and Flex Pieces"
domain: economy
kind: subcard
parent: merchant-counter-overview
files:
  - src/net/counterShopLaw.js
  - server-account/src/counterClerk.js
  - server-account/src/counterFlexDecor.js
  - server-account/src/counterShelf.js
  - server-account/migrations/0251_counter_shop.sql
  - src/trade/counter/counterClerk.js
  - src/trade/counter/counterFlexArt.js
  - src/ui/counterClerkWindow.js
routes:
  - /v1/counter/clerk
tables:
  - counter_shops
  - counter_unlocks
  - counter_spends
related:
  - merchant-counter-overview
invariants:
  - "A house's shop earns experience per sale (`counterSaleXp`: 1 per 100 gold, half again at or above worth) plus a streak bonus at the shift's end; `COUNTER_LEVEL_XP` (`0, 1750, 5250, 8750, 14000`) gives levels 1 to 5, and `COUNTER_XP_DAY` (`250`) is the most experience a house earns per UTC day."
  - "The daily counter cap is per shop: `counterDayCap(level)` is `50,000` plus `12,500` a level above 1. Upgrades (`COUNTER_UPGRADES`: customers, clientele, sign, shelf) need a level and, for II, the I; they are bought once per house with the purse."
  - "Flex pieces (`COUNTER_FLEX`) are told apart by custom model id (`counterFlexOf`), unlock once per account with a League title, and the decor routes refuse one never unlocked."
  - "`/v1/counter/clerk` serves Merchants' League members only; each purchase is once per request id (`counter_spends`)."
traps:
  - "One shift an account at a time, and `COUNTER_REOPEN_S` (`600`) s after a close before reopening (`players.counter_closed_at`)."
  - "A house's shop moves with it on an arena home move."
  - "Gilded Ledger and Golden Scales are Dagon's Fire (kind 17) under `coinTint`; the shop sign counts as a decor piece for the flex check."
dfu: []
tags:
  - counter
  - upgrades
  - economy
---

Phase B of the counter: a shop that levels from good sales, a per-shop daily cap, and the League clerk (hall key C, members only) who sells upgrades and flex furniture for gold, with the Gilded Ledger and Golden Scales auras earned from counter gold.
