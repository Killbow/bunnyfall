---
slug: "bank-dfu-parity"
title: "Bank Rules That Match Daggerfall Unity"
domain: "economy"
kind: "subcard"
parent: "economy-arc-overview"
files:
  - "src/trade/banking.js"
routes: []
tables: []
replacesBible: []
related:
  - "economy-arc-overview"
  - "economy-arc-online-home-pricing"
invariants:
  - "`withdrawLetter` takes `amount * LOC_COMMISSION` (truncated) from the account, and the letter is worth `amount`. The funds check runs before the 100 minimum, so a small request on an empty account fails for funds."
  - "`borrowLoan` credits the account with `amount` and debits the loan with `amount + amount * 0.1` at once, so repaying early saves nothing."
  - "`withdrawGold` refuses with `TOO_HEAVY` when carried weight plus gold weight exceeds max encumbrance, and never pays part of the sum."
  - "`purchaseHouse` and `purchaseShip` gate on coins plus letters and pay through `deductGold`, which spends letters first when the purse alone cannot cover the price, and the account covers the shortfall. Deposits and withdrawals count coins only."
  - "`checkOverdueLoans` fires a reminder when a 6, 3, or 1 month mark is crossed between ticks. `settleOverdueLoan` draws the account first, so only a loan still standing afterward is a default."
traps:
  - "`sellHouse` credits nothing and keeps the deed when the current location's building directory does not resolve the owned house (`found` false)."
dfu:
  - "Assets/Scripts/Game/DaggerfallBankManager.cs"
tags:
  - "bank"
  - "loans"
  - "daggerfall-unity"
---

# Bank Rules That Match Daggerfall Unity

`src/trade/banking.js` keeps the classic bank order of checks and amounts. Reordering a check changes which refusal a player sees and which gold moves.
