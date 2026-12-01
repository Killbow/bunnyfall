# R6.3-R6.6 progress (worker r6-3-online): abilities on the packet, online, in saves, announced

Worktree `.claude/worktrees/r6-3-online`, base `combat/integration` `e4b0b505a0` (R0-R5, R6.1, R6.2). Stacked branches:
`combat/r6-3-packet` -> `combat/r6-4-online` -> `combat/r6-5-saves` -> `combat/r6-6-cards` -> `combat/r6-1f-budget`
(owner decisions M17, M19). Probes run with `ARENA2_PATH` set. Browser testing was not possible in this session.

## R6.3 Abilities on the damage packet (branch `combat/r6-3-packet`; closes ABL-02)

- `openingPool.js abilityOpening(mult, situational, o)`: an ability blow is one multiplier (13 A6 category 6: its
  R6.1 budget, capstone power and a standing Edge Ritual inside it). Its conditional bonuses (rear, unaware, weak point,
  execution, counter, low health, marks, weapon openings/exploits, the archer's-axe opening) are openings (category 5):
  they join the core's opening pool (backstab, sneak, unaware lines, a pooled critical) and pool + `mult - 1` passes the
  opening curve (x3.0 asymptote), never below the ability's own `mult` (times a critical the core pooled: an opened hit
  is never below the unopened one) and never above the old product. The R3 rule for techniques, applied to abilities:
  `ability x opening` bounded jointly; a hit already past x3 on its own (One Perfect Stroke) gains nothing.
- `previewHits.previewDamage` takes the blow's pool (`opening`) and `situational`; `extra` stays the ability's own weight
  (Edge Ritual). `playerWeapon.resolveHit` and `arrowFlight.playerArrowHitFoe` pass the pool; the axe opening on an
  ability arrow moved from `extra` to `situational`.
- `maxHitChain.mjs` gains `abilityChains()`: six abilities (Veil Cut, Kidney Step, Silent Draw, Iai Cut, One Perfect
  Stroke, Nightfall) x five foe conditions, per landed hit, against the plain neutral swing and the ability's own neutral
  hit. Verdict: every opened hit <= max(x3 a neutral swing, the ability's own neutral hit).

Results (rank-120 hero, per landed hit, x plain neutral swing; before -> after):

| Ability | neutral | behind + unaware + backstab |
|---|---|---|
| Veil Cut | 1.46 -> 1.46 | 4.42 -> 2.09 |
| Kidney Step (dashes behind) | 3.23 -> 2.66 | 6.24 -> 2.76 |
| Silent Draw | 1.12 -> 1.12 | 3.60 -> 1.68 |
| Iai Cut | 1.88 -> 1.88 | 3.52 -> 2.27 |
| One Perfect Stroke | 9.73 -> 9.73 | 20.95 -> 9.75 |
| Nightfall (per beat) | 1.55 -> 1.55 | 3.51 -> 2.12 |

Verdict x2.153 (MISS) -> **x1.002 (PASS)**. The older offline table: One Perfect Stroke full chain 26.60 -> 12.27 a
swing; what is left over x9.44 is the Assassin path's +30% (category 4, multiplies across; martial paths are being
retired, R6.2b). Kidney Step's neutral number falls because its dash lands behind, and its rear bonus now bends.
`abilityDps.mjs` (budget measured with no conditional bonus) is unchanged.

Accept note: a capstone's single hit is x9.7 a swing on a neutral foe by its R6.1 budget (2.25x DPS over its lock), so
"<= 3x a neutral swing" holds for every hit except the capstone's own neutral strike, which openings no longer raise.
A capstone single hit <= x3 would need a capstone re-budget (owner decision, listed below).

Checks: `combatAbilityMilestones.test.mjs` (tests asserting the additive bonus now assert the pooled one; new test for
the joint bound), `combatAbilities.test.mjs`, `golden.mjs --check --only maxHitChain,meleeCore,rangedCore,abilityDps`:
every probe identical.

