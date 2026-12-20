# FOES: enemy behaviour and encounter design

Audited tree: `main` @ `55d9f966ec`. Scope: how foes decide to move, attack, cast and flee; telegraphs and reactions;
the Bestiary kit; bosses; encounter fairness; multiplayer authority. Enemy numbers (stats, scaling, boss budgets,
swing timers) are covered by `docs/archive/combat-audit/` (09, 15) and are not repeated here.

Method: code reading along the call chain from the hosts' per-frame foe loops, content switches and prefs checked
for every path, plus one run of `tools/tellDuel.mjs --tell --fights 100` (seeded harness with the real AI, motor and
damage roll; `ARENA2_PATH=/home/claude/dfdata/arena2`) and a type count over `docs/archive/combat-audit/data/enemies.csv`.
Items not confirmed by code or a run are marked **unverified**.

---

## 1. Execution map (as it runs)

### 1.1 Switches that decide which path runs

| Switch | Where | Default | Effect |
|---|---|---|---|
| `enhancedAI` pref | `src/mods/features.js:225` (`initial: true, online: true`), declared online-forced by `declareOnlinePrefs` (`features.js:1303`, `src/platform/onlineLane.js:34-38`) | on; forced on online | Tactics brain, telegraphed blows, cover, dungeon navmesh |
| `tacticsOnFor(ai)` | `src/ai/tactics.js:16-17` | pref, or a kit file with `tactics: 'always'` | A kit enemy fights with tactics even with the pref off |
| `BESTIARY` | `src/mods/contentOff.js:137-140` | all three files and `bestiary.bosses` on | Kit enemies swap into slots; hidden boss can wake |
| `engineFall`, `cavernBoss` | `contentOff.js` CONTENT | on | Orrery Heart, Vaskarra |
| `eliteBreach`, `dagonBreaches` | `contentOff.js` CONTENT | off | relay-run lords and gate (not audited further) |
| Enemy Expansion (DEX/MUDEX) | mod setting, on by default (`docs/archive/combat-audit/09` "Live profile") | on | 35 extra monster ids 256-290 and 15 class ids 384-398 in the tables |

### 1.2 One foe, one frame (client that owns it)

```
Host loop (one per scene, each copied)
  dungeon:  src/scenes/dungeonContext.js:7868 spaceFoes -> :7932 f.ai.update -> :8046 f.attack.update
            -> :8090 f.caster.update -> :8091 castEnemySpell -> :8158 tellCues -> :7226 resolveFoeMelee
  outdoors: src/characters/exteriorFoes.js:1012 spaceFoes -> :1070 f.ai.update -> :1109 f.attack.update
            -> :1114 f.caster.update -> :1138 tellCues -> :749 resolveFoeMeleeVsPlayer
  guards:   src/characters/cityGuards.js (GuardEnemyAI, same motor)
  clock:    src/scenes/exterior.js:5266 noteLocalPlayer, :5267 tickTactics(foeFrameDt(dt))

Motor  src/characters/enemyMotor.js  class EnemyAI (:203), a port of DFU's classic EnemyMotor/EnemySenses
  update (:796) -> fixed steps -> _step (:1042): senses, give-up timer, 16 classic ticks a second (:1089-1091)
  _classicTick (:757): destination (:709 _getDestination) -> tacticsStep (:767) -> ranged stand (:742) -> chase/turn
  flee (:860) and _fleeStep (:975); follow/leash (:880-973); knockback (:823)
  EnhancedEnemyAI (src/ai/enhancedMotor.js:27) adds navmesh paths; chosen at dungeonContext.js:1597/1689 and
  exteriorFoes.js:362 when the pref is on (outdoors only when a nav exists)

Brain  src/ai/tactics.js tacticsStep (:246)   one finite-state machine per foe on ai._tac
  states: wait, engage, swing, recover, backoff, windup, dash, chain, overreach, staggered
  per-target boards (melee/ranged/waiting/engaged), tokens: take (:226), MELEE_TOKENS 2, +1 at 4 and 7 foes
    (src/ai/encounterPressure.js:15-17)
  solo morale: coward flee below 10% health (:316, COWARD_CLASSES :55 = 7 classes + Animal affinity), back off after
    losing 25% in 3 s (:325)
  ranged kind: kite in/out (KITE_* in TACT), aimed shots for elite/champion class archers (:368-374, :599-601)
  species moves: chooseEnemyMove (:411, src/ai/enemyMoves.js) for Spider, Werewolf, Orc Sergeant, Harpy, Giant
  generic telegraph: blowPool (:587) -> kitPick (bestiary) or random shape at BLOW_CHANCE 1/10 per tick (:420-421)
  beginWindup (:441) -> windupTurn (:489) -> resolveLanding (:553): chain, overreach on a miss, recovery

Swing  src/characters/enemyAttack.js EnemyAttack.update (:66): DFU melee timer (1.5-3.06 s, foe-level term capped),
  per-tick speed roll, bow roll 1/32; consumes the brain's _blowWind/_blowSwing/_blowShot to hold or release swings
Damage frame  src/characters/mobileUnit.js _stepFrame: the attack anim's -1 frame sets doMeleeDamage (10 fps)
Resolve  blowConnects (src/ai/foeBlows.js:96): a telegraph's verdict (in shape or not) replaces the reach/yaw test;
  blowScaled applies the shape's multiplier; otherwise meleeHitConnects (src/combat/formulas.js:511: 2.25 m, 35 deg)
Cast  src/characters/enemyCasting.js EnemyCaster.update (:59): touch spell at melee (:73), ranged roll 1/40 a tick
  (:97); castEnemySpell (:112) fires at once (missile 25 m/s, area at the caster)
Player hits the foe  src/combat/hostCombat.js windupDoor (:317): poise during a wind-up -> stagger/hold; overreach
  -> punish stagger; knockback skipped while a wind-up holds (:293)
Cues  hostCombat.js tellCues (:375): bark at wind-up start, low swing 0.25 s before landing, perfect-dodge sound;
  body glint foeGlint (tactics.js); ground shapes drawn by renderer.drawFoeTelegraphs from drawableBlows
  (exterior.js:6163, worldModes.js:11496, :11781)
```

