---
slug: crafted-piece-record-mods-and-look
title: "Crafted Piece Record: Mods and Look Through Temper and Resale"
domain: professions
kind: subcard
parent: economy-ledger-and-item-judge
files:
  - server-account/src/profCraft.js
  - server-account/src/marketShared.js
  - src/professions/smithItems.js
  - src/net/productRecord.js
  - src/trade/marketWorld.js
routes: []
tables:
  - products
replacesBible: []
related:
  - economy-ledger-and-item-judge
  - item-law-shop-rows
invariants:
  - "A form-crafted piece carries its craft mods as claim `g` ([h, t, l, a]) and its look as claim `x` in its signed product record; `modsOf` and `lookOf` (`src/net/productRecord.js`) read them."
  - "`temperPiece` (`server-account/src/profCraft.js`) re-signs the record and keeps `x` and `g`, so the tempered piece mints with the same mods and look."
  - "`pieceOf` (`server-account/src/marketShared.js`) sends `mods` and `look` from the record, and `mintPiece` (`smithItems.js`) applies them when the buyer's client mints the piece."
  - "`temperItem` re-mints with `modsOf(record)`, else the piece's own `craftMods` (a record that a temper re-signed before the fix has no `g`), and `craftMods` is in `TEMPER_MINTED`."
traps:
  - "A claim dropped from a re-signed record is lost for good: every later temper and every market sale mints from the record, not from the item."
  - "Masterwork lines (`l`) are not passed on when tempering: a Masterwork cannot be tempered."
dfu: []
tags:
  - professions
  - crafting
  - market
---

# Crafted Piece Record: Mods and Look Through Temper and Resale

A form-crafted piece is minted from its signed product record, both by the crafter's client and by any buyer's client
after a market sale or auction. So every property of the piece that matters must live in the record.

## Mods and look

Claim `g` holds the craft mods (hit, toughness, lightness, arcana) and claim `x` the look. Before fix plan S1.2
(EQP-13), the temper re-signed the record without them, so a tempered piece re-minted without its toughness and
lightness bonuses (a dagger with t+20, l+15 went from 2880 condition to 2760 instead of 3312), and the market's
`pieceOf` sent neither, so every resold crafted piece lost its mods and look. Both now pass them on, and a piece whose
record already lost `g` keeps the mods it holds when tempered again.
