# 13 - Combat reconstruction plan

Audited tree: `main` @ 66b316864. This plan is built so a model or developer can pick **one work package** and implement
it without repeating the audit: each package names the findings it closes, the files, the change, the acceptance test
(usually a `tools/combatAudit/` probe that must flip), the regression risk and its dependencies. Findings and their full
evidence: `12-BUG-AND-EXPLOIT-REGISTER.md` (generated) and `work/*.md`.

Rules for every package:
- One package per branch and PR. Add a `CHANGELOG.md` line in plain words when players will notice it.
- Re-run the package's acceptance probe and `node tools/combatAudit/benchmarks.mjs --n 100`, and paste the before/after
  rows that changed into the PR.
- Update the codex card the package touches (each package lists it) and run `npm run check`.
- When a probe that asserts the *old* behaviour (`netProbe.mjs`, `eqpProbes.mjs`, `staProbes.mjs`) flips, update its
  expectation in the same PR so it guards the *new* behaviour.

---

## Part A - The numerical foundation

Every target below is anchored on a measured number (source in brackets). They are starting points for tuning with
`benchmarks.mjs`, not final values.

### A1. Time to kill bands (the main contract)

| Target | Band | Today | Source |
|---|---|---|---|
| Representative foe, 1v1, build's main attack, tier-typical gear | **4-8 s** at every tier | 11 s at L1 (misses), 3.7 s at L30 plain, 0.27 s with online layers | 11 s.2 |
| Elite (x5 HP) | **20-40 s** | 52 s at L1, 16 s at L30 plain, 0.2-3.3 s online | 11 s.2 |
| Solo boss | **120-240 s**, decided by a per-fighter damage budget over time | 60-130 s set by per-blow caps and cadence only | SIM-01 |
| Party of n vs boss | same band as solo; never slower than the fastest member alone | party of 4 slower than solo on Sifrit | SIM-06 |
| Kill cost (HP lost per 1v1 representative kill) | **10-25%** of player HP at every tier | 43% at L1, 3.4% at L30 | ENM 2.2 |

### A2. Build parity (what "every playstyle is legitimate" means in numbers)

| Relation | Target | Today |
|---|---|---|
| Best ranged / best melee sustained (60 s) | 0.70-0.85x, plus a real cost (draw time or slowed movement) | 1.03-1.12x at A100 L30 (0.85-1.23x across ranks), no cost (`work/XV-tools-bench.md`) |
| Best spell rotation / best melee, 60 s, same tier | 0.8-1.3x; magic's edge is range, AoE, utility | 11x at L30 offline (SIM-02) |
| AoE spell per target / single-target spell | <= 0.6x | Fireball 121 per target vs Gods' Fire 325 (0.37x) - OK |
| Any 5 s burst / own 60 s sustain | <= 2.0x | ability ladder 2.0x OK; assassin opener 1.7x OK; mage pool 2.3x |
| Largest single opening hit / neutral swing | <= 3x | 8.96x live, 11.95x live with Cutthroat, 104x offline (MEL-03, ABL-03) |
| Hybrid | alternating both halves beats either half alone by 5-15% | hybrids collapse into their strongest half (SIM-05) |
| Tank / healer offence | >= 0.6x a damage dealer of the tier | 0.2x at online tiers (no layers) |

### A3. Survivability

| Target | Band | Today |
|---|---|---|
| Composite damage kept by the most defensive legitimate build | **>= 15%** of naked damage | 0.8% (STA-03) |
| Heavy / light / unarmoured kept (armour only) | ~35% / ~60% / ~85% | 18% / 72% / 85% (`character_scaling.csv`) |
| Light builds' avoidance | Dodging 100 + AGI 100 avoid ~25% of blows | 0% (STA-02) |
| Elemental / magic saves | at most 85% landed-share reduction; immunity only from racial/career flags | immune at 50 fold points (STA-01) |
| Self-heal HPS | <= incoming DPS of a tier elite; leech <= 10% everywhere | 2,987 HP / 5 s crafted (MAG-07); 100% leech (EQP-02) |
| Emergency saves | each once per fight or per 60 s | one-shot guard has no cooldown (STA-04) |

### A4. Progression

- Player DPS growth L1 -> L45 should track enemy effective HP growth so TTK stays in band. Today player HP grows ~20x and
  DPS ~10x (plain) or ~120x (online layers) while monster HP grows 6x and stops at level 21 (03 s.5, ENM-02).
