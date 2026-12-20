---
slug: bard-tips-and-gold-post
title: "Bard Tips: Gold Paid Through the Post"
domain: economy
kind: subcard
parent: accounts-and-cloud-saves-overview
files:
  - src/net/tipLaw.js
  - server-account/src/tavernTips.js
  - server-account/src/post.js
  - server-account/migrations/0266_tavern_tips.sql
  - src/trade/tipPay.js
  - src/trade/tavernSocial.js
  - src/trade/tavern/tavernLaw.js
  - src/net/serverPost.js
  - src/net/postLaw.js
  - src/ui/enhancedPost.js
  - tools/tavernTips.test.mjs
routes:
  - /v1/tavern/tip
  - /v1/post/claim
tables:
  - tavern_tips
  - server_post
related:
  - private-reports-service-and-inbox
invariants:
  - "A tip (5, 20 or 50 gold, TIP_AMOUNTS) leaves the tipper's realm record and becomes a server_post letter with `gold` in one batch, keyed by (player, rid) in tavern_tips; asked again, it answers `repeat` and pays nothing."
  - "The bard's record is never changed by the tip: the bard claims the letter into a character (claimPost credits `gold` with giveTradeGoods). A letter with unclaimed gold cannot be deleted."
  - "At most TIP_DAY_MAX (20) tips an account a day; tips go only to a registered account other than the tipper."
  - "The client announces a tip on the pose only after the service paid it; the line the bard sees is a courtesy, the letter is the payment."
traps:
  - "PostBox.claim gives the realm session up ('unknown') when it cannot put the claimed gold or item into the character, since the record already holds it."
---

Decision D-9 (docs/archive/renaissance/DECISIONS.md): bard tips move real gold. Before, `tipBard` only set pose fields and no
gold moved although both players were told it did. The tipper's purse is reserved while the service settles
(`realmGoldAct` with `reserve`), refunded on a refusal, and retried with the same request id. The payer is set by
`marketWorld.js` (`setTipPayer`), so the world host file is unchanged.
