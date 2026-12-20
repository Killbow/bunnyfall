# Handoff

Where the gameplay renaissance stands. Read first; update before a session ends or the context is compacted.
Branches: E1, F4, E2 and F3 merged to main through PR #475. The integration branch `claude/peaceful-fermi-tbhh80`
joins the finished work of the later sessions (combat, world, loop, roleplay and validation lanes) for one review;
each lane's status is in its `work/LANE-*.md` file. Not merged into main without the owner's go-ahead.

## Completed

| Item | What changed | Verified by |
|---|---|---|
| P1 opener quests over chargen | `mainSpine.js openersOwed` owes nothing while `chargenDone !== true` | `tools/mainSpine.test.mjs`; `tools/introOrderProbe.mjs` passes in the browser |
| P2 chargen confirm key | The race card and the tavern pages mark their default button (`data-chargen-default`), and Enter presses it; the classic gender step confirms on Enter | `tools/chargenKeys.test.mjs`; first-hour probe passes race and gender in the browser |
| P3 dodge cancelled swing recovery | `owedRecoverySeconds` (weaponStates.js) is kept as a lockout by `PlayerWeapon.endLoadoutAttack` | `tools/swingRecovery.test.mjs` and the bench check `tools/benchDodge.test.mjs` (a real double tap through the motor and rig; both fail without the fix) |
| F5 dodge sound and setting (D-2 b) | `dodgeTap` preference, `stats.dodged` whoosh | `tools/dodgeSetting.test.mjs`, `tools/benchDodge.test.mjs` |
| READ-07 spell damage sign | Foe damage shows a plain number, not "+N" | Code review only |
| READ-08 event boss compass mark | `eventBoss` now reaches `drawEnhancedHud` | Code review only |
| Test preset names | `applyTestCharacter` sets first and last names on both sides of headless chargen; before, every `?test=` start opened the modal name window and paused the world | `tools/combatPreview.test.mjs` (fails without the fix); browser screenshot shows no name window |
| Class card confirm key | The enhanced class sheets ('Play as a ...') answer Return; the class from the questions no longer answers No | `tools/chargenKeys.test.mjs` (fails without); first-hour probe passes the class step in the browser |
| RP1 blocks (D1, D2) | Touch emote effects wait for the chat log to keep the line; a blocked account's contest ask is dropped | `tools/rpBlock.test.mjs` (contest part fails without). Not seen with two clients |
| Roleplay and Storyforge Phase 0 | Six audits reconciled into ROLEPLAY.md and STORYFORGE.md, roadmap rows RP1-RP17 and SF1-SF5+, decisions D-8..D-15 | |
| SF1 Storyforge capability law | `src/net/storyforge/sfCapabilityLaw.js`: project-scoped capabilities, no staff implied, no escalation | `tools/sfCapability.test.mjs`; card `storyforge-project-capabilities` |
| SF3 Storyforge adventure rooms | `src/net/storyforge/adventureRoom.js`; relay entry refuses every `adv:` key until a room brain exists | `tools/adventureRoom.test.mjs` drives the real entry (fails without the line); card `storyforge-adventure-rooms`. Needs a relay deploy |
| E1 telegraph coverage | Every classic and Enemy Expansion monster has a blow family (Horse exempt); beasts and brutes from level 1, blades from 5; young foes wind up 1.2x slower | `tools/blowCoverage.test.mjs`; `tellDuel --tell --dex` FAIR held |
| F4 full-draw cue | Bow full draw plays a creak and flashes the crosshair on both HUDs; shield widget recoil on by default | `tools/fullDrawCue.test.mjs`, `tools/benchFullDraw.test.mjs`; flash seen in the browser |
| E2 spell wind-ups | With Enhanced AI, a cast decision winds up as a lane (`cast` move, `MOVE_WIRE[2]`) and is released on landing; a stagger, knockback or lost target cancels it, no magicka spent | `tools/castTell.test.mjs` (10 mutations caught). Not seen with two clients or in the browser |
| F3 shield guard and parry | `Guard` action (Mouse3) raises a held shield: keep by shield, fatigue and poise costs, guard break; 0.2 s parry window holds the attacker; guard bars on the reticle | `tools/shieldGuard.test.mjs`, `tools/guardDuel.test.mjs` (18 mutations caught); `tellDuel --guard` (guard keeps 0.33-0.5, parry 0-0.2); guard raised from a real Mouse3 press in the browser |
| T1 test gate | `npm test` runs `tools/*.test.mjs` and `npm run check` runs it; the host budget watches `dungeonContext.js` and `exteriorFoes.js` | `npm run check` |
| T2 load-tolerant timing | `royalRelay` waits for state, not ticks. `cavernBudget` and `cavernMesh` stretch their ceilings by the `tools/lib/workClock.mjs` yardstick. | Under 12 busy loops the old royalRelay failed 2 of 5 runs, the new one 0 of 5. Full suite green; under load the build median was 1557 ms against a stretched ceiling of 1775 ms. |
| R3 dead settings | LIVE paths fixed (about 60); canvas-HUD keys under Not available here; arrow count on the DOM HUD (`hudArrows.js`); Hit Detection Quality implemented (`combat/meleeSight.js`); `textScale` removed | `tools/settingsLive.test.mjs` (5 mutations); arrow count seen in the browser (`tools/hudReadProbe.mjs`) |
| U5 chargen keys | `chargenKeyAction` stands aside while a kit layer is on top; Escape closes the sign-in panel | `tools/chargenKeys.test.mjs` (2 mutations). Not seen in a browser |
| U1 Spend for me | `ChargenFlow.spendForMe` (level-up rule) and the button | `tools/chargenKeys.test.mjs` (2 mutations) |
| U3 Abilities key | `Abilities` action (unbound); Spellbook remembers its page (`spellbookPage.js`) | `tools/abilitiesKey.test.mjs` (2 mutations) |
| R4 status tiles | Seconds on the foot (`world/clockRate.js`, one ROUND_SECONDS); debuffs by nature (`bundleHarmful`) and a corner notch | `tools/statusReadable.test.mjs` (2 mutations) |
| R1 motion and flashes | Motion mirror (`kit/motionMirror.js`) copies every reduced-motion rule under the switch; shakes, kicks and recoil stop; Screen flashes pref; one low-health line | `tools/reducedMotion.test.mjs` (7 mutations); browser probe: low bar stops pulsing, mirror rebuilds 4 times (the first version rebuilt 1336 times in 10 min, fixed) |
| U2 weapon damage | `weaponHitEstimate` (Stats page's model) on the card and the comparison; one material table | `tools/weaponDamageCard.test.mjs` (2 mutations) |
| W2 wild warnings | `wildFoeScale` / `wildStrengthWords` build the Cromwark and Eltheric lines from the rules | `tools/wildWarnings.test.mjs` (2 mutations) |
| W1 landmarks on the 3D map | `landmark` pin and layer | `tools/worldMapLandmarks.test.mjs` |
| W4 landmark lines (part) | A line per built landmark and natural wonder on the first reach (`landmarkLore.js`), from the spec's descriptions | `tools/landmarkLore.test.mjs` |
| L5 Starfall retired | `starfallRuns` false, no host, claim answers 410 retired; saves untouched | `tools/starfallRetired.test.mjs` |
| Design notes | U4, W5, L1, L2 in `work/` | |
| F1 bow press kept | With BowDrawback on, a press during the bow's recovery draws on the first legal frame while held | `tools/inputBuffer.test.mjs` (mutations caught) |
| F2 melee press buffer | `attackInput` latches a press edge; a refused press waits `MELEE_PRESS_BUFFER_S` (0.2 s), one deep | `tools/inputBuffer.test.mjs`, a sub-frame click through the real rig on the bench (12 mutations caught) |
| F3 puppet parry | `src/combat/parryRelay.js`: the defender asks the owner (`hd`, `wn`); the owner checks its own blow (landed, at that peer, not iron, once, in reach) and holds; `blowWire` streams holds as `ws: 1` | `tools/puppetParry.test.mjs`, two clients through the real exterior pool (15 mutations caught). Dungeon lanes not covered by a node test |
| F3 touch Guard | Raise shield can be put on a touch corner button | `tools/touchGuard.test.mjs` |
| F6 pad Guard (D-19) | Guard on LB (Plus layout 3). LB keeps its binding while it holds the crossbar, until a slot is used in that hold (`gamepadInput.js` `holdUsed`); the bindings card lets only Raise shield take a crossbar bumper | `tools/padGuard.test.mjs` through `attachGamepad` with a fake pad (15 mutations caught); `tools/padGuardProbe.mjs` in the browser: LB reaches the game as the Guard key on the press frame, LB + Y uses the slot and releases LB. The shield itself was not seen rising there: in that boot the weapon stays sheathed, for a real Z press and the keyboard Guard key too |
| R2 danger palette | `src/render/dangerPalette.js`: Danger colors and fill reach foe telegraphs and gate bosses | `tools/dangerPalette.test.mjs` (11 of 12 mutations; the survivor is harmless), `tools/dangerPaletteProbe.mjs` in the browser (fails without) |
| Co-op design | `work/COOP-combat.md`, roadmap C1-C5, decision D-16 (answered: party only) | |
| C2 cover, C3 springboard | Pose field `gd` (crouch, guard, shield class); `shield-cover` guard registrant on the ally, the cost to the holder through `guardCovered`; springboard through the motor's `jumpBoost` off a crouching party mate | `tools/coopMoves.test.mjs` (the wire and interpolation, a real motor's jump, the real blow-taken registry, two hosts; 22 mutations caught). Not seen with two live clients |
| E3 Vaskarra cues | `widowBlowOf` (widowHost.js): her charge lane and spit circle as iron telegraph blows before they land; growl, rumble, hiss and splat made in WebAudio (`audio/widowSounds.js`; the voice engine is `audio/synthVoices.js`) | `tools/widowCues.test.mjs` (14 mutations caught); her marks drawn in the browser (`tools/dangerPaletteProbe.mjs`), her sounds rendered (`tools/coopSoundsProbe.mjs`). The `widowStand.js` sound hookup is checked by eye only |
| E5 raid level | Orc Warlord raiders and leader only from encounter level 15 (the raid runner's, via the host's `encounterLevel`); below it Orc Sergeants and an Orc War-Sergeant leader, same roll drawn | `tools/raidLevel.test.mjs` through the real raid runner (7 mutations caught) |
| E7 massive cap (D-18) | `TELL.K_MASSIVE_CAP` 0.95: `blowK({ target })` caps the stack against massive foes, the owner caps a peer's blow class too | `tools/massiveCap.test.mjs` (6 mutations caught); `tellDuel --tell` MASSIVE 1.777 -> 0.984, LIGHT, HEAVY, FAIR and every trade row unchanged |
| L3 foe death arm | `src/combat/core/foeDeath.js` runs the death for the street and dungeon pools; differences as deps or unified (card `combat-foe-death-arm`) | `tools/foeDeath.test.mjs` (17 mutations caught; the street tests pass on the old code but for the deliberate `_trapBy` change). Dungeon: `tools/dungeonKillProbe.mjs` kills a foe through the dungeon's own `damageFoe` in the browser (passes) |
| C1, C4 co-op throw | "Throw forward" in the peer menu for party mates; the thrown client decides (reach, cool-down, cancel, arc over floor, no hurting drop, no water) and launches with `motor.techniqueLaunch`; `coop` frame, relay world307 | `tools/coopThrow.test.mjs` (two clients through `parseClient`, the relay frame, the session's send; 20 mutations caught), `tools/benchThrow.test.mjs` (the real motor: lands where predicted, no fall on level ground, a ledge measured from the launch). Needs a relay deploy; not seen with two live clients |
| W3 frame scenes | `?shot&at=<px>,<py>` or `at=landmark:<id>` (`world/worldProbes.js`, probe pages only) travels there after boot; `wilds`, `fort`, `landmark` scenes in `tools/frameProbe.mjs` | `tools/probeStart.test.mjs`; all three scenes measured, baselines in TESTING.md |
| T3 bench foes | `bench.foe` and `bench.strike` (the real `PlayerWeapon.resolveHit`) | `tools/benchStrike.test.mjs` (reach and view mutations caught) |
| First-hour probe | Stale expectations fixed: biography leads to stats, 0 gold is valid, Spend for me, the LOOT window's Take all, the 3D World Map and the Overworld ride (then a probe jump). Chromium fallback in it and in frameProbe | Browser: 45 passed, 0 failed, 3 skipped (buying and renting, until the probe drives the enhanced trade and tavern windows) |
| Docs | README, DIRECTION, AUDIT (baseline and scorecard), ROADMAP, DECISIONS (D-1..D-7 answered), TESTING, six area audits in `work/` | |

## Active tasks

None. Every gameplay and roleplay item of the roadmap is built; the integration branch waits for the owner's review.
Lane notes, with each item's evidence and what was not seen in a browser:

| Lane | File | Items |
|---|---|---|
| Combat | rows above | F1, F2, F6, E3, E5, E7, L3, R2, C1-C4 |
| Validation | `work/LANE-validation.md` | Two-client harness and checks; low-fps telegraph clock; glint and parry cue |
| Enemy brains | `work/LANE-enemy-brains.md` | E4, E6, C5 |
| Interface and world | `work/LANE-ui-world.md` | U4, W5, W4, R4, U3, R1 follow-ups |
| World | rows above | W3, T3, first-hour probe |
| Loop | `work/LANE-loop.md` | L1, L2, L5 leftovers |
| Roleplay social | `work/LANE-rp-social.md` | RP1 D3, RP5, RP6, RP7, RP9, RP10, guestbook fix |
| Roleplay venues | `work/LANE-rp-venues.md` | RP8, RP11-RP17, halls as venues |

Storyforge stays in beta as it is (owner, 2026-12-16): SF4 audit rows and SF5+ wait.

## Important decisions

- Owner answers 2026-12-16/17: D-16 co-op throws party only; D-18 cap the weight stack against massive foes; D-19 Guard on
  LB; D-20 Screen flashes keeps the Full default; Company halls may be venues (Captain owns, Officers run; ranks in
  `work/LANE-rp-venues.md`).
- Owner answer 2026-12-16: D-17 Cromwark's champions stay ungated (no level or Renown check); the warning says so.
- Owner answers 2026-12-14: D-8 keep the judge off (rewards only through settled flows); D-9 real tips; D-10 keep
  offline trader income; D-11 keep relay-wide local speech, say so in the rules; D-12 Companies are the social group,
  cap raised to 10 (done); D-13 venue owners get storyteller tools in their property; D-14 staff may self-approve,
  player projects need another approver; D-15 moment allow-list (done).

- D-1 c: Favor legendaries left as they are. D-2 b: dodge sound and setting. D-3 b: shield guard plus timed parry
  (after E1/E2). D-4 a: garrison roles. D-5 a: territory credit from harvest, craft and farm work, capped per member per
  day. D-6 b: retire Starfall. D-7 a: raid leader and species by encounter level.
- The roleplay brief and Storyforge continue this initiative and share its documents, handoff and decisions file.
  Approval boundaries of all three briefs apply (DECISIONS.md lists them once the audits are reconciled).

## Test status

- 2026-12-17, integration branch (all lanes merged): `npm run check` passes, 3710 of 3710 tests, then the build. Two-client
  probes on the merged tree all pass: `twoClientProbe` 8 of 8 (E2, C3 and control, C4 and cool-down, C2 marks and cover,
  F3 puppet parry), `coopPairProbe`, `sifritSyncProbe` (one fight on both pages), `rpSocialRelayProbe` (RP1 D3, RP5),
  `venueTwoClientProbe` (venues, hall, tips, narration, clues, gold commission). The selfhost probes need `npm ci` in
  `server/` and `server-account/` first.
- 2026-12-16 (branch `claude/renaissance-world-loop-ui`): `npm run check` passes: 3476 tests, 3476 pass, 0 fail, 0 skipped with ARENA2_PATH set, then the build. One earlier run lost `guardWallClimb` roof jumps, which pass alone (3 of 3); this branch does not touch guard climbing.

- Full suite 2026-12-15 after C2/C3: 3483 tests, 3479 pass, 4 fail (`cavernBudget` two, `cavernMesh`, `arena2Ingest`: all
  pass alone; load-sensitive), 0 skipped.
- Full suite 2026-12-15 on this branch: 3462 tests, 3459 pass, 3 fail (`cavernBudget.test.mjs` two, `cavernMesh.test.mjs`
  "quick to mesh": wall-clock tests under 8-way load; all pass alone), 0 skipped with ARENA2_PATH set.
- Full suite 2026-12-15 after F3: 3439 tests, 3437 pass, 2 fail (`cavernBudget.test.mjs`, both wall-clock tests under
  8-way parallel load; they pass alone), 0 skipped with ARENA2_PATH set.
- Full suite 2026-12-14 after tips: 3387 tests, 3352 pass, 0 fail, 35 skipped. At baseline: 3339 tests, 3301 pass, 2 fail (`cavernBudget.test.mjs`, `royalRelay.test.mjs:180`, both
  wall-clock tests that fail under parallel load and pass alone; roadmap T2), 36 skipped.
- New tests in this initiative pass: mainSpine, swingRecovery, chargenKeys, dodgeSetting, combatPreview, rpBlock,
  sfCapability, adventureRoom, storyforgeNarrative, poiLaw (chain checks), benchDodge.
- The browser dodge probe was removed: at 1.47 s a frame the double tap never fell in the motor's 250 ms window (it
  reads `performance.now()`). `tools/benchDodge.test.mjs` replaces it.

