---
slug: rp-gold-commissions
title: "Commissions Paid in Gold"
domain: economy
kind: subcard
parent: accounts-and-cloud-saves-overview
files:
  - server-account/src/goldCommissions.js
  - server-account/src/routes/goldCommissionRoutes.js
  - server-account/migrations/0270_gold_commissions.sql
  - server-account/src/writs.js
  - src/net/writBook.js
  - src/ui/workTab.js
  - tools/goldCommissions.test.mjs
  - server-account/src/commissionFills.js
  - src/trade/commissionFillNotice.js
routes:
  - /v1/commission/gold/post
  - /v1/commission/gold/fill
  - /v1/commission/gold/withdraw
  - /v1/commission/gold/decline
  - /v1/commission/gold/mine
tables:
  - gold_commissions
  - server_post
  - market_deliveries
related:
  - bard-tips-and-gold-post
  - professions-board-and-writs
invariants:
  - "Posting takes the pay from the poster's realm record and writes the gold_commissions row in one batch (mustChange behind the row's guards); a repeated rid answers `repeat` and takes nothing."
  - "Only the named crafter fills, in the commission's region, with a whole piece they crafted (prof_crafts), not listed, delivered, auctioned or placed as decor; the piece leaves their record and reaches the poster as a market delivery with bought_with = 'gold'."
  - "The crafter is paid pay minus saleTax by a server_post letter carrying gold; their record is not changed by the pay. The tax is not paid to anyone."
  - "Withdrawn, declined and expired commissions are refunded by one letter whose id is made from the commission's (`gcr<id>`), so a refund cannot be sent twice."
  - "RP17: a craft's answer carries `fills`, the open commissions in either currency named for its maker that the new piece meets (recipe, least quality); profBook says them through commissionFillNotice.js. Filling still goes through the work board."
  - "The Imperial Argents commissions (`commissions`, writs.js) are unchanged; writBoard lists both, gold ones tagged currency: 'gold'."
traps:
  - "Refunds of commissions closed by expiry are sent when the poster next reads the work board or their gold commissions (lazy, as the Argents ones)."
---

RP16 (docs/archive/renaissance/ROLEPLAY.md, vertical slice D; decision D-8: the service settles every gold move). The client
reserves the pay from the purse while the service takes it (writBook `goldCommission`), and fills through the same
piece hold as the Argents commission (`realmPieceAct`).
