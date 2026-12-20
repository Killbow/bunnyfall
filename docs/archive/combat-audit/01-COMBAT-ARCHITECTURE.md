# 01 - Combat architecture

Audited tree: `main` @ 66b316864. This is the map: which modules decide a combat number, in what order, on which
machine, and where the same number is decided twice. Evidence and exact line numbers live in the investigator notes
(`work/MEL-core-melee.md` sections 0-2, `work/NET-multiplayer.md` sections 0-1, `work/MAG-magic.md` section 1,
`work/STA-stats-defense.md` section 3, `work/ENM-enemies.md` section 1).

## 1. The layers, bottom to top

```
 Daggerfall data (ARENA2: weapons, armour, MONSTER.BSA, SPELLS.STD, CLASS*.CFG)
        |
 Classic port  src/combat/formulas.js (FormulaHelper), src/magic/spellcast.js + effects.js (EntityEffect bundles),
        |      src/characters/statMods.js liveStat, src/characters/enemyEntity.js
        |
 Override cores (registerFormulaOverride, a plain Map: last writer wins)
        |   PCAAO 1.44 (src/combat/pcaao.js)  - REPLACES the stock to-hit/damage core by default
        |   Roleplay & Realism (src/mods/rrRealism.js, rrInstall.js) - wraps PCAAO's damage modifier and archery
        |   RR Items (src/mods/rriRealism.js, rriKits.js) - weapon min/max table and swing time
        |   Meaner Monsters / Enemy Expansion (DEX, MUDEX) - enemy rows at mint
        |
 Bunnyfall registries (each a Map of named callbacks, run in insertion order)
        |   registerWeaponDamageMod   (raw roll)        melee-steady, lootRarity affix, heirloom
        |   registerWeaponBlowMod     (whole blow)      melee-rework, sigil, lootPowers, sigilSetPowers, firmament,
        |                                               weaponMastery, martialPowers          -> blowRoom ceiling
        |   registerPlayerDamageMod   (damage taken)    arcane, firmament, martial, loot, sets, host vetoes
        |                                               -> guardRoom ceiling
        |   registerBlowTakenMod      (tail, both ways) shield-block, tactics tells, revenant
        |   registerPlayerBlowEvasion, death saves, registerSwingPaceMod, registerSwingBurden,
        |   registerSpellPowerMod, registerSpellCostMod, registerCastSpeedMod, player strike listeners
        |
 Ability / technique layers (added on top of the rolled blow, outside the ceilings)
        |   weapon abilities (src/combat/abilities/*)   - OFFLINE ONLY (?abilities), ABL-01
        |   legacy weapon techniques (src/combat/techniques.js) - live (loot rarity on)
        |   martial path signatures and riders (src/characters/martialPowers.js) - live online
        |   sneak double, backstab x3, edge ritual, cleave
        |
 Scene damage doors (one per host, copied)
        |   dungeonContext.js damageFoe (~6839-7018), exteriorFoes.js damageFoe (~545-640), cityGuards.js hurtGuard (~480)
        |   playerEntity.js hurtPlayer (181-224), magic hurtFoe sinks, relay boss brains
        |
 Network   relay routes hits to the enemy's owner client; relay-side HP only for gate / sd / eg / ketch / serpent /
           arena / PvP (src/net/*Brain.js, siegeRef.js)
```

## 2. Who computes what (authority)

| Quantity | Computed by | Validated by |
|---|---|---|
| Player blow damage (PvE) | attacker's client, full pipeline | nothing on client-owned foes; owner clamps 0..10000 (NET-01) |
| Enemy HP (solo) | the player's client | none |
| Enemy HP (shared cell / room / dungeon) | one **owner client** | owner: `dmg <= 10000`; `z:1` whole flag trusted (NET-02) |
| Relay boss HP (gate, sd remnant, elite gates, ketch, serpent, arena) | **relay** | per-fighter purse (12 x dpsRef per blow, 3x dpsRef/s refill), signed level (NET-09) |
| PvP HP | **relay referee** (`siegeRef.js`) | 124 per blow, 180 per 5 s, held-weapon check (NET-10) |
| Player HP in PvE | player's client (`hurtPlayer`) | none |
| Spells on local foes | caster's client | none; ally buffs: `validCastData` 0..255 only (NET-05) |
| Cooldowns, magicka, fatigue | client | none (no ability frame exists) |
| XP, skills, level, Honor multiplier | client | account service range checks; all budgets measure-only (NET-06/07) |
| Items | client mints; account service judge | item law; `craftMods` not validated (EQP-01) |