- Contribution budget at the end game (multiplier over a plain character of the same level): **gear x1.6-2.0**,
  **online registries combined x1.5-2.0**, **skill past 100 x1.2-1.4**. Today: gear x4.0 pre-blow and x45.9 with item
  registries; registries x43.18 allowed, ~x3.3 realistic (EQP 3, MEL-04).
- Skills past 100 stay; their reward stays bounded (+20-40% per family) and equal across families (MEL-16: Hand-to-Hand).

### A5. Standard formulas (proposal)

**Damage packet.** Every damage event, whatever its source (melee, arrow, spell, DoT tick, rider, cleave, echo,
splash, reflect, trap), is one object resolved by one function:

```
base      = roll(source)                                   // weapon roll or spell magnitude (no level term for spells, see C2)
flat      = sum(flat adds)                                 // STR, material, PotentVs, elemental adds
pre       = (base x (1 + sum(rollPct)) + flat)             // affix %, gems, heirloom, hardness: ONE additive pool
offence   = min(OFFENCE_CAP, prod over categories c of (1 + min(sum(pct_c), CAP_c)))
            categories: gear, sets, firmament, mastery, martial, spellPower, situational
situational = one pool for every "opening" condition: backstab, sneak, unaware lines, first hit, execute, crit
              (crit stays a roll, its multiplier counts inside this pool), capped at OPENING_CAP
ability   = ability or technique multiplier (one of them, never both)
mitigated = offence x armour(target, damageType) x (1 - min(resist, RESIST_CAP))
guarded   = max(mitigated x FLOOR, mitigated x prod(guard categories))    // FLOOR = 0.15 of mitigated
final     = round(guarded x tail(tells, telegraphs, party)) then boss/party budget, min 1 when it landed
```

**Defence.** `armour(target, type)` = material row x condition (fixed lookup: MEL-01), plus an avoidance roll for
Dodging/AGI that turns a hit into a glance (x0.25) rather than changing PCAAO's to-hit sum (STA-02). Resist is applied
as a percentage after the saving throw's immunity test (STA-01).

**Spells.** Magnitude = `U[base] x (1 + skillScale(skill))`, price = `gold(base magnitude, duration, area) x
skillPriceScale(skill)`; DoT, Regenerate and Shield priced by total output over their duration; per-level slots
removed from the spellmaker or priced at the caster's current level (C2).

**Enemies.** Monster row scaled by `max(0, encounterLevel - rowLevel)` for HP and damage (e.g. +8% HP and +5% damage
per level above the row) instead of freezing at 21; attack timer driven by the foe's level, clamped (C5).

**Bosses.** HP = `seconds x dpsRef(tier) x fighters`; each fighter's damage limited by a purse (blow <= k x dpsRef,
bucket refill r x dpsRef per second) on every host, exactly as `gateBrain.js:1456-1468` does today.

### A6. Modifier categories and calculation order (proposal)

| Order | Category | Combine | Cap (starting point) |
|---|---|---|---|
| 1 | Base roll / magnitude | - | template |
| 2 | Roll % (affix, gems, heirloom, hardness) | add into one pool | +60% |
| 3 | Flats (STR, material, elemental adds) | add | per source |
| 4 | Offence categories (gear set, sets, firmament, mastery, martial, spell power) | add within, multiply across | per category; composite **x2.0** sustained |
| 5 | Situational / opening (crit, backstab, sneak, unaware, first hit, execute) | one additive pool | **x3.0** on a single hit |
| 6 | Ability / technique | one multiplier | per ability budget (C6) |
| 7 | Armour, resist | multiply | resist <= 75% |
| 8 | Guards (loot, sets, firmament, martial, arcane, shield block, racial, Bulwark, evasion as expected value) | multiply | composite floor 15% |
| 9 | Tail (telegraphs, tells, party) | multiply | - |
| 10 | Boss / party budget | min with purse | per boss |
| 11 | Riders, cleave, echo, splash | new damage packets through the same function, flagged `secondary` (no further riders) | each <= 50% of the parent |

### A7. Budgets

- **Equipment power budget per slot** (points spread over lines): common 0, magic 4, rare 8, legendary 12, aetheric /
  artifact / gilded 14 + one unique power. Rarity buys breadth (more and rarer line kinds) more than height (line values
  grow ~1.5x from magic to legendary instead of ~3-4x today, EQP 2).
