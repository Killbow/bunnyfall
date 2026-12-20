# 00 - Executive summary

Bunnyfall combat audit, 2026-11-30. Audited tree: `main` @ 66b316864. No production behaviour was changed: the audit
added documents, datasets and diagnostic scripts only (`docs/archive/combat-audit/`, `tools/combatAudit/`).

**Cross-validated 2026-11-30** against two external audit specs: every claim was re-checked on `main` @ f7bff1fac
(`work/XV-*.md`), the diagnostic tools were corrected, all datasets regenerated, and 18 new findings added (one removed).
The numbers below are the corrected ones. The fix plan built on this audit is `15-FIX-PLAN.md`, with the owner's
answers to its 22 decisions in `DECISIONS.md`.

## The state of combat in six sentences

1. **There is no single combat system**: a classic Daggerfall port, the PCAAO overhaul that replaces its core, two
   Roleplay & Realism mods, the Enemy Expansion, and about fifteen Bunnyfall layers (melee rework, loot rarity, sigils,
   sets, Firmament, Renown, mastery past 100, martial paths, techniques, abilities, boss caps) each change the same
   numbers, in an order decided by import order, through three copied foe damage doors.
2. **The power ceiling does not bound power**: it caps six registries one at a time (x43.18 in total), while the
   largest multipliers (backstab x3, sneak x2, crit x2-2.4, weapon rows, technique and ability multipliers, riders,
   item roll mods, spell potency) sit outside it, and the defensive floor (10.71%) is bypassed by armour, shields,
   evasions and flat reductions down to 0.8%.
3. **Skills have no ceiling on legal gear**: item skill bonuses are added after the 140 soft cap and never clamped,
   so one Enhances Skill row per worn piece takes any skill to 515, and rare lines plus Firmament reach about 1,011.
   There every hit crits for x11, Dodging holds enemies at the 3% hit floor, and fists hit for 194 (STA-14).
4. **Magic is broken by spellmaking, not by its spell list**: spell damage scales with character level while price
   scales only with skill, and the spellmaker lets players put everything into the per-level slot. A level-30 caster
   with one custom damage-over-time spell out-damages every weapon build about 13x offline and 8x online; crafted
   Disintegrate kills two out of three ordinary enemies for 24 magicka.