The relay is a router with a handful of authoritative referees. Every number the audit found broken is computed on a
client, so the fixes are client code, and only NET-01/02/05 need relay or owner-side validation.

## 3. Sources of truth that disagree

| Quantity | Implementation A | Implementation B | Which controls gameplay |
|---|---|---|---|
| To-hit, crit, STR damage, armour, dodge, enemy-type bonus, skeletal, silver, unarmed class foe | stock core `formulas.js:316-387` | PCAAO core `pcaao.js:750-912` | **PCAAO** (`armorHitFormulaRedone` default on, forced online). Stock is reachable only offline with the switch off (MEL 0). |
| Weapon to-hit by material | RR `weaponMaterials` (material x3, `formulas.js:334`) | PCAAO `material x2 + 2` (`pcaao.js:211`) | PCAAO; RR switch is dead under defaults (MEL-12) |
| Swing time | RR `weaponSpeed` | RRI `rriAnimTimeOverride` | RRI (RR inert while RRI weaponBalance is on) |
| Stats card enemy-type bonus | `combatStats.js:144` uses the stock rule | PCAAO random rule | PCAAO in play; the card is wrong (MEL-15) |
| Foe damage door | `dungeonContext.js damageFoe` | `exteriorFoes.js damageFoe`, `cityGuards.js hurtGuard` | all three, by host. They differ: the dungeon copy lacks the staff-boss per-hit cap and applies party toughness to staff bosses (NET-03, ENM-06); champion and place-threat order swap (ENM-14) |
| Player heal / magicka / fatigue restore | inline closures in `world.js` (3710, 3847), `exterior.js` (2893, 4840), `worldModes.js` (5942), `dungeonContext.js` (3243, 3363-3380) | - | each host's own copy; no single heal door (`data/health_writes.csv`) |
| Weapon skill past 100 | `weaponMastery.js` (online only) | weapon abilities' rank 130 (offline only) | they never coexist (ABL-01) |
| Ballista burst vs ability burst | plain bolt: no cap, no LOS, no exclusion (`ballistaFlight.js:63-78`) | ability burst: cap, LOS, target exclusion | both live (RNG-01) |
| Arrow swing modifier | PvE: machine state at impact (`arrowFlight.js:308-334`) | duel: always StrikeDown | both (RNG-04) |
| Composite blow cap | `BLOW_MOST` documented as composite 43.18x | `blowRoom` per-registry only | per-registry: the composite never binds (MEL-04) |
| Minimum damage taken | `GUARD_LEAST` 10.71% documented as a floor | armour, shield block, racial guard, evasion, Bulwark, Unyielding outside | no floor in effect (STA-03) |

## 4. Damage doors and direct writes

`tools/combatAudit/healthWrites.mjs` lists **491** direct writes to `health`, `magicka` or `fatigue`, or calls to
`hurtPlayer`/`healPlayer`-style doors, across **100+ files** (`data/health_writes.csv`). The ones that matter:

| Door | Where | What it skips |
|---|---|---|
| Foe health write | `dungeonContext.js:6983`, `exteriorFoes.js:614`, `cityGuards.js:498` | each host applies its own subset of caps (NET-03) |
| Melee cleave | `meleeCleave.js:17` -> `hurtFoe` as `'spell'` | secondary's armour and `blowTaken` (MEL-02) |
| Martial riders | `martialPowers.js:239-263` -> `hurtFoe` | every cap (ABL-03) |
| Spell riders / splashes | `arcanePowers.js pathLanded` -> `foeSinks.hurt` | `blowTaken` (MAG-18) |
| Disintegrate and DoT rounds | `hostMagic.js:577` (`o.whole || o.round`) | `blowTaken` (MAG-18); whole also skips boss traits (NET-02 pattern) |
| Thorns / reflection | `lootPowers.js paidBack` | non-lethal by design; Ring of Namira lethal and uncapped (EQP-09) |
| Player health | `playerEntity.js:217` | the only player door; guarded by the one-shot rule (STA-04) |
| Remote player health | `world.js:6503 myHealth` | sets the player's HP from the arena referee's value (`arenaBouts.js:727`, relay arena brain), floored at 1 |

## 5. The pipelines in one view

Player melee blow (all client-side, PCAAO default; full step list with lines: `work/MEL-core-melee.md` section 1):

