# 14 - Audit coverage

Audited tree: `main` @ 66b316864 (the audit started on a7a848ee4; main was fast-forwarded 34 commits early on, and every
investigator re-read the changed files). This file records what was investigated, what was run, and what remains
uncertain and why. Status words: **script** (production code executed by a `tools/combatAudit/` script), **read**
(traced in code, not executed), **partial**, **not verified** (with the reason).

## 1. Method

- 9 investigators (MEL, ABL, RNG, MAG, EQP, STA, ENM, NET, then GAP for peripheral systems), one subsystem each, no overlap (`AUDIT_STATE.md` table), plus the lead's cross-system work
  (health-write inventory, benchmarks, reconciliation, documents).
- Every number in the deliverables comes from a script that imports the production modules and installs them as the
  game does (`installPcaao` with shipped switches, RRI overrides, melee rework, swing law, Enemy Expansion). Formulas were
  not re-implemented, except where stated as "composed" (11).
- Randomness: seeded mulberry32; 100-4000 iterations per cell depending on the tool.
- Nothing was run in the browser or against the live relay/account service.

## 2. Coverage by area

| Area | Key files investigated | Run by script | Read only | Not verified, and why |
|---|---|---|---|---|
| Core melee (MEL) | `formulas.js`, `pcaao.js`, `rrRealism.js`, `rrInstall.js`, `rriRealism.js`, `rriKits.js`, `playerWeapon.js`, `weaponStates.js`, `swingLaw.js`, `meleeRework.js`, `meleeCleave.js`, `twoHands/*`, `hostCombat.js`, `armorPierce.js`, `blowTaken.js`, `entityMods.js`, `powerCeiling.js`, `playerEntity.js`, `playerDoor.js`, scene hit arms in the four hosts | 21,720-cell grid, enemy->player grid, 12 probes (`meleeCore.mjs`) | cleave (MEL-02), cone (MEL-09), skeletal registry, registry order | browser-only reach geometry (FOV) |
| Abilities, techniques, martial (ABL) | `combat/abilities/*` (17 files), `techniques.js`, `technique/*`, `martialPaths.js`, `martialPowers.js`, `weaponMastery.js`, `masterSkills.js`, `skillSoftcap.js`, `quickslots.js`, `weaponRig.js` | production ability rig frame by frame (`ablRig.mjs`), 1000 fights a cell, max-hit chains, shield and chain-cancel probes | gating (ABL-01), technique cooldown reset (ABL-17) | ranged ability ceiling (not simulated; RNG owns flight) |
| Ranged (RNG) | `arrowFlight.js`, `ballista/*`, `heavyGear*.js`, `crossbow*.js`, `rrRealism.js` archery, `spellcast.js` missiles, `autoaim.js`, arrow supply, `siegeRef.js` | 2400-cell grid, ballista lane, PvP referee, swing-state, autoaim (5 scripts) | torch fire settings | browser frame-rate behaviour beyond the 10/30/60 fps model; naval cannon and great cannon not audited (see GAP) |
| Magic (MAG) | `src/magic/*` (40 files), `arcanePaths.js`, `arcanePowers.js`, `skillSoftcap.js`, `spellPower.js`, Firmament magic stars, `disciplineLaw.js`, `disciplines.js` | catalogue (133 spells), spellmaker grid search, sustain sims, paralyze (4 scripts, 1000 seeds) | Panoply refund (arithmetic), kill-restore chains | missile travel time ignored; summoned daedra combat (see GAP) |
| Equipment (EQP) | `lootRarity.js`, `lootPowers.js`, `loot.js`, `sigil*.js`, `artifactEffects.js`, templates, materials, `upgradeLaw.js`, `salvageLaw.js`, reforge/hone/imbue/imprint, `craftLaw.js`, `enchantments.js`, `enchantmentCatalogue.js`, `enchanting.js`, `hostEnchant.js`, `equip.js`, `entityMods.js`, `judge.js`, `sentinelShop.js` | 6 datasets, item ladder, 8 probes | artifacts vs boss caps (EQP-09), client-side mutations (EQP-11) | not run against a live account worker (EQP-12 probe uses the worker's law module in node) |
| Stats, buffs, defence (STA) | `statMods.js`, `skills.js`, `advancement.js`, `oblivionLeveling.js`, `chargen.js`, `races.js`, `skillSoftcap.js`, `rest.js`, `levelEven.js`, `renownLayer.js`, Firmament, survival needs, festival, `lycanthropy.js`, `vampirism.js`, `effects.js` stacking, `save.js`, `deathRespawn.js`, `playerEntity.js`, guard registrants | character scaling (27 rows), EHP physical and magic, buff catalogue, 7 probes | death/persistence rules, mentor paths | Luck >= 150 (unreachable today) |
| Enemies, encounters (ENM) | `enemyBasics.js`, `enemyEntity.js`, `exteriorFoes.js`, `foesWorld.js`, `enemyMotor.js`, `enemyAttack.js`, `tactics.js`, `enemyEquipment.js`, `rriEnemyEquipment.js`, `pcaaoMeanerMonsters.js`, `mods/enemyExpansion/*`, `encounterLevel.js`, `dungeonLevel.js`, `wildLevel.js`, `champions.js`, `bossTraits.js`, `gateBoss.js`, `sifrit/*`, `serpentBrain.js`, `eliteGates/*`, `eliteDungeons/*`, `revenants/*`, `arena/*`, `raidingParties.js`, `cityGuards.js`, Cromwark | 112 types x 5 levels, 13 variants, 149 boss rows, cadence grid (3 scripts) | ENM-05 wild-dungeon kind, ENM-06 court status, ENM-09/10 | DEX encounter tables (only classic tables analysed); switched-off bosses (gate, serpent, Elite Breach) by formula only |
| Multiplayer (NET) | `server/src` (room, frames, pvp, foesHold, world, games, social incl. new honor), `wire.js`, `remotePlayers.js`, `healthShare.js`, gate/sd/eg/ketch/serpent/arena brains, `siegeRef.js`, `duelCombat.js`, `friendlyFire.js`, `partyBuffs.js`, `hitPend.js`, account `judge.js`, `ledger.js`, `progress.js`, `budget.js`, `renownTracks.js`, `raidLaw.js` | validator and referee probe (`netProbe.mjs`, exits 1 on behaviour change) | ownership, duplication and race analysis | runtime `/relay grantMode` changes on the box; stale-owner double simulation (suspected, low) |
| Peripheral (GAP) | necromancy, daedra summoning, artifact summons, thralls, revenant and crew companions, potions and alchemy, provisioning, falls, traps, drowning, survival and sunlight damage, King's Gambit, naval gunnery, mines, starfall (28-row table in `work/GAP-peripheral.md`) | ally DPS by level, peripheral damage paths (`gapAllies.mjs`, `gapPeripheral.mjs`) | ally boss-trait bypass, champion thorns | sky-ketch, serpent, Elite Breach, Dagon gates, Abyss (switched off); dungeon scaling of allies spawned in dungeons; spells cast by allied liches (would add to GAP-01). King's Gambit and naval gunnery never touch creature or player health |
| Cross-system (lead) | all of the above | `healthWrites.mjs` (491 writes), `benchmarks.mjs` (13 builds x 6 tiers + party), `buildRegister.mjs` | | composed layers are theoretical (11 s.9) |

## 3. Coverage against the brief

| Brief section | Covered in | Status |
|---|---|---|
| 4 Complete pipeline (initiation to death, every damage/heal/absorb location, bypasses) | 01, 02, MEL 1/1b, MAG 1, STA 3, `health_writes.csv` | script + read |
| 5 Attributes, skills, progression (1/25/50/75/100/>100) | 03, STA 1-2, `character_scaling.csv`, `melee_core.csv` | script |
| 6 Melee: families, abilities 25/50/75/100, combinations, capstones, legacy techniques, burst loops | 04, MEL, ABL | script (abilities offline-only system) |
| 7 Ranged: bows, crossbow, ballista, projectiles, AoE, hitboxes, costs | 04, RNG (corrected) | script |
| 8 Magic: schools, spellmaking, costs, regen, sustain, loops | 05, MAG | script; summons via GAP |
| 9 Equipment: materials, rarity, quality, reforge/hone/imbue/imprint/enchant, affixes, durability, exploits, progression table | 06, EQP | script |
| 10 Buffs and status: catalogue, stacking matrix, persistence, recursion | 07, STA 3, `buffs.csv`, `stacking_matrix.csv` | script + read |
| 11 Defence: armour, resist, block, dodge, shields, regen, leech, immunities, EHP | 08, STA 4, `sta_ehp_*.csv` | script |
| 12 Enemies: stats, scaling, AI, bosses, party, pacing | 09, ENM | script; DEX tables not analysed |
| 13 Multiplayer: authority, validation, duplication, races, group scaling | 10, NET | script + read |
| 14 Legacy code and technical debt | 01 s.3 (two sources of truth), MEL-12/13/15/18, ABL-14/16/18, MAG-17, STA-09, ENM-14, RNG-11/14 | read |
| 15 Simulations: builds x tiers, burst/sustain, resource, EHP, TTK, party, seeds | 11, `benchmarks.csv` and the per-area datasets | script (layers composed where stated) |
| 16 Extreme combinations and exploits | 11 s.3, 07 s.4, 08 s.4, register | script + read |
| 17 Deliverables 00-14 and datasets | this folder, `data/` | done |
| 18 Reconstruction proposal | 13 | done |

## 4. Datasets produced

`data/`: `weapons.csv`, `materials.csv`, `rarity_quality.csv`, `equipment_modifiers.csv`, `enchantments.csv`,
`sigil_sets.csv`, `item_progression.csv` (EQP); `weapon_abilities.csv`, `mastery_abilities.csv`, `ability_dps.csv`,
`rotation_dps.csv` (ABL); `spells.csv`, `spell_effects.csv`, `spellmaker_best.csv`, `mage_sustain.csv` (MAG);
`ranged.csv`, `ranged-summary.txt` (RNG); `melee_core.csv`, `melee_enemy_to_player.csv`, `melee_core_probes.json`,
`melee_core_summary.json` (MEL); `character_scaling.csv`, `sta_ehp_physical.csv`, `sta_ehp_magic.csv`, `buffs.csv`,
`stacking_matrix.csv` (STA); `enemies.csv`, `enemy_variants.csv`, `enemies_vanilla.csv`, `enemy_variants_vanilla.csv`,
`bosses.csv` (ENM); `health_writes.csv`, `benchmarks.csv`, `benchmarks.md`, `findings.csv` (lead).
All are generated; regenerate them with the commands in `11-NUMERICAL-BENCHMARKS.md`, never edit by hand.

## 5. Known limits

- **Browser behaviour**: frame-rate quantisation, camera frustum reach, missile tunnelling and hit-box visuals were
  modelled in node from the production geometry functions, not observed.
- **Live service**: account-worker and relay validators were exercised as modules in node, not over the network.
- **Composed layers**: the opt and extreme tiers of `benchmarks.mjs` multiply measured rolls by layer values; no
  character was dressed in real legendary items end to end.
- **Enemy Expansion tables**: analysed in the cross-validation (XV-T2): DEX/MUDEX tables are on by default and put
  level 15-22 monsters in encounter slots 0-5 (ENM-03 now high).
- **Switched-off content** (sea serpent, Dagon's Breach, Elite Breach): formulas audited, not simulated in play.
- **Reconciliation**: one cross-investigator inconsistency was found and fixed (ranged tables omitted the melee rework
  rows; corrected, `work/RNG-ranged.md` note). Other cross-checks (benchmarks vs MEL, MAG, ENM) agreed within the
  differences in assumptions stated in each table.
- **Checks run at the end**: `npx eslint tools/combatAudit/` clean; every probe still reproduces its findings;
  `git status` shows only the audit folders. `npm run codex:check` fails on this Windows checkout for 370 cards, all with
  `CRLF_LINE_ENDINGS` (the clone has `core.autocrlf=true`); no card was edited, so it is unrelated to the audit.

## 6. Cross-validation (2026-11-30, `main` @ f7bff1fac)

Two external audit specs (spec A: security, tool bugs, reconstruction formulas; spec B: over-100 skills, enchantment
stacking, bug table) were checked claim by claim by five workers with no shared files (`work/XV-BRIEF.md`). The specs
were written against `345d284e85`, 32 commits older than the audited tree; every claim was re-located in today's code.
Their "realm corpus" of exported live saves was not available, so corpus-only numbers are marked UNVERIFIABLE-HERE.

| Worker | Verdict file | Claims | Outcome |
|---|---|---|---|
| XV-A items/net | `work/XV-items-net.md`, probe `xvItemsNet.mjs` | 24 | 11 confirmed, 5 partial, 2 refuted, 4 already known, 2 unverifiable; NET-14, EQP-13..16 new; EQP-12 -> high |
| XV-B stats/skills | `work/XV-stats-skills.md`, probe `xvOver100.mjs`, `data/xv_skill_ceiling.csv` | 44 | 22 confirmed, 9 partial, 2 refuted, 10 already known, 1 unverifiable; STA-14 (critical), STA-15..19, MEL-20 new; MEL-06 -> high |
| XV-C magic/bosses | `work/XV-magic-bosses.md`, probe `xvMagicBosses.mjs` | 17 | 7 confirmed, 7 partial, 3 already known; ENM-16..19, MAG-20..21 new; MAG-05 -> high; ENM-06/NET-03 corrected |
| XV-T1 bench tools | `work/XV-tools-bench.md` | 15 | benchmarks online lane, stat clamps, cast windup, bow cooldown, mastery families, Staff-as-Claymore fixed; bow/melee 0.71x -> 1.03-1.12x; RNG-10 retracted |
| XV-T2 probe tools | `work/XV-tools-probes.md` | 14 | seeded Math.random in abilityDps, RRI/RR install in ablRig/meleeCore/enemyDatasets, Speed clamp, DEX tables, lawful craftMods; ENM-01 4.6x -> 3.5x; ENM-03 -> high; ENM-07 79-89 s |

Refuted spec claims worth knowing before acting on the specs: a peer frame with `lv 99` (levels above 30 are already
rejected, and the spec's 1..45 clamp would loosen today's bound); Luck reaching the crit-divisor cliff (Luck tops out at
115); a Riftwalker free-cast path (its 20% is cast speed); 0.25 s staff-boss kills (as staff bosses they need >= 34
casts); `maxHitChain.mjs` using illegal craftMods (it uses none); Firmament +75 flat and +15% being separate (one cap).

Every regenerated dataset was produced twice with byte-identical output; `npx eslint tools/combatAudit/` is clean.
Register after cross-validation: 156 findings (4 critical, 25 high, 45 medium, 62 low, 20 info).
