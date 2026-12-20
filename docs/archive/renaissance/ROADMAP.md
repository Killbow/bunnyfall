# Gameplay renaissance: roadmap

Status values: `done` (merged to the working branch with its verification), `ready` (evidence and design enough to
start), `design` (needs a short design note first), `owner` (waits for a decision in `DECISIONS.md`).

## Phase order, and why it differs from the brief

The brief's Phase 1 was "combat mathematics". That work is already done (`docs/archive/combat-audit/`, R0-R8 on main), so
Phase 1 here is **truthfulness and input**: readouts that match the game, a first hour that works, and an
interaction loop that does not leak. Phases 2 (feel) and 3 (enemies) are **interleaved**: a defensive choice
(F3) is only meaningful once enemies tell what they are about to do (E1, E2), so telegraph coverage comes before
active defence. The interface (Phase 4) is migrated window by window alongside, never as one rewrite.

## Phase 1: truthfulness and input foundations

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| P1 | Opener quests wait for a character | done | - | No opener before `chargenDone` | `tools/introOrderProbe.mjs`, `tools/mainSpine.test.mjs` |
| P2 | Chargen Return presses the drawn default; gender takes the cursor | done | - | Keyboard and pad reach the class step | `tools/chargenKeys.test.mjs`, `tools/firstHourProbe.mjs` chargen stage |
| P3 | FEEL-01: interrupts keep a landed blow's recovery | done | - | Dodged cycle equals plain cycle, melee and bow | `tools/swingRecovery.test.mjs`, `tools/dodgeRecoveryProbe.mjs` |
| P4 | READ-07 / READ-08 readouts | done | - | Spell damage without "+"; event boss mark drawn | code path; manual check at an event boss |
| T1 | Gate the tests: run `node --test` in `npm run check` (or a `check:tests` step), add `dungeonContext.js` and `exteriorFoes.js` to the host budget (LOOP-10, LOOP-12) | done (2026-12-15; `npm test` in `npm run check`, host budget watches dungeonContext.js and exteriorFoes.js) | - | `npm run check` fails on a failing test | break a test, see check fail |
| T2 | Make the two wall-clock tests load-tolerant (`cavernBudget`, `royalRelay:180`) without loosening what they guard | done (2026-12-16; state waits in royalRelay, where the old version failed 2 of 5 runs under load and the new one 0 of 5; the `workClock` yardstick in cavernBudget and cavernMesh; full `npm run check` green) | T1 | Full parallel run passes three times in a row | run `node --test --test-concurrency=4` 3x |
| T3 | Test bench: `tools/lib/bench.mjs` (real character, motor, weapon rig on a fake clock with scripted input, in node) and `tools/lib/probe.mjs` (shared browser-probe runner). Next: foes and resolveHit in the bench, the class step of the first-hour probe | done (2026-12-16; foes and `resolveHit` in the bench, `tools/benchStrike.test.mjs`; the first-hour probe passes chargen, including Spend for me) | - | A timing-sensitive player check runs in node in about a second and fails without its fix | `node --test tools/benchDodge.test.mjs`; revert the fix, see it fail |
| U2 | UX-01: item card and comparison show combat's weapon damage (one estimate shared with the Stats page) | done (2026-12-15; `tools/weaponDamageCard.test.mjs`) | - | Card, comparison and Stats page agree for dagger, crossbow, an affixed weapon | unit test comparing the three paths |
| W2 | WORLD-01: Cromwark and Eltheric warnings built from the rules that apply | done (2026-12-15; `tools/wildWarnings.test.mjs`; Cromwark champions stay ungated (D-17)) | - | No warning names a multiplier or haze the code skips | test that reads the rule tables |
| R3 | READ-01, FEEL-11, UX-09: remove or wire settings that do nothing | done (2026-12-15; `tools/settingsLive.test.mjs`; Hit Detection Quality implemented, canvas-HUD keys retired) | - | Every listed setting changes something | settings probe |

## Phase 2 + 3 interleaved: the combat vertical slice

The slice is one fight in a Daggerfall-region dungeon against a skeleton warrior, an orc and a caster (the brief's
"different creatures should not feel the same"), solo and in a party of two.