```
input -> weaponRig.frame -> playerWeapon.gesture -> weapon machine (5 ticks, hit on tick 2; tick = RRI time / (1+pace%) floor 0.09 s, then / technique tempo)
  -> resolveHit: every foe within 2.5 m inside the camera frustum with line of sight
  -> calculateAttackDamage
       PCAAO core: crit roll -> to-hit (1.5 x skill + crit/4 + material*2+2 + armour term + stats - dodge/2 - 50, clamp 3..97)
                   -> roll (RRI min..max, craft hardness) -> weaponDamageMods (affix %, heirloom %, steady floor)
                   -> + STR term (x2 two-handers and bows) + material -> enemy-type bonus
                   -> weaponBlowMods (melee rework row x family; sigil, sets, loot, firmament, mastery, martial: blowRoom per registry)
                   -> backstab x3 -> crit x(1 + crit/5 x 0.05) -> soft material -> shield block -> condition band
                   -> armour % reduction (material row - natural resist) -> armour pierce -> off-hand share
       tail:       preview x1.2 (offline abilities) -> damageScale / blight / mentor -> blowTaken -> racial guard
                   -> Strikes enchantments (whole blows) -> strike listeners (cleave, leech, echo, martial riders, sets)
  -> ability/technique multiplier -> sneak x2 if unaware -> edge ritual x1.25
  -> scene door: boss traits, ward, shield pool, party toughness, staff/Sifrit caps -> health -= d -> death, loot, renown
```

Enemy blow on the player: PCAAO core (player armour-to-hit term flat 100, so class foes land ~97%) -> tail
(`damageScale`, blight x1.25, `blowTaken`, racial guard) -> party `partyFoeHits` -> telegraph `blowScaled` ->
`hurtPlayer`: evasions -> `playerDamageMods` (guard ceiling) -> shield pool -> one-shot guard -> death saves -> health.
(`work/STA-stats-defense.md` section 3, `work/MEL-core-melee.md` section 1b.)

Spell: ready (price captured once) -> cast (0.2 s + 0.70 s / castRate) -> missile 25 m/s, no to-hit roll ->
`applySpell`: absorption -> reflection -> spell resistance -> magnitude `U[base] + U[perLevel] x floor(level/per)` ->
saving throw (elemental resistance roll, then saving 50 + tolerances + resist folds, immune at >= 100, + WIL/10,
- pierce, clamp 5..95) -> `spellPowerMult` (school potency x (1 + sum of %)) -> host sink -> health.
(`work/MAG-magic.md` section 1.)

## 6. What is switched on where

| System | Online (the server) | Offline |
|---|---|---|
| PCAAO core | on (forced) | on by default |
| Weapon abilities (145) | **off** (three gates) | only with `?abilities` |
| Legacy weapon techniques | on | on |
| Martial paths | on (Master Skills forced) | if Master Skills switched on |
| Weapon mastery past 100 | on | **off** |
| Skill overcap to raw 200 | on | per setting |
| Firmament, Renown layer, even-HP floor | on | off |
| Loot rarity (affixes, legendaries, sigils, sets) | on (forced) | pref |
| Enemy Expansion + MUDEX | on | on by default |
| Sea serpent | on (2026-12-01; D13 fleet toughness, venom `env`) | off (online only) |
| Dagon's Breach gate, Elite Breach | **off** (`contentOff.js`) | off |

## 7. Architectural conclusions

1. **There is no central damage function.** Three scene doors, the player door, the magic sinks and the relay brains
   each apply a different subset of the rules. Every fix to a cap has to be repeated per door (NET-03 is what happens
   when it is not).
2. **The power ceiling is not a ceiling.** `powerCeiling.js` bounds six registries one by one; the largest multipliers
   (backstab, sneak, crit, rework rows, ability and technique mults, cleave, riders, item roll mods, spell potency) are
   outside it (MEL-04, ABL-02, EQP-04, MAG-10).
3. **Registries are Maps with order-dependent behaviour** and no error isolation (`weaponDamageMods` has no try/catch,
   MEL-18). Overrides are last-writer-wins, so install order decides which core runs.
4. **Spells and weapons live in different economies.** Weapons scale by skill, material, STR and registries; spells
   scale by character level at a price set by skill only (MAG-01). There is no shared damage budget, so the two cannot
   be balanced against each other by tuning numbers in either.
5. **Bosses are bounded by caps, not by design budgets** (SIM-01). Relay bosses use a proper per-fighter damage budget
   over time (the purse); client bosses use per-blow caps, which erase player power.
