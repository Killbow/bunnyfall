---
slug: merchant-counter-overview
title: "Merchant's Counter: Working Your Trader as a Shop, Per-Sale Haggling and League Ledger"
domain: economy
kind: subcard
parent: living-world-ii-patrons-and-player-traders
files:
  - src/net/counterLaw.js
  - server-account/src/counterShift.js
  - server-account/migrations/0250_counter.sql
  - src/trade/counter/counterHost.js
  - src/trade/counter/counterWords.js
  - src/trade/counter/counterCustomers.js
  - src/trade/counter/counterRoom.js
  - src/ui/counterWindow.js
  - src/ui/counterShell.js
  - src/ui/counterClerkWindow.js
  - src/mods/contentOff.js
routes:
  - /v1/counter/shift
tables:
  - counter_shifts
  - counter_txns
  - counter_sales
  - realm_faucets
related:
  - living-world-ii-patrons-and-player-traders
  - merchant-counter-stall
  - market-vendors-and-professions
invariants:
  - "A shift (`counter_shifts`) serves `COUNTER_CUSTOMERS` (`6`) customers within `COUNTER_SHIFT_MAX_S` (`3600`); each customer is drawn (`dealCustomer`, sfc32 over 128 bits) from 16 fresh random bytes at `next`, never saved or sent; budgets, patience, mood, cap and `readPick` never leave the service, and `counterView` is the only client view of a customer."
  - "Each sale settles in one D1 batch with its guards re-checked inside it; gold lands in the listing's `market_gold`, logged under gold-source kind `counter`, and the ledger (`players.counter_ledger`, shown in the view as `ledger` beside `counterNextTitle`) earns the five League titles. League members (faction `2004`) earn `COUNTER_MEMBER_REP_SHARE` (half) more reputation, rounded up."
  - "Each account can earn at most `COUNTER_DAY_GOLD` (`50,000`) counter gold per UTC day, checked per sale, separate from `PATRON_SELLER_DAY_GOLD`."
  - "Patron hours (`patron_hour`) are advanced on the trader during a shift so reopening never back-pays."
traps:
  - "`next` waits `COUNTER_NEXT_MIN_S` (`15`) s after the last walk-in, and the gap still applies after reopening."
  - "A shift shows only at its own trader: the view carries the public `vendor`; `counterHost.read()` is called only on entering the owned home."
  - "Switched off (`counterRuns()`) or offline, `counterRoom` reads no shelf and sends nothing; `read` with no `counter_shifts` row returns before fetching the save."
  - "Esc (or Tab) only dismisses the haggle window; only the Close-the-shop button sends `op: 'close'`. A lost ask is retried at its own % (`retryPct`)."
  - "The haggle and League clerk windows are kit windows (`ui/counterShell.js` over `openWindow`): no sheet and no theme branch; tokens paint them and `tools/counterUiProbe.mjs` checks their placement in all four themes."
dfu: []
tags:
  - counter
  - traders
  - haggling
  - economy
---

Open your home's trader as a shop, work the counter yourself, and haggle each customer's offer with Mercantile, Etiquette, Streetwise and the creature tongues, under the `merchantCounter` switch.