### 1.3 Which per-creature differences exist beyond stats

| Mechanism | File | Who gets it |
|---|---|---|
| Classic DFU behaviour flags (`Flying`, `Spectral`, `Aquatic`), bow/caster checks | `enemyMotor.js:279-281`, `enemyAttack.js` | all |
| Blow family (beast lunge / brute slam+sweep / blade sweep+lunge) | `src/ai/blowShapes.js:17-22` | 27 classic monster ids + every class except Mage/Sorcerer/Healer (`BLOW_CASTERS` :23) |
| Extra shapes for elite/champion/revenant (ring, charge, leap) | `blowShapes.js:36-48` | 4 + 5 + 4 ids |
| Species move profiles | `src/ai/enemyMoves.js:3-15` | Spider, Werewolf, Orc Sergeant, Harpy, Giant |
| Coward flee | `tactics.js:55-59` | 7 classes, Animal affinity |
| Kit file (combos, stance, cooldown, spell share) | `src/bestiary/` | 3 kit ids (3144, 3200, 3201) |
| Revenant edges/scars/signature blows, band rally/scatter | `src/revenants/revenantFeud.js`, `exteriorFoes.js:872-884` | revenants and their retinues |
| Champion/boss traits | `src/characters/champions.js:18-26`, `bossTraits.js:12` | stat riders (damage, health, speed, leech, thorns, wards, enrage at 75 s) |

`src/combat/enemyGroups.js` is not a tactical group system: it is DFU's undead/daedra/humanoid/animal type table used
by to-hit and Detect/Pacify. Group behaviour lives only in the token boards and the revenant retinues.

### 1.4 Telegraph gating (who telegraphs at all)

`throwsBlows(entity)` (`src/ai/foeBlows.js:21`): `(level >= 10 || elite || champion || revenant || kit file) &&
blowShapesOf(...).length > 0`. Species moves (`tactics.js:409-416`) skip this gate, kit files bypass both.

---

## 2. What works well (preserve)

1. **A real readable-combat layer already exists and is complete end to end.** Ground shapes with fill and late
   pulse, body glint (`tells.js:148-156`), bark at wind-up and a release sound 0.25 s before landing
   (`hostCombat.js:391-397`), a poise bar on the foe HUD (`hostCombat.js:353-357`), stagger on poise break (x1.25 taken,
   3 s immunity), overreach punish windows after a miss (x1.3 taken), perfect dodge (`TELL_LATE` 0.25 s), feints and
   chains for higher tiers, iron (unbreakable) blows for heavy slams, telegraph contrast and reduced-motion options
   (`features.js:226-227`). The player side has a double-tap dodge (`src/player/motor.js:410-432`). Keep this; it is
   the base for every proposal below.
2. **The tactics brain is layered on the DFU motor without forking it.** `tacticsStep` only writes `_tac*` fields the
   classic motor reads (`tactics.js:244-245`); switching it off returns classic DFU behaviour. Attack tokens with
   longest-waiter fairness (`tactics.js:226-243`) stop mobbing.
3. **Telegraphs are network-correct.** The owner streams `wk/wy/wl/wo/wn/wp/ws/wm/wz` (`src/ai/puppetBlows.js:28-55`);
   each peer rebuilds the blow with the time left (`:72-74`) and judges the landing on its **own** feet
   (`landPuppetBlow` :110). Dodging a puppet's blow costs no latency. Kit moves are append-only on the wire
   (`src/bestiary/moves.js:30-35`) with a classic stand-in for older peers.
4. **The Bestiary kit is a well-built data format**: one validated file per enemy (`bestiaryLaw.js:117-224`), ceilings
   per level, check tool and tests (`tools/bestiaryCheck.mjs`, `tools/bestiary.test.mjs`), seeded slot swaps that roll
   nothing new where no swap applies (`swaps.js:34-44`), seeded bullet patterns (`patterns.js`), phases with adds,
   arena hazards, clues and a show. `pictures.mode: 'base'` makes art-free variants possible.
5. **Relay-authoritative bosses are deterministic and fair.** Vaskarra (`src/net/mine/mineWidowLaw.js`) and the
   Orrery Heart (`src/net/engineFall/engineBossLaw.js`, `enginePatterns.js`) step on the relay's clock with seeded
   rolls, every client replays the same state, and the Heart's patterns carry a 900 ms warning with a test that a
   runner always has a way out (`tools/engineBoss.test.mjs`).
6. **Encounter-table fairness is handled for table picks**: early-slot bounding (`encounterTableDoor.js:48`),
   fixed-marker guard (`dungeonEnemies.js:92,159-180`), banded picks (`encounterLevel.js:63-70`), the monster curve
   (`balance/foes.js:64`). Wild zones announce their multiplier on entry (`wildZone.js:331`); the foe HUD shows level,
   traits and poise (`src/ui/hudFoeTarget.js:90-96`).

---

## 3. Findings

### FOES-01: Half the encounter pool can never telegraph (DEX monsters and 16 classic monsters have no blow family)

