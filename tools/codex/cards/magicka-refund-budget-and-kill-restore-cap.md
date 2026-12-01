---
slug: "magicka-refund-budget-and-kill-restore-cap"
title: "Magicka Refund Budget and Kill Restore Cap"
domain: "magic"
kind: "overview"
parent: null
files:
  - "src/magic/manaIncome.js"
  - "src/magic/offlineManaRegen.js"
  - "src/combat/balance/spells.js"
  - "src/characters/arcanePowers.js"
  - "src/characters/firmamentPowers.js"
  - "src/items/lootPowers.js"
  - "src/items/sigilSetPowers.js"
  - "src/characters/specialAdvantages.js"
routes: []
tables: []
replacesBible: []
related:
  - "spell-cost-skill-scaling-and-callers"
  - "arcane-path-passives-and-signature-riders"
  - "crafting-writs-any-goods-and-firmament-magicka-overview"
invariants:
  - "Magicka handed back by a hit or a cast goes through `refundMana(entity, amount)`: one budget per caster that refills `REFUND.perSecondPct` (0.25%) of max magicka a second and holds at most `REFUND.burstPct` (5%)."
  - "Soul Lance refunds `min(damage x 1/4, paid x SOUL_LANCE_PAID_MOST)`; the Panoply refunds once per cast (its `lastCost` clears); Unravel, Beguile and Conduit use the same budget."
  - "Kill restores go through `killMana(entity, foe, pct)`: all restores for one foe together at most `KILL_RESTORE_MOST` (15) percent of max magicka."
  - "Online, Inability To Regen Spell Points is worth 0 class points (`advDisAdjustment`), because resting ignores it there."
  - "In-fight regeneration (F2, M16, M20): online only the Firmament `mpRegen` (at most 1% of max magicka a magic round); offline `offlineManaRound` gives `SPELL_ECONOMY.OFFLINE_REGEN_PCT` (6%) every round, except to a class with Inability To Regen Spell Points. The 25% income budget is relaxed offline (M20)."
traps:
  - "Regeneration (Firmament `mpRegen`, offline `offlineManaRound`, Wellspring attune) is not a refund and stays outside the budget, but counts in `income_share_60s`."
  - "The budget's clock is `performance.now()`; probes set it with `_setManaIncomeClockForTests`."
dfu: []
tags:
  - "magic"
  - "magicka"
  - "balance"
---

# Magicka Refund Budget and Kill Restore Cap

Fix plan R3.6 (13 C3, A7): sustained magicka income stays under a quarter of what a caster spends in a minute.
`magicSustain.mjs` reports `income_share_60s` and `refund_share_300s` per profile.

- **Refunds** (`refundMana`): per-second budget per caster, never per hit or per cast.
- **Kill restores** (`killMana`): Wellspring, Soul Siphon, Firmament, Death's Due, Soul Well and the Wyrd harvest share
  one cap per kill.
- **Inability To Regen** online: no class points (MAG-15).
- **Offline regen** (F2, M16/M20): `offlineManaRegen.js`, a magic-round hook wired by `hostMagic.js`: 6% of max magicka
  a round offline (`OFFLINE_REGEN_PCT`, balance/spells.js), so an offline Fireball mage finishes a staff boss or Sifrit
  in about 185-190 s. Offline `income_share_60s` reaches 0.83: the 25% budget binds online only.
