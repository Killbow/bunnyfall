# 07 - Buffs and status effects

Audited tree: `main` @ 66b316864. Evidence: `work/STA-stats-defense.md` section 3, `work/ABL-abilities.md` section 4,
`work/MAG-magic.md` sections 2.2 and 4, `work/EQP-equipment.md` section 1c. Data: `data/buffs.csv` (33 modifier
sources with magnitude, duration, category, stacking, refresh, max stacks, cap route, removal and persistence; generated
from production constants by `staBuffs.mjs`), `data/stacking_matrix.csv` (18 categories).

## 1. Modifier catalogue (summary of `buffs.csv`)

| Source | Magnitude | Duration | Stacking / refresh | Cap |
|---|---|---|---|---|
| Fortify Attribute (spell, potion) | rolled | rolled rounds | identity = stat + settings: two different spells on one stat **add** | `100 + statMax` |
| Ability `combatPercent` fortify (offline abilities) | 8-12% | 50-100 s | keyed by the percent value: +8% and +12% stack, two +8% merge | **none, applied after the clamp** (STA-05: Speed 100 -> 150) |
| Ability shields | 12 / 24 / 40% max HP | 1-2 rounds of pool, 50-100 s buff | **one shared pool refilled every cast** | none (ABL-05: up to 6.9% max HP per second) |
| Shield spell | rolled pool (99.5/level crafted: 2,987 at L30) | rolled | one incumbent, recast refills | none (MAG-07) |
| Elemental Resistance (spell, held items) | chance | rolled | held items never merge: chances **sum**, can reach 100 | none (STA-13) |
| Absorb / reflect / spell resistance | chance | rolled | best live chance | absorption cap |
| Regenerate spell | rolled HP/round | rolled | renew | none (2,987 HP / 5 s crafted, MAG-07) |
| Loot / set / Firmament / spire resist folds | 10-50 per element | worn | **add before the immunity test** | rolled lines 45; others uncapped (STA-01, EQP-03) |
| Survival boons / penalties | +5 pairs; -2/day starving etc. | while the state lasts | one entry sums all | penalties floored at live 5 |
| Disease / poison stat damage | rolled | until cured | add, **unfloored, ignores `ended`**: live 0 kills | none |
| Town Festive edict | +5 all attributes | 1 game day in town | add | stat clamp |
| Festival Cheer | +5 personality | 10 min | | |
| Lycanthropy beast form | +40 STR/AGI/END/SPD, +30 skills | transformed | add | stat clamp (SIM-03) |
| Vampirism | +20 night, -20 sun; +30 skills | permanent | add | floored at live 1 |
| Firmament stars (online) | attributes -15..+15, blow <= 50%, guard <= 15%, hpRegen 1%/round ... | permanent | derived | registry caps |
| Renown layer (online) | +3 HP, +2 MP per Renown above 1 | permanent | derived | Renown 50 |
| Even-HP floor (online) | lifts low HP rolls | permanent | derived | |
| Legendary guards | Unyielding 25% max-HP hit cap; Bulwark -5/-6 flat; hex 25% (8 s); bedrock 4% x5; Last Stand | worn / proc | Unyielding, Bulwark outside the guard ceiling | partial |
| Evasions | Raven 15%, Firmament, Bladedancer 1/10, Seer 1/8 | worn / path | independent rolls before any reduction | none |
| Death saves | one-shot guard, Grace, Unbroken, Hour Turns, Stendarr | cooldowns (memory only) | first responder wins | one-shot guard: **no cooldown** (STA-04) |
| Shield-block share | 5 / 8 / 12 / 18% by shield (staff 10%) | worn | `blowTaken` product | min 1 |
| Racial guard traits | 15% conditional | conditional | multiply | min 1 |
| Blight / corruption | foe damage x1.25 / x1.15 | by place | multiply | none |
| Party Honor | skill XP x(1 + 0.5 n) | near teammates | | x4.5 at 8, client-applied |
| Martial passives | 15-30% | stacks / windows | inside `martial` 40 | riders outside |
| Kill restores | magicka 5-20% per source | per kill | add | 51% per kill combined (MAG-12) |
| Continuous Damage | per round | rounds | **one incumbent per target, shared by every caster, keeps its first magnitude** | (MAG-13) |

## 2. Recast, refresh and removal rules (verified)

- **Recast** (`effects.js:renewRounds:255`): a like-kind recast tops rounds up, never shortens, never upgrades magnitude
  or chance (except power casts for shield/ward chance, `powerMerge:420`). Classic stacked; Bunnyfall renews.
- **Fortify identity** = stat + `settingsKey` (`effects.js:505`): the loophole is that *different* spells on the same
  stat stack (probe: STR 60 + 30 + 31 -> clamp 100). Within the clamp this is harmless; ability `combatPercent` is the
  one path past the clamp.