- **System**: telegraph eligibility.
- **Files / path**: `src/ai/blowShapes.js:17-31` (`BLOW_FAMILY`, frozen Map of classic ids; `familyShapes` returns
  `[]` for any other monster) -> `foeBlows.js:21 throwsBlows` -> `tactics.js:587 blowPool` returns no shapes.
- **Evidence**: `BLOW_FAMILY` keys: 4,5,6,7,8,9,12,14,15,16,19,20,22,24,25,26,27,28,29,30,31,34,36,37,40,41,42.
  Missing classic monsters: Rat 0, Imp 1, Spriggan 2, Giant Bat 3, Nymph 10, Slaughterfish 11, Harpy 13 (species leap
  only), Zombie 17, Ghost 18, Orc Shaman 21, Wraith 23, Lich 32, Ancient Lich 33, Fire Atronach 35, Ice Atronach 38.
  Every DEX monster id 256-290 returns `null` family (checked by running `blowFamily` over `DEX_ENEMY_IDS`). No
  module extends the map (grep of `BLOW_FAMILY|extraShapesOf|blowShapesOf`). Native pool type counts from
  `enemies.csv` (`nativeHere=1`): encounter level 10: 36 of 70 types can telegraph (22 are DEX monsters); level 20:
  49 of 98 (31 DEX monsters); level 30/40: 49 of 99. Counts are types, not spawn-weighted.
- **Player impact**: from mid levels, about half the creatures met (wolves, goblins, lizard men, minotaurs, ogres, hell
  hounds, liches, wraiths, zombies) fight as plain DFU chase-and-swing, so the readable layer appears inconsistently and
  players cannot learn "read the foe" as a rule.
- **Proposed solution**: give every monster id a fight profile (section 4). First slice: a data table in the
  `blowShapes.js` leaf (numeric ids, no imports, as today) that assigns DEX ids and the missing classic ids to a family
  or archetype (e.g. Wolf/Snow Wolf/Hell Hound/Mountain Lion/Boar beast; Ogre/Minotaur/Zombie brute; Lizard Warrior,
  Dremora blade). Casters wait for FOES-04.
- **Dependencies / risks**: classic shapes only, so no wire change (`WIRE_KINDS`, puppets draw them). ENM-15: telegraph
  cadence adds 5-10% incoming damage; check with `tellDuel.mjs`. `arenaBrain.js:14` imports `blowShapes.js` on the
  relay: keep it a leaf.
- **Verification**: unit test that every id in `DEX_ENEMY_IDS` and every classic monster except listed exclusions has
  a non-empty `blowShapesOf` at elite tier; `node tools/tellDuel.mjs --tell` with a DEX wolf and ogre added to the
  harness roster; in game, `/spawn` a Wolf at level 15 and watch for ground shapes.
- **Severity**: High.

### FOES-02: Below foe level 10 ordinary foes throw no telegraphed blows

- **System**: telegraph tier.
- **Files / path**: `src/ai/foeBlows.js:8,17-21` (`BLOW_TIER_LEVEL = 10`), read by `tactics.js:588`.
- **Evidence**: `blowTier = level >= 10 || elite || champion || revenant`. With the monster curve a foe's level follows
  the encounter level (`enemyEntity.js:126`), so encounter levels 1-9 field plain foes with no ground shapes except
  the five species moves (`enemyMoves.js`) and kit enemies.
- **Player impact**: the first hours, when players learn how combat works, teach classic swing-trading; the dodge,
  poise and punish systems are invisible until about level 10.
- **Proposed solution**: lower the tier per archetype rather than globally (beasts and brutes from level 1 with longer
  wind-ups, e.g. `WINDUP_VARY` x1.2 below level 5; blades from level 5), expressed in the fight profile (`tier` field).
- **Dependencies / risks**: low-level incoming damage rises slightly (shape multipliers 1.25-1.75); offset by the
  punish windows. Classic shapes only, no wire change.
- **Verification**: `tellDuel.mjs` at encounter levels 1, 3, 5 (add a `--level` option if missing); ENM acceptance band
  (kill cost 10-25% of player HP, `docs/archive/combat-audit/work/R4-foes-progress.md`) must still hold.
- **Severity**: Medium.

### FOES-03: Most enemy damage is untelegraphed even with tactics on

- **System**: classic swing vs telegraphed blow cadence.
- **Files / path**: `tells.js:85` (`COOLDOWN` ordinary 8-15 s, champion 7-13, elite 6-11), `foeBlows.js:12`
  (`BLOW_CHANCE` 1/10 a classic tick once ready); classic swings `enemyAttack.js:28-34` (timer 1.5-3.06 s minus 50 ms
  a foe level past 10, capped at 30) and `:106-121`; damage frame `mobileUnit.js` at `PRIMARY_ATTACK_ANIM_SPEED = 10`.
- **Evidence**: `tellDuel.mjs --tell` (100 fights x 30 s per cell): wind-ups at the player per 3000 s of fight: Orc
  198 (one per ~15 s), Daedra Lord ~100 (one per ~30 s), Werewolf ~400 (one per ~7.5 s, species leap). Classic
  swings come every ~0.5-3 s. The classic tell is the attack sprite up to the `-1` frame of
  `primaryAttackAnimFrames`: Werewolf, Giant, Orc Warlord, Daedra Lord `[0,1,-1,...]` = 0.2 s; Rat, Orc, Warrior
  0.3 s; Ancient Lich 0.4 s (rows read from `ENEMY_BASICS`). The attack sound plays at the same edge
  (`exteriorFoes.js:1127`, `dungeonContext.js:8062`). The `hurting` state never interrupts an attack
  (`mobileUnit.js:305`).