5. **Enemies stop growing at level 22 while players reach 45**, and the Enemy Expansion (on by default) puts level
   15-22 monsters into level-1 encounters, so the game is hardest at level 1 (a typical 1v1 costs 114% of the
   player's health) and trivial at 30 (3.4%); the only late difficulty comes from flat place multipliers (up to x40 HP)
   and from a classic bug that makes enemies swing up to 3.5x faster the higher the *player's* level.
6. **Bosses are timed by per-hit caps, not by design**: every endgame melee build kills the staff mini-boss in
   80-155 s, decided by swing speed alone; a 3-effect spell takes three capped hits per cast (ENM-16); and a melee
   party is slower against Sifrit's court than a strong solo player, while a spell party is 4x faster.

## Numbers that summarise it (all measured on production code unless marked)

| | Value | Where |
|---|---|---|
| Findings | **156**: 4 critical, 25 high, 45 medium, 62 low, 20 info (14 of them share a root cause with another and close with it) | 12 |
| Ancient Lich ally (necromancy) vs its L30 owner | 52.0 vs 19.6 DPS per ally (2.7x), fixed at every level | GAP-01 |
| L30 offline 60 s DPS: Claymore / Long Bow / Fireball / custom DoT caster | 32 / 31 / 32 / **410** | 11 s.1 |
| L30 online (opt tier) 60 s DPS: Claymore / Long Bow / Fireball / custom / DoT caster | 245 / 228 / 408 / 1,202 / **2,026** | 11 s.1 |
| Legal effective skill from gear (one skill) | 515 (one Enhances Skill per piece), ~1,011 with rare lines; crit x11.1 on every hit | STA-14 |
| Online endgame realistic layers (composed) vs plain L30 | x3.34 damage | 11 s.1 |
| Damage ceiling allowed by the caps (composed) | x33.8 (Claymore) to x60.9 (Axe/Blunt) per blow; ~x1,290 theoretical with every multiplier | 11, MEL-04 |
| Largest live single hit vs a neutral swing | 11.95x (Cutthroat, unaware, behind) | ABL-03 |
| Damage kept by the best legitimate defence | 0.8% (EHP ~88,500 from 706 HP) | STA-03 |
| Points of item/Firmament resist for full elemental immunity | 50 | STA-01 |
| Level-1 werewolf vs level-1 fighter | about 6x DPS (20.8 vs 3.6) | SIM-03 |
| New character hit chance (skill 25, unarmoured monster) | 24.5% | MEL 4.3 |
| Kill cost per 1v1 at L1 / L30 | 114% (Enemy Expansion tables) / 3.4% of player HP | ENM 2.2 |
| Staff boss TTK, plain L30 / x3.34 online / x33.8 ceiling Claymore / online 3-effect caster | 103 s / 86 s / 78 s / 24 s | SIM-01, ENM-16 |
| Bow vs Longsword sustained, Archery 100, L30 | 1.03-1.12x, with no draw, movement or range cost | RNG, `XV-tools-bench.md` |

## The most serious problems and their root causes

| # | Problem | Root cause | IDs |
|---|---|---|---|
| 1 | Custom spells out-damage everything; DoT, Disintegrate, Paralyze, Regenerate are near-free | per-level magnitude priced as level 1; DoTs priced as one hit; truncation | MAG-01, MAG-02, MAG-04, MAG-05, MAG-06, MAG-07, SIM-02 |
| 2 | Uncapped multiplicative stacking on one blow | ceiling is per-registry; opening bonuses (backstab, sneak, unaware lines, riders) each pay for the same condition | MEL-03, MEL-04, ABL-02, ABL-03, EQP-04, MAG-10 |
| 2b | Skills without a ceiling: crit x11 on every hit, enemies held at 3% to hit, 100% pacify | gear skill bonuses added after the soft cap, never clamped | STA-14, STA-15, STA-16, EQP-16 |
| 3 | Near-immortality | resist added before the immunity test; guard floor bypassed by outside layers; one-shot guard without cooldown | STA-01, EQP-03, STA-03, STA-04 |
| 4 | Item fields a client can forge, and live items the account service does not know | `craftMods` undeclared and unchecked; shop, token and corpse templates missing from the item law; enchantment signs and free-point drawbacks copied from DFU | EQP-01, EQP-12, EQP-13, EQP-14, EQP-15 |
| 5 | 100% lifesteal for sale | retired Vampiric Effect still in the Item Maker | EQP-02 |
| 6 | Flat difficulty curve, then trivial | monster stats frozen at row level (cap 22); classic and Enemy Expansion tables draw level 15-22 monsters at encounter level 1; swing timer tied to player level | ENM-01, ENM-02, ENM-03, SIM-04 |
| 7 | Bosses ignore build power and party size | per-blow caps instead of damage budgets, applied per health write (3 per 3-effect spell); Sifrit's court double-scaled | SIM-01, SIM-06, ENM-06, ENM-07, ENM-16, NET-03 |
| 8 | Defence stats do nothing | PCAAO player armour term is a flat 100; Dodging only subtracts from a sum that is 105-226 | STA-02 |
| 9 | Peer trust in multiplayer | `z:1` whole flag, a peer's strike spell outside the 10,000 hit cap, and ally cast magnitudes taken from the sender | NET-02, NET-14, NET-05, NET-01 |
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

- Start with `15-FIX-PLAN.md` (the implementable release plan, R0-R7, built on 13 and the cross-validation) and
  `DECISIONS.md` (the owner's answers to its 22 decisions). `13-COMBAT-RECONSTRUCTION-PLAN.md` holds the numerical
  targets and the original work packages.
- `work/XV-*.md` record how each claim of the two external specs was verified, refuted or corrected.
- `12-BUG-AND-EXPLOIT-REGISTER.md` (generated from `work/*.md` by `tools/combatAudit/buildRegister.mjs`) has every
  finding with full evidence; `data/findings.csv` is the same list for tooling.
- `11-NUMERICAL-BENCHMARKS.md` and `tools/combatAudit/benchmarks.mjs` are the yardstick: re-run after every change.
- `AUDIT_STATE.md` records how the audit was done and how to resume it; `14-AUDIT-COVERAGE.md` what was and was not
  verified.
