# Owner decisions on the fix plan (15-FIX-PLAN.md section 11)

Recorded as the owner answers them, 2026-11-30.

| # | Decision | Owner's answer |
|---|---|---|
| D1 | Over-100 skill handling (STA-14) | Interim cap +40 on gear/fold skill bonus (R1). Final: Option A, one curve in `skillValue` plus per-consumer bounds (R3). |
| D2 | Cap shape and values | Smooth curves with 13's endpoints: sustained offence -> x2.0, opening -> x3.0, guard floor 15%. |
| D3 | Crit placement | Own channel inside the composite: chance <= 60%, multiplier <= x2.8. |
| D4 | Hand-to-Hand past 100 | Curved growth on the same bounded curve as the weapon families (+20-40%). |
| D5 | Custom spell per-level price | Price per-level magnitude at the caster's current level, recomputed per cast; SPELLS.STD untouched. |
| D6 | Duplicate effects in one spell | Weight 0.5^i for repeated (type, subType): about 1.75x for three copies. |
| D7 | Existing custom spells after R3 | Reprice and refund the scribe gold for spells whose price rose; nothing deleted. |
| D8 | Vampiric Effect "when strikes" | Stop selling it; cap existing items at LEECH_CAP 10%; players keep their items. |
| D9 | HealthLeech(0) budget and duplicate rows | (a) refuse HealthLeech(0) on new non-weapon / non-used items; existing untouched. Dedup duplicate rows at runtime on old items too. |
| D10 | Resist cap per element | 45 per element for fold resist; immunity only from career/racial flags. |
| D11 | Runaway mechanics | a) Molag Bal Strength cap +30. b) Running: no speed cap and no Running-specific bound (only the general D1 skill curve applies, since it sits in `skillValue`). c) Staff bosses and elites immune to pacify/charm. d) Language pacify capped at 65% vs non-bosses. |
| D12 | Enemy spell price (ENM-19) | Caster's own skills, fallback reference 50. |
| D13 | Boss HP by party size | `1 + 0.75 (n-1)` (325% at 4 players) with a per-fighter damage budget. |
| D14 | Abilities online | a) Abilities replace legacy techniques and techniques are retired for good (every weapon, not only those with an ability ladder); `WeaponTechnique` affix lines on existing items convert to an equal-budget passive. b) PvP off in R6, revisit. c) Remove the +20% preview factor. d) No relay displacement bound (friends server, risk accepted). e) Content switch on for a playtest week, off switch ready. |
| D15 | PR #153 tuning commits | Drop them; R6.0 is removed and ability numbers start from the R3 limits. |
| D16 | Respec after R3 | Free reset: bump `PSIJIC_SEAL_EPOCH` 0 -> 1 in R3. |
| D17 | Ally weight in party toughness | 0.5 per ally. |
| D18 | Cleave semantics | Once per swing, through armour. |
| D19 | Sifrit magic zones | Leave raw until R7. |
| D20 | Enemy melee timer | `min(playerLevel, 30)` now; revisit with C5 in R4. |
| D21 | Enemy Expansion early-slot traps | Interim bound in R1 (S2.8); C5 replaces it in R4. |
| D22 | Ranged parity | 0.85-1.0x melee with the draw-time cost on by default. |

## Morning decisions (2026-12-01, follow-ups from the overnight run)

| # | Decision | Owner's answer |
|---|---|---|
| M1 | Spell cost past skill 100 (R3) | Keep: cost stays at the skill-100 price; skill past 100 raises potency only. |
| M2 | Cost cuts and spell power inside the x2.0 composite (R3) | Keep inside. |
| M3 | Heavy plate lets ~35% through (R4.2) | Keep. |
| M4 | Fold/enchant armour points (STA-10/EQP-07) | Add to the item's own armour value (through the 15% floor). |
| M5 | Online HP layers class-aware (STA-12) | Renown health and Firmament +75 scale by `career.hitPointsPerLevel / 13`, clamped to 0.5-1.5x (custom classes use their own pick); the even-health floor already uses the class value and stays. |
| M6 | Honor daily cap (R5.2) | 48 a day per account. |
| M7 | Affix range rebanding into per-tier budgets (13 A7) | Do it as a follow-up after R8. |
| M8 | Ring of Namira reflection | Keep non-lethal, <= 50%. |
| M9 | NET-13 weapon class / spell element | Sign the weapon class (and spell element) in the relay token; follow-up to R5.1. |
| M10 | Firmament "spells and other harm" vs falls/traps | Keep. |
| M11 | Traps | Environmental damage. |
| M12 | Potion wait | Online and offline. |
| M13 | Bow band measurement | 60 fps; no further change. |
| M14 | RR +10 accuracy for long draws | Keep. |
| M15 | Martial paths | **Retire martial paths in favour of the ability system** (not only the signatures). Follow-up R6.2b, same pattern as techniques: nothing a player owns is lost (conversion/refund to be designed). |
| M16 | Offline pure casters vs bosses | Give offline the online in-fight magicka regen. |
| M17 | Ability fatigue efficiency (R6.1) | Cheapen ability fatigue so damage per fatigue is 0.5-1.0x a swing (13 A7). |
| M18 | Ability shield durations (R6.1) | Keep 50-100 s (one pool per duration). |
| M19 | Ability budget per rank (R6.1) | Set the budget per rank: every rank sees ladder abilities at 1.3-1.5x a swing. |
| M20 | Offline in-fight magicka (F2) | 8% (raised from 6% after measuring) of max magicka per round offline only; the 25% sustain budget is relaxed offline (single-player). Online stays 1%. |
| M21 | Fold armour point size (F1) | Keep: points add 1:1 to the struck piece's armour value. |
| M22 | Free Seal after martial retirement (R6.2b) | Every account and offline character gets one (PSIJIC_SEAL_EPOCH 2). |
| M23 | Capstone neutral hit (R6.3) | Keep 9.7x a swing (its R6.1 budget); bosses are bounded by their damage budgets. |
| M24 | Melee attack arc (MEL-09) | Keep the classic camera-wide box (DFU parity). |
| M25 | Hazard damage cap (ENM-09) | Keep 32 per tick. |
| M26 | RR bow draw rule order (RNG-11) | Keep identical to the mod's C#. |
