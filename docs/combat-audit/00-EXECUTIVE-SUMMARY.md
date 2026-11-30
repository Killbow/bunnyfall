# 00 - Executive summary

Bunnyfall combat audit, 2026-11-30. Audited tree: `main` @ 66b316864. No production behaviour was changed: the audit
added documents, datasets and diagnostic scripts only (`docs/combat-audit/`, `tools/combatAudit/`).

## The state of combat in five sentences

1. **There is no single combat system**: a classic Daggerfall port, the PCAAO overhaul that replaces its core, two
   Roleplay & Realism mods, the Enemy Expansion, and about fifteen Bunnyfall layers (melee rework, loot rarity, sigils,
   sets, Firmament, Renown, mastery past 100, martial paths, techniques, abilities, boss caps) each change the same
   numbers, in an order decided by import order, through three copied foe damage doors.
2. **The power ceiling does not bound power**: it caps six registries one at a time (x43.18 in total), while the
   largest multipliers (backstab x3, sneak x2, crit x2-2.4, weapon rows, technique and ability multipliers, riders,
   item roll mods, spell potency) sit outside it, and the defensive floor (10.71%) is bypassed by armour, shields,
   evasions and flat reductions down to 0.8%.
3. **Magic is broken by spellmaking, not by its spell list**: spell damage scales with character level while price
   scales only with skill, and the spellmaker lets players put everything into the per-level slot. A level-30 caster
   with one custom damage-over-time spell out-damages every weapon build 5-11x; crafted Disintegrate kills two out of
   three enemies for 24 magicka.