**Slice acceptance:** every enemy move that deals more than a light swing has a visual and sound tell; the caster's
spell has a wind-up that can be interrupted or dodged; the player's presses are buffered or visibly refused; a
landed blow commits the player; a block or glance answers visibly; two players see the same tells at the same time.

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| E1 | FOES-01/02: telegraph coverage table for DEX and classic monsters, and a lower level gate | done (2026-12-15; `tools/blowCoverage.test.mjs`) | - | Every native creature in the slice has a blow family; coverage report lists none missing at encounter level 20 | extend `tools/bestiaryCheck.mjs` or a coverage test; `tools/tellDuel.mjs` |
| E2 | FOES-04: enemy casts as a `cast` wind-up with a tell, through `tactics.js` | done (2026-12-15; `tools/castTell.test.mjs`; seen by two live clients, `tools/twoClientProbe.mjs`, lane file `work/LANE-validation.md`) | E1 | Lich, shaman and mage casts show a wind-up of fixed length before the effect; online peers see it | `tellDuel` cast case; two-client probe |
| F1 | FEEL-02: bow presses during recovery are kept | done (2026-12-15; `tools/inputBuffer.test.mjs`) | P3 | A press during recovery fires at the first legal frame | unit test on `PlayerWeapon` |
| F2 | FEEL-03: melee presses are events with a ~200 ms buffer | done (2026-12-15; `tools/inputBuffer.test.mjs`, rig check on the bench) | P3 | A sub-frame click swings; a press in the last 200 ms of recovery swings on the first legal frame | unit test; dodge probe extended |
| F5 | FEEL-06 (D-2 b): a dodge sound and cue, and a setting to turn double-tap dodges off | done | - | Each dodge is heard; the setting stops dodges | settings test |
| F4 | FEEL-04/05: full-draw cue at 500 ms; shield block and glance feedback on by default | done (2026-12-15; `tools/fullDrawCue.test.mjs`, `tools/benchFullDraw.test.mjs`) | - | Crosshair and sound mark the full draw; a blocked hit recoils the shield | browser screenshots, settings defaults test |
| F3 | Active defence (D-3 b): a held shield guard (more reduction, fatigue cost, poise damage to the guard) and a short timed parry that staggers the attacker; no directional guard | done (2026-12-15; `tools/shieldGuard.test.mjs`, `tellDuel --guard`; puppet parry held by its owner, `tools/puppetParry.test.mjs`) | E1, E2 | A guard and a parry each change the outcome of a telegraphed blow; online, the defender's client decides its own guard as it decides puppet blows today | design note first, then `tellDuel` cases |
| F6 | F3 on a gamepad (D-19 a): Guard on LB, sharing it with the crossbar | done (2026-12-16; `tools/padGuard.test.mjs`, `tools/padGuardProbe.mjs`) | F3 | LB alone guards from the press frame; LB with a slot button still uses the slot | pad module test with a fake pad, browser probe |
| E3 | FOES-07: Vaskarra ground marks and sounds for charge and spit | done (2026-12-16; `tools/widowCues.test.mjs`, browser draw in `tools/dangerPaletteProbe.mjs`) | - | The charge line and spit area are drawn before damage | mine probe screenshot |
| E4 | FOES-06: seeded Sifrit director and the other players' positions | done (2026-12-16; `tools/sifritBeat.test.mjs`, two-client `tools/sifritSyncProbe.mjs`; lane file `work/LANE-enemy-brains.md`) | - | Two clients agree on Sifrit's next move | two-client probe |
| E5 | FOES-08 (D-7 a): raid species and leader by encounter level | done (2026-12-16; `tools/raidLevel.test.mjs` through the real raid runner) | - | A level-3 party meets no elite Warlord | raid roll test across levels |
| E7 | FOES-12 (D-18): cap a blow's weight stack against massive foes | done (2026-12-16; `tools/massiveCap.test.mjs`, `tellDuel --tell` MASSIVE 1.777 -> 0.984, LIGHT/HEAVY/FAIR unchanged) | E1 | No single front blow breaks a massive foe's poise; other sizes keep the full stack | `tellDuel --tell` |
| E6 | Bestiary fight profiles keyed by creature id (`src/bestiary/profiles.js`), six archetypes | done (2026-12-16; `tools/fightProfiles.test.mjs`, `tellDuel --profiles`; lane file `work/LANE-enemy-brains.md`) | E1 | Brute, Duelist, Pack hunter, Caster, Swarm, Stalker each behave distinctly in `tellDuel` | harness report |

