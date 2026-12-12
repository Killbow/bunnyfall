---
slug: merchant-counter-clerk
title: "Merchant's Counter Clerk: League Upgrades, Trader Limit and Flex Pieces"
domain: economy
kind: subcard
parent: merchant-counter-overview
files:
  - src/net/counterShopLaw.js
  - server-account/src/counterClerk.js
  - server-account/src/counterFlexDecor.js
  - server-account/migrations/0251_counter_shop.sql
  - src/trade/counter/counterClerk.js
  - src/trade/counter/counterFlexArt.js
  - src/ui/counterClerkWindow.js
  - src/ui/homeTransferWindow.js
routes:
  - /v1/counter/clerk
tables:
  - counter_shops
  - counter_unlocks
  - counter_spends
related:
  - merchant-counter-overview
  - merchant-counter-shop
invariants:
  - "`/v1/counter/clerk` serves Merchants' League members only, spends from the purse, and records each purchase once per request id (`counter_spends`)."
  - "House upgrades (`COUNTER_UPGRADES`, bought per house): More customers I and II (levels 2, 4), Better clientele I and II (2, 4), Shop sign (3), More shelf I and II (3, 5); II needs I (`counterUpgradeRefusal`)."
  - "The trader limit is `60` plus `20` per shelf upgrade of the account's best house, at most `100` (`counterShelfMax`)."
  - "Flex pieces (`COUNTER_FLEX`) are bought once per account with a League title: Coin piles 10,000 and Merchant's scales 25,000 (Peddler); Strongbox 50,000 and the rich wall hanging 75,000 (Shopkeeper); League charter frame 150,000 (Trades Merchant); Gilded counter 250,000 (Merchant Prince)."
  - "A piece is identified by its custom model id (`counterFlexOf`, `counterFlexForPiece`), and the decor routes refuse one the account never unlocked."
traps:
  - "Selling or transferring a house with an upgraded shop shows a confirmation that warns that the shop's level and upgrades stay with the house (`shopNote`)."
  - "The clerk's exact prices and levels live in `src/net/counterShopLaw.js`; read them there, not here."
dfu: []
tags:
  - counter
  - upgrades
  - economy
---

The League clerk, in the Merchants' League hall (key C), sells house upgrades and account-wide flex furniture for gold to League members only.