## R6.4 Online enablement behind the content switch (branch `combat/r6-4-online`; closes ABL-01)

- `src/mods/contentOff.js`: `combatAbilities: true` (on for the playtest week, D14e). `progress.js abilitiesEnabled` =
  `contentOn('combatAbilities') && (isOnlinePage() || ?abilities || Combat Preview)`; every gate that read it follows
  (hotbar `quickslots.js`, spellbook page, `rig.js stepAbilityRig`, `abilitySfx.js`, `weaponRig.js` weaving). The relay
  imports the same list but needs nothing for it: ability hits reach it as ordinary `hit` / `own` frames.
- `engine.js blockedActor` drops `ctx.online` (keeps duel, peer, mentor, beast form); `rig.js` drops its `_online`
  refusal and the ctx flag; `previewHits.localAbilityActor` and `racialIdentity.previewPhysicalActor` drop `!_online`.
- `abilityMayStrike` drops `!foe.puppet` and `!relayHealth`: online, a shared foe another client owns and a relay-held
  (gate) boss take ability hits like plain swings (the host diverts each landed hit as a frame). Players, peers and arena
  bouts stay excluded (PvP off, D14b). No relay displacement bound for leaps (D14d).
- One `q` per ability use (Review focus 5): `peerBlowLaw.js` gains `newBlowSeq()` and `holdBlowSeq(q)` (f3's file,
  two small exports); `rig.js markers` gives every beat and arrow of a cast `seq = cast.seq ??= newBlowSeq()`;
  `playerWeapon.resolveHit` and `arrowFlight.playerArrowHitFoe` call `holdAbilitySeq(blow)` so the host's
  `blowSeqNow()` in that run returns the use's sequence. Rider and bleed ticks keep their own run's sequence.
- Tests: `combatAbilities.test.mjs` (online actor accepted; mentor and beast form refused; a peer, a player and an arena
  bout never reach the ability hit test), `combatAbilityMilestones.test.mjs` (puppet and relay-held foes strikable,
  players and peers not; new online test: `?online`, an `_online` player's Jab Chain on a puppet lands three beats under
  one `q`, the next run draws a new one).
- New probe `tools/combatAudit/abilityBeats.mjs`: every damaging weapon, combination and racial ability (120 timed;
  the 8 linked archery follow-ups need a landed opener and are not timed) through the production rig (online lane, own
  race, arrows), its frames through the production owner's judge in enforce mode at signed level 30, each use repeated
  back to back for 60 s ignoring cooldowns, on every body its delivery reaches (up to 6): **0 refused, 0 clipped** per
  use (also 0 with a `q` per beat: the rate bound is not near at ability cadence; Hundred-Fist is 7 beats in 2.5 s).
