# Handoff

Where the gameplay renaissance stands. Read first; update before a session ends or the context is compacted.
Branch: `claude/peaceful-fermi-tbhh80` (pushed). Work up to RP4 merged to main through PR #474 (2026-12-15); E1, F4,
E2 and F3 are on the branch only, not merged.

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
| Docs | README, DIRECTION, AUDIT (baseline and scorecard), ROADMAP, DECISIONS (D-1..D-7 answered), TESTING, six area audits in `work/` | |

## Active tasks

1. **Test bench (T3).** Done: `tools/lib/bench.mjs` (node, fake clock, scripted input; the real character, motor and
   weapon rig) and `tools/lib/probe.mjs` (shared browser runner; `introOrderProbe` moved onto it and passes). The
   reason and the limits are in TESTING.md. Next: foes and `resolveHit` in the bench.
2. **First-hour probe** (latest: 23 ok, 7 fail). Chargen passes race, gender and class. Two chargen failures are the
   probe's own expectations: the name is now taken on the tavern pages, so the flow goes from the biography to stats;
   and gold comes only from biography answers, as in DFU (only 3 answers in the Mage file give gold), so 0 gold is a
   valid roll. Still to diagnose: the corpse opens an overlay that is not the container window, and the travel map
   does not open on the road stage.
3. **Storyforge 0.1 done**: SF1 (project capabilities), SF2 (narrative run over `poiDmCore`: scene, run, campaign
   and character scopes, read-only world bindings, reward actions refused, fan-out budget of 64 events and a queue of
   32; without the budget one self-doubling event ran 131071 events in one fire) and SF3 (adventure room keys). Next
   RP2-RP4.
4. **POI chains (found while doing SF2)**: the POI law refused only zero-delay `trigger_event` loops. A chain without a
   loop could still double at each step (2^16 runs at the depth cap), a loop through `start_encounter` and `onStart`
   was not seen, and the delayed queue grew without limit. Fixed: `eventFanOut` in `poiLawV2.js`, `poiChainProblems`
   in `poiTradeLaw.js` (save only, since `poiFeed.js` drops any live POI that fails `poiDocProblems`), and a queue cap
   of 32 in `poiDmCore.js`. SF4 (moments allow-list) is a fix unless the owner objects
   (D-15).

## Important decisions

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

- Full suite 2026-12-15 after F3: 3439 tests, 3437 pass, 2 fail (`cavernBudget.test.mjs`, both wall-clock tests under
  8-way parallel load; they pass alone), 0 skipped with ARENA2_PATH set.
- Full suite 2026-12-14 after tips: 3387 tests, 3352 pass, 0 fail, 35 skipped. At baseline: 3339 tests, 3301 pass, 2 fail (`cavernBudget.test.mjs`, `royalRelay.test.mjs:180`, both
  wall-clock tests that fail under parallel load and pass alone; roadmap T2), 36 skipped.
- New tests in this initiative pass: mainSpine, swingRecovery, chargenKeys, dodgeSetting, combatPreview, rpBlock,
  sfCapability, adventureRoom, storyforgeNarrative, poiLaw (chain checks), benchDodge.
- The browser dodge probe was removed: at 1.47 s a frame the double tap never fell in the motor's 250 ms window (it
  reads `performance.now()`). `tools/benchDodge.test.mjs` replaces it.

## Unresolved blockers

- Browser timing tests are not possible at the container's frame rate; use the bench.
- F3 online: a parried puppet foe (another client's) is not held; that needs a message to its owner. The blow is still
  taken whole. The touch layout and gamepads have no Guard button by default (bindable on a gamepad).
- `tellDuel --tell` MASSIVE was already missed on main (worst 1.777); not touched by this work.
- `tools/guardWallClimb.test.mjs` (roof jumps) fails now and then on main too.
- The codex MCP server does not connect in this session; `npm run codex -- <cmd>` works.

## Next steps

1. D-9 real bard tips: done (`tavernTips.js`, migration 0266, `tipPay.js`, mailbox gold; `tools/tavernTips.test.mjs`).
   Needs an account-service deploy (the migration runs on start) and a site deploy together; not yet tried with two
   live players in a browser. Then D-11 rules text; D-13 and D-14 come with venues and player projects.
2. RP3 (names fit 24 letters; `fittingName` redraws, since High Elf banks reach 25; `tools/names.test.mjs`) and RP4
   (chat opens on the last clicked tab, else Local; `tools/chatTabLast.test.mjs`) done, not yet tried in a browser.
   RP2 done: `mayReach` in `src/net/reachLaw.js` (block, per-kind choice, Busy/AFK hold), desk in `reachHost.js`
   owned by `chatSafetyHost.js`, wired into `_directedIn` asks, `social.js`, contests and touch effects; settings card in
   the Roleplay tab; `tools/reach.test.mjs` (11 mutations caught). Not yet tried with two live clients.
3. First-hour probe: fix its two stale chargen expectations; diagnose the loot overlay and the travel map.
4. Storyforge 0.2: lift the POI condition and action validators to exports (`work/SF-NARRATIVE.md` 4.5), then SF4 audit rows.
5. Continue the ready gameplay items (T1, T2, U2, W2, R3, E3, E5, F1, F2, L3, L5).
6. E1, F4, E2 and F3 are done on the branch: a pull request and merge need the owner's go-ahead. Worth a look with
   two clients first: E2's lane on a peer's screen, and F3's parry against a puppet foe.