- **Ability budget**: damage per second while in use / swing DPS = 1.2-1.6x for ladder abilities, 2.0-2.5x for
  capstones over their lock; damage per fatigue within 0.5-1.0x of a swing (today 0.04-0.41x, ABL 2).
- **Resource budgets**: sustained magicka income (regen + refunds + kill restores) <= 25% of a caster's 60 s spend at
  the efficient rotation; any refund is a per-second budget, never per cast/hit (MAG-08, MAG-09, MAG-12).
- **Enchantment stacking rules**: every enchant power maps to one category in A6; same-kind powers do not stack across
  items unless the category says so (EnhancesSkill +15 per row today stacks freely, EQP 1b).

### A8. Where this lives in code (recommended)

| Module | Role |
|---|---|
| `src/combat/core/damagePacket.js` | the packet type and `resolveDamage(packet)`: the only place categories, caps and order exist |
| `src/combat/core/foeDoor.js` | `applyFoeDamage(foe, packet, ctx)`: the only foe health write, used by dungeon, exterior, city guards, magic sinks, riders |
| `src/combat/balance/balanceConfig.js` | every number in A1-A7 as one frozen table, read by the core, the stats card, the spellbook and `benchmarks.mjs` |
| `src/combat/core/modifiers.js` | the registry: each registrant declares `category`, and `resolveDamage` enforces the caps |
| `tools/combatAudit/*.mjs` | kept as the regression harness; convert the probes into `node:test` files (`tools/combat*.test.mjs`) |

The pieces already exist in scattered form (`powerCeiling.js` per-registry rooms, `blowTaken.js`, `entityMods.js`,
`gateBrain.js` purse, `playerEntity.js hurtPlayer`). They are insufficient because they cover a subset each and the
largest multipliers sit outside them (01 s.7).

---

## Part B - Work packages, in priority order

Legend: **Risk** = regression risk; **Card** = codex card to update. Dependencies in brackets.

### Phase 0 - Integrity and correctness (no design decision needed, small diffs, do first)

**WP-01 Validate crafted and heirloom item fields** - closes EQP-01, EQP-01b. Files: `src/items/itemFields.js` (declare
`craftMods` {h,t,l,a} and `heirloom`), `src/net/craft/craftLaw.js:146 craftModsOf` (the legal ranges), the item law
(`lawfulItem`), `server-account/src/judge.js` (compare with the signed product record). Accept: `eqpProbes.mjs` EQP-01
and 01b print FIXED. Risk: low (legit items are inside ranges). Card: none covers `craftMods` yet: add one (for example
`craft-mods-and-heirloom-fields`), and check `rehomed-item-prints-and-craft-limit`.

**WP-02 Remove uncapped Vampiric Effect** - closes EQP-02. Files: Item Maker row `src/magic/enchantmentCatalogue.js:30`
(`VampiricEffect` costs 2000 / 1000), `src/magic/enchantments.js:270-283` (the VampiricEffect payload): either drop it from sale or route the heal through
`LEECH_CAP` and refuse player targets. Accept: EQP-02 FIXED. Risk: low; existing items keep working at the capped rate.

**WP-03 Resist after the immunity test, capped across folds** - closes STA-01, EQP-03, STA-13 (partly). File:
`src/magic/spellcast.js:56-97 savingChance`: move `entityResistMod` after `if (saving >= 100)`, clamp total fold resist
per element (start 45). Accept: `staProbes.mjs` STA-resist-immunity -> resist 50 not immune; `eqpProbes.mjs` EQP-03
FIXED; `staEhp.mjs` magic table shows no IMMUNE outside racial flags. Risk: medium (Breton/Nord builds lose immunity).
Card: `loot-ii-resist-cap-luck-and-wardrobe`.