- `maxHitChain.mjs --online` now runs the ability rows online (no refusal): largest opened hit over max(x3 a neutral
  swing, the ability's own neutral hit) **x1.001, PASS** (One Perfect Stroke neutral x9.73, full chain x9.72).
- `benchmarks.mjs`: new tier `optAbilities` (opt with the abilities on): the eight weapon builds without spells or
  beast form use their weapon's four ladder abilities in a priority rotation, composed from the production deliveries and
  beat multipliers (no fatigue spent). 60 s DPS opt -> optAbilities (n 20): Claymore 100 -> 128, Long Bow 68 -> 98,
  Tank 70 -> 87, Assassin 109 -> 119, Healer 78 -> 92, Weapon master 76 -> 95, Dai-katana 98 -> 131, Vampire 94 -> 118
  (x1.09-1.43). 5 s burst / 60 s: at most 1.91 (Vampire; A2 asks <= 2.0). Bosses: unchanged (the per-fighter budget
  binds). Largest hit 1,295 (Heaven-Splitting Draw), inside the owner's 10,000 frame top.
- Golden (`--check --only benchmarks,staEhp,maxHitChain,rangedCore,abilityDps,bossDatasets,gapAllies,magicSustain`):
  benchmarks moved (stdout and CSV: only the added `optAbilities` rows; every other row identical), maxHitChain moved
  (stdout: the ability rows online); the rest identical. Racial guard and pace are live online now (they follow the
  switch); `staEhp.mjs` does not model them and is identical.
- Redeploy: the relay bundle imports `contentOff.js` and `peerBlowLaw.js`, but its behaviour does not change (the relay
  does not read `combatAbilities`, and the owner's judge runs in the clients). A client deploy turns abilities on.

## R6.5 Ability progress in online saves (branch `combat/r6-5-saves`)

- `progress.js`: online, `restoreAbilityProgress` and `saveAbilityProgress` keep only the saved IDs the character's
  skills and race reach today (`trainedFor`; unknown IDs dropped), then sync: a forged list unlocks nothing, a lowered
  skill (Skill Swap, a reset) relocks on the next load. Offline the saved list stands as before (preview). The restore
  runs after `restorePlayer` sets race and skills (`save.js:393`, `:407-408`). `MAX_LEARNED` (512) is exported.
- Size bound: 512 IDs of at most 128 characters is about 66 KB, inside `SAVE_MAX_BYTES` (4 MB); `judgeSave` reads
  nothing in the block (test: findings equal with and without a 612-ID block). No D1 migration, no route.
- Cooldowns (the R6 acceptance "a reload keeps the learned set and cooldowns"): `savedCooldowns.js` books `abilities`
  (engine `waits()` / `holdWait()`, `*capstone` for the shared 28 s capstone recovery; a restore bumps the ability load,
  so `rig.js` keeps the waits until the new session's engine exists) and `utilities` (never past the utility's own
  `cooldownMs`). A restored wait only lengthens a live one; an unknown ID is ignored.
- Tests (`combatAbilities.test.mjs`): online forged list (a Long Blade capstone at skill 25, another race's ability, an
  unknown ID) -> none learned, the reachable rank-25 ability learned; skill lowered -> relocked; offline the forged
  list stands; 612 IDs -> 512 kept, judge unchanged; an ability's and a utility's cooldown survive save -> restore ->
  give, a shorter saved wait does not shorten a live one.

## R6.6 Cards, UI, changelog (branch `combat/r6-6-cards`)

- Cards: `combat-abilities-overview` (the trap "abilities never reach players" now says online since R6.4, the switch,
  PvP off, shared foes and one `q`; conditional bonuses pool, R6.3), `combat-abilities-unlocks-combinations-and-racial-
  traits` (the gate, racial passives online), `spellbook-abilities-page` (page and tiles follow the switch, online too).
  `weapon-techniques-overview` and the `weapon-technique-*` cards were marked retired by R6.2; `martial-*` cards are
  the r6-2b-martial worker's (not edited).
- UI: the tutorial's Fighting page says how abilities are learned and where to find them (`tutorialCatalogue.js`). No
  other UI text named abilities as offline-only (the hotbar, spellbook page and sounds read `abilitiesEnabled`).
- `rig.js` no longer reads `tc.legacyBusy` (coordinator, from r6-2b-martial PR #302: always false once martial
  signatures are retired; `weaponRig.js` still sets it on this base, which is that worker's file).
- CHANGELOG: one line announcing abilities online (techniques' retirement is already announced by R6.2).

## R6.1f Ability budget per rank and fatigue (branch `combat/r6-1f-budget`; owner decisions M17, M19, M18 no change)

- M19: `abilityBudget.js` gains `ABILITY_RANK` (generated): a factor on each ability's rank-100 scale at the measured
  hero ranks 25/50/75/100/130 (per weapon template for combinations and racial abilities), linear between, flat past
  the ends. `damage.js rankFactor` / `budgetSkill`: the factor reads the ability's lowest skill of the actor (a racial
  ability: the held weapon's skill; no actor, the spellbook: rank 100). `meleeBeatMult` / `shotMult` take the actor;
  `rig.js` passes the caster. `abilityDps.mjs` now measures racial abilities at every rank. The generator moves a factor
  half way per pass (low heroes' rounded hits make the ratio slightly non-linear); four passes settle.
- M17: `ABILITY_FATIGUE` (generated, whole fatigue points; per weapon for combinations and racial abilities) replaces a
  measured ability's cost (`budgetedDelivery` in the three delivery tables and `rig.js deliveryFor` for racial abilities
  by weapon in hand), centred so damage per fatigue over a swing's is 0.75 across ranks and weapons. The spellbook chip
  shows tenths (`spendShown`). Self abilities and linked follow-ups keep their cost.
- `abilityBudget.mjs --check` (abilityDps.mjs, rank-100 bands unchanged plus M19/M17 at every rank; M19 band 1.27-1.53
  with the seeded tolerance), before (R6.1) -> after:
  - ladder/combination/racial use DPS / swing: rank 25 1.22-2.61 -> **1.27-1.44**; rank 50 1.21-2.18 -> **1.28-1.42**;
    rank 75 1.31-2.07 -> **1.29-1.51**; rank 100 1.29-1.51 -> **1.29-1.51**; rank 130 1.28-1.52 -> **1.29-1.51**.
  - capstones over their lock: rank 100 2.22-2.27, rank 130 2.24-2.30 -> 2.24-2.26.
  - damage per fatigue / a swing's: 0.02-0.35 at every rank -> **0.55-0.99** (rank 25 0.56-0.75, 50 0.55-0.77,
    75 0.56-0.78, 100 and 130 0.58-0.99). PASS (exit 0).
  - Rotations (60 s, every ability, x swing, min / median / max): rank 25 1.03 / 1.06 / 1.22, 50 1.03 / 1.11 / 1.26,
    75 1.26 / 1.42 / 1.56, 100 1.32 / 1.48 / 1.58, 130 1.33 / 1.46 / 1.63; 5 s burst at most 2.43 a swing (1.6x the
    own 60 s rotation). A 60 s rotation spends at most 13% of the pool: fatigue no longer limits abilities.
- Tests: `combatAbilities.test.mjs` (thrust cost from the delivery), `combatAbilityMilestones.test.mjs` (Jab Chain and
  Eagle's Rhythm weights with the caster; the axe/unaware arrow check at a rank-50 hero; the ABL-07 cost test reads the
  fatigue budget; new M19 test of the rank factor). `matchedCombat.mjs` and the `benchmarks.mjs` kit pass the hero.

## Merge of `origin/combat/integration` (R6.2b, F1, F2, F3) into `combat/r6-1f-budget`

- Conflicts: CHANGELOG (both sides kept), `opening-pool-sneak-backstab-unaware` and `peer-blow-plausibility-and-hit-funnel`
  cards (both invariants kept), `benchmarks.mjs` verification text (theirs plus the abilities tier), `maxHitChain.mjs`
  header comments (martial rows are theirs; the ability rows are mine).
- After the merge: `maxHitChain.mjs` offline and `--online` PASS (x1.002 / x1.001), `abilityBeats.mjs` PASS,
  `abilityBudget.mjs --check` exit 0 (ability_dps.csv / rotation_dps.csv byte-identical to the pre-merge run), tests
  pass, lint, types, world budget, routes, codex pass. `weapon_abilities.csv` and `mastery_abilities.csv` regenerated
  (`abilityCatalogue.mjs`, now without martial signatures; Adaptive Guard's rig beat differs from the computed one as
  before).
- F3 FYI: ability damage leaves only as melee or arrow frames (beats through `resolveHit`, arrows through
  `playerArrowHitFoe`); no ability casts an elemental spell at a foe (the only `castOnPlayer` calls are self buffs,
  `rangeType 0`). A rake bleed tick goes through `playerDoor.hurtFoe` like every rider. So no pose cast element is
  needed; `netProbe.mjs` not rerun for abilities.

## PRs

#303 `combat/r6-3-packet` (base `combat/integration`), #305 `combat/r6-4-online`, #307 `combat/r6-5-saves`, #309
`combat/r6-6-cards`, #311 `combat/r6-1f-budget` (holds the merge of `origin/combat/integration`).