- **Player impact**: 80-95% of incoming blows (estimate from the cadences above, **unverified as a measured share**)
  give 0.2-0.4 s of sprite lead, at or under visual reaction time plus frame latency. Avoidance is mostly stats
  (dodging skill, armour), so the telegraph layer reads as an occasional event rather than the fight's rhythm.
- **Proposed solution**: a light-tell tier for higher-tier foes (champion, elite, revenant, kit, later per archetype):
  hold the classic swing at its pre-hit frame for 0.25-0.35 s with the body glint but no ground shape. The hold
  machinery exists (`_blowHold` / `_held` in `enemyAttack.js:83-104`, `mobileUnit.js` `_underHold`). Do not raise the
  heavy-blow cooldowns; give the archetypes their own cadence instead (brutes slower and heavier, skirmishers faster).
- **Dependencies / risks**: lengthening swings lowers enemy DPS; rebalance with `enemyDatasets.mjs` (the datasets model
  plain swings, ENM-15). Online the hold must reach peers: `_blowHold` is already reflected by `ws`/`wk`, but a held
  classic swing has no record today (**unverified** how a peer animates it).
- **Verification**: extend `tellDuel.mjs` to count classic swings and held swings per fight; target a stated share of
  readable blows per archetype.
- **Severity**: Medium.

### FOES-04: Enemy spells have no wind-up, and casters are excluded from telegraphs

- **System**: enemy casting.
- **Files / path**: `src/characters/enemyCasting.js:59-100` (decision), `:112-143` (`castEnemySpell`), called at once
  by `dungeonContext.js:8090-8091` and `exteriorFoes.js:1114`; `blowShapes.js:23` `BLOW_CASTERS` = Mage, Sorcerer,
  Healer; card `arena-enemy-telegraph-blows` invariant "Casters never telegraph".
- **Evidence**: a touch spell is chosen and applied the tick the melee timer allows (`:69-79`), cutting any swing; a
  ranged spell fires the tick the 1/40 roll passes (`:97-99`); `castEnemySpell` plays the cast sound and fires the
  missile in the same call (`:127-142`); rangeType 3 explodes at the caster at once (`:134-137`). Missiles fly at
  25 m/s (`spellcast.js:11`): 0.4 s at 10 m. The cast animation starts on the same frame (`casting: !!f._castPending`,
  `dungeonContext.js:8155`). Whether DFU delays the effect to an animation frame is **unverified** (codex DFU search not
  run: the codex MCP server did not connect).
- **Player impact**: the most dangerous late monsters are casters (Lich, Ancient Lich; ENM-12 lists Ancient Lich among
  the deadliest), and their damage is unreadable; area spells at point blank cannot be avoided; Orc Shamans and Imps
  early on behave the same.
- **Proposed solution**: a `cast` move run through the existing wind-up: on a cast decision the brain begins a wind-up
  (missile: an `aimed` lane toward the target; area: a `pyre`/`slam` circle on the caster; touch: a short `lunge`), the
  spell fires at landing, a poise break cancels it (`K_SPELL`/arrows already defined in `tells.js:31-32`). Append
  `cast` to `MOVE_WIRE` with `MOVE_STANDS_FOR.cast = 'aimed'`; the puppet path already fires streamed casts only for
  the recipient (`exteriorFoes.js:1028-1033`).
- **Dependencies / risks**: casters become weaker (time to react, interruptible); compensate by archetype cadence.
  Spell resistance/reflection stay unchanged. The cast decision must keep consuming the same random rolls on the
  owner (`enemyCasting.js` draws per tick) to keep DFRandom streams in step for anything that relies on them.
- **Verification**: unit test in the style of `tools/enemyCombat.test.mjs`: a decided cast produces a live blow and no
  missile until `land`; a stagger cancels it; a peer gets the record and the cast at land. In game: `/spawn` a Lich.
- **Severity**: High.

### FOES-05: Three overlapping per-species behaviour mechanisms, and kit fights cannot be given to classic creatures

- **System**: behaviour architecture.
- **Files / path**: `blowShapes.js:17-48` (families and extras), `enemyMoves.js:3-36` (species dims and a hard-coded
  `chooseEnemyMove` for three species), `bestiary/registry.js:61-67` (`kitFileOf` resolves only kit ids 3144 and
  3200-3583), `bestiaryLaw.js:118` (`id-range`).
- **Evidence**: `kitFileOf` maps `entity.mobileType` to a file by id; classic ids are never files. Behaviour for a classic
  creature is split between a family table, an extras table, species profiles and inline branches in `tacticsStep`
  (`MOBILE_TYPES.OrcSergeant` at `tactics.js:323,409,414`). The only way to give a classic monster a combo is a kit
  copy that swaps into its slot, which changes its id (loot tables, quest targets, DEX rows key on the id).