4. **Enemies stop growing at level 21 while players reach 45**, so the game is hardest at level 1 (a 1v1 kill costs 43%
   of the player's health) and trivial at 30 (3.4%); the only late difficulty comes from flat place multipliers
   (up to x40 HP) and from a classic bug that makes enemies swing faster the higher the *player's* level.
5. **Bosses are timed by per-hit caps, not by design**: every endgame build kills the staff mini-boss in 60-130 s,
   decided by swing speed alone, and a full party is slower against Sifrit than a strong solo player.

## Numbers that summarise it (all measured on production code unless marked)

| | Value | Where |
|---|---|---|
| Findings | **139**: 4 critical, 19 high, 44 medium, 53 low, 19 info (14 of them share a root cause with another and close with it) | 12 |
| Ancient Lich ally (necromancy) vs its L30 owner | 51.6 vs 14.7 DPS per ally, fixed at every level | GAP-01 |
| L30 offline 60 s DPS: Claymore / Long Bow / Fireball / custom DoT caster | 35 / 32 / 32 / **394** | 11 s.1 |
| Online endgame realistic layers (composed) vs plain L30 | x4.67 damage | 11 s.1 |
| Damage ceiling allowed by the caps (composed) | x60.9 per blow; ~x1,290 theoretical with every multiplier | 11, MEL-04 |
| Largest live single hit vs a neutral swing | 11.95x (Cutthroat, unaware, behind) | ABL-03 |
| Damage kept by the best legitimate defence | 0.8% (EHP ~88,500 from 706 HP) | STA-03 |
| Points of item/Firmament resist for full elemental immunity | 50 | STA-01 |
| Level-1 werewolf vs level-1 fighter | 10x DPS | SIM-03 |
| New character hit chance (skill 25, unarmoured monster) | 24.5% | MEL 4.3 |
| Kill cost per 1v1 at L1 / L30 | 43% / 3.4% of player HP | ENM 2.2 |
| Staff boss TTK, plain L30 vs x60 ceiling build | 86 s vs 69 s | SIM-01 |
| Bow vs Longsword sustained, Archery 100 | 0.71x, with no draw, movement or range cost | RNG (corrected) |

## The most serious problems and their root causes

| # | Problem | Root cause | IDs |
|---|---|---|---|
| 1 | Custom spells out-damage everything; DoT, Disintegrate, Paralyze, Regenerate are near-free | per-level magnitude priced as level 1; DoTs priced as one hit; truncation | MAG-01, MAG-02, MAG-04, MAG-05, MAG-06, MAG-07, SIM-02 |
| 2 | Uncapped multiplicative stacking on one blow | ceiling is per-registry; opening bonuses (backstab, sneak, unaware lines, riders) each pay for the same condition | MEL-03, MEL-04, ABL-02, ABL-03, EQP-04, MAG-10 |
| 3 | Near-immortality | resist added before the immunity test; guard floor bypassed by outside layers; one-shot guard without cooldown | STA-01, EQP-03, STA-03, STA-04 |
| 4 | Item fields a client can forge and the account service accepts | `craftMods` undeclared and unchecked | EQP-01 |
| 5 | 100% lifesteal for sale | retired Vampiric Effect still in the Item Maker | EQP-02 |
| 6 | Flat difficulty curve, then trivial | monster stats frozen at row level; early tables draw high-level monsters; swing timer tied to player level | ENM-01, ENM-02, ENM-03, SIM-04 |
| 7 | Bosses ignore build power and party size | per-blow caps instead of damage budgets; Sifrit's court double-scaled | SIM-01, SIM-06, ENM-06, ENM-07, NET-03 |
| 8 | Defence stats do nothing | PCAAO player armour term is a flat 100; Dodging only subtracts from a sum that is 105-226 | STA-02 |
| 9 | Peer trust in multiplayer | `z:1` whole flag and ally cast magnitudes taken from the sender | NET-02, NET-05, NET-01 |
| 10 | Allies out-fight their owners and are invisible to party scaling | necromancy minions use frozen monster rows; companions never counted as fighters | GAP-01, GAP-02 |
| 11 | Ranged and heavy-gear defects | ballista double hit through walls; crossbow/ballista 0 in PvP | RNG-01, RNG-02, RNG-03 |

## What works

- The relay bosses and the PvP referee are sound: per-fighter purses and signed levels cap damage over time, and no
  duplicate-damage path exists anywhere in the network layer (NET-09, NET-10, NET section 2).
- Item folds are recomputed correctly: no bonus survives unequipping, no stale cache (EQP 1b).
- Standard spells are reasonably priced; melee weapon families sit within 1.5x of each other against monsters; bows
  sit at ~0.7x melee, which is a sound baseline once ranged pays a real cost.
- The weapon ability system (offline only today) is well-engineered: abilities beat swings by a sane 1.2-1.6x
  sustained; its problems are loops and budgets, not its core.

## What the reconstruction needs (detail in 13)

1. **Phase 0, now** (13 work packages, small diffs, no design decisions): validate item fields, remove uncapped leech,
   fix the immunity order, clamp latent cliffs, fix ballista and cleave, clamp the enemy swing timer, one party scaling
   for Sifrit, one-shot guard cooldown, peer trust, cap Disintegrate/Paralyze, one opening-bonus pool.
2. **Phase 1**: one damage packet and one foe door for every host, proven to reproduce today's numbers exactly before
   any cap changes; then real composite ceilings (offence x2.0 sustained, x3.0 opening; defence floor 15%).
3. **Phase 2**: re-anchor the curves on the measured targets in 13 Part A: representative foe 4-8 s, elite 20-40 s,
   boss 120-240 s on a per-fighter budget, kill cost 10-25%, spells within 0.8-1.3x of weapons, gear <= x2.0.

## How to use this audit

- Start with `13-COMBAT-RECONSTRUCTION-PLAN.md`; every work package names its findings, files, acceptance probe and risk.
- `12-BUG-AND-EXPLOIT-REGISTER.md` (generated from `work/*.md` by `tools/combatAudit/buildRegister.mjs`) has every
  finding with full evidence; `data/findings.csv` is the same list for tooling.
- `11-NUMERICAL-BENCHMARKS.md` and `tools/combatAudit/benchmarks.mjs` are the yardstick: re-run after every change.
- `AUDIT_STATE.md` records how the audit was done and how to resume it; `14-AUDIT-COVERAGE.md` what was and was not
  verified.