## Unresolved blockers

- Two lanes saw keyboard input not reach the game in browser probes: a Z press left the weapon sheathed in the
  dungeon test start (the F6 row above, `tools/padGuardProbe.mjs`), and a Playwright keydown never reached the input ring after an online
  load (`work/LANE-enemy-brains.md`). Not diagnosed; a probe artefact or a real input hold.
- `tools/cavernField.test.mjs` "a million samples" has a raw 1500 ms ceiling with no `workClock` yardstick.
- The classic theme's canvas reticle has no outline: its parry brackets are 1.67:1 on a light scene.
- Browser timing tests are not possible at the container's frame rate; use the bench.
- `tools/foeTelegraphProbe.mjs` and `tools/gateTelegraphProbe.mjs` fail on main: they serve raw files, and the import
  graph now reaches `import.meta.glob` (vite only). `tools/dangerPaletteProbe.mjs` uses the vite runner instead.
- `tools/guardWallClimb.test.mjs` (roof jumps) fails now and then on main too.
- The codex MCP server does not connect in this session; `npm run codex -- <cmd>` works.

## Next steps

1. Owner: review and merge the integration PR; then close the PRs it supersedes. Deploy relay, account service
   (migrations 0267-0271) and site together.
2. Owner tuning: L1 and L2 numbers (`work/LANE-loop.md`), hall venue ranks (`work/LANE-rp-venues.md`), the five
   named-place lore lines (`src/world/landmarks/landmarkLore.js`).
3. Diagnose the keyboard input blocker above.
4. Browser checks not yet made: a decor chair in an owned home, the staff content-reports page, the notice board
   fields, C4 hazard refusals live, two clients outdoors.
5. First-hour probe: drive the enhanced trade window (a purchase) and tavern menu (a rented room).
6. Phase 7: re-score `AUDIT.md` with the measured results (`work/LANE-validation.md`, TESTING.md baselines).
7. Roleplay leftovers: a report button for player POIs; unpublishing reported adventures.
8. Storyforge 0.2 when the owner takes it out of beta.