**WP-04 Clamp the latent cliffs** - closes MEL-05, STA-11, MEL-06. File: `src/combat/pcaao.js:280-285` (clamp the luck
term to [-2, 2]), `:743` (clamp natural resist to +-0.2 as the C# does). Mirror in `combatStats.js:72-84`. Accept:
`meleeCore.mjs` probes `critVsLuck` monotonic, `naturalResist` never negative. Risk: low.

**WP-05 Fix the armour row lookup for hardened armour** - closes MEL-01. File: `src/combat/pcaao.js:393-395`: derive the
row from the unhardened material value (or clamp to 10) and apply hardness as its own factor. Accept: probe
`hardenedArmourCliff` monotonic. Risk: low.

**WP-06 Ballista: one hit per body, walls block, cap the burst** - closes RNG-01, RNG-03. Files:
`src/combat/ballista/ballistaFlight.js:37-82` (exclude the direct target, LOS check for plain bolts, `burstCap`),
`src/combat/techniques.js` (no Volley/Pierce on the ballista). Accept: `ballistaBurst.mjs` shows `A=[direct]`, wall case
empty, crowd capped. Risk: low. Card: none covers the ballista burst yet: add one (for example
`royal-ballista-flight-and-burst`); check `projectile-and-spell-raycasts-across-modes`.

**WP-07 Cleave once per swing, through armour** - closes MEL-02. File: `src/combat/meleeCleave.js:17`: fire once per
swing from the first primary, skip foes already struck, land as a melee packet through each secondary's reduction.
Accept: new probe in `meleeCore.mjs` (3 foes, war axe: each takes 1.0x + its own share once). Risk: medium (two-hander
feel in packs).

**WP-08 Clamp the enemy melee timer's level term** - closes ENM-01. File: `src/characters/enemyAttack.js:23-29`
`resetMeleeTimer`: `min(playerLevel, 30)` (or the foe's level). Accept: `enemyAnalysis.mjs` cadence grid flat past L30.
Risk: low; makes L40 Liches less dangerous (then retune via C5).

**WP-09 Sifrit's court: one party scaling** - closes ENM-06, NET-03 (partly). Files: `src/scenes/dungeonContext.js`
~6983 (skip `partyFoeLoses` for staff bosses; apply `staffBossHit` like `exteriorFoes.js:556-561`). Accept: `bossDatasets.mjs`
court rows equal open-world rows per player. Risk: low. [Superseded by WP-20 if done later.]

**WP-10 One-shot guard cooldown; clear combat buffs on death; persist cooldowns** - closes STA-04, STA-08, STA-07,
ABL-17, MAG-19. Files: `src/characters/playerEntity.js:202-208` (once per 60 s), `src/player/deathRespawn.js:155`
(clear shields, fortifies, Regenerate), cooldown state into `save.js`. Accept: `staProbes.mjs` one-shot probe survives
1 of 50, not 50 of 50. Risk: low.

**WP-11 Peer trust: whole flag and ally casts** - closes NET-02, NET-05. Files: owner `applyHit`
(`exteriorFoes.js:~1957-1976`, `dungeonContext.js:5955-5976 landPeerBlow`): ignore `z` from peers; `src/net/allyCast.js`
(16, 62): clamp received settings to spellmaker ranges and the caster's signed level. Accept: `netProbe.mjs` NET-02 and
NET-05 expectations flip (update them). Risk: low.

**WP-12 Crafted Disintegrate and Paralyze** - closes MAG-05, MAG-06. Files: `src/magic/spellMaker.js` (spinner ranges)
and the effect law in `src/magic/effects.js`: Disintegrate refuses targets above the caster's level or flagged boss /
elite / champion, and its chance is priced by level reached; Paralyze holds at most 2 rounds on elites and cannot be
renewed within its own duration. Accept: `magicSpellmaker.mjs` Disintegrate row no longer kills an elite; Paralyze 100 s
gone. Risk: medium (spellmakers lose an exploit).

**WP-13 Sneak, backstab and unaware: one opening pool** - closes MEL-03, ABL-03, RNG-09, MEL-10. Files:
`src/combat/playerWeapon.js:408` (sneak double), `src/combat/pcaao.js:857` (backstab), `src/combat/meleeRework.js:126`
(short blade unaware), unaware lines in `lootPowers.js:147`, `sigilSetPowers.js:149`, `martialPowers.js:98, 239-263`,
`firmamentPowers.js:85`, `arrowFlight.js:335-347`. Interim fix (before WP-20): take `max(backstab x3, sneak x2)`, and
let martial riders read the pre-sneak landed number. Accept: probe `sneakStack` <= x4; `maxHitChain.mjs --online` <= 5x.
Risk: medium (stealth builds). Card: `martial-passives-signatures-and-riders`.

### Phase 1 - Architecture (enables everything after)

**WP-20 One damage packet and one foe door** - closes MEL-04 (structure), NET-03, ENM-14 (order), MEL-18, MAG-18,
EQP-04 (structure). Build A8 `damagePacket.js`, `foeDoor.js`, `modifiers.js`, `balanceConfig.js`; route
`dungeonContext.js damageFoe`, `exteriorFoes.js damageFoe`, `cityGuards.js hurtGuard`, magic `hurtFoe` sinks, riders,
cleave, echo and splashes through it. Start with *identical numbers* (packet categories reproduce today's order) and
prove it with `meleeCore.mjs`, `rangedCore.mjs`, `magicSustain.mjs`, `benchmarks.mjs` unchanged byte for byte. Only then
switch caps on. Risk: high (touches every host) but mechanical; do it in two PRs (packet + door, then registries).
Cards: `combat-formulas-and-power-ceiling`, `power-ceiling-overview`, `damage-and-hit-resolution-across-modes`.

**WP-21 Real composite ceilings** [WP-20] - closes MEL-04, ABL-02, EQP-04, MAG-10, STA-03. Enforce A6 offence composite
(x2.0 sustained, x3.0 opening) and the 15% guard floor counting armour rows, shield block, racial guard, evasion,
Bulwark and Unyielding. Accept: `meleeCore.mjs` probe `blowCeiling` shows `compositeEverBinds: true`; `staEhp.mjs`
composite keep >= 0.15. Risk: high (end-game power drops a lot): ship with C1 so the curve is re-anchored, not just cut.

### Phase 2 - Re-anchor the numbers (design decisions, use Part A)

**C1. Offence curve** [WP-21] - closes SIM-04, MEL-16, SIM-03, MEL-07, MEL-08. Raise the low end of to-hit (skill floor
term), bring Hand-to-Hand to weapon parity (past-100 bonus 0, base table lowered), scale beast-form bonuses with level,
keep monster career rules off class enemies, give unarmed class foes the fist roll. Accept: `benchmarks.mjs` new-tier
TTK 4-8 s; werewolf within 1.3x of a fighter at each tier.

**C2. Spell economy** [WP-20] - closes MAG-01, MAG-02, MAG-03, MAG-04, MAG-07, MAG-11, MAG-17, SIM-02. Price per-level
magnitude at the caster's level (or replace level scaling by skill scaling), price DoT/Regenerate/Shield by total output,
round prices up, apply the 5-sp floor after cost mods. Accept: `magicSpellmaker.mjs` best damage/sp at L30 <= 2x
Fireball's; `benchmarks.mjs` mage/melee 60 s ratio 0.8-1.3 at end and opt tiers. Risk: high for mages: announce it.

**C3. Magicka sustain** [C2] - closes MAG-08, MAG-09, MAG-12, MAG-15. One per-second refund budget; kill restores capped
at 15% combined; "Inability to Regen" priced at what it costs online. Accept: Soul Lance sim refunds <= 25%.

**C4. Defence** [WP-21] - closes STA-02, STA-10, EQP-07, STA-12. Glance mechanic for Dodging/AGI; armour points from
folds at item value; review online HP layers so class identity holds (warrior:mage >= 2.0 at L45). Accept:
`sta_ehp_physical.csv` light build avoids ~25%; heavy keeps 35% from armour.

**C5. Enemy curve** [WP-08] - closes ENM-02, ENM-03, ENM-05, ENM-12, ENM-13, ENM-10. Scale monster rows past their level,
fix early-slot draws, bound place multipliers (HP x10, damage x4 combined), give class enemies level-tracking gear.
Accept: `enemyDatasets.mjs` kill cost 10-25% at encounter levels 1-40; elite wild ring <= x10 HP.

**C6. Bosses on budgets** [WP-20] - closes SIM-01, SIM-06, ENM-07, ENM-08, ENM-04, NET-04. Port the relay purse to
client bosses (staff mini-boss, Sifrit), size HP from `balanceConfig` dpsRef per tier measured by `benchmarks.mjs`, party
HP x n with per-fighter budgets. Accept: `benchmarks.mjs` boss TTK in 120-240 s and differing by build power within the
band; party never slower than its fastest member.

**C7. Item power budget** [WP-21] - closes EQP-05, EQP-06, EQP-09, EQP-10, EQP-12, EQP-08. Slot budgets (A7), imprints
honour the record's weapon list, artifacts routed through categories, `REFORGES_MAX` enforced, shop legendaries
registered on the worker, caps shown in the item card. Accept: `itemProgression.mjs` item-side ladder <= x2.0 over the
material base.

**C8. Ranged costs** [C1] - closes RNG-04, RNG-05, RNG-06, RNG-07, RNG-08, RNG-02 (RNG-10 retracted by cross-validation). Price the arrow at release;
choose one ranged cost (draw time on by default with a fair curve, or a movement slow while drawn); aim ability shots at
the weak point line; clamp torch damage server-side; swept body test; crossbow niche (armour pierce is already its
edge); referee knows 563/564. Accept: `rangedCore.mjs` bow/melee 0.70-0.85 with the cost on; `pvpRangedRef.mjs`
crossbow > 0.

**C9. Abilities, only if they go live** [WP-21] - closes ABL-04..ABL-16, ABL-18..ABL-20. Recovery not cancellable,
shields as per-second budgets, combinations on the same /3 and +0.35 rules, capstones re-budgeted (A7), utilities with
cooldowns, procs once per use, remove the +20% preview factor, one key system (abilities replace techniques). Accept:
`abilityDps.mjs` ladder 1.2-1.6x, capstones 2.0-2.5x over their lock, no ability below 1.0x.

**C10. Allies on the same budget** [WP-20, C5] - closes GAP-01, GAP-02, GAP-03, GAP-07. Necromancy minions, daedra and
artifact summons, thralls, revenant and crew companions: scale ally stats from the owner's level (not the frozen
monster row), count each ally as a fighter for party toughness, route ally blows through the foe door so boss traits
apply, and enforce the companion cap for artifact summons. Files: `src/systems/necromancy/`, `src/magic/daedraSummoning.js`,
`src/items/artifactEffects.js`, `src/revenants/revenantCompanions.js`, `src/systems/vampire/thralls.js`,
`src/party/partyScale.js` (`noteFighter` callers). Accept: `node tools/combatAudit/gapAllies.mjs` shows one ally at
0.3-0.6x its owner's DPS at every level, and shared-foe toughness counts allies. Risk: medium (necromancer builds).

**C11. Consumables and non-foe damage** - closes GAP-04, GAP-05, GAP-06. Potion use cooldown (shared per potion kind),
validate the `prov` item field, decide whether falls and traps take guards (today: guards and death saves yes, one-shot
guard no) and book them as their own damage kind for Firmament; champion thorns read the post-door blow.
Accept: `node tools/combatAudit/gapPeripheral.mjs` rows flip.

### Phase 3 - Multiplayer hardening

**WP-30 Owner-side plausibility for peer hits** [WP-20] - closes NET-01, NET-08, NET-13. Reach check for every foe,
per-attacker rate, per-blow bound from the signed level (as the relay purse does); boss trait immunities applied at the
owner. Ship measure-only first (like the other budgets), then enforce. Accept: `netProbe.mjs` NET-01 expectation flips.

**WP-31 Honor and progression budgets** - closes STA-06, NET-07, NET-06 (partly), NET-11, NET-12. Honor multiplier
computed and capped on the hub (x2.0); raid cleanse needs relay-seen kills; mender credit from the relay's view.

### Phase 4 - Cleanup (low / info, any order)

MEL-09 (melee cone from the attack box, not the FOV), MEL-11 (tempo after the floor), MEL-12 (remove dead RR switches),
MEL-13/14 (skeletal registry), MEL-15 (stats card uses the PCAAO rule), MEL-17 (seeded flail, per-attacker flow),
STA-09 (remove dead mentor paths or implement them), MAG-13 (DoT incumbent per caster), MAG-14 (Transfer Health
scaling), MAG-16 (pierce cap), ENM-09, ENM-11, ENM-14, ENM-15, RNG-11, RNG-13, RNG-14, ABL-14 (fix
`tools/matchedCombat.mjs` capstone math), and every stale card listed in the notes.

---

## Part C - Order and expected effect

| Step | Packages | What players notice |
|---|---|---|
| 1 | WP-01..WP-13 | Exploits gone (forged items, 100% leech, immunity, ballista double hits, Disintegrate, triple sneak); enemies at high level stop speeding up |
| 2 | WP-20 | Nothing (identical numbers), by design |
| 3 | WP-21 + C1 + C2 + C3 together | The big rebalance: end-game damage down, low-level hit chance up, spells near weapon parity |
| 4 | C4, C5, C6, C10 | Light armour viable; enemies scale past 21; bosses take 2-4 minutes for any build |
| 5 | C7, C8, C11, WP-30, WP-31 | Item budgets, ranged costs, multiplayer validation |
| 6 | C9 | Only when abilities ship online |

After each step, re-run `benchmarks.mjs` and compare against Part A; keep `11-NUMERICAL-BENCHMARKS.md` as the record of
where the game stands.
