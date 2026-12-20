# GAP: peripheral combat systems (allies, consumables, environment, side modes)

Investigator: GAP (9th). Audited tree `main` @ 66b316864. No production file was modified.
Scope: combat-relevant systems no earlier note covers (grep of `work/*.md` per file name before each item).
Tools: `tools/combatAudit/gapAllies.mjs` -> `data/gap_allies.csv`; `tools/combatAudit/gapPeripheral.mjs` ->
`data/gap_peripheral.csv` + a 4-line PASS/FAIL probe table. Both import production modules, seeded, lint clean.
Re-run: `node tools/combatAudit/gapAllies.mjs --n 1000` (ARENA2 at `../bunnyfall-data/ARENA2`, ~4 min) and
`node tools/combatAudit/gapPeripheral.mjs`.

Reference numbers reused from ENM `data/enemies.csv` (reference player of `heroMeasure.mjs`): player per swing vs
Barbarian 143 = 1.15 / 3.91 / 16.16 at L1 / L10 / L30; player HP 40 / 115 / 210 / 310 at L1 / 10 / 20 / 30; player
cadence 1.1 s (ENM). Ally cadence = ENM's `swingsPerMin` of the ally's own row (EnemyAttack, measured).

## 1. Coverage table

| System | Files | Live online? | How it enters the pipeline | Numbers | Status |
|---|---|---|---|---|---|
| Companion slots (all kinds) | `characters/companionSlots.js` | yes | shared cap: crew + sworn + minions + thrall follower | `COMPANION_SLOTS` 3; crew max 2 (`crewCompanions.js:9`) | verified-by-reading |
| Crew companions ashore | `systems/naval/crewAshore.js`, `crewCompanions.js`, `party/retinue.js:96-117` | yes (naval forced on online, `mods/features.js:1005`) | `pool.spawnFoe(mobile, …, {allied:true})` -> class foe at `wildEncounterLevel` (`exteriorFoes.js:287`), no progression scaling (`:307`); blows: `calculateAttackDamage(ally, foe)` -> `hurtFromFoe` -> `damageFoe(fromPlayer:false, striker)` (`exteriorFoes.js:1130-1137`) | Warrior ally L30: 324 HP, 8.67/attack vs Barbarian (0.54x player swing), 12.5 vs Orc | verified-by-script (`gap_allies.csv`) |
| Vampire thrall follower | `systems/vampire/thralls.js`, `thrallLaw.js`, `scenes/vampire/thrallHost.js` | yes (`vampireBlood` on; needs awakened vampirism) | same as crew; HP x(1+quality/200) (`thrallHost.js:20`); gear via `applySwornGear` | q100 L30: 487 HP, 8.67/attack; with a given Daedric longsword 13.09/attack | verified-by-script |
| Sworn revenants | `revenants/revenantCompanions.js:361-373`, `revenantStars.js`, `revenantArts.js` | yes | as crew; `damageScale` read at `formulas.js:391` tail | rank 5 + max stars + devoted: dmg x2.31, HP x3.375 -> L30 1,095 HP, 20.0/attack (1.24x player), 30.2 with a Daedric longsword (1.87x); arts below | verified-by-script |
| Sworn arts | `revenantArts.js:28-41, 296-357` | yes | strikes via `playerDoor.hurtFoe` -> `foeSinks(t,true).hurt(n,{fromPlayer:true})` (`hostMagic.js:236`): counted as the player's own spell blow; ward/cry via `castOnPlayer`; mend via hurt listener | r5 + art 0.4: barrage 72/strike at L30 every 12-16.5 s, siphon 48 (+12 heal), nova 39 AoE 5 m; ward 29-pt shield 6 rounds / 67 s; mend 31% maxHP below 40% / 90 s | verified-by-reading |
| Necromancy minions | `systems/necromancy/necroLaw.js`, `necromancy.js`, `necroHost.js` | yes (spells sold in every spell shop, `worldModes.js:6947`, any career) | ally monster rows 15/17/18/19/28/30/32/33 at fixed monster stats; HP = max(creature, mod formula); same foe-vs-foe door | Lich 58/attack, Ancient Lich 68-71/attack at every level (49x/18x/4.2x player swing at L1/10/30); 131-146 HP | verified-by-script; **GAP-01** |
| Artifact summons | `items/artifactEffects.js:133-176`, `magic/hostEnchant.js:119` | yes | `standLooseFoe(mobile,{allied:true})`, **no companion slot** | Sanguine Rose Daedroth 86 HP, 17-20/attack; Skull of Corruption clones nearest foe type; 100 condition per use | verified-by-script (Daedroth) |
| Daedra summoning | `magic/daedraSummoning.js` | yes (by name online) | quest offer only; a failed witches' summoning spawns hostile Daedra | cost 200,000 - 1000 x rep gold | verified-by-reading; no combat ally |
| Potions (classic) | `items/potionRecipes.js`, `items/potions.js`, `magic/hostMagic.js:1160` | yes | `applySpellToPlayer(bundle, effectiveLevel, null, {bypassSavingThrows, bypassChance})`; **no cooldown** (only arena sand and spire 2/hall refusals) | Heal True 5+19L: 575 at L30 = 1.85x ref HP; Healing 5+9L (0.89x); Restore Power 5+4L | verified-by-script (`gap_peripheral.csv`) |
| Potent / provisioning potions | `net/alchemyLaw.js:57-90`, `net/provision/provisionLaw.js:121-146`, `professions/provItems.js` | yes | `drinkPotion(key, potent)` -> `scaleEffect` clamped -90..+200% | alchemy Potent +25/+40%; provisioning cauldron rank 100 + Elixir Vitae + simmer: **+115%** (2 traits), +72% (3 traits) -> Heal True 1,241 at L30 (4.0x ref HP) | verified-by-script |
| Provisioning dishes | `professions/cookItems.js:46-71`, `provisionLaw.js:143-146` | yes | Fortify Attribute entries named after the dish (STA-05 stacking applies) | rank 100: +19 per stat, 360 min (hearty), x4 minutes for a party feast | verified-by-script |
| Scrolls | `systems/scrolls/spellScrolls.js` | yes | one Cast When Used charge of a classic spell (MAG/EQP's cast-free path) | single use | verified-by-reading |
| Welkynd Stone | `items/ayleidStones.js:41-48` | yes (tier 6+ unique find) | `entity.magicka = maxMagicka` direct write, no cooldown | full magicka | verified-by-reading |
| Falls | `scenes/shared.js:696-712`, `dungeonContext.js:9665-9669`, `player/motor.js:77-78` | yes | `hurtPlayer` (portSays: guards + death saves, **no one-shot guard**) | 5 HP/m past 5 m, wardrobe -75% max; 20 m = 75 (1.9x L1 HP, 0.24x L30) | verified-by-script (door probe) |
| Drowning | `scenes/frame/motorFrame.js:482` | yes | `hurtPlayer(health, {bypassShield})`: nothing applies | instant death | verified-by-reading |
| Rest in water / spent ashore | `world.js:2505-2506`, `exterior.js:1340-1342`, `worldModes.js:1516` | yes | `hurtPlayer(…, {bypassShield})` | share of health | verified-by-reading |
| Dungeon traps (actions) | `world/actionSystem.js:325-339`, sink `dungeonContext.js:576` | yes | `hurtPlayer` (portSays) | Hurt21: U[mag, idx) x level every 20th activation; Hurt22-25: magnitude x level | verified-by-reading (classic parity) |
| Poisons | `afflictions/poisons.js:56-111` | yes | `sinks.hurt` -> `hurtPlayer` | 2-12 / 2 / 1-10 / 1-30 per minute by poison (flat) | verified-by-reading |
| Survival needs | `systems/survival/needs.js:350-399` | yes (survival on) | `sinks.hurt`; floored at 5 HP only for replayed minutes, naked and sun | 1+ per 10 game minutes | verified-by-reading |
| Sun / holy places | `characters/passiveSpecials.js:7-65`, `afflictions/vampirism.js:25` | yes | `sinks.hurt` | 12 HP per 4 rounds (career sunDamage / holyDamage); vampires lose stats in sun instead of burning (Bunnyfall rule) | verified-by-reading |
| Rodney's barrage (Cromwark) | `world/wild/cromwarkBlight.js:29-76`, `world.js:3407-3419` | yes | `hurtPlayer(ceil(maxHP x share))` | 30/35/40/45% maxHP per landed mark, telegraphed | verified-by-reading |
| Champion thorns | `characters/champions.js:91-95` | yes | strike listener -> `hurtPlayer(damage/7)`; reads the `calculateAttackDamage` result (before sneak x2, ability mult and door caps) | 1/7 of blow | verified-by-reading; GAP-06 |
| Online rest channel | `systems/survival/restAct.js:104-145` | yes | direct writes; refused with enemies nearby, interrupted by damage | full HP/MP/fatigue in a 6 s channel at a fire, tent or bed | verified-by-reading |
| King's Gambit | `net/kingsGambit.js`, `cards/gambit*` | yes | board/card game, own piece HP; never touches entities | king 70 HP, hazards 5-8 | verified-by-reading; out of the combat pipeline |
| Naval gunnery / shots | `systems/naval/navalGunnery.js`, `navalShots.js`, `navalHost.js`; PvP ships `net/sea/seaRef.js` | yes | hull / sail / crew numbers only; boarding fights use the normal foe pools | no player/creature HP write in the three files (grep) | verified-by-reading |
| Mines' foes | `systems/mine/mineFoes.js`, `mineHost.js:169` -> `dungeonContext.js:10573 spawnFoeNear` | yes | normal dungeon foes; collapse ejects, no damage (`mineClient.js:104-132`) | bands rat..orc sergeant | verified-by-reading |
| Starfall | `systems/starfall/starfallHost.js`, `net/starfall/starfallLaw.js` | yes (online) | normal exterior pool; foes x2 HP (`STAR_FOE_HEALTH`), master takes 25% while a circle stands (`exteriorFoes.js:599`), star ward takes 1 per foe blow | party scaling and caps as any exterior foe | verified-by-reading |
| Sky-ketch, serpent, Elite Breach, Dagon gates, Abyss | `systems/ketch/*`, `net/ketch/*`, `realmWorld.js:253-261`, `egClient` | **off** (`contentOff.js`) | `hurtPlayer(…, {bypassShield, spare})` | not measured | not verified: switched off |
| Arena PvE bouts | `arena/*`, `net/arenaBrain.js` | yes | NET covers (relay referee) | - | see NET |
| Thrown torches / burning foes | `items/droppedTorches.js` | yes | RNG's area | - | see RNG |

## 2. Findings

### GAP-01 Necromancy minions use frozen monster rows: a Lich ally out-damages the player 4-18x (High)

- Severity: **High** (balance; trivialises low and mid content; live online for any career).
- Systems: necromancy, companion slots, foe-vs-foe damage.
- Where: `src/systems/necromancy/necroLaw.js:35-44` (`MINIONS` rows 15/17/18/19/28/30/32/33);
  `necroHost.js:24-40` (`onStood`: HP = max(creature, mod formula)); spawn `party/retinue.js:100,111` with no level;
  ally gates `characters/exteriorFoes.js:307` (`!allied` skips progression scaling); spell offer
  `scenes/worldModes.js:6947` (`...necroSpells()` in every spell shop, online and offline).
- Root cause: the mod's minions are spawned as ordinary monster entities. Monster damage spans and HP are fixed per
  type (ENM-02), allies skip progression scaling, and nothing ties a minion's damage to the caster (magnitude feeds HP
  only, and only when above the creature's own HP).
- Expected: a summoned ally comparable to or weaker than its caster, growing with the caster.
- Actual (`gap_allies.csv`, n = 1000 per cell, vs an equipped Barbarian of the same level):

  | ally | L1 | L10 | L30 | L45 | HP |
  |---|---|---|---|---|---|
  | Lich (Call Ascended Minion, 560 g, 84 sp @ Mysticism 50) | 56.8 / attack (49x player swing) | 54.8 (14x) | 58.3 (3.6x) | 55.9 | 131-135 |
  | Ancient Lich (Call Greater Ascended Minion, 1,360 g, 204 sp) | 70.3 (61x) | 71.1 (18x) | 68.3 (4.2x) | 68.2 | 144-147 |
  | Ancient Vampire (Greater Vampiric Pact) | 24.9 | 24.8 | 25.3 | 24.8 | 139-141 |
  | Skeleton (Animate Dead, 56 g, 8 sp) | 5.6 | 5.4 | 4.7 | 5.1 | 42-56 |

  Per landed hit a Lich deals ~118 (56.8 / 0.482) against a Barbarian of 23 HP at L1, 140 at L10, 401 at L30.
  DPS at L30: Ancient Lich 68.8 x 45.4/60 = **52.0** vs the player's 19.6 (2.7x); three minions (3 slots) ~156 DPS
  (8.0x). Corrected 2026-11-30 (cross-validation): the player reference now swings at the measured 0.833 s (RRI),
  not 1.1 s, so the earlier 14.7 DPS / 3.5x overstated the gap (`work/XV-tools-bench.md`). Raise chance is 25 + floor(L/5)% (25% at L1, 31% at L30); reagents (lich dust) are spent only on success.
- Reproduction: `node tools/combatAudit/gapAllies.mjs --n 1000`; in game, buy "Call Ascended Minion", carry Lich
  Dust (grave robbing: 1 of 11 success texts, `necroLaw.js:93-118`), cast until it rises, fight anything.
- Fix: scale minion damage and HP from the caster (e.g. `damageScale = f(magnitude, Mysticism) / row mean`, cap at the
  caster's own weapon DPS), or spawn minions through the same progression law as enemies with the caster's level, and
  count a minion's blows against the companion budget (GAP-02).
- Regression risk: low (necromancy is a vendored mod with no other callers; saves keep minion type/magnitude/HP).
- Verification: **verified-by-script** (damage, HP, chance, prices); spell casting by allied liches not measured (adds
  more damage).

### GAP-02 Companions are never party fighters: three companions = a 4-body party at solo toughness (Medium)

- Severity: **Medium** (balance, design gap).
- Systems: crew companions, thrall follower, sworn revenants, minions, party scaling.
- Where: `characters/exteriorFoes.js:609` and `scenes/dungeonContext.js` damageFoe (`if (fromPlayer) noteFighter(...)`);
  `party/partyScale.js:45-55` (`foeFighters` counts noted strikers only); `party/partyScale.js:14-16` (toughness
  1 + 0.5(n-1), damage 1 + 0.1(n-1), +1 foe per 2 extra players).
- Root cause: an ally blow enters `damageFoe` with `fromPlayer:false, striker` (`exteriorFoes.js:389,1137`), so it is
  never noted as a fighter. Encounter size, foe toughness and foe damage are computed from players only.
- Expected: either companions count toward `foeFighters` (as a fraction of a player) or the slot budget is priced in.
- Actual (L30, `gap_allies.csv`): solo player 19.6 DPS (was 14.7 before the 0.833 s swing correction). Plus 3 plain crew/thralls: +3 x 8.67 x 33.5/60 = +14.5 DPS
  (1.74x) and +973-1,460 HP of bodies. Plus 3 rank-5 sworn revenants: +33.5 DPS (2.7x) and +3,284 HP (10.6x the
  player's 310); with Daedric longswords given: +50.5 DPS (3.6x). Foes stay at toughness 1.0, damage 1.0, no extra foe;
  a real 4-player party would face toughness 2.5, damage 1.3 and one more foe per group.
- Reproduction: `node tools/combatAudit/gapAllies.mjs`; in game, any companion's kill leaves `foeFighters` at 1.
- Fix: note an ally striker as a fighter keyed by its owner with weight (e.g. 0.5 player each) in both doors, or
  count `companionsWithYou()` into `partySizeOf` for the owner's own encounters.
- Regression risk: medium (touches both foe doors and the owner-side `al:1` path, which already counts the ally as
  its owner's peer: `exteriorFoes.js:2010`).
- Verification: **verified-by-script** (ally numbers) + **verified-by-reading** (fighter counting in both doors).

### GAP-03 Ally blows and spells skip boss traits (Low)

- Severity: **Low**.
- Where: `characters/exteriorFoes.js:554` and `scenes/dungeonContext.js:6850` (`if (fromPlayer && !peer) damage =
  strikeTraits(...)`); owner side `exteriorFoes.js:2010` applies an ally's `al:1` hit as `fromPlayer:true, peer:true`,
  which also skips `strikeTraits`.
- Root cause: `strikeTraits` (bladeturning / stoneskin x0.5, elemental proof x0.25, thorns,
  `bossTraits.js:100-111`) is applied only to the local player's own blow; companions' blows skip it at both ends.
  `bossTake` (warded, curbing) still applies.
- Expected vs actual: a blade-turning champion takes half from the player's sword and full from a companion's; a
  Lich ally's Fireball ignores flameproof; thorned elites never return damage to the companion.
- Fix: run `bossStrike` for `striker != null` blows too (thorns to the striker's entity).
- Regression risk: low. Verification: **verified-by-reading**.

### GAP-04 Non-foe damage passes guards and death saves; Firmament books falls and traps as spells (Low)

- Severity: **Low** (consistency).
- Where: `characters/playerEntity.js:181-224` (`portSays = !bypassShield && !spare`; one-shot guard needs
  `_foeBlow()`); `characters/firmamentPowers.js:104` (`pendingPlayerBlow() ? 'blow' : 'spell'`);
  `items/lootPowers.js:272-275` (Last Stand, Unyielding not gated on a blow); `characters/martialPowers.js:150-157`
  (martial guard not gated); `items/sigilSetPowers.js:299-312` (Unbroken, oath hold, orcsbane ward not gated).
- Root cause: `hurtPlayer` has two modes only: "port says" (everything but the one-shot guard) and bypass (nothing).
- Actual (probe `gapPeripheral.mjs`, all CONFIRMED): 200 non-foe damage at 100/100 through a 25%-of-max guard leaves
  75 (the guard ran); death saves are consulted (Divine Grace's 180 s cooldown can be spent on a fall or a poison
  tick); without guards the same damage kills from full health (no one-shot guard, as the balance-arc card says);
  bypassShield damage skips every guard and save. Consequences: Unyielding caps any fall, trap, Rodney mark (30-45%
  maxHP) or poison tick at 25% maxHP; a Firmament `spellTaken` star reduces fall and trap damage; drowning, resting in
  water, Elite Breach and ketch hurts ignore all of it.
- Fix: pass a `kind` ('blow' | 'spell' | 'env' | 'fall') to `hurtPlayer` and let each registry opt in per kind.
- Regression risk: medium (every guard registry). Verification: **verified-by-script** (door) + reading (registries).

### GAP-05 Heal True and provisioning potions: full heals with no cooldown, +115% potency (Info)

- Severity: **Info** (classic parity; the lever behind STA-04's "return to full HP between blows").
- Where: `items/potionRecipes.js:43-44`, `magic/hostMagic.js:1160-1168`, `items/useItem.js:170-180` (no cooldown; only
  `sandPotionRefusal` and `spirePotionRefusal`), `net/provision/provisionLaw.js:141`, `net/alchemyLaw.js:74-77`.
- Numbers (`gap_peripheral.csv`): Heal True 5 + 19 x level: 24 / 195 / 385 / 575 / 860 at L1/10/20/30/45 = 0.6 / 1.7 /
  1.8 / 1.85 / 1.87x reference HP; Healing 0.35-0.89x. Provisioning cauldron (rank 100, Elixir Vitae, full simmer)
  potent +115% with 1-2 traits (+72% with 3): Heal True 1,241 at L30 (4.0x). Restore Power +115%: 269 sp at L30.
  Price 100 gold (Heal True). `item.prov` is an undeclared item field (`itemFields.js:1` "an undeclared field still
  passes"), read raw by `useItem.js:177`; `scaleEffect` clamps the percentage to +200%.
- Fix (if wanted): a shared potion cooldown (e.g. 10-15 s) or an in-combat heal budget; declare `prov` in
  `ITEM_FIELDS` with bounds. Regression risk: low. Verification: **verified-by-script**.

### GAP-06 Champion thorns read the pre-door blow (Low)

- Severity: **Low**.
- Where: `characters/champions.js:91-95` (`hurtPlayer(attacker, max(1, round(damage / 7)))`), called from
  `combat/formulas.js:424-427` strike listeners with the `calculateAttackDamage` result.
- Root cause: the rebound is computed from the tail damage before the scene door (staff-boss caps, party toughness,
  ward) and before sneak x2 / ability multipliers; it then goes through `hurtPlayer` without the one-shot guard.
- Expected vs actual: a thorned champion returns 1/7 of what the blow did; actually 1/7 of the uncapped blow, so an
  outsized blow (MEL-04 composites, EQP-01 forged weapons) can kill its striker from full health (blow >= 7 x HP, i.e.
  >= 2,170 at L30) unless Unyielding/Grace intervene.
- Fix: pay thorns from the health actually removed (door result), and treat it as a foe blow for the one-shot guard.
- Regression risk: low. Verification: **verified-by-reading**.

### GAP-07 Artifact summons bypass the companion cap (Info)

- Severity: **Info** (classic parity).
- Where: `items/artifactEffects.js:133-176`, `magic/hostEnchant.js:119` (`spawnAlliedFoe` -> `standLooseFoe(...,
  {allied:true})`); `companionSlots.js` is not consulted.
- Numbers: Sanguine Rose Daedroth 86 HP, 17-20 per attack at every level (1.24x the L30 player swing; 17.6x at L1);
  100 condition per use; Skull of Corruption clones the nearest foe's mobile type within 12 m (a Lich nearby yields an
  allied Lich, GAP-01 numbers). These stand in addition to three companions.
- Verification: **verified-by-script** (Daedroth) / reading.

## 3. Notes for other areas

- STA-04: GAP-05 is the potion side of the one-shot loop (Heal True >= 1.7x HP from L10, no cooldown).
- ENM-02 / ENM-01: GAP-01 and GAP-07 inherit frozen monster rows; ally cadence also rises with encounter level
  (Ancient Lich 21.5 -> 45.4 attacks/min L1 -> L30).
- EQP-01: a forged weapon given to a sworn revenant is multiplied by its `damageScale` (x2.31 at rank 5); affix
  `damage` % and heirloom % (`lootRarity.js:1686`, `heirloom.js:109`) apply to companion wielders, the melee rework
  rows do not (`meleeRework.js:133`).
- NET: an ally's blow on a peer-owned foe reaches the owner as `al:1` and is applied as the striker's peer blow
  (`exteriorFoes.js:2010`), within `PEER_HIT_DMG_MAX`; no kill credit unless the player also struck (`slain` window).
- Not traced: whether the dungeon build path (`dungeonContext.js:1814 spawnLooseFoe` -> `buildFoeAt`) applies dungeon
  progression or the wild x4 to an allied minion (exterior and interior pools do not, `exteriorFoes.js:307`).