- **Player impact**: indirect: creatures feel alike because authoring a distinct one costs code in several files.
- **Proposed solution**: section 4 (fight profiles keyed by mobileType, in the bestiary's schema).
- **Dependencies / risks**: `blowShapes.js` must stay a leaf (relay import). `puppetBlows.js:73` calls
  `enemyMoveProfile(entity.mobileType, kind)`; keep that function as a profile lookup.
- **Verification**: `tools/bestiary.test.mjs` extended to profiles; `tellDuel.mjs` unchanged numbers for the five
  current species after the move (regression).
- **Severity**: Medium.

### FOES-06: Sifrit's script is not synchronised between players

- **System**: Sifrit's court director.
- **Files / path**: `src/systems/sifrit/sifritDirector.js:79-171`, wired once at `src/scenes/worldModes.js:9926`;
  script `src/systems/sifrit/sifritScript.js`.
- **Evidence**: header: "Every client in the court plays its own copy from the moment it first sees her"
  (`sifritDirector.js:3-4`). `rng = deps.rng ?? Math.random` (`:81`) and the wiring passes no `rng`; the timeline
  starts at `nextAt = t + 2` on each client's own `tacticsNow()` when its copy has a target or sight (`:139-141`).
  `mTendrils` picks the cardinal and donut-or-line from `s.rng()` (`sifritScript.js:57`), `mRaid` the wall
  (`:79`). The wiring passes no `others` (`worldModes.js:9926-9930`), so `mSpray` marks only the local player
  (`sifritScript.js:118`) while it says "Move it away from the others."
- **Player impact**: in a group each player sees different zones and safe spots; callouts ("go left") are wrong for
  the others; the spread mechanic has no effect. Each player is judged only on their own copy, so it is not unfair
  per player, but it is not a group fight.
- **Proposed solution**: seed the director from a shared value (the court's dungeon key plus the boss's stream number)
  with `patternRng` (`bestiary/patterns.js`), anchor `nextAt` to a time the owner streams (a wake time on the boss's
  record, as the Bestiary hidden boss does with the relay's wake time), and pass `others` from `host.peers()`.
- **Dependencies / risks**: a start-time field needs a validator in `src/net/wire.js` and a relay pass-through if it rides
  a new frame; seeding alone is client-only. Health scaling stays on the owner (`sifritDirector.js:131-135`).
- **Verification**: a node test that two directors with the same seed and start produce identical zones; two browser
  pages in `tools/sifritLab.mjs` should show the same tendril cardinal.
- **Severity**: High (Sifrit is the live group boss in elite dungeons).

### FOES-07: Vaskarra's wind-up, charge line and spit have no ground telegraph and no sound

- **System**: cavern boss presentation.
- **Files / path**: `src/systems/mine/widowHost.js:132-189`; law `src/net/mine/mineWidowLaw.js:140-170`.
- **Evidence**: wind-up 1200 ms, spit 1400 ms (`WIDOW` :15-19). Her charge takes 45% of max health, spit 15%
  (`widowHost.js:20`). The host draws only her body pose (`:102-124`, wind-up foot pose `widowModel.js:191`); no
  `setLiveBlow`/ground shape is made. `heard()` speaks wake, stuck, dead, part and brood; `w:charge`, `w:spit` and
  `w:free` fall through to the brood regex and do nothing (`:173-189`). The spit lands at the spot aimed at its start,
  unmarked (`:136,163-167`).
- **Player impact**: a near-half-health hit announced only by a leg pose in a dark cave; the spit is avoided by
  constant motion rather than by reading.
- **Proposed solution**: during `windup`, register a lane blow from her position toward `(tx, tz)` (the law's own aim;
  `widowChargeEnd` gives the wall point when the straight aim is valid) with `setLiveBlow(key, zoneBlow-like blow)`,
  as Sifrit's director does (`sifritDirector.js:16-23,159`); during `spit`, a circle of `WIDOW_HOST.splashM` at
  `(tx, tz)`; play cues on `w:charge`/`w:spit` (and a wind-up roar when the phase starts).
- **Dependencies / risks**: client-only, one file; the relay may rotate an aim that ends in a doorway with its own
  roll (`mineWidowLaw.js:152-156`), so draw the lane at wind-up toward the aim and redraw at `charge` from the state's
  `tx, tz`. No wire change.
- **Verification**: `tools/widowHost.test.mjs` case: a `windup` state yields one live blow whose shape contains
  `(tx, tz)`; a `spit` state yields a circle there; both clear at `u`.
- **Severity**: Medium.

### FOES-08: Orc raids put an elite level-19 Warlord in front of players of any level

- **System**: raid encounters.
- **Files / path**: `src/worldEvents/raidingParties.js:91-96` (`chooseRaider`), `:400` (leader promotion),
  `:674` (leader spawn), `src/worldEvents/raidKinds.js:38-39` (leader kinds), `src/characters/eliteFoes.js:195-201`
  (`promoteRaidLeader` calls `promoteEliteFoe(..., checkLevel: false)`); spawn through
  `src/systems/quest/questsWorld.js:405-408` -> `exteriorFoes.spawnFoe` (level = wild encounter level).
- **Evidence**: orc raids (type 2) draw Orc 70%, Orc Sergeant 25%, **Orc Warlord 5%** whatever the level; the leader is
  always an Orc Warlord for type 2. MUDEX row: Orc Warlord level 19, damage 15-50, health 80-150
  (`mudexTableText.js:6`). Elite promotion: health x5, damage x3 (`eliteFoes.js:16-17`), plus two boss traits
  (`RAID_LEADER_TRAITS`, `raidKinds.js:35`). Raid spawns do not pass the encounter-table door, so `boundEarlySlots`
  and `markerTooStrong` never apply, and `foeCurve` only grows foes above their row level. A level-1 player in an orc
  raid town meets a 400-750 HP leader hitting 45-150 per landed blow (before armour).
- **Player impact**: an event that happens in towns, where new players are, contains an unwinnable foe with no warning
  beyond the raid announcement; deaths read as random.
- **Proposed solution**: choose raid species by the raid's encounter level (keep drawing the same roll first, as the
  comment at `raidingParties.js:89-90` requires): Warlord only from level 15, leader species from a level ladder
  (Orc Sergeant leader below 10, Warlord from 15), and promote the leader with `checkLevel: true`; show the leader's
  level in the raid call (`raidLeaderLine`).
- **Dependencies / risks**: raid kinds and rolls are derived identically on every machine (`raidKinds.js:4-5`); the
  level used must be the raid runner's (the client that stands raiders), already the case for `spawnFoe`. Changes
  loot of low-level raids.
- **Verification**: unit test of `chooseRaider(type, roll, level)` keeping the roll count; `tools/raidTowns.mjs`
  for raid placement; in game a level-1 character in a raided town.
- **Severity**: High.

### FOES-09: Staff bosses and raid leaders are stat blocks with traits, not encounters

- **System**: staff bosses, raid leaders, fort lords.
- **Files / path**: `eliteFoes.js:230-257` (`promoteStaffBoss`: x health, x3 damage, silver to hit, armour 10),
  `bossTraits.js:12-21` (traits: resistances, ward, curbing, thorns, wrath x1.6 after 75 s), `tactics.js:136`
  (staff bosses return `hold`: never stagger), `tactics.js:409` (`!ent?.staffBoss`: no species moves),
  `src/mods/forts/people/fortPeopleLaw.js:79-90` (fort lords: level +2, a champion trait; Forts off by default).
- **Evidence**: no phase logic exists for these bosses; their behaviour is the elite blade/brute family with iron
  share 1/3 (`tells.js:183-189`) and faster cooldowns. The bestiary already has phases, adds and stance changes
  (`registry.js:47-58 phasedFile`, `bossHost.js`), but only for kit ids.
- **Player impact**: what a player learns about a staff boss is its trait list; fights differ by numbers.
- **Proposed solution**: let a staff event or raid leader carry a fight profile with `phases` (section 4); reuse
  `phasedFile` and `bossHost`'s phase driver (health thresholds, adds). Allow poise for staff bosses only during
  `phase` transitions or iron-free shapes so the punish loop teaches something.
- **Dependencies / risks**: staff events are authored at run time by staff (`staffEvents.js`); profile names on the wire
  need a validator. Boss budgets (R4.4) stay as the damage bound.
- **Verification**: `tools/staffEnemyRoster.test.mjs`; a staff `/spawn` of a profiled boss in a test room.
- **Severity**: Medium.

### FOES-10: Attack tokens and the one-wind-up rule are per owning client

- **System**: multiplayer foe coordination.
- **Files / path**: `tactics.js:66-112` (module-level `_boards`, `targetKey` = peer id for a peer), `foeBlows.js:66-74`
  (`windupNear` over this client's `_live`), `encounterPressure.js:3-12`.
- **Evidence**: boards and live blows are per client. Foes in one area can be owned by different clients (outdoor
  spawner owners, `docs/archive/combat-audit/work/NET-multiplayer.md` lines 11-14, 29); each owner grants a peer its own two
  melee tokens and its own wind-up near that peer.
- **Player impact**: at cell edges or in mixed events a player can face double the intended attackers and overlapping
  telegraphs. Frequency **unverified** (depends on how often one fight spans two owners).
- **Proposed solution**: leave tokens per owner, but stream a compact "engaged on" count per target on the foes frame
  so owners can read the others' pressure; or move shared events (raids, engine waves) under one encounter owner, as
  Engine Fall already does (`engineWaves.js:2-4`).
- **Dependencies / risks**: wire field plus validator in `src/net/wire.js`; relay bandwidth (`server/src/room/foes.js`,
  `foesHold.js` drops deltas while frames are held).
- **Verification**: two-client session with a spawner boundary; log `tokensOut` per owner.
- **Severity**: Low.

### FOES-11: Morale is narrow and only applies to lone foes

- **System**: flee/back-off.
- **Files / path**: `tactics.js:312-328`.
- **Evidence**: flee needs `!s.supported` (no ally within 10 m), health below 10%, and a coward id (7 classes or Animal
  affinity), for 3 s once. Back-off needs `!s.supported` too. Group morale exists only for revenant retinues
  (`exteriorFoes.js:872-884`). Engine Fall waves set `neverFlees` (`enemyMotor.js:288`).
- **Player impact**: packs never break; animals in packs fight to the death, solitary mages flee for 3 s and return.
- **Proposed solution**: a profile `morale` block: `fleeBelow`, `breakWhen` (share of the group dead, leader dead),
  `rally`. Reuse `flee()` and the band scatter.
- **Dependencies / risks**: fleeing foes online are owner-driven; already streamed as motion.
- **Verification**: unit test on `tacticsStep` with a board of four foes, three killed.
- **Severity**: Low.

### FOES-12: Poise breaks are out of reach against heavy and massive foes

- **System**: stagger tuning.
- **Files / path**: `tells.js:11-17,96-105` (poise = kind health x 0.2-0.5, massive floor 60, specials x1.25-1.5),
  `blowGuard` (`tells.js:183-189`: heavy/massive slam and ring are iron).
- **Evidence**: `tellDuel.mjs --tell` "TRADING BLOWS": Daedra Lord (heavy) broken 0% with dagger, longsword and
  warhammer; Giant (massive) 0% with all three; Orc broken 10.6% (longsword) and 21% (warhammer) of all wind-ups,
  0% with a dagger. The harness reports `MISSED MASSIVE {"worst":1.777}` (a daedric flail exceeds the massive poise
  target).
- **Player impact**: the stagger loop works on mid-weight humanoids with blunt weapons and is absent on the big foes
  where it would matter most; for big foes only the overreach punish remains.
- **Proposed solution**: make brutes' answer the punish window (longer recovery per archetype) rather than poise, and
  let backs and weak spots count more (`POISE_BACK`, `POISE_WEAK` exist). Tune with the harness; not a numeric
  redesign of player damage.
- **Dependencies / risks**: touches balance; coordinate with the combat audit owners.
- **Verification**: harness targets per archetype.
- **Severity**: Low.

### FOES-13: No active guard; enemies cannot react to blocking

- **System**: player defence options vs foe behaviour.
- **Files / path**: `src/combat/meleeRework.js:96-102,159` (shield block is a passive share of every blow); no block or
  parry input exists (grep of `src/player`).
- **Evidence**: the only active defence is the double-tap dodge (`motor.js:410-432`) and its perfect window.
- **Player impact**: foes have nothing to answer (guard-break moves, feint-into-throw), so the duelist archetype is
  limited to feints and chains.
- **Proposed solution**: out of this area; note that `blowK` and poise already model "guard pressure", so a future
  parry can reuse them. Recorded for the combat owners.
- **Severity**: Info.

---

## 4. Proposed reusable behaviour framework

### 4.1 Extend, do not replace

Extend the **Bestiary kit's fight schema** into *fight profiles* that any mobileType can carry, read through the kit's
existing door into the brain (`src/bestiary/kitTactics.js`). The tactics FSM (`src/ai/tactics.js`), the move library
(`bestiary/moves.js`), patterns, stances and the wire stay as they are.

```
src/bestiary/profiles.js          NEW  pure data, numeric ids only (relay-safe, like blowShapes.js)
                                       { [mobileType]: { archetype, tier, fight: { combos, stance, tactics: 'switch',
                                         cooldown? }, morale?, role?, cast? } }  classic ids 0-146 and DEX 256-398
src/bestiary/bestiaryLaw.js       ADD  profileProblems(p, ctx): reuses comboProblems/STANCES; new codes 'tier',
                                       'morale', 'role', 'cast'
src/bestiary/registry.js          ADD  fightOf(entOrType): kit file (as kitFileOf today, phases included) else profile
src/bestiary/kitTactics.js        EDIT every kitFileOf -> fightOf; 'switch' keeps BLOW_CHANCE gating and tells.js
                                       cooldowns; 'always' stays kit-only
src/ai/blowShapes.js              EDIT familyShapes reads the profile's moves; BLOW_FAMILY/extraShapesOf become the
                                       default profiles; blowFamily() answers the profile's archetype
src/ai/enemyMoves.js              EDIT profiles' per-move dims (Spider leap, Giant slam) move into profiles.js;
                                       enemyMoveProfile(mt, kind) stays as a lookup (puppetBlows.js:73 needs it)
src/ai/foeBlows.js                EDIT blowTier reads profile.tier (default 10, FOES-02)
src/ai/tactics.js                 EDIT flee/back-off read profile.morale (replaces COWARD_CLASSES and the OrcSergeant
                                       branches); token kind reads profile.role; cast wind-up (FOES-04)
src/characters/enemyCasting.js    EDIT a decided cast becomes a wind-up request when profile.cast is set
tools/bestiaryCheck.mjs           EDIT also validates profiles.js (already in npm run check)
```

Rules: profiles are data, validated by the same law as kit files; moves on the wire stay classic or append-only kit
moves; a profile never changes a creature's id, row, loot or quest identity; the `enhancedAI` pref keeps its meaning
(profiles use `tactics: 'switch'`).

New schema fields (all optional): `tier` (level from which blows are thrown), `morale: { fleeBelow, solo, breakShare,
leaderBreak }`, `role: 'melee' | 'ranged' | 'support'`, `cast: { missile: 'aimed', area: 'pyre', touch: 'lunge',
windup }`, `when` gains `behind` (target's back turned, `backTurnedOn` exists) and `allies` (encounter size).

### 4.2 Archetypes mapped to Daggerfall creatures

Each archetype is a default profile; a creature may override moves or numbers. Existing knobs are named so the mapping
is concrete.

| Archetype | Creatures (ids) | Stance / moves | What the player must learn |
|---|---|---|---|
| **Brute** | Giant 16, Iron Atronach 36, Flesh Atronach 37, Daedroth 27, Orc Warlord 24, Gargoyle 22, DEX Ogre 282, Minotaur 269, Zombie 17 (slow variant) | `presses`; iron `slam`, `sweep`, `ring`, `charge` (Warlord, Minotaur); long `recover` 1.0-1.5 s; massive poise (never staggers) | Do not trade; dodge the iron shape, punish the recovery and overreach (x1.3) |
| **Duelist** | Orc 7, Orc Sergeant 12, Skeletal Warrior 15, Knight 145, Spellsword 129, Warrior 144, Vampire 28, Daedra Seducer 29, Frost/Fire Daedra 25/26, DEX Lizard Warrior 259, Dremora 285 | `corners` (braced front x0.6, `stances.js:122-128`) or `presses`; `lunge`/`sweep` chains, feints (existing higher-tier rules) | Read feints, circle to the side or back (`POISE_BACK` 1.5), break poise with blunt weapons |
| **Pack hunter** | Sabertooth 5, Grizzly 4, Werewolf 9, Wereboar 14, Spider 6, Giant Scorpion 20, DEX Wolf 262, Snow Wolf 263, Hell Hound 264, Mountain Lion 280, Boar 278 | `flanks`; `leap`/`charge` gap closers, short `lunge`; hop back after a bite (`RECOVER_HOP`); morale `breakShare` 0.5 | Keep a wall behind you, sidestep the leap and hit the landing, thin the pack and it breaks |
| **Caster** | Mage 128, Sorcerer 131, Battlemage 130, Healer 132 (`role: support`), Orc Shaman 21, Lich 32, Ancient Lich 33, Imp 1, Fire/Ice Atronach 35/38 | `keeps-distance` (KEEP_IN 9 / KEEP_OUT 12) with existing kite; `cast` wind-ups (lane for missiles, circle for area, `fan`/`wall` patterns for liches); flees when cornered | Close the gap or step out of the lane; interrupt the cast (spells and arrows carry poise) |
| **Swarm** | Rat 0, Giant Bat 3, Spriggan 2, DEX Goblin 256 | `presses` in groups (tokens grow at 4 and 7, `encounterPressure.js:15`); no ground shapes, glint-only light tells; low poise; `morale.solo` flee | Positioning and sweeping hits; do not get surrounded; the last ones run |
| **Stalker** | Ghost 18, Wraith 23, Nymph 10, Nightblade 133, Assassin 139, Harpy 13 (dive leap), Slaughterfish 11 | `circles` out of the player's facing; strikes when `when.behind` (back turned 110 deg, `tactics.js:693-698`); `backoff` after each strike; Harpy keeps its dive (`enemyMoves.js:11`) | Watch your flanks, turn to face, punish the moment it commits |

The Bestiary kit's three files fit these: the Magebreaker Sentinel is a Brute/Duelist with spell resistance, the
Rattler a Caster-style Stalker, Sir Aldric a phased Brute that becomes a Caster.

### 4.3 Multiplayer implications

- The owner runs the profile; peers need only the blow records they already receive. Profiles keyed by mobileType are
  identical on every client (pure data), so no profile id travels on the wire for classic creatures.
- A new move (e.g. `cast`) is appended to `MOVE_WIRE` with a classic stand-in (`MOVE_STANDS_FOR`), so older peers draw
  a lane. Staggers and overreach already travel as `ws` 1/2 (`puppetBlows.js:52-53`) and peers' poise damage as `wc`.
- Light tells (FOES-03) and cast wind-ups add record churn on the foes frame; the relay's byte budget
  (`FOES_ROOM_BYTES_PER_S`, `foesHold.js`) drops deltas while frames are held. Keep new fields within the existing
  record and measure `metrics.c.held` on the relay.
- Relay bosses (Vaskarra, Heart, serpent) are already deterministic; profiles do not apply to them.

---

## 5. Top 5 improvements (benefit vs complexity and risk)

| # | Change | Files | Benefit | Complexity / risk |
|---|---|---|---|---|
| 1 | **Vaskarra telegraphs and cues** (FOES-07): ground lane during wind-up and charge, splash circle during spit, sounds on `w:charge`/`w:spit` | `src/systems/mine/widowHost.js`; test in `tools/widowHost.test.mjs` | A 45%-health hit becomes readable; boss teaches by sight | Low: client-only, one file, no wire, reuses `setLiveBlow` and the telegraph pass |
| 2 | **Telegraph coverage table** (FOES-01, first slice of section 4): assign DEX monsters 256-290 and the 16 missing classic monsters to families/archetypes; optional per-family tier (FOES-02) | `src/ai/blowShapes.js` (data and `familyShapes`), `src/ai/foeBlows.js` (`blowTier` per family), `tools/bestiary.test.mjs` or a new `tools/blowShapes.test.mjs` | Readable fights for about half the mid/late pool | Low: data plus two functions, classic shapes only (no wire change); +5-10% incoming per ENM-15, check with `tools/tellDuel.mjs` |
| 3 | **Sifrit director in step** (FOES-06): seeded `rng` from the court key and boss number, pass `others` from peers; then a streamed start time | `src/systems/sifrit/sifritDirector.js`, `src/scenes/worldModes.js:9926` (wiring line), `src/bestiary/patterns.js` (`patternRng`, reuse); start time later: `src/net/wire.js` validator | Group mechanics become group mechanics; spread works | Low for seed + others (client-only); Medium for the start time (wire) |
| 4 | **Raid fairness** (FOES-08): species and leader by the raid's encounter level, same roll drawn, leader `checkLevel: true`, leader level in the call | `src/worldEvents/raidingParties.js` (`chooseRaider`, leader spawn :674, promotion :400), `src/worldEvents/raidKinds.js` (leader ladder), `src/characters/eliteFoes.js:195-201` | Removes the main accidental death trap for new players | Low: keep roll order; raid runner already decides the level |
| 5 | **Telegraphed enemy casts** (FOES-04): a decided cast begins a `cast` wind-up (lane/circle/lunge) and fires at landing; poise break cancels | `src/ai/tactics.js` (wind-up entry and landing hook), `src/characters/enemyCasting.js` (hold the decision), `src/bestiary/moves.js` (append `cast` to `MOVE_WIRE`, stand-in `aimed`), `src/ai/blowShapes.js` (remove casters from the never-telegraph rule), test in `tools/enemyCombat.test.mjs` | Liches, shamans and mages become readable and counterable | Medium: touches the brain and the cast path on owner and puppet; rebalance caster cadence; no host growth (the hosts keep calling `caster.update` and `castEnemySpell`) |

After these, the full profile framework (section 4.1) is the follow-up: it turns #2's table into `profiles.js`, folds
`enemyMoves.js` in, and adds morale, roles and boss phases for staff bosses (FOES-05, FOES-09, FOES-11).

Before any of these PRs: `npm run codex -- diff main HEAD`, update cards `enemy-telegraphs-poise-and-punish`,
`arena-enemy-telegraph-blows` (its "Casters never telegraph" invariant changes with #5),
`caverns-vaskarra-the-ore-widow`, `bestiary-moves-and-combos`, and run `npm run check`.