- **Held items** never merge (`findInc` returns undefined for `heldItem`, `effects.js:417`).
- **Death** (`deathRespawn.js:155 reviveForPlay`) clears only poison, continuous damage, transfer health, paralysis,
  silence and drains. **Shields, fortifies, resistances and Regenerate survive death** (STA-08).
- **Save / reload**: `save.js:211` saves every active effect except held-item and duel entries. Death-save and proc
  cooldowns live in module state on `performance.now()` and **reset on reload** (STA-07); legacy technique cooldowns
  reset on every save restore (ABL-17); Discipline cooldowns are memory-only (MAG-19).
- **Travel / reconnect**: effects persist in the save; folds (Firmament, Renown, items) are derived and recomputed on
  load and on every equip change; no stale fold was found (EQP 1b).

## 3. Stacking matrix

Rows combine with columns as stated. "x" multiply, "+" add, "|" independent roll, "-" no interaction.

| Category | Attribute fortify | combatPercent | Resist fold | Guard registries | blowTaken / racial guard | Evasion | Shield pool | Death saves | Regen |
|---|---|---|---|---|---|---|---|---|---|
| Attribute fortify | + (different spells), clamp | applied after clamp | - | - | - | - | - | - | - |
| combatPercent | x after clamp | + by distinct value | - | - | - | - | - | - | - |
| Resist fold | - | - | + before immunity test | - | - | - | - | - | - |
| Guard registries | - | - | - | x in one ceiling (>= 10.71%) | x (outside ceiling) | after | before pool | before | - |
| blowTaken / racial | - | - | - | x | x, min 1 | after | before | before | - |
| Evasion | - | - | - | before | before | | (any one -> 0) | - | - |
| Shield pool | - | - | - | after | after | after | one pool | before | - |
| Death saves | - | - | - | - | - | - | after | first wins | - |
| Regen | - | - | - | - | - | - | - | - | + (halved only in "made levels") |

Offence side: roll mods (+ inside one sum) -> flats (+) -> blow registries (x, each capped alone) -> backstab, crit,
ability/technique, sneak, edge ritual (x, uncapped) -> riders and procs (extra hits). Spell side: potency x (1 + sum %),
no composite cap (MAG-10).

## 4. Combinations that break

| Combination | Result | Finding |
|---|---|---|
| Rolled resist 45 + Firmament 20 (or one Ruhn's Gate-Shield) | permanent immunity to an element or to magic | STA-01, EQP-03 |
| Heavy plate + guard registries + evasions + Unyielding | 0.8% of naked damage kept, EHP ~88,500 at L40 | STA-03 |
| One-shot guard + any burst heal | every lethal blow from full HP leaves 1 HP, forever (50/50 in the probe) | STA-04 |
| Crafted Regenerate (23 sp) or ability shields on short cooldowns | out-heals any enemy | MAG-07, ABL-05 |
| Sneak x2 + backstab x3 + short-blade x1.5 + unaware lines + Cutthroat rider | the same condition paid 3-5 times | MEL-03, ABL-03 |
| Soulbinder Soul Lance + cost cuts; Panoply refund per weapon hit | infinite magicka | MAG-08, MAG-09 |
| Multi-beat ability + on-hit procs | procs fire once per beat per target | ABL-19 |
| Distinct-value combatPercent fortifies | stats past the attribute cap | STA-05 |
| Party mate's forged `cast` frame | Shield / Fortify / Heal up to 255 base and 255 per level at level 30 | NET-05 |

Checked and not found: negative damage from guards (every path clamps at 0), resist above 100 turning into a heal,
absorption without magicka room, permanent temporary bonuses from equip swaps (folds recompute), duplicated listeners
from repeated equip (registries are Maps keyed by name), and recursive procs: `echo` and `fists` call `again`
(`lootPowers.js:179-206`), which lands through `door.hurtFoe` and never re-enters `calculateAttackDamage` or the strike
listeners, so an echo cannot echo (verified by reading). The cost of that design is that echo, riders, cleave and
splashes all land outside armour, `blowTaken` and the ceilings (EQP-04, ABL-03, MEL-02).

## 5. Recommendations (detail in 13)

1. One modifier model: every temporary or permanent effect declares its category (additive stat, multiplicative
   offence, guard, flat, pool, save, evade), and each category has one combine rule and one cap. The matrix above
   becomes code (`13`, section 2).
2. Clear combat buffs on death; persist cooldowns in the save (STA-07, STA-08, ABL-17, MAG-19).
3. Give the one-shot guard a cooldown (STA-04).
4. Key `combatPercent` by source, not by value, and apply it before the clamp (STA-05).
5. Make every pool refill (shields) and refund (magicka) a per-second budget, not a per-cast event (ABL-05, MAG-08/09).
