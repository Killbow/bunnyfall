---
slug: professions-specializations
title: "Profession Specializations at Rank 50 and 100"
domain: systems
kind: subcard
parent: professions-arc-overview
files:
  - src/net/professionLaw.js
  - src/net/nodeLaw.js
  - src/net/recipeLaw.js
  - src/net/alchemyLaw.js
  - src/professions/huntHost.js
  - src/professions/traceAct.js
  - server-account/src/profHarvest.js
  - server-account/src/runeWork.js
  - src/net/productRecord.js
  - src/net/soulStamp.js
  - server-account/src/soulWork.js
routes:
  - /v1/prof/rune
  - /v1/prof/runes
  - /v1/prof/soulbind
tables: []
related:
  - professions-arc-overview
  - professions-gathering-nodes-and-motherlodes
  - professions-crafting-provenance-and-master-art
invariants:
  - "`OWN_CHOICES` in professionLaw.js holds two picks per discipline at rank 50 and two at rank 100. A pick with `later` (Couturier, Saddler) is shown but `specOk` refuses it."
  - "Each pick's text names its number; the number lives in a constant beside the law that reads it (`PROSPECTOR_GEM`, `CHARCOAL_BURNER_PER`, `CHARCOAL_BURNER_RESIN`, `TRACE_ACT.tracker`, `BUILDER_STONE_OFF_PCT`, `MASTERWRIGHT_POINTS`, `POTENT.distiller`, `ENCHANT_DISCOUNT.efficient`). Change both together."
  - "Gathering picks that widen a minigame window (Botanist, Angler, Tracker) act on the page only; yields and finds are rolled by the account service from `specsAt`."
traps:
  - "Soulbinder: the item maker runs in the page, so a Soulbinder's SoulBound row carries `bind`, an `sb1` stamp from /v1/prof/soulbind naming the piece's `uid` and the soul. From law 19 `makerFindings` counts it at `soulbinderCost` (10% more) when `soulStampFits`; the realm checkpoint verifies the signature (`judgeSoulStamps`, finding `soulbind`). Losing a piece's `uid` makes the row unlawful."
  - "Runecaster: a craft by a character whose Enchanting 100 pick is `RUNECASTER` stamps a Masterwork record of a `RUNE_KINDS` recipe with `z` = `RUNE_PENDING`; /v1/prof/runes lists them and /v1/prof/rune re-signs `z` to the pick once (server-account/src/runeWork.js). `mintPiece` rolls the rarity from `runeSeed(seed, rune)`, and pick 0 is the record's own seed, so a pending piece mints as before. Every re-sign of a record (temper) must carry `z`."
  - "`MASTERWRIGHT_POINTS` serves both Masterwright and Master Jeweler (`masterworkSpec`), and any value above 0 lets a temper reach Masterwork at every margin (`temperCap`)."
tags:
  - professions
  - specializations
  - balance
---

# Profession Specializations at Rank 50 and 100

Every discipline offers a pair of picks at rank 50 and at rank 100 (`OWN_CHOICES`, `SPECIALISATIONS`). The 2026-12-23 balance pass raised the weaker pick of several pairs and lowered nothing: Prospector gems x1.5 (was x1.1), Charcoal Burner 3 charcoal a log and resin x2 (was 2, no resin), Tracker a 50% wider skinning trace (was marks only), Builder 25% less fortification stone (was 10%), Masterwright and Master Jeweler +15 Masterwork points (was 5), Distiller +25 potent chance (was 10), Efficient a further 15% off (was 5). The numbers are placeholders until playtested; `tools/masteryBalance.test.mjs` pins them.
