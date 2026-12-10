---
slug: two-handed-cleave-once-per-swing
title: "Two-Handed Cleave: Once per Swing, Through Armor"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/combat/meleeCleave.js
  - src/items/sigilSetPowers.js
  - src/combat/meleeRework.js
  - src/combat/playerWeapon.js
  - src/combat/formulas.js
  - src/combat/pcaao.js
  - tools/combatAudit/cleaveOnce.mjs
routes: []
tables: []
replacesBible: []
related:
  - opening-pool-sneak-backstab-unaware
  - damage-and-hit-resolution-across-modes
invariants:
  - "A two-handed melee weapon (not Archery) cleaves while the melee rework is on: `TWO_HANDED_CLEAVE` 2 bodies x 50% within 3 m, the Claymore `CLAYMORE_CLEAVE` 3 x 60% (`cleaveOf`)."
  - "One cleave per swing: the strike listener collects the swing's struck bodies, and `resolveHit`'s swing listener (or the next microtask) closes the swing and cleaves once, from its first cleaving primary."
  - "`cleaveNear` skips every body the swing struck with a landed blow (`skip`), so no body takes a blow and a cleave from one swing."
  - "Each secondary takes `share x (landed / armourKeep(primary)) x armourKeep(secondary)` (`amountFor`): its share of the blow through its own armor. `armourKeep` averages the PCAAO reduction over `PCAAO_BODY_PARTS`; it is 1 when `armorHitFormulaRedone` is off."
  - "The blow's opening (backstab, sneak attack, unaware lines) stays on the primary: the cleave divides by `info.opening.factor / info.opening.crit` (a critical pooled into the opening stays in the share, as on a plain blow), or by 3 for a flagged backstab when the listener gets no pool."
traps:
  - "The cleave still lands through the player damage interface's `hurtFoe`, a `'spell'`-kind write in each scene's damage interface, so boss spell-taken rules apply to it (fix plan R2 unifies these interfaces)."
  - "A body the swing reached but missed is not in `skip`; the cleave may reach it once."
dfu: []
tags:
  - cleave
  - melee
  - two-handed
  - armour
---

# Two-Handed Cleave: Once per Swing, Through Armor

A two-handed swing that lands spills onto the bodies beside its target (audit MEL-02, fix plan S3b.2, decision D18).

- **Once per swing:** `meleeCleave.js` groups the strikes of one `resolveHit` call and cleaves once when the swing
  ends, from the first body it struck with a cleaving weapon.
- **No double hits:** bodies the swing already struck are skipped; the nearest others within the weapon's range in meters take
  the cleave, up to its count, if `door.clear` sees them.
- **Through armor:** each cleaved body takes its share of the blow as its own armor would let it through, not the
  number left after the primary's armor.
- **No opening:** a sneak attack or backstab boosts only the body caught off guard.

Probe: `node tools/combatAudit/cleaveOnce.mjs` (War Axe into three enemies, armor mix, sneak attack).
