---
slug: caverns-society-contracts
title: "Caverns: The Cartographers' Society, Ore Contracts and Survey Seals"
domain: economy
kind: subcard
parent: professions-arc-overview
files:
  - src/net/mine/societyLaw.js
  - server-account/src/society.js
  - src/guilds/societyDesk.js
  - src/guilds/bunnyServices.js
  - server-account/src/titles.js
routes:
  - /v1/society
  - /v1/society/take
  - /v1/society/turnin
  - /v1/society/buy
  - /v1/society/kit
  - /v1/society/use
  - /v1/society/sell-ore
tables:
  - society_contracts
  - mine_kit
related:
  - caverns-mines-overview
invariants:
  - "A contract is one of the day's `societyOffers(character, day)`, one open contract per character; turned in from the Stores' `own` units alone, so Seals are never bought with gold."
  - "Seals and wares live on the players row (`society_seals`, `society_wares`, migration 0222); a purchase re-checks the ware's price and the row it read, inside the UPDATE that spends the Seals."
traps:
  - "A turn-in deletes its contract first and restores it when the Stores are short, so two turn-ins at once pay once."
  - "The Burning Stair's Elite Breach source is off; the wardrobe names the Society as its source."
tags:
  - caverns
  - society
  - titles
---

The Cartographers' clerk opens one window for membership, maps, survey notes, contracts, rewards, mine kit, and ore sales. The desk reads `/v1/society`: the Survey Seals, the open contract and how much of its ore the Stores hold, or the day's three offers (`SOCIETY_CONTRACTS`: 400 iron for 40 Seals up to 30 adamantium for 130).

The shop (`SOCIETY_WARES`) sells a ladder of titles, each needing the one before (Prospector 150, Delver 400, Deepwarden 900, Master of the Seam 1800), and The Burning Stair aura (4000). `titlesHeld` and `aurasHeld` read the row's wares, so other players see them as any title or aura. The mine kit (`SOCIETY_KIT`: drill, fuel, lamps, Survey Rod) is bought for gold through a realm action (`societyKitBuy`, paid from the record's purse) and saved in `mine_kit` (migration 0224); a member's Seals from a turn-in rise a tenth per rank, with the rank read from the realm record (`societyRankOf`).

The desk buys 25 gathered ore at a time (about one drilled deposit) for the ore's market value in Imperial Argents (`TIER_VALUES`: iron 1, ebony 14). The account ledger credits the payout and the same database batch debits the character’s Stores.
