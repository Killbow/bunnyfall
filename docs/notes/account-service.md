# Design notes: Account service

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `server-account/src/counterShift.js`

The Merchant's Counter (docs/archive/superpowers/specs/2026-12-03-merchant-counter-design.md): a character works their own
home trader as a shop. The service deals each customer from the shelf as it stands, rules every offer with the law
both ends read (src/net/counterLaw.js) and pays each sale in one batch. A customer's budget, patience and mood stay
in counter_shifts; every answer shows the customer through counterView alone. Receipts, the version CAS, the lease
and the failure path mirror tavernService.js; the sale's statements mirror a patron sale (marketVendors.js).
Phase B (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md): the shift's house is a shop with a
level (counter_shops): its level sets the day's cap, its upgrades as they were at open set the customers and the draw,
each sale adds experience in its own batch, the streak bonus is paid by the request that ends the shift, and an
account keeps one shift at a time with a cooldown after the last.
Phase C (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md): a shift at a market stall runs on the
account's best home shop (`house`, null for none) and the place's crowd; counterStall.js finds both.