### Co-op combat moves (owner request 2026-12-15; design in [work/COOP-combat.md](work/COOP-combat.md))

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| C1 | `COOP` balance table; the throw's launch through `motor.techniqueLaunch` (the motor already measures a fall from the launch) | done (2026-12-15; `tools/benchThrow.test.mjs`) | F3 | A launch landing level takes no fall damage; far below, a fall from the launch height | bench test |
| C2 | Cover: the holder's guard bits in the pose, a `shield-cover` guard registrant on the ally, the cost to the holder | done (2026-12-15; `tools/coopMoves.test.mjs`, pip and marks `tools/coopSoundsHud.test.mjs`; two live clients in `tools/twoClientProbe.mjs`) | C1 | An ally behind a raised shield keeps the shield's share of a melee blow; the holder pays its poise | two-client node test |
| C3 | Springboard off a crouching party mate (owner, 2026-12-15) | done (2026-12-15; `tools/coopMoves.test.mjs` through a real motor's jump) | C1 | A braced base launches the jumper higher; no extra fall damage | bench test; two clients |
| C4 | Throw a party mate (D-16: party only; `coop` frame, relay world307, hazard check) | done (2026-12-15; `tools/coopThrow.test.mjs`; two live clients in `tools/twoClientProbe.mjs` and `tools/coopPairProbe.mjs`; needs the relay deploy) | C1 | Every consent rule refuses on the thrown client; a hazard ahead refuses | two-client node test |
| C5 | Two-client browser check of C2-C4; changelog | done (2026-12-16; `tools/coopPairProbe.mjs`; cover stays on node tests; lane file `work/LANE-enemy-brains.md`) | C2-C4 | Each move seen on both screens | browser probe |

## Phase 4: interface

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| U1 | UX-05: "Spend for me" in chargen (`spendPoolLowest` exists) | done (2026-12-15; `tools/chargenKeys.test.mjs`) | P2 | Bonus points spent in one press | chargen test |
| U3 | UX-06: an Abilities key and the Spellbook remembers its tab | done (2026-12-16; `tools/abilitiesKey.test.mjs`; default Numpad2) | - | One key opens abilities | input test |
| U4 | UX-03: one close stack for Tab, Escape and the controller | done (2026-12-16; first step of `work/U4-close-stack.md`; `tools/closeStack.test.mjs`, `tools/closeStackProbe.mjs`; lane file `work/LANE-ui-world.md`) | - | Escape closes the top window in every window family | probe across window families |
| U5 | UX-02: chargen key handler stands aside while a kit dialog is open | done (2026-12-15; `tools/chargenKeys.test.mjs`) | - | The paperdoll delete dialog answers Return and Escape | browser check |
| R1 | READ-02/03: Reduced motion reaches the HUD and camera; a Screen flashes setting; one low-health threshold | done (2026-12-15; `tools/reducedMotion.test.mjs`, `tools/hudReadProbe.mjs` in the browser) | - | With Reduced motion on, no camera kick or HUD animation runs | settings probe |
| R2 | READ-04: one danger palette for every attack warning | done (2026-12-15; `tools/dangerPalette.test.mjs`, `tools/dangerPaletteProbe.mjs`) | E1 | All tells follow Danger colors | screenshots in each palette |
| R4 | READ-05: status durations in seconds; buff and debuff not colour-only | done (2026-12-16; `tools/statusReadable.test.mjs`, pad and touch tips too) | - | Shape or icon distinguishes debuffs | screenshot |

## Phase 5: world and exploration (representative region: Daggerfall)

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| W1 | WORLD-02: landmarks and found bosses on the 3D world map | done (2026-12-15; `tools/worldMapLandmarks.test.mjs`) | - | A found landmark shows on both maps | world map probe |
| W3 | WORLD-10: wilds, fort and landmark scenes in `tools/frameProbe.mjs` | done (2026-12-16; `?shot&at=` start, `wilds`/`fort`/`landmark` scenes, baselines in TESTING.md; `tools/probeStart.test.mjs`) | - | Frame cost measured in the wilds before and after world work | frame probe output |
| W4 | WORLD-04: a line of lore and an Info target at each landmark | done (2026-12-16; `tools/landmarkLore.test.mjs`; rest-spot Info target; the five named-place lines await the owner's wording) | W1 | Reaching a landmark tells something about it | landmark probe |
| W5 | WORLD-05: one discovery store; POIs shown once found | done (2026-12-16; `tools/discoveryStore.test.mjs`; lane file `work/LANE-ui-world.md`) | W1 | Discovery survives save and reload in one place | unit test |

## Phase 6: system integration

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| L1 | LOOP-03 (D-4 a): each garrison troop type has a role (patrol reach, blight push, upkeep) | done (2026-12-16; `tools/garrisonLaw.test.mjs`; numbers for the owner to tune in lane file `work/LANE-loop.md`) | - | Two troop types of the same price differ in what they do | `garrisonLaw` test |
| L2 | LOOP-04 (D-5 a): Company territory credited from server-decided harvest, craft and farm work, capped per member per day | done (2026-12-16; `tools/territoryWork.test.mjs`, migration 0267; numbers for the owner to tune in lane file `work/LANE-loop.md`) | - | A gathering-only Company holds land; one member cannot carry it alone | territory law test |
| L3 | LOOP-09: one foe death arm (`src/combat/core/foeDeath.js`) | done (2026-12-16; `tools/foeDeath.test.mjs`; differences listed in card `combat-foe-death-arm`) | T1 | Dungeon and street pools call one function; their current differences resolved deliberately | foe door cases plus a death test |
| L4 | LOOP-01: Favor legendary | closed | - | Owner kept it as is (D-1 c) | - |
| L5 | LOOP-07 (D-6 b): retire Starfall: remove its switch path, payout and map marks without touching saves | done (2026-12-16; `tools/starfallRetired.test.mjs`; no `starfall/` module left) | - | No Starfall code path runs; old saves load | save load test, `routesCheck` |

## Roleplay and Storyforge

Direction, audit and phase order in [ROLEPLAY.md](ROLEPLAY.md) and [STORYFORGE.md](STORYFORGE.md).

| ID | Item | Status | Depends | Acceptance | Verification |
|---|---|---|---|---|---|
| RP1 | Blocks cover touch emotes (D1), contest asks (D2) and contest results (D3, relay) | done (D3 2026-12-16; `tools/rpBlock.test.mjs`, three clients in `tools/rpSocialRelayProbe.mjs`) | - | A blocked account leaves nothing on screen | `tools/rpBlock.test.mjs`; two clients for D3 |
| RP2 | One `mayReach(sender, me, kind)` for every request, prompt and touch effect; per-kind preferences; Busy holds requests | done | RP1 | Each request kind refused by a block or a preference; Busy holds them | node test over the law; two clients |
| RP3 | Name length agrees between chargen, the name window and online (24) (D4) | done | - | A name longer than the online limit is refused where it is typed | node test |
| RP4 | Chat remembers its last tab and opens on Local in the world | done | - | Reload keeps the tab | unit test plus one reload |
| RP5 | Social poses (sit on the ground, kneel) with the chair's cancel rules and a 2D form | done (2026-12-16; `tools/groundPose.test.mjs`, `tools/rpSocialRelayProbe.mjs`) | - | Others see the pose; moving or attacking ends it | bench check of cancel rules; screenshot |
| RP6 | Sit on chairs the player placed as decor | done (2026-12-16; `tools/decorChairs.test.mjs`; not yet seen in an owned home in a browser) | RP5 | A placed chair seats the owner and guests | browser check |
| RP7 | Inspect window that leads with the portrait and story; profile hidden from blocked accounts | done (2026-12-16; `tools/rpProfileBlock.test.mjs`, `tools/inspectWindow.test.mjs`) | RP2 | Blocked accounts read nothing | node test of `rpRead` |
| RP8 | Clue documents with their own read rule (holder, participant, reveal), not `readBook` | done (2026-12-16; `tools/clues.test.mjs`, migration 0271, `/clues` window; lane file `work/LANE-rp-venues.md`) | SF1 | A clue cannot be read by id alone | node test against the account service |
| RP9 | Board listings with categories (adventure, event) and an optional start time | done (2026-12-16; `tools/boardListings.test.mjs`, migration 0268) | - | A listing shows when it starts | node test |
| RP10 | Report kinds for player books, notes, POIs and adventures; moderator unpublish | done (2026-12-16; `tools/contentReports.test.mjs`; POIs have no in-game report button; adventures cannot be unpublished yet) | - | A report reaches the moderator view | node test |
| RP11-15 | Venue record on a property, open-now directory, menu over the home trader, bartender capability, real tips (D-9) | done (2026-12-16; homes and Company halls; `tools/venues.test.mjs`, `tools/venueTwoClientProbe.mjs`, migration 0269; rank defaults for the owner in lane file `work/LANE-rp-venues.md`) | SF1, D-13 | Vertical slice A without staff | two clients |
| RP16-17 | Escrow beyond Argents; commission flow joined to crafting | done (2026-12-16; gold commissions and the fill notice; `tools/goldCommissions.test.mjs`, migration 0270) | D-8 | Vertical slice D | node tests, two clients |
| SF1 | `sfCapabilityLaw.js`: who may do what in a project | done (law and test; tables come with 0.3) | - | Least privilege; no capability implies staff | `tools/sfCapability.test.mjs` |
| SF2 | Narrative runtime over `poiDmCore`: scopes, budgets, refused world writes | done (pure modules and test; not wired yet) | - | Deterministic; writes land in their scope; recursion capped | `tools/storyforgeNarrative.test.mjs` |
| SF3 | Adventure room key law and admission; unknown `adv:` keys refused by the relay | done (all adv: keys refused until the room brain exists) | - | Existing room keys unchanged | `tools/adventureRoom.test.mjs` |
| SF4 | Moments allow-list (D-15); audit rows for in-game staff acts | allow-list done (`tools/momentKeys.test.mjs`); audit rows ready | - | A player cannot set an undeclared moment | node test against the account service |
| SF5+ | Storyforge 0.2-1.0 | planned | SF1-SF4 | See STORYFORGE.md | per milestone |

## Phase 7

Regression, profiling, multiplayer validation and accessibility checks for everything above; revisit the scorecard
in `AUDIT.md` with measured results.
